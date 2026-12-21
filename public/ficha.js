// Ficha com prévia fixa (19/12/2026, opção A do editor): à esquerda o que se olha, à direita o texto em abas e tópicos.
// Peça usada pelas fichas do Banco visual (Vídeo, Motion) e pelos estilos salvos (Design, Desenho). Estilos: app.css (.fx).
(function () {
  let ultimaAba = "";
  const maiuscula = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");
  const plano = (s) => String(s).replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*`#|]/g, "").replace(/^\s*(-|\d+\.)\s+/gm, "").replace(/\s+/g, " ").trim().slice(0, 120);

  function bloco(cru) {
    let s = cru.replace(/^[-*]\s+/, ""), titulo = "", m = s.match(/^\*\*([^*]+?)\*\*\s*/);
    if (m && m[1].length <= 80) titulo = m[1];
    else if ((m = s.match(/^([^:\n`*([]{2,40}?):(?=\s)\s*/))) titulo = m[1];
    else m = null;
    if (m) s = s.slice(m[0].length);
    titulo = titulo.replace(/[\s:;,.]+$/, "");
    if (!titulo) return { titulo: "", corpo: s };
    return { titulo, corpo: maiuscula(s.replace(/^[,;.:]\s*/, "")) };
  }

  // separa o texto .md de uma ficha em tópicos (por subtítulo; sem subtítulo, por item de lista e parágrafo)
  window.fichaTopicos = function (texto) {
    const linhas = String(texto || "").replace(/\r/g, "").split("\n");
    while (linhas.length && (!linhas[0].trim() || /^#{1,2}\s/.test(linhas[0]))) linhas.shift(); // o título já está na janela
    let ref = "";
    const i = linhas.findIndex((l) => /^\*\*Ref:?\*\*/.test(l));
    if (i >= 0) ref = linhas.splice(i, 1)[0];
    const porTitulo = linhas.some((l) => /^#{2,4}\s/.test(l));
    const blocos = [];
    let at = null, codigo = false;
    const fecha = () => { if (at && at.join("").trim()) blocos.push(at.join("\n").trim()); at = null; };
    for (const l of linhas) {
      if (/^```/.test(l)) codigo = !codigo;
      if (!codigo) {
        if (porTitulo) { if (/^#{2,4}\s/.test(l)) fecha(); }
        else if (!l.trim()) { if (at && !/^[-*]\s/.test(at[0])) fecha(); }
        else if (/^[-*]\s/.test(l) || (at && /^[-*]\s/.test(at[0]) && !/^\s/.test(l))) fecha();
      }
      (at = at || []).push(l);
    }
    fecha();
    return { ref, itens: blocos.map((b) => {
      if (!/^#{2,4}\s/.test(b)) return porTitulo ? { titulo: "", corpo: b } : bloco(b);
      const [h, ...resto] = b.split("\n");
      return { titulo: h.replace(/^#+\s+/, ""), corpo: resto.join("\n").trim() };
    }) };
  };

  window.fichaTopicosHtml = function (itens) {
    if (!itens.length) return `<p class="empty">Esta ficha não tem texto escrito</p>`;
    let aberto = false;
    return itens.map((t, k) => {
      if (!t.titulo || !t.corpo) return `<div class="fx-solto md" data-top="${k}">${md(t.titulo ? "**" + t.titulo + "**" : t.corpo)}</div>`;
      const abre = !aberto; aberto = true;
      return `<details class="fx-top" name="fx-top" data-top="${k}"${abre ? " open" : ""}><summary><i class="fx-seta">${ic("dir")}</i><b>${esc(t.titulo.replace(/`/g, ""))}</b><span>${esc(plano(t.corpo))}</span></summary><div class="md">${md(t.corpo)}</div></details>`;
    }).join("");
  };

  // cores (#hex): um toque copia
  window.fichaCores = (cores) => cores.length ? `<div class="fx-campo"><small>Cores · clique para copiar</small><div class="fx-cores">${cores.map((c) => `<button type="button" class="bt-p" data-cor="${esc(c)}" title="Copiar ${esc(c)}"><i style="background:${esc(c)}"></i>${esc(c)}</button>`).join("")}</div></div>` : "";

  // vistas: [{id, rotulo, html}] · abas: [{id, rotulo, html?, carregar?}] · pe: HTML dos botões · nav: {i, n, ir(passo)}
  window.fichaJanela = function ({ titulo, chips = "", aviso = "", vistas, abas, pe = "", nav }) {
    document.querySelectorAll(".modal.fx-modal").forEach((x) => x.fechar());
    const m = document.createElement("div"); m.className = "modal fx-modal";
    m.innerHTML = `<div class="in fx" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
      <div class="fx-palco"><div class="fx-vistas">${vistas.map((v) => `<div class="fx-vista" data-vista="${v.id}" hidden>${v.html}</div>`).join("")}</div>
        ${vistas.length > 1 ? `<span class="seg peq">${vistas.map((v) => `<button type="button" data-ver="${v.id}">${v.rotulo}</button>`).join("")}</span>` : ""}</div>
      <div class="fx-lado">
        <div class="fx-cab"><div class="bv-top">${chips}</div><div class="fx-nav">${nav ? `<button type="button" class="ghost bt-p ico" data-passo="-1" title="Ficha anterior (seta para a esquerda)">${ic("esq")}</button><span>${nav.i + 1} de ${nav.n}</span><button type="button" class="ghost bt-p ico" data-passo="1" title="Próxima ficha (seta para a direita)">${ic("dir")}</button>` : ""}<button type="button" class="ghost bt-p ico" data-x title="Fechar (Esc)">${ic("fechar")}</button></div></div>
        <h2>${esc(titulo)}</h2>${aviso}
        <div class="abas peq">${abas.map((a) => `<button type="button" data-aba="${a.id}">${a.rotulo}</button>`).join("")}</div>
        <div class="fx-corpo">${abas.map((a) => `<section data-secao="${a.id}" hidden>${a.html || `<p class="empty">Carregando…</p>`}</section>`).join("")}</div>
        ${pe ? `<div class="fx-pe">${pe}</div>` : ""}
      </div></div>`;
    const secao = (id) => m.querySelector(`[data-secao="${id}"]`);
    m.preencher = (id, html) => { const s = secao(id); if (s) s.innerHTML = html; };
    const verVista = (id) => {
      m.querySelectorAll("[data-vista]").forEach((v) => { v.hidden = v.dataset.vista !== id; v.querySelectorAll("video").forEach((x) => (v.hidden ? x.pause() : x.play().catch(() => {}))); });
      m.querySelectorAll("[data-ver]").forEach((b) => b.classList.toggle("on", b.dataset.ver === id));
    };
    m.abrirAba = (id) => {
      m.querySelectorAll("[data-aba]").forEach((b) => b.classList.toggle("on", b.dataset.aba === id));
      m.querySelectorAll("[data-secao]").forEach((s) => (s.hidden = s.dataset.secao !== id));
      m.querySelector(".fx-corpo").scrollTop = 0;
      const a = abas.find((x) => x.id === id);
      if (a?.carregar) { const f = a.carregar; a.carregar = null; f().then((h) => m.preencher(id, h)).catch(() => m.preencher(id, `<p class="empty">Não consegui abrir. Feche e abra a ficha de novo</p>`)); }
    };
    const fechar = () => { m.remove(); document.removeEventListener("keydown", tecla, true); };
    m.fechar = fechar;
    const passo = (p) => { if (nav) { fechar(); nav.ir(p); } };
    function tecla(e) {
      if (!m.isConnected) return fechar();
      if ([...document.querySelectorAll(".modal")].pop() !== m) return; // há outra janela por cima
      if (e.key === "Escape") { e.stopPropagation(); const menu = document.querySelector(".cl-menu"); return menu ? menu._fechar?.() : fechar(); }
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.target.closest?.("input,textarea,select,video,[contenteditable]")) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); passo(e.key === "ArrowLeft" ? -1 : 1); }
    }
    document.addEventListener("keydown", tecla, true);
    m.addEventListener("click", (e) => {
      const q = (s) => e.target.closest(s);
      if (e.target === m || q("[data-x]")) return fechar();
      if (q("[data-passo]")) return passo(+q("[data-passo]").dataset.passo);
      if (q("[data-ver]")) return verVista(q("[data-ver]").dataset.ver);
      if (q("[data-aba]")) { ultimaAba = q("[data-aba]").dataset.aba; return m.abrirAba(ultimaAba); }
      if (q("[data-cor]")) return copyText(q("[data-cor]").dataset.cor, "Cor copiada");
      if (q("[data-ir-topico]")) {
        m.abrirAba("como");
        const t = m.querySelector(`[data-top="${q("[data-ir-topico]").dataset.irTopico}"]`);
        if (t) { if (t.tagName === "DETAILS") t.open = true; t.scrollIntoView({ block: "nearest" }); }
      }
      if (q("[data-duo-sync]")) m.querySelectorAll("[data-vista]:not([hidden]) video").forEach((v) => { v.currentTime = 0; v.play().catch(() => {}); });
    });
    document.body.appendChild(m);
    if (vistas[0]) verVista(vistas[0].id);
    m.abrirAba(abas.some((a) => a.id === ultimaAba) ? ultimaAba : abas[0].id);
    return m;
  };
})();
