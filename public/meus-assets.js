// Meus assets (10/12/2026): a galeria dos elementos do PC dentro do Banco visual (#/banco/assets). Os arquivos não saem
// do lugar. Arrastar para outro programa só funciona na janela própria do EditClau (janela/main.js expõe
// window.editclauJanela); no navegador fica o "Mostrar na pasta". Carregado antes do app.js; usa api, esc, toast etc. de lá.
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
    const html = (m, nivel) => [...m.values()].map((no) => `<div class="ma-no ${ma.pasta === no.k ? "on" : ""}" style="--nv:${nivel}">
        ${no.filhos.size ? `<button type="button" class="ma-seta ${abertas.has(no.k) ? "on" : ""}" data-abre="${esc(no.k)}">▸</button>` : `<i class="ma-seta"></i>`}
        <button type="button" class="ma-nome" data-pasta="${esc(no.k)}" title="${esc(no.nome)}">${esc(no.nome)}${no.existe === false ? " (não encontrada)" : ""}</button>
        <span>${no.n}</span>${no.i != null ? `<button type="button" class="ma-tira" data-tirar="${no.i}" title="Tirar da lista (não apaga nada do disco)">×</button>` : ""}</div>
      ${no.filhos.size && abertas.has(no.k) ? html(no.filhos, nivel + 1) : ""}`).join("");
    lado.innerHTML = `<div class="ma-no ${ma.pasta ? "" : "on"}" style="--nv:0"><i class="ma-seta"></i><button type="button" class="ma-nome" data-pasta="">Todas as pastas</button><span>${d.itens.length}</span></div>` + html(topo, 0);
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
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<div class="in ma-ver"><div class="ma-thumb">${x.tipo === "video" ? `<video src="${maUrl("previa", x)}" autoplay loop controls></video>` : `<img src="${maUrl("arquivo", x)}" alt="" />`}</div>
      <b>${esc(x.nome)}</b><span class="mute">${esc(x.pasta.join(" › "))} · ${maTam(x.size)}</span>
      <div class="row" style="justify-content:flex-end"><button data-mostrar>Mostrar na pasta</button><button class="ghost" data-x>Fechar</button></div></div>`;
    const tecla = (e) => { if (e.key === "Escape") fechar(); };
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
  lado.addEventListener("click", async (e) => {
    const ab = e.target.closest("[data-abre]");
    if (ab) { const k = ab.dataset.abre; abertas.has(k) ? abertas.delete(k) : abertas.add(k); return arvore(); }
    const p = e.target.closest("[data-pasta]");
    if (p) { ma.pasta = p.dataset.pasta; return desenhar(); }
    const t = e.target.closest("[data-tirar]");
    if (t && await confirmar("Tirar esta pasta dos Meus assets? Nada é apagado do disco.")) { try { await api("/api/assets/pastas/" + t.dataset.tirar, { method: "DELETE" }); } catch (er) { toast(er.message); } ma.pasta = ""; recarregar(); }
  });
  app.querySelectorAll(".ma-tipo").forEach((b) => (b.onclick = () => { ma.tipo = b.dataset.tipo; desenhar(); }));
  $("#ma-q", app).oninput = (e) => { ma.busca = e.target.value; desenhar(); };
  $("[data-atualizar]", app).onclick = () => recarregar(true);
  $("[data-add]", app).onclick = async () => {
    const pastas = await escolherPastas("Escolher pastas dos seus elementos (Ctrl ou Shift + clique para marcar várias)");
    for (const p of pastas) { try { const r = await api("/api/assets/pastas", { method: "POST", body: { path: p } }); abertas.add(r.label); } catch (er) { toast(er.message); } }
    if (pastas.length) recarregar(true);
  };
  desenhar();
}
