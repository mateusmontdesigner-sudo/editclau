// EditClau no Premiere · filtros (1.7.0, 10/12/2026): como no EditClau, abas para o tipo e um botão que abre a árvore de
// pastas com a contagem de cada uma, no lugar das listas do sistema (que saíam do painel).
(function () {
  const IC_PASTA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  const IC_SETA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  function ecFiltro(host, op) {
    const F = { tipo: "", pasta: "" };
    const abas = el("div", "fabas"), botao = el("button", "fpasta"), arvore = el("div", "farvore"), nome = el("b"), abertos = new Set();
    let grupos = [], total = 0, tudo = "Todas as pastas", primeira = true;
    botao.type = "button"; botao.hidden = true; arvore.hidden = true;
    botao.innerHTML = IC_PASTA; botao.appendChild(nome); const s = el("span", "fseta"); s.innerHTML = IC_SETA; botao.appendChild(s);
    const linha = el("div", "flinha"); linha.appendChild(abas); linha.appendChild(botao); host.appendChild(linha); host.appendChild(arvore);

    const abrir = (sim) => { arvore.hidden = !sim; botao.classList.toggle("on", sim); if (sim) desenharArvore(); };
    function escolher(campo, v) { F[campo] = v; marcar(); abrir(false); op.onchange(); }
    (op.tipos || []).forEach(([v, rotulo]) => { const b = el("button", "", rotulo); b.type = "button"; b.dataset.v = v; b.onclick = () => escolher("tipo", v); abas.appendChild(b); });

    function achar(lista, v) { for (const n of lista) { if (n.v === v) return n; const f = achar(n.filhos || [], v); if (f) return f; } return null; }
    const no = (v) => { for (const g of grupos) { const n = achar(g.nos, v); if (n) return n; } return null; };
    function marcar() {
      [...abas.children].forEach((b) => b.classList.toggle("on", b.dataset.v === F.tipo));
      const n = F.pasta ? no(F.pasta) : null;
      nome.textContent = n ? n.nome : tudo; botao.title = n ? n.caminho || n.nome : tudo; botao.classList.toggle("usado", !!n);
    }
    function item(n, nivel) {
      const li = el("div", "fno" + (F.pasta === n.v ? " on" : "")); li.style.paddingLeft = 4 + nivel * 13 + "px";
      const temFilhos = n.filhos && n.filhos.length, seta = el(temFilhos ? "button" : "i", "fseta" + (abertos.has(n.v) ? " aberta" : ""));
      if (temFilhos) { seta.type = "button"; seta.innerHTML = IC_SETA; seta.onclick = (e) => { e.stopPropagation(); abertos.has(n.v) ? abertos.delete(n.v) : abertos.add(n.v); desenharArvore(); }; }
      const b = el("button", "fnome", n.nome); b.type = "button"; b.title = n.caminho || n.nome; b.onclick = () => escolher("pasta", n.v);
      li.appendChild(seta); li.appendChild(b); li.appendChild(el("span", "fn", n.n == null ? "" : n.n)); arvore.appendChild(li);
      if (temFilhos && abertos.has(n.v)) n.filhos.forEach((f) => item(f, nivel + 1));
    }
    function desenharArvore() {
      const rolagem = arvore.scrollTop; arvore.innerHTML = "";
      item({ v: "", nome: tudo, n: total }, 0);
      grupos.forEach((g) => { if (g.titulo) arvore.appendChild(el("div", "fgrupo", g.titulo)); g.nos.forEach((n) => item(n, 0)); });
      arvore.scrollTop = rolagem;
    }
    botao.onclick = () => abrir(arvore.hidden);
    document.addEventListener("mousedown", (e) => { if (!arvore.hidden && !host.contains(e.target)) abrir(false); });
    window.addEventListener("keydown", (e) => { if (e.key === "Escape") abrir(false); });

    // grupos: [{ titulo, nos: [{ v, nome, caminho, n, filhos }] }]
    F.arvore = function (novos, quantos, rotuloTudo) {
      grupos = novos; total = quantos; if (rotuloTudo) tudo = rotuloTudo;
      if (primeira && grupos.some((g) => g.nos.length)) { // a pasta de cima já vem aberta (e as que só têm uma dentro)
        primeira = false;
        grupos.forEach((g) => g.nos.forEach((n) => { let x = n; while (x && x.filhos && x.filhos.length) { abertos.add(x.v); x = x.filhos.length === 1 ? x.filhos[0] : null; } }));
      }
      if (F.pasta && !no(F.pasta)) F.pasta = "";
      botao.hidden = false; marcar(); if (!arvore.hidden) desenharArvore();
    };
    marcar();
    return F;
  }

  // caminhos (["A", "B"], um por arquivo) viram a árvore, contando os arquivos de cada pasta e das de dentro
  ecFiltro.pastas = function (caminhos) {
    const raiz = [], mapa = new Map();
    for (const partes of caminhos) {
      let nivel = raiz, chave = "";
      for (const parte of partes) {
        chave = chave ? chave + " › " + parte : parte;
        let n = mapa.get(chave);
        if (!n) { n = { v: "p:" + chave, nome: parte, caminho: chave, n: 0, filhos: [] }; mapa.set(chave, n); nivel.push(n); }
        n.n++; nivel = n.filhos;
      }
    }
    const ordenar = (l) => { l.sort((a, b) => a.nome.localeCompare(b.nome, "pt", { numeric: true })); l.forEach((n) => ordenar(n.filhos)); return l; };
    return ordenar(raiz);
  };
  window.ecFiltro = ecFiltro;
})();
