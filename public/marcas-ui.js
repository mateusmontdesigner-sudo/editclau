// EditClau - Criado por Mateus Silva, 2026
// Marcas (13/11/2026; montar pela pasta: 04/12/2026): kits das empresas — logos, ícones, cores, fontes, encerramentos e outros arquivos.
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
  if (mid && mid.startsWith("pasta/")) return renderMarcaProposta(mid.slice(6));
  if (mid) return renderMarcaKit(mid);
  // Marcas é o último botão do Banco visual (20/12/2026): mesmo topo do Meus assets; a linha de botões entra quando o banco carrega
  app.innerHTML = `
    <div class="topo-fixo"><div class="row" style="justify-content:space-between;margin-bottom:10px;align-items:flex-start">
      <div><h1>Banco visual</h1><div class="bv-counts"><span id="m-count"></span><span>Kits de identidade (de empresa, canal, projeto ou um estilo seu): logos, ícones, cores, fontes e encerramentos</span></div></div>
      <div class="row"><button class="primary" id="m-nova">${rot("novo", "Nova marca")}</button></div>
    </div>
    <div class="seg bv-motor" id="m-motores"><button class="bv-motor-btn on" data-motor="marcas">Marcas <span class="n"></span></button></div>
    <div class="bv-bar"><div class="row bv-filters"><input id="m-q" type="search" placeholder="Buscar marca…" /></div></div></div>
    <div class="area-rola"><div id="m-lista"><div class="empty">Carregando as marcas…</div></div></div>`;
  let dados = null, busca = "", vivo = true, ultimo = null;
  // seleção de várias marcas (05/12/2026): caixinha no card; o que fazer com elas fica no botão direito (sem barra embaixo)
  const sel = new Set();
  const marcadas = () => (dados?.marcas || []).filter((m) => sel.has(String(m.id)));
  const pintaSel = () => {
    const n = marcadas().length;
    $("#m-lista")?.classList.toggle("lote-on", n > 0);
    document.querySelectorAll("#m-lista .mk-card").forEach((c) => { const on = sel.has(c.dataset.id); c.classList.toggle("lote-sel", on); c.querySelector(".lote-chk")?.setAttribute("aria-checked", on); });
  };
  const onKey = (e) => { if (e.key === "Escape" && sel.size && !document.querySelector(".modal")) { sel.clear(); pintaSel(); } };
  const sair = () => { vivo = false; document.removeEventListener("keydown", onKey); window.removeEventListener("hashchange", sair); };
  document.addEventListener("keydown", onKey); window.addEventListener("hashchange", sair); cleanup = sair;
  // linha Vídeo | Motion | Design | Meus assets | Marcas, com as contagens do banco (não segura a lista das marcas)
  Promise.all([api("/api/banco"), loadCatalogo()]).then(([idx, B]) => { const el = $("#m-motores"); if (!vivo || !el) return; el.innerHTML = linhaMotores("marcas", B, idx); ligarMotores(); }).catch(() => {});
  const excluir = async (l) => {
    if (!l.length || !await confirmar(`Excluir ${l.length === 1 ? "a marca" : l.length + " marcas"}?

${l.map((m) => "• " + m.nome).join("\n")}

Só os kits somem: os arquivos originais e os encerramentos continuam no computador (cópias guardadas de arquivos arrastados são apagadas). Não dá para desfazer.`)) return;
    const erros = [];
    for (const m of l) { try { await api("/api/marcas/" + m.id, { method: "DELETE" }); sel.delete(String(m.id)); } catch (er) { erros.push(m.nome + ": " + er.message); } }
    try { dados = await api("/api/marcas"); } catch {}
    if (!vivo) return; pinta();
    toast(erros.length ? "Não consegui excluir " + erros.join("; ") : l.length === 1 ? "Marca excluída" : l.length + " marcas excluídas");
  };
  const pinta = () => {
    const todas = dados?.marcas || [], l = todas.filter((m) => !busca || marcaNorm(m.nome).includes(marcaNorm(busca)));
    $("#m-count").innerHTML = busca && todas.length ? `<b>${l.length}</b> de ${todas.length} marcas` : `<b>${todas.length}</b> marca${todas.length === 1 ? "" : "s"}`;
    if (dados?.erro) { $("#m-lista").innerHTML = avisoUi("erro", "Não consegui abrir as marcas", esc(dados.erro)); return; }
    if (!todas.length) { $("#m-lista").innerHTML = vazioUi("marca", "Nenhuma marca ainda", "Crie a primeira e escolha os arquivos do kit: logos, ícones, cores e fontes.", `<button class="primary bt-m" onclick="document.getElementById('m-nova').click()">Nova marca</button>`); return; }
    if (!l.length) { $("#m-lista").innerHTML = vazioBusca("Nenhuma marca com esse nome", "#m-q"); return; }
    semMarca();
    $("#m-lista").innerHTML = `<div class="mk-grade">${l.map((m) => `<a class="mk-card" href="#/banco/marcas/${m.id}" data-id="${m.id}"><span class="lote-chk" role="checkbox" title="Selecionar (Shift: intervalo)"></span>
      <div class="mk-capa">${m.capa ? `<img src="${esc(m.capa)}" alt="" loading="lazy" />` : `<span class="mk-mono">${esc((m.nome.match(/[A-Za-zÀ-ú0-9]/) || ["?"])[0].toUpperCase())}</span>`}</div>
      <div class="mk-info"><b>${esc(m.nome)}</b>
        <div class="mk-pontos">${m.cores.length ? m.cores.map((c) => `<i style="background:${esc(c)}"></i>`).join("") : `<span class="mute">sem cores</span>`}</div>
        <div class="mute mk-n">${[m.n.logos && `${m.n.logos} logo${m.n.logos > 1 ? "s" : ""}`, m.n.icones && `${m.n.icones} ícone${m.n.icones > 1 ? "s" : ""}`, m.n.cores && `${m.n.cores} cor${m.n.cores > 1 ? "es" : ""}`, m.n.fontes && `${m.n.fontes} fonte${m.n.fontes > 1 ? "s" : ""}`, m.n.encerramentos && `${m.n.encerramentos} encerramento${m.n.encerramentos > 1 ? "s" : ""}`, m.n.outros && `${m.n.outros} outro${m.n.outros > 1 ? "s" : ""}`].filter(Boolean).join(" · ") || "kit vazio"}</div></div></a>`).join("")}</div>`;
    pintaSel();
  };
  // caixinha sempre marca; com algo marcado (ou Ctrl+clique), o card marca em vez de abrir
  $("#m-lista").addEventListener("click", (e) => {
    const c = e.target.closest(".mk-card"); if (!c) return;
    if (!e.target.closest(".lote-chk") && !sel.size && !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const cards = [...document.querySelectorAll("#m-lista .mk-card")], a = cards.findIndex((x) => x.dataset.id === ultimo), b = cards.indexOf(c);
    if (e.shiftKey && a >= 0) cards.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((x) => sel.add(x.dataset.id));
    else if (sel.has(c.dataset.id)) sel.delete(c.dataset.id); else sel.add(c.dataset.id);
    ultimo = c.dataset.id; pintaSel();
  });
  // botão direito na marca (10/12/2026); em cima de uma das selecionadas, vale para todas elas
  $("#m-lista").addEventListener("contextmenu", (e) => {
    const c = e.target.closest(".mk-card"); if (!c) return;
    e.preventDefault();
    const id = c.dataset.id, marca = (dados?.marcas || []).find((m) => String(m.id) === id); if (!marca) return;
    if (sel.size && !sel.has(id)) { sel.clear(); pintaSel(); }
    const varias = sel.size > 1;
    const itens = varias
      ? [["excluir", `Excluir ${sel.size} marcas`], ["todas", "Selecionar todas"], ["limpar", "Desmarcar tudo"]]
      : [["abrir", "Abrir"], ["renomear", "Renomear"], ...(marca.n.logos || marca.n.icones || marca.n.outros ? [["pasta", "Mostrar arquivos na pasta"]] : []),
        sel.has(id) ? ["limpar", "Desmarcar"] : ["selecionar", "Selecionar"], ["excluir", "Excluir"]];
    const ponto = { getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY - 6 }) };
    menuEm(ponto, menuIcones(itens), async (v) => {
      if (v === "abrir") location.hash = "#/banco/marcas/" + id;
      else if (v === "selecionar") { sel.add(id); ultimo = id; pintaSel(); }
      else if (v === "limpar") { sel.clear(); pintaSel(); }
      else if (v === "todas") { document.querySelectorAll("#m-lista .mk-card").forEach((x) => sel.add(x.dataset.id)); pintaSel(); }
      else if (v === "excluir") excluir(varias ? marcadas() : [marca]);
      else if (v === "renomear") marcaPedir("Renomear marca", [{ k: "nome", rot: "Nome do kit", valor: marca.nome }], "Os encerramentos com o nome antigo passam para o novo.", async (x) => {
        await api("/api/marcas/" + id, { method: "PATCH", body: { nome: x.nome } }); dados = await api("/api/marcas"); if (vivo) pinta(); toast("Marca renomeada");
      });
      else if (v === "pasta") {
        try {
          const kit = await api("/api/marcas/" + id), tem = kit.itens.filter((i) => i.existe);
          const it = tem.find((i) => i.id === kit.capa) || tem.find((i) => i.secao === "logos") || tem[0];
          if (!it) return toast("Os arquivos desta marca não foram encontrados");
          await api(`/api/marcas/${id}/abrir`, { method: "POST", body: { item: it.id } });
        } catch (er) { toast(er.message); }
      }
    });
  });
  try { dados = await api("/api/marcas"); } catch (er) { dados = { marcas: [], erro: er.message }; }
  if (!vivo) return; pinta(); semMarca();
  // encerramentos sem marca (guardados na Montagem sem empresa, ou de marca excluída): abrir e escolher a marca no visualizador
  function semMarca() {
    const g = dados?.encSemMarca || []; let el = $("#m-semmarca"); if (!g.length) { el?.remove(); return; }
    if (!el) { el = document.createElement("section"); el.id = "m-semmarca"; el.className = "mk-sec"; $("#m-lista").after(el); encLigarScrub(el); el.onclick = (e) => { const c = e.target.closest("[data-eg]"); if (c) encAbrirViewer(c.dataset.eg, async () => { dados = await api("/api/marcas"); pinta(); semMarca(); }); }; }
    el.innerHTML = `<div class="mk-sec-h"><h2>Encerramentos sem marca <span class="mute">${g.length}</span></h2><span class="mute mk-sub">Abra cada um e use <b>Editar nome e marca</b> para pôr na marca certa</span></div><div class="mg-enc-grade">${g.map(encCardHtml).join("")}</div>`;
  }
  $("#m-q").oninput = (e) => { busca = e.target.value; pinta(); };
  $("#m-nova").onclick = () => marcaNovaEscolha();
}

// Nova marca (04/12/2026): a partir de uma pasta (o EditClau varre e propõe o kit) ou vazia (escolhe os arquivos à mão)
function marcaNovaEscolha() {
  const md = document.createElement("div"); md.className = "modal";
  md.innerHTML = `<div class="in refform mk-nova"><h3 style="margin:0">Nova marca</h3>
    <button class="mk-op" data-op="pasta"><span class="mk-op-ic">${ic("pasta")}</span><span><b>Montar a partir de uma pasta</b><span class="mute">Aponte a pasta onde estão os arquivos da marca (pode ter de tudo misturado). O EditClau separa logos, ícones, cores, fontes e encerramentos; você confere antes de salvar.</span></span></button>
    <button class="mk-op" data-op="vazia"><span class="mk-op-ic">${ic("novo")}</span><span><b>Criar vazia</b><span class="mute">Dá o nome e escolhe cada arquivo do kit à mão.</span></span></button>
    <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Cancelar</button></div></div>`;
  document.body.appendChild(md);
  md.onclick = async (e) => {
    if (e.target === md || e.target.closest("[data-x]")) return md.remove();
    const op = e.target.closest("[data-op]")?.dataset.op; if (!op) return;
    md.remove();
    if (op === "vazia") return marcaPedir("Nova marca", [{ k: "nome", rot: "Nome do kit", ph: "ex.: Marca A, Marca B" }], "O nome também liga a marca aos encerramentos que já existem com esse nome de marca.", async (v) => { const m = await api("/api/marcas", { method: "POST", body: { nome: v.nome } }); location.hash = "#/banco/marcas/" + m.id; });
    const raiz = await escolherCaminho("pasta", "Escolher a pasta da marca (pode ser a pasta mãe do marketing)"); if (!raiz) return;
    const esp = document.createElement("div"); esp.className = "modal";
    esp.innerHTML = `<div class="in refform"><h3 style="margin:0">Procurando os arquivos da marca…</h3><p class="hint" style="margin:0;word-break:break-all">${esc(raiz)}</p><p class="mute" style="margin:0">Pasta grande pode levar até meio minuto.</p></div>`;
    document.body.appendChild(esp);
    try { const p = await api("/api/marcas/varrer", { method: "POST", body: { caminho: raiz } }); location.hash = "#/banco/marcas/pasta/" + p.id; }
    catch (er) { toast("Não consegui ler a pasta: " + er.message); }
    finally { esp.remove(); }
  };
}

// Proposta do kit tirada de uma pasta: o editor confere (caixinha em cada item), pode pedir ao Claude para classificar o que
// ficou em dúvida e salva. Rotas: GET/POST /api/marcas/proposta/<id>[/claude|/salvar] (marcas-pasta.js no servidor).
const MP_SECOES = [["logos", "Logos", "Versões do logotipo"], ["icones", "Ícones e elementos", "Símbolos, grafismos, padronagens, texturas"], ["encerramentos", "Encerramentos", "Vídeos de assinatura ou vinheta da marca"], ["outros", "Outros arquivos", "Manual da marca, paletas, modelos editáveis"], ["duvida", "Em dúvida", "Não deu para saber pelo nome: confira ou peça ao Claude"], ["ignorado", "Deixados de fora", "Fotos, mockups, produtos e peças de campanha"]];
async function renderMarcaProposta(pid) {
  app.innerHTML = `<div class="empty">Carregando a proposta…</div>`;
  let P = null, capaI = null, vivo = true, timer = 0, abertos = new Set(["logos", "icones", "encerramentos", "outros", "duvida"]);
  cleanup = () => { vivo = false; clearTimeout(timer); document.querySelectorAll(".mp-fontes-css").forEach((s) => s.remove()); };
  const B = "/api/marcas/proposta/" + pid;
  try { P = await api(B); } catch (er) { app.innerHTML = avisoUi("erro", "Não deu para abrir a proposta", esc(er.message), `<a class="btn bt-p" href="#/banco/marcas">Voltar às marcas</a>`); return; }
  if (!vivo) return;
  const estado = () => ({ nome: $("#mp-nome")?.value.trim() || P.nome, itens: P.itens.map((x) => ({ i: x.i, secao: x.secao, marcado: x.marcado, nome: x.nome })), fontes: P.fontes, cores: P.cores, capa: capaI });
  const conta = (s) => P.itens.filter((x) => x.secao === s && x.marcado).length;
  const tile = (x) => `<div class="mk-tile mp-tile ${x.marcado ? "sel" : ""}" data-it="${x.i}" title="${esc(x.rel)}\n${esc(x.motivo || "")}">
      <span class="mp-ck">${x.marcado ? ic("ok") : ""}</span>${capaI === x.i ? '<span class="mk-capa-selo">Capa</span>' : ""}
      <div class="mk-img">${x.video ? `<video src="${esc(x.video)}#t=1" muted preload="metadata"></video>` : x.url ? `<img src="${esc(x.url)}" alt="" loading="lazy" />` : x.previa ? `<img src="${esc(x.previa)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('sem-previa');this.remove()" /><span class="mk-ext mk-ext-selo">${esc(x.ext)}</span>` : `<span class="mk-ext">${esc(x.ext || "?")}</span>`}</div>
      <div class="mk-tn"><b>${esc(x.nome)}</b><span class="mute">${esc(x.ext.toUpperCase())} · ${marcaTam(x.tamanho)}</span></div>
      <button class="ghost ico mk-mais" data-mpmais="${x.i}" title="Mover, renomear, ver">${ic("mais")}</button></div>`;
  const secao = ([k, tit, sub]) => {
    const l = P.itens.filter((x) => x.secao === k); if (!l.length && k !== "logos") return "";
    const aberto = abertos.has(k);
    return `<section class="mk-sec mp-sec" data-mpsec="${k}"><div class="mk-sec-h"><h2><button class="ghost mini mp-abre" data-abre="${k}">${aberto ? "▾" : "▸"}</button>${tit} <span class="mute">${conta(k)} de ${l.length}</span></h2><span class="mute mk-sub">${sub}</span><span style="flex:1"></span>
      ${l.length ? `<button class="ghost mini" data-todos="${k}">Marcar todos</button><button class="ghost mini" data-nenhum="${k}">Nenhum</button>` : ""}</div>
      ${aberto ? (l.length ? `<div class="mk-tiles">${l.map(tile).join("")}</div>` : vazioUi("marca", "Nenhum logo encontrado pelo nome", "Veja <b>Em dúvida</b> ou peça ao Claude.", "", "mini")) : ""}</section>`;
  };
  const statusFonte = (f) => f.caminho ? (f.instalada ? "arquivo na pasta · instalada no Windows" : "arquivo na pasta · não está instalada no Windows (o kit usa o arquivo)") : f.instalada ? "instalada no Windows" : "sem arquivo: ao salvar, é baixada do Google Fonts se for gratuita";
  const secCores = () => `<section class="mk-sec"><div class="mk-sec-h"><h2>Cores <span class="mute">${P.cores.filter((c) => c.marcado).length} de ${P.cores.length}</span></h2><span class="mute mk-sub">Tiradas dos logos e das paletas; clique para marcar ou desmarcar (cinzas vêm desmarcados)</span><span style="flex:1"></span><button class="ghost mini" data-mpcor>${rot("novo", "Adicionar cor")}</button></div>
    <div class="mk-sug">${P.cores.length ? P.cores.map((c, k) => `<button class="mk-sw grande ${c.marcado ? "sel" : ""}" style="background:${esc(c.hex)}" data-cor="${k}" title="${esc(c.hex.toUpperCase())}${c.nome ? " · " + esc(c.nome) : ""}${c.origem ? "\n" + esc(c.origem) : ""}"></button>`).join("") : `<span class="mute">Nenhuma cor tirada: adicione à mão ou peça ao Claude (ele lê o manual da marca).</span>`}</div></section>`;
  const secFontes = () => `<section class="mk-sec"><div class="mk-sec-h"><h2>Fontes <span class="mute">${P.fontes.filter((f) => f.marcado).length} de ${P.fontes.length}</span></h2><span class="mute mk-sub">Nome lido de dentro do arquivo da fonte</span><span style="flex:1"></span><button class="ghost mini" data-mpfonte>${rot("novo", "Adicionar pelo nome")}</button></div>
    <div class="mk-fontes">${P.fontes.length ? P.fontes.map((f, k) => `<div class="mk-fonte mp-fonte ${f.marcado ? "sel" : ""}" data-fonte="${k}"><span class="mp-ck">${f.marcado ? ic("ok") : ""}</span><div class="mk-amostra" style="font-family:'mpf-${f.i}', '${esc(f.familia)}', sans-serif">Aa Bb 123</div>
        <div class="mk-fn"><b>${esc(f.familia)}${f.peso ? " · " + esc(f.peso) : ""}</b><span class="mute">${esc(statusFonte(f))}${f.uso ? " · " + esc(f.uso) : ""}</span></div></div>`).join("") : vazioUi("texto", "Nenhum arquivo de fonte na pasta", "Se souber o nome (está no manual), use <b>Adicionar pelo nome</b> ou peça ao Claude.", "", "mini")}</div></section>`;
  const pedido = () => {
    const pd = P.pedido; if (!pd) return "";
    if (pd.status === "aguardando") return avisoUi("info", `O ${nomeMotor()} está classificando a pasta…`, "Esta tela atualiza sozinha quando ele terminar.", `<button class="bt-p" data-cancelar>Cancelar o pedido</button>`);
    if (pd.status === "pronta") return avisoUi("ok", `O ${nomeMotor()} terminou`, balaoIA(pd.resumo, { titulo: "marca" }));
    if (pd.status === "erro") return avisoUi("erro", `O ${nomeMotor()} não conseguiu terminar`, balaoIA(pd.resumo, { erro: true }));
    return "";
  };
  const pinta = () => {
    const y = $("#app > .area-rola")?.scrollTop || 0; // a área de baixo é quem rola (11/12/2026)
    document.querySelectorAll(".mp-fontes-css").forEach((s) => s.remove());
    const css = P.fontes.filter((f) => f.url).map((f) => `@font-face{font-family:'mpf-${f.i}';src:url('${f.url}')}`).join("");
    if (css) { const s = document.createElement("style"); s.className = "mp-fontes-css"; s.textContent = css; document.head.appendChild(s); }
    const ig = P.ignorados || {}, fora = [ig.videos && `${ig.videos} vídeo${ig.videos > 1 ? "s" : ""}`, ig.audios && `${ig.audios} áudio${ig.audios > 1 ? "s" : ""}`, ig.planilhas && `${ig.planilhas} planilha${ig.planilhas > 1 ? "s" : ""}`, ig.documentos && `${ig.documentos} documento${ig.documentos > 1 ? "s" : ""}`, ig.quadros && `${ig.quadros} quadros de animação`, ig.compactados && `${ig.compactados} compactado${ig.compactados > 1 ? "s" : ""}`, ig.outros && `${ig.outros} outro${ig.outros > 1 ? "s" : ""}`].filter(Boolean).join(", ");
    const n = P.itens.filter((x) => x.marcado && x.secao !== "duvida" && x.secao !== "ignorado").length + P.cores.filter((c) => c.marcado).length + P.fontes.filter((f) => f.marcado).length;
    const aguardando = P.pedido?.status === "aguardando";
    app.innerHTML = `<div class="topo-fixo"><div class="hero mk-hero"><a class="ghost btn mini" href="#/banco/marcas">${ic("voltar") || "←"} Marcas</a><h1>Nova marca pela pasta</h1></div></div>
      <div class="area-rola"><div class="mp-topo"><label class="mp-nome">Nome da marca<input id="mp-nome" value="${esc(P.nome)}" /></label>
        <div class="mp-resumo mute"><span style="word-break:break-all">${esc(P.raiz)}</span><span>${P.total} arquivo${P.total === 1 ? "" : "s"} vistos${fora ? ` · fora da proposta: ${fora}` : ""}${P.cortado ? " · <b>pasta grande: a busca parou no limite</b>" : ""}${P.sobra ? ` · ${P.sobra} imagens a mais não couberam na lista` : ""}</span></div>
        <span style="flex:1"></span>
        <button class="ghost" data-claude ${aguardando ? "disabled" : ""} title="O ${nomeMotor()} olha as imagens em dúvida, confere as classificadas e lê o manual da marca (cores e fontes)">${rot("enviar", "Pedir ao " + nomeMotor())}</button>
        <button class="primary" data-salvar ${aguardando ? "disabled" : ""}>${rot("ok", `Salvar marca (${n})`)}</button></div>
      ${pedido()}
      <p class="hint mp-dica">Clique num item para marcar ou desmarcar. Só o que estiver marcado entra no kit; os arquivos continuam onde estão. Use o <b>⋯</b> para mudar de seção ou renomear.</p>
      ${MP_SECOES.slice(0, 2).map(secao).join("")}${secCores()}${secFontes()}${MP_SECOES.slice(2).map(secao).join("")}</div>`;
    const ar = $("#app > .area-rola"); if (ar) ar.scrollTop = y;
  };
  pinta();
  const acompanhar = () => { clearTimeout(timer); if (P.pedido?.status !== "aguardando") return; timer = setTimeout(async () => { if (!vivo) return; try { const novo = await api(B); const terminou = novo.pedido?.status !== "aguardando"; P = novo; if (terminou) { pinta(); toast(`O ${nomeMotor()} terminou de classificar`); } } catch {} acompanhar(); }, 4000); };
  acompanhar();
  const guardarNome = () => { const v = $("#mp-nome")?.value.trim(); if (v) P.nome = v; };
  app.onclick = async (e) => {
    const t = e.target;
    try {
      const ab = t.closest("[data-abre]"); if (ab) { guardarNome(); abertos.has(ab.dataset.abre) ? abertos.delete(ab.dataset.abre) : abertos.add(ab.dataset.abre); return pinta(); }
      const td = t.closest("[data-todos]"), nn = t.closest("[data-nenhum]"); if (td || nn) { guardarNome(); const k = (td || nn).dataset.todos || (td || nn).dataset.nenhum; P.itens.filter((x) => x.secao === k).forEach((x) => (x.marcado = !!td)); return pinta(); }
      const mm = t.closest("[data-mpmais]"); if (mm) { e.stopPropagation(); guardarNome(); const x = P.itens.find((y) => y.i === +mm.dataset.mpmais); const ehVideo = !!x.video;
        return menuEm(mm, menuIcones([["ver", "Ver maior"], ["ren", "Renomear"], ...(x.url || x.previa ? [capaI === x.i ? ["semcapa", "Deixar de ser a capa"] : ["capa", "Usar como capa"]] : []), ...MP_SECOES.filter(([k]) => k !== x.secao && (ehVideo ? ["encerramentos", "ignorado"].includes(k) : k !== "encerramentos")).map(([k, tit]) => ["mv:" + k, k === "ignorado" ? "Deixar de fora" : "Mover para " + tit])], { "mv:ignorado": "olhooff" }), (k) => {
          if (k === "ver") return x.video ? window.open(x.video) : marcaVer({ ...x, url: x.url || x.previa, previa: x.url ? null : x.previa });
          if (k === "capa") { capaI = x.i; x.marcado = true; if (["duvida", "ignorado"].includes(x.secao)) x.secao = "logos"; abertos.add(x.secao); toast("Será a capa da marca"); return pinta(); }
          if (k === "semcapa") { capaI = null; return pinta(); }
          if (k === "ren") return marcaPedir("Renomear", [{ k: "nome", rot: "Nome no kit", valor: x.nome }], "", async (v) => { x.nome = v.nome || x.nome; pinta(); });
          if (k.startsWith("mv:")) { x.secao = k.slice(3); x.marcado = !["duvida", "ignorado"].includes(x.secao); abertos.add(x.secao); pinta(); }
        }); }
      const ti = t.closest("[data-it]"); if (ti) { guardarNome(); const x = P.itens.find((y) => y.i === +ti.dataset.it); x.marcado = !x.marcado; if (x.marcado && ["duvida", "ignorado"].includes(x.secao)) toast("Marcado, mas ainda em \"" + MP_SECOES.find(([k]) => k === x.secao)[1] + "\": use o ⋯ para pôr na seção certa"); return pinta(); }
      const co = t.closest("[data-cor]"); if (co) { guardarNome(); const c = P.cores[+co.dataset.cor]; c.marcado = !c.marcado; return pinta(); }
      if (t.closest("[data-mpcor]")) return marcaPedir("Adicionar cor", [{ k: "hex", rot: "Cor (hex)", valor: "#", ph: "#1A73E8" }, { k: "nome", rot: "Nome", ph: "ex.: Azul principal" }], "", async (v) => { const h = (v.hex.startsWith("#") ? v.hex : "#" + v.hex).toLowerCase(); if (!/^#[0-9a-f]{6}$/.test(h)) throw new Error("use o formato #RRGGBB"); guardarNome(); P.cores.push({ hex: h, nome: v.nome, uso: "", marcado: true, origem: "à mão" }); pinta(); });
      const fo = t.closest("[data-fonte]"); if (fo) { guardarNome(); const f = P.fontes[+fo.dataset.fonte]; f.marcado = !f.marcado; return pinta(); }
      if (t.closest("[data-mpfonte]")) return marcaPedir("Adicionar fonte pelo nome", [{ k: "familia", rot: "Nome da fonte", ph: "ex.: Poppins" }, { k: "peso", rot: "Peso / estilo", ph: "ex.: Bold, Regular" }, { k: "uso", rot: "Uso", ph: "ex.: títulos" }], "Sem o arquivo, ao salvar o EditClau procura nas fontes do Windows e, se não achar, baixa do Google Fonts (só as gratuitas).", async (v) => { if (!v.familia) throw new Error("diga o nome da fonte"); guardarNome(); P.fontes.push({ i: 1000 + P.fontes.length, familia: v.familia, peso: v.peso || "Regular", uso: v.uso, marcado: true, caminho: "", instalada: false, origem: "à mão" }); pinta(); });
      if (t.closest("[data-cancelar]")) { P = await api(B + "/claude", { method: "POST", body: { cancelar: true } }); return pinta(); }
      if (t.closest("[data-claude]")) {
        guardarNome();
        try { P = await api(B + "/claude", { method: "POST", body: { estado: estado() } }); toast(P?.chatPedido ? "Pedido enviado no chat do EditClau" : `Abrindo o ${nomeMotor()} com o pedido…`); pinta(); acompanhar(); }
        catch (er) { if (!avisoSemClaude(er)) toast("Erro: " + er.message); }
        return;
      }
      if (t.closest("[data-salvar]")) {
        guardarNome(); const est = estado();
        if (!est.nome) return toast("Dê um nome à marca");
        const b = t.closest("[data-salvar]"); b.disabled = true; b.innerHTML = rot("ok", "Salvando… (baixando fontes)");
        let r; try { r = await api(B + "/salvar", { method: "POST", body: est }); } catch (er) { b.disabled = false; pinta(); return toast("Erro: " + er.message); }
        const md = document.createElement("div"); md.className = "modal";
        md.innerHTML = `<div class="in refform"><h3 style="margin:0">${r.juntou ? "Marca atualizada" : "Marca criada"}: ${esc(est.nome)}</h3>
          <p class="sub" style="margin:0">${[`${r.n.itens} arquivo${r.n.itens === 1 ? "" : "s"}`, `${r.n.cores} cor${r.n.cores === 1 ? "" : "es"}`, `${r.n.fontes} fonte${r.n.fontes === 1 ? "" : "s"}`, `${r.n.encerramentos} encerramento${r.n.encerramentos === 1 ? "" : "s"}`].join(" · ")}${r.juntou ? " (somados ao kit que já existia com esse nome; o que já estava lá não se repete)" : ""}</p>
          ${r.fontes.length ? `<div class="mp-rel">${r.fontes.map((f) => `<div><b>${esc(f.familia)}${f.peso ? " · " + esc(f.peso) : ""}</b><span class="mute">${esc(f.como)}</span></div>`).join("")}</div>` : ""}
          <div class="row" style="justify-content:flex-end"><button class="primary" data-ir>Abrir o kit</button></div></div>`;
        document.body.appendChild(md);
        md.onclick = (ev) => { if (ev.target.closest("[data-ir]") || ev.target === md) { md.remove(); location.hash = "#/banco/marcas/" + r.marca; } };
      }
    } catch (er) { toast(er.message); }
  };
}

async function renderMarcaKit(mid) {
  app.innerHTML = `<div class="empty">Carregando o kit…</div>`;
  let kit = null, vivo = true, timerEnc = 0; cleanup = () => { vivo = false; clearTimeout(timerEnc); document.querySelectorAll(".mk-fontes-css").forEach((s) => s.remove()); };
  try { kit = await api("/api/marcas/" + mid); } catch (er) { app.innerHTML = avisoUi("erro", "Marca não encontrada", "Ela pode ter sido apagada ou renomeada.", `<a class="btn bt-p" href="#/banco/marcas">Voltar às marcas</a>`); return; }
  if (!vivo) return;
  const B = "/api/marcas/" + mid;
  const set = (k) => { kit = k; pinta(); };
  const tile = (i) => `<div class="mk-tile ${i.existe ? "" : "falta"}" data-item="${i.id}" title="${esc(i.arquivo)}${i.copia ? " (cópia guardada no EditClau)" : ""}">${kit.capa === i.id ? '<span class="mk-capa-selo">Capa</span>' : ""}
    <div class="mk-img">${i.imagem && i.url ? `<img src="${esc(i.url)}" alt="" loading="lazy" />` : i.previa ? `<img src="${esc(i.previa)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('sem-previa');this.remove()" /><span class="mk-ext mk-ext-selo">${esc(i.ext)}</span>` : `<span class="mk-ext">${esc(i.ext || "?")}</span>`}</div>
    <div class="mk-tn"><b>${esc(i.nome)}</b><span class="mute">${i.existe ? `${esc(i.ext.toUpperCase())} · ${marcaTam(i.tamanho)}` : "não encontrado"}</span></div>
    <button class="ghost ico mk-mais" data-mais="${i.id}" title="Opções">${ic("mais")}</button></div>`;
  const secaoArq = (k) => {
    const [tit, sub] = MARCA_SECOES[k], itens = kit.itens.filter((i) => i.secao === k);
    return `<section class="mk-sec" data-sec="${k}"><div class="mk-sec-h"><h2>${tit} <span class="mute">${itens.length}</span></h2><span class="mute mk-sub">${sub}</span><span style="flex:1"></span>
      <button class="ghost" data-add="${k}">${rot("novo", "Adicionar…")}</button></div>
      <div class="mk-drop" data-drop="${k}">${itens.length ? `<div class="mk-tiles">${itens.map(tile).join("")}</div>` : vazioUi("imagem", "Nenhum arquivo ainda", "Arraste para cá ou clique em <b>Adicionar…</b>", "", "mini")}</div></section>`;
  };
  const secaoCores = () => `<section class="mk-sec" data-sec="cores"><div class="mk-sec-h"><h2>Cores <span class="mute">${kit.cores.length}</span></h2><span class="mute mk-sub">Paleta da marca (também aparece no Board de Nós)</span><span style="flex:1"></span>
      <button class="ghost" data-extrair title="Sugere as cores de um logo ou imagem do kit">${rot("gota", "Tirar de um logo")}</button><button class="ghost" data-addcor>${rot("novo", "Adicionar cor")}</button></div>
    <div class="mk-cores">${kit.cores.length ? kit.cores.map((c) => `<div class="mk-cor" data-cor="${c.id}"><button class="mk-sw" style="background:${esc(c.hex)}" data-copiar="${esc(c.hex)}" title="Copiar ${esc(c.hex)}"></button>
        <div class="mk-cn"><b>${esc(c.nome || c.hex.toUpperCase())}</b><span class="mute">${esc(c.hex.toUpperCase())}${c.uso ? " · " + esc(c.uso) : ""}</span></div>
        <button class="ghost ico" data-editcor="${c.id}" title="Editar">${ic("editar")}</button></div>`).join("") : vazioUi("gota", "Nenhuma cor ainda", "Adicione à mão ou tire do logo.", "", "mini")}</div></section>`;
  const secaoFontes = () => `<section class="mk-sec" data-sec="fontes"><div class="mk-sec-h"><h2>Fontes <span class="mute">${kit.fontes.length}</span></h2><span class="mute mk-sub">Nome, peso e uso; com o arquivo (.ttf, .otf) a prévia sai na fonte de verdade</span><span style="flex:1"></span>
      <button class="ghost" data-addfonte>${rot("novo", "Adicionar fonte")}</button></div>
    <div class="mk-fontes">${kit.fontes.length ? kit.fontes.map((f) => `<div class="mk-fonte" data-fonte="${f.id}"><div class="mk-amostra" style="font-family:'mkf-${f.id}', '${esc(f.familia)}', sans-serif">Aa Bb Cc 123</div>
        <div class="mk-fn"><b>${esc(f.familia)}</b><span class="mute">${[f.peso, f.uso].filter(Boolean).map(esc).join(" · ") || "sem peso/uso"}${f.caminho ? (f.existe ? " · arquivo " + ic("ok") : " · arquivo não encontrado") : " · sem arquivo"}</span></div>
        <button class="ghost ico" data-editfonte="${f.id}" title="Editar">${ic("editar")}</button></div>`).join("") : vazioUi("texto", "Nenhuma fonte ainda", "", "", "mini")}</div></section>`;
  // encerramentos da marca (01/12/2026: a antiga tela do banco de encerramentos veio para cá): cartão que toca seguindo o mouse,
  // clique abre o visualizador (versões, nome, tirar); a etapa Fechamento da Montagem escolhe destes mesmos
  const secaoEnc = () => `<section class="mk-sec" data-sec="enc"><div class="mk-sec-h"><h2>Encerramentos <span class="mute">${kit.encerramentos.length}</span></h2><span class="mute mk-sub">Passe o mouse para ver · a Montagem escolhe destes na etapa Fechamento</span><span style="flex:1"></span>
      <button class="ghost" data-addenc>${rot("novo", "Adicionar…")}</button></div>
    ${(kit.encFaltando || []).map((f) => avisoUi("", `${esc(f.nome)} não foi encontrado`, `O arquivo mudou de pasta ou de nome. Último caminho: <code style="word-break:break-all">${esc(f.caminho)}</code>`, `<button class="bt-p" data-vinc="${esc(f.caminho)}">Vincular…</button><button class="ghost bt-p" data-tirar="${esc(f.caminho)}">Tirar da lista</button>`)).join("")}
    <div class="mk-drop" data-drop="enc">${kit.encerramentos.length ? `<div class="mg-enc-grade">${kit.encerramentos.map(encCardHtml).join("")}</div>` : vazioUi("midia", "Nenhum encerramento desta marca", "Clique em <b>Adicionar…</b> e escolha os vídeos.", "", "mini")}</div></section>`;
  const pinta = () => {
    // fontes com arquivo: @font-face só para esta tela
    document.querySelectorAll(".mk-fontes-css").forEach((s) => s.remove());
    const css = kit.fontes.filter((f) => f.url).map((f) => `@font-face{font-family:'mkf-${f.id}';src:url('${f.url}')}`).join("");
    if (css) { const s = document.createElement("style"); s.className = "mk-fontes-css"; s.textContent = css; document.head.appendChild(s); }
    app.innerHTML = `<div class="topo-fixo"><div class="hero mk-hero"><a class="ghost btn mini" href="#/banco/marcas">${ic("voltar") || "←"} Marcas</a><h1>${esc(kit.nome)}</h1><span style="flex:1"></span>
        <button class="ghost" data-ren>${rot("editar", "Renomear")}</button><button class="ghost" data-del>${rot("lixo", "Excluir marca")}</button></div></div>
      <div class="area-rola">${secaoArq("logos")}${secaoArq("icones")}${secaoCores()}${secaoFontes()}${secaoEnc()}${secaoArq("outros")}</div>`;
    const se = app.querySelector('[data-sec="enc"]'); if (se) encLigarScrub(se);
    clearTimeout(timerEnc); if (kit.encPreparando) timerEnc = setTimeout(async () => { if (vivo) try { set(await api(B)); } catch {} }, 3000); // prévias ainda sendo feitas
  };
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
      ${f?.caminho && f.existe ? `<div class="row" style="gap:8px;align-items:center"><button class="ghost" data-inst title="Abre o arquivo no visualizador de fontes do Windows; lá, clique em Instalar">${rot("baixo", "Instalar no Windows")}</button><span class="mute" style="font-size:11.5px">para usar a fonte no Premiere, After e outros programas</span></div>` : ""}
      <div class="row" style="justify-content:space-between;gap:8px">${f ? `<button class="ghost" data-rm>Tirar do kit</button>` : "<span></span>"}<span class="row" style="gap:8px"><button class="ghost" data-x>Cancelar</button><button class="primary" data-ok>Salvar</button></span></div></div>`;
    document.body.appendChild(md);
    md.onclick = async (e) => {
      if (e.target === md || e.target.closest("[data-x]")) return md.remove();
      try {
        if (e.target.closest("[data-arq]")) { const p = (await marcaEscolher("fonte", "Escolher o arquivo da fonte"))[0]; if (p) { caminho = p; md.querySelector("[data-arqn]").textContent = p; const fam = md.querySelector("[data-k=familia]"); if (!fam.value.trim()) fam.value = p.replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, ""); } return; }
        if (e.target.closest("[data-rm]")) { set(await api(`${B}/fontes/${f.id}`, { method: "DELETE" })); return md.remove(); }
        if (e.target.closest("[data-inst]")) { await api(`${B}/fontes/${f.id}/instalar`, { method: "POST" }); return toast("Abrindo a fonte no Windows: clique em Instalar na janela que abriu"); }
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
    menuEm(btn, menuIcones([["abrir", "Mostrar no Explorador"], ["ren", "Renomear"], ...((i.imagem && i.url) || i.previa ? [kit.capa === i.id ? ["semcapa", "Deixar de ser a capa"] : ["capa", "Usar como capa"]] : []), ...mv.map((k) => ["mv:" + k, "Mover para " + MARCA_SECOES[k][0]]), ...(i.existe ? [] : [["vinc", "Vincular ao arquivo novo…"]]), ["rm", i.copia ? "Tirar do kit (apaga a cópia guardada)" : "Tirar do kit (o arquivo continua no PC)"]], { abrir: "pasta" }), async (k) => {
      try {
        if (k === "abrir") await api(B + "/abrir", { method: "POST", body: { item: i.id } });
        else if (k === "ren") marcaPedir("Renomear", [{ k: "nome", rot: "Nome", valor: i.nome }], "", async (v) => set(await api(`${B}/itens/${i.id}`, { method: "PATCH", body: { nome: v.nome } })));
        else if (k === "capa" || k === "semcapa") { set(await api(`${B}/itens/${i.id}`, { method: "PATCH", body: { capa: k === "capa" } })); toast(k === "capa" ? "Capa da marca trocada" : "Capa volta a ser o primeiro logo"); }
        else if (k.startsWith("mv:")) { set(await api(`${B}/itens/${i.id}`, { method: "PATCH", body: { secao: k.slice(3) } })); }
        else if (k === "vinc") { const p = (await marcaEscolher("qualquer", "Onde está o arquivo agora?"))[0]; if (p) set(await api(`${B}/itens/${i.id}/vincular`, { method: "POST", body: { para: p } })); }
        else if (k === "rm") { if (await confirmar(`Tirar "${i.nome}" do kit?` + (i.copia ? " A cópia guardada no EditClau será apagada." : " O arquivo continua no computador."))) set(await api(`${B}/itens/${i.id}`, { method: "DELETE" })); }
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
      if (t.closest("[data-addenc]")) { const lista = await marcaEscolher("video", "Escolher os encerramentos de " + kit.nome); if (!lista.length) return; const norm = (p) => String(p || "").replace(/\//g, "\\").toLowerCase(), antes = new Set(kit.encerramentos.flatMap((g) => g.versoes.map((v) => norm(v.caminho)))), gruposAntes = new Set(kit.encerramentos.map((g) => g.id));
          for (const c of lista) await api("/api/encerramentos/avulso", { method: "POST", body: { caminho: c, empresa: kit.nome } }); set(await api(B));
          // aviso do que aconteceu com cada vídeo (04/12/2026): mesmo nome com outro formato entra como versão de um cartão que já existe
          const msgs = [], piscar = new Set(), nomeArq = (c) => String(c).split(/[\\/]/).pop();
          for (const c of lista) {
            const g = kit.encerramentos.find((x) => x.versoes.some((v) => norm(v.caminho) === norm(c))), v = g && g.versoes.find((y) => norm(y.caminho) === norm(c));
            if (!g) msgs.push(`"${nomeArq(c)}" não pôde ser lido como vídeo`);
            else { piscar.add(g.id); msgs.push(antes.has(norm(c)) ? `"${nomeArq(c)}" já estava no kit (cartão "${g.titulo}")` : gruposAntes.has(g.id) ? `"${nomeArq(c)}" entrou como versão ${v.formato} do cartão "${g.titulo}"` : `"${nomeArq(c)}" entrou como cartão novo`); }
          }
          toast(msgs.length > 3 ? `${lista.length} vídeos: ${msgs.slice(0, 2).join(" · ")} e mais ${msgs.length - 2}` : msgs.join(" · ")); clearTimeout(toast._t); toast._t = setTimeout(() => $("#toast").classList.remove("on"), 7000); // aviso longo: fica mais tempo
          const cards = [...piscar].map((id) => app.querySelector(`[data-sec="enc"] [data-eg="${CSS.escape(id)}"]`)).filter(Boolean);
          if (cards[0]) cards[0].scrollIntoView({ block: "center", behavior: "smooth" }); cards.forEach((el) => { el.classList.add("mk-enc-novo"); setTimeout(() => el.classList.remove("mk-enc-novo"), 2600); });
          return; }
      if (t.closest("[data-ren]")) return marcaPedir("Renomear a marca", [{ k: "nome", rot: "Nome", valor: kit.nome }], "Os encerramentos desta marca acompanham o novo nome.", async (v) => set(await api(B, { method: "PATCH", body: { nome: v.nome } })));
      if (t.closest("[data-del]")) { if (await confirmar(`Excluir a marca "${kit.nome}"? Só o kit some: os arquivos originais e os encerramentos continuam no computador (cópias guardadas de arquivos arrastados são apagadas).`)) { await api(B, { method: "DELETE" }); toast("Marca excluída"); location.hash = "#/banco/marcas"; } return; }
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
