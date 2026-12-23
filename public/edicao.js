// EditClau - Criado por Mateus Silva, 2026
// Linha do tempo da revisão, só para ver (14/12/2026): as faixas do projeto em blocos, a régua com os marcadores das notas e
// dos trechos isolados, e a agulha que segue o vídeo. Nada aqui mexe no projeto: o editor de edição ("Preparar timeline",
// Controles de efeito, ferramentas, cadeado e ordem das trilhas) saiu do programa. Na coluna dos nomes ficam o olho (esconde a
// camada na Prévia rápida) e o M / S (som), que a revisão (app.js) aplica.
"use strict";

// opts.raiz: onde a timeline é desenhada (janela da timeline da revisão). Devolve { destruir, zoom, altura, redesenhar }
function montarLinhaDoTempo(id, opts = {}) {
  const app = opts.raiz;
  // cores que se leem no fundo escuro, sem rosa forte, vermelho intenso ou amarelo vivo
  const CORES = { cortes: "#1c5199", textos: "#84551f", legendas: "#603481", graficos: "#396e28", fundos: "#3a4a6e", recortes: "#823c2a", "textos-graficos": "#6d6021",
    "som:voz": "#0e6d61", "som:trilha": "#215a83", "som:vinheta": "#7c4d1c", "som:sfx": "#723763" };
  const corDe = (t) => CORES[t.faixa] || (String(t.faixa || "").startsWith("efeitos") ? "#3a3d90" : t.tipo === "audio" ? "#215a83" : "#8a8fa3");
  const H_V = 46, H_A = 34;
  let REG = 24; // altura da régua: cresce quando dois marcadores de nota precisam de dois andares
  let ed = null, proj = null, fps = 30, dur = 1, t = 0, pps = 40, vivo = true;
  const tc = (s) => { const f = Math.round(Math.max(0, s) * fps), fr = f % fps, ss = Math.floor(f / fps) % 60, mm = Math.floor(f / fps / 60); return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}:${String(fr).padStart(2, "0")}`; };

  app.innerHTML = `<div class="ed ed-emb" id="ed"><div class="ed-emb-corpo"><section class="ed-tl"><div class="ed-corpo">
      <div class="ed-cab" id="ed-cab"><div class="ed-canto"><button class="ed-cab-tog" id="ed-cab-tog">«</button></div><div class="ed-cab-in" id="ed-cab-in"></div></div>
      <div class="ed-area" id="ed-area"><div class="ed-in" id="ed-in"><div class="ed-regua" id="ed-regua"><canvas class="ed-regua-cv" id="ed-regua-cv"></canvas><div class="ed-regua-mk" id="ed-regua-mk"></div></div><div class="ed-linhas" id="ed-linhas"></div><div class="ed-ntlin" id="ed-ntlin"></div><div class="ed-agulha" id="ed-agulha"></div></div></div>
    </div></section></div></div>`;
  const $e = (s) => app.querySelector(s);
  let mkSel = null; // marcador de nota selecionado na régua: só ele pode ser arrastado
  const dicas = new Map(), cartao = document.createElement("div"); // cartão com o texto das notas da régua
  cartao.className = "ed-ntdica"; cartao.hidden = true; $e("#ed").append(cartao);
  let sobre = null;
  const area = $e("#ed-area"), linhas = $e("#ed-linhas"), agulha = $e("#ed-agulha");

  // ---------------------------------------------------------------- carregar: blocos montados das faixas que o faixas.js lê do
  // HTML. Blocos que se sobrepõem na mesma faixa vão para trilhas próprias (Filmagem, Filmagem 2…)
  // de novo (23/12/2026): o HTML do projeto mudou com a tela aberta; relê tudo e mantém zoom, altura e rolagem
  let pedido = 0;
  async function carregar(denovo) {
    const meu = ++pedido;
    try { proj = await api(`/api/projects/${id}`); } catch { return; }
    if (proj.type === "video") return montarVideoImportado();
    let fx; try { fx = await api(`/api/projects/${id}/faixas?file=`); } catch (e) { return denovo && ed ? undefined : toast("Não montei a linha do tempo: " + e.message); } // arquivo no meio da gravação: fica a timeline atual até a próxima mudança
    if (!vivo || meu !== pedido) return;
    const SOM = { voz: "som:voz", trilha: "som:trilha", sfx: "som:sfx", vinheta: "som:vinheta" };
    const trilhas = [], clipes = []; let fim = 0;
    for (const f of fx.faixas || []) {
      const audio = f.tipo === "audio", faixa = audio ? SOM[f.id] || "som:" + f.id : f.id, fins = [], grupos = [];
      for (const b of [...(f.blocos || [])].sort((x, y) => x.ini - y.ini)) {
        let i = fins.findIndex((x) => x <= b.ini + 1e-3); if (i < 0) i = fins.length;
        fins[i] = b.ini + b.dur; (grupos[i] = grupos[i] || []).push(b); fim = Math.max(fim, b.ini + b.dur);
      }
      if (!grupos.length) grupos.push([]);
      grupos.forEach((bs, i) => {
        const tid = `${audio ? "a" : "v"}-${f.id}-${i}`;
        trilhas.push({ id: tid, fid: f.id, tipo: audio ? "audio" : "video", nome: f.nome + (i ? " " + (i + 1) : ""), faixa });
        for (const b of bs) clipes.push({ trilha: tid, ini: b.ini, dur: b.dur, vel: b.som?.rate || 1, nome: b.nome || "", ...(audio && b.som?.src ? { som: b.som } : {}) });
      });
    }
    pronto({ trilhas, clipes, fps: proj.fps || 30, duracao: fx.total || fim || 1 }, denovo);
    carregarOndas();
  }
  // forma de onda de cada bloco de áudio (15/12/2026): só o pedaço do arquivo que o bloco usa (início no arquivo e velocidade), com o volume
  // e os fades do bloco. Chega bloco a bloco (4 de cada vez) e a timeline redesenha aos poucos, sem travar a abertura.
  const ondas = new Map(); // trecho do arquivo -> picos em escala real
  const comVolume = (pk, s, dur) => { const n = pk.length, vol = s.vol ?? 1; return pk.map((v, i) => { const t = n > 1 ? (i / (n - 1)) * dur : 0; let g = vol; if (s.fi > 0) g *= Math.min(1, t / s.fi); if (s.fo > 0) g *= Math.min(1, (dur - t) / s.fo); return Math.min(1, Math.pow(v * g, 0.6)); }); }; // volume e fades aplicados; o expoente 0,6 só realça o que é baixo (mesma ordem entre volumes)
  async function carregarOndas() {
    const meu = ed, fila = meu.clipes.filter((c) => c.som?.src); let tm = null, i = 0;
    const redesenha = () => { clearTimeout(tm); tm = setTimeout(() => { if (vivo && ed === meu) desenhar(); }, 200); };
    const um = async (c) => {
      const s = c.som, usado = c.dur * (s.rate || 1), n = Math.max(100, Math.min(2000, Math.round(c.dur * 30))), k = `${s.src}|${s.media || 0}|${usado.toFixed(3)}|${n}`;
      let pk = ondas.get(k);
      if (!pk) { try { pk = (await api(`/api/projects/${id}/waveform?file=${encodeURIComponent(s.src)}&n=${n}&ini=${s.media || 0}&dur=${usado.toFixed(3)}&abs=1`)).peaks || []; } catch { pk = []; } if (ondas.size > 400) ondas.clear(); ondas.set(k, pk); }
      if (!vivo || ed !== meu) return;
      c.onda = caminhoOnda(comVolume(pk, s, c.dur)); redesenha();
    };
    await Promise.all(Array.from({ length: 4 }, async () => { while (i < fila.length && vivo && ed === meu) await um(fila[i++]); }));
  }
  // vídeo importado (02/12/2026): o arquivo inteiro numa trilha de vídeo e o som dele numa de áudio, com a forma de onda (picos da
  // rota waveform). opts.arquivo() diz qual versão a revisão está tocando
  async function montarVideoImportado() {
    const rel = opts.arquivo?.() || proj.videos?.find((v) => v.playable)?.rel || "";
    const q = encodeURIComponent(rel);
    const [info, onda] = await Promise.all([api(`/api/projects/${id}/videoinfo?file=${q}`).catch(() => ({})), api(`/api/projects/${id}/waveform?file=${q}&n=1600`).catch(() => ({}))]);
    if (!vivo) return;
    const d = info.duration || opts.duracao?.() || 1, nome = rel.split("/").pop() || "Vídeo";
    pronto({ fps: Math.round(info.fps || 30) || 30, duracao: d,
      trilhas: [{ id: "v-video", tipo: "video", nome: "Vídeo", faixa: "cortes" }, { id: "a-video", fid: "mix", tipo: "audio", nome: "Som do vídeo", faixa: "som:voz" }],
      clipes: [{ trilha: "v-video", ini: 0, dur: d, vel: 1, nome }, { trilha: "a-video", ini: 0, dur: d, vel: 1, nome: "Som de " + nome, onda: caminhoOnda(onda.peaks) }] });
  }
  // forma de onda espelhada como um SVG esticado na largura do clipe (desenhado uma vez; o zoom só estica)
  function caminhoOnda(picos) {
    if (!picos?.length) return "";
    const n = picos.length; let cima = "", baixo = "";
    for (let i = 0; i < n; i++) { const a = Math.max(0.02, Math.min(1, picos[i] || 0)) * 48; cima += `L${i} ${(50 - a).toFixed(1)}`; baixo = `L${i} ${(50 + a).toFixed(1)}` + baixo; }
    return `<svg class="ed-onda" viewBox="0 0 ${n - 1 || 1} 100" preserveAspectRatio="none"><path d="M0 50${cima}${baixo}Z"/></svg>`;
  }
  const chaveOnda = (c) => (c.som ? JSON.stringify([c.som, c.dur]) : "");
  function pronto(dados, denovo) {
    const velho = denovo && ed, rel = velho ? pps / PPS_MIN() : 1, esq = velho ? sDe(area.scrollLeft) : 0, cima = area.scrollTop;
    if (velho) { const tem = new Map(velho.clipes.filter((c) => c.onda && c.som).map((c) => [chaveOnda(c), c.onda])); for (const c of dados.clipes) { const o = tem.get(chaveOnda(c)); if (o) c.onda = o; } } // a onda não pisca
    ed = dados; fps = ed.fps || 30; dur = ed.duracao || 1;
    largAnt = area.clientWidth;
    if (!velho) { zoomCaber(); return desenhar(); }
    pps = Math.min(PPS_MAX, Math.max(PPS_MIN(), PPS_MIN() * rel)); sincZoom(); desenhar();
    area.scrollLeft = rel > 1.01 ? xDe(esq) : 0; area.scrollTop = cima; moverAgulha();
  }

  // coluna dos nomes recolhível: só o ícone de cada trilha (e um nome curto embaixo); o nome inteiro fica no título
  function iconeTrilha(tr) {
    const f = String(tr.faixa || "");
    if (tr.tipo === "audio") return f === "som:voz" ? "audio" : f === "som:sfx" ? "faisca" : "som";
    return f === "cortes" ? "filme" : f === "textos" || f === "legendas" ? "texto" : f === "textos-graficos" ? "titulo" : f === "graficos" ? "imagem"
      : f === "recortes" ? "pessoa" : f === "fundos" ? "grade" : f.startsWith("efeitos") ? "faisca" : "midia";
  }
  const siglaTrilha = (tr) => { const n = String(tr.nome || "").split("·").pop().trim(); return n.length > 5 ? n.slice(0, 4) + "." : n; };
  let cabMini = false; try { cabMini = localStorage.getItem("ed-cab-mini") === "1"; } catch {}
  function pintarCab() {
    $e("#ed").classList.toggle("cab-mini", cabMini);
    const b = $e("#ed-cab-tog"); b.textContent = cabMini ? "»" : "«"; b.title = cabMini ? "Mostrar os nomes das faixas" : "Recolher os nomes das faixas (só ícones)";
  }
  pintarCab();
  $e("#ed-cab-tog").onclick = () => { cabMini = !cabMini; try { localStorage.setItem("ed-cab-mini", cabMini ? "1" : "0"); } catch {} pintarCab(); };
  // olho e M / S: o estado é da revisão (opts.pista); faixa sem como esconder (Sem marca) não tem botão
  function botoes(tr, p) {
    if (!p) return "";
    if (tr.tipo === "video") return `<button data-a="olho" data-tecla="fxolho" class="olho${p.oculta ? "" : " on"}" title="${p.oculta ? "Camada escondida na Prévia rápida: clique para mostrar" : "Esconder esta camada na Prévia rápida"}">${ic(p.oculta ? "olhooff" : "olho")}</button>`;
    return `<button data-a="m" data-tecla="fxmudo" class="${p.m ? "on m" : ""}" title="Mudo: cala esta faixa">M</button>` + (p.s == null ? "" : `<button data-a="s" data-tecla="fxsolo" class="${p.s ? "on s" : ""}" title="Solo: ouvir só esta faixa">S</button>`);
  }
  $e("#ed-cab-in").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-a]"), row = e.target.closest(".ed-tcab"); if (!row) return;
    if (!b) return selecionar(row.dataset.fid); // clique no nome: a faixa fica selecionada (atalhos "da faixa", em atalhos.js)
    b.blur(); opts.selecionarFaixa?.(row.dataset.fid); opts.alternar?.(b.dataset.a, row.dataset.fid); desenhar();
  });

  // faixa selecionada (15/12/2026): o dono do estado é a revisão (opts.faixaSel / opts.selecionarFaixa); aqui só marca e redesenha
  function selecionar(fid) { if (!fid || opts.faixaSel?.() === fid) return; opts.selecionarFaixa?.(fid); desenhar(); }
  // ---------------------------------------------------------------- desenho da timeline
  const xDe = (s) => s * pps, sDe = (x) => x / pps;
  let altF = 1; // altura das faixas (0,8 a 4,5), a da barra da timeline da revisão
  function alturas() { let y = REG; return ed.trilhas.map((tr) => { const h = Math.round((tr.tipo === "video" ? H_V : H_A) * altF), r = { tr, y, h }; y += h + 1; return r; }); }
  function desenhar() {
    if (!ed) return;
    // as notas da revisão: bolinha na régua e linha atravessando a timeline inteira (amarela pendente, verde feita)
    let rg = "", nl = "";
    const porTempo = new Map(); // várias notas no mesmo instante: um marcador só, com a contagem
    for (const n of opts.notas?.() || []) porTempo.set(n.t, [...(porTempo.get(n.t) || []), n]);
    const k = opts.grande?.() ? 1.4 : 1; // faixas recolhidas: marcadores maiores (app.css)
    // três estilos, à escolha no seletor da barra (18/12/2026): "a" balões numerados, "b" faixa própria de notas,
    // "c" traços finos com o texto num cartão (padrão). Em A e B o marcador sobe de andar quando bate no vizinho
    const estilo = opts.estiloNotas?.() || "c"; const raiz = $e("#ed"); if (!raiz) return; raiz.dataset.nt = estilo; raiz.classList.toggle("baixa", altF < 0.75); // a tela já saiu: nada a redesenhar
    const andares = []; // fim (px) do último marcador de cada andar (A e B)
    // notas próximas sobem de andar também nos estilos de marcador pequeno (21/12/2026, opção B do editor): antes o marcador
    // era empurrado para a direita e os empurrões somavam (até 68 px fora do traço com zoom baixo). Agora cada marcador fica
    // no tempo exato; o que encosta no vizinho sobe um andar (até 3; o 4º divide o andar que acaba antes) e ganha a haste
    // até a régua. "ini"/"fimM" = onde o marcador começa e termina na régua (px), conforme o desenho de cada estilo.
    const ANDAR_H = { c: 17, d: 17, r: 19, l: 18, g: 20, p: 12 }[estilo] * (estilo === "p" ? 1 : k) || 0;
    const pegarAndar = (ini, fimM) => {
      let a = andares.findIndex((f) => ini >= f + 2);
      if (a < 0) a = andares.length < 3 ? andares.length : andares.indexOf(Math.min(...andares));
      andares[a] = Math.max(andares[a] ?? -9, fimM); return a;
    };
    dicas.clear();
    for (const [t, ns] of [...porTempo].sort((a, b) => a[0] - b[0])) {
      const n = ns[0], com = ns.some((x) => x.num), cls = ns.every((x) => x.feito) ? " feito" : "", sel = ns.some((x) => mkSel === x.id) ? " sel" : "";
      const dica = (ns.length > 1 ? `${ns.length} comentários neste marcador\n` : "") + ns.map((x) => `Nota ${x.num ? x.num + " · " : ""}${x.tc || tc(t)}${x.feito ? " (feita)" : ""}: ${String(x.texto || "").slice(0, 120)}`).join("\n");
      const varias = ns.length > 1, x = xDe(t), cor = `--nc:${n.cor}`;
      let mx, andar = 0, miolo;
      if (estilo === "c" || estilo === "d" || estilo === "r" || estilo === "l" || estilo === "g" || estilo === "p") {
        dicas.set(String(n.id || ""), `<small>${esc(n.tc || tc(t))}</small>` + ns.slice(0, 4).map((x) => `<p><i style="--nc:${x.cor}">${x.num || ""}</i><span>${esc(String(x.texto || "").slice(0, 140))}${x.feito ? " " + ic("ok") : ""}</span></p>`).join("") + (ns.length > 4 ? `<small>mais ${ns.length - 4}</small>` : ""));
        if (estilo === "p") { // bolinha (nota escrita) ou pino pequeno com o canto reto no tempo (comentário); vários = a contagem ao lado; feita = selo ic("ok") em cima
          const falta = ns.filter((q) => !q.feito).length, w = (com ? 10 : 7) + (varias ? 12 : 0);
          mx = x; andar = pegarAndar(mx - (com ? 1 : 4), mx + w);
          miolo = `<i class="pz"></i>${varias ? `<em class="cnt">${ns.length}</em>` : ""}${!falta ? `<b class="nt-b">${ic("ok")}</b>` : falta < ns.length ? `<b class="nt-b pt"></b>` : ""}`;
        } else if (estilo === "l" || estilo === "g") { // losango (l) ou balão gota (g): pequeno = nota escrita, médio com número = comentário, maior = vários (o total); feita = selo ic("ok") em cima, parte feita = selo vazio
          const falta = ns.filter((q) => !q.feito).length, w = k * (estilo === "g" ? (varias ? 28 : com ? 22 : 14) : varias ? 25 : com ? 20 : 13);
          mx = Math.max(x, w / 2 + 1); andar = pegarAndar(mx - w / 2, mx + w / 2);
          miolo = `<i class="lz"></i><em>${varias ? ns.length : n.num || ""}</em>${!falta ? `<b class="nt-b">${ic("ok")}</b>` : falta < ns.length ? `<b class="nt-b pt"></b>` : ""}`;
        } else if (estilo === "r") { // anel: 12 px nota escrita, 16 px comentário com número, 22 px vários no mesmo frame (a contagem é quantos faltam); feita = ic("ok") cheio
          const falta = ns.filter((q) => !q.feito).length, w = k * (varias ? 22 : com || !falta ? 16 : 12);
          mx = Math.max(x, w / 2 + 1); andar = pegarAndar(mx - w / 2, mx + w / 2);
          miolo = !falta ? ic("ok") : varias ? String(falta) : String(n.num || "");
        } else {
          mx = Math.max(x, estilo === "d" ? 8 : 2); const larg = k * (estilo === "d" ? (varias ? 20 : 15) : varias ? 16 : 4);
          andar = pegarAndar(mx - (estilo === "d" ? 7 : 2), mx - (estilo === "d" ? 7 : 2) + larg);
          miolo = varias ? `<em>${ns.length}</em>` : "";
        }
      } else { // A: canto vivo do balão no tempo, cresce para a direita · B: pílula centrada no tempo
        const a = estilo === "a", larg = k * (varias ? 24 : com ? (a ? 17 : 18) : a ? 11 : 10);
        mx = a ? x : Math.max(larg / 2, x);
        const ini = a ? mx : mx - larg / 2;
        andar = andares.findIndex((f) => ini >= f - 1);
        if (andar < 0) andar = andares.length < 2 ? andares.length : andares[0] <= andares[1] ? 0 : 1;
        andares[andar] = ini + larg;
        miolo = varias ? `+${ns.length}` : n.num || "";
      }
      rg += `<span class="ed-nt${cls}${com ? " com" : ""}${sel}${varias ? " varias" : ""}" data-mk="${t}" data-nota="${esc(n.id || "")}" style="left:${mx}px;--n:${andar};${cor};--nf:${fundoNotas(ns.map((x) => x.cor))}" ${estilo === "a" || estilo === "b" ? "title" : "aria-label"}="${esc(dica)}">${miolo}${cls ? `<b class="nt-ok"></b>` : ""}</span>`;
      if (estilo === "a" || estilo === "b" || andar > 0) rg += `<i class="ed-haste" data-nota="${esc(n.id || "")}" style="left:${x}px;--n:${andar};${cor}"></i>`;
      nl += `<i class="${cls}${sel}${com ? " com" : ""}" data-nota="${esc(n.id || "")}" style="left:${x}px;${cor}"></i>`;
    }
    // a régua sobe conforme o estilo (e, em A e B, quando há dois andares); as trilhas começam logo abaixo dela
    const mais = Math.max(0, andares.length - 1);
    REG = estilo === "a" ? 34 + mais * 19 : estilo === "b" ? 46 + mais * 20 : (estilo === "r" ? 50 : estilo === "l" ? 52 : estilo === "g" ? 54 : 40) + Math.round(mais * ANDAR_H); // "p" usa os 40 do "c"
    // (21/12/2026) o setProperty estava dentro do comentário da linha de cima e não rodava: a régua ficava com 24 px e as faixas começavam no REG
    $e("#ed").style.setProperty("--reg", REG + "px"); $e("#ed").style.setProperty("--nt-andar", ANDAR_H + "px");
    const largura = Math.max(area.clientWidth, xDe(dur) + 24), hs = alturas(), alt = (hs.length ? hs[hs.length - 1].y + hs[hs.length - 1].h : REG) + 30;
    $e("#ed-in").style.width = largura + "px"; $e("#ed-in").style.height = alt + "px";
    // trechos isolados (a revisão manda): faixa roxa na parte de baixo da régua + um véu fraco atravessando a timeline; seleção I/O tracejada com as ações
    for (const tr of opts.trechos?.() || []) {
      const x = xDe(tr.ini), w = Math.max(6, xDe(tr.fim) - x);
      rg += `<div class="ed-trb${tr.ctx ? " ctx" : ""}" data-trecho="${esc(tr.id)}" style="left:${x}px;width:${w}px" title="Trecho ${esc(tr.nome)} (${tc(tr.ini)}–${tc(tr.fim)}). Clique para abrir só o trecho${tr.previa ? "" : " (ainda sem prévia)"}"></div>`;
      nl += `<b class="ed-trfundo${tr.ctx ? " ctx" : ""}" style="left:${x}px;width:${w}px"></b>`;
    }
    const sl = opts.trechoSel?.();
    if (sl && (sl.ini != null || sl.fim != null)) {
      const a = sl.ini ?? 0, b = sl.fim ?? dur, x = xDe(Math.min(a, b)), w = Math.max(4, Math.abs(xDe(b) - xDe(a)));
      rg += `<div class="ed-trsel" style="left:${x}px;width:${w}px" title="Seleção do trecho (I e O)"></div>`;
      nl += `<b class="ed-trfundo sel" style="left:${x}px;width:${w}px"></b><span class="ed-tracoes" style="left:${x + 4}px"><b>${esc(sl.rotulo || "")}</b>${sl.ok ? `<button data-trv="criar" title="Refazer só este pedaço do vídeo, como projeto à parte">${ic("tesoura")} Refazer só este trecho</button>` : `<i>${sl.ini == null ? "marque a entrada (I)" : "marque a saída (O)"}</i>`}<button data-trv="limpar" class="x" title="Tirar a marcação (Esc)">${ic("fechar")}</button></span>`;
    }
    $e("#ed-regua-mk").innerHTML = rg + `<div class="ed-fimseq" style="left:${xDe(dur)}px" title="Fim do vídeo"></div>`;
    $e("#ed-ntlin").innerHTML = nl; $e("#ed-ntlin").style.height = alt + "px";
    desenharRegua(); mostrarDica();
    let h = "", hc = "";
    const fsel = opts.faixaSel?.() || "";
    for (const { tr, y, h: hh } of hs) {
      const cor = corDe(tr), p = opts.pista?.(tr.fid) || null, sel = fsel && tr.fid === fsel ? " sel" : "";
      h += `<div class="ed-linha ${tr.tipo}${p?.apagada ? " off" : ""}${sel}" data-tr="${tr.id}" data-fid="${esc(tr.fid || "")}" style="top:${y}px;height:${hh}px;--cor:${cor}">`;
      for (const c of ed.clipes.filter((x) => x.trilha === tr.id)) {
        const vel = c.vel !== 1;
        h += `<div class="ed-clip" style="left:${xDe(c.ini)}px;width:${Math.max(2, xDe(c.dur))}px" title="${esc(c.nome)}\n${tc(c.ini)} → ${tc(c.ini + c.dur)} (${c.dur.toFixed(2)} s)${vel ? `\nvelocidade ${Math.round(c.vel * 100)}%` : ""}">`
          + `${c.onda || ""}<b>${esc(c.nome)}</b>${vel ? `<em>${Math.round(c.vel * 100)}%</em>` : ""}</div>`;
      }
      h += `</div>`;
      hc += `<div class="ed-tcab ${tr.tipo}${sel}" data-tr="${tr.id}" data-fid="${esc(tr.fid || "")}" style="top:${y}px;height:${hh}px;--cor:${cor}"><span class="ed-tic" title="${esc(tr.nome)}">${ic(iconeTrilha(tr))}<small>${esc(siglaTrilha(tr))}</small></span><span class="ed-tnome">${esc(tr.nome)}</span><span class="ed-tbt">${botoes(tr, p)}</span></div>`;
    }
    linhas.innerHTML = h; $e("#ed-cab-in").innerHTML = hc;
    $e("#ed-cab-in").style.height = alt + "px";
    moverAgulha();
  }
  function moverAgulha() { agulha.style.transform = `translateX(${xDe(t)}px)`; }
  // régua como a do Premiere: rótulo a cada ~90 px (quadros, segundos ou minutos, conforme o zoom), traços pequenos entre eles e um
  // médio no meio. Só a parte visível é desenhada (a timeline pode passar de 40 mil px no zoom máximo)
  let reguaChave = "";
  function desenharRegua() {
    const cv = $e("#ed-regua-cv"); if (!cv || !ed) return;
    const w = area.clientWidth, h = $e("#ed").dataset.nt === "a" ? REG : 24, dpr = window.devicePixelRatio || 1;
    // o canvas fica na posição da rolagem: ao diminuir o zoom (Caber) ele mesmo seguraria a largura antiga e a timeline ficaria
    // rolada para o vazio depois do fim; então a rolagem é trazida para dentro da largura nova antes de posicionar o canvas
    const maxSl = Math.max(0, (parseFloat($e("#ed-in").style.width) || 0) - w);
    if (area.scrollLeft > maxSl) area.scrollLeft = maxSl;
    const sl = area.scrollLeft;
    const cor = (v, pad) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || pad;
    const chave = [w, h, sl, pps, dur, fps, dpr, document.documentElement.dataset.tema || ""].join("|");
    if (chave === reguaChave) return; reguaChave = chave;
    cv.style.left = sl + "px"; cv.style.width = w + "px"; cv.style.height = h + "px";
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const f1 = 1 / fps, passos = [f1, 2 * f1, 5 * f1, 10 * f1, 15 * f1, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
    const passo = passos.find((s) => s * pps >= 90) || 600;
    // subdivisões: em quadros quando o passo é de quadros; senão 10 (ou 5/6/4 quando a conta fica melhor) com traço médio no meio
    const nsub = passo < 1 ? Math.max(1, Math.round(passo * fps)) : passo === 1 ? (pps / fps >= 6 ? fps : 10) : passo === 15 || passo === 30 ? 6 : passo === 2 || passo === 120 ? 4 : passo === 60 ? 6 : 10;
    let sub = passo / nsub; while (sub * pps < 5 && sub < passo) sub *= 2;
    const nPer = Math.max(1, Math.round(passo / sub));
    const s0 = Math.max(0, Math.floor(sDe(sl) / passo) * passo), s1 = sDe(sl + w);
    const lab = (s) => { const f = Math.round(s * fps), ss = Math.floor(f / fps), mm = Math.floor(ss / 60), hh = Math.floor(mm / 60), p2 = (n) => String(n).padStart(2, "0");
      return passo < 1 ? `${p2(mm % 60)}:${p2(ss % 60)}:${p2(f % fps)}` : hh ? `${hh}:${p2(mm % 60)}:${p2(ss % 60)}` : `${p2(mm)}:${p2(ss % 60)}`; };
    g.fillStyle = cor("--tick2", "#5a70b8");
    for (let i = 0, s = s0; s <= s1 + passo; i++, s = s0 + i * sub) {
      if (s > dur + 1e-6) break;
      const x = Math.round(xDe(s) - sl) + 0.5, k = Math.round((s - s0) / sub) % nPer;
      const grande = k === 0 || Math.abs(s / passo - Math.round(s / passo)) < 1e-6, medio = !grande && nPer % 2 === 0 && k === nPer / 2;
      const alt = grande ? h - 2 : medio ? 8 : 4;
      g.globalAlpha = grande ? 0.95 : medio ? 0.8 : 0.55; g.fillRect(x - 0.5, h - alt, 1, alt);
    }
    g.globalAlpha = 1; g.fillStyle = cor("--mute", "#8e9ac6"); g.font = `600 10px ${cor("--fonte", "system-ui")}`; g.textBaseline = "top";
    for (let s = s0; s <= s1 + passo && s <= dur + 1e-6; s += passo) g.fillText(lab(s), Math.round(xDe(s) - sl) + 4, 3);
  }

  // ---------------------------------------------------------------- zoom, altura e rolagem
  const PPS_MIN = () => Math.max(2, (area.clientWidth - 24) / Math.max(1, dur)), PPS_MAX = 600;
  const sincZoom = () => opts.zoomMudou?.(pps / PPS_MIN());
  function zoomCaber() { pps = PPS_MIN(); sincZoom(); }
  area.addEventListener("wheel", (e) => {
    e.preventDefault();
    const px1 = e.deltaMode === 1 ? 16 : 1, rx = e.clientX - area.getBoundingClientRect().left, pinca = (e.ctrlKey || e.metaKey) && !Number.isInteger(e.deltaY);
    if (pinca) return opts.aoZoom?.(Math.exp(-Math.max(-30, Math.min(30, e.deltaY)) * 0.01), rx);
    if (e.ctrlKey || e.metaKey) { area.scrollTop += e.deltaY * px1; return; } // Ctrl + roda: sobe e desce nas trilhas, mesmo com zoom
    if (e.altKey) { const d = e.deltaY || e.deltaX; if (d) opts.aoZoom?.(d < 0 ? 1.25 : 0.8, rx); return; }
    if (e.shiftKey) { const d = e.deltaY || e.deltaX; if (d) opts.aoAltura?.(d < 0 ? 1 : -1); return; } // o Windows manda Shift + roda como deltaX
    if (pps > PPS_MIN() * 1.01) area.scrollLeft += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * px1;
    else area.scrollTop += e.deltaY * px1;
  }, { passive: false });
  $e("#ed-cab").addEventListener("wheel", (e) => { // na coluna dos nomes: sobe e desce nas trilhas; Shift muda a altura
    e.preventDefault();
    if (e.shiftKey) { const d = e.deltaY || e.deltaX; if (d) opts.aoAltura?.(d < 0 ? 1 : -1); } else area.scrollTop += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
  }, { passive: false });
  area.addEventListener("scroll", () => { const nomes = $e("#ed-cab-in"); if (!nomes) return; nomes.style.transform = `translateY(${-area.scrollTop}px)`; desenharRegua(); mostrarDica(); }); // um rolar na fila pode chegar depois de a tela sair

  // ---------------------------------------------------------------- cartão com o texto da nota (mouse em cima ou traço selecionado)
  function mostrarDica() {
    const id = sobre ?? (opts.grande?.() ? null : mkSel); // barra recolhida: só com o mouse em cima, para não cobrir a caixa de nota
    const mk = id != null ? $e(`.ed-nt[data-nota="${CSS.escape(id)}"]`) : null;
    const r = mk?.getBoundingClientRect(), a = area.getBoundingClientRect();
    if (!r || !dicas.has(String(id)) || mk.classList.contains("arrastando") || r.right < a.left || r.left > a.right) { cartao.hidden = true; return; }
    cartao.innerHTML = dicas.get(id) || ""; cartao.style.borderColor = mk.style.getPropertyValue("--nc"); cartao.hidden = false;
    const w = cartao.offsetWidth, h = cartao.offsetHeight, lado = r.right + 10 + w > a.right ? r.left - 10 - w : r.right + 10;
    cartao.style.left = Math.max(8, lado) + "px";
    cartao.style.top = (opts.grande?.() ? a.top - h - 6 : r.bottom + 6) + "px";
  }

  // ---------------------------------------------------------------- mouse: levar a agulha e arrastar os marcadores das notas
  const tempoNoMouse = (e) => Math.max(0, sDe(e.clientX - area.getBoundingClientRect().left + area.scrollLeft));
  function irPara(s) { t = Math.max(0, Math.min(dur, s)); opts.seek?.(t); moverAgulha(); seguirAgulha(true); }
  area.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0 || !ed) return;
    ev.preventDefault(); // arrastar a agulha não seleciona texto (números da régua, nomes dos clipes)
    const mk = ev.target.closest(".ed-nt");
    if (!mk && mkSel) { mkSel = null; area.querySelectorAll(".ed-nt.sel, .ed-ntlin i.sel").forEach((x) => x.classList.remove("sel")); mostrarDica(); }
    if (mk) { // clique leva à nota; com o marcador já selecionado, arrastar move (a revisão grava); Alt + arrastar duplica
      const nota = mk.dataset.nota, t0 = +mk.dataset.mk, x0 = ev.clientX, podeMover = !!opts.moverNota; // arrasta direto, sem clicar antes (21/12/2026: antes só o já selecionado andava e o outro ficava parado sem aviso)
      const linha = $e(`#ed-ntlin i[data-nota="${CSS.escape(nota)}"]`);
      const haste = $e(`.ed-haste[data-nota="${CSS.escape(nota)}"]`); // só A e B
      let novo = t0, moveu = false;
      try { mk.setPointerCapture(ev.pointerId); } catch {}
      const mv = (e) => {
        if (!podeMover || (!moveu && Math.abs(e.clientX - x0) < 4)) return;
        if (!moveu) { mk.classList.add("arrastando"); cartao.hidden = true; }
        moveu = true;
        novo = Math.min(dur, Math.max(0, Math.round(tempoNoMouse(e) * fps) / fps));
        mk.style.left = xDe(novo) + "px"; if (linha) linha.style.left = xDe(novo) + "px"; if (haste) haste.style.left = xDe(novo) + "px";
        mk.classList.toggle("copiando", e.altKey);
        let tag = $e(".ed-nt-tm"); if (!tag) { tag = document.createElement("span"); tag.className = "ed-nt-tm"; $e("#ed-regua-mk").append(tag); } // o tempo novo ao lado do marcador
        tag.style.left = xDe(novo) + "px"; tag.textContent = tc(novo);
        irPara(novo);
      };
      const up = (e) => {
        mk.removeEventListener("pointermove", mv); mk.classList.remove("arrastando", "copiando"); $e(".ed-nt-tm")?.remove();
        if (moveu && Math.abs(novo - t0) >= 0.5 / fps) { mkSel = nota; return opts.moverNota(nota, novo, e.altKey); } // a nota arrastada fica selecionada (o Delete apaga ela)
        if (moveu) return desenhar();
        mkSel = nota; area.querySelectorAll(".ed-nt.sel, .ed-ntlin i.sel").forEach((x) => x.classList.remove("sel")); mk.classList.add("sel"); linha?.classList.add("sel"); irPara(t0); opts.clicarNota?.(nota); mostrarDica();
      };
      mk.addEventListener("pointermove", mv); mk.addEventListener("pointerup", up, { once: true });
      return;
    }
    const lin = ev.target.closest(".ed-linha"); if (lin?.dataset.fid) selecionar(lin.dataset.fid);
    irPara(tempoNoMouse(ev));
    const mv = (e) => irPara(tempoNoMouse(e)), up = () => document.removeEventListener("pointermove", mv);
    document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up, { once: true });
  });
  area.addEventListener("contextmenu", (e) => e.preventDefault());
  // a linha do comentário só atravessa as trilhas com o mouse no traço (ou com ele selecionado)
  for (const [ev, on] of [["pointerover", true], ["pointerout", false]]) area.addEventListener(ev, (e) => {
    const mk = e.target.closest?.(".ed-nt"); if (!mk) return;
    $e(`#ed-ntlin i[data-nota="${CSS.escape(mk.dataset.nota)}"]`)?.classList.toggle("hov", on);
    sobre = on ? mk.dataset.nota : null; mostrarDica();
  });

  // ---------------------------------------------------------------- a agulha segue o vídeo da revisão
  function laco() {
    if (!vivo) return;
    const nt = opts.tempo?.() ?? t; if (Math.abs(nt - t) > 1e-4) { t = nt; moverAgulha(); seguirAgulha(!opts.tocando?.()); }
    requestAnimationFrame(laco);
  }
  // a timeline acompanha a agulha (11/11/2026): tocando, vira a página quando ela chega perto da borda; num salto parado (Home, End,
  // setas, clique na régua) que deixe a agulha fora da vista, a vista vai até ela. Agulha no começo = vista no começo.
  function seguirAgulha(salto) {
    const x = xDe(t), w = area.clientWidth, sl = area.scrollLeft;
    if (t <= 1e-3) { area.scrollLeft = 0; return; }
    if (x > sl + w - 40) area.scrollLeft = salto ? x - w / 2 : x - 80;
    else if (x < sl + 10) area.scrollLeft = Math.max(0, salto ? x - w / 2 : x - 80);
  }
  // a janela da timeline mudou de largura: o zoom continua o mesmo em relação a "caber tudo" (montada escondida ou estreita, a timeline
  // nascia com o vídeo inteiro espremido no começo)
  let largAnt = area.clientWidth;
  const ro = new ResizeObserver(() => {
    const w = area.clientWidth;
    if (ed && w !== largAnt) { const rel = pps / Math.max(2, (largAnt - 24) / Math.max(1, dur)); largAnt = w; pps = Math.min(PPS_MAX, Math.max(PPS_MIN(), PPS_MIN() * rel)); desenhar(); sincZoom(); }
    else desenharRegua();
  });
  ro.observe(area);
  const destruir = () => { vivo = false; ro.disconnect(); app.innerHTML = ""; };
  carregar().then(() => { if (!vivo) return; requestAnimationFrame(laco); if (ed) opts.aoCarregar?.(); });
  // zoom (1 a 16×, o mesmo da revisão) e altura das faixas vindos dos controles da timeline da revisão
  const zoomDe = (z, ancoraX) => { if (!ed) return; const s = sDe(area.scrollLeft + (ancoraX ?? area.clientWidth / 2)); pps = Math.min(PPS_MAX, Math.max(PPS_MIN(), PPS_MIN() * z)); desenhar(); area.scrollLeft = xDe(s) - (ancoraX ?? area.clientWidth / 2); };
  const alturaDe = (f) => { altF = Math.min(4.5, Math.max(0.4, f)); if (ed) desenhar(); };
  // a altura em que todas as faixas cabem na janela (dois cliques no ↕)
  const cabe = () => (ed?.trilhas.length && area.clientHeight ? Math.min(1, Math.max(0.4, (area.clientHeight - REG - ed.trilhas.length - 2) / ed.trilhas.reduce((t, tr) => t + (tr.tipo === "video" ? H_V : H_A), 0))) : null);
  // faixas na ordem da tela (para "faixa de cima / de baixo") e rolar até a selecionada
  const fids = () => [...new Set((ed?.trilhas || []).map((x) => x.fid).filter(Boolean))];
  function mostrarFaixa() {
    const el = linhas.querySelector(".ed-linha.sel"); if (!el) return;
    const t0 = el.offsetTop, t1 = t0 + el.offsetHeight, v0 = area.scrollTop, v1 = v0 + area.clientHeight - 24;
    if (t0 < v0 + REG) area.scrollTop = Math.max(0, t0 - REG - 4); else if (t1 > v1) area.scrollTop = t1 - area.clientHeight + 28;
  }
  return { destruir, recarregar: () => carregar(true).catch(() => {}), zoom: zoomDe, altura: alturaDe, cabe, redesenhar: () => ed && desenhar(), fids, mostrarFaixa, rolarInicio: () => { area.scrollLeft = 0; area.scrollTop = 0; } };
}
