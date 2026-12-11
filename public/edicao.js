// EditClau - Criado por Mateus Silva, 2026
// Editor de edição do EditClau (#/ed/<id>): um "Premiere básico" sobre as camadas renderizadas do projeto (botão "Preparar
// timeline" na revisão; servidor: edicao-core.js). Trilhas de vídeo (filmagem, textos, gráficos, cada tipo de efeito…) e de
// áudio; clipes que se movem, aparam, dividem, duplicam e trocam de trilha; propriedades (posição, escala, rotação, opacidade,
// recorte, desfoque, velocidade, volume, transições) com keyframes. O monitor toca as cópias leves empilhadas em tempo real.
// Tudo é salvo em EDICAO.json (PUT com trava otimista); a prévia e o vídeo final saem do edicao.html gerado no servidor.
"use strict";

function renderEdicao(id) { montarEdicao(id); }
// opts.raiz + opts.monitor: embutido na revisão (timeline + controles de efeito em raiz, monitor dentro do player da revisão). Devolve
// { destruir, video }: "video" se comporta como o <video> da revisão (tempo, play/pause, eventos), para notas, rabisco e atalhos dela
// funcionarem sobre a edição; video.capturar(w) desenha o quadro atual das camadas num canvas (o rabisco da nota).
function montarEdicao(id, opts = {}) {
  const emb = !!opts.raiz;
  // só leitura (edição desligada): a mesma timeline, travada e meio apagada; só a agulha anda (o tempo é o do vídeo da revisão)
  const leitura = !!opts.leitura;
  const app = emb ? opts.raiz : document.getElementById("app");
  const PAD = { x: 0, y: 0, escala: 100, rot: 0, opac: 100, blur: 0, cropE: 0, cropD: 0, cropT: 0, cropB: 0, vol: 100, sx: 0, sy: 8, sBlur: 12, sOpac: 0 };
  const CORES = { cortes: "#4f8cff", textos: "#e7b84a", legendas: "#c084fc", graficos: "#4fd18b", fundos: "#7d8aa3", recortes: "#ff7a59", "textos-graficos": "#c9a24a",
    "som:voz": "#33c2b4", "som:trilha": "#5aa0ff", "som:vinheta": "#ff9f43", "som:sfx": "#f25f8a" };
  const corDe = (t) => CORES[t.faixa] || (String(t.faixa || "").startsWith("efeitos") ? "#b56cff" : t.tipo === "audio" ? "#5aa0ff" : "#8a8fa3");
  const H_V = 46, H_A = 34, REG = 24, MIN = 1 / 30;
  const evA = new EventTarget(), dispA = (n) => evA.dispatchEvent(new Event(n));
  let ed = null, proj = null, fps = 30, dur = 1, t = 0, tocando = false, relogio = null;
  let pps = 40, ferramenta = "v", encaixe = true, sel = new Set(), clipboard = [], desf = [], refaz = [], salvando = null, sujo = false, vivo = true;
  try { encaixe = localStorage.getItem("ed-encaixe") !== "0"; } catch {}
  const r3 = (x) => Math.round(x * 1000) / 1000;
  const q = (x) => Math.round(x * fps) / fps; // tempo no quadro
  const tc = (s) => { const f = Math.round(Math.max(0, s) * fps), fr = f % fps, ss = Math.floor(f / fps) % 60, mm = Math.floor(f / fps / 60); return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}:${String(fr).padStart(2, "0")}`; };
  const val = (c, p) => (c.props && c.props[p] != null ? c.props[p] : PAD[p]);
  const temKf = (c, p) => !!(c.kf && c.kf[p] && c.kf[p].length);
  // interpolação de um keyframe até o próximo (k.e): linear (padrão), suave (entra e sai devagar), acelera, desacelera, segura
  const CURVAS = { lin: "Linear", suave: "Suavizar (entrada e saída)", ent: "Acelerar (começa devagar)", sai: "Desacelerar (termina devagar)", seg: "Manter (pula no próximo)" };
  const curva = (e, u) => e === "suave" ? (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2) : e === "ent" ? u * u : e === "sai" ? 1 - (1 - u) * (1 - u) : e === "seg" ? (u >= 1 ? 1 : 0) : u;
  function valorEm(c, p, tl) {
    const k = c.kf && c.kf[p]; if (!k || !k.length) return val(c, p);
    if (tl <= k[0].t) return k[0].v; if (tl >= k[k.length - 1].t) return k[k.length - 1].v;
    for (let i = 0; i < k.length - 1; i++) if (tl >= k[i].t && tl <= k[i + 1].t) { const u = (tl - k[i].t) / (k[i + 1].t - k[i].t || 1); return k[i].v + (k[i + 1].v - k[i].v) * curva(k[i].e, u); }
    return val(c, p);
  }
  const trilha = (tid) => ed.trilhas.find((x) => x.id === tid);
  const clipe = (cid) => ed.clipes.find((x) => x.id === cid);
  const midia = (c) => ed.midias[c.midia] || {};
  const doTipo = (tipo) => ed.trilhas.filter((x) => x.tipo === tipo);
  const novoId = () => "c" + (Math.max(0, ...ed.clipes.map((c) => +String(c.id).slice(1) || 0)) + 1);

  const MARCACAO = `<div class="ed" id="ed">
    <header class="ed-topo">
      <button class="ghost ico" id="ed-voltar" title="Voltar para a revisão">${ic("voltar")}</button>
      <div class="ed-tit"><b id="ed-nome">Edição</b><span id="ed-estado">carregando…</span></div>
      <span class="chip pendente" id="ed-mudou" hidden title="A IA mudou o projeto depois do preparo: atualize para trazer as mudanças (sua edição continua)">Projeto mudou</span>
      <button class="ghost" id="ed-atualizar" hidden title="Renderiza de novo as camadas que mudaram e reaplica a sua edição sobre elas">Atualizar timeline</button>
      <span class="ed-job" id="ed-job" hidden></span>
      <button class="primary" id="ed-render" title="Renderiza a prévia a partir desta edição (substitui a prévia da revisão)">Renderizar prévia</button>
      <button class="ghost ico" id="ed-mais" title="Mais">⋯</button>
    </header>
    <div class="ed-meio">
      <section class="ed-mon">
        <div class="ed-tela" id="ed-tela"><div class="ed-palco" id="ed-palco"></div><div class="ed-caixa" id="ed-caixa" hidden></div></div>
        <div class="ed-ctl">
          <button class="ghost ico" id="ed-ini" title="Início (Home)">⏮</button>
          <button class="ghost ico" id="ed-qa" title="Quadro anterior (←)">◀</button>
          <button class="primary ico" id="ed-play" title="Tocar / pausar (Espaço)">▶</button>
          <button class="ghost ico" id="ed-qp" title="Próximo quadro (→)">▶</button>
          <button class="ghost ico" id="ed-fim" title="Fim (End)">⏭</button>
          <span class="ed-tc"><b id="ed-tc">00:00:00</b> / <span id="ed-dur">00:00:00</span></span>
        </div>
      </section>
      <aside class="ed-props" id="ed-props"></aside>
    </div>
    <section class="ed-tl">
      <div class="ed-barra">
        <label class="ed-zoom" title="Zoom da timeline (Alt + roda; + e −)">🔍<input type="range" id="ed-zoom" min="0" max="1000" value="0"></label>
        <button class="ghost mini" id="ed-addv" title="Nova trilha de vídeo (em cima)">+ Vídeo</button>
        <button class="ghost mini" id="ed-adda" title="Nova trilha de áudio (embaixo)">+ Áudio</button>
        <button class="ghost mini" id="ed-desf" title="Desfazer (Ctrl+Z)">↶</button>
        <button class="ghost mini" id="ed-refaz" title="Refazer (Ctrl+Shift+Z)">↷</button>
        <span class="hint">Espaço tocar · V/C ferramentas · Ctrl+K dividir · Del apagar · Shift+Del apagar e fechar · Ctrl+C/V/D · Alt+←→ empurrar · ↑↓ pontos de corte · M marcador</span>
      </div>
      <div class="ed-corpo">
        <div class="ed-ferr-v" id="ed-ferr">
          <button data-ferr="v" class="on" title="Seleção (V): clique seleciona, arraste move (também para outra trilha), bordas aparam, Alt+arrastar duplica"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3l13 7.5-6 1.6 3.6 6.4-2.6 1.5-3.6-6.4L5 18z" fill="currentColor" stroke="none"/></svg></button>
          <button data-ferr="a" title="Selecionar faixa para frente (A): clique seleciona este clipe e todos depois dele na trilha (Shift: em todas as trilhas); arraste para mover tudo junto"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4v16M9 8h11M16 4l4 4-4 4M9 16h7"/></svg></button>
          <button data-ferr="b" title="Edição em cascata (B): aparar uma borda empurra (ou puxa) os clipes seguintes da trilha, sem deixar buraco"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4H5v16h3M14 12h7M18 9l3 3-3 3M14 12l3-3M14 12l3 3"/></svg></button>
          <button data-ferr="r" title="Alongar taxa (R): puxar a borda muda a velocidade do clipe em vez de aparar (o conteúdo inteiro cabe no novo tamanho)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4M12 7v10"/></svg></button>
          <button data-ferr="c" title="Lâmina (C): clique no clipe para dividir ali"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20L20 4M9 4l2 5M15 20l-2-5"/><circle cx="7" cy="17" r="2.2"/><circle cx="17" cy="7" r="2.2"/></svg></button>
          <span class="ed-ferr-sep"></span>
          <button id="ed-encaixe" title="Encaixe (S): prende nas bordas dos clipes, no cursor, nos marcadores e nas notas"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4v7a6 6 0 0012 0V4M6 4h4v7a2 2 0 004 0V4h4"/></svg></button>
        </div>
        <div class="ed-cab" id="ed-cab"><div class="ed-canto"><button class="ed-cab-tog" id="ed-cab-tog" title="Recolher os nomes das faixas (só ícones)">«</button></div><div class="ed-cab-in" id="ed-cab-in"></div></div>
        <div class="ed-area" id="ed-area"><div class="ed-in" id="ed-in"><div class="ed-regua" id="ed-regua"><canvas class="ed-regua-cv" id="ed-regua-cv"></canvas><div class="ed-regua-mk" id="ed-regua-mk"></div></div><div class="ed-linhas" id="ed-linhas"></div><div class="ed-ntlin" id="ed-ntlin"></div><div class="ed-snap" id="ed-snap" hidden></div><div class="ed-agulha" id="ed-agulha"></div></div></div>
      </div>
    </section>
  </div>`;
  let monSolto = null;
  if (!emb) app.innerHTML = MARCACAO;
  else { // mesma marcação, rearranjada: topo + timeline + controles de efeito na raiz; o monitor vai para dentro do player da revisão
    const tmp = document.createElement("div"); tmp.innerHTML = MARCACAO;
    const raizEd = tmp.querySelector(".ed"); raizEd.classList.add("ed-emb");
    const mon = tmp.querySelector(".ed-mon"), props = tmp.querySelector(".ed-props"), tl = tmp.querySelector(".ed-tl");
    tmp.querySelector(".ed-meio").remove();
    const corpo = document.createElement("div"); corpo.className = "ed-emb-corpo"; corpo.append(tl); raizEd.appendChild(corpo);
    if (opts.props) opts.props.appendChild(props); else corpo.append(props); // controles de efeito: janela própria da revisão (móvel)
    const topo = raizEd.querySelector(".ed-topo"), barra = tl.querySelector(".ed-barra");
    if (opts.barra) { // uma linha só: os controles do editor entram na barra da timeline da revisão (zoom e altura são os dela)
      const itens = [...barra.children].filter((x) => !x.classList.contains("ed-zoom") && !x.classList.contains("hint")).concat([...topo.children]);
      for (const x of itens) { x.classList.add("ed-na-barra"); opts.barra.appendChild(x); }
      barra.remove(); topo.remove();
    } else { barra.append(...topo.children); topo.remove(); }
    app.innerHTML = ""; app.appendChild(raizEd);
    if (opts.monitor) opts.monitor.appendChild(mon); else monSolto = mon; // só leitura: sem monitor (a revisão mostra o vídeo dela)
    if (leitura) raizEd.classList.add("ed-leitura");
    opts.barra?.classList.toggle("ed-ro", leitura);
  }
  const $e = (s) => app.querySelector(s) || opts.monitor?.querySelector(s) || opts.barra?.querySelector(s) || opts.props?.querySelector(s) || monSolto?.querySelector(s);
  let mkSel = null; // marcador/nota selecionado na régua ("m<t>" ou "n<id>"): só ele pode ser arrastado
  const area = $e("#ed-area"), linhas = $e("#ed-linhas"), regua = $e("#ed-regua"), agulha = $e("#ed-agulha"), palco = $e("#ed-palco"), tela = $e("#ed-tela");

  // ---------------------------------------------------------------- carregar / salvar
  async function carregar() {
    try { proj = await api(`/api/projects/${id}`); } catch (e) { $e("#ed-estado").textContent = "erro: " + e.message; return; }
    $e("#ed-nome").textContent = proj.name || "Edição";
    const r = await api(`/api/projects/${id}/edicao`).catch((e) => ({ erro: e.message }));
    if (!r.existe) return leitura ? montarEsboco() : telaPreparar(r);
    ed = r.edicao; pronto(r);
  }
  // projeto sem preparo: a mesma timeline, montada na hora das faixas que o faixas.js lê do HTML (só leitura, sem camadas nem
  // monitor; o vídeo é o da revisão). Blocos que se sobrepõem na mesma faixa vão para trilhas próprias (Filmagem, Filmagem 2…)
  async function montarEsboco() {
    if (proj.type === "video") return montarEsbocoVideo();
    let fx; try { fx = await api(`/api/projects/${id}/faixas?file=`); } catch (e) { $e("#ed-estado").textContent = "erro: " + e.message; return; }
    if (!vivo) return;
    const SOM = { voz: "som:voz", trilha: "som:trilha", sfx: "som:sfx", vinheta: "som:vinheta" };
    const trilhas = [], clipes = []; let n = 0, fim = 0;
    for (const f of fx.faixas || []) {
      const audio = f.tipo === "audio", faixa = audio ? SOM[f.id] || "som:" + f.id : f.id, fins = [], grupos = [];
      for (const b of [...(f.blocos || [])].sort((x, y) => x.ini - y.ini)) {
        let i = fins.findIndex((x) => x <= b.ini + 1e-3); if (i < 0) i = fins.length;
        fins[i] = b.ini + b.dur; (grupos[i] = grupos[i] || []).push(b); fim = Math.max(fim, b.ini + b.dur);
      }
      if (!grupos.length) grupos.push([]);
      grupos.forEach((bs, i) => {
        const tid = `${audio ? "a" : "v"}-${f.id}-${i}`;
        trilhas.push({ id: tid, tipo: audio ? "audio" : "video", nome: f.nome + (i ? " " + (i + 1) : ""), faixa });
        for (const b of bs) clipes.push({ id: "c" + ++n, trilha: tid, ini: b.ini, dur: b.dur, in: 0, vel: b.som?.rate || 1, nome: b.nome || "", midia: "",
          props: b.som ? { vol: Math.round((b.som.vol ?? 1) * 100) } : {}, kf: {} });
      });
    }
    ed = { esboco: true, trilhas, clipes, midias: {}, marcadores: [], excluidos: [], fps: proj.fps || 30, duracao: fx.total || fim || 1 };
    pronto({});
  }
  // vídeo importado (02/12/2026): a mesma timeline da revisão HyperFrames, só leitura, com o arquivo inteiro numa trilha de vídeo e o
  // som dele numa de áudio, com a forma de onda (picos da rota waveform). opts.arquivo() diz qual versão a revisão está tocando
  async function montarEsbocoVideo() {
    const rel = opts.arquivo?.() || proj.videos?.find((v) => v.playable)?.rel || "";
    const q = encodeURIComponent(rel);
    const [info, onda] = await Promise.all([api(`/api/projects/${id}/videoinfo?file=${q}`).catch(() => ({})), api(`/api/projects/${id}/waveform?file=${q}&n=1600`).catch(() => ({}))]);
    if (!vivo) return;
    const d = info.duration || opts.duracao?.() || 1, nome = rel.split("/").pop() || "Vídeo";
    ed = { esboco: true, importado: true, fps: Math.round(info.fps || 30) || 30, duracao: d, midias: {}, marcadores: [], excluidos: [],
      trilhas: [{ id: "v-video", tipo: "video", nome: "Vídeo", faixa: "cortes" }, { id: "a-video", tipo: "audio", nome: "Som do vídeo", faixa: "som:voz" }],
      clipes: [{ id: "c1", trilha: "v-video", ini: 0, dur: d, in: 0, vel: 1, nome, midia: "", props: {}, kf: {} },
        { id: "c2", trilha: "a-video", ini: 0, dur: d, in: 0, vel: 1, nome: "Som de " + nome, midia: "", props: {}, kf: {}, onda: caminhoOnda(onda.peaks) }] };
    pronto({});
  }
  // forma de onda espelhada como um SVG esticado na largura do clipe (desenhado uma vez; o zoom só estica)
  function caminhoOnda(picos) {
    if (!picos?.length) return "";
    const n = picos.length; let cima = "", baixo = "";
    for (let i = 0; i < n; i++) { const a = Math.max(0.02, Math.min(1, picos[i] || 0)) * 48; cima += `L${i} ${(50 - a).toFixed(1)}`; baixo = `L${i} ${(50 + a).toFixed(1)}` + baixo; }
    return `<svg class="ed-onda" viewBox="0 0 ${n - 1 || 1} 100" preserveAspectRatio="none"><path d="M0 50${cima}${baixo}Z"/></svg>`;
  }
  function pronto(r) {
    fps = ed.fps || 30; dur = ed.duracao || 1;
    app.querySelector(".ed")?.classList.toggle("ed-esboco", !!ed.esboco);
    ed.marcadores = ed.marcadores || []; ed.excluidos = ed.excluidos || [];
    { const vistos = new Set(); let n = Math.max(0, ...ed.clipes.map((c) => +String(c.id).slice(1) || 0)); for (const c of ed.clipes) { if (vistos.has(c.id)) c.id = "c" + ++n; vistos.add(c.id); } } // id repetido (edição antiga) vira id novo
    $e("#ed-mudou").hidden = $e("#ed-atualizar").hidden = !r.htmlMudou;
    $e("#ed-dur").textContent = tc(dur);
    $e("#ed-estado").textContent = ed.importado ? "vídeo importado: só leitura (a versão nova vem do arquivo)" : ed.esboco ? "timeline ainda não preparada: só leitura (✎ Preparar timeline, no alto, libera a edição)" : leitura ? "edição desligada: timeline travada (ligue a edição para mexer)" : ed.ativa === false ? "edição desligada (a revisão usa o vídeo da IA)" : "salvo";
    if (ed.falhas?.length) toast(`Ficaram fora da timeline (não renderizaram): ${ed.falhas.join(", ")}. Tente "Preparar de novo" no ⋯.`);
    largAnt = area.clientWidth; ajustarPalco(); zoomCaber(); desenhar(); pintarProps();
  }
  function telaPreparar() {
    $e(".ed-meio").innerHTML = `<div class="ed-prep"><h2>Timeline ainda não preparada</h2><p>Preparar renderiza cada faixa do projeto separada (filmagem, textos, gráficos, cada efeito, fundos) para você mexer como num programa de edição. Leva alguns minutos e roda em segundo plano.</p><button class="primary" id="ed-prep-ok">Preparar timeline</button><pre id="ed-prep-log"></pre></div>`;
    $e(".ed-tl").hidden = true;
    $e("#ed-prep-ok").onclick = preparar;
    acompanharJob();
  }
  async function preparar() {
    try { await api(`/api/projects/${id}/edicao-preparar`, { method: "POST" }); } catch (e) { return toast("Não deu: " + e.message); }
    toast("Preparando a timeline… pode seguir usando o EditClau; aviso quando terminar.");
    acompanharJob(true);
  }
  let jobT = null;
  function acompanharJob(recarregarAoFim) {
    clearInterval(jobT);
    const passo = async () => {
      let j; try { j = await api(`/api/projects/${id}/job`); } catch { return; }
      const el = $e("#ed-job"), logEl = $e("#ed-prep-log");
      if (!j || !j.state) { if (el) el.hidden = true; return; }
      const rodando = j.state === "rodando" || j.state === "fila";
      const nome = j.kind === "preparar" ? "Preparando timeline" : j.kind === "render" ? "Renderizando prévia" : "Trabalhando";
      const its = (j.itens || []).filter((x) => x.estado === "rodando").map((x) => x.nome).join(" · ");
      if (el) { el.hidden = !rodando; el.textContent = `${nome}${j.pct != null ? " " + Math.round(j.pct) + "%" : ""}${its ? " · " + its : ""}`; }
      if (logEl) logEl.textContent = (j.log || "").split(/\r?\n/).filter((l) => !l.startsWith("@ec-")).slice(-14).join("\n");
      if (!rodando) {
        clearInterval(jobT); jobT = null;
        if (j.kind === "preparar" && recarregarAoFim !== false) { if (j.state === "ok") { toast("Timeline pronta"); if (emb) opts.aoMudarAtiva?.(true); else renderEdicao(id); } else if (j.state === "erro") toast("O preparo falhou: veja o log"); }
        if (j.kind === "render" && j.state === "ok" && recarregarAoFim) toast("Prévia renderizada a partir da edição ✓");
      }
    };
    passo(); jobT = setInterval(passo, 1500);
  }
  function snapshot() { return JSON.stringify({ trilhas: ed.trilhas, clipes: ed.clipes, marcadores: ed.marcadores, excluidos: ed.excluidos }); }
  function restaurar(s) { Object.assign(ed, JSON.parse(s)); }
  // toda mudança passa aqui: guarda o antes (desfazer), aplica, redesenha e salva (com atraso curto, juntando mudanças seguidas)
  function mudar(fn) {
    if (leitura) return;
    const antes = snapshot();
    const r = fn();
    if (r === false || snapshot() === antes) return;
    desf.push(antes); if (desf.length > 150) desf.shift(); refaz = [];
    pos();
  }
  function pos() { sujo = true; $e("#ed-estado").textContent = "salvando…"; clearTimeout(salvando); salvando = setTimeout(salvar, 500); desenhar(); pintarProps(); }
  async function salvar() {
    if (!sujo || !ed || leitura) return; sujo = false;
    try {
      const r = await api(`/api/projects/${id}/edicao`, { method: "PUT", body: { base: ed.atualizado, edicao: { trilhas: ed.trilhas, clipes: ed.clipes, marcadores: ed.marcadores, excluidos: ed.excluidos } } });
      ed.atualizado = r.atualizado; $e("#ed-estado").textContent = "salvo";
    } catch (e) {
      $e("#ed-estado").textContent = "não salvou";
      toast("Não salvei: " + e.message);
      if (e.dados?.edicao) { ed = e.dados.edicao; desenhar(); pintarProps(); }
    }
  }
  function desfazer() { if (!desf.length) return toast("Nada para desfazer"); refaz.push(snapshot()); restaurar(desf.pop()); limparSel(); pos(); }
  function refazer() { if (!refaz.length) return toast("Nada para refazer"); desf.push(snapshot()); restaurar(refaz.pop()); limparSel(); pos(); }
  function limparSel() { for (const cid of [...sel]) if (!clipe(cid)) sel.delete(cid); }

  // ---------------------------------------------------------------- operações de clipe
  // sobrescrever (como o Premiere): o que cair por cima de outro clipe na mesma trilha corta o de baixo
  function sobrescrever(tid, a, b, exceto) {
    for (const c of [...ed.clipes]) {
      if (c.trilha !== tid || exceto.has(c.id)) continue;
      const ci = c.ini, cf = c.ini + c.dur; if (cf <= a + 1e-6 || ci >= b - 1e-6) continue;
      if (ci >= a - 1e-6 && cf <= b + 1e-6) { removerClipe(c, false); continue; }
      if (ci < a && cf > b) { const d = dividir(c, a); if (d) aparar(d, b, "ini"); continue; }
      if (ci < a) aparar(c, a, "fim"); else aparar(c, b, "ini");
    }
  }
  function aparar(c, tempo, lado) {
    const m = midia(c), v = c.vel || 1;
    if (lado === "fim") { c.dur = r3(Math.max(MIN, tempo - c.ini)); }
    else { const d = tempo - c.ini; c.in = r3(c.in + d * v); c.dur = r3(Math.max(MIN, c.dur - d)); c.ini = r3(tempo); deslocarKf(c, -d); }
    if (m.dur && c.in + c.dur * v > m.dur + 1e-3) c.dur = r3(Math.max(MIN, (m.dur - c.in) / v));
  }
  function deslocarKf(c, d) { for (const p in c.kf || {}) c.kf[p] = c.kf[p].map((k) => ({ ...k, t: r3(k.t + d) })); }
  function dividir(c, tempo) {
    if (tempo <= c.ini + MIN || tempo >= c.ini + c.dur - MIN) return null;
    const n = JSON.parse(JSON.stringify(c)); n.id = novoId();
    const d = tempo - c.ini, v = c.vel || 1;
    c.dur = r3(d); c.transOut = 0;
    n.ini = r3(tempo); n.in = r3(c.in + d * v); n.dur = r3(n.dur - d); n.transIn = 0; deslocarKf(n, -d);
    if (midia(c).tipo === "audio") { c.fadeOut = Math.min(c.fadeOut || 0, 0.015) || 0.015; n.fadeIn = 0.015; }
    ed.clipes.push(n); return n;
  }
  function removerClipe(c, registrar = true) {
    ed.clipes = ed.clipes.filter((x) => x !== c); sel.delete(c.id);
    // trecho do projeto que o editor tirou: não volta ao atualizar a timeline (a menos que outro clipe ainda use a mesma origem)
    if (registrar && c.orig && !ed.clipes.some((x) => x.orig && x.orig.faixa === c.orig.faixa && x.orig.ini === c.orig.ini && x.orig.dur === c.orig.dur))
      ed.excluidos.push({ faixa: c.orig.faixa, ini: c.orig.ini, dur: c.orig.dur });
  }
  function apagarSel(fechar) {
    if (!sel.size) return;
    mudar(() => {
      const cs = [...sel].map(clipe).filter(Boolean).filter((c) => !trilha(c.trilha)?.travada);
      for (const c of cs) {
        removerClipe(c);
        if (fechar) for (const o of ed.clipes) if (o.trilha === c.trilha && o.ini >= c.ini + c.dur - 1e-6) o.ini = r3(o.ini - c.dur);
      }
    });
  }
  function dividirNoCursor() {
    const alvos = sel.size ? [...sel].map(clipe).filter(Boolean) : ed.clipes.filter((c) => !trilha(c.trilha)?.travada);
    mudar(() => { let n = 0; for (const c of alvos) if (t > c.ini + MIN && t < c.ini + c.dur - MIN && !trilha(c.trilha)?.travada) { dividir(c, t); n++; } return n > 0; });
  }
  function copiar() { clipboard = [...sel].map(clipe).filter(Boolean).map((c) => JSON.parse(JSON.stringify(c))); if (clipboard.length) toast(`${clipboard.length} clipe(s) copiado(s)`); }
  function colar(tempo) {
    if (!clipboard.length) return;
    const ini0 = Math.min(...clipboard.map((c) => c.ini));
    mudar(() => {
      sel.clear();
      for (const c0 of clipboard) {
        if (!trilha(c0.trilha)) continue;
        const c = JSON.parse(JSON.stringify(c0)); c.id = novoId(); c.ini = r3(tempo + (c0.ini - ini0));
        sobrescrever(c.trilha, c.ini, c.ini + c.dur, new Set()); ed.clipes.push(c); sel.add(c.id);
      }
    });
  }
  function duplicar() { if (!sel.size) return; const cs = [...sel].map(clipe).filter(Boolean); copiar(); colar(Math.max(...cs.map((c) => c.ini + c.dur))); }
  function empurrar(d) {
    if (!sel.size) return;
    mudar(() => { const cs = [...sel].map(clipe).filter((c) => c && !trilha(c.trilha)?.travada); for (const c of cs) c.ini = r3(Math.max(0, c.ini + d)); const ids = new Set(cs.map((c) => c.id)); for (const c of cs) sobrescrever(c.trilha, c.ini, c.ini + c.dur, ids); });
  }
  function pontosDeCorte() { const s = new Set([0, dur]); for (const c of ed.clipes) { s.add(r3(c.ini)); s.add(r3(c.ini + c.dur)); } return [...s].sort((a, b) => a - b); }
  function irPonto(dir) { const ps = pontosDeCorte(); const p = dir > 0 ? ps.find((x) => x > t + 1e-3) : [...ps].reverse().find((x) => x < t - 1e-3); if (p != null) irPara(p); }

  // ---------------------------------------------------------------- trilhas
  function novaTrilha(tipo) {
    mudar(() => {
      const n = doTipo(tipo).length + 1, idT = (tipo === "video" ? "v-n" : "a-n") + Date.now().toString(36);
      const tr = { id: idT, tipo, nome: tipo === "video" ? `Vídeo ${n}` : `Áudio ${n}`, faixa: null };
      if (tipo === "video") ed.trilhas.unshift(tr); else ed.trilhas.push(tr);
    });
  }
  function moverTrilha(tid, dir) {
    mudar(() => {
      const i = ed.trilhas.findIndex((x) => x.id === tid), tr = ed.trilhas[i];
      let j = i + dir; while (ed.trilhas[j] && ed.trilhas[j].tipo !== tr.tipo) j += dir;
      if (!ed.trilhas[j]) return false;
      ed.trilhas.splice(i, 1); ed.trilhas.splice(j, 0, tr);
    });
  }
  function apagarTrilha(tid) {
    if (ed.clipes.some((c) => c.trilha === tid)) return toast("Tire os clipes desta trilha antes de apagar");
    mudar(() => { ed.trilhas = ed.trilhas.filter((x) => x.id !== tid); });
  }

  // coluna dos nomes recolhível: só o ícone de cada trilha (e um nome curto embaixo); o nome inteiro fica no título
  function iconeTrilha(tr) {
    const f = String(tr.faixa || "");
    if (tr.tipo === "audio") return f === "som:voz" ? "audio" : f === "som:sfx" ? "faisca" : "som";
    return f === "cortes" ? "filme" : f === "textos" || f === "legendas" ? "texto" : f === "textos-graficos" ? "titulo" : f === "graficos" ? "imagem"
      : f === "recortes" ? "pessoa" : f === "fundos" ? "grade" : f.startsWith("efeitos") ? "faisca" : "midia";
  }
  function siglaTrilha(tr) { const n = String(tr.nome || "").split("·").pop().trim(); return n.length > 5 ? n.slice(0, 4) + "." : n; }
  let cabMini = false; try { cabMini = localStorage.getItem("ed-cab-mini") === "1"; } catch {}
  function pintarCab() {
    app.querySelector(".ed")?.classList.toggle("cab-mini", cabMini);
    const b = $e("#ed-cab-tog"); if (b) { b.textContent = cabMini ? "»" : "«"; b.title = cabMini ? "Mostrar os nomes das faixas" : "Recolher os nomes das faixas (só ícones)"; }
  }
  pintarCab();
  $e("#ed-cab-tog").onclick = () => { cabMini = !cabMini; try { localStorage.setItem("ed-cab-mini", cabMini ? "1" : "0"); } catch {} pintarCab(); };

  // ---------------------------------------------------------------- desenho da timeline
  const xDe = (s) => s * pps, sDe = (x) => x / pps;
  let altF = 1; // altura das faixas (0,8 a 4,5), como na timeline da revisão
  function alturas() { let y = REG; return ed.trilhas.map((tr) => { const h = Math.round((tr.tipo === "video" ? H_V : H_A) * altF), r = { tr, y, h }; y += h + 1; return r; }); }
  function desenhar() {
    if (!ed) return;
    const largura = Math.max(area.clientWidth, xDe(dur) + 24), hs = alturas(), alt = (hs.length ? hs[hs.length - 1].y + hs[hs.length - 1].h : REG) + 30;
    $e("#ed-in").style.width = largura + "px"; $e("#ed-in").style.height = alt + "px";
    // régua (traços desenhados num canvas só na parte visível) + marcadores; as notas da revisão: bolinha na régua e linha
    // atravessando a timeline inteira (amarela pendente, verde feita)
    let rg = "", nl = "";
    for (const m of ed.marcadores) rg += `<span class="ed-mk${mkSel === "m" + m.t ? " sel" : ""}" data-mk="${m.t}" style="left:${xDe(m.t)}px" title="${esc(m.texto || "Marcador")} (${tc(m.t)}) · botão direito apaga"></span>`;
    for (const n of opts.notas?.() || []) {
      const cls = n.feito ? " feito" : "";
      rg += `<span class="ed-nt${cls}${mkSel === "n" + n.id ? " sel" : ""}" data-mk="${n.t}" data-nota="${esc(n.id || "")}" style="left:${xDe(n.t)}px" title="Nota ${esc(n.tc || tc(n.t))}${n.feito ? " (feita)" : ""}: ${esc(String(n.texto || "").slice(0, 120))}"></span>`;
      nl += `<i class="${cls}" data-nota="${esc(n.id || "")}" style="left:${xDe(n.t)}px"></i>`;
    }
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
      nl += `<b class="ed-trfundo sel" style="left:${x}px;width:${w}px"></b><span class="ed-tracoes" style="left:${x + 4}px"><b>${esc(sl.rotulo || "")}</b>${sl.ok ? `<button data-trv="criar" title="Refazer só este pedaço do vídeo, como projeto à parte">✂ Refazer só este trecho</button>` : `<i>${sl.ini == null ? "marque a entrada (I)" : "marque a saída (O)"}</i>`}<button data-trv="limpar" class="x" title="Tirar a marcação (Esc)">×</button></span>`;
    }
    $e("#ed-regua-mk").innerHTML = rg + `<div class="ed-fimseq" style="left:${xDe(dur)}px" title="Fim do vídeo"></div>`;
    $e("#ed-ntlin").innerHTML = nl; $e("#ed-ntlin").style.height = alt + "px";
    desenharRegua();
    let h = "", hc = "";
    for (const { tr, y, h: hh } of hs) {
      const cor = corDe(tr);
      h += `<div class="ed-linha ${tr.tipo}${tr.oculta || tr.mudo ? " off" : ""}${tr.travada ? " trav" : ""}" data-tr="${tr.id}" style="top:${y}px;height:${hh}px;--cor:${cor}">`;
      for (const c of ed.clipes.filter((x) => x.trilha === tr.id)) {
        const kfs = Object.values(c.kf || {}).flat().map((k) => k.t).filter((x) => x >= 0 && x <= c.dur);
        h += `<div class="ed-clip${sel.has(c.id) ? " sel" : ""}" data-c="${c.id}" style="left:${xDe(c.ini)}px;width:${Math.max(2, xDe(c.dur))}px" title="${esc(c.nome || "")}\n${tc(c.ini)} → ${tc(c.ini + c.dur)} (${c.dur.toFixed(2)} s)${(c.vel || 1) !== 1 ? `\nvelocidade ${Math.round(c.vel * 100)}%` : ""}">`
          + `<s class="ed-h ed-hi"></s>${c.onda || ""}<b>${esc(c.nome || "")}</b>${(c.vel || 1) !== 1 ? `<em>${Math.round(c.vel * 100)}%</em>` : ""}`
          + (c.transIn > 0 ? `<u class="ed-tri" style="width:${xDe(c.transIn)}px"></u>` : "") + (c.transOut > 0 ? `<u class="ed-tro" style="width:${xDe(c.transOut)}px"></u>` : "")
          + [...new Set(kfs)].map((k) => `<i class="ed-kf" style="left:${xDe(k)}px"></i>`).join("") + `<s class="ed-h ed-hf"></s></div>`;
      }
      h += `</div>`;
      hc += `<div class="ed-tcab ${tr.tipo}" data-tr="${tr.id}" style="top:${y}px;height:${hh}px;--cor:${cor}"><span class="ed-tic" title="${esc(tr.nome)}">${ic(iconeTrilha(tr))}<small>${esc(siglaTrilha(tr))}</small></span><span class="ed-tnome" title="Dois cliques: renomear">${esc(tr.nome)}</span><span class="ed-tbt">`
        + (tr.tipo === "video" ? `<button data-a="oculta" class="olho${tr.oculta ? "" : " on"}" title="${tr.oculta ? "Trilha escondida: clique para mostrar" : "Mostrar / esconder a trilha"}">${ic(tr.oculta ? "olhooff" : "olho")}</button>`
          : `<button data-a="mudo" class="${tr.mudo ? "on m" : ""}" title="Mudo">M</button><button data-a="solo" class="${tr.solo ? "on s" : ""}" title="Solo">S</button>`)
        + `<button data-a="travada" class="trava${tr.travada ? " on" : ""}" title="${tr.travada ? "Trilha travada: clique para destravar" : "Travar a trilha (não deixa mexer)"}">${ic(tr.travada ? "trava" : "destrava")}</button><button data-a="sobe" title="Subir">${ic("cima")}</button><button data-a="desce" title="Descer">${ic("baixo")}</button>${ed.clipes.some((c) => c.trilha === tr.id) ? "" : `<button data-a="apaga" title="Apagar trilha vazia">${ic("x")}</button>`}</span></div>`;
    }
    linhas.innerHTML = h; $e("#ed-cab-in").innerHTML = hc;
    $e("#ed-cab-in").style.height = alt + "px";
    $e("#ed-encaixe").classList.toggle("on", encaixe);
    app.querySelectorAll("[data-ferr]").forEach((b) => b.classList.toggle("on", b.dataset.ferr === ferramenta));
    area.classList.toggle("lamina", ferramenta === "c");
    $e("#ed-desf").disabled = !desf.length; $e("#ed-refaz").disabled = !refaz.length;
    moverAgulha();
  }
  function moverAgulha() { agulha.style.transform = `translateX(${xDe(t)}px)`; $e("#ed-tc").textContent = tc(t); }
  // régua como a do Premiere: rótulo a cada ~90 px (quadros, segundos ou minutos, conforme o zoom), traços pequenos entre eles e um
  // médio no meio. Só a parte visível é desenhada (a timeline pode passar de 40 mil px no zoom máximo)
  let reguaChave = "";
  function desenharRegua() {
    const cv = $e("#ed-regua-cv"); if (!cv || !ed) return;
    const w = area.clientWidth, h = REG, dpr = window.devicePixelRatio || 1;
    // o canvas fica na posição da rolagem: ao diminuir o zoom (Caber) ele mesmo seguraria a largura antiga e a timeline ficaria
    // rolada para o vazio depois do fim; então a rolagem é trazida para dentro da largura nova antes de posicionar o canvas
    const maxSl = Math.max(0, (parseFloat($e("#ed-in").style.width) || 0) - w);
    if (area.scrollLeft > maxSl) area.scrollLeft = maxSl;
    const sl = area.scrollLeft;
    const cor = (v, pad) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || pad;
    const chave = [w, sl, pps, dur, fps, dpr, document.documentElement.dataset.tema || ""].join("|");
    if (chave === reguaChave) return; reguaChave = chave;
    cv.style.left = sl + "px"; cv.style.width = w + "px";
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
  function zoomCaber() { pps = Math.max(2, (area.clientWidth - 24) / Math.max(1, dur)); sincZoom(); }
  const PPS_MIN = () => Math.max(2, (area.clientWidth - 24) / Math.max(1, dur)), PPS_MAX = 600;
  function sincZoom() { opts.zoomMudou?.(pps / PPS_MIN()); const z = $e("#ed-zoom"); if (!z) return; z.value = Math.round((Math.log(pps / PPS_MIN()) / Math.log(PPS_MAX / PPS_MIN())) * 1000) || 0; }
  function zoom(novo, ancoraX) {
    const s = sDe(area.scrollLeft + (ancoraX ?? area.clientWidth / 2));
    pps = Math.min(PPS_MAX, Math.max(PPS_MIN(), novo)); desenhar(); sincZoom();
    area.scrollLeft = xDe(s) - (ancoraX ?? area.clientWidth / 2);
  }
  const zEl = $e("#ed-zoom"); // embutido não tem: o zoom é o da timeline da revisão
  if (zEl) { zEl.oninput = (ev) => zoom(PPS_MIN() * Math.pow(PPS_MAX / PPS_MIN(), +ev.target.value / 1000)); zEl.ondblclick = () => { zoomCaber(); desenhar(); }; }
  const rodaZoom = (f, rx) => { if (opts.aoZoom) opts.aoZoom(f, rx); else zoom(pps * f, rx); };
  const rodaAltura = (dir) => { if (opts.aoAltura) opts.aoAltura(dir); else { altF = Math.min(4.5, Math.max(0.8, altF * (dir > 0 ? 1.25 : 0.8))); desenhar(); } };
  area.addEventListener("wheel", (e) => {
    e.preventDefault();
    const px1 = e.deltaMode === 1 ? 16 : 1, rx = e.clientX - area.getBoundingClientRect().left, pinca = (e.ctrlKey || e.metaKey) && !Number.isInteger(e.deltaY);
    if (pinca) return rodaZoom(Math.exp(-Math.max(-30, Math.min(30, e.deltaY)) * 0.01), rx);
    if (e.ctrlKey || e.metaKey) { area.scrollTop += e.deltaY * px1; return; } // Ctrl + roda: sobe e desce nas trilhas, mesmo com zoom
    if (e.altKey) { const d = e.deltaY || e.deltaX; if (d) rodaZoom(d < 0 ? 1.25 : 0.8, rx); return; }
    if (e.shiftKey) { const d = e.deltaY || e.deltaX; if (d) rodaAltura(d < 0 ? 1 : -1); return; } // o Windows manda Shift + roda como deltaX
    if (pps > PPS_MIN() * 1.01) area.scrollLeft += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * px1;
    else area.scrollTop += e.deltaY * px1;
  }, { passive: false });
  $e("#ed-cab").addEventListener("wheel", (e) => { // na coluna dos nomes: sobe e desce nas trilhas; Shift muda a altura
    e.preventDefault();
    if (e.shiftKey) { const d = e.deltaY || e.deltaX; if (d) rodaAltura(d < 0 ? 1 : -1); } else area.scrollTop += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
  }, { passive: false });
  area.addEventListener("scroll", () => { $e("#ed-cab-in").style.transform = `translateY(${-area.scrollTop}px)`; desenharRegua(); });

  // ---------------------------------------------------------------- mouse na timeline
  function linhaEm(clientY) { const y = clientY - area.getBoundingClientRect().top + area.scrollTop; return alturas().find((a) => y >= a.y && y < a.y + a.h) || null; }
  function pontosEncaixe(excluir) {
    const ps = [0, dur, t, ...ed.marcadores.map((m) => m.t)];
    for (const c of ed.clipes) if (!excluir.has(c.id)) ps.push(c.ini, c.ini + c.dur);
    return ps;
  }
  function encaixar(tempo, ps, mostrar = true) {
    if (!encaixe) return tempo;
    let melhor = tempo, dist = 8 / pps;
    for (const p of ps) if (Math.abs(p - tempo) < dist) { dist = Math.abs(p - tempo); melhor = p; }
    if (mostrar && melhor !== tempo) { const sn = $e("#ed-snap"); sn.hidden = false; sn.style.transform = `translateX(${xDe(melhor)}px)`; }
    return melhor;
  }
  function tempoNoMouse(e) { return Math.max(0, sDe(e.clientX - area.getBoundingClientRect().left + area.scrollLeft)); }
  area.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    ev.preventDefault(); // arrastar a agulha não seleciona texto (números da régua, nomes dos clipes)
    const el = ev.target.closest(".ed-clip"), mk = ev.target.closest(".ed-mk, .ed-nt");
    if (!mk && mkSel) { mkSel = null; area.querySelectorAll(".ed-mk.sel, .ed-nt.sel").forEach((x) => x.classList.remove("sel")); }
    if (mk) { // clique leva ao ponto; arrastar move (nota da revisão: a revisão grava; Alt + arrastar duplica a nota; marcador: só com a timeline liberada)
      pausar();
      const nota = mk.classList.contains("ed-nt") ? mk.dataset.nota : null, t0 = +mk.dataset.mk, x0 = ev.clientX;
      // marcador só arrasta depois de selecionado (20/11/2026): o 1º clique seleciona; com ele selecionado, arrastar move
      const chave = nota ? "n" + nota : "m" + t0, jaSel = mkSel === chave;
      const podeMover = jaSel && (nota ? !!opts.moverNota : !leitura);
      const linha = nota ? $e(`#ed-ntlin i[data-nota="${CSS.escape(nota)}"]`) : null;
      let novo = t0, moveu = false;
      try { mk.setPointerCapture(ev.pointerId); } catch {}
      if (podeMover) mk.classList.add("arrastando");
      const mv = (e) => {
        if (!podeMover || (!moveu && Math.abs(e.clientX - x0) < 4)) return;
        moveu = true;
        novo = Math.min(dur, Math.max(0, Math.round(tempoNoMouse(e) * fps) / fps));
        mk.style.left = xDe(novo) + "px"; if (linha) linha.style.left = xDe(novo) + "px";
        mk.classList.toggle("copiando", !!nota && e.altKey);
        irPara(novo);
      };
      const up = (e) => {
        mk.removeEventListener("pointermove", mv); mk.classList.remove("arrastando", "copiando");
        if (!moveu || Math.abs(novo - t0) < 0.5 / fps) { if (!moveu) { mkSel = chave; area.querySelectorAll(".ed-mk.sel, .ed-nt.sel").forEach((x) => x.classList.remove("sel")); mk.classList.add("sel"); irPara(t0); } else desenhar(); if (!moveu && nota) opts.clicarNota?.(nota); return; }
        if (nota) opts.moverNota(nota, novo, e.altKey);
        else mudar(() => { const m = ed.marcadores.find((x) => x.t === t0); if (!m) return false; m.t = r3(q(novo)); });
      };
      mk.addEventListener("pointermove", mv); mk.addEventListener("pointerup", up, { once: true });
      return;
    }
    if (leitura) { // travada: clicar só leva a agulha (e mostra os valores do clipe); arrastar desliza
      if (el) { sel = new Set([el.dataset.c]); desenhar(); pintarProps(); }
      irPara(tempoNoMouse(ev));
      const mv = (e) => irPara(tempoNoMouse(e)), up = () => document.removeEventListener("pointermove", mv);
      document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up, { once: true });
      return;
    }
    if (!el && ferramenta === "a" && !ev.target.closest(".ed-regua")) { // faixa para frente a partir do ponto clicado
      const l = linhaEm(ev.clientY), tm = tempoNoMouse(ev);
      sel = new Set(ed.clipes.filter((x) => (ev.shiftKey || x.trilha === l?.tr.id) && x.ini >= tm - 1e-6).map((x) => x.id)); desenhar(); pintarProps(); return;
    }
    if (!el) { // fundo ou régua: leva a agulha e arrasta
      if (!ev.shiftKey && !ev.target.closest(".ed-regua")) { sel.clear(); desenhar(); pintarProps(); }
      pausar(); irPara(tempoNoMouse(ev));
      const mv = (e) => irPara(encaixar(tempoNoMouse(e), pontosEncaixe(new Set()), false));
      const up = () => { document.removeEventListener("pointermove", mv); };
      document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up, { once: true });
      return;
    }
    const c = clipe(el.dataset.c); if (!c) return;
    ev.preventDefault();
    // dois cliques no mesmo clipe (o preventDefault acima corta o dblclick do navegador): agulha no começo dele
    const agora = performance.now(); if (ferramenta === "v" && ultimoClique.id === c.id && agora - ultimoClique.t < 350) { ultimoClique = {}; irPara(c.ini); return; } ultimoClique = { id: c.id, t: agora };
    if (ferramenta === "c") { const tm = encaixar(tempoNoMouse(ev), pontosEncaixe(new Set()), false); if (!trilha(c.trilha)?.travada) mudar(() => { dividir(c, q(tm)); }); return; }
    if (ferramenta === "a") { sel = new Set(ed.clipes.filter((x) => (ev.shiftKey || x.trilha === c.trilha) && x.ini >= c.ini - 1e-6).map((x) => x.id)); desenhar(); pintarProps(); arrastar(ev, c, null); return; }
    if (ev.shiftKey || ev.ctrlKey || ev.metaKey) { sel.has(c.id) ? sel.delete(c.id) : sel.add(c.id); desenhar(); pintarProps(); return; }
    if (!sel.has(c.id)) { sel.clear(); sel.add(c.id); }
    desenhar(); pintarProps();
    if (trilha(c.trilha)?.travada) return;
    const borda = ev.target.classList.contains("ed-hi") ? "ini" : ev.target.classList.contains("ed-hf") ? "fim" : null;
    arrastar(ev, c, borda);
  });
  let ultimoClique = {};
  function arrastar(ev, c, borda) {
    const antes = snapshot(), x0 = ev.clientX, linha0 = linhaEm(ev.clientY);
    let cs = [...sel].map(clipe).filter((x) => x && !trilha(x.trilha)?.travada);
    let duplicou = false, mexeu = false;
    const orig = new Map(cs.map((x) => [x.id, { ini: x.ini, dur: x.dur, in: x.in, vel: x.vel || 1, trilha: x.trilha, kf: JSON.stringify(x.kf || {}) }]));
    // cascata (B): os clipes que vêm depois na mesma trilha andam junto com a borda aparada
    const seguintes = borda && ferramenta === "b" ? ed.clipes.filter((x) => x.trilha === c.trilha && x.id !== c.id && x.ini >= c.ini + c.dur - 1e-6).map((x) => [x, x.ini]) : [];
    const ids = () => new Set(cs.map((x) => x.id)), ps = pontosEncaixe(ids());
    const mover = (e) => {
      const dx = e.clientX - x0; if (!mexeu && Math.abs(dx) < 3 && linhaEm(e.clientY) === linha0) return;
      mexeu = true; $e("#ed-snap").hidden = true;
      if (!duplicou && e.altKey && !borda) { // Alt + arrastar: duplica e move a cópia
        duplicou = true;
        const copias = cs.map((x) => { const n = JSON.parse(JSON.stringify(x)); n.id = novoId(); ed.clipes.push(n); return n; });
        for (const [i, x] of cs.entries()) { const o = orig.get(x.id); Object.assign(x, { ini: o.ini, dur: o.dur, in: o.in, trilha: o.trilha }); orig.set(copias[i].id, o); }
        cs = copias; sel = new Set(cs.map((x) => x.id));
      }
      const dt = sDe(dx);
      if (borda && ferramenta === "r") { // alongar taxa: muda a velocidade, o conteúdo inteiro cabe no novo tamanho
        const o = orig.get(c.id);
        if (borda === "fim") { const fim = encaixar(o.ini + o.dur + dt, ps), nd = Math.max(MIN, q(fim) - o.ini); c.dur = r3(nd); c.vel = r3(Math.max(0.1, Math.min(10, (o.vel * o.dur) / nd))); }
        else { const ini = Math.min(o.ini + o.dur - MIN, q(Math.max(0, encaixar(o.ini + dt, ps)))), nd = o.ini + o.dur - ini; c.ini = r3(ini); c.dur = r3(nd); c.vel = r3(Math.max(0.1, Math.min(10, (o.vel * o.dur) / nd))); }
      } else if (borda) {
        const o = orig.get(c.id), v = c.vel || 1, m = midia(c);
        if (borda === "fim") { let fim = encaixar(o.ini + o.dur + dt, ps); const max = m.dur ? o.ini + (m.dur - o.in) / v : Infinity; c.dur = r3(Math.max(MIN, Math.min(max, q(fim)) - o.ini)); }
        else { let ini = encaixar(o.ini + dt, ps); ini = Math.max(o.ini - o.in / v, Math.min(o.ini + o.dur - MIN, q(ini))); const d = ini - o.ini; c.ini = r3(ini); c.in = r3(o.in + d * v); c.dur = r3(o.dur - d); c.kf = JSON.parse(o.kf); deslocarKf(c, -d); if (seguintes.length) c.ini = o.ini; } // cascata: o começo fica onde estava
        if (seguintes.length) { const delta = borda === "fim" ? c.dur - o.dur : -(c.ini === o.ini ? o.dur - c.dur : 0); for (const [x, i0] of seguintes) x.ini = r3(Math.max(0, i0 + delta)); }
      } else {
        // move todos juntos; o principal encaixa pelo começo ou pelo fim, o que estiver mais perto
        const o = orig.get(c.id); let ini = o.ini + dt; const a = encaixar(ini, ps, false), z = encaixar(ini + o.dur, ps, false) - o.dur;
        ini = Math.abs(a - ini) <= Math.abs(z - ini) ? a : z; if (ini !== o.ini + dt) encaixar(ini === a ? a : z + o.dur, ps);
        const d = q(Math.max(-Math.min(...cs.map((x) => orig.get(x.id).ini)), ini - o.ini));
        // troca de trilha: quantas trilhas do mesmo tipo o mouse desceu ou subiu
        const l1 = linhaEm(e.clientY), tipo = trilha(c.trilha) && trilha(orig.get(c.id).trilha).tipo;
        const lista = doTipo(tipo).map((x) => x.id), i0 = lista.indexOf(orig.get(c.id).trilha), i1 = l1 && l1.tr.tipo === tipo ? lista.indexOf(l1.tr.id) : i0, di = i1 - i0;
        for (const x of cs) {
          const ox = orig.get(x.id); x.ini = r3(ox.ini + d);
          const lx = doTipo(trilha(ox.trilha).tipo).map((y) => y.id), alvo = lx[lx.indexOf(ox.trilha) + di];
          x.trilha = alvo && !trilha(alvo).travada ? alvo : ox.trilha;
        }
      }
      desenhar(); pintarProps();
    };
    const soltar = () => {
      area.removeEventListener("pointermove", mover); $e("#ed-snap").hidden = true;
      if (!mexeu) return;
      const s = ids(); for (const x of cs) sobrescrever(x.trilha, x.ini, x.ini + x.dur, s);
      if (snapshot() !== antes) { desf.push(antes); refaz = []; pos(); }
    };
    area.addEventListener("pointermove", mover); area.addEventListener("pointerup", soltar, { once: true });
  }
  area.addEventListener("contextmenu", (e) => {
    if (leitura) { e.preventDefault(); return; }
    const mk = e.target.closest(".ed-mk");
    if (mk) { e.preventDefault(); mudar(() => { ed.marcadores = ed.marcadores.filter((m) => m.t !== +mk.dataset.mk); }); return; }
    const el = e.target.closest(".ed-clip"); if (!el) return;
    e.preventDefault();
    const c = clipe(el.dataset.c); if (!sel.has(c.id)) { sel.clear(); sel.add(c.id); desenhar(); pintarProps(); }
    menu(e, [
      ["✂ Dividir no cursor (Ctrl+K)", dividirNoCursor, !(t > c.ini && t < c.ini + c.dur)],
      ["Duplicar (Ctrl+D)", duplicar], ["Copiar (Ctrl+C)", copiar], ["Colar no cursor (Ctrl+V)", () => colar(t), !clipboard.length],
      ["Apagar (Del)", () => apagarSel(false)], ["Apagar e fechar o buraco (Shift+Del)", () => apagarSel(true)],
      ["Levar o começo até o cursor", () => mudar(() => { if (t > c.ini && t < c.ini + c.dur) aparar(c, q(t), "ini"); else return false; })],
      ["Levar o fim até o cursor", () => mudar(() => { if (t > c.ini && t < c.ini + c.dur) aparar(c, q(t), "fim"); else return false; })],
      ["Restaurar propriedades", () => mudar(() => { const vol = c.props?.vol; c.props = midia(c).tipo === "audio" && vol != null ? { vol } : {}; c.kf = {}; c.transIn = c.transOut = 0; })],
    ]);
  });
  $e("#ed-cab-in").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-a]"), row = e.target.closest(".ed-tcab"); if (!b || !row || leitura) return;
    const tr = trilha(row.dataset.tr), a = b.dataset.a;
    if (a === "sobe") return moverTrilha(tr.id, -1);
    if (a === "desce") return moverTrilha(tr.id, 1);
    if (a === "apaga") return apagarTrilha(tr.id);
    mudar(() => { tr[a] = !tr[a]; });
  });
  $e("#ed-cab-in").addEventListener("dblclick", async (e) => {
    const n = e.target.closest(".ed-tnome"), row = e.target.closest(".ed-tcab"); if (!n || !row || leitura) return;
    const tr = trilha(row.dataset.tr), novo = await perguntarTexto("Nome da trilha", tr.nome);
    if (novo && novo.trim()) mudar(() => { tr.nome = novo.trim().slice(0, 40); });
  });
  function menu(ev, itens) {
    document.querySelectorAll(".cl-menu").forEach((x) => x.remove());
    const m = document.createElement("div"); m.className = "cl-menu ed-menu";
    m.innerHTML = itens.map(([rot, , off], i) => `<button data-i="${i}" ${off ? "disabled" : ""}><b>${esc(rot)}</b></button>`).join("");
    document.body.appendChild(m);
    m.style.top = Math.min(ev.clientY, innerHeight - m.offsetHeight - 8) + "px"; m.style.left = Math.min(ev.clientX, innerWidth - m.offsetWidth - 8) + "px";
    const fecha = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener("pointerdown", fecha, true); } };
    setTimeout(() => document.addEventListener("pointerdown", fecha, true));
    m.onclick = (e) => { const b = e.target.closest("[data-i]"); if (!b || b.disabled) return; m.remove(); document.removeEventListener("pointerdown", fecha, true); itens[+b.dataset.i][1](); };
  }

  // ---------------------------------------------------------------- monitor: as cópias leves empilhadas, tocando juntas
  function ajustarPalco() {
    if (!ed) return;
    const W = ed.w || 1080, H = ed.h || 1920, r = tela.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H) * 0.98;
    palco.style.width = W + "px"; palco.style.height = H + "px"; palco.style.transform = `translate(-50%,-50%) scale(${k})`;
    palco.dataset.k = k;
  }
  const pool = new Map(); // clipe -> { w, tr, v, a }
  function elemento(c, m) {
    let p = pool.get(c.id);
    if (p && p.src !== m.prev) { p.w?.remove(); p.a?.remove(); pool.delete(c.id); p = null; }
    if (p) return p;
    if (m.tipo === "audio") { const a = new Audio(mediaUrl(id, m.prev)); a.preload = "auto"; p = { a, src: m.prev }; }
    else if (m.tipo === "grao") { // grão nativo: ruído com mistura "overlay" sobre a filmagem (a mistura fica no wrapper, que está no mesmo plano das outras camadas)
      const w = document.createElement("div"); w.className = "ec-w"; w.style.mixBlendMode = "overlay";
      const tr = document.createElement("div"); tr.className = "ec-t"; const g = document.createElement("div"); g.className = "ec-grao";
      tr.appendChild(g); w.appendChild(tr); palco.appendChild(w); p = { w, tr, g, src: m.prev };
    }
    else {
      const w = document.createElement("div"); w.className = "ec-w"; const tr = document.createElement("div"); tr.className = "ec-t";
      const v = document.createElement("video"); v.src = mediaUrl(id, m.prev); v.muted = true; v.playsInline = true; v.preload = "auto";
      tr.appendChild(v); w.appendChild(tr); palco.appendChild(w); p = { w, tr, v, src: m.prev };
    }
    pool.set(c.id, p); return p;
  }
  function sincronizar(midiaEl, c, ativo) {
    const mt = c.in + (t - c.ini) * (c.vel || 1);
    if (!ativo) { if (!midiaEl.paused) midiaEl.pause(); return; }
    midiaEl.playbackRate = c.vel || 1;
    if (tocando) {
      if (midiaEl.paused) { try { midiaEl.currentTime = mt; } catch {} midiaEl.play().catch(() => {}); }
      else if (Math.abs(midiaEl.currentTime - mt) > 0.2) { try { midiaEl.currentTime = mt; } catch {} }
    } else {
      if (!midiaEl.paused) midiaEl.pause();
      if (!midiaEl.seeking && Math.abs(midiaEl.currentTime - mt) > 0.5 / fps) { try { midiaEl.currentTime = mt; } catch {} }
    }
  }
  function pintarMonitor() {
    if (!ed) return;
    const tv = ed.trilhas.filter((x) => x.tipo === "video"), solo = ed.trilhas.some((x) => x.tipo === "audio" && x.solo);
    const vistos = new Set();
    // vídeo: z de baixo (fim da lista) para cima (começo)
    tv.forEach((tr, i) => {
      const z = tv.length - i;
      for (const c of ed.clipes) {
        if (c.trilha !== tr.id) continue;
        const perto = t >= c.ini - 1.2 && t < c.ini + c.dur + 0.3; if (!perto) continue;
        const m = midia(c); if (!m.prev && m.tipo !== "grao") continue;
        const ativo = !tr.oculta && t >= c.ini && t < c.ini + c.dur, p = elemento(c, m); vistos.add(c.id);
        p.w.style.display = ativo ? "" : "none"; p.w.style.zIndex = z;
        if (p.g) { // grão: o ruído pula 12×/s (como no vídeo final), parado mostra o quadro da agulha
          if (ativo) { const passo = Math.floor((t - c.ini) * 12); p.g.style.backgroundPosition = `${passo * 37}px ${passo * 53}px`; p.w.style.opacity = valorEm(c, "opac", t - c.ini) / 100; }
          continue;
        }
        if (ativo) {
          const tl = t - c.ini;
          p.w.style.transform = `translate(${valorEm(c, "x", tl)}px,${valorEm(c, "y", tl)}px) rotate(${valorEm(c, "rot", tl)}deg) scale(${valorEm(c, "escala", tl) / 100})`;
          p.w.style.opacity = valorEm(c, "opac", tl) / 100;
          const b = valorEm(c, "blur", tl); p.w.style.filter = b ? `blur(${b}px)` : "";
          const cr = ["cropT", "cropD", "cropB", "cropE"].map((k) => valorEm(c, k, tl));
          p.w.style.clipPath = cr.some((x) => x) ? `inset(${cr[0]}% ${cr[1]}% ${cr[2]}% ${cr[3]}%)` : "";
          let o = 1; if (c.transIn > 0 && tl < c.transIn) o = tl / c.transIn; if (c.transOut > 0 && tl > c.dur - c.transOut) o = Math.min(o, (c.dur - tl) / c.transOut);
          p.tr.style.opacity = Math.max(0, Math.min(1, o));
          const so = val(c, "sOpac"); p.tr.style.filter = so > 0 ? `drop-shadow(${val(c, "sx")}px ${val(c, "sy")}px ${val(c, "sBlur")}px rgba(0,0,0,${so / 100}))` : "";
        } else if (!tocando && t < c.ini) { try { if (Math.abs(p.v.currentTime - c.in) > 0.05) p.v.currentTime = c.in; } catch {} } // pré-carrega o próximo
        sincronizar(p.v, c, ativo);
      }
    });
    // áudio
    for (const tr of ed.trilhas.filter((x) => x.tipo === "audio")) {
      const ouve = !tr.mudo && (!solo || tr.solo);
      for (const c of ed.clipes) {
        if (c.trilha !== tr.id) continue;
        const perto = t >= c.ini - 1 && t < c.ini + c.dur + 0.3; if (!perto) continue;
        const m = midia(c); if (!m.prev) continue;
        const ativo = ouve && t >= c.ini && t < c.ini + c.dur, p = elemento(c, m); vistos.add(c.id);
        if (ativo) {
          const tl = t - c.ini; let g = valorEm(c, "vol", tl) / 100;
          if (c.fadeIn > 0 && tl < c.fadeIn) g *= tl / c.fadeIn; if (c.fadeOut > 0 && tl > c.dur - c.fadeOut) g *= (c.dur - tl) / c.fadeOut;
          p.a.volume = mudoGeral ? 0 : Math.max(0, Math.min(1, g));
        }
        sincronizar(p.a, c, ativo && tocando);
      }
    }
    for (const [cid, p] of pool) if (!vistos.has(cid)) { p.v?.pause(); p.a?.pause(); p.w?.remove(); pool.delete(cid); }
    pintarCaixa();
  }
  // contorno do clipe selecionado no monitor (arrastar dentro do monitor muda a posição)
  function pintarCaixa() {
    const cx = $e("#ed-caixa"), c = sel.size === 1 ? clipe([...sel][0]) : null;
    if (!c || midia(c).tipo !== "video" || t < c.ini || t >= c.ini + c.dur) { cx.hidden = true; return; }
    const k = +palco.dataset.k || 1, W = ed.w, H = ed.h, tl = t - c.ini, r = tela.getBoundingClientRect();
    cx.hidden = false;
    cx.style.width = W * k + "px"; cx.style.height = H * k + "px";
    cx.style.transform = `translate(-50%,-50%) translate(${valorEm(c, "x", tl) * k}px,${valorEm(c, "y", tl) * k}px) rotate(${valorEm(c, "rot", tl)}deg) scale(${valorEm(c, "escala", tl) / 100})`;
    void r;
  }
  tela.addEventListener("pointerdown", (ev) => {
    if (leitura) return;
    const c = sel.size === 1 ? clipe([...sel][0]) : null;
    if (!c || midia(c).tipo !== "video" || t < c.ini || t >= c.ini + c.dur || trilha(c.trilha)?.travada) return;
    ev.preventDefault(); const antes = snapshot(), k = +palco.dataset.k || 1, x0 = ev.clientX, y0 = ev.clientY, tl = t - c.ini;
    const bx = valorEm(c, "x", tl), by = valorEm(c, "y", tl);
    const mv = (e) => { definir(c, "x", Math.round(bx + (e.clientX - x0) / k), true); definir(c, "y", Math.round(by + (e.clientY - y0) / k), true); pintarMonitor(); };
    const up = () => { tela.removeEventListener("pointermove", mv); if (snapshot() !== antes) { desf.push(antes); refaz = []; pos(); } };
    tela.addEventListener("pointermove", mv); tela.addEventListener("pointerup", up, { once: true });
  });

  // ---------------------------------------------------------------- tocar
  function irPara(s) { t = Math.max(0, Math.min(dur, s)); if (leitura) { opts.seek?.(t); moverAgulha(); pintarProps(true); seguirAgulha(true); return; } if (tocando) relogio = { t0: t, p0: performance.now() }; moverAgulha(); pintarProps(true); seguirAgulha(!tocando); }
  function tocar() { if (t >= dur - 1e-3) t = 0; const era = tocando; tocando = true; relogio = { t0: t, p0: performance.now() }; $e("#ed-play").textContent = "❚❚"; if (!era) dispA("play"); }
  function pausar() { const era = tocando; tocando = false; $e("#ed-play").textContent = "▶"; for (const p of pool.values()) { p.v?.pause(); p.a?.pause(); } if (era) dispA("pause"); }
  function laco() {
    if (!vivo) return;
    if (leitura) { // o tempo é o do vídeo da revisão
      const nt = opts.tempo?.() ?? t; if (Math.abs(nt - t) > 1e-4) { t = nt; moverAgulha(); pintarProps(true); seguirAgulha(!opts.tocando?.()); }
      requestAnimationFrame(laco); return;
    }
    if (tocando) { t = relogio.t0 + (performance.now() - relogio.p0) / 1000; if (t >= dur) { t = dur; pausar(); dispA("ended"); } moverAgulha(); seguirAgulha(); dispA("timeupdate"); }
    pintarMonitor();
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
  $e("#ed-play").onclick = () => (tocando ? pausar() : tocar());
  $e("#ed-ini").onclick = () => irPara(0); $e("#ed-fim").onclick = () => irPara(dur);
  $e("#ed-qa").onclick = () => irPara(q(t) - 1 / fps); $e("#ed-qp").onclick = () => irPara(q(t) + 1 / fps);

  // ---------------------------------------------------------------- propriedades (controles de efeito) com keyframes
  const GRUPOS_V = [
    ["Movimento", [["x", "Posição X", "px", 1], ["y", "Posição Y", "px", 1], ["escala", "Escala", "%", 0.5], ["rot", "Rotação", "°", 0.5]]],
    ["Opacidade e desfoque", [["opac", "Opacidade", "%", 0.5], ["blur", "Desfoque", "px", 0.2]]],
    ["Recorte", [["cropE", "Esquerda", "%", 0.2], ["cropD", "Direita", "%", 0.2], ["cropT", "Topo", "%", 0.2], ["cropB", "Base", "%", 0.2]]],
    ["Sombra", [["sOpac", "Opacidade", "%", 0.5, true], ["sx", "Distância X", "px", 0.5, true], ["sy", "Distância Y", "px", 0.5, true], ["sBlur", "Suavidade", "px", 0.5, true]]],
  ];
  const GRUPOS_A = [["Áudio", [["vol", "Volume", "%", 0.5]]]];
  const LIM = { sOpac: [0, 100], sBlur: [0, 200], opac: [0, 100], blur: [0, 200], escala: [0, 1000], cropE: [0, 100], cropD: [0, 100], cropT: [0, 100], cropB: [0, 100], vol: [0, 200] };
  // muda uma propriedade no tempo atual: com o cronômetro ligado grava/atualiza o keyframe do quadro; sem, muda o valor fixo
  function definir(c, p, v, semHistorico) {
    const [a, b] = LIM[p] || [-1e5, 1e5]; v = Math.max(a, Math.min(b, +v || 0));
    if (temKf(c, p)) {
      const tl = r3(Math.max(0, Math.min(c.dur, q(t - c.ini)))), k = c.kf[p], i = k.findIndex((x) => Math.abs(x.t - tl) < 0.5 / fps);
      if (i >= 0) k[i].v = v; else { const ant = [...k].reverse().find((x) => x.t < tl); k.push({ t: tl, v, ...(ant?.e ? { e: ant.e } : {}) }); k.sort((x, y) => x.t - y.t); }
    } else { c.props = c.props || {}; c.props[p] = v; }
    void semHistorico;
  }
  // gráfico de keyframes (como o do Premiere): com algum keyframe no clipe, os Controles de efeito ganham uma faixa de tempo do clipe ao
  // lado dos valores, com os ◆ de cada propriedade (arrastar muda o tempo; botão direito escolhe a curva ou apaga) e, aberta pela
  // setinha, a curva do valor (arrastar o ponto muda o valor e o tempo)
  const abertos = new Set();
  let kfSel = null; // { c, p, i } keyframe realçado (Del apaga)
  function cronometro(c, p) {
    mudar(() => {
      c.kf = c.kf || {};
      if (temKf(c, p)) { c.props = c.props || {}; c.props[p] = valorEm(c, p, t - c.ini); delete c.kf[p]; abertos.delete(p); }
      else { c.kf[p] = [{ t: r3(Math.max(0, Math.min(c.dur, q(t - c.ini)))), v: val(c, p) }]; abertos.add(p); }
    });
  }
  function kfAqui(c, p) {
    mudar(() => {
      const tl = r3(Math.max(0, Math.min(c.dur, q(t - c.ini)))), k = c.kf[p], i = k.findIndex((x) => Math.abs(x.t - tl) < 0.5 / fps);
      if (i >= 0) { k.splice(i, 1); if (!k.length) { c.props = c.props || {}; c.props[p] = valorEm(c, p, tl); delete c.kf[p]; } }
      else { const ant = [...k].reverse().find((x) => x.t < tl); k.push({ t: tl, v: r3(valorEm(c, p, tl)), ...(ant?.e ? { e: ant.e } : {}) }); k.sort((x, y) => x.t - y.t); }
    });
  }
  function apagarKf(c, p, i) {
    mudar(() => {
      const k = c.kf?.[p]; if (!k || !k[i]) return false;
      const v = k[i].v; k.splice(i, 1);
      if (!k.length) { c.props = c.props || {}; c.props[p] = v; delete c.kf[p]; abertos.delete(p); }
    });
    kfSel = null;
  }
  function irKf(c, p, dir) {
    const tl = t - c.ini, k = (c.kf[p] || []).map((x) => x.t);
    const alvo = dir > 0 ? k.find((x) => x > tl + 1e-3) : [...k].reverse().find((x) => x < tl - 1e-3);
    if (alvo != null) irPara(c.ini + alvo);
  }
  const pctKf = (c, tl) => (Math.max(0, Math.min(c.dur, tl)) / (c.dur || 1)) * 100;
  const faixaGraf = new Map(); // p -> [min, max] fixos enquanto arrasta um ponto do gráfico
  function escalaGraf(c, p) {
    if (faixaGraf.has(p)) return faixaGraf.get(p);
    const vs = c.kf[p].map((x) => x.v); let a = Math.min(...vs), b = Math.max(...vs);
    if (b - a < 1e-6) { const m = Math.max(1, Math.abs(a) * 0.1); a -= m; b += m; }
    const pad = (b - a) * 0.15; return [a - pad, b + pad];
  }
  const svgCurva = (c, p) => {
    const [a, b] = escalaGraf(c, p), n = 120, pts = [];
    for (let i = 0; i <= n; i++) { const tl = (c.dur * i) / n; pts.push(`${r3((i / n) * 1000)},${r3(100 - ((valorEm(c, p, tl) - a) / (b - a)) * 100)}`); }
    return `<svg viewBox="0 0 1000 100" preserveAspectRatio="none"><polyline points="${pts.join(" ")}" vector-effect="non-scaling-stroke"/></svg>`;
  };
  const icCrono = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M10 3h4M12 3v3M18.2 6.8l1.3-1.3"/></svg>`;
  let ultimaProps = "";
  function pintarProps(soValores) {
    const box = $e("#ed-props"); if (!ed || !box) return;
    const c = sel.size === 1 ? clipe([...sel][0]) : null;
    if (kfSel && (kfSel.c !== c || !c?.kf?.[kfSel.p]?.[kfSel.i])) kfSel = null;
    const chave = c ? c.id + "|" + JSON.stringify(c.kf) + "|" + c.ini + "|" + c.dur + "|" + [...abertos].join(",") + "|" + (kfSel ? kfSel.p + kfSel.i : "") : "n" + sel.size;
    if (soValores && c && chave === ultimaProps) { // só atualiza os números e a agulha (a agulha andou)
      const tl = t - c.ini;
      box.querySelectorAll("[data-p]").forEach((inp) => { if (document.activeElement !== inp) inp.value = r3(valorEm(c, inp.dataset.p, tl)); });
      box.querySelectorAll("[data-kfat]").forEach((b) => { const k = c.kf[b.dataset.kfat] || []; b.classList.toggle("on", k.some((x) => Math.abs(x.t - tl) < 0.5 / fps)); });
      const fora = tl < 0 || tl > c.dur;
      box.querySelectorAll(".kf-ag").forEach((ag) => { ag.hidden = fora; ag.style.left = pctKf(c, tl) + "%"; });
      const tcAg = box.querySelector(".kf-tcag"); if (tcAg) tcAg.textContent = fora ? "" : tc(t);
      return;
    }
    if (soValores && chave === ultimaProps) return;
    ultimaProps = chave;
    box.classList.toggle("leitura", leitura);
    if (!c) {
      box.classList.remove("com-kf");
      box.innerHTML = sel.size > 1 ? `<h3>${sel.size} clipes selecionados</h3><p class="hint">Arraste para mover juntos · Del apaga · Ctrl+D duplica.</p>`
        : `<h3>Controles de efeito</h3><p class="hint">Selecione um clipe na timeline para ver e animar as propriedades dele (posição, escala, rotação, opacidade, recorte, desfoque, velocidade, volume, transições).</p><p class="hint">O cronômetro liga os keyframes: com ele ligado, mudar um valor grava um keyframe no quadro da agulha. ◀ ▶ pulam entre keyframes; ◆ põe ou tira um keyframe ali.</p><p class="hint">Com keyframes, aparece ao lado a faixa de tempo do clipe: arraste os ◆ para mudar o tempo, botão direito para a curva (suavizar, acelerar…), e a setinha abre o gráfico do valor.</p><p class="hint">Arrastar sobre o nome de um valor muda o número; no monitor, arrastar move o clipe selecionado.</p>`
          + (leitura ? (ed?.importado ? `<p class="hint"><b>Vídeo importado:</b> a timeline mostra o arquivo inteiro e o som dele, só para navegar e marcar notas. Ajustes vêm numa versão nova do arquivo (botão de importar nova versão, no alto).</p>` : ed?.esboco ? `<p class="hint"><b>Timeline ainda não preparada:</b> aqui você vê as faixas do projeto. Para mexer (mover, aparar, posição, escala, keyframes), clique em ✎ Preparar timeline no alto.</p>` : `<p class="hint"><b>Edição desligada:</b> a timeline está travada. Ligue a edição (botão ✎ no alto) para mexer.</p>`) : "");
      return;
    }
    const au = midia(c).tipo === "audio", tr = trilha(c.trilha), grupos = au ? GRUPOS_A : GRUPOS_V, tl = t - c.ini;
    const comKf = grupos.some(([, ps]) => ps.some(([p]) => temKf(c, p)));
    box.classList.toggle("com-kf", comKf);
    const ag = () => `<i class="kf-ag" style="left:${pctKf(c, tl)}%"${tl < 0 || tl > c.dur ? " hidden" : ""}></i>`;
    const vazio = comKf ? `<span class="kf-lane vazia">${ag()}</span>` : "";
    const faixa = (p) => {
      if (!comKf) return "";
      if (!temKf(c, p)) return `<span class="kf-lane" data-lane="${p}">${ag()}</span>`;
      return `<span class="kf-lane" data-lane="${p}">${c.kf[p].map((k, i) => `<i class="kf-d e-${k.e || "lin"}${kfSel && kfSel.p === p && kfSel.i === i ? " on" : ""}" data-kfd="${p}" data-i="${i}" style="left:${pctKf(c, k.t)}%" title="${tc(c.ini + k.t)} · ${r3(k.v)}\n${CURVAS[k.e || "lin"]}\nArraste: muda o tempo · botão direito: curva ou apagar"></i>`).join("")}${ag()}</span>`;
    };
    const linha = ([p, rot, un, passo, fixo]) => {
      const kf = temKf(c, p), aqui = kf && c.kf[p].some((x) => Math.abs(x.t - tl) < 0.5 / fps), aberto = kf && abertos.has(p);
      let h = `<div class="ed-pl">`
        + `<span class="ed-pl-ic">${kf ? `<button class="ed-tw${aberto ? " on" : ""}" data-tw="${p}" title="${aberto ? "Fechar" : "Abrir"} o gráfico do valor">${ic("dir")}</button>` : "<i></i>"}${fixo ? "" : `<button class="ed-crono${kf ? " on" : ""}" data-crono="${p}" title="${kf ? "Desligar os keyframes (fica o valor da agulha)" : "Ligar keyframes (grava um no quadro da agulha)"}">${icCrono}</button>`}</span>`
        + `<label data-scrub="${p}" data-passo="${passo}" title="Arraste para mudar">${rot}</label><input type="number" step="${passo}" data-p="${p}" value="${r3(valorEm(c, p, tl))}"${leitura ? " disabled" : ""}><span class="ed-un">${un}</span>`
        + `<span class="ed-kfnav">${kf ? `<button data-kfp="${p}" data-d="-1" title="Keyframe anterior">${ic("esq")}</button><button data-kfat="${p}" class="${aqui ? "on" : ""}" title="Pôr / tirar keyframe aqui"><i></i></button><button data-kfp="${p}" data-d="1" title="Próximo keyframe">${ic("dir")}</button>` : ""}</span>`
        + faixa(p) + `</div>`;
      if (aberto) {
        const [a, b] = escalaGraf(c, p);
        h += `<div class="ed-pl ed-graf"><span class="kf-esc"><b>${r3(b)}</b><b>${r3(a)}</b></span><span class="kf-lane kf-graf" data-graf="${p}">${svgCurva(c, p)}`
          + c.kf[p].map((k, i) => `<i class="kf-g${kfSel && kfSel.p === p && kfSel.i === i ? " on" : ""}" data-kfg="${p}" data-i="${i}" style="left:${pctKf(c, k.t)}%;top:calc(6px + (100% - 12px) * ${r3(1 - (k.v - a) / (b - a))})" title="${tc(c.ini + k.t)} · ${r3(k.v)} ${un}\nArraste: valor (para cima e para baixo) e tempo (para os lados) · Shift: só o valor"></i>`).join("") + ag() + `</span></div>`;
      }
      return h;
    };
    const fixa = (rot, attr, step, v, un) => `<div class="ed-pl"><span class="ed-pl-ic"></span><label>${rot}</label><input type="number" step="${step}" data-t="${attr}" value="${v}"${leitura ? " disabled" : ""}><span class="ed-un">${un}</span><span class="ed-kfnav"></span>${vazio}</div>`;
    box.innerHTML = `<h3 title="${esc(c.nome || "")}">${esc(c.nome || "Clipe")}</h3><p class="hint">${esc(tr?.nome || "")} · ${tc(c.ini)} → ${tc(c.ini + c.dur)}${leitura ? (ed.importado ? " · <b>só leitura</b> (vídeo importado)" : ed.esboco ? " · <b>só leitura</b> (prepare a timeline para mexer)" : " · <b>travado</b> (edição desligada)") : ""}</p>
      ${comKf ? `<div class="ed-pl ed-kfcab"><span class="ed-pl-ic"></span><span></span><span></span><span></span><span class="kf-tcag">${tl < 0 || tl > c.dur ? "" : tc(t)}</span><span class="kf-lane kf-regua" data-lane="*"><b>${tc(c.ini)}</b><b>${tc(c.ini + c.dur)}</b>${ag()}</span></div>` : ""}
      <div class="ed-g"><b>Tempo</b>
        ${fixa("Início", "ini", r3(1 / fps), r3(c.ini), "s")}${fixa("Duração", "dur", r3(1 / fps), r3(c.dur), "s")}${fixa("Velocidade", "vel", 5, Math.round((c.vel || 1) * 100), "%")}
      </div>
      ${grupos.map(([g, ps]) => `<div class="ed-g"><b>${g}${leitura ? "" : `<button class="ed-reset" data-reset="${ps.map((x) => x[0]).join(",")}" title="Restaurar este grupo">↺</button>`}</b>${ps.map(linha).join("")}</div>`).join("")}
      ${au ? `<div class="ed-g"><b>Fades</b>${fixa("Entrada", "fadeIn", 0.05, r3(c.fadeIn || 0), "s")}${fixa("Saída", "fadeOut", 0.05, r3(c.fadeOut || 0), "s")}</div>`
        : `<div class="ed-g"><b>Transição (dissolver)</b>${fixa("Entrada", "transIn", 0.05, r3(c.transIn || 0), "s")}${fixa("Saída", "transOut", 0.05, r3(c.transOut || 0), "s")}</div>`}`;
  }
  const props = $e("#ed-props");
  props.addEventListener("change", (e) => {
    const c = sel.size === 1 ? clipe([...sel][0]) : null; if (!c || leitura) return;
    const inp = e.target;
    if (inp.dataset.p) return mudar(() => definir(c, inp.dataset.p, +inp.value));
    const k = inp.dataset.t; if (!k) return;
    const v = +inp.value;
    mudar(() => {
      if (k === "ini") { c.ini = r3(Math.max(0, q(v))); sobrescrever(c.trilha, c.ini, c.ini + c.dur, new Set([c.id])); }
      else if (k === "dur") { aparar(c, c.ini + Math.max(MIN, q(v)), "fim"); sobrescrever(c.trilha, c.ini, c.ini + c.dur, new Set([c.id])); }
      else if (k === "vel") { const nv = Math.max(0.1, Math.min(10, v / 100)), ov = c.vel || 1; c.dur = r3(Math.max(MIN, c.dur * ov / nv)); c.vel = r3(nv); const m = midia(c); if (m.dur && c.in + c.dur * nv > m.dur) c.dur = r3((m.dur - c.in) / nv); }
      else c[k] = r3(Math.max(0, Math.min(c.dur / (k.startsWith("trans") ? 2 : 1), v)));
    });
  });
  props.addEventListener("click", (e) => {
    const c = sel.size === 1 ? clipe([...sel][0]) : null; if (!c) return;
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.tw) { abertos.has(b.dataset.tw) ? abertos.delete(b.dataset.tw) : abertos.add(b.dataset.tw); return pintarProps(); }
    if (b.dataset.kfp) return irKf(c, b.dataset.kfp, +b.dataset.d);
    if (leitura) return;
    if (b.dataset.crono) return cronometro(c, b.dataset.crono);
    if (b.dataset.kfat) return kfAqui(c, b.dataset.kfat);
    if (b.dataset.reset) return mudar(() => { for (const p of b.dataset.reset.split(",")) { if (c.props) delete c.props[p]; if (c.kf) delete c.kf[p]; abertos.delete(p); } });
  });
  // tempo local (do clipe) sob o mouse numa faixa de keyframes
  const tlNaFaixa = (c, r, x) => { return Math.max(0, Math.min(c.dur, ((x - r.left) / Math.max(1, r.width)) * c.dur)); };
  props.addEventListener("pointerdown", (e) => {
    const c = sel.size === 1 ? clipe([...sel][0]) : null; if (!c || e.button !== 0) return;
    const d = e.target.closest(".kf-d, .kf-g"), lane = e.target.closest(".kf-lane");
    if (d) { // ◆ ou ponto do gráfico: realça; arrastar muda o tempo (e no gráfico também o valor)
      e.preventDefault();
      const p = d.dataset.kfd || d.dataset.kfg, i0 = +d.dataset.i, k = c.kf[p], kfObj = k[i0], graf = !!d.dataset.kfg, r = d.closest(".kf-lane").getBoundingClientRect(); // medir antes de redesenhar o painel
      kfSel = { c, p, i: i0 }; pintarProps();
      if (leitura) { irPara(c.ini + kfObj.t); return; }
      const antes = snapshot(), x0 = e.clientX, y0 = e.clientY, t0 = kfObj.t, v0 = kfObj.v;
      if (graf) faixaGraf.set(p, escalaGraf(c, p));
      const [ga, gb] = graf ? faixaGraf.get(p) : [0, 1], [la, lb] = LIM[p] || [-1e5, 1e5];
      let mexeu = false;
      const mv = (ev) => {
        if (!mexeu && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 3) return; mexeu = true;
        let nt = ev.shiftKey && graf ? t0 : q(Math.max(0, Math.min(c.dur, t0 + ((ev.clientX - x0) / Math.max(1, r.width)) * c.dur)));
        if (k.some((x) => x !== kfObj && Math.abs(x.t - nt) < 0.5 / fps)) nt = kfObj.t; // não cai em cima de outro keyframe
        kfObj.t = r3(nt);
        if (graf) kfObj.v = r3(Math.max(la, Math.min(lb, v0 - ((ev.clientY - y0) / Math.max(1, r.height - 12)) * (gb - ga))));
        k.sort((a, b) => a.t - b.t); kfSel = { c, p, i: k.indexOf(kfObj) };
        pintarProps();
      };
      const up = () => {
        document.removeEventListener("pointermove", mv); faixaGraf.delete(p);
        if (!mexeu) { irPara(c.ini + kfObj.t); pintarProps(); return; }
        if (snapshot() !== antes) { desf.push(antes); refaz = []; pos(); } else pintarProps();
      };
      document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up, { once: true });
      return;
    }
    if (lane) { // fundo da faixa: leva a agulha (dentro do clipe) e arrasta
      e.preventDefault(); const rl = lane.getBoundingClientRect(); if (kfSel) { kfSel = null; pintarProps(); }
      const ir = (ev) => irPara(c.ini + q(tlNaFaixa(c, rl, ev.clientX)));
      ir(e); const up = () => document.removeEventListener("pointermove", ir);
      document.addEventListener("pointermove", ir); document.addEventListener("pointerup", up, { once: true });
      return;
    }
    const lb = e.target.closest("[data-scrub]"); if (!lb || leitura) return; // arrastar sobre o nome muda o valor (como no Premiere)
    e.preventDefault(); const p = lb.dataset.scrub, passo = +lb.dataset.passo, x0 = e.clientX, v0 = valorEm(c, p, t - c.ini), antes = snapshot();
    const mv = (ev) => { definir(c, p, r3(v0 + (ev.clientX - x0) * passo * (ev.shiftKey ? 10 : 1)), true); pintarProps(true); const inp = props.querySelector(`[data-p="${p}"]`); if (inp) inp.value = r3(valorEm(c, p, t - c.ini)); };
    const up = () => { document.removeEventListener("pointermove", mv); if (snapshot() !== antes) { desf.push(antes); refaz = []; pos(); } };
    document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up, { once: true });
  });
  // botão direito no ◆: curva até o próximo keyframe, ir até ele, apagar
  props.addEventListener("contextmenu", (e) => {
    const d = e.target.closest(".kf-d, .kf-g"), c = sel.size === 1 ? clipe([...sel][0]) : null; if (!d || !c) return;
    e.preventDefault();
    const p = d.dataset.kfd || d.dataset.kfg, i = +d.dataset.i, k = c.kf[p][i]; kfSel = { c, p, i }; pintarProps();
    const ultimo = i === c.kf[p].length - 1;
    menu(e, [
      ...Object.entries(CURVAS).map(([id, rot]) => [`${(k.e || "lin") === id ? "● " : "○ "}${rot}${ultimo ? " (vale até o próximo)" : ""}`, () => mudar(() => { if (id === "lin") delete k.e; else k.e = id; }), leitura || ultimo]),
      ["Levar a agulha até este keyframe", () => irPara(c.ini + k.t)],
      ["Apagar este keyframe (Del)", () => apagarKf(c, p, i), leitura],
    ]);
  });

  // ---------------------------------------------------------------- barra e teclado
  app.querySelectorAll("[data-ferr]").forEach((b) => (b.onclick = () => { ferramenta = b.dataset.ferr; desenhar(); }));
  $e("#ed-encaixe").onclick = () => { encaixe = !encaixe; try { localStorage.setItem("ed-encaixe", encaixe ? "1" : "0"); } catch {} desenhar(); };
  $e("#ed-addv").onclick = () => novaTrilha("video"); $e("#ed-adda").onclick = () => novaTrilha("audio");
  $e("#ed-desf").onclick = desfazer; $e("#ed-refaz").onclick = refazer;
  $e("#ed-voltar").onclick = () => { location.hash = "#/p/" + id; };
  $e("#ed-atualizar").onclick = async () => { if (!await confirmar("Renderizar de novo as camadas que mudaram e reaplicar a sua edição sobre elas?")) return; await salvar(); preparar(); };
  $e("#ed-render").onclick = async () => {
    await salvar();
    try { await api(`/api/projects/${id}/render`, { method: "POST" }); toast("Renderizando a prévia a partir da edição…"); acompanharJob(true); } catch (e) { toast("Não deu: " + e.message); }
  };
  $e("#ed-mais").onclick = (e) => menu(e, ed?.esboco ? [
    ...(ed.importado ? [] : [["Preparar a timeline (libera a edição)", () => document.getElementById("b-edicao")?.click()]]),
    ["Caber o vídeo inteiro na timeline", () => { zoomCaber(); desenhar(); area.scrollLeft = 0; }],
  ] : [
    [ed?.ativa === false ? "Ligar a edição (a prévia passa a sair dela)" : "Desligar a edição (voltar ao vídeo da IA)", async () => {
      try { const r = await api(`/api/projects/${id}/edicao-ativa`, { method: "POST", body: { ativa: ed.ativa === false } }); ed.ativa = r.ativa; $e("#ed-estado").textContent = r.ativa ? "edição ligada" : "edição desligada (a revisão usa o vídeo da IA)"; toast(r.ativa ? "Edição ligada: renderize a prévia" : "Edição desligada"); opts.aoMudarAtiva?.(r.ativa); } catch (er) { toast(er.message); }
    }],
    ["Preparar de novo (renderiza as camadas e reaplica a edição)", async () => { await salvar(); preparar(); }],
    ["Caber o vídeo inteiro na timeline", () => { zoomCaber(); desenhar(); area.scrollLeft = 0; }],
  ]);
  let focoEditor = !emb, focoProps = false;
  const onFoco = (e) => { focoProps = !!props.contains(e.target); focoEditor = app.contains(e.target) || !!opts.props?.contains(e.target) || !!e.target.closest?.(".ed-na-barra"); };
  document.addEventListener("pointerdown", onFoco, true);
  const onKey = (e) => {
    if (!document.getElementById("ed") || leitura) return; // travada: as teclas são só as da revisão
    const tag = (e.target.tagName || "").toLowerCase(); if (tag === "input" || tag === "textarea" || e.target.isContentEditable) return;
    const k = e.key, ctrl = e.ctrlKey || e.metaKey;
    if (emb) {
      const transporte = [" ", "Home", "End"].includes(k) || ((k === "ArrowLeft" || k === "ArrowRight") && !e.altKey);
      if (transporte || !focoEditor) return;
      e.stopImmediatePropagation(); // a tecla é do editor: a revisão não faz a dela (ex.: Ctrl+Z da timeline, não das notas)
    }
    const feito = () => e.preventDefault();
    if (k === " ") { feito(); tocando ? pausar() : tocar(); }
    else if (ctrl && (k === "z" || k === "Z") && !e.shiftKey) { feito(); desfazer(); }
    else if (ctrl && ((k === "z" || k === "Z") && e.shiftKey || k === "y")) { feito(); refazer(); }
    else if (ctrl && k === "c") { feito(); copiar(); }
    else if (ctrl && k === "v") { feito(); colar(t); }
    else if (ctrl && k === "d") { feito(); duplicar(); }
    else if (ctrl && k === "k") { feito(); dividirNoCursor(); }
    else if (ctrl && k === "a") { feito(); sel = new Set(ed.clipes.map((c) => c.id)); desenhar(); pintarProps(); }
    else if ((k === "Delete" || k === "Backspace") && kfSel && focoProps) { feito(); apagarKf(kfSel.c, kfSel.p, kfSel.i); }
    else if (k === "Delete" || k === "Backspace") { feito(); apagarSel(e.shiftKey); }
    else if (k === "Escape") { sel.clear(); desenhar(); pintarProps(); }
    else if (k === "ArrowLeft" || k === "ArrowRight") { feito(); const d = k === "ArrowLeft" ? -1 : 1; if (e.altKey) empurrar(d * (e.shiftKey ? 10 : 1) / fps); else irPara(q(t) + d * (e.shiftKey ? 1 : 1 / fps)); }
    else if (k === "ArrowUp" || k === "ArrowDown") { feito(); irPonto(k === "ArrowUp" ? -1 : 1); }
    else if (k === "Home") { feito(); irPara(0); } else if (k === "End") { feito(); irPara(dur); }
    else if (!ctrl && (k === "v" || k === "V")) { ferramenta = "v"; desenhar(); }
    else if (!ctrl && (k === "c" || k === "C")) { ferramenta = "c"; desenhar(); }
    else if (!ctrl && (k === "a" || k === "A")) { ferramenta = "a"; desenhar(); }
    else if (!ctrl && (k === "b" || k === "B")) { ferramenta = "b"; desenhar(); }
    else if (!ctrl && (k === "r" || k === "R")) { ferramenta = "r"; desenhar(); }
    else if (!ctrl && (k === "s" || k === "S")) { encaixe = !encaixe; desenhar(); toast(encaixe ? "Encaixe ligado" : "Encaixe desligado"); }
    else if (!ctrl && (k === "m" || k === "M")) { mudar(() => { if (ed.marcadores.some((m) => Math.abs(m.t - t) < 1 / fps)) return false; ed.marcadores.push({ t: r3(q(t)), texto: "" }); }); }
    else if (k === "+" || k === "=") zoom(pps * 1.25); else if (k === "-" || k === "_") zoom(pps / 1.25);
  };
  document.addEventListener("keydown", onKey, emb);
  const onResize = () => { ajustarPalco(); desenhar(); };
  window.addEventListener("resize", onResize);
  // a janela da timeline mudou de largura: o zoom continua o mesmo em relação a "caber tudo" (montada escondida ou estreita, a timeline
  // nascia com o vídeo inteiro espremido no começo)
  let largAnt = area.clientWidth;
  const ro = new ResizeObserver(() => {
    ajustarPalco();
    const w = area.clientWidth;
    if (ed && w !== largAnt) { const rel = pps / Math.max(2, (largAnt - 24) / Math.max(1, dur)); largAnt = w; pps = Math.min(PPS_MAX, Math.max(PPS_MIN(), PPS_MIN() * rel)); desenhar(); sincZoom(); }
    else desenharRegua();
  });
  ro.observe(tela); ro.observe(area);
  const sair = (e) => { if (sujo) { salvar(); e.preventDefault(); e.returnValue = ""; } };
  window.addEventListener("beforeunload", sair);
  const destruir = () => { vivo = false; salvar(); clearInterval(jobT); document.removeEventListener("keydown", onKey, emb); document.removeEventListener("pointerdown", onFoco, true); window.removeEventListener("resize", onResize); window.removeEventListener("beforeunload", sair); ro.disconnect(); for (const p of pool.values()) { p.v?.pause(); p.a?.pause(); p.w?.remove(); } pool.clear(); document.querySelectorAll(".ed-menu").forEach((x) => x.remove()); if (emb) { app.innerHTML = ""; $e(".ed-mon")?.remove(); opts.barra?.querySelectorAll(".ed-na-barra").forEach((x) => x.remove()); opts.barra?.classList.remove("ed-ro"); if (opts.props) opts.props.innerHTML = ""; } };
  if (!emb) cleanup = destruir;
  // quadro atual das camadas num canvas (a revisão usa no rabisco da nota): mesma conta do monitor (translação, rotação, escala em torno
  // do centro, recorte, opacidade, desfoque), a partir das cópias leves que estão tocando
  function capturar(larg) {
    const W = ed?.w || 1080, H = ed?.h || 1920, k = (larg || W) / W, c = document.createElement("canvas");
    c.width = Math.round(W * k); c.height = Math.round(H * k);
    const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.scale(k, k);
    if (!ed) return c;
    for (const tr of ed.trilhas.filter((x) => x.tipo === "video" && !x.oculta).reverse()) for (const cl of ed.clipes) {
      if (cl.trilha !== tr.id || t < cl.ini || t >= cl.ini + cl.dur) continue;
      const p = pool.get(cl.id); if (!p?.v || p.v.readyState < 2) continue;
      const tl = t - cl.ini; let o = valorEm(cl, "opac", tl) / 100;
      if (cl.transIn > 0 && tl < cl.transIn) o *= tl / cl.transIn; if (cl.transOut > 0 && tl > cl.dur - cl.transOut) o *= (cl.dur - tl) / cl.transOut;
      g.save(); g.globalAlpha = Math.max(0, Math.min(1, o)); const b = valorEm(cl, "blur", tl); if (b) g.filter = `blur(${b}px)`;
      g.translate(W / 2 + valorEm(cl, "x", tl), H / 2 + valorEm(cl, "y", tl)); g.rotate((valorEm(cl, "rot", tl) * Math.PI) / 180);
      const s = valorEm(cl, "escala", tl) / 100; g.scale(s, s); g.translate(-W / 2, -H / 2);
      const [T, D, B, E] = ["cropT", "cropD", "cropB", "cropE"].map((x) => valorEm(cl, x, tl));
      if (T || D || B || E) { g.beginPath(); g.rect((W * E) / 100, (H * T) / 100, W * (1 - (E + D) / 100), H * (1 - (T + B) / 100)); g.clip(); }
      g.drawImage(p.v, 0, 0, W, H); g.restore();
    }
    return c;
  }
  let mudoGeral = false;
  const video = { __edicao: true, get el() { return tela; }, get currentTime() { return t; }, set currentTime(s) { irPara(s); dispA("seeking"); dispA("seeked"); },
    get duration() { return dur; }, get paused() { return !tocando; }, play() { tocar(); return Promise.resolve(); }, pause() { pausar(); },
    playbackRate: 1, get muted() { return mudoGeral; }, set muted(m) { mudoGeral = !!m; }, volume: 1, seeking: false,
    get videoWidth() { return ed?.w || 1080; }, get videoHeight() { return ed?.h || 1920; }, get readyState() { return ed ? 4 : 0; },
    addEventListener: (...a) => evA.addEventListener(...a), removeEventListener: (...a) => evA.removeEventListener(...a), capturar };
  carregar().then(() => { requestAnimationFrame(laco); acompanharJob(false); if (ed) { opts.aoCarregar?.(ed); dispA("loadedmetadata"); } });
  // zoom (1 a 16×, o mesmo da revisão) e altura das faixas vindos dos controles da timeline da revisão
  const zoomDe = (z, ancoraX) => { if (!ed) return; const s = sDe(area.scrollLeft + (ancoraX ?? area.clientWidth / 2)); pps = Math.min(PPS_MAX, Math.max(PPS_MIN(), PPS_MIN() * z)); desenhar(); area.scrollLeft = xDe(s) - (ancoraX ?? area.clientWidth / 2); };
  const alturaDe = (f) => { altF = Math.min(4.5, Math.max(0.8, f)); if (ed) desenhar(); };
  return { destruir, video, zoom: zoomDe, altura: alturaDe, redesenhar: () => ed && desenhar() };
}
