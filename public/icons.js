// EditClau - Criado por Mateus Silva, 2026
// Ícones de traço (24×24, cor do texto). ic("play") devolve o <svg> para usar dentro de botões e rótulos.
const IC = {
  centralizar: '<path d="M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5"/><circle cx="12" cy="12" r="2.5"/>',
  parar: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  tesoura: '<circle cx="6" cy="6.5" r="2.8"/><circle cx="6" cy="17.5" r="2.8"/><path d="M20 5 8.4 15.8M20 19 8.4 8.2"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  historico: '<path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.5"/><path d="M4 3.5v5h5"/><path d="M12 8v4.5l3 1.8"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  fprev: '<path d="m14 6-6 6 6 6"/><path d="M18 6v12"/>',
  fnext: '<path d="m10 6 6 6-6 6"/><path d="M6 6v12"/>',
  voltar: '<path d="M19 12H5"/><path d="m11 18-6-6 6-6"/>',
  mais: '<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>',
  render: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  ok: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0zM6.82 12.48 10.61 16.27 17.39 9.26 15.81 7.74 10.59 13.13 8.38 10.92z"/>',
  fechar: '<path d="M7 7l10 10M17 7 7 17" stroke-width="2.4" stroke-linecap="round"/>', // B2 (21/12/2026): o desenho de linha do botão redondo de fechar/tirar
  visto: '<path d="M5 12.5l4.5 4.5L19 7.5" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>', // B2: o desenho de linha do botão redondo de feito
  arranjo: '<rect x="3" y="3" width="18" height="11" rx="1.5"/><path d="M3 18h18M3 21h6M13 21h8"/>',
  raio: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
  faixas: '<path d="m12 3 9 4.5-9 4.5-9-4.5z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/>',
  arquivar: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M12 11v5M9.5 13.5 12 16l2.5-2.5"/>',
  clipe: '<path d="m20.5 11-8.2 8.2a5 5 0 0 1-7-7l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.8 1.8 0 0 1-2.4-2.4L16 7"/>',
  gota: '<path d="M12 3.5c3.5 4.2 6 7 6 10a6 6 0 0 1-12 0c0-3 2.5-5.8 6-10z"/>',
  menos: '<path d="M5 12h14"/>',
  x: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0zM8.3 9.9 9.9 8.3 12 10.4 14.1 8.3 15.7 9.9 13.6 12 15.7 14.1 14.1 15.7 12 13.6 9.9 15.7 8.3 14.1 10.4 12z"/>',
  tela: '<path d="M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5"/>',
  telasair: '<path d="M3 8h5V3M21 8h-5V3M16 21v-5h5M3 16h5v5"/>',
  ajustar: '<path d="M3 12h18"/><path d="m6 9-3 3 3 3M18 9l3 3-3 3"/><path d="M3 5v14M21 5v14" opacity=".5"/>',
  "pasta-aberta": '<path d="M3 17.5v-11A1.5 1.5 0 0 1 4.5 5H9l2 2h6.5A1.5 1.5 0 0 1 19 8.5V10"/><path d="M3 18l2.6-6.9a1.6 1.6 0 0 1 1.5-1.1h13.3a1.1 1.1 0 0 1 1 1.5L19.1 18a1.6 1.6 0 0 1-1.5 1H4a1 1 0 0 1-1-1z"/>',
  pasta: '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>',
  busca: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/>',
  zoommais: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/><path d="M11 8v6M8 11h6"/>',
  zoommenos: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/><path d="M8 11h6"/>',
  grade: '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
  lista: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h1M4 12h1M4 18h1"/>',
  alinhaH: '<path d="M3 12h18" opacity=".5"/><rect x="5" y="5" width="4" height="14" rx="1"/><rect x="15" y="8" width="4" height="8" rx="1"/>',
  alinhaV: '<path d="M12 3v18" opacity=".5"/><rect x="5" y="5" width="14" height="4" rx="1"/><rect x="8" y="15" width="8" height="4" rx="1"/>',
  alinhaEsq: '<path d="M5 3v18" opacity=".5"/><rect x="5" y="5" width="14" height="4" rx="1"/><rect x="5" y="15" width="8" height="4" rx="1"/>',
  alinhaDir: '<path d="M19 3v18" opacity=".5"/><rect x="5" y="5" width="14" height="4" rx="1"/><rect x="11" y="15" width="8" height="4" rx="1"/>',
  alinhaCima: '<path d="M3 5h18" opacity=".5"/><rect x="5" y="5" width="4" height="14" rx="1"/><rect x="15" y="5" width="4" height="8" rx="1"/>',
  alinhaBaixo: '<path d="M3 19h18" opacity=".5"/><rect x="5" y="5" width="4" height="14" rx="1"/><rect x="15" y="11" width="4" height="8" rx="1"/>',
  distribH: '<rect x="2" y="8" width="4" height="8" rx="1"/><rect x="10" y="8" width="4" height="8" rx="1"/><rect x="18" y="8" width="4" height="8" rx="1"/><path d="M7 12h2M15 12h2" opacity=".6"/>',
  distribV: '<rect x="8" y="2" width="8" height="4" rx="1"/><rect x="8" y="10" width="8" height="4" rx="1"/><rect x="8" y="18" width="8" height="4" rx="1"/><path d="M12 7v2M12 15v2" opacity=".6"/>',
  atualizar: '<path d="M20 12a8 8 0 1 1-2.3-5.7L20 8.5"/><path d="M20 3.5v5h-5"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/>',
  chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',
  chave: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9l-3.8 3.8z"/>',
  config: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  importar: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 15v5h16v-5"/>',
  exportar: '<path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M4 15v5h16v-5"/>',
  nuvem: '<path d="M7 18a4.5 4.5 0 0 1-.4-9 5.5 5.5 0 0 1 10.6-1.6A4 4 0 0 1 17 18z"/><path d="M12 11v6"/><path d="m9.3 13.8 2.7-2.8 2.7 2.8"/>',
  baixo: '<path d="m6 9 6 6 6-6"/>',
  cima: '<path d="m6 15 6-6 6 6"/>',
  altura: '<path d="M4 3.5h16M4 20.5h16"/><path d="M12 7.5v9M9 10l3-2.5 3 2.5M9 14l3 2.5 3-2.5"/>',
  ordenar: '<path d="M7 20V4M3.5 7.5 7 4l3.5 3.5"/><path d="M17 4v16m-3.5-3.5L17 20l3.5-3.5"/>',
  dir: '<path d="m9 6 6 6-6 6"/>',
  esq: '<path d="m15 6-6 6 6 6"/>',
  abrir: '<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  lixo: '<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  colar: '<rect x="6" y="4" width="12" height="17" rx="1"/><path d="M9 4V3h6v1M9 10h6M9 14h6"/>',
  estrela: '<path d="m12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9z"/>',
  estrelacheia: '<path d="m12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9z" fill="currentColor"/>',
  marca: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.6"/>',
  midia: '<rect x="3" y="4" width="18" height="16" rx="1"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  banco: '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><path d="M16.5 13v7M13 16.5h7"/>',
  audio: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  som: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  timeline: '<path d="M3 6h9M8 12h13M3 18h7"/><path d="M15 3v18" opacity=".5"/>',
  foco: '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18"/><path d="m9 15 3-3 3 3"/>',
  editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  reabrir: '<path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.5"/><path d="M4 3.5v5h5"/>',
  enviar: '<path d="M12 19.5V5"/><path d="m5.5 11 6.5-6.5 6.5 6.5"/>',
  marcar: '<path d="M12 3v18"/><path d="M12 4h7l-2 3 2 3h-7"/>',
  claude: '<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>',
  olho: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  olhooff: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/>',
  ajuda: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7"/><path d="M12 17h.01"/>',
  faisca: '<path d="M11 3l1.9 5.6L18.5 10.5l-5.6 1.9L11 18l-1.9-5.6L3.5 10.5l5.6-1.9z"/><path d="M19 15v4M17 17h4"/>',
  pessoa: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  lua: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  sino: '<path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  filme: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="m10 9 5 3-5 3z"/>',
  imagem: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5-11 11"/>',
  // ferramenta Seleção do canvas de Design (V): seta de mouse
  cursor: '<path d="M4.04 4.69a.5.5 0 0 1 .65-.65l16 6.5a.5.5 0 0 1-.06.95l-6.12 1.58a2 2 0 0 0-1.44 1.44l-1.58 6.12a.5.5 0 0 1-.95.06z" fill="currentColor"/>',
  // ferramenta Mão do canvas de Design (H): deslizar o canvas
  mao: '<path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  no: '<circle cx="7" cy="12" r="3"/><circle cx="17" cy="7" r="3"/><circle cx="17" cy="17" r="3"/><path d="m10 12 4-5M10 12l4 5"/>',
  // T dentro de um quadro tracejado (nó de texto, na barra lateral e no título do nó)
  texto: '<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 2.5"/><path d="M8.5 8.5h7M12 8.5v7"/>',
  // nó de título: só um "T" grande (sem o box tracejado do nó de texto, p/ não confundir)
  titulo: '<path d="M5 6h14M12 6v12"/>',
  // nó de texto corrido: linhas de parágrafo soltas (sem o box tracejado do nó de texto)
  corrido: '<path d="M4 6h16M4 11h16M4 16h10"/>',
  saida1: '<rect x="3" y="5" width="12" height="14" rx="2"/><path d="M11 12h10"/><path d="m18 9 3 3-3 3"/>',
  // bilhete com a ponta dobrada (nó de nota: lembrete solto, não liga em nada)
  nota: '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4"/><path d="M8.5 11h7M8.5 15h5"/>',
  casa: '<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  saidaN: '<rect x="3" y="6" width="13" height="13" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v11"/>',
  desfazer: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-5"/>',
  refazer: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h5"/>',
  novo: '<path d="M12 5v14M5 12h14"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  receita: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  aviso: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  montagem: '<path d="M4 9h16v11H4z"/><path d="m4 9 1.5-5h14L18 9"/><path d="m9.5 4-1.5 5M14.5 4 13 9"/>',
  trava: '<rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  versao: '<path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><rect x="4" y="15" width="16" height="6" rx="1"/>',
  inserir: '<path d="M3 17h18M3 21h18"/><path d="M12 3v10"/><path d="m8 9 4 4 4-4"/>',
  // rabisco na prévia: caneta, seta, círculo, retângulo
  rabisco: '<path d="M3 17c3-4 5 2 8-2s4-8 7-6"/><path d="M14.5 19.5 20 14l-2-2-5.5 5.5L12 20z"/>',
  caneta: '<path d="M4 20c4-1 4-6 8-7s5-5 8-9"/>',
  seta: '<path d="M5 19 19 5"/><path d="M10 5h9v9"/>',
  circulo: '<ellipse cx="12" cy="12" rx="9" ry="7"/>',
  retangulo: '<rect x="4" y="6" width="16" height="12" rx="1"/>',
  teclado: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/>',
  tocarTras: '<path d="M17 5 7 12l10 7z"/>',
  acelerar: '<path d="M4 6l7 6-7 6zM13 6l7 6-7 6z"/>',
  saltoTras: '<path d="M11 7l-5 5 5 5M18 7l-5 5 5 5"/>',
  saltoFrente: '<path d="M13 7l5 5-5 5M6 7l5 5-5 5"/>',
  aoInicio: '<path d="M6 5v14M18 5l-9 7 9 7z"/>',
  aoFim: '<path d="M18 5v14M6 5l9 7-9 7z"/>',
  colchIni: '<path d="M14 4H8v16h6M12 12h8"/>',
  colchFim: '<path d="M10 4h6v16h-6M4 12h8"/>',
};
// ícone + texto curto (sem texto: só o ícone; a dica fica no title do botão)
const rot = (n, t) => ic(n) + (t ? `<span>${t}</span>` : "");
const ic = (n, cls = "") => `<svg class="ic ic-${n} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ""}</svg>`;
// texto já escapado com símbolo (✔ ✖ ⏳ ✂…) → o ícone da coleção no lugar do símbolo. Símbolo e emoji nunca vão crus para a tela.
const SIMB = { "✔": "ok", "✓": "ok", "✅": "ok", "✖": "x", "✕": "x", "❌": "x", "⚠": "aviso", "ℹ": "info", "⏳": "relogio", "★": "estrelacheia", "✂": "tesoura", "❓": "ajuda", "🔎": "busca", "✎": "editar" };
const simb = (html) => String(html).replace(/(✔|✓|✅|✖|✕|❌|⚠|ℹ|⏳|★|✂|❓|🔎|✎)\uFE0F?/gu, (m, c) => ic(SIMB[c], "simb"));
// Peças de aviso e de tela vazia (19/12/2026, opção B "cartão com ícone", a mesma família das notificações do canto). Regra: regras/interface.md
// tom: "" atenção (laranja), "erro", "ok", "info" ou "claude" (Claude trabalhando: roxo, pulsando). titulo = o que houve; texto = o que fazer. Os dois são HTML: passe esc() no que vier de fora.
const avisoUi = (tom, titulo, texto = "", acoes = "") => `<div class="cfg-alerta ${tom}" role="${tom === "erro" ? "alert" : "status"}"><span class="al-ic">${ic({ erro: "x", ok: "ok", info: "info", claude: "relogio" }[tom] || "aviso")}</span><div class="al-tx">${titulo ? `<b>${titulo}</b>` : ""}${texto ? `<div>${texto}</div>` : ""}</div>${acoes ? `<div class="al-bt">${acoes}</div>` : ""}</div>`;
// cls: "mini" (deitada, dentro de um bloco) ou "solto" (sem cartão: painel estreito, player, chat)
const vazioUi = (icone, titulo, texto = "", acoes = "", cls = "") => `<div class="empty vz ${cls}"><span class="vz-ic">${ic(icone)}</span><div class="vz-tx"><b>${titulo}</b>${texto ? `<p>${texto}</p>` : ""}</div>${acoes ? `<div class="vz-bt">${acoes}</div>` : ""}</div>`;
// busca sem resultado: o botão limpa o campo e os filtros da própria tela (seletores em "alvos")
const vazioBusca = (titulo, alvos = "", texto = "Tente outra palavra.") => vazioUi("busca", titulo, texto, alvos ? `<button type="button" class="bt-m" data-vz-limpar="${alvos}">Limpar busca e filtros</button>` : "");
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-vz-limpar]"); if (!b) return;
  for (const alvo of b.dataset.vzLimpar.split(",")) {
    const el = document.querySelector(alvo.trim()); if (!el) continue;
    if (!el.matches("input")) el.click();
    else if (el.value) { el.value = ""; el.dispatchEvent(new Event("input", { bubbles: true })); }
  }
});
