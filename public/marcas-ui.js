// Marcas (13/11/2026): kits das empresas — logos, ícones, cores, fontes, encerramentos e outros arquivos.
// Carregado antes do app.js (o route() já desenha a tela ao carregar); usa $, app, api, esc, ic, rot, toast, cleanup e
// escolherCaminho(s) do app.js só em tempo de chamada. Rotas: /api/marcas… (marcas.js no servidor).
// Cadastro por escolha: "Adicionar" abre o seletor do Windows (aponta para o original) ou o editor arrasta arquivos para a seção
// (o navegador não informa o caminho do arrastado: o servidor copia para uma pasta escondida, até 80 MB).
const MARCA_SECOES = { logos: ["Logos", "Versões do logotipo: principal, horizontal, símbolo, negativa…"], icones: ["Ícones e elementos", "Ícones, selos, grafismos, texturas"], outros: ["Outros arquivos", "Manual da marca, templates, jingles, o que não é das outras seções"] };
const MARCA_TIPOS = { imagem: [["Imagens e vetores", "*.png;*.jpg;*.jpeg;*.webp;*.gif;*.svg;*.avif;*.bmp;*.ai;*.eps;*.pdf;*.psd;*.psb;*.fig;*.sketch;*.cdr;*.tif;*.tiff"], ["Todos os arquivos", "*.*"]], qualquer: [["Todos os arquivos", "*.*"]], fonte: [["Fontes", "*.ttf;*.otf;*.woff;*.woff2;*.ttc"], ["Todos os arquivos", "*.*"]] };

// janela simples com campos: pedirCampos("Título", [{ k, rot, valor, ph, tipo }], (valores) => …)
function marcaPedir(titulo, campos, texto, ok) {
  const md = document.createElement("div"); md.className = "modal";
  md.innerHTML = `<div class="in refform"><h3 style="margin:0">${esc(titulo)}</h3>${texto ? `<p class="hint" style="margin:0">${texto}</p>` : ""}
    ${campos.map((c) => `<label>${esc(c.rot)}<input data-k="${c.k}" ${c.tipo ? `type="${c.tipo}"` : ""} value="${esc(c.valor || "")}" placeholder="${esc(c.ph || "")}" /></label>`).join("")}
    <div class="row" style="justify-content:flex-end;gap:8px"><button class="ghost" data-x>Cancelar</button><button class="primary" data-ok>Salvar</button></div></div>`;
  document.body.appendChild(md);
  const v = () => Object.fromEntries([...md.querySelectorAll("[data-k]")].map((i) => [i.dataset.k, i.value.trim()]));
  const fim = async () => { try { await ok(v()); md.remove(); } catch (er) { toast(er.message); } };
  md.onclick = (e) => { if (e.target === md || e.target.closest("[data-x]")) md.remove(); else if (e.target.closest("[data-ok]")) fim(); };
  md.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); fim(); } else if (e.key === "Escape") md.remove(); };
  setTimeout(() => md.querySelector("input")?.focus(), 30);
}
const marcaTam = (b) => b > 2 ** 20 ? (b / 2 ** 20).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
const marcaNorm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

async function renderMarcas(mid) {
  if (mid) return renderMarcaKit(mid);
  app.innerHTML = `
    <div class="hero"><h1>Marcas</h1><span class="sub">Kit de cada empresa: logos, ícones, cores, fontes e encerramentos</span></div>
    <div class="toolbar"><input id="m-q" type="search" placeholder="Buscar marca…" /><span class="hint" id="m-count" style="margin:0"></span><span style="flex:1"></span>
      <button class="primary" id="m-nova">${rot("mais1", "Nova marca")}</button></div>
    <div id="m-lista"><div class="empty">Carregando as marcas…</div></div>`;
  let dados = null, busca = "", vivo = true; cleanup = () => { vivo = false; };
  const pinta = () => {
    const todas = dados?.marcas || [], l = todas.filter((m) => !busca || marcaNorm(m.nome).includes(marcaNorm(busca)));
    $("#m-count").textContent = todas.length ? `${l.length} de ${todas.length}` : "";
    if (dados?.erro) { $("#m-lista").innerHTML = `<div class="empty">Não consegui abrir as marcas: ${esc(dados.erro)}</div>`; return; }
    if (!todas.length) { $("#m-lista").innerHTML = `<div class="empty">Nenhuma marca ainda.<br/>Crie a primeira em <b>Nova marca</b> e escolha os arquivos do kit: logos, ícones, cores e fontes.</div>`; return; }
    if (!l.length) { $("#m-lista").innerHTML = `<div class="empty">Nenhuma marca com esse nome.</div>`; return; }
    semMarca();
    $("#m-lista").innerHTML = `<div class="mk-grade">${l.map((m) => `<a class="mk-card" href="#/marcas/${m.id}">
      <div class="mk-capa">${m.capa ? `<img src="${esc(m.capa)}" alt="" loading="lazy" />` : `<span class="mk-mono">${esc((m.nome.match(/[A-Za-zÀ-ú0-9]/) || ["?"])[0].toUpperCase())}</span>`}</div>
      <div class="mk-info"><b>${esc(m.nome)}</b>
        <div class="mk-pontos">${m.cores.length ? m.cores.map((c) => `<i style="background:${esc(c)}"></i>`).join("") : `<span class="mute">sem cores</span>`}</div>
        <div class="mute mk-n">${[m.n.logos && `${m.n.logos} logo${m.n.logos > 1 ? "s" : ""}`, m.n.icones && `${m.n.icones} ícone${m.n.icones > 1 ? "s" : ""}`, m.n.cores && `${m.n.cores} cor${m.n.cores > 1 ? "es" : ""}`, m.n.fontes && `${m.n.fontes} fonte${m.n.fontes > 1 ? "s" : ""}`, m.n.encerramentos && `${m.n.encerramentos} encerramento${m.n.encerramentos > 1 ? "s" : ""}`, m.n.outros && `${m.n.outros} outro${m.n.outros > 1 ? "s" : ""}`].filter(Boolean).join(" · ") || "kit vazio"}</div></div></a>`).join("")}</div>`;
  };
  try { dados = await api("/api/marcas"); } catch (er) { dados = { marcas: [], erro: er.message }; }
  if (!vivo) return; pinta(); semMarca();
  // encerramentos sem marca (guardados na Montagem sem empresa, ou de marca excluída): abrir e escolher a marca no visualizador
  function semMarca() {
    const g = dados?.encSemMarca || []; let el = $("#m-semmarca"); if (!g.length) { el?.remove(); return; }
    if (!el) { el = document.createElement("section"); el.id = "m-semmarca"; el.className = "mk-sec"; $("#m-lista").after(el); encLigarScrub(el); el.onclick = (e) => { const c = e.target.closest("[data-eg]"); if (c) encAbrirViewer(c.dataset.eg, async () => { dados = await api("/api/marcas"); pinta(); semMarca(); }); }; }
    el.innerHTML = `<div class="mk-sec-h"><h2>Encerramentos sem marca <span class="mute">${g.length}</span></h2><span class="mute mk-sub">Abra cada um e use <b>Editar nome e marca</b> para pôr na marca certa</span></div><div class="mg-enc-grade">${g.map(encCardHtml).join("")}</div>`;
  }
  $("#m-q").oninput = (e) => { busca = e.target.value; pinta(); };
  $("#m-nova").onclick = () => marcaPedir("Nova marca", [{ k: "nome", rot: "Nome da empresa", ph: "ex.: Marca A, Marca B" }], "O nome também liga a marca aos encerramentos que já existem com esse nome de empresa.", async (v) => { const m = await api("/api/marcas", { method: "POST", body: { nome: v.nome } }); location.hash = "#/marcas/" + m.id; });
}

async function renderMarcaKit(mid) {
  app.innerHTML = `<div class="empty">Carregando o kit…</div>`;
  let kit = null, vivo = true; cleanup = () => { vivo = false; clearTimeout(timerEnc); document.querySelectorAll(".mk-fontes-css").forEach((s) => s.remove()); };
  try { kit = await api("/api/marcas/" + mid); } catch (er) { app.innerHTML = `<div class="empty">Marca não encontrada. <a href="#/marcas">Voltar às marcas</a></div>`; return; }
  if (!vivo) return;
  const B = "/api/marcas/" + mid;
  const set = (k) => { kit = k; pinta(); };
  const tile = (i) => `<div class="mk-tile ${i.existe ? "" : "falta"}" data-item="${i.id}" title="${esc(i.arquivo)}${i.copia ? " (cópia guardada no EditClau)" : ""}">
    <div class="mk-img">${i.imagem && i.url ? `<img src="${esc(i.url)}" alt="" loading="lazy" />` : i.previa ? `<img src="${esc(i.previa)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('sem-previa');this.remove()" /><span class="mk-ext mk-ext-selo">${esc(i.ext)}</span>` : `<span class="mk-ext">${esc(i.ext || "?")}</span>`}</div>
    <div class="mk-tn"><b>${esc(i.nome)}</b><span class="mute">${i.existe ? `${esc(i.ext.toUpperCase())} · ${marcaTam(i.tamanho)}` : "não encontrado"}</span></div>
    <button class="ghost ico mk-mais" data-mais="${i.id}" title="Opções">${ic("mais")}</button></div>`;
  const secaoArq = (k) => {
    const [tit, sub] = MARCA_SECOES[k], itens = kit.itens.filter((i) => i.secao === k);
    return `<section class="mk-sec" data-sec="${k}"><div class="mk-sec-h"><h2>${tit} <span class="mute">${itens.length}</span></h2><span class="mute mk-sub">${sub}</span><span style="flex:1"></span>
      <button class="ghost" data-add="${k}">${rot("mais1", "Adicionar…")}</button></div>
      <div class="mk-drop" data-drop="${k}">${itens.length ? `<div class="mk-tiles">${itens.map(tile).join("")}</div>` : `<div class="mk-vazio">${ic("imagem")}<span>Arraste arquivos para cá ou clique em <b>Adicionar…</b></span></div>`}</div></section>`;
  };
  const secaoCores = () => `<section class="mk-sec" data-sec="cores"><div class="mk-sec-h"><h2>Cores <span class="mute">${kit.cores.length}</span></h2><span class="mute mk-sub">Paleta da marca (também aparece no Board de Nós)</span><span style="flex:1"></span>
      <button class="ghost" data-extrair title="Sugere as cores de um logo ou imagem do kit">${rot("gota", "Tirar de um logo")}</button><button class="ghost" data-addcor>${rot("mais1", "Adicionar cor")}</button></div>
    <div class="mk-cores">${kit.cores.length ? kit.cores.map((c) => `<div class="mk-cor" data-cor="${c.id}"><button class="mk-sw" style="background:${esc(c.hex)}" data-copiar="${esc(c.hex)}" title="Copiar ${esc(c.hex)}"></button>
        <div class="mk-cn"><b>${esc(c.nome || c.hex.toUpperCase())}</b><span class="mute">${esc(c.hex.toUpperCase())}${c.uso ? " · " + esc(c.uso) : ""}</span></div>
        <button class="ghost ico" data-editcor="${c.id}" title="Editar">${ic("editar")}</button></div>`).join("") : `<div class="mk-vazio">${ic("gota")}<span>Nenhuma cor ainda. Adicione à mão ou tire do logo.</span></div>`}</div></section>`;
  const secaoFontes = () => `<section class="mk-sec" data-sec="fontes"><div class="mk-sec-h"><h2>Fontes <span class="mute">${kit.fontes.length}</span></h2><span class="mute mk-sub">Nome, peso e uso; com o arquivo (.ttf, .otf) a prévia sai na fonte de verdade</span><span style="flex:1"></span>
      <button class="ghost" data-addfonte>${rot("mais1", "Adicionar fonte")}</button></div>
    <div class="mk-fontes">${kit.fontes.length ? kit.fontes.map((f) => `<div class="mk-fonte" data-fonte="${f.id}"><div class="mk-amostra" style="font-family:'mkf-${f.id}', '${esc(f.familia)}', sans-serif">Aa Bb Cc 123</div>
        <div class="mk-fn"><b>${esc(f.familia)}</b><span class="mute">${[f.peso, f.uso].filter(Boolean).map(esc).join(" · ") || "sem peso/uso"}${f.caminho ? (f.existe ? " · arquivo ✓" : " · arquivo não encontrado") : " · sem arquivo"}</span></div>
        <button class="ghost ico" data-editfonte="${f.id}" title="Editar">${ic("editar")}</button></div>`).join("") : `<div class="mk-vazio">${ic("texto")}<span>Nenhuma fonte ainda.</span></div>`}</div></section>`;
  // encerramentos da marca (01/12/2026: a antiga tela do banco de encerramentos veio para cá): cartão que toca seguindo o mouse,
  // clique abre o visualizador (versões, nome, tirar); a etapa Fechamento da Montagem escolhe destes mesmos
  const secaoEnc = () => `<section class="mk-sec" data-sec="enc"><div class="mk-sec-h"><h2>Encerramentos <span class="mute">${kit.encerramentos.length}</span></h2><span class="mute mk-sub">Passe o mouse para ver · a Montagem escolhe destes na etapa Fechamento</span><span style="flex:1"></span>
      <button class="ghost" data-addenc>${rot("mais1", "Adicionar…")}</button></div>
    ${(kit.encFaltando || []).map((f) => `<div class="mg-tipoaviso"><b>${esc(f.nome)}</b> não foi encontrado. Último caminho: <code style="word-break:break-all">${esc(f.caminho)}</code> <button class="ghost mini" data-vinc="${esc(f.caminho)}">Vincular…</button> <button class="ghost mini" data-tirar="${esc(f.caminho)}">Tirar da lista</button></div>`).join("")}
    <div class="mk-drop" data-drop="enc">${kit.encerramentos.length ? `<div class="mg-enc-grade">${kit.encerramentos.map(encCardHtml).join("")}</div>` : `<div class="mk-vazio">${ic("midia")}<span>Nenhum encerramento desta empresa. Clique em <b>Adicionar…</b> e escolha os vídeos.</span></div>`}</div></section>`;
  const pinta = () => {
    // fontes com arquivo: @font-face só para esta tela
    document.querySelectorAll(".mk-fontes-css").forEach((s) => s.remove());
    const css = kit.fontes.filter((f) => f.url).map((f) => `@font-face{font-family:'mkf-${f.id}';src:url('${f.url}')}`).join("");
    if (css) { const s = document.createElement("style"); s.className = "mk-fontes-css"; s.textContent = css; document.head.appendChild(s); }
    app.innerHTML = `<div class="hero mk-hero"><a class="ghost btn mini" href="#/marcas">${ic("voltar") || "←"} Marcas</a><h1>${esc(kit.nome)}</h1><span style="flex:1"></span>
        <button class="ghost" data-ren>${rot("editar", "Renomear")}</button><button class="ghost" data-del>${rot("lixo", "Excluir marca")}</button></div>
      ${secaoArq("logos")}${secaoArq("icones")}${secaoCores()}${secaoFontes()}${secaoEnc()}${secaoArq("outros")}`;
    const se = app.querySelector('[data-sec="enc"]'); if (se) encLigarScrub(se);
    clearTimeout(timerEnc); if (kit.encPreparando) timerEnc = setTimeout(async () => { if (vivo) try { set(await api(B)); } catch {} }, 3000); // prévias ainda sendo feitas
  };
  let timerEnc = 0;
  pinta();

  // ----- adicionar por seletor (aponta para o original) ou por arrastar (copia)
  const adicionar = async (secao) => {
    const tipo = secao === "outros" ? "qualquer" : "imagem";
    const lista = await marcaEscolher(tipo, `Escolher arquivos para ${MARCA_SECOES[secao][0]}`);
    if (!lista.length) return;
    const r = await api(B + "/itens", { method: "POST", body: { secao, caminhos: lista } });
    set(r); toast(r.novos.length ? `${r.novos.length} arquivo${r.novos.length > 1 ? "s" : ""} no kit` : "Nada novo para adicionar");
    if (r.recusados?.length) toast(r.recusados.join("; "));
  };
  const soltar = async (secao, files) => {
    for (const f of files) {
      try {
        if (f.path) { set(await api(B + "/itens", { method: "POST", body: { secao, caminhos: [f.path] } })); continue; }
        toast(`Guardando ${f.name}…`);
        const r = await fetch(`${B}/upload?secao=${secao}&nome=${encodeURIComponent(f.name)}`, { method: "POST", body: f });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || "não consegui guardar " + f.name);
        set(j); toast(`${f.name} no kit`);
      } catch (er) { toast(er.message); }
    }
  };
  const soltarEnc = async (files) => { toast("Para encerramentos use Adicionar… (o vídeo fica onde está, sem copiar)"); };
  app.ondragover = (e) => { const z = e.target.closest?.("[data-drop]"); if (!z) return; e.preventDefault(); document.querySelectorAll(".mk-drop.on").forEach((x) => x !== z && x.classList.remove("on")); z.classList.add("on"); };
  app.ondragleave = (e) => { const z = e.target.closest?.("[data-drop]"); if (z && !z.contains(e.relatedTarget)) z.classList.remove("on"); };
  app.ondrop = (e) => { const z = e.target.closest?.("[data-drop]"); if (!z) return; e.preventDefault(); z.classList.remove("on"); const fs = [...e.dataTransfer.files]; if (!fs.length) return; z.dataset.drop === "enc" ? soltarEnc(fs) : soltar(z.dataset.drop, fs); };

  // ----- cores
  const formCor = (c, aoSalvar) => marcaPedir(c ? "Editar cor" : "Nova cor", [{ k: "hex", rot: "Cor (hex)", valor: c?.hex || "#", ph: "#1A73E8" }, { k: "nome", rot: "Nome", valor: c?.nome || "", ph: "ex.: Azul principal" }, { k: "uso", rot: "Uso", valor: c?.uso || "", ph: "ex.: fundo, destaque, texto" }], "", aoSalvar);
  const sugestoes = (cores) => {
    const md = document.createElement("div"); md.className = "modal";
    md.innerHTML = `<div class="in refform"><h3 style="margin:0">Cores encontradas</h3><p class="hint" style="margin:0">Já vêm todas marcadas: clique nas que <b>não</b> são da marca para desmarcar (as já cadastradas ficam de fora).</p>
      <div class="mk-sug">${cores.map((c) => `<button class="mk-sw grande sel" style="background:${c}" data-sug="${c}" title="${c.toUpperCase()}"></button>`).join("")}</div>
      <div class="row" style="justify-content:flex-end;gap:8px"><button class="ghost" data-x>Cancelar</button><button class="primary" data-ok>Adicionar <span data-n>${cores.length}</span> cor${cores.length === 1 ? "" : "es"}</button></div></div>`;
    document.body.appendChild(md);
    md.onclick = async (e) => {
      const s = e.target.closest("[data-sug]"); if (s) { s.classList.toggle("sel"); const n = md.querySelectorAll(".sel").length, b = md.querySelector("[data-ok]"); b.innerHTML = `Adicionar <span data-n>${n}</span> cor${n === 1 ? "" : "es"}`; b.disabled = !n; return; }
      if (e.target === md || e.target.closest("[data-x]")) return md.remove();
      if (e.target.closest("[data-ok]")) { const sel = [...md.querySelectorAll(".sel")].map((x) => ({ hex: x.dataset.sug })); if (!sel.length) { toast("Marque ao menos uma cor"); return; } try { set(await api(B + "/cores", { method: "POST", body: { cores: sel } })); md.remove(); toast(sel.length === 1 ? "1 cor adicionada à paleta" : `${sel.length} cores adicionadas à paleta`); } catch (er) { toast(er.message); } }
    };
  };
  const extrair = async () => {
    const imgs = kit.itens.filter((i) => i.existe && ((i.imagem && /\.(png|jpe?g|webp)$/i.test(i.arquivo)) || i.previa)).map((i) => (i.imagem ? i : { ...i, url: i.previa }));
    if (!imgs.length) { toast("Adicione um logo em PNG, JPG, WEBP, AI, EPS, PDF ou PSD primeiro"); return; }
    const md = document.createElement("div"); md.className = "modal";
    md.innerHTML = `<div class="in refform"><h3 style="margin:0">Tirar cores de qual arquivo?</h3><div class="mk-tiles pick">${imgs.map((i) => `<button class="mk-tile pick" data-pick="${i.id}"><div class="mk-img"><img src="${esc(i.url)}" alt="" /></div><div class="mk-tn"><b>${esc(i.nome)}</b></div></button>`).join("")}</div>
      <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Cancelar</button></div></div>`;
    document.body.appendChild(md);
    md.onclick = async (e) => {
      if (e.target === md || e.target.closest("[data-x]")) return md.remove();
      const p = e.target.closest("[data-pick]"); if (!p) return;
      try { const r = await api(B + "/cores/extrair", { method: "POST", body: { item: p.dataset.pick } }); md.remove(); const jaTem = new Set(kit.cores.map((c) => c.hex)); const novas = r.cores.filter((c) => !jaTem.has(c)); novas.length ? sugestoes(novas) : toast("Essas cores já estão na paleta"); } catch (er) { toast(er.message); }
    };
  };

  // ----- fontes
  const formFonte = (f) => {
    const md = document.createElement("div"); md.className = "modal"; let caminho = f?.caminho || "";
    md.innerHTML = `<div class="in refform"><h3 style="margin:0">${f ? "Editar fonte" : "Nova fonte"}</h3>
      <label>Nome da fonte<input data-k="familia" value="${esc(f?.familia || "")}" placeholder="ex.: Poppins" /></label>
      <label>Peso / estilo<input data-k="peso" value="${esc(f?.peso || "")}" placeholder="ex.: Bold, Regular" /></label>
      <label>Uso<input data-k="uso" value="${esc(f?.uso || "")}" placeholder="ex.: títulos, texto corrido" /></label>
      <div class="row" style="gap:8px;align-items:center"><button class="ghost" data-arq>${rot("pasta", "Escolher o arquivo (.ttf, .otf)")}</button><span class="mute" data-arqn style="word-break:break-all">${caminho ? esc(caminho) : "opcional"}</span></div>
      <div class="row" style="justify-content:space-between;gap:8px">${f ? `<button class="ghost" data-rm>Tirar do kit</button>` : "<span></span>"}<span class="row" style="gap:8px"><button class="ghost" data-x>Cancelar</button><button class="primary" data-ok>Salvar</button></span></div></div>`;
    document.body.appendChild(md);
    md.onclick = async (e) => {
      if (e.target === md || e.target.closest("[data-x]")) return md.remove();
      try {
        if (e.target.closest("[data-arq]")) { const p = (await marcaEscolher("fonte", "Escolher o arquivo da fonte"))[0]; if (p) { caminho = p; md.querySelector("[data-arqn]").textContent = p; const fam = md.querySelector("[data-k=familia]"); if (!fam.value.trim()) fam.value = p.replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, ""); } return; }
        if (e.target.closest("[data-rm]")) { set(await api(`${B}/fontes/${f.id}`, { method: "DELETE" })); return md.remove(); }
        if (e.target.closest("[data-ok]")) {
          const v = Object.fromEntries([...md.querySelectorAll("[data-k]")].map((i) => [i.dataset.k, i.value.trim()])); v.caminho = caminho;
          set(f ? await api(`${B}/fontes/${f.id}`, { method: "PATCH", body: v }) : await api(B + "/fontes", { method: "POST", body: v })); md.remove();
        }
      } catch (er) { toast(er.message); }
    };
  };

  // ----- menu de um arquivo
  const menuItem = (btn, i) => {
    const mv = Object.keys(MARCA_SECOES).filter((k) => k !== i.secao);
    menuEm(btn, [["abrir", "Mostrar no Explorador"], ["ren", "Renomear"], ...mv.map((k) => ["mv:" + k, "Mover para " + MARCA_SECOES[k][0]]), ...(i.existe ? [] : [["vinc", "Vincular ao arquivo novo…"]]), ["rm", i.copia ? "Tirar do kit (apaga a cópia guardada)" : "Tirar do kit (o arquivo continua no PC)"]], async (k) => {
      try {
        if (k === "abrir") await api(B + "/abrir", { method: "POST", body: { item: i.id } });
        else if (k === "ren") marcaPedir("Renomear", [{ k: "nome", rot: "Nome", valor: i.nome }], "", async (v) => set(await api(`${B}/itens/${i.id}`, { method: "PATCH", body: { nome: v.nome } })));
        else if (k.startsWith("mv:")) { set(await api(`${B}/itens/${i.id}`, { method: "PATCH", body: { secao: k.slice(3) } })); }
        else if (k === "vinc") { const p = (await marcaEscolher("qualquer", "Onde está o arquivo agora?"))[0]; if (p) set(await api(`${B}/itens/${i.id}/vincular`, { method: "POST", body: { para: p } })); }
        else if (k === "rm") { if (confirm(`Tirar "${i.nome}" do kit?` + (i.copia ? " A cópia guardada no EditClau será apagada." : " O arquivo continua no computador."))) set(await api(`${B}/itens/${i.id}`, { method: "DELETE" })); }
      } catch (er) { toast(er.message); }
    });
  };

  app.onclick = async (e) => {
    const t = e.target;
    try {
      const add = t.closest("[data-add]"); if (add) return adicionar(add.dataset.add);
      const mais = t.closest("[data-mais]"); if (mais) { e.stopPropagation(); return menuItem(mais, kit.itens.find((x) => x.id === mais.dataset.mais)); }
      const tl = t.closest("[data-item]"); if (tl) { const i = kit.itens.find((x) => x.id === tl.dataset.item); if (i?.imagem && i.url) return marcaVer(i); if (i?.previa && i.existe) return marcaVer({ ...i, url: i.previa }, () => api(B + "/abrir", { method: "POST", body: { item: i.id } })); if (i?.existe) return api(B + "/abrir", { method: "POST", body: { item: i.id } }); }
      const cp = t.closest("[data-copiar]"); if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copiar); } catch {} return toast(`${cp.dataset.copiar.toUpperCase()} copiado`); }
      if (t.closest("[data-addcor]")) return formCor(null, async (v) => set(await api(B + "/cores", { method: "POST", body: v })));
      const ec = t.closest("[data-editcor]"); if (ec) { const c = kit.cores.find((x) => x.id === ec.dataset.editcor); return marcaPedirCor(c, B, set); }
      if (t.closest("[data-extrair]")) return extrair();
      if (t.closest("[data-addfonte]")) return formFonte(null);
      const ef = t.closest("[data-editfonte]"); if (ef) return formFonte(kit.fontes.find((x) => x.id === ef.dataset.editfonte));
      const eg = t.closest("[data-eg]"); if (eg) return encAbrirViewer(eg.dataset.eg, async () => set(await api(B)));
      const vi = t.closest("[data-vinc]"); if (vi) { const p = await marcaEscolher("video", "Onde está o encerramento agora?"); if (!p[0]) return; await api("/api/encerramentos/vincular", { method: "POST", body: { de: vi.dataset.vinc, para: p[0] } }); set(await api(B)); toast("Arquivo vinculado"); return; }
      const ti = t.closest("[data-tirar]"); if (ti) { await api("/api/encerramentos/avulso?caminho=" + encodeURIComponent(ti.dataset.tirar), { method: "DELETE" }); set(await api(B)); return; }
      if (t.closest("[data-addenc]")) { const lista = await marcaEscolher("video", "Escolher os encerramentos de " + kit.nome); if (!lista.length) return; for (const c of lista) await api("/api/encerramentos/avulso", { method: "POST", body: { caminho: c, empresa: kit.nome } }); set(await api(B)); toast(`${lista.length} encerramento${lista.length > 1 ? "s" : ""} no kit`); return; }
      if (t.closest("[data-ren]")) return marcaPedir("Renomear a marca", [{ k: "nome", rot: "Nome", valor: kit.nome }], "Os encerramentos desta empresa acompanham o novo nome.", async (v) => set(await api(B, { method: "PATCH", body: { nome: v.nome } })));
      if (t.closest("[data-del]")) { if (confirm(`Excluir a marca "${kit.nome}"? Só o kit some: os arquivos originais e os encerramentos continuam no computador (cópias guardadas de arquivos arrastados são apagadas).`)) { await api(B, { method: "DELETE" }); toast("Marca excluída"); location.hash = "#/marcas"; } return; }
    } catch (er) { toast(er.message); }
  };
}
// cor: editar/excluir
function marcaPedirCor(c, B, set) {
  const md = document.createElement("div"); md.className = "modal";
  md.innerHTML = `<div class="in refform"><h3 style="margin:0">Editar cor</h3>
    <label>Cor<span class="row" style="gap:8px"><input type="color" data-cp value="${esc(c.hex)}" style="width:56px;padding:2px" /><input data-k="hex" value="${esc(c.hex)}" /></span></label>
    <label>Nome<input data-k="nome" value="${esc(c.nome)}" placeholder="ex.: Azul principal" /></label><label>Uso<input data-k="uso" value="${esc(c.uso)}" placeholder="ex.: fundo, destaque, texto" /></label>
    <div class="row" style="justify-content:space-between"><button class="ghost" data-rm>Tirar da paleta</button><span class="row" style="gap:8px"><button class="ghost" data-x>Cancelar</button><button class="primary" data-ok>Salvar</button></span></div></div>`;
  document.body.appendChild(md);
  const hex = md.querySelector("[data-k=hex]"), cp = md.querySelector("[data-cp]");
  cp.oninput = () => { hex.value = cp.value; }; hex.oninput = () => { if (/^#[0-9a-f]{6}$/i.test(hex.value)) cp.value = hex.value; };
  md.onclick = async (e) => {
    if (e.target === md || e.target.closest("[data-x]")) return md.remove();
    try {
      if (e.target.closest("[data-rm]")) { set(await api(`${B}/cores/${c.id}`, { method: "DELETE" })); return md.remove(); }
      if (e.target.closest("[data-ok]")) { const v = Object.fromEntries([...md.querySelectorAll("[data-k]")].map((i) => [i.dataset.k, i.value.trim()])); set(await api(`${B}/cores/${c.id}`, { method: "PATCH", body: v })); md.remove(); }
    } catch (er) { toast(er.message); }
  };
}
// imagem em tamanho grande
function marcaVer(i, naPasta) {
  const md = document.createElement("div"); md.className = "modal mk-ver";
  md.innerHTML = `<div class="in mk-ver-in"><div class="mk-ver-img"><img src="${esc(i.url)}" alt="" /></div><div class="mute" style="word-break:break-all;font-size:11px">${esc(i.caminho)}</div>
    <div class="row" style="justify-content:flex-end;gap:8px">${i.previa ? `<span class="mute" style="margin-right:auto;font-size:11px;align-self:center">Prévia do ${esc((i.ext || "").toUpperCase())}: primeira página ou imagem composta</span>` : ""}${naPasta ? `<button class="ghost" data-pasta>Mostrar na pasta</button>` : ""}<button class="ghost" data-x>Fechar</button></div></div>`;
  document.body.appendChild(md);
  md.onclick = (e) => { if (e.target.closest("[data-pasta]")) { naPasta(); return; } if (e.target === md || e.target.closest("[data-x]")) md.remove(); };
}
// seletor de arquivos do Windows com filtro próprio (várias seleções); sem ele, cai no de colar o caminho
async function marcaEscolher(tipo, titulo) {
  let ultima = ""; try { ultima = localStorage.getItem("editclau.marca.pasta." + tipo) || ""; } catch {}
  let r; try { r = await api("/api/escolher-arquivo", { method: "POST", body: { titulo, dir: ultima, filtro: MARCA_TIPOS[tipo] || (tipo === "video" ? FILTRO_DO_TIPO.video : MARCA_TIPOS.qualquer), multi: true } }); } catch { r = null; }
  if (!r || (!Array.isArray(r.paths) && r.erro)) { const p = await escolherCaminhoModal(tipo === "video" ? "video" : "arquivo", titulo); return p ? [p] : []; }
  const l = (r.paths || []).map(limparCaminho);
  if (l[0]) try { localStorage.setItem("editclau.marca.pasta." + tipo, l[0].replace(/[\\/][^\\/]+$/, "")); } catch {}
  return l;
}
