// EditClau no Premiere · Banco de áudio no painel (1.4.0, 01/12/2026): a lista do banco do EditClau para ARRASTAR
// cada som até onde quiser na timeline (ou no painel Projeto). O CEP leva o arquivo quando o dragstart põe o caminho
// em "com.adobe.cep.dnd.file.0"; o Premiere solta no ponto do mouse, como um arquivo vindo do Explorer.
// Clique em qualquer ponto da faixa para ouvir; o som toca no player flutuante (arraste pela alça ⠿) com ⏮ ▶/❚❚ ⏭ e a
// forma de onda (GET /api/premiere/onda); clicar ou arrastar na onda vai àquele ponto, e o nome no player também se
// arrasta para a timeline. Pasta, playlist ou favorito novo no EditClau aparece em ~2 s (GET /api/premiere/sinal).
// Só leitura: nada aqui grava no EditClau.
(function () {
  const SRV = "http://localhost:4000";
  const $ = (s) => document.querySelector(s);
  const $lista = $("#bl"), $q = $("#bq"), $info = $("#binfo");
  if (!$lista) return;
  const $topo = $("#topo"), $player = $("#player"), $pplay = $("#pplay"), $pant = $("#pant"), $pprox = $("#pprox"), $pnome = $("#pnome"),
    $ptempo = $("#ptempo"), $onda = $("#ponda"), $grip = $("#pgrip"), $ptrecho = $("#ptrecho"), $psel = $("#psel");
  let dados = { list: [], playlists: [] }, atual = null, picos = [], arrastandoOnda = false, sinal = null, avisoT = null;
  // trecho marcado (1.9.0): { ini, fim, arq } em segundos; arq = o WAV cortado, pronto para arrastar
  let sel = null, marcandoSel = null, selPedido = 0;
  const audio = new Audio();
  const IC_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.6v12.8a1 1 0 0 0 1.52.85l10.4-6.4a1 1 0 0 0 0-1.7L9.52 4.75A1 1 0 0 0 8 5.6z"/></svg>', IC_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.3"/><rect x="13.5" y="5" width="4" height="14" rx="1.3"/></svg>';
  const icone = (el, toc) => { const v = toc ? "1" : "0"; if (el.dataset.t !== v) { el.dataset.t = v; el.innerHTML = toc ? IC_PAUSE : IC_PLAY; } };
  const fmt = (s) => (s == null || !isFinite(s) ? "" : Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"));
  const sem = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const tocando = () => !!atual && !audio.paused && !audio.ended;
  const guardar = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const ler = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };

  const F = ecFiltro($("#bfil"), { tipos: [["", "Tudo"], ["fav", "★ Favoritos"]], onchange: () => desenhar() });

  // ---- abas (Áudios | Projetos): a escolhida fica guardada
  function aba(nome) {
    document.body.dataset.aba = nome;
    document.querySelectorAll(".abas button").forEach((b) => b.classList.toggle("on", b.dataset.aba === nome));
    guardar("ec-aba", nome);
    document.dispatchEvent(new CustomEvent("ec-aba", { detail: nome }));
  }
  document.querySelectorAll(".abas button").forEach((b) => (b.onclick = () => aba(b.dataset.aba)));
  const salva = ler("ec-aba"); if (salva && salva !== "audio") aba(salva);

  function opcoes() {
    const grupos = [];
    if (dados.playlists.length) grupos.push({ titulo: "Playlists", nos: dados.playlists.map((p) => ({ v: "pl:" + p.id, nome: p.nome, n: p.itens.length })) });
    grupos.push({ titulo: "Pastas", nos: ecFiltro.pastas(dados.list.map((a) => String(a.pasta || "").split(" › "))) });
    F.arvore(grupos, dados.list.length, "Todo o banco");
  }

  function filtrados() {
    const q = sem($q.value).split(/\s+/).filter(Boolean), v = F.pasta;
    let l = dados.list;
    if (F.tipo === "fav") l = l.filter((a) => a.fav);
    if (v.startsWith("pl:")) { const pl = dados.playlists.find((p) => p.id === v.slice(3)), s = new Set(pl ? pl.itens : []); l = l.filter((a) => s.has(a.f)); }
    else if (v.startsWith("p:")) { const p = v.slice(2); l = l.filter((a) => a.pasta === p || a.pasta.startsWith(p + " › ")); }
    if (q.length) l = l.filter((a) => { const t = sem(a.name + " " + a.pasta); return q.every((w) => t.includes(w)); });
    return l;
  }

  // só troca as marcas (sem redesenhar a lista): faixa atual e ▶/❚❚
  function marcar() {
    const toc = tocando();
    for (const li of $lista.children) {
      const eh = !!atual && li._som && li._som.f === atual.f;
      li.classList.toggle("atual", eh); li.classList.toggle("toc", eh && toc);
      icone(li.querySelector(".play"), eh && toc);
    }
    icone($pplay, toc);
    const l = filtrados(), i = atual ? l.findIndex((a) => a.f === atual.f) : -1;
    $pant.disabled = !atual || i === 0 || !l.length; $pprox.disabled = !atual || (i >= 0 && i === l.length - 1) || !l.length;
  }

  function arrastavel(el, pegar) {
    el.addEventListener("dragstart", (e) => {
      const a = pegar(); if (!a) return e.preventDefault();
      e.dataTransfer.effectAllowed = "copy";
      e.dataTransfer.setData("com.adobe.cep.dnd.file.0", a.f);
      e.dataTransfer.setData("text/plain", a.f);
      el.classList.add("arr");
    });
    el.addEventListener("dragend", () => el.classList.remove("arr"));
  }

  function textoInfo(l, max) {
    return l.length ? `${l.length} som(ns)${l.length > max ? ` · mostrando ${max}, refine a busca` : ""} · clique para ouvir, arraste para a timeline` : "Nada encontrado";
  }
  function desenhar() {
    const l = filtrados(), max = 300;
    if (!avisoT) $info.textContent = textoInfo(l, max);
    const rolagem = document.scrollingElement.scrollTop; $lista.innerHTML = "";
    l.slice(0, max).forEach((a) => {
      const li = document.createElement("li");
      li._som = a; li.className = "som"; li.draggable = true; li.title = a.f;
      li.innerHTML = `<button class="play" title="Ouvir"></button><div class="nm"><b></b><span></span></div><span class="dur"></span>`;
      li.querySelector("b").textContent = (a.fav ? "★ " : "") + a.name;
      li.querySelector(".nm span").textContent = a.pasta;
      li.querySelector(".dur").textContent = fmt(a.dur);
      arrastavel(li, () => a);
      li.onclick = () => tocar(a); // a faixa inteira (o ▶ está dentro dela); arrastar não gera clique
      $lista.appendChild(li);
    });
    marcar();
    document.scrollingElement.scrollTop = rolagem;
  }
  function avisar(txt) {
    clearTimeout(avisoT); $info.textContent = txt; $info.classList.add("novo");
    avisoT = setTimeout(() => { avisoT = null; $info.classList.remove("novo"); $info.textContent = textoInfo(filtrados(), 300); }, 4000);
  }

  // ---- player flutuante
  function tocar(a) {
    if (atual && atual.f === a.f) { if (audio.paused || audio.ended) audio.play().catch(() => {}); else audio.pause(); return; }
    const velhoArq = sel && sel.arq; atual = a; picos = []; sel = null; marcandoSel = null; selPedido++; $ptrecho.hidden = true; descartarArq(velhoArq);
    audio.src = ecUrl(`${SRV}/api/premiere/ouvir?f=${encodeURIComponent(a.f)}`);
    audio.play().catch(() => {});
    document.body.classList.remove("parado"); document.body.classList.add("com-player"); folga();
    $pnome.querySelector("b").textContent = a.name; $pnome.querySelector("span").textContent = a.pasta; $pnome.title = a.f + "\nArraste para a timeline";
    tempo(); onda(); marcar();
    // a faixa que toca fica à vista na lista (se estiver nela)
    for (const li of $lista.children) if (li._som && li._som.f === a.f) { const r = li.getBoundingClientRect(), topo = $topo.getBoundingClientRect().bottom, base = $player.getBoundingClientRect().top || innerHeight; if (r.top < topo || r.bottom > base) li.scrollIntoView({ block: "center" }); }
    const pedido = a.f;
    fetch(ecUrl(`${SRV}/api/premiere/onda?n=800&f=${encodeURIComponent(a.f)}`), { cache: "no-store" }).then((r) => r.json())
      .then((d) => { if (atual && atual.f === pedido && Array.isArray(d.peaks)) { picos = d.peaks; onda(); } }).catch(() => {});
  }
  // anterior/próximo seguem a lista como está (busca e filtro aplicados); o "anterior" volta ao começo se já passou de 3 s
  function vizinho(passo) {
    const l = filtrados(); if (!atual || !l.length) return;
    if (passo < 0 && audio.currentTime > 3) { audio.currentTime = 0; tempo(); onda(); return; }
    const i = l.findIndex((a) => a.f === atual.f), j = i < 0 ? 0 : i + passo;
    if (j >= 0 && j < l.length) tocar(l[j]);
  }
  const duracao = () => (isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (atual && atual.dur) || 0);
  function tempo() { $ptempo.textContent = `${fmt(audio.currentTime) || "0:00"} / ${fmt(duracao()) || "0:00"}`; }

  function onda() {
    const dpr = window.devicePixelRatio || 1, w = Math.max(1, Math.round($onda.clientWidth * dpr)), h = Math.max(1, Math.round($onda.clientHeight * dpr));
    if ($onda.width !== w || $onda.height !== h) { $onda.width = w; $onda.height = h; }
    const g = $onda.getContext("2d"); g.clearRect(0, 0, w, h);
    const d = duracao(), x = d ? Math.min(1, audio.currentTime / d) * w : 0, meio = h / 2;
    const passo = Math.max(2, Math.round(3 * dpr)), barra = Math.max(1, passo - Math.max(1, Math.round(dpr)));
    const tocada = g.createLinearGradient(0, 0, w, 0); tocada.addColorStop(0, "#3b82f6"); tocada.addColorStop(1, "#4c8dff");
    if (!picos.length) { g.fillStyle = "#34343b"; g.fillRect(0, meio - dpr / 2, w, dpr); }
    for (let px = 0; picos.length && px < w; px += passo) {
      const i0 = Math.floor(px / w * picos.length), i1 = Math.max(i0 + 1, Math.floor((px + passo) / w * picos.length));
      let p = 0; for (let i = i0; i < i1 && i < picos.length; i++) if (picos[i] > p) p = picos[i];
      const alt = Math.max(dpr, p * (h - 4 * dpr));
      g.fillStyle = px + barra <= x ? tocada : "#45454d";
      g.fillRect(px, meio - alt / 2, barra, alt);
    }
    if (d && sel && sel.fim > sel.ini) {
      const x0 = Math.min(1, sel.ini / d) * w, x1 = Math.min(1, sel.fim / d) * w;
      g.fillStyle = "rgba(45,212,191,.24)"; g.fillRect(x0, 0, Math.max(1, x1 - x0), h);
      g.fillStyle = "#2dd4bf"; g.fillRect(x0, 0, Math.max(1, dpr), h); g.fillRect(Math.max(0, x1 - dpr), 0, Math.max(1, dpr), h);
    }
    if (d) { g.fillStyle = "#ffffff"; g.fillRect(Math.min(w - dpr, x), 0, Math.max(1, dpr), h); }
    posSel();
  }
  // a própria marca na onda também arrasta o corte (deixa uma faixa de 8 px em cada borda para ajustar o trecho)
  function posSel() {
    const d = duracao();
    if (!sel || !(sel.fim > sel.ini) || !d) { $psel.hidden = true; return; }
    const cr = $onda.getBoundingClientRect(), pr = $player.getBoundingClientRect();
    const x0 = Math.min(1, sel.ini / d) * cr.width, x1 = Math.min(1, sel.fim / d) * cr.width, inset = Math.min(8, (x1 - x0) / 4);
    $psel.hidden = false; $psel.classList.toggle("espera", !sel.arq);
    $psel.style.left = cr.left - pr.left + x0 + inset + "px"; $psel.style.width = Math.max(4, x1 - x0 - 2 * inset) + "px";
    $psel.style.top = cr.top - pr.top + "px"; $psel.style.height = cr.height + "px";
    $psel.title = sel.arq ? "Arraste para a timeline" : "Cortando…";
  }
  // Com um trecho marcado, o som toca só ele: o play começa na entrada, e ao chegar na saída para e volta para a entrada.
  // Clicar fora do trecho com o som tocando também é recolhido para dentro dele. (Enquanto se marca, não mexe.)
  function limitarAoTrecho() {
    if (!sel || !(sel.fim > sel.ini + 0.05) || !tocando() || (marcandoSel && marcandoSel.moveu)) return;
    if (audio.currentTime >= sel.fim) { audio.pause(); audio.currentTime = sel.ini; return; }
    if (audio.currentTime < sel.ini - 0.05) audio.currentTime = sel.ini;
  }
  let anim = 0;
  const animar = () => { limitarAoTrecho(); tempo(); onda(); anim = tocando() ? requestAnimationFrame(animar) : 0; };
  audio.addEventListener("play", () => { if (sel && sel.fim > sel.ini + 0.05 && !(marcandoSel && marcandoSel.moveu) && (audio.currentTime < sel.ini - 0.05 || audio.currentTime >= sel.fim - 0.05)) audio.currentTime = sel.ini; marcar(); if (!anim) anim = requestAnimationFrame(animar); });
  audio.addEventListener("pause", () => { marcar(); tempo(); onda(); });
  audio.addEventListener("ended", () => { marcar(); tempo(); onda(); });
  audio.addEventListener("loadedmetadata", () => { tempo(); onda(); });
  audio.addEventListener("timeupdate", () => { if (!anim) { tempo(); onda(); } });
  audio.addEventListener("error", () => { if (atual) $ptempo.textContent = "não consegui tocar este som"; marcar(); });

  document.addEventListener("ec-visor", () => audio.pause()); // abriu um vídeo: o som para
  $pplay.onclick = () => { if (atual) return tocar(atual); const p = $("#bl li.som .play"); if (p) p.click(); }; // parado: toca o primeiro da lista
  $pant.onclick = () => vizinho(-1);
  $pprox.onclick = () => vizinho(1);
  $("#pfechar").onclick = () => { audio.pause(); audio.removeAttribute("src"); atual = null; picos = []; document.body.classList.remove("com-player", "parado"); folga(); marcar(); };
  // com um trecho marcado, o nome arrasta o WAV do trecho (cortado na pasta do projeto); sem trecho, o som inteiro
  arrastavel($pnome, () => { if (!sel) return atual; if (sel.arq) return { f: sel.arq }; avisar(sel.cortando ? "Cortando o trecho… tente de novo em um segundo" : "Clique em Recortar antes de arrastar o trecho"); return null; });
  arrastavel($psel, () => { if (sel && sel.arq) return { f: sel.arq }; avisar("Cortando o trecho… tente de novo em um segundo"); return null; });
  $psel.addEventListener("click", (e) => { irPara(e); if (audio.paused) audio.play().catch(() => {}); }); // clique simples na marca: vai àquele ponto
  function textoTrecho() {
    const s2 = $pnome.querySelector("span");
    if (sel && sel.fim > sel.ini) {
      s2.textContent = "Trecho " + fmt1(sel.ini) + " – " + fmt1(sel.fim) + (sel.arq ? " · pronto, arraste para a timeline" : " · cortando…");
      $pnome.title = (sel.arq || "") + "\nArraste o trecho para a timeline"; $ptrecho.hidden = false;
    } else if (atual) { s2.textContent = atual.pasta; $pnome.title = atual.f + "\nArraste para a timeline"; $ptrecho.hidden = true; }
  }
  const fmt1 = (s) => { s = Math.round(s * 10) / 10; return Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0") + (s % 1 ? "," + Math.round((s % 1) * 10) : ""); };
  // Corte que não foi usado (marca refeita, trecho tirado, outro som): sai da pasta, a menos que já esteja no projeto do Premiere.
  async function descartarArq(arq) {
    if (!arq) return;
    let r = null; // sem conseguir conferir o projeto, não apaga (melhor sobrar um arquivo do que deixar um clipe offline)
    for (let k = 0; k < 4 && !r; k++) { r = await varrerRecortes(true); if (!r) await new Promise((ok) => setTimeout(ok, 1200)); }
    if (!r || r.lista.some((x) => normP(x) === normP(arq))) return;
    apagarRecorte(arq);
  }
  const mesmoTrecho = (a, b) => !!a && !!b && a.ini === b.ini && a.fim === b.fim;
  function limparTrecho() { const velho = sel && sel.arq; sel = null; marcandoSel = null; selPedido++; textoTrecho(); onda(); descartarArq(velho); }
  // corta o trecho: o destino é o projeto aberto no Premiere (pasta ao lado do .prproj); sem projeto salvo, a pasta fixa do EditClau
  async function cortarTrecho() {
    if (!atual || !sel || !(sel.fim > sel.ini + 0.05)) return;
    if (sel.arq || sel.cortando) return;
    const eu = ++selPedido, alvo = sel, f = atual.f;
    alvo.cortando = true; textoTrecho(); window.ecCorteAtivo = true;
    try {
      const projeto = String((await evalScript("editclauPastaProjeto()")) || "").replace(/^EvalScript error\.?$/, "");
      const r = await fetch(ecUrl(SRV + "/api/premiere/recorte"), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ f, ini: alvo.ini, fim: alvo.fim, projeto }) }).then((x) => x.json());
      if (eu !== selPedido || sel !== alvo) { if (r.f && !(sel && mesmoTrecho(sel, alvo) && f === (atual && atual.f))) descartarArq(r.f); return; } // marca mudou no meio do corte
      if (!r.f) throw new Error(r.erro || "não cortou");
      alvo.arq = r.f; alvo.cortando = false; textoTrecho();
      if (!projeto) avisar("Projeto ainda sem salvar: o trecho ficou na pasta fixa do EditClau (Documentos)");
    } catch (er) { if (eu === selPedido) { sel = null; textoTrecho(); onda(); avisar("Não consegui cortar o trecho: " + (er.message || er)); } }
  }
  $ptrecho.onclick = limparTrecho;
  const tempoDe = (e) => { const r = $onda.getBoundingClientRect(), d = duracao(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * d; };
  const arred1 = (s) => Math.round(s * 10) / 10;
  function marcarPonto(qual) {
    if (!atual) return;
    const t = arred1(audio.currentTime), d = duracao();
    const a = sel ? { ...sel } : { ini: 0, fim: d };
    if (qual === "i") { a.ini = t; if (a.fim <= a.ini) a.fim = d; } else { a.fim = t; if (a.ini >= a.fim) a.ini = 0; }
    const velho = sel; sel = { ini: a.ini, fim: a.fim, arq: null, cortando: false }; textoTrecho(); onda();
    if (velho && velho.arq && !mesmoTrecho(velho, sel)) descartarArq(velho.arq);
    cortarTrecho();
  }
  document.addEventListener("keydown", (e) => {
    if (e.target && /^(input|textarea|select)$/i.test(e.target.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "i" && atual) { e.preventDefault(); marcarPonto("i"); }
    else if (k === "o" && atual) { e.preventDefault(); marcarPonto("o"); }
    else if (k === "escape" && sel) limparTrecho();
  });
  const irPara = (e) => {
    const r = $onda.getBoundingClientRect(), d = duracao(); if (!d) return;
    audio.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * d; tempo(); onda();
  };
  // Deslizar na onda marca um trecho (sem Shift); clicar vai àquele ponto; deslizar perto da borda de um trecho já marcado a ajusta.
  // preventDefault: sem ele o deslize seleciona texto e rola a lista junto.
  $onda.addEventListener("mousedown", (e) => {
    if (!atual || e.button !== 0) return;
    e.preventDefault();
    const t = arred1(tempoDe(e)), d = duracao(), tol = (8 / ($onda.getBoundingClientRect().width || 1)) * d;
    let de = t, ajuste = false;
    if (sel && !sel.cortando) { if (Math.abs(t - sel.ini) < tol) { de = sel.fim; ajuste = true; } else if (Math.abs(t - sel.fim) < tol) { de = sel.ini; ajuste = true; } }
    document.body.classList.add("marcando");
    marcandoSel = { de, x0: e.clientX, moveu: false, ajuste, velho: sel && sel.arq ? { ini: sel.ini, fim: sel.fim, arq: sel.arq } : null };
  });

  // player: sempre da largura do painel (acompanha a janela); pela alça sobe ou desce, e o lugar é lembrado
  let movendo = null;
  // a lista ganha uma folga embaixo do tamanho do player, para o último som não ficar escondido
  function folga() { document.body.style.paddingBottom = document.body.classList.contains("com-player") && !$player.classList.contains("solto") ? $player.offsetHeight + 6 + "px" : ""; }
  function posicionar(y) {
    const vh = document.documentElement.clientHeight, h = $player.offsetHeight || 100;
    y = Math.max(4, Math.min(vh - h - 4, y));
    $player.classList.add("solto"); $player.style.top = y + "px"; folga();
  }
  function soltarPadrao() { $player.classList.remove("solto"); $player.style.top = ""; guardar("ec-player", null); folga(); onda(); }
  $grip.addEventListener("mousedown", (e) => { movendo = { dy: e.clientY - $player.getBoundingClientRect().top }; e.preventDefault(); });
  $grip.addEventListener("dblclick", soltarPadrao);
  window.addEventListener("mousemove", (e) => {
    if (marcandoSel) {
      if (!marcandoSel.moveu && Math.abs(e.clientX - marcandoSel.x0) > 4) { marcandoSel.moveu = true; selPedido++; }
      if (marcandoSel.moveu) { const t = arred1(tempoDe(e)); sel = { ini: Math.min(marcandoSel.de, t), fim: Math.max(marcandoSel.de, t), arq: null, cortando: false }; textoTrecho(); onda(); }
    }
    if (arrastandoOnda) irPara(e);
    if (movendo) posicionar(e.clientY - movendo.dy);
  });
  window.addEventListener("mouseup", (e) => {
    arrastandoOnda = false;
    if (marcandoSel) {
      const m = marcandoSel; marcandoSel = null; document.body.classList.remove("marcando");
      if (m.moveu) {
        if (sel && sel.fim - sel.ini > 0.2) {
          textoTrecho(); onda();
          if (m.velho && !mesmoTrecho(m.velho, sel)) descartarArq(m.velho.arq);
          if (m.velho && mesmoTrecho(m.velho, sel)) { sel.arq = m.velho.arq; textoTrecho(); } else cortarTrecho();
        } else { limparTrecho(); if (m.velho) descartarArq(m.velho.arq); }
      }
      else { irPara(e); if (audio.paused) audio.play().catch(() => {}); } // clique simples: vai àquele ponto
    }
    if (movendo) { movendo = null; if ($player.classList.contains("solto")) guardar("ec-player", { y: $player.getBoundingClientRect().top }); }
  });
  guardar("ec-player", null); // ao abrir o painel o player começa sempre embaixo
  window.addEventListener("resize", () => { const p = ler("ec-player"); if (p && $player.classList.contains("solto") && $player.offsetHeight) posicionar(p.y); folga(); onda(); });
  // já aparece ao abrir, parado, na aba Áudios
  document.body.classList.add("com-player", "parado");
  $pnome.querySelector("b").textContent = "Nenhum som tocando"; $pnome.querySelector("span").textContent = "Clique num som da lista";
  $pant.disabled = $pprox.disabled = true; $ptempo.textContent = "0:00 / 0:00";
  folga(); onda();

  // sombra embaixo do topo quando ele está preso
  const sombra = () => $topo.classList.toggle("preso", document.scrollingElement.scrollTop > 0);
  window.addEventListener("scroll", sombra, { passive: true });

  async function carregar(forcar) {
    try {
      const antes = dados.list.length, pls = dados.playlists.length;
      const novo = await fetch(ecUrl(`${SRV}/api/premiere/banco${forcar ? "?atualizar=1" : ""}`), { cache: "no-store" }).then((r) => r.json());
      if (!Array.isArray(novo.list)) throw new Error();
      const assinatura = JSON.stringify(novo); if (assinatura === carregar.ultima) return; carregar.ultima = assinatura;
      // o som que estava no player foi apagado: o player volta a ficar parado
      if (atual && !novo.list.some((x) => x.f === atual.f)) {
        audio.pause(); audio.removeAttribute("src"); atual = null; picos = []; document.body.classList.add("parado");
        $pnome.querySelector("b").textContent = "Nenhum som tocando"; $pnome.querySelector("span").textContent = "Clique num som da lista"; $ptempo.textContent = "0:00 / 0:00"; onda();
      }
      dados = novo; opcoes(); desenhar();
      if (carregar.feito) {
        if (dados.playlists.length > pls) avisar("Playlist nova no EditClau: já está no filtro");
        else if (dados.list.length > antes) avisar(`${dados.list.length - antes} som(ns) novo(s) no banco`);
      }
      carregar.feito = true;
    } catch { $info.textContent = "Não consegui ler o Banco de áudio (o EditClau está ligado?)"; }
  }
  // quase em tempo real: o sinal muda quando algo entra ou sai (pasta, arquivo, playlist, favorito), no EditClau ou no PC
  async function conferirSinal() {
    if (document.hidden) return;
    try {
      const s = await fetch(ecUrl(`${SRV}/api/premiere/sinal`), { cache: "no-store" }).then((r) => r.json());
      const antes = sinal; sinal = s;
      document.dispatchEvent(new CustomEvent("ec-sinal", { detail: s })); // os Meus assets ouvem daqui
      if (!antes) return;
      if (s.pastas !== antes.pastas) { await carregar(true); avisar("Pastas de áudio mudaram no EditClau: lista atualizada"); }
      else if (s.banco !== antes.banco || s.audio !== antes.audio) await carregar(false);
    } catch (e) {}
  }
  $q.oninput = desenhar;
  $("#batu").onclick = () => carregar(true);
  carregar(false);
  setInterval(conferirSinal, 2000); conferirSinal();
  // arquivos novos dentro das pastas que já existem: relê a cada 30 s (o servidor guarda a varredura das pastas por 1 min)
  setInterval(() => { if (!document.hidden) carregar(false); }, 30000);
})();
