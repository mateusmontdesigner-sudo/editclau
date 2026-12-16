// EditClau - Criado por Mateus Silva, 2026
// Botão direito (10/12/2026): menus no estilo do EditClau. Cada item aciona o botão que a tela já tem, para não haver dois
// caminhos para a mesma ação. Nos campos de texto o menu é o da janela própria (recortar, colar, corretor); no navegador,
// o dele continua. Telas com menu próprio (timeline, editor, Board de Nós, vídeo da Revisão) ficam fora daqui: um menu por lugar.
(() => {
  const clicar = (raiz, sel) => { const b = raiz.querySelector(sel); return b && !b.disabled ? () => b.click() : null; };
  const abrir = (x, y, itens, manterFoco) => {
    const l = itens.filter((i) => i && i[1]);
    if (!l.length) return;
    const ancora = { getBoundingClientRect: () => ({ left: x, right: x, top: y - 6, bottom: y - 6 }) };
    const m = menuEm(ancora, l.map(([t, , ico], i) => [String(i), t, "", false, null, ico]), (v) => l[+v][1](), undefined, (el) => {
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
      ["Ouvir / pausar", clicar(r, '[data-act="play"]'), "play"],
      [r.querySelector(".a-fav.on") ? "Tirar dos favoritos" : "Favoritar", clicar(r, '[data-act="fav"]'), "estrela"],
      ["Pôr numa playlist…", clicar(r, '[data-act="pl"]'), "lista"],
      ["Copiar caminho", clicar(r, '[data-act="copy"]'), "copiar"],
      ["Mostrar na pasta", clicar(r, '[data-act="folder"]'), "pasta"],
      ["Inserir no Premiere", clicar(r, '[data-act="premiere"]'), "inserir"],
    ]],
    [".ma-card", (c) => [
      ["Ver maior", () => c.querySelector("figcaption span").click(), "olho"],
      [c.querySelector(".ma-fav.on") ? "Tirar dos favoritos" : "Favoritar", clicar(c, "[data-fav]"), "estrela"],
      ["Copiar caminho", () => copyText(c.dataset.f, "Caminho copiado"), "copiar"],
      ["Mostrar na pasta", clicar(c, "[data-mostrar]"), "pasta"],
    ]],
    ["#notes .note", (n) => [
      ["Ir para o frame", clicar(n, ".t [data-go]"), "marcar"],
      ["Editar o texto", clicar(n, "[data-edit]"), "editar"],
      ["Reabrir a nota", clicar(n, "[data-st]"), "reabrir"],
      ["Duplicar na agulha", clicar(n, "[data-dup]"), "copiar"],
      ["Copiar o texto", () => copyText(n.querySelector(".txt").textContent, "Texto copiado"), "copiar"],
      ["Apagar a nota", clicar(n, "[data-del]"), "lixo"],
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

  // Campos com frases prontas (16/12/2026): o menu é um só. Na janela própria o clique segue sem preventDefault, ela responde com
  // a palavra errada e as sugestões e a tela abre o menu dela com o corretor no topo. No navegador abre na hora, sem corretor.
  let pend = null;
  window.menuTextoCom = (ev, fn) => {
    if (pend) clearTimeout(pend.t);
    pend = null;
    if (!window.editclauJanela?.aoMenuTexto) { ev.preventDefault(); return fn(null); }
    pend = { fn, t: setTimeout(() => { pend = null; fn(null); }, 400) }; // janela sem responder: abre só as frases
  };
  // o bloco do corretor, para o topo do menu; null quando a palavra clicada está certa
  window.blocoCorretor = (p, fechar) => {
    if (!p?.errada) return null;
    const d = document.createElement("div"); d.className = "cx-corr";
    const el = (tag, cls, txt) => { const x = document.createElement(tag); if (cls) x.className = cls; if (txt) x.textContent = txt; return x; };
    const cab = el("div", "cx-corr-h"); cab.append(el("i"), el("span", "", p.errada)); d.append(cab);
    const botao = (ico, txt, cmd, v, cls) => {
      const b = el("button", cls); b.type = "button"; b.innerHTML = ic(ico); b.append(el("span", "", txt));
      b.onpointerdown = (e) => e.preventDefault(); // a palavra continua selecionada: é ela que a janela troca
      b.onclick = (e) => { e.stopPropagation(); fechar(); window.editclauJanela.editar(cmd, v); };
      d.append(b);
    };
    if (!p.sugestoes.length) d.append(el("div", "cx-corr-nada", "Sem sugestões"));
    p.sugestoes.forEach((s) => botao("ok", s, "corrigir", s, "cx-corr-s"));
    botao("novo", "Pôr no dicionário", "aprender", p.errada, "cx-corr-d");
    return d;
  };

  window.editclauJanela?.aoMenuTexto?.((p) => {
    if (pend) { const { fn, t } = pend; clearTimeout(t); pend = null; return fn(p); }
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
