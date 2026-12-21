// EditClau - Criado por Mateus Silva, 2026
// EditClau — Ajuda: tutoriais guiados por telas (Montagem, Revisão, Board de Nós).
// Cada tutorial é uma lista de passos; cada passo tem um desenho (SVG simples, ilustrativo: a interface pode mudar)
// e um texto. Passos "conceito" explicam a ideia (esquema); passos "prática" mostram a tela e o que clicar.
// Carregado antes do ajuda.js. Para acrescentar um tutorial: crie o objeto em TUTORIAIS (id, titulo, resumo, cor, passos).

// ---- mini-kit de desenho (tudo em cima das cores do tema: var(--...)) ---------------------------------------------
const TS = {
  box: (x, y, w, h, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r ?? 8}" style="fill:${o.f || "var(--panel2)"};stroke:${o.s || "var(--line-h)"};stroke-width:${o.sw ?? 1}"${o.dash ? ' stroke-dasharray="4 3"' : ""}/>`,
  t: (x, y, s, o = {}) => `<text x="${x}" y="${y}" text-anchor="${o.a || "start"}" style="fill:${o.c || "var(--ink)"};font-size:${o.z || 11}px;font-weight:${o.b ? 600 : 400}">${s}</text>`,
  btn: (x, y, w, s, pri) => TS.box(x, y, w, 24, { f: pri ? "var(--b2)" : "var(--panel3)", s: pri ? "var(--b2)" : "var(--line-h)", r: 12 }) + TS.t(x + w / 2, y + 16, s, { a: "middle", b: 1, c: pri ? "#fff" : "var(--ink)" }),
  chip: (x, y, w, s, on) => TS.box(x, y, w, 20, { f: on ? "var(--b2)" : "var(--panel3)", s: on ? "var(--b2)" : "var(--line-h)", r: 10 }) + TS.t(x + w / 2, y + 14, s, { a: "middle", c: on ? "#fff" : "var(--mute)", z: 10 }),
  hl: (x, y, w, h) => `<rect class="tt-hl" x="${x - 4}" y="${y - 4}" width="${w + 8}" height="${h + 8}" rx="11" fill="none"/>`, // anel pulsando: "clique aqui"
  line: (x1, y1, x2, y2, o = {}) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke:${o.c || "var(--tick2)"};stroke-width:${o.w || 1.5}"${o.dash ? ' stroke-dasharray="4 3"' : ""}/>`,
  seta: (x1, y1, x2, y2, o = {}) => {
    const a = Math.atan2(y2 - y1, x2 - x1), l = 7, p = (d) => `${x2 - l * Math.cos(a + d)},${y2 - l * Math.sin(a + d)}`;
    return TS.line(x1, y1, x2, y2, o) + `<polygon points="${x2},${y2} ${p(0.45)} ${p(-0.45)}" style="fill:${o.c || "var(--tick2)"}"/>`;
  },
  janela: (x, y, w, h, tit) => TS.box(x, y, w, h, { f: "var(--panel)", r: 10 }) + TS.box(x, y, w, 22, { f: "var(--panel3)", r: 10 }) + `<circle cx="${x + 12}" cy="${y + 11}" r="3" style="fill:var(--err)"/><circle cx="${x + 24}" cy="${y + 11}" r="3" style="fill:var(--warn)"/><circle cx="${x + 36}" cy="${y + 11}" r="3" style="fill:var(--ok)"/>` + (tit ? TS.t(x + w / 2, y + 15, tit, { a: "middle", c: "var(--mute)", z: 10 }) : ""),
  play: (cx, cy, r = 14) => `<circle cx="${cx}" cy="${cy}" r="${r}" style="fill:rgba(0,0,0,.45);stroke:var(--ink);stroke-width:1.2"/><polygon points="${cx - r / 3},${cy - r / 2.2} ${cx - r / 3},${cy + r / 2.2} ${cx + r / 2},${cy}" style="fill:var(--ink)"/>`,
  thumb: (x, y, w, h, n, o = {}) => TS.box(x, y, w, h, { f: `var(--panel3)`, s: o.on ? "var(--c1)" : "var(--line)", sw: o.on ? 2 : 1, r: 6 }) + `<rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${h - 24}" rx="4" style="fill:${["var(--b1)", "var(--c1)", "var(--t1)", "var(--roxo)", "var(--b2)", "var(--warn)"][n % 6]};opacity:.55"/>` + TS.t(x + w / 2, y + h - 7, o.nome || "", { a: "middle", z: 9, c: "var(--mute)" }) + (o.on ? `<circle cx="${x + w - 9}" cy="${y + 9}" r="7" style="fill:var(--ok)"/><path d="M${x + w - 12.5} ${y + 9} l2.5 2.5 l4.5 -5" style="stroke:#fff;stroke-width:1.6;fill:none"/>` : ""),
  svg: (inner) => `<svg viewBox="0 0 480 290" role="img" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`,
};

// ---- os tutoriais -------------------------------------------------------------------------------------------------
const TUTORIAIS = [
  // ================================================================================== MONTAGEM
  { id: "montagem", titulo: "Montagem de um vídeo", cor: "var(--b2)", tempo: "7 passos",
    resumo: "Do projeto novo ao Claude montando o vídeo: briefing, estilos, resumo e o envio.",
    passos: [
      { tipo: "conceito", titulo: "O que é a Montagem", texto: `<p>A Montagem é onde você <b>define o estilo do vídeo antes</b> do Claude começar: ritmo, legendas, transições, efeitos, cores, áudio e fechamento.</p><p>Você não edita nada aqui. Você escolhe, e o EditClau transforma as escolhas num pedido pronto (<code>MONTAGEM.json</code>) para o Claude montar.</p><p class="tt-dica">Em cada etapa dá para <b>escolher</b> os estilos, deixar o <b>Claude sugerir</b> ou <b>pular</b>.</p>`,
        cena: () => TS.svg(
          TS.box(20, 105, 100, 70, { f: "var(--panel)" }) + TS.t(70, 135, "Você", { a: "middle", b: 1 }) + TS.t(70, 152, "escolhe estilos", { a: "middle", c: "var(--mute)", z: 10 }) +
          TS.seta(124, 140, 166, 140) +
          TS.box(170, 105, 140, 70, { f: "var(--panel)", s: "var(--c1)", sw: 1.5 }) + TS.t(240, 134, "MONTAGEM.json", { a: "middle", b: 1 }) + TS.t(240, 152, "o pedido, organizado", { a: "middle", c: "var(--mute)", z: 10 }) +
          TS.seta(314, 140, 356, 140) +
          TS.box(360, 105, 100, 70, { f: "var(--panel)" }) + TS.t(410, 135, "Claude", { a: "middle", b: 1 }) + TS.t(410, 152, "monta o vídeo", { a: "middle", c: "var(--mute)", z: 10 }) +
          TS.t(240, 232, "Nada é editado na Montagem: ela só prepara o pedido.", { a: "middle", c: "var(--mute)" })) },
      { tipo: "pratica", titulo: "Crie o projeto", texto: `<p>No <b>Início</b> (ou na aba <b>Vídeo</b>), clique em <b>Criar vídeo</b> e escolha como começar:</p><ul><li><b>Projeto do zero</b> cria a pasta e já abre a Montagem.</li><li><b>Começar de uma pasta</b> usa um material que você já juntou.</li></ul>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "EditClau · Início") +
          TS.box(34, 50, 196, 64, { f: "var(--panel2)", s: "var(--c1)", sw: 1.5 }) + TS.t(48, 78, "＋  Criar vídeo", { b: 1, z: 13 }) + TS.t(48, 98, "Montagem, revisão e entrega", { c: "var(--mute)", z: 10 }) +
          TS.box(250, 50, 196, 64, {}) + TS.t(264, 78, "＋  Board de Nós", { b: 1, z: 13 }) + TS.t(264, 98, "Artes e referências", { c: "var(--mute)", z: 10 }) +
          TS.box(34, 122, 206, 70, { f: "var(--pop)" }) + TS.t(48, 142, "Começar de uma pasta", { z: 11 }) + TS.box(40, 150, 194, 24, { f: "var(--panel2)", s: "var(--c1)" }) + TS.t(48, 166, "Projeto do zero", { b: 1 }) + TS.t(48, 186, "Importar vídeo para revisar", { c: "var(--mute)", z: 10 }) +
          TS.hl(34, 50, 196, 64) + TS.hl(40, 150, 194, 24)) },
      { tipo: "pratica", titulo: "Preencha o briefing", texto: `<p>Conte o básico: <b>objetivo, público, tom, formato, duração e material</b>. O formato (9:16, 16:9, 1:1) e o material são o que mais pesa; o resto pode ficar curto.</p><p class="tt-dica">Escolheu um kit de marca? Ele manda nas cores e fontes. Para animação sem gravação, o briefing pede a ideia e o roteiro, e depois vêm a voz e o visual.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Montagem · Briefing") +
          ["Objetivo", "Público", "Tom"].map((l, i) => TS.t(34, 58 + i * 34, l, { c: "var(--mute)", z: 10 }) + TS.box(100, 44 + i * 34, 340, 22, { f: "var(--panel3)", r: 6 }) + TS.t(108, 59 + i * 34, ["Apresentar o produto novo", "Gráficas e designers", "Direto e animado"][i], { z: 10 })).join("") +
          TS.t(34, 162, "Formato", { c: "var(--mute)", z: 10 }) + TS.chip(100, 148, 52, "9:16", 1) + TS.chip(160, 148, 52, "16:9") + TS.chip(220, 148, 52, "1:1") +
          TS.t(34, 196, "Duração", { c: "var(--mute)", z: 10 }) + TS.box(100, 182, 90, 22, { f: "var(--panel3)", r: 6 }) + TS.t(108, 197, "30 s", { z: 10 }) +
          TS.t(34, 230, "Material", { c: "var(--mute)", z: 10 }) + TS.box(100, 216, 340, 24, { f: "var(--panel3)", r: 6, dash: 1 }) + TS.t(270, 232, "arraste os vídeos/fotos ou escolha a pasta", { a: "middle", c: "var(--mute)", z: 10 }) +
          TS.hl(100, 148, 52, 20)) },
      { tipo: "pratica", titulo: "Passe pelas etapas", texto: `<p>A coluna da esquerda lista as etapas. Em cada uma você tem três jeitos:</p><ul><li><b>Escolher</b>: você marca os estilos que quer.</li><li><b>Claude sugere</b>: o Claude decide pelo vídeo.</li><li><b>Pular</b>: a etapa fica de fora.</li></ul><p class="tt-dica">O bruto tem pausas ou ruído? Use a <b>Decupagem</b>: o Claude recorta as cenas pelo roteiro e tira os erros e os silêncios antes de montar. Quer o vídeo inteiro no jeito de uma referência? <b>Estilo completo</b>, no fim do Briefing.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Montagem") +
          ["Briefing", "Decupagem", "Ritmo de corte", "Legendas", "Transições", "Layouts e efeitos", "Cores e fontes", "Áudio", "Fechamento", "Resumo", "Andamento"].map((l, i) => (i === 3 ? TS.box(24, 40 + i * 20, 130, 19, { f: "var(--panel3)", s: "var(--c1)" }) : "") + `<circle cx="36" cy="${50 + i * 20}" r="4" style="fill:${i < 3 ? "var(--ok)" : i === 3 ? "var(--c1)" : "var(--tick)"}"/>` + TS.t(48, 54 + i * 20, l, { z: 10.5, b: i === 3 })).join("") +
          TS.t(176, 56, "Legendas", { b: 1, z: 14 }) + TS.t(176, 74, "Uma legenda para a fala e, se quiser, um destaque.", { c: "var(--mute)", z: 10 }) +
          TS.btn(176, 92, 74, "Escolher", 1) + TS.btn(256, 92, 106, "Claude sugere") + TS.btn(368, 92, 70, "Pular") +
          TS.thumb(176, 134, 82, 62, 0, { nome: "L01" }) + TS.thumb(266, 134, 82, 62, 1, { nome: "L02" }) + TS.thumb(356, 134, 82, 62, 2, { nome: "L03" }) +
          TS.hl(176, 92, 262, 24)) },
      { tipo: "pratica", titulo: "Escolha os estilos", texto: `<p>Cada miniatura é um estilo do <b>Banco visual</b>. <b>Passe o mouse</b> para ver a prévia dele em movimento e <b>clique</b> para incluir.</p><p class="tt-dica">Com moderação: no máximo <b>1 legenda + 1 destaque</b> e <b>2–3 transições</b> por vídeo. A Montagem avisa quando passar. Estilos com ${ic("tesoura")} pesam mais no render.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Montagem · Transições") +
          [0, 1, 2, 3, 4, 5].map((i) => TS.thumb(34 + (i % 3) * 142, 44 + Math.floor(i / 3) * 84, 128, 72, i, { nome: "T0" + (i + 1), on: i === 1 || i === 4 })).join("") +
          TS.box(34, 216, 412, 40, { f: "var(--panel3)", s: "var(--warn)" }) + TS.t(46, 233, "Aviso: o banco pede 2–3 transições por vídeo.", { c: "var(--warn-t)", z: 10.5 }) + TS.t(46, 247, "Você escolheu 2. Pode incluir mais 1.", { c: "var(--mute)", z: 10 }) +
          TS.hl(176, 44, 128, 72)) },
      { tipo: "pratica", titulo: "Confira o resumo e envie", texto: `<p>No <b>Resumo</b> aparece tudo o que você escolheu, etapa por etapa, com os avisos das regras do banco. Conferiu? Clique em <b>Enviar pedido ao Claude</b>.</p><p>O Claude abre na pasta do projeto <b>com o pedido já escrito</b>, e a Montagem segue para a etapa <b>Andamento</b>.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Montagem · Resumo") +
          [["Ritmo de corte", "R03 · médio"], ["Legendas", "L02 + TXD05"], ["Transições", "T03, T07"], ["Cores e fontes", "Paleta azul"], ["Áudio", "Trilha energética"], ["Fechamento", "CTA com botão"]].map((r, i) => TS.t(34, 54 + i * 25, r[0], { c: "var(--mute)", z: 10.5 }) + TS.t(190, 54 + i * 25, r[1], { z: 10.5 }) + TS.line(34, 60 + i * 25, 446, 60 + i * 25, { c: "var(--line)", w: 1 })).join("") +
          TS.btn(274, 226, 172, "Enviar pedido ao Claude", 1) + TS.hl(274, 226, 172, 24)) },
      { tipo: "pratica", titulo: "Envie a mensagem ao Claude", texto: `<p>O pedido aparece escrito na caixa de texto do Claude, mas <b>só vale depois que você enviar</b> (<kbd>Enter</kbd>). Sem isso, nada acontece.</p><p>A etapa <b>Andamento</b> acompanha a montagem e atualiza sozinha. Quando o Claude terminar, a <b>revisão abre ao vivo</b>, tocando direto do projeto, sem esperar render.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Claude") +
          TS.box(34, 44, 300, 40, { f: "var(--panel3)", r: 12 }) + TS.t(46, 60, "Monto o vídeo seguindo a MONTAGEM.json…", { z: 10.5 }) + TS.t(46, 75, "Pronto: a revisão abre ao vivo", { c: "var(--mute)", z: 10 }) +
          TS.box(34, 188, 412, 60, { f: "var(--pop)", r: 12 }) + TS.t(46, 208, `/banco-visual EditClau: montar o vídeo "Produto novo"`, { z: 10.5 }) + TS.t(46, 224, `…\\MONTAGEM.json`, { c: "var(--mute)", z: 10 }) +
          `<circle cx="424" cy="226" r="14" style="fill:var(--b2)"/><path d="M418 226 h12 m-5 -5 l5 5 l-5 5" style="stroke:#fff;stroke-width:1.8;fill:none"/>` + TS.hl(410, 212, 28, 28) +
          TS.t(34, 176, "Enter (ou a seta) envia o pedido", { c: "var(--warn-t)", z: 10.5, b: 1 })) },
    ] },

  // ================================================================================== REVISÃO
  { id: "revisao", titulo: "Revisão por frame", cor: "var(--roxo)", tempo: "7 passos",
    resumo: "Pare no quadro certo, escreva a nota, mande o Claude aplicar e confira ao vivo.",
    passos: [
      { tipo: "conceito", titulo: "O ciclo da revisão", texto: `<p>Você revisa <b>parando no quadro exato</b> e escrevendo o que mudar. O Claude aplica as notas e a revisão <b>ao vivo</b> já mostra a versão nova; você revisa de novo, quantas rodadas precisar.</p><p>Quem edita é o Claude (e você, se quiser, pela <b>Edição</b>). O EditClau guarda as notas, mostra o antes e o depois e mantém o histórico. O MP4 só é renderizado quando você for aprovar ou entregar.</p>`,
        cena: () => TS.svg(
          [["1  Notas", 40, 70], ["2  Finalizar", 300, 70], ["3  O Claude aplica", 300, 190], ["4  Confere ao vivo", 40, 190]].map((b, i) => TS.box(b[1], b[2], 140, 46, { f: "var(--panel)", s: i === 2 ? "var(--roxo)" : "var(--line-h)", sw: i === 2 ? 2 : 1 }) + TS.t(b[1] + 70, b[2] + 28, b[0], { a: "middle", b: 1, z: 12 })).join("") +
          TS.seta(184, 93, 296, 93) + TS.seta(370, 120, 370, 186) + TS.seta(296, 213, 184, 213) + TS.seta(110, 186, 110, 120) +
          TS.t(240, 155, "outra rodada (+)", { a: "middle", c: "var(--mute)", z: 10 })) },
      { tipo: "pratica", titulo: "Abra a revisão", texto: `<p>Quando o Claude termina a montagem, a revisão abre sozinha; depois, é só clicar no card do projeto. Na tela: o vídeo, a lista de notas e a <b>timeline</b> embaixo.</p><p class="tt-dica">O botão no canto da prévia troca entre <b>Prévia rápida</b>, que toca direto do projeto (sempre a versão atual), e <b>Último render</b>, o MP4 renderizado.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Revisão") +
          TS.box(28, 40, 270, 150, { f: "var(--panel3)" }) + TS.play(163, 115, 18) +
          TS.box(310, 40, 142, 150, { f: "var(--panel2)" }) + TS.t(320, 58, "Notas", { b: 1 }) + TS.t(320, 80, "Nenhuma nota ainda.", { c: "var(--mute)", z: 10 }) +
          TS.box(28, 200, 424, 56, { f: "var(--panel3)" }) + TS.line(28, 226, 452, 226, { c: "var(--tick)" }) + `<rect x="40" y="214" width="120" height="14" rx="3" style="fill:var(--b2);opacity:.6"/><rect x="164" y="214" width="150" height="14" rx="3" style="fill:var(--t1);opacity:.5"/><rect x="40" y="232" width="274" height="12" rx="3" style="fill:var(--roxo);opacity:.45"/>` +
          TS.hl(28, 40, 270, 150)) },
      { tipo: "pratica", titulo: "Pare no quadro exato", texto: `<p>Use o teclado para chegar no frame:</p><ul><li><kbd>Espaço</kbd> toca ou pausa</li><li><kbd>←</kbd> <kbd>→</kbd> voltam e avançam 1 quadro</li><li><kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> pulam 1 segundo</li></ul><p class="tt-dica">A nota fica presa a este quadro. Por isso é importante parar <b>onde a mudança acontece</b>.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Revisão") +
          TS.box(28, 40, 424, 130, { f: "var(--panel3)" }) + TS.t(240, 112, "Título entrando", { a: "middle", z: 18, b: 1 }) + TS.box(188, 148, 104, 16, { f: "rgba(0,0,0,.5)", s: "none", r: 4 }) + TS.t(240, 160, "00:12:08  ·  quadro 296", { a: "middle", z: 10, c: "var(--ink)" }) +
          TS.line(28, 210, 452, 210, { c: "var(--tick2)" }) + `<line x1="236" y1="190" x2="236" y2="240" style="stroke:var(--ink);stroke-width:2"/><polygon points="230,190 242,190 236,198" style="fill:var(--ink)"/>` +
          ["←", "Espaço", "→"].map((k, i) => TS.box(160 + i * 58, 244, 52, 22, { r: 5 }) + TS.t(186 + i * 58, 259, k, { a: "middle", b: 1 })).join("") + TS.hl(160, 244, 168, 22)) },
      { tipo: "pratica", titulo: "Marque a nota", texto: `<p>Aperte <kbd>N</kbd> (ou clique no campo de nota), escreva a mudança e confirme em <b>Marcar</b> (<kbd>Ctrl</kbd>+<kbd>Enter</kbd>).</p><p><b>Uma nota = uma mudança.</b> Seja concreto:</p><ul><li>${ic("ok")} “aumentar o título e entrar com corte seco”</li><li>${ic("x")} “deixar mais dinâmico”</li></ul>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Revisão") +
          TS.box(28, 40, 250, 150, { f: "var(--panel3)" }) + TS.t(153, 120, "Título entrando", { a: "middle", z: 14, b: 1 }) +
          TS.box(290, 40, 162, 214, { f: "var(--panel2)" }) + TS.t(300, 58, "Nota · 00:12:08", { b: 1, z: 10.5 }) + TS.box(298, 66, 146, 92, { f: "var(--panel3)", r: 6, s: "var(--c1)" }) +
          TS.t(304, 84, "Aumentar o título e", { z: 10 }) + TS.t(304, 98, "entrar com corte seco", { z: 10 }) + `<line x1="304" y1="104" x2="304" y2="114" style="stroke:var(--c1);stroke-width:1.4"/>` +
          TS.btn(298, 170, 146, "Marcar", 1) + TS.hl(298, 170, 146, 24) + TS.t(298, 214, "Ctrl + Enter também marca", { c: "var(--mute)", z: 10 })) },
      { tipo: "pratica", titulo: "Mais notas, no quadro de cada uma", texto: `<p>Repare no vídeo inteiro e vá marcando. Cada nota aparece na lista e como uma <b>marca na timeline</b>, no momento dela.</p><p class="tt-dica">Errou? <kbd>Ctrl</kbd>+<kbd>Z</kbd> desfaz a última ação nas notas (criar, mover, editar, apagar). Ele <b>não</b> desfaz mudanças no vídeo: para isso, escreva uma nota pedindo para voltar.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Revisão · 3 notas") +
          [["0:12", "Aumentar o título; corte seco"], ["0:31", "Trilha alta: abaixar sob a voz"], ["0:48", "Trocar o texto do botão"]].map((n, i) => TS.box(28, 42 + i * 46, 424, 38, { f: "var(--panel2)" }) + `<circle cx="46" cy="${61 + i * 46}" r="9" style="fill:var(--roxo)"/>` + TS.t(46, 65 + i * 46, i + 1, { a: "middle", c: "#fff", b: 1, z: 10 }) + TS.t(66, 58 + i * 46, n[0], { b: 1, z: 10.5, c: "var(--c1-t)" }) + TS.t(66, 72 + i * 46, n[1], { z: 10.5 })).join("") +
          TS.line(28, 214, 452, 214, { c: "var(--tick2)" }) + [[76, 1], [210, 2], [330, 3]].map((m) => `<circle cx="${m[0]}" cy="214" r="8" style="fill:var(--roxo)"/>` + TS.t(m[0], 218, m[1], { a: "middle", c: "#fff", z: 9.5, b: 1 })).join("") + TS.t(240, 250, "as marcas aparecem na timeline", { a: "middle", c: "var(--mute)", z: 10 })) },
      { tipo: "pratica", titulo: "Finalize e envie ao Claude", texto: `<p>Terminou as notas? Clique em <b>Finalizar revisão</b>. O EditClau <b>copia a mensagem</b> e abre a sessão do projeto no motor do Claude.</p><p>Lá: clique na caixa de texto, <kbd>Ctrl</kbd>+<kbd>V</kbd> e <kbd>Enter</kbd>.</p><p class="tt-dica">Para economizar uso, prefira uma <b>sessão limpa</b> por rodada (nova, ou <code>/clear</code> no Claude Code). A mensagem já traz tudo.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 214, 262, "Revisão") + TS.box(26, 44, 190, 70, { f: "var(--panel3)" }) + TS.t(36, 66, "3 notas", { b: 1 }) + TS.btn(40, 140, 160, "Finalizar", 1) + TS.hl(40, 140, 160, 24) + TS.t(120, 200, "copia a mensagem", { a: "middle", c: "var(--mute)", z: 10 }) +
          TS.seta(232, 152, 262, 152, { c: "var(--c1)", w: 2 }) +
          TS.janela(266, 14, 200, 262, "Claude") + TS.box(276, 190, 180, 70, { f: "var(--pop)", r: 10 }) + TS.t(284, 210, "Ctrl+V  →  cola as notas", { z: 10 }) + TS.t(284, 228, "Enter  →  envia", { z: 10, b: 1 }) + TS.hl(276, 190, 180, 70)) },
      { tipo: "pratica", titulo: "Acompanhe e confira o depois", texto: `<p>Enquanto o Claude trabalha, o card mostra o selo roxo. Ele marca cada nota como feita, com uma resposta (um aviso aparece a cada uma), e a revisão <b>ao vivo</b> recarrega sozinha com a mudança.</p><p>Só vale como feito o que aparece mudado no quadro <b>depois</b>, e ele confere que nenhum efeito ficou sujando o vídeo inteiro. Quer outra passada? Use <b>Rodada (+)</b>.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Revisão · rodada 2") +
          TS.box(28, 44, 200, 120, { f: "var(--panel3)" }) + TS.t(128, 110, "Título", { a: "middle", z: 12, b: 1 }) + TS.t(128, 62, "ANTES", { a: "middle", c: "var(--mute)", z: 10 }) +
          TS.box(240, 44, 212, 120, { f: "var(--panel3)", s: "var(--ok)", sw: 1.5 }) + TS.t(346, 110, "TÍTULO MAIOR", { a: "middle", z: 17, b: 1 }) + TS.t(346, 62, "DEPOIS", { a: "middle", c: "var(--ok-t)", z: 10, b: 1 }) +
          TS.box(28, 180, 424, 38, { f: "var(--panel2)" }) + `<circle cx="46" cy="199" r="9" style="fill:var(--ok)"/><path d="M41.5 199 l3 3 l5.5 -6" style="stroke:#fff;stroke-width:1.8;fill:none"/>` + TS.t(66, 195, "Feito: título aumentado, corte seco.", { z: 10.5 }) + TS.t(66, 209, "Resposta do Claude", { z: 9.5, c: "var(--mute)" }) +
          TS.chip(28, 232, 108, "Claude editando", 1) + TS.btn(358, 228, 94, "+ Rodada") + TS.hl(240, 44, 212, 120)) },
      { tipo: "pratica", titulo: "Mudou só um pedaço? Refaça o trecho", texto: `<p>Entrou uma fala nova num ponto? Não precisa refazer tudo. Pare a agulha no começo e aperte <kbd>I</kbd>; no fim, aperte <kbd>O</kbd>. Depois clique em <b>${ic("tesoura")} Refazer só este trecho</b>.</p><p>O trecho vira um <b>projeto à parte</b>, com prévia e revisão próprias. O vídeo inteiro não muda e nada é juntado.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Revisão") +
          TS.box(28, 40, 424, 100, { f: "var(--panel3)" }) + TS.play(240, 90, 16) +
          TS.line(28, 190, 452, 190, { c: "var(--tick2)" }) + `<rect x="150" y="176" width="130" height="28" rx="4" style="fill:var(--warn);opacity:.35"/><line x1="150" y1="168" x2="150" y2="212" style="stroke:var(--warn);stroke-width:2"/><line x1="280" y1="168" x2="280" y2="212" style="stroke:var(--warn);stroke-width:2"/>` +
          TS.t(150, 162, "I", { a: "middle", b: 1, c: "var(--warn-t)", z: 12 }) + TS.t(280, 162, "O", { a: "middle", b: 1, c: "var(--warn-t)", z: 12 }) +
          TS.btn(150, 228, 190, "Refazer só este trecho", 1) + TS.hl(150, 228, 190, 24) + TS.t(240, 272, "o resto do vídeo fica como está", { a: "middle", c: "var(--mute)", z: 10 })) },
    ] },

  // ================================================================================== BOARD DE NÓS
  { id: "canvas", titulo: "Board de Nós", cor: "var(--t1)", tempo: "7 passos",
    resumo: "Monte o board com referências e textos, ligue na saída e peça a arte ao Claude.",
    passos: [
      { tipo: "conceito", titulo: "Como o board funciona", texto: `<p>O Board de Nós é um <b>quadro livre de nós</b>. Você junta o que o Claude precisa saber (imagens de referência, textos, personagens) e liga tudo a um <b>nó de Saída</b>.</p><p>Ao pedir, o Claude lê o board, <b>monta a arte em código (SVG)</b> e o EditClau renderiza as imagens na pasta do projeto.</p>`,
        cena: () => TS.svg(
          TS.box(20, 40, 104, 44, {}) + TS.t(72, 66, "Imagem", { a: "middle", b: 1 }) + TS.box(20, 100, 104, 44, {}) + TS.t(72, 126, "Texto", { a: "middle", b: 1 }) + TS.box(20, 160, 104, 44, {}) + TS.t(72, 186, "Personagem", { a: "middle", b: 1 }) +
          TS.seta(128, 62, 190, 116) + TS.seta(128, 122, 190, 122) + TS.seta(128, 182, 190, 128) +
          TS.box(194, 96, 108, 52, { s: "var(--t1)", sw: 2 }) + TS.t(248, 118, "Saída", { a: "middle", b: 1, z: 13 }) + TS.t(248, 136, "o pedido", { a: "middle", c: "var(--mute)", z: 10 }) +
          TS.seta(306, 122, 346, 122) + TS.box(350, 96, 112, 52, { s: "var(--roxo)" }) + TS.t(406, 118, "Claude", { a: "middle", b: 1, z: 13 }) + TS.t(406, 136, "monta a arte", { a: "middle", c: "var(--mute)", z: 10 }) +
          TS.seta(406, 152, 406, 196) + TS.box(350, 200, 112, 44, { f: "var(--panel3)" }) + TS.t(406, 226, "PNGs na pasta", { a: "middle", z: 10.5 })) },
      { tipo: "pratica", titulo: "Abra o Board de Nós", texto: `<p>No <b>Início</b> ou na aba <b>Board de Nós</b>, clique em <b>Criar no Board de Nós</b>. Dá para começar de uma pasta, de um <b>board vazio</b> (o EditClau pergunta onde guardar ao sair) ou abrir um card existente.</p><p class="tt-dica">Passando o mouse num card do Board de Nós, um popup mostra o board só para olhar.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "EditClau · Board de Nós") +
          TS.btn(34, 44, 128, "Começar projeto", 1) + TS.btn(170, 44, 100, "Board vazio") + TS.hl(170, 44, 100, 24) +
          [0, 1, 2].map((i) => TS.box(34 + i * 144, 90, 134, 160, { f: "var(--panel2)" }) + `<rect x="${42 + i * 144}" y="98" width="118" height="100" rx="6" style="fill:var(--panel3)"/>` + [0, 1].map((k) => `<circle cx="${80 + i * 144 + k * 40}" cy="${135}" r="11" style="fill:${["var(--b2)", "var(--t1)", "var(--roxo)"][(i + k) % 3]};opacity:.6"/>`).join("") + TS.t(46 + i * 144, 222, ["Carrossel lançamento", "Capa do vídeo", "Post Dia do Cliente"][i], { z: 10 }) + TS.t(46 + i * 144, 238, "4:5 · 4 slides", { c: "var(--mute)", z: 9.5 })).join("")) },
      { tipo: "pratica", titulo: "Adicione nós ao board", texto: `<p>Na barra lateral do board, escolha o que adicionar:</p><ul><li><b>Imagem</b>: referência visual (foto, print, logo)</li><li><b>Texto</b>: o conteúdo que deve aparecer na arte</li><li><b>Personagem</b> e <b>Imagem IA</b>: imagens geradas por IA</li><li><b>Saída única</b> e <b>Carrossel</b>: o resultado (uma peça ou várias)</li></ul>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Board de Nós") +
          [["Imagem", 56], ["Texto", 56], ["Personagem", 80], ["Imagem IA", 74], ["Saída única", 70], ["Carrossel", 62]].reduce((a, b) => ({ x: a.x + b[1] + 6, h: a.h + TS.chip(a.x, 40, b[1], b[0], b[0] === "Texto") }), { x: 28, h: "" }).h +
          `<rect x="28" y="70" width="424" height="190" rx="8" style="fill:var(--panel3);opacity:.5"/>` + [0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap((i) => [0, 1, 2, 3].map((k) => `<circle cx="${50 + i * 46}" cy="${92 + k * 46}" r="1.2" style="fill:var(--tick)"/>`)).join("") +
          TS.box(60, 104, 110, 70, { f: "var(--panel2)" }) + TS.t(115, 144, "Imagem", { a: "middle", b: 1 }) + TS.box(230, 150, 120, 60, { f: "var(--panel2)", s: "var(--c1)" }) + TS.t(290, 184, "Texto", { a: "middle", b: 1 }) + TS.hl(100, 36, 56, 20)) },
      { tipo: "pratica", titulo: "Ligue os nós à saída", texto: `<p>Arraste da <b>bolinha</b> de um nó até o nó de <b>Saída</b>. Só o que está ligado entra no pedido.</p><p>Nas imagens, dá para <b>rabiscar por cima</b> para dar um recado (“trocar esta cor”, “mover isto”). O Claude lê o rabisco e faz a mudança; só os traços é que <b>não aparecem na arte final</b>.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Board de Nós") +
          TS.box(34, 50, 120, 76, { f: "var(--panel2)" }) + TS.t(94, 92, "Imagem", { a: "middle", b: 1 }) + `<path d="M50 112 q16 -22 30 -4 t30 -8" style="stroke:var(--err);stroke-width:2.4;fill:none"/>` + `<circle cx="154" cy="88" r="5" style="fill:var(--c1)"/>` +
          TS.box(34, 160, 120, 60, { f: "var(--panel2)" }) + TS.t(94, 194, "Texto", { a: "middle", b: 1 }) + `<circle cx="154" cy="190" r="5" style="fill:var(--c1)"/>` +
          TS.box(318, 100, 126, 80, { s: "var(--t1)", sw: 2 }) + TS.t(381, 146, "Carrossel", { a: "middle", b: 1, z: 13 }) + `<circle cx="318" cy="140" r="5" style="fill:var(--t1)"/>` +
          `<path d="M159 88 C 240 88, 240 140, 313 140" style="stroke:var(--c1);stroke-width:2;fill:none"/>` + `<path d="M159 190 C 240 190, 250 150, 313 143" style="stroke:var(--c1);stroke-width:2;fill:none;stroke-dasharray:5 4"/>` + TS.t(250, 236, "a linha tracejada = arrastando agora", { a: "middle", c: "var(--mute)", z: 10 }) + TS.hl(150, 82, 12, 12)) },
      { tipo: "pratica", titulo: "Configure a saída e peça a arte", texto: `<p>No nó de Saída, defina a <b>quantidade</b> (slides do carrossel), o <b>formato</b> e a extensão. Depois clique em <b>Gerar</b>.</p><p>O Claude abre com “EditClau Design: gerar …” já escrito. <b>Envie a mensagem</b>, igual na Montagem.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Board de Nós · Carrossel") +
          TS.box(34, 44, 220, 190, { f: "var(--panel2)", s: "var(--t1)", sw: 1.5 }) + TS.t(46, 64, "Carrossel", { b: 1, z: 13 }) +
          TS.t(46, 90, "Quantidade", { c: "var(--mute)", z: 10 }) + TS.box(130, 76, 60, 20, { f: "var(--panel3)", r: 5 }) + TS.t(160, 90, "4", { a: "middle" }) +
          TS.t(46, 120, "Formato", { c: "var(--mute)", z: 10 }) + TS.chip(130, 106, 44, "4:5", 1) + TS.chip(178, 106, 36, "1:1") +
          TS.t(46, 150, "Arquivo", { c: "var(--mute)", z: 10 }) + TS.chip(130, 136, 44, "PNG", 1) + TS.btn(46, 190, 190, "Gerar", 1) + TS.hl(46, 190, 190, 24) +
          TS.seta(262, 202, 292, 202, { c: "var(--c1)", w: 2 }) + TS.janela(296, 120, 160, 114, "Claude") + TS.box(304, 160, 144, 64, { f: "var(--pop)", r: 8 }) + TS.t(312, 180, "EditClau Design: gerar", { z: 10, b: 1 }) + TS.t(312, 196, "…do board “Lançamento”", { z: 9.5, c: "var(--mute)" }) + TS.t(312, 214, "Enter para enviar", { z: 9.5, c: "var(--warn-t)" })) },
      { tipo: "pratica", titulo: "Veja o resultado e ajuste", texto: `<p>As imagens aparecem no nó de Saída e ficam salvas na pasta do projeto. Quer mudar algo? Rabisque o recado em cima da imagem gerada, mande de novo e o Claude usa a arte anterior <b>como base</b>.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Board de Nós · resultado") +
          TS.box(34, 44, 412, 150, { f: "var(--panel2)", s: "var(--t1)", sw: 1.5 }) + TS.t(46, 62, "Carrossel · 4 slides", { b: 1 }) +
          [0, 1, 2, 3].map((i) => `<rect x="${46 + i * 100}" y="72" width="90" height="112" rx="6" style="fill:${["var(--b1)", "var(--b2)", "var(--c1)", "var(--t1)"][i]};opacity:.55"/>` + TS.t(91 + i * 100, 132, i + 1, { a: "middle", z: 20, b: 1 })).join("") +
          `<path d="M246 150 q14 -20 28 -2 t28 -6" style="stroke:var(--err);stroke-width:2.4;fill:none"/>` + TS.btn(34, 214, 150, "Gerar de novo", 1) + TS.t(200, 230, "usa a arte anterior como base", { c: "var(--mute)", z: 10 })) },
      { tipo: "conceito", titulo: "Imagens por IA (Personagem e Imagem IA)", texto: `<p>Esses dois nós geram <b>imagens por IA</b>: você descreve num prompt, escolhe proporção e quantidade, e o Claude gera pelo gerador de IA ligado neste PC.</p><ul><li>Dá para anexar <b>referências</b> para manter o estilo.</li><li>Geração pode <b>custar créditos</b>: o EditClau pode perguntar o custo antes de gerar, conforme a opção do nó.</li><li>Você escolhe a <b>melhor variação</b> e ela segue para a arte.</li></ul>`,
        cena: () => TS.svg(
          TS.box(30, 50, 200, 190, { f: "var(--panel2)", s: "var(--roxo)", sw: 1.5 }) + TS.t(42, 70, "Personagem", { b: 1, z: 13 }) + TS.box(42, 80, 176, 54, { f: "var(--panel3)", r: 6 }) + TS.t(50, 98, "Mulher sorrindo, camisa azul,", { z: 9.5 }) + TS.t(50, 111, "fundo de escritório claro", { z: 9.5 }) +
          TS.chip(42, 146, 50, "3:4", 1) + TS.chip(96, 146, 62, "4 opções") + TS.btn(42, 186, 176, "Gerar", 1) +
          TS.seta(236, 140, 268, 140, { c: "var(--roxo)", w: 2 }) +
          [0, 1, 2, 3].map((i) => TS.box(274 + (i % 2) * 94, 50 + Math.floor(i / 2) * 100, 86, 92, { f: "var(--panel3)", s: i === 1 ? "var(--ok)" : "var(--line)", sw: i === 1 ? 2 : 1 }) + `<circle cx="${317 + (i % 2) * 94}" cy="${88 + Math.floor(i / 2) * 100}" r="16" style="fill:var(--roxo);opacity:.5"/>`).join("") + TS.t(368, 262, "escolha a melhor", { a: "middle", c: "var(--ok-t)", z: 10.5, b: 1 })) },
    ] },

  // ================================================================================== BANCO VISUAL
  { id: "banco", titulo: "Banco visual", cor: "var(--warn)", tempo: "5 passos",
    resumo: "Explore os estilos e as fichas, e guarde referências novas para o Claude transformar em ficha.",
    passos: [
      { tipo: "conceito", titulo: "O que é o Banco visual", texto: `<p>É a <b>biblioteca de estilos</b> da equipe: legendas, tipografia, layouts, transições, efeitos, paletas e ritmo. Cada estilo tem uma <b>ficha</b> com as regras e um código (L02, T03, R08…).</p><p>O Claude consulta o banco para montar o vídeo. Você usa o banco para <b>ver, escolher e combinar</b>, e também para cadastrar referências novas.</p><p class="tt-dica">Na Montagem você escolhe estilos deste mesmo banco, direto nas etapas.</p>`,
        cena: () => TS.svg(
          TS.box(150, 20, 180, 46, { s: "var(--warn)", sw: 2 }) + TS.t(240, 48, "Banco visual", { a: "middle", b: 1, z: 14 }) +
          ["Legendas", "Layouts", "Transições", "Efeitos", "Paletas", "Ritmo"].map((l, i) => TS.box(20 + (i % 3) * 152, 110 + Math.floor(i / 3) * 64, 136, 46, { f: "var(--panel)" }) + TS.t(88 + (i % 3) * 152, 138 + Math.floor(i / 3) * 64, l, { a: "middle", b: 1 })).join("") +
          TS.seta(240, 70, 88, 106, { dash: 1 }) + TS.seta(240, 70, 240, 106, { dash: 1 }) + TS.seta(240, 70, 392, 106, { dash: 1 }) +
          TS.t(240, 258, "cada estilo = uma ficha com código (L02, T03, R08…)", { a: "middle", c: "var(--mute)", z: 10.5 })) },
      { tipo: "pratica", titulo: "Escolha o motor e a categoria", texto: `<p>No topo, escolha o <b>motor</b>: <b>Vídeo</b>, <b>Design</b> (estilos de arte parada que você aprovou) ou <b>Motion</b> (<i>Estilos</i>: um vídeo inteiro de referência por ficha; <i>Prompts</i>: 240 motions da galeria prompt-motion.com com o resumo do prompt). Abaixo ficam as <b>categorias</b> (cada uma com a quantidade de fichas). Em Motion, <b>Desenho animado</b> guarda os estilos de desenho que você aprovou. Os últimos botões, <b>Meus assets</b> e <b>Marcas</b>, abrem os seus arquivos e os kits de marca. A última aba de cada motor, <b>Conhecimento</b>, guarda a técnica: o seu caderno e os textos da equipe.</p><p>O botão de <b>ordem</b> começa em <b>Mais recentes</b>: o que você cadastrou hoje aparece primeiro. Troque para nome, código ou por categoria quando quiser.</p><p>Use a busca (<i>vermelho, tutorial, R08…</i>) e o filtro <b>Sem recorte</b> para esconder estilos que exigem recortar a pessoa em todos os quadros (pesam no render).</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Banco visual") +
          TS.t(34, 52, "Vídeo", { b: 1, z: 13 }) + TS.line(28, 60, 90, 60, { c: "var(--c1)", w: 3 }) + TS.t(110, 52, "Motion", { c: "var(--mute)", z: 13 }) + TS.t(180, 52, "Design", { c: "var(--mute)", z: 13 }) + TS.t(250, 52, "Meus assets", { c: "var(--mute)", z: 13 }) + TS.t(352, 52, "Marcas", { c: "var(--mute)", z: 13 }) + TS.hl(28, 40, 70, 24) +
          ["Tudo", "Legendas", "Transições", "Layouts", "Paletas"].map((t, i) => TS.chip(30 + i * 86, 76, 80, t, i === 1)).join("") +
          TS.box(30, 108, 250, 22, { f: "var(--panel3)", r: 11 }) + TS.t(42, 123, "Buscar: vermelho, tutorial, R08…", { c: "var(--mute)", z: 10 }) + TS.box(292, 108, 130, 22, { f: "var(--panel3)", r: 11 }) + TS.t(302, 123, "☐ Sem recorte", { z: 10 }) + TS.hl(292, 108, 130, 22) +
          [0, 1, 2, 3].map((i) => TS.thumb(30 + i * 104, 146, 96, 70, i, { nome: "L0" + (i + 1) })).join("") + TS.t(240, 246, "cada miniatura é um estilo", { a: "middle", c: "var(--mute)", z: 10 })) },
      { tipo: "pratica", titulo: "Veja o estilo em movimento", texto: `<p><b>Passe o mouse</b> numa miniatura para ver a prévia tocando. Abra a <b>ficha</b> para ler as regras do estilo: comportamento, cores, fontes e cuidados.</p><p class="tt-dica">O kit de marca manda nas cores e fontes; a ficha manda no comportamento.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Banco visual · Transições") +
          TS.thumb(30, 44, 130, 90, 1, { nome: "T03" }) + TS.thumb(170, 44, 130, 90, 3, { nome: "T04" }) + TS.play(235, 84, 14) + TS.hl(170, 44, 130, 90) + TS.thumb(310, 44, 130, 90, 4, { nome: "T05" }) +
          TS.box(30, 148, 410, 100, { f: "var(--panel2)" }) + TS.t(44, 168, "T04 · exemplo de ficha", { b: 1, z: 12 }) + TS.t(44, 186, "Quando usar: troca de ideia dentro da mesma cena.", { z: 10, c: "var(--mute)" }) + TS.t(44, 202, "Regras de duração e cuidados ficam aqui.", { z: 10, c: "var(--mute)" }) + TS.btn(44, 214, 70, "Ficha") + TS.btn(120, 214, 70, "Pedido")) },
      { tipo: "pratica", titulo: "Cadastre uma referência nova", texto: `<p>Viu um estilo que quer ter no banco? Abra a aba certa (<b>Vídeo</b>, <b>Motion</b> ou <b>Design</b>) e clique em <b>Referência</b>, no topo: a tela muda conforme a aba. Mande o link ou o arquivo (em vídeo, marque o trecho do estilo; em carrossel, todos os slides na ordem; em Design, PSD e AI também servem). Ela aparece no topo da categoria como <i>Aguardando cadastro</i>.</p><p>Clique em <b>Pedir cadastro ao Claude (n)</b>, no topo do banco: abre uma sessão nova com o pedido escrito; envie, e o Claude transforma em ficha, medindo o estilo quadro a quadro. Fichas novas ganham a etiqueta <i>Nova</i> por 7 dias.</p><p>Só quer ideias ou entender um estilo, sem cadastrar? Mande o link na conversa com o Claude: ele analisa no nível <b>rápido</b> (resumo e ideias) ou de <b>estilo</b> (cada elemento e como refazer) e só faz o escaneamento profundo se você pedir. Vale também para arte parada: mande a imagem.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Banco visual") + TS.btn(330, 40, 116, "＋ Referência", 1) + TS.btn(190, 40, 130, "Pedir cadastro ao Claude (2)") + TS.hl(190, 40, 130, 24) +
          TS.box(30, 84, 416, 52, { f: "var(--panel2)" }) + TS.t(44, 104, "Transições · aguardando cadastro", { b: 1 }) +
          TS.box(40, 112, 190, 18, { f: "var(--panel3)", r: 5 }) + TS.t(48, 125, "reel-do-concorrente.mp4", { z: 9.5 }) + TS.chip(236, 111, 62, "aguardando") +
          TS.seta(240, 150, 240, 188, { c: "var(--c1)", w: 2 }) + TS.box(150, 192, 180, 44, { f: "var(--pop)", s: "var(--roxo)" }) + TS.t(240, 212, "O Claude cria a ficha", { a: "middle", b: 1 }) + TS.t(240, 226, "e ela entra no banco", { a: "middle", c: "var(--mute)", z: 10 })) },
    ] },

  // ================================================================================== BANCO DE ÁUDIO
  { id: "audio", titulo: "Banco de áudio", cor: "var(--ok)", tempo: "5 passos",
    resumo: "Ouça músicas e efeitos, favorite e mande direto para o seu programa de edição.",
    passos: [
      { tipo: "conceito", titulo: "Para que serve", texto: `<p>O Banco de áudio junta as <b>músicas e efeitos sonoros</b> das pastas que você configurou, num lugar só, com busca e player.</p><p>É o mesmo banco usado pela etapa <b>Áudio</b> da Montagem: o que você favorita aqui o Claude também enxerga. A aba <b>Estilos sonoros</b> traz conjuntos prontos de som, que você escolhe na etapa Áudio.</p>`,
        cena: () => TS.svg(
          TS.box(20, 60, 120, 56, { f: "var(--panel)" }) + TS.t(80, 84, "Pasta Músicas", { a: "middle", b: 1 }) + TS.t(80, 102, "trilhas", { a: "middle", c: "var(--mute)", z: 10 }) +
          TS.box(20, 130, 120, 56, { f: "var(--panel)" }) + TS.t(80, 154, "Pasta Efeitos", { a: "middle", b: 1 }) + TS.t(80, 172, "whoosh, batidas", { a: "middle", c: "var(--mute)", z: 10 }) +
          TS.seta(144, 100, 196, 130) + TS.seta(144, 160, 196, 140) +
          TS.box(200, 100, 110, 60, { s: "var(--ok)", sw: 2 }) + TS.t(255, 126, "Banco de", { a: "middle", b: 1 }) + TS.t(255, 142, "áudio", { a: "middle", b: 1 }) +
          TS.seta(314, 116, 364, 84) + TS.seta(314, 144, 364, 160) + TS.box(368, 56, 94, 44, { f: "var(--panel)" }) + TS.t(415, 82, "Montagem", { a: "middle", b: 1 }) + TS.box(368, 140, 94, 44, { f: "var(--panel)" }) + TS.t(415, 166, "Premiere", { a: "middle", b: 1 })) },
      { tipo: "pratica", titulo: "Aponte as pastas de áudio", texto: `<p>Na primeira vez, clique no ícone de <b>pasta</b> (<i>Pastas de áudio</i>) e escolha onde estão suas músicas e efeitos. O banco procura dentro delas e das subpastas.</p><p class="tt-dica">Mudou arquivos de lugar? O ícone de atualizar relê as pastas.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Banco de áudio") + TS.btn(300, 40, 70, "Premiere") + TS.box(378, 40, 32, 24, { r: 12, s: "var(--c1)" }) + TS.t(394, 56, "▣", { a: "middle", z: 12 }) + TS.hl(378, 40, 32, 24) +
          TS.box(80, 96, 320, 130, { f: "var(--pop)", r: 10 }) + TS.t(96, 118, "Pastas de áudio", { b: 1, z: 12 }) +
          ["D:/Audio/Musicas", "D:/Audio/Efeitos"].map((p, i) => TS.box(94, 128 + i * 32, 292, 26, { f: "var(--panel3)", r: 6 }) + TS.t(104, 145 + i * 32, p, { z: 10 }) + TS.chip(318, 131 + i * 32, 62, i ? "42 sons" : "118 sons")).join("") + TS.btn(94, 194, 130, "＋ Adicionar pasta", 1)) },
      { tipo: "pratica", titulo: "Busque, filtre e ouça", texto: `<p>Busque por <i>whoosh, corporativo, batida…</i> e ordene por nome, duração, mais recentes ou pasta. No filtro <b>Pastas</b>, a setinha abre as subpastas.</p><p>Clique num som para <b>ouvir</b>: o player aparece embaixo, com play/pause, barra e volume.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Banco de áudio") + TS.box(28, 40, 200, 22, { f: "var(--panel3)", r: 11 }) + TS.t(40, 55, "Buscar: whoosh…", { c: "var(--mute)", z: 10 }) + TS.chip(238, 41, 90, "Ordenar: Nome") + TS.hl(28, 40, 200, 22) +
          [["whoosh-rapido.wav", "0:02"], ["trilha-corporativa.mp3", "2:41"], ["batida-impacto.wav", "0:01"]].map((a, i) => TS.box(28, 74 + i * 38, 296, 32, { f: i === 1 ? "var(--panel3)" : "var(--panel2)", s: i === 1 ? "var(--ok)" : "var(--line)" }) + TS.t(40, 94 + i * 38, a[0], { z: 10.5, b: i === 1 }) + TS.t(310, 94 + i * 38, a[1], { a: "end", c: "var(--mute)", z: 10 })).join("") +
          TS.box(336, 74, 118, 108, { f: "var(--panel2)" }) + TS.t(346, 92, "Pastas", { b: 1, z: 10.5 }) + TS.t(346, 110, "▸ Músicas", { z: 10 }) + TS.t(346, 126, "▾ Efeitos", { z: 10 }) + TS.t(356, 142, "Whoosh", { z: 10, c: "var(--mute)" }) +
          TS.box(28, 214, 426, 44, { f: "var(--pop)", r: 22, s: "var(--ok)" }) + TS.play(52, 236, 11) + TS.t(74, 233, "trilha-corporativa.mp3", { z: 10, b: 1 }) + `<rect x="74" y="241" width="250" height="4" rx="2" style="fill:var(--tick)"/><rect x="74" y="241" width="90" height="4" rx="2" style="fill:var(--ok)"/>` + TS.t(440, 240, "0:58", { a: "end", z: 10, c: "var(--mute)" })) },
      { tipo: "pratica", titulo: "Favorite e copie o caminho", texto: `<p>Marque com ${ic("estrelacheia")} os sons que você mais usa. Os favoritos ajudam o Claude a escolher a trilha e os efeitos do seu gosto.</p><p>O botão de copiar leva o <b>caminho do arquivo</b>, e o ícone de pasta mostra o arquivo no Explorer, caso precise do arquivo.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 452, 262, "Banco de áudio") +
          [["whoosh-rapido.wav", 0], ["trilha-corporativa.mp3", 1], ["batida-impacto.wav", 0]].map((a, i) => TS.box(28, 48 + i * 52, 424, 42, { f: "var(--panel2)" }) + TS.t(42, 74 + i * 52, a[0], { z: 11, b: a[1] }) + TS.t(298, 74 + i * 52, a[1] ? "★" : "☆", { z: 16, c: a[1] ? "var(--fav)" : "var(--mute)", a: "middle" }) + TS.chip(324, 58 + i * 52, 56, "caminho") + TS.chip(386, 58 + i * 52, 56, "pasta")).join("") + TS.hl(284, 94, 28, 36) + TS.t(240, 236, "favoritos ficam salvos e valem também na Montagem", { a: "middle", c: "var(--mute)", z: 10 })) },
      { tipo: "pratica", titulo: "Arraste direto para o seu programa de edição", texto: `<p>Na janela do EditClau, <b>arraste a linha do áudio</b> para a timeline do seu programa de edição (Premiere, DaVinci, CapCut ou outro). Não precisa do painel.</p><p>O botão <b>Premiere</b>, no topo, mostra se o painel do EditClau está aberto no Premiere (<b>luz verde</b>) e o reinstala se precisar. Para abrir o painel: <i>Janela → Extensões → EditClau</i>.</p><p>Abrindo o EditClau pelo navegador, o arraste não existe: com o painel conectado, use o botão <b>Pr</b> de cada áudio.</p>`,
        cena: () => TS.svg(
          TS.janela(14, 14, 214, 262, "Banco de áudio") + TS.btn(28, 40, 86, "Premiere") + `<circle cx="104" cy="52" r="4" style="fill:var(--verde)"/>` + TS.t(120, 56, "conectado", { z: 9.5, c: "var(--ok-t)" }) +
          TS.box(28, 86, 186, 40, { f: "var(--panel2)" }) + TS.t(40, 110, "trilha-corporativa.mp3", { z: 10 }) + TS.hl(28, 86, 186, 40) +
          TS.seta(232, 150, 262, 150, { c: "var(--c1)", w: 2 }) +
          TS.janela(266, 14, 200, 262, "Premiere · sequência") + [0, 1, 2].map((i) => `<rect x="278" y="${52 + i * 26}" width="${[120, 150, 90][i]}" height="18" rx="3" style="fill:${["var(--b2)", "var(--c1)", "var(--roxo)"][i]};opacity:.5"/>`).join("") + `<rect x="304" y="140" width="130" height="18" rx="3" style="fill:var(--ok)"/>` + TS.t(369, 153, "trilha-corporativa", { a: "middle", z: 9, c: "#fff" }) + `<line x1="304" y1="40" x2="304" y2="170" style="stroke:var(--ink);stroke-width:1.5"/>` + TS.t(366, 198, "solte na timeline", { a: "middle", c: "var(--mute)", z: 10 })) },
    ] },
];

// ---- a tela do tutorial -------------------------------------------------------------------------------------------
// Chamada pelo ajuda.js: abre o tutorial `id` no passo `n` (0-based) dentro de `alvo`. Setas ←/→ navegam, Esc volta ao índice.
function abrirTutorial(alvo, id, n, aoSair) {
  const tut = TUTORIAIS.find((t) => t.id === id);
  if (!tut) return false;
  let i = Math.max(0, Math.min(tut.passos.length - 1, n | 0));
  const desenhar = () => {
    const p = tut.passos[i], ult = i === tut.passos.length - 1;
    alvo.innerHTML = `<div class="tt-wrap">
      <div class="tt-topo"><button class="ghost" data-tt="sair">← Todos os tutoriais</button><b class="tt-tit" style="--cor:${tut.cor}">${tut.titulo}</b><span class="tt-cont">Passo ${i + 1} de ${tut.passos.length}</span></div>
      <div class="tt-barra">${tut.passos.map((q, k) => `<button class="${k < i ? "feito" : k === i ? "atual" : ""}" data-tt-ir="${k}" title="${k + 1}. ${q.titulo}" aria-label="Passo ${k + 1}: ${q.titulo}"></button>`).join("")}</div>
      <div class="box tt-corpo">
        <div class="tt-cena ${p.tipo}" aria-live="polite">${p.cena()}<span class="tt-sel">${p.tipo === "conceito" ? "Entenda" : "Na prática"}</span></div>
        <div class="tt-txt"><h2><span>${i + 1}</span>${p.titulo}</h2>${p.texto}<p class="tt-obs">Desenho ilustrativo: a tela real pode ser um pouco diferente.</p></div>
      </div>
      <div class="tt-nav"><button class="ghost" data-tt="ant" ${i ? "" : "disabled"}>← Voltar</button><span class="hint" style="margin:0">use as setas ← → do teclado</span>
        ${ult ? `<button class="primary" data-tt="fim">Concluir</button>` : `<button class="primary" data-tt="prox">Próximo →</button>`}</div>
    </div>`;
    try { history.replaceState(null, "", `#/guia/${id}/${i + 1}`); } catch {}
    alvo.scrollIntoView({ block: "start" });
  };
  const clique = (e) => {
    const b = e.target.closest("[data-tt],[data-tt-ir]"); if (!b) return;
    if (b.dataset.ttIr != null) i = +b.dataset.ttIr;
    else if (b.dataset.tt === "prox") i = Math.min(tut.passos.length - 1, i + 1);
    else if (b.dataset.tt === "ant") i = Math.max(0, i - 1);
    else return aoSair();
    desenhar();
  };
  const tecla = (e) => {
    if (e.target.closest("input,textarea,select,[contenteditable]") || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === "ArrowRight") { i = Math.min(tut.passos.length - 1, i + 1); desenhar(); }
    else if (e.key === "ArrowLeft") { i = Math.max(0, i - 1); desenhar(); }
    else if (e.key === "Escape") aoSair();
  };
  alvo.addEventListener("click", clique);
  document.addEventListener("keydown", tecla);
  desenhar();
  abrirTutorial.limpar = () => { alvo.removeEventListener("click", clique); document.removeEventListener("keydown", tecla); };
  return true;
}
