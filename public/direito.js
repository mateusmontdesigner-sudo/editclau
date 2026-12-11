// EditClau - Criado por Mateus Silva, 2026
// Botão direito (10/12/2026): menus no estilo do EditClau. Cada item aciona o botão que a tela já tem, para não haver dois
// caminhos para a mesma ação. Nos campos de texto o menu é o da janela própria (recortar, colar, corretor); no navegador,
// o dele continua. Telas com menu próprio (timeline, editor, Board de Nós) chamam preventDefault antes e ficam como estão.
(() => {
  const clicar = (raiz, sel) => { const b = raiz.querySelector(sel); return b && !b.disabled ? () => b.click() : null; };
  const abrir = (x, y, itens, manterFoco) => {
    const l = itens.filter((i) => i && i[1]);
    if (!l.length) return;
    const ancora = { getBoundingClientRect: () => ({ left: x, right: x, top: y - 6, bottom: y - 6 }) };
    const m = menuEm(ancora, l.map(([t], i) => [String(i), t, ""]), (v) => l[+v][1](), undefined, (el) => {
      el.classList.add("cl-direito");
      if (manterFoco) el.addEventListener("mousedown", (e) => e.preventDefault()); // o campo não perde o cursor
    });
    const esc_ = (e) => { if (e.key === "Escape") { e.stopPropagation(); m.remove(); } if (!m.isConnected || e.key === "Escape") window.removeEventListener("keydown", esc_, true); };
    window.addEventListener("keydown", esc_, true);
  };

  // cartão de projeto: o mesmo menu do botão de três pontos, aberto onde está o mouse
  const cartao = (card, x, y) => {
    const mais = card.querySelector('[data-a="mais"], [data-dmais]'); if (!mais) return false;
    mais.click();
    const m = document.querySelector(".cl-menu"); if (!m) return true;
    m.style.left = Math.max(8, Math.min(x, innerWidth - m.offsetWidth - 8)) + "px";
    m.style.top = Math.max(8, Math.min(y, innerHeight - m.offsetHeight - 8)) + "px";
    return true;
  };

  const telas = [
    [".arow", (r) => [
      ["Ouvir / pausar", clicar(r, '[data-act="play"]')],
      [r.querySelector(".a-fav.on") ? "Tirar dos favoritos" : "Favoritar", clicar(r, '[data-act="fav"]')],
      ["Pôr numa playlist…", clicar(r, '[data-act="pl"]')],
      ["Copiar caminho", clicar(r, '[data-act="copy"]')],
      ["Mostrar na pasta", clicar(r, '[data-act="folder"]')],
      ["Inserir no Premiere", clicar(r, '[data-act="premiere"]')],
    ]],
    [".ma-card", (c) => [
      ["Ver maior", () => c.querySelector("figcaption span").click()],
      [c.querySelector(".ma-fav.on") ? "Tirar dos favoritos" : "Favoritar", clicar(c, "[data-fav]")],
      ["Copiar caminho", () => copyText(c.dataset.f, "Caminho copiado")],
      ["Mostrar na pasta", clicar(c, "[data-mostrar]")],
    ]],
    ["#notes .note", (n) => [
      ["Ir para o frame", clicar(n, ".t [data-go]")],
      ["Editar o texto", clicar(n, "[data-edit]")],
      ["Reabrir a nota", clicar(n, "[data-st]")],
      ["Duplicar na agulha", clicar(n, "[data-dup]")],
      ["Copiar o texto", () => copyText(n.querySelector(".txt").textContent, "Texto copiado")],
      ["Apagar a nota", clicar(n, "[data-del]")],
    ]],
    ["#viewport", () => [
      ["Escrever nota neste frame", document.querySelector("#ntext") ? () => document.querySelector("#ntext").focus() : null],
      ["Rabiscar neste frame", clicar(document, "#b-rabisco")],
      ["Copiar o tempo (timecode)", document.querySelector("#tc") ? () => copyText(document.querySelector("#tc").textContent, "Tempo copiado") : null],
    ]],
  ];

  document.addEventListener("contextmenu", (e) => {
    if (e.defaultPrevented || e.target.closest("input, textarea, [contenteditable=''], [contenteditable='true']")) return;
    if (String(getSelection()).trim() && window.editclauJanela) return; // texto selecionado: menu de copiar
    for (const [sel, itens] of telas) {
      const el = e.target.closest(sel); if (!el) continue;
      e.preventDefault(); abrir(e.clientX, e.clientY, itens(el)); return;
    }
    const card = e.target.closest(".card[data-id], .d-card[data-id]");
    if (card && cartao(card, e.clientX, e.clientY)) e.preventDefault();
  });

  window.editclauJanela?.aoMenuTexto?.((p) => {
    const ed = (cmd, v) => () => window.editclauJanela.editar(cmd, v);
    abrir(p.x, p.y, [
      ...p.sugestoes.map((s) => [s, ed("corrigir", s)]),
      p.errada && ["Adicionar “" + p.errada + "” ao dicionário", ed("aprender", p.errada)],
      p.editavel && p.pode.cortar && ["Recortar", ed("cut")],
      p.pode.copiar && ["Copiar", ed("copy")],
      p.editavel && p.pode.colar && ["Colar", ed("paste")],
      p.editavel && ["Selecionar tudo", ed("selectAll")],
    ], true);
  });
})();
