/* Atalhos de teclado da Revisão (14/12/2026): o mapa das teclas e a tela para trocá-las, como num programa de edição.
   A escolha é do perfil do editor (pessoal/atalhos-teclado.json).
   Tecla nova na Revisão entra em ACOES (e nos CONJUNTOS), nunca fixa no código; dica de botão usa Teclas.dica(). */
(() => {
  const GRUPOS = { tocar: ["Tocar e andar", "#378add"], notas: ["Notas", "#ef9f27"], trecho: ["Trecho", "#1d9e75"], tela: ["Tela", "#7f77dd"], linha: ["Linha do tempo", "#e0693d"], faixa: ["Faixa selecionada", "#d4537e"] };
  const ACOES = [ // [id, nome, grupo, ícone]
    ["play", "Tocar e pausar", "tocar", "play"],
    ["rev", "Tocar de trás para frente", "tocar", "tocarTras"],
    ["stop", "Parar", "tocar", "pause"],
    ["fwd", "Tocar e acelerar", "tocar", "acelerar"],
    ["l1", "1 quadro para trás", "tocar", "fprev"],
    ["r1", "1 quadro para frente", "tocar", "fnext"],
    ["l2", "Salto para trás", "tocar", "saltoTras"],
    ["r2", "Salto para frente", "tocar", "saltoFrente"],
    ["ini", "Ir ao início", "tocar", "aoInicio"],
    ["fim", "Ir ao fim", "tocar", "aoFim"],
    ["nova", "Nova nota", "notas", "nota"],
    ["marcar", "Marcar a nota", "notas", "marcar"],
    ["rab", "Rabiscar", "notas", "rabisco"],
    ["ant", "Marcador anterior", "notas", "esq"],
    ["prox", "Próximo marcador", "notas", "dir"],
    ["apagar", "Apagar a nota selecionada", "notas", "lixo"],
    ["undo", "Desfazer", "notas", "desfazer"],
    ["redo", "Refazer", "notas", "refazer"],
    ["ent", "Marcar entrada", "trecho", "colchIni"],
    ["sai", "Marcar saída", "trecho", "colchFim"],
    ["full", "Tela cheia", "tela", "tela"],
    ["chat", "Abrir o chat do Claude", "tela", "claude"],
    ["atalhos", "Abrir os atalhos de teclado", "tela", "teclado"],
    ["foco", "Modo foco", "tela", "foco"],
    ["faixas", "Abrir as faixas", "tela", "faixas"],
    ["guias", "Guias na prévia (redes e composição)", "tela", "grade"],
    // linha do tempo e faixas (15/12/2026): clicar no nome ou num bloco de uma faixa a seleciona; as ações "da faixa" valem para ela
    ["tlcaber", "Ver a timeline toda", "linha", "ajustar"],
    ["tlmais", "Aproximar a timeline", "linha", "zoommais"],
    ["tlmenos", "Afastar a timeline", "linha", "zoommenos"],
    ["altmais", "Faixas mais altas", "linha", "cima"],
    ["altmenos", "Faixas mais baixas", "linha", "baixo"],
    ["fxtodos", "Mostrar todas as camadas", "linha", "olho"],
    ["fxant", "Faixa de cima", "faixa", "cima"],
    ["fxprox", "Faixa de baixo", "faixa", "baixo"],
    ["fxolho", "Esconder ou mostrar a faixa (olho)", "faixa", "olhooff"],
    ["fxisolar", "Só esta faixa à vista (esconde as outras)", "faixa", "foco"],
    ["fxmudo", "Mudo da faixa", "faixa", "som"],
    ["fxsolo", "Solo da faixa", "faixa", "audio"],
  ];
  // combinação = "C" (Ctrl) e "S" (Shift), barra, e a tecla: "CS|Z", "|Espaço"
  const COMUM = { play: "|Espaço", l1: "|←", r1: "|→", l2: "S|←", r2: "S|→", ini: "|Home", fim: "|End", marcar: "C|Enter", rab: "|D", guias: "|G", chat: "|C", atalhos: "|A", undo: "C|Z", apagar: "|Del", ent: "|I", sai: "|O", tlcaber: "|Z", tlmais: "|=", tlmenos: "|-", fxolho: "|V", fxant: "|↑", fxprox: "|↓", fxsolo: "S|S", fxtodos: "S|V" };
  const CONJUNTOS = {
    editclau: { nome: "EditClau", mapa: { ...COMUM, nova: "|N", redo: "C|Y", full: "|F", foco: "|H", fxmudo: "|M" } },
    premiere: { nome: "Estilo Premiere", mapa: { ...COMUM, rev: "|J", stop: "|K", fwd: "|L", nova: "|M", ant: "CS|M", prox: "S|M", redo: "CS|Z", full: "C|'", foco: "|'", fxmudo: "C|M" } },
  };
  const LINHAS = [["Esc", "'", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "⌫:1.6"], ["Tab:1.5", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "Home:1.4"],
    ["Caps:1.7", "A", "S", "D", "F", "G", "H", "J", "K", "L", "Enter:2"], ["Shift:2.2", "Z", "X", "C", "V", "B", "N", "M", ",", ".", "End:1.4"], ["Ctrl:1.5", "Alt:1.2", "Espaço:6", "←", "↑", "↓", "→"]];
  const RESERVADAS = { "|Esc": "fecha janelas", "|Tab": "anda entre os botões", "|Enter": "aciona o botão em foco", "|F5": "recarrega a tela", "|F11": "é do navegador", "|F12": "é do navegador",
    "C|W": "fecha a janela", "C|T": "é do navegador", "C|N": "é do navegador", "C|R": "recarrega a tela", "C|C": "copia", "C|V": "cola", "C|X": "recorta", "C|S": "salva", "C|B": "recolhe a barra lateral", "C|=": "é o zoom da tela", "C|-": "é o zoom da tela" };
  const CODIGOS = { Space: "Espaço", " ": "Espaço", ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Home: "Home", End: "End", Enter: "Enter", NumpadEnter: "Enter", Escape: "Esc", Backspace: "⌫", Tab: "Tab", Delete: "Del", Insert: "Ins", PageUp: "PgUp", PageDown: "PgDn", Backquote: "'", Comma: ",", Period: ".", Minus: "-", Equal: "=" };

  let conjunto = "editclau", mapa = { ...CONJUNTOS.editclau.mapa };
  const ouvintes = new Set();
  const avisar = () => ouvintes.forEach((f) => { try { f(); } catch {} });

  const tecla = (e) => {
    const c = CODIGOS[e.code] || CODIGOS[e.key];
    if (c) return c;
    const d = /^(?:Digit|Numpad)(\d)$/.exec(e.code || "");
    if (d) return d[1];
    if (/^F\d{1,2}$/.test(e.key)) return e.key;
    return e.key?.length === 1 ? e.key.toUpperCase() : "";
  };
  const combo = (e) => { const k = tecla(e); return !k || e.altKey ? "" : (e.ctrlKey || e.metaKey ? "C" : "") + (e.shiftKey ? "S" : "") + "|" + k; };
  const dono = (c) => Object.keys(mapa).find((id) => mapa[id] === c);
  const acao = (e) => {
    const c = combo(e);
    if (!c) return "";
    return dono(c) || (c === "CS|Z" || c === "C|Y" ? "redo" : c === "|⌫" && mapa.apagar === "|Del" ? "apagar" : ""); // Backspace também apaga, se livre // os dois jeitos usuais de refazer, se livres
  };
  const nomeCombo = (c) => { if (!c) return ""; const i = c.indexOf("|"), m = c.slice(0, i); return (m.includes("C") ? "Ctrl + " : "") + (m.includes("S") ? "Shift + " : "") + c.slice(i + 1); };
  const nome = (id) => nomeCombo(mapa[id]);
  const dica = (id, texto) => (nome(id) ? `${texto} (${nome(id)})` : texto);
  const salto = () => (conjunto === "premiere" ? { quadros: 5, texto: "5 quadros" } : { quadros: 0, texto: "1 s" }); // 0 = 1 segundo (o fps do vídeo)
  const alterado = () => ACOES.some(([id]) => (mapa[id] || "") !== (CONJUNTOS[conjunto].mapa[id] || ""));

  function aplicar(d) {
    conjunto = CONJUNTOS[d?.conjunto] ? d.conjunto : "editclau";
    const base = CONJUNTOS[conjunto].mapa;
    mapa = {};
    for (const [id] of ACOES) if (typeof d?.mapa?.[id] === "string") { if (d.mapa[id]) mapa[id] = d.mapa[id]; }
    // ação criada depois de o editor guardar o mapa dele: entra com a tecla do conjunto, se estiver livre
    for (const [id] of ACOES) if (typeof d?.mapa?.[id] !== "string" && base[id] && !dono(base[id])) mapa[id] = base[id];
    avisar();
  }
  const carregar = () => fetch("/api/atalhos-teclado").then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) aplicar(j.atalhos); }).catch(() => {});
  async function salvar() {
    const padrao = conjunto === "editclau" && !alterado();
    const corpo = padrao ? { padrao: true } : { conjunto, mapa: Object.fromEntries(ACOES.map(([id]) => [id, mapa[id] || ""])) };
    avisar();
    try { const r = await fetch("/api/atalhos-teclado", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || r.statusText); }
    catch (e) { toast("Não consegui guardar os atalhos: " + e.message, 4000); }
  }

  // ---------------- a tela
  function abrir() {
    if (document.querySelector(".modal .tk")) return;
    let mod = "", grava = null, sel = "", pendente = null;
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<div class="in tk" role="dialog" aria-label="Atalhos de teclado">
      <div class="tk-topo"><h3>${ic("teclado")} Atalhos de teclado <small>Revisão</small></h3><span class="tk-conj" data-conj></span>
        <button type="button" class="ghost mini" data-restaurar title="Volta às teclas do conjunto escolhido">${ic("atualizar")} Restaurar</button>
        <button type="button" class="ghost mini ico" data-fechar title="Fechar (Esc)" aria-label="Fechar">${ic("fechar")}</button></div>
      <div class="tk-mods" data-mods></div>
      <div class="tk-kb" data-kb></div>
      <div class="tk-leg">${Object.values(GRUPOS).map(([t, c]) => `<span style="--c:${c}"><i></i>${t}</span>`).join("")}</div>
      <div class="tk-msg" data-msg aria-live="polite"></div>
      <div class="tk-acoes" data-acoes></div>
    </div>`;
    document.body.appendChild(m);
    const q = (s) => m.querySelector(s);
    const por = (id) => ACOES.find((a) => a[0] === id);
    const diz = (html) => { q("[data-msg]").innerHTML = html; };
    const ajuda = () => diz(`${ic("mao")} <span>Clique numa ação para trocar a tecla, ou numa tecla para ver o que ela faz.</span>`);
    const botao = (attr, texto) => `<button type="button" class="ghost mini" ${attr}>${texto}</button>`;
    function pintar() {
      q("[data-conj]").innerHTML = Object.entries(CONJUNTOS).map(([k, c]) => `<button type="button" data-usar="${k}" class="${k === conjunto ? "on" : ""}" aria-pressed="${k === conjunto}">${c.nome}${k === conjunto && alterado() ? " *" : ""}</button>`).join("");
      q("[data-mods]").innerHTML = [["", "Tecla sozinha"], ["S", "Com Shift"], ["C", "Com Ctrl"], ["CS", "Ctrl + Shift"]].map(([k, t]) => `<button type="button" data-mod="${k}" class="${k === mod ? "on" : ""}">${t}</button>`).join("");
      q("[data-kb]").innerHTML = LINHAS.map((l) => `<div>${l.map((x) => {
        const [k, w] = x.split(":"), id = dono(mod + "|" + k), a = id && por(id), seg = (k === "Ctrl" && mod.includes("C")) || (k === "Shift" && mod.includes("S"));
        return `<button type="button" data-k="${esc(k)}" class="${a ? "usa" : ""} ${seg ? "seg" : ""} ${sel === k ? "sel" : ""}" style="flex-grow:${w || 1}${a ? ";--c:" + GRUPOS[a[2]][1] : ""}" title="${a ? esc(a[1]) : ""}"><span>${esc(k)}</span>${a ? ic(a[3]) : ""}</button>`;
      }).join("")}</div>`).join("");
      q("[data-acoes]").innerHTML = Object.entries(GRUPOS).map(([g, [t, c]]) => `<div style="--c:${c}"><h4>${t}</h4>${ACOES.filter((a) => a[2] === g).map(([id, n, , i]) =>
        `<button type="button" data-acao="${id}" class="${grava === id ? "on" : ""}">${ic(i)}<span>${n}${id === "l2" || id === "r2" ? ` <small>${salto().texto}</small>` : ""}</span><kbd class="${mapa[id] ? "" : "vazia"}">${grava === id ? "aperte…" : mapa[id] ? esc(nome(id)) : "sem tecla"}</kbd></button>`).join("")}</div>`).join("");
    }
    const parar = () => { grava = null; pendente = null; };
    function gravar(id, c) {
      const antes = dono(c);
      if (antes && antes !== id) delete mapa[antes];
      mapa[id] = c; parar(); [mod, sel] = [c.slice(0, c.indexOf("|")), c.slice(c.indexOf("|") + 1)];
      diz(`${ic("ok")} <span>“${por(id)[1]}” agora é <b>${esc(nomeCombo(c))}</b>${antes && antes !== id ? `. “${por(antes)[1]}” ficou sem tecla` : ""}.</span>`);
      pintar(); salvar();
    }
    function escolher(c) {
      const k = c.slice(c.indexOf("|") + 1), n = esc(nomeCombo(c)), atual = dono(c);
      mod = c.slice(0, c.indexOf("|")); sel = k;
      if (!grava) { diz(atual ? `${ic(por(atual)[3])} <span><b>${n}</b>: ${por(atual)[1]}</span>` : RESERVADAS[c] ? `${ic("trava")} <span><b>${n}</b> ${RESERVADAS[c]}.</span>` : `<span><b>${n}</b> está livre.</span>`); return pintar(); }
      if (RESERVADAS[c]) { diz(`${ic("trava")} <span><b>${n}</b> ${RESERVADAS[c]}; escolha outra.</span>${botao("data-cancelar", "Cancelar")}`); return pintar(); }
      if (grava === "marcar" && !mod.includes("C")) { diz(`${ic("aviso")} <span>“Marcar a nota” é usada enquanto você digita: precisa ter <b>Ctrl</b>.</span>${botao("data-cancelar", "Cancelar")}`); return pintar(); }
      if (atual && atual !== grava) { pendente = c; diz(`${ic("aviso")} <span><b>${n}</b> já é de “${por(atual)[1]}”.</span>${botao("data-trocar", "Trocar mesmo assim")}${botao("data-cancelar", "Cancelar")}`); return pintar(); }
      gravar(grava, c);
    }
    function usar(k) {
      conjunto = k; mapa = { ...CONJUNTOS[k].mapa }; parar(); sel = "";
      diz(`${ic("ok")} <span>Usando o conjunto <b>${CONJUNTOS[k].nome}</b>.</span>`); pintar(); salvar();
    }
    m.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) { if (e.target === m) fechar(); return; }
      if (b.dataset.fechar !== undefined) return fechar();
      if (b.dataset.mod !== undefined) { mod = b.dataset.mod; sel = ""; return pintar(); }
      if (b.dataset.k !== undefined) {
        const k = b.dataset.k;
        if (k === "Ctrl") { mod = mod.includes("C") ? mod.replace("C", "") : "C" + mod; return pintar(); }
        if (k === "Shift") { mod = mod.includes("S") ? mod.replace("S", "") : mod + "S"; return pintar(); }
        if (k === "Alt" || k === "Caps") return;
        return escolher(mod + "|" + k);
      }
      if (b.dataset.acao) {
        const id = b.dataset.acao;
        if (grava === id) { parar(); ajuda(); return pintar(); }
        grava = id; pendente = null;
        if (mapa[id]) [mod, sel] = [mapa[id].slice(0, mapa[id].indexOf("|")), mapa[id].slice(mapa[id].indexOf("|") + 1)];
        diz(`${ic("teclado")} <span>Aperte a tecla nova para “${por(id)[1]}” (no seu teclado ou no desenho).</span>${mapa[id] ? botao("data-tirar", "Deixar sem tecla") : ""}${botao("data-cancelar", "Cancelar")}`);
        return pintar();
      }
      if (b.dataset.trocar !== undefined) return gravar(grava, pendente);
      if (b.dataset.cancelar !== undefined) { parar(); ajuda(); return pintar(); }
      if (b.dataset.tirar !== undefined) { const id = grava; delete mapa[id]; parar(); diz(`${ic("ok")} <span>“${por(id)[1]}” ficou sem tecla.</span>`); pintar(); return salvar(); }
      if (b.dataset.usar) {
        const k = b.dataset.usar;
        if (k === conjunto) return;
        if (alterado()) { diz(`${ic("aviso")} <span>Isso apaga as teclas que você trocou.</span>${botao(`data-confirmar="${k}"`, "Usar " + CONJUNTOS[k].nome)}${botao("data-cancelar", "Cancelar")}`); return; }
        return usar(k);
      }
      if (b.dataset.confirmar) return usar(b.dataset.confirmar);
      if (b.dataset.restaurar !== undefined) return usar(conjunto);
    });
    // fase de captura na janela: com a tela aberta, nenhum atalho da Revisão dispara por trás
    const teclas = (e) => {
      if (!m.isConnected) return fechar();
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); if (grava) { parar(); ajuda(); return pintar(); } return fechar(); }
      if (e.key === "Tab" && !grava) return; // Tab, Enter e Espaço continuam andando e acionando os botões
      if ((e.key === "Enter" || e.key === " ") && !grava && e.target.closest?.("button")) return;
      const c = combo(e);
      if (!c) return;
      e.preventDefault();
      escolher(c);
    };
    const fechar = () => { window.removeEventListener("keydown", teclas, true); window.removeEventListener("hashchange", fechar); m.remove(); };
    window.addEventListener("keydown", teclas, true);
    window.addEventListener("hashchange", fechar);
    pintar(); ajuda();
    q("[data-fechar]").focus();
  }

  // ---------------- menu que abre onde o mouse está (botão direito); devolve a função que o fecha
  let fecharAtual = null;
  function flutuar(x, y, el) {
    fecharAtual?.();
    (document.fullscreenElement || document.body).appendChild(el);
    el.style.left = Math.max(8, Math.min(x, innerWidth - el.offsetWidth - 8)) + "px";
    el.style.top = Math.max(8, Math.min(y, innerHeight - el.offsetHeight - 8)) + "px";
    el.addEventListener("pointerdown", (e) => e.stopPropagation());
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    // clique fora só fecha; em cima do vídeo ele não vira um comentário novo
    const fora = (e) => { if (el.contains(e.target)) return; if (e.button === 0 && e.target.closest?.("#viewport") && !e.target.closest(".pt-caixa")) { e.preventDefault(); e.stopPropagation(); } fechar(); };
    const teclar = (e) => { if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return; if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); } fechar(); };
    const fechar = () => {
      window.removeEventListener("pointerdown", fora, true); window.removeEventListener("keydown", teclar, true);
      window.removeEventListener("resize", fechar); window.removeEventListener("hashchange", fechar);
      el.remove(); if (fecharAtual === fechar) fecharAtual = null;
    };
    window.addEventListener("pointerdown", fora, true); window.addEventListener("keydown", teclar, true);
    window.addEventListener("resize", fechar); window.addEventListener("hashchange", fechar);
    return (fecharAtual = fechar);
  }
  const info = (id) => { const a = ACOES.find((x) => x[0] === id); return a && { nome: a[1], icone: a[3], cor: GRUPOS[a[2]][1] }; };

  // ---------------- dica discreta do app inteiro (20/12/2026): aparece depois de 1 s com o mouse parado (era 2 s até 21/12/2026) e troca a do navegador.
  // Mostra o texto do title e, em destaque, a tecla (data-tecla="id id" ou a que estiver entre parênteses no texto)
  const PARADO = 1000;
  let balao = null, alvo = null, espera = 0;
  const contando = new WeakSet(); // elementos que já ouvem o mouse parado (ouvinte somado, nunca no lugar do onpointermove da tela)
  const separar = (el, texto) => {
    const todas = new Set(ACOES.map(([id]) => nome(id)).filter(Boolean)), fixas = (el.dataset.tecla || "").split(" ").map(nome).filter(Boolean), teclas = [...fixas];
    const resto = texto.replace(/ ?\((?:tecla )?([^()]+)\)/g, (tudo, c) => { if (!todas.has(c)) return tudo; if (!fixas.length) teclas.push(c); return ""; });
    return [resto, teclas];
  };
  // title="" (e não sem title) para o navegador não mostrar a dica dele nem a de quem está em volta
  const calar = () => { if (alvo?.title) { alvo.dataset.dica = alvo.title; alvo.title = ""; } };
  const parar = () => { clearTimeout(espera); balao?.remove(); balao = null; };
  const sumir = () => {
    parar();
    if (alvo?.dataset.dica) { if (!alvo.title) alvo.title = alvo.dataset.dica; delete alvo.dataset.dica; }
    alvo = null;
  };
  function mostrar() {
    if (!alvo?.isConnected) return sumir();
    calar();
    const [texto, teclas] = separar(alvo, alvo.dataset.dica || "");
    balao = document.createElement("div"); balao.className = "dica-t"; balao.setAttribute("role", "tooltip");
    balao.innerHTML = `<span>${esc(texto)}</span>${teclas.map((t) => `<kbd>${esc(t)}</kbd>`).join("")}`;
    (document.fullscreenElement || document.body).appendChild(balao);
    const r = alvo.getBoundingClientRect(), w = balao.offsetWidth, h = balao.offsetHeight;
    balao.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8)) + "px";
    balao.style.top = Math.max(8, r.top - h - 6 >= 8 ? r.top - h - 6 : Math.min(r.bottom + 6, innerHeight - h - 8)) + "px";
  }
  const contar = () => { clearTimeout(espera); espera = setTimeout(mostrar, PARADO); };
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const el = e.target.closest?.("[title], [data-dica]");
    if (el && el === alvo) return calar();
    sumir();
    if (!el || !el.title) return;
    alvo = el; calar(); contar();
    // só conta com o mouse parado. addEventListener, não onpointermove: trocar o onpointermove apagava o arrastar de quem
    // tem title (a linha do tempo da avaliação parou de deslizar, 23/12/2026)
    if (!contando.has(el)) { contando.add(el); el.addEventListener("pointermove", () => { if (alvo === el && !balao) contar(); }); }
  });
  document.addEventListener("pointerout", (e) => { if (alvo && !alvo.contains(e.relatedTarget)) sumir(); });
  document.addEventListener("pointerdown", parar, true); // clicou: some, e não volta enquanto o mouse não sair
  for (const ev of ["keydown", "wheel"]) window.addEventListener(ev, parar, { capture: true, passive: true });
  window.addEventListener("hashchange", sumir);

  window.Teclas = { flutuar, info, acao, combo, nome, dica, salto, abrir, carregar, aoMudar: (f) => { ouvintes.add(f); return () => ouvintes.delete(f); } };
  carregar();
})();
