// EditClau - Criado por Mateus Silva, 2026
// Meus assets (10/12/2026): a galeria dos elementos do PC dentro do Banco visual (#/banco/assets). Os arquivos não saem
// do lugar. Arrastar para outro programa só funciona na janela própria do EditClau (janela/main.js expõe
// window.editclauJanela); no navegador fica o "Mostrar na pasta". Carregado antes do app.js; usa api, esc, toast etc. de lá.
// reprodutor próprio da janela grande (o mesmo do painel): tocar/pausar, linha para ir a um ponto e o tempo
const MA_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.6v12.8a1 1 0 0 0 1.52.85l10.4-6.4a1 1 0 0 0 0-1.7L9.52 4.75A1 1 0 0 0 8 5.6z"/></svg>';
const MA_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.3"/><rect x="13.5" y="5" width="4" height="14" rx="1.3"/></svg>';
const maBarra = '<div class="ma-barra"><button type="button" class="ma-play" title="Tocar ou pausar (espaço)"></button><div class="ma-linha"><i></i></div><span class="ma-tempo">0:00 / 0:00</span></div>';
function maReprodutor(m, v) {
  const botao = $(".ma-play", m), linha = $(".ma-linha", m), feito = $("i", linha), tempo = $(".ma-tempo", m);
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const duracao = () => (isFinite(v.duration) ? v.duration : 0);
  const pintar = () => {
    const d = duracao(), est = v.paused ? "0" : "1";
    if (botao.dataset.t !== est) { botao.dataset.t = est; botao.innerHTML = v.paused ? MA_PLAY : MA_PAUSE; }
    feito.style.width = d ? (v.currentTime / d) * 100 + "%" : "0";
    tempo.textContent = `${mmss(v.currentTime)} / ${mmss(d)}`;
  };
  const alternar = () => { if (v.paused) v.play().catch(() => {}); else v.pause(); };
  const ir = (e) => { const r = linha.getBoundingClientRect(); if (duracao()) { v.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * duracao(); pintar(); } };
  v.onplay = v.onpause = v.ontimeupdate = v.onloadedmetadata = pintar;
  v.onclick = botao.onclick = alternar;
  v.oncontextmenu = (e) => e.preventDefault();
  linha.onpointerdown = (e) => { linha.setPointerCapture(e.pointerId); ir(e); };
  linha.onpointermove = (e) => { if (linha.hasPointerCapture(e.pointerId)) ir(e); };
  pintar();
  return alternar;
}

const ma = { busca: "", tipo: "", pasta: "" };
const maUrl = (acao, x) => `/api/assets/${acao}?f=${encodeURIComponent(x.f)}&v=${Math.round(x.mtime)}`;
const maTam = (n) => (n >= 1048576 ? (n / 1048576).toFixed(n >= 104857600 ? 0 : 1).replace(".", ",") + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");

async function renderMeusAssets() {
  let d, idx, B;
  try { [d, idx, B] = await Promise.all([api("/api/assets"), api("/api/banco"), loadCatalogo()]); }
  catch (e) { app.innerHTML = `<div class="empty">Erro: ${esc(e.message)}</div>`; return; }
  if (location.hash !== "#/banco/assets") return;
  const arrasta = !!window.editclauJanela;
  app.innerHTML = `
    <div class="row" style="justify-content:space-between;margin-bottom:10px;align-items:flex-start">
      <div><h1>Banco visual</h1><div class="bv-counts"><span><b data-n></b></span><span>${arrasta ? "Arraste um cartão para o seu editor de vídeo" : "No navegador não dá para arrastar para outros programas: abra pelo ícone do EditClau (com a Janela do EditClau baixada em Configuração → Atualizar aplicativo), ou use <b>Mostrar na pasta</b>"}</span></div></div>
      <div class="row"><button class="ghost" data-atualizar title="Procurar de novo nas pastas">${rot("render", "Atualizar")}</button><button class="primary" data-add>${rot("novo", "Pasta")}</button></div>
    </div>
    <div class="bv-motor" style="display:flex;gap:0;margin-bottom:12px;border-bottom:1px solid var(--linha,#e4e4e4)">${linhaMotores("assets", B, idx)}</div>
    <div class="bv-bar"><div class="bv-tabs">${[["", "Tudo"], ["video", "Vídeos"], ["imagem", "Imagens"], ["fav", "★ Favoritos"]].map(([k, l]) => `<button type="button" class="ma-tipo" data-tipo="${k}">${l}</button>`).join("")}</div>
      <div class="row bv-filters"><input id="ma-q" type="search" placeholder="Buscar pelo nome ou pela pasta" value="${esc(ma.busca)}" /></div></div>
    <div class="ma"><aside class="ma-pastas"></aside><div><div class="ma-grade"></div><div class="ma-fim"></div></div></div>`;
  ligarMotores();
  const raiz = $(".ma", app), grade = $(".ma-grade", raiz), lado = $(".ma-pastas", raiz), fim = $(".ma-fim", raiz);
  const abertas = new Set(d.pastas.map((p) => p.label));
  let vistos = [], postos = 0;
  const chaveDe = (x) => x.pasta.join("/");
  const marcadas = new Set(); let ancora = ""; // pastas marcadas na árvore (Ctrl e Shift + clique)

  const arvore = () => {
    const topo = new Map();
    for (const p of d.pastas) topo.set(p.label, { nome: p.label, k: p.label, n: 0, i: p.i, existe: p.existe, filhos: new Map() });
    for (const x of d.itens) {
      let m = topo, k = "", no;
      for (const parte of x.pasta) {
        k = k ? k + "/" + parte : parte;
        if (!m.has(parte)) m.set(parte, { nome: parte, k, n: 0, filhos: new Map() });
        no = m.get(parte); no.n++; m = no.filhos;
      }
    }
    const classe = (k) => (marcadas.size ? (marcadas.has(k) ? "sel" : "") : ma.pasta === k ? "on" : "");
    const html = (m, nivel) => [...m.values()].map((no) => `<div class="ma-no ${classe(no.k)}" data-k="${esc(no.k)}" style="--nv:${nivel}">
        ${no.filhos.size ? `<button type="button" class="ma-seta ${abertas.has(no.k) ? "aberta" : ""}" data-abre="${esc(no.k)}">▸</button>` : `<i class="ma-seta"></i>`}
        <button type="button" class="ma-nome" data-pasta="${esc(no.k)}" title="${esc(no.nome)}">${esc(no.nome)}${no.existe === false ? " (não encontrada)" : ""}</button>
        <span>${no.n}</span></div>
      ${no.filhos.size && abertas.has(no.k) ? html(no.filhos, nivel + 1) : ""}`).join("");
    lado.innerHTML = `<div class="ma-no ${ma.pasta || marcadas.size ? "" : "on"}" style="--nv:0"><i class="ma-seta"></i><button type="button" class="ma-nome" data-pasta="">Todas as pastas</button><span>${d.itens.length}</span></div>` + html(topo, 0);
  };

  const card = (x) => `<figure class="ma-card" data-i="${x.i}" data-f="${esc(x.f)}" ${arrasta ? `draggable="true"` : ""} title="${esc(x.pasta.join(" › "))}">
    <div class="ma-thumb"><img loading="lazy" draggable="false" src="${maUrl("miniatura", x)}" alt="" onerror="this.replaceWith('sem miniatura')" />${x.tipo === "video" ? `<span class="ma-vid">▶</span>` : ""}
      <button type="button" class="ma-fav ${x.fav ? "on" : ""}" data-fav title="Favorito">★</button></div>
    <figcaption><span>${esc(x.nome)}</span><button type="button" data-mostrar title="Mostrar na pasta">${ic("pasta")}</button></figcaption></figure>`;
  const maisCards = () => { const parte = vistos.slice(postos, postos + 120); postos += parte.length; grade.insertAdjacentHTML("beforeend", parte.map(card).join("")); };
  const olho = new IntersectionObserver((es) => { if (es[0].isIntersecting && postos < vistos.length) maisCards(); }, { rootMargin: "600px" });
  olho.observe(fim);

  const desenhar = () => {
    d.itens.forEach((x, i) => (x.i = i));
    const q = ma.busca.toLowerCase().split(/\s+/).filter(Boolean);
    vistos = d.itens.filter((x) => (!ma.pasta || (chaveDe(x) + "/").startsWith(ma.pasta + "/"))
      && (!ma.tipo || (ma.tipo === "fav" ? x.fav : x.tipo === ma.tipo))
      && q.every((w) => (x.nome + " " + x.pasta.join(" ")).toLowerCase().includes(w)));
    $("[data-n]", app).textContent = `${vistos.length} de ${d.itens.length} elemento${d.itens.length === 1 ? "" : "s"}`;
    app.querySelectorAll(".ma-tipo").forEach((b) => b.classList.toggle("on", b.dataset.tipo === ma.tipo));
    postos = 0; grade.innerHTML = ""; maisCards();
    if (!vistos.length) grade.innerHTML = `<div class="empty">${d.pastas.length ? "Nada encontrado com esse filtro." : "Aponte uma pasta com os seus elementos (fundos, transições, texturas, efeitos…) no botão <b>+ Pasta</b>."}</div>`;
    arvore();
  };
  const recarregar = async (forcar) => { try { d = await api("/api/assets" + (forcar ? "?atualizar=1" : "")); } catch (e) { toast(e.message); } desenhar(); };

  const abrir = (x) => {
    const video = x.tipo === "video" && !/\.gif$/i.test(x.f); // GIF não toca em <video>: vai como imagem, que já anda
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<div class="in ma-ver"><div class="ma-thumb${video ? " carregando" : ""}">${video ? `<video src="${maUrl("ver", x)}" autoplay loop></video>` : `<img src="${maUrl("arquivo", x)}" alt="" />`}</div>
      ${video ? maBarra : ""}
      <b>${esc(x.nome)}</b><span class="mute">${esc(x.pasta.join(" › "))} · ${maTam(x.size)}</span>
      <div class="row" style="justify-content:flex-end"><button data-mostrar>Mostrar na pasta</button><button class="ghost" data-x>Fechar</button></div></div>`;
    const v = $("video", m), toca = v ? maReprodutor(m, v) : null;
    if (v) { const quadro = $(".ma-thumb", m); v.oncanplay = () => quadro.classList.remove("carregando"); v.onerror = () => { quadro.classList.remove("carregando"); toast("Não consegui abrir este vídeo."); }; }
    const tecla = (e) => { if (e.key === "Escape") fechar(); else if (e.code === "Space" && toca && !e.target.closest("button")) { e.preventDefault(); toca(); } };
    const fechar = () => { m.remove(); document.removeEventListener("keydown", tecla); };
    document.addEventListener("keydown", tecla);
    m.onclick = (e) => { if (e.target === m || e.target.closest("[data-x]")) fechar(); else if (e.target.closest("[data-mostrar]")) api("/api/assets/mostrar", { method: "POST", body: { f: x.f } }).catch((er) => toast(er.message)); };
    document.body.appendChild(m);
  };

  const doCard = (el) => d.itens[+el.dataset.i];
  grade.addEventListener("click", async (e) => {
    const el = e.target.closest(".ma-card"); if (!el) return; const x = doCard(el);
    if (e.target.closest("[data-fav]")) { x.fav = !x.fav; e.target.closest("[data-fav]").classList.toggle("on", x.fav); return api("/api/assets/fav", { method: "POST", body: { f: x.f, on: x.fav } }).catch((er) => toast(er.message)); }
    if (e.target.closest("[data-mostrar]")) return api("/api/assets/mostrar", { method: "POST", body: { f: x.f } }).catch((er) => toast(er.message));
    abrir(x);
  });
  grade.addEventListener("dragstart", (e) => {
    const el = e.target.closest(".ma-card"); if (!el || !window.editclauJanela) return;
    e.preventDefault(); window.editclauJanela.arrastar(doCard(el).f);
  });
  // vídeo toca só com o mouse em cima; ao sair o <video> é removido (solta o arquivo)
  grade.addEventListener("pointerover", (e) => {
    const el = e.target.closest(".ma-card"); if (!el || el.contains(e.relatedTarget)) return;
    const x = doCard(el); if (x.tipo !== "video") return;
    const t = $(".ma-thumb", el), v = document.createElement("video");
    v.muted = v.loop = v.autoplay = true; v.draggable = false; t.classList.add("carregando");
    v.oncanplay = () => { t.classList.remove("carregando"); t.classList.add("tocando"); };
    v.src = maUrl("previa", x); t.appendChild(v);
  });
  grade.addEventListener("pointerout", (e) => {
    const el = e.target.closest(".ma-card"); if (!el || el.contains(e.relatedTarget)) return;
    const t = $(".ma-thumb", el), v = $("video", t); if (!v) return;
    v.removeAttribute("src"); v.load(); v.remove(); t.classList.remove("carregando", "tocando");
  });
  const visiveis = () => [...lado.querySelectorAll(".ma-no[data-k]")].map((el) => el.dataset.k);
  const tirar = async (chaves) => {
    if (!chaves.length) return;
    const nomes = chaves.map((k) => k.split("/").pop()).join(", ");
    if (!await confirmar(`Remover ${chaves.length > 1 ? chaves.length + " pastas" : "a pasta"} dos Meus assets?\n\n${nomes}\n\nNada é apagado do disco. Para trazer de volta, use + Pasta.`)) return;
    try { await api("/api/assets/pastas/tirar", { method: "POST", body: { chaves } }); } catch (er) { return toast(er.message); }
    if (chaves.some((k) => (ma.pasta + "/").startsWith(k + "/"))) ma.pasta = "";
    marcadas.clear(); recarregar(true);
  };
  const adicionar = async () => {
    const pastas = await escolherPastas("Escolher pastas dos seus elementos (Ctrl ou Shift + clique para marcar várias)");
    const fora = [];
    for (const p of pastas) { try { const r = await api("/api/assets/pastas", { method: "POST", body: { path: p } }); abertas.add(r.label); } catch (er) { fora.push(er.message); } }
    if (pastas.length) recarregar(true);
    if (fora.length) avisar(`${fora.length > 1 ? fora.length + " pastas não foram incluídas" : "A pasta não foi incluída"}\n\n${fora.join("\n")}`);
  };
  lado.addEventListener("click", (e) => {
    const ab = e.target.closest("[data-abre]");
    if (ab) { const k = ab.dataset.abre; abertas.has(k) ? abertas.delete(k) : abertas.add(k); return arvore(); }
    const p = e.target.closest("[data-pasta]") || e.target.closest(".ma-no[data-k]");
    if (!p) return;
    const k = p.dataset.pasta ?? p.dataset.k;
    if (k && (e.ctrlKey || e.metaKey)) {
      if (!marcadas.size && ma.pasta) marcadas.add(ma.pasta); // a pasta já aberta entra na seleção, como no Explorer
      marcadas.has(k) ? marcadas.delete(k) : marcadas.add(k); ancora = k; return arvore();
    }
    if (k && e.shiftKey) {
      const v = visiveis(), de = v.indexOf(ancora || ma.pasta), ate = v.indexOf(k);
      marcadas.clear(); v.slice(Math.min(de < 0 ? ate : de, ate), Math.max(de, ate) + 1).forEach((x) => marcadas.add(x)); return arvore();
    }
    marcadas.clear(); ancora = k; ma.pasta = k; desenhar();
  });
  // botão direito na lista de pastas
  lado.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const k = e.target.closest(".ma-no[data-k]")?.dataset.k;
    if (k && !marcadas.has(k)) { marcadas.clear(); marcadas.add(k); ancora = k; arvore(); }
    if (!k && marcadas.size) { marcadas.clear(); arvore(); }
    const alvos = [...marcadas], um = alvos.length === 1;
    const itens = [
      ...(um ? [["abrir", "Ver só esta pasta"], ["explorer", "Mostrar no Explorer"]] : []),
      ...(alvos.length ? [["tirar", um ? "Remover dos Meus assets" : `Remover ${alvos.length} pastas`, "Nada é apagado do disco"]] : []),
      ["add", "Adicionar pasta…"], ["atualizar", "Atualizar"], ["expandir", "Expandir todas"], ["recolher", "Recolher todas"],
    ];
    const ponto = { getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY - 6 }) };
    menuEm(ponto, itens, (v) => {
      if (v === "abrir") { ma.pasta = alvos[0]; marcadas.clear(); desenhar(); }
      else if (v === "explorer") api("/api/assets/pastas/mostrar", { method: "POST", body: { chave: alvos[0] } }).catch((er) => toast(er.message));
      else if (v === "tirar") tirar(alvos);
      else if (v === "add") adicionar();
      else if (v === "atualizar") recarregar(true);
      else {
        abertas.clear();
        if (v === "expandir") for (const x of d.itens) x.pasta.forEach((_, i) => abertas.add(x.pasta.slice(0, i + 1).join("/")));
        arvore();
      }
    });
  });
  lado.addEventListener("keydown", (e) => {
    if (e.key === "Delete") { e.preventDefault(); tirar(marcadas.size ? [...marcadas] : ma.pasta ? [ma.pasta] : []); }
    else if (e.key === "Escape" && marcadas.size) { marcadas.clear(); arvore(); }
  });
  app.querySelectorAll(".ma-tipo").forEach((b) => (b.onclick = () => { ma.tipo = b.dataset.tipo; desenhar(); }));
  $("#ma-q", app).oninput = (e) => { ma.busca = e.target.value; desenhar(); };
  $("[data-atualizar]", app).onclick = () => recarregar(true);
  $("[data-add]", app).onclick = adicionar;
  desenhar();
}
