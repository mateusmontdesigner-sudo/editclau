/* Guias na prévia da Revisão (18/12/2026): o que cada rede cobre (Reels, Stories, TikTok, Shorts, YouTube), recortes e linhas de
   composição, desenhados por cima do player. É só tela: não entra em quadro de nota, render nem exportação. O formato sai das
   medidas do próprio vídeo; a escolha fica neste navegador (rv-guias). Os números por rede são aproximados. */
(() => {
const P = {
  coracao: "M12 20s-7.5-4.6-9-9.2C2 7.6 4 5 7 5c2 0 3.6 1.1 5 3 1.400-1.900 3-3 5-3 3 0 5 2.6 4 5.800C19.500 15.400 12 20 12 20Z",
  balao: "M12 3.500c5 0 9 3.500 9 8s-4 8-9 8c-1.300 0-2.600-.2-3.700-.7L3 20.500l1.600-4.200C3.600 15 3 13.300 3 11.500c0-4.500 4-8 9-8Z",
  aviao: "M21.500 3 2.500 10.500l7.500 3 3 7.500L21.500 3ZM10 13.500 21.500 3",
  marcador: "M6 3h12v18l-6-4.500L6 21Z",
  mais: "M5 12h.01M12 12h.01M19 12h.01",
  like: "M7 11v9H3v-9zM7 11l4-8c2 0 3 1.200 2.600 3L13 9h6c1.300 0 2.200 1.200 1.900 2.400l-1.700 7c-.2.900-1 1.600-2 1.600H7",
  dislike: "M7 13V4H3v9zM7 13l4 8c2 0 3-1.200 2.600-3L13 15h6c1.300 0 2.200-1.200 1.900-2.400l-1.700-7c-.2-.9-1-1.600-2-1.600H7",
  remix: "M4 7h11l-3-3M20 17H9l3 3",
  camera: "M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400",
  lupa: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13ZM15.500 15.500 21 21",
  disco: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4",
  play: "M7 5l12 7-12 7z",
  som: "M4 9.500h3.500L12 5.500v13l-4.500-4H4zM15.500 9a4.200 4.200 0 0 1 0 6",
  engrenagem: "M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7ZM12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2 2M16.700 16.700l2 2M18.700 5.300l-2 2M7.300 16.700l-2 2",
  cheia: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  grade: "M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18",
  // marcas do menu (desenhos genéricos, não os logotipos)
  mReels: "M4 4h16v16H4zM4 9h16M9 4l3 5M14 4l3 5M10 12.500l5 2.800-5 2.800z",
  mStories: "M12 3a9 9 0 1 1-6.400 2.700M12 8v8M8 12h8",
  mTiktok: "M10 10.500a5 5 0 1 0 5 5V3.500c.6 2.6 2.4 4.200 5 4.500",
  mShorts: "M14.500 3 7 7.300c-2.700 1.600-2.400 5 .2 6l1.300.5-1.600.9c-2.700 1.600-2 5.400.7 6 1 .3 1.700 0 2.900-.7L18 15.700c2.700-1.600 2.400-5-.2-6l-1.300-.5 1.600-.9c2.700-1.6 1.600-6.800-3.600-5.300ZM10 9l5 3-5 3z",
  mYoutube: "M3 6h18v12H3zM10 9l5 3-5 3z",
  mAnuncio: "M4 10v4l11 5V5zM15 9h3a3 3 0 0 1 0 6h-3M6 14l1.500 6h3L9 15",
  mCapa: "M4 3h16v18H4zM4 8h16M4 16h16",
  mRecorte: "M7 2v15h15M2 7h15v15",
  mUniversal: "M12 3 4 6v6c0 5 3.500 8 8 9 4.500-1 8-4 8-9V6zM8.500 12l2.500 2.500 4.500-5",
  mLimpo: "M5 5l14 14M19 5 5 19",
};
const gic = (n, x, y, s, cheio) => `<g transform="translate(${x - s / 2} ${y - s / 2}) scale(${s / 24})" fill="${cheio ? "#fff" : "none"}" stroke="#fff" stroke-width="${cheio ? .8 : 1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${P[n]}"/></g>`;
const txt = (x, y, t, s = 34, o = {}) => `<text x="${x}" y="${y}" font-family="Segoe UI, sans-serif" font-size="${s}" font-weight="${o.p || 600}" fill="${o.cor || "#fff"}" text-anchor="${o.a || "start"}" opacity="${o.o || 1}">${t}</text>`;
const ret = (x, y, w, h, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx || 0}" fill="${o.fill || "none"}" stroke="${o.stroke || "none"}" stroke-width="${o.sw || 0}" ${o.dash ? `stroke-dasharray="${o.dash}"` : ""} opacity="${o.o ?? 1}"/>`;
const selo = (cx, y, t, s = 30) => { const w = t.length * s * .56 + s * 1.4; return ret(cx - w / 2, y, w, s * 1.7, { rx: s, fill: "#06102acc", stroke: "#3fd6c4", sw: 2 }) + txt(cx, y + s * 1.16, t, s, { a: "middle", cor: "#bff5ee" }); };
const moldura = (x, y, w, h, o) => ret(x, y, w, h, { stroke: "#000", sw: o.sw + 5, dash: o.dash, o: .45 }) + ret(x, y, w, h, { stroke: "#3fd6c4", ...o });
const fora = (W, H, x, y, w, h, alfa) => `<path d="M0 0H${W}V${H}H0Z M${x} ${y}H${x + w}V${y + h}H${x}Z" fill="rgba(5,9,24,${alfa})" fill-rule="evenodd"/>`;

// ---------------------------------------------------------------- interfaces simuladas
const coluna = (itens, x = 1010) => itens.map(([n, rot, y, cheio]) => gic(n, x, y, 76, cheio) + (rot ? txt(x, y + 74, rot, 28, { a: "middle" }) : "")).join("");
const rodape = (perfil, linhas, musica, y) =>
  `<circle cx="100" cy="${y}" r="40" fill="#ffffff55" stroke="#fff" stroke-width="4"/>` + txt(160, y + 13, perfil, 36, { p: 700 }) +
  ret(160 + perfil.length * 19 + 24, y - 30, 150, 60, { rx: 12, stroke: "#fff", sw: 3 }) + txt(160 + perfil.length * 19 + 99, y + 10, "Seguir", 30, { a: "middle" }) +
  linhas.map((l, i) => txt(60, y + 96 + i * 48, l, 34, { p: 400 })).join("") + txt(60, y + 96 + linhas.length * 48 + 12, "♫ " + musica, 30, { p: 400, o: .9 });
const sombra = (H, t, b, W = 1080) => `<defs><linearGradient id="gu-gt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient><linearGradient id="gu-gb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".65"/></linearGradient></defs>` +
  (t ? `<rect width="${W}" height="${t}" fill="url(#gu-gt)"/>` : "") + (b ? `<rect y="${H - b}" width="${W}" height="${b}" fill="url(#gu-gb)"/>` : "");

const UI = {
  reels: () => sombra(1920, 300, 620) + txt(60, 160, "Reels", 54, { p: 700 }) + gic("camera", 1000, 142, 70) +
    coluna([["coracao", "12 mil", 1040], ["balao", "248", 1190], ["aviao", "96", 1340], ["marcador", "", 1470], ["mais", "", 1580], ["disco", "", 1710]]) +
    rodape("seu_perfil", ["Legenda do post que ocupa duas", "linhas na tela… mais"], "áudio original", 1600),
  stories: () => sombra(1920, 320, 380) + [0, 1, 2].map((i) => ret(36 + i * 340, 60, 326, 8, { rx: 4, fill: i ? "#ffffff66" : "#fff" })).join("") +
    `<circle cx="90" cy="150" r="42" fill="#ffffff55" stroke="#fff" stroke-width="4"/>` + txt(150, 163, "seu_perfil   2 h", 36) + gic("mais", 920, 150, 60) + txt(1010, 170, "✕", 58, { a: "middle", p: 400 }) +
    ret(40, 1750, 780, 100, { rx: 50, stroke: "#fff", sw: 3 }) + txt(90, 1813, "Enviar mensagem", 36, { p: 400 }) + gic("coracao", 900, 1800, 70) + gic("aviao", 1010, 1800, 70),
  tiktok: () => sombra(1920, 260, 720) + txt(500, 150, "Seguindo", 40, { a: "end", o: .65 }) + txt(540, 150, "|", 34, { a: "middle", o: .4 }) + txt(580, 150, "Para você", 40, { p: 700 }) + ret(645, 170, 60, 6, { rx: 3, fill: "#fff" }) + gic("lupa", 1010, 138, 60) +
    `<circle cx="1005" cy="900" r="52" fill="#ffffff55" stroke="#fff" stroke-width="4"/><circle cx="1005" cy="952" r="22" fill="#2f7bff"/>` + txt(1005, 964, "+", 36, { a: "middle" }) +
    coluna([["coracao", "34,1 mil", 1070, true], ["balao", "512", 1230, true], ["marcador", "1.204", 1390, true], ["aviao", "388", 1550, true], ["disco", "", 1730]], 1005) +
    txt(60, 1440, "@seu_perfil", 40, { p: 700 }) + ["Legenda longa do TikTok costuma subir", "bastante e passa fácil de três linhas,", "cobrindo o terço de baixo do vídeo", "#hashtag #hashtag… mais"].map((l, i) => txt(60, 1500 + i * 52, l, 36, { p: 400 })).join("") + txt(60, 1730, "♫ som original · seu_perfil", 32, { p: 400 }) +
    ret(0, 1808, 1080, 112, { fill: "#000c" }) + ["Início", "Amigos", "+", "Caixa", "Perfil"].map((t, i) => txt(108 + i * 216, 1880, t, t === "+" ? 60 : 30, { a: "middle" })).join(""),
  shorts: () => sombra(1920, 260, 560) + txt(60, 150, "Shorts", 52, { p: 700 }) + gic("lupa", 900, 132, 60) + gic("mais", 1010, 132, 60) +
    coluna([["like", "8,4 mil", 950], ["dislike", "Não gostei", 1100], ["balao", "203", 1250], ["aviao", "Enviar", 1400], ["remix", "Remix", 1550], ["disco", "", 1710]], 995) +
    `<circle cx="100" cy="1580" r="40" fill="#ffffff55" stroke="#fff" stroke-width="4"/>` + txt(160, 1593, "@seu_canal", 36, { p: 700 }) + ret(385, 1550, 190, 62, { rx: 31, fill: "#fff" }) + txt(480, 1592, "Inscrever-se", 28, { a: "middle", cor: "#111" }) +
    txt(60, 1680, "Título do Short que pode ter", 36, { p: 400 }) + txt(60, 1728, "duas linhas de texto", 36, { p: 400 }) +
    ret(0, 1808, 1080, 112, { fill: "#000c" }) + ["Início", "Shorts", "+", "Inscrições", "Você"].map((t, i) => txt(108 + i * 216, 1880, t, t === "+" ? 60 : 30, { a: "middle" })).join(""),
  yt: () => sombra(1080, 170, 250, 1920) + txt(48, 78, "Título do vídeo no YouTube", 38) + `<circle cx="1850" cy="66" r="30" fill="#0008" stroke="#fff" stroke-width="3"/>` + txt(1850, 80, "i", 40, { a: "middle" }) +
    ret(48, 948, 1824, 10, { rx: 5, fill: "#ffffff55" }) + ret(48, 948, 640, 10, { rx: 5, fill: "#fff" }) + `<circle cx="688" cy="953" r="16" fill="#fff"/>` +
    gic("play", 74, 1020, 48, true) + gic("som", 162, 1020, 50) + txt(216, 1033, "3:12 / 9:04", 32, { p: 400 }) + gic("engrenagem", 1756, 1020, 48) + gic("cheia", 1846, 1020, 46) +
    ret(1690, 860, 180, 62, { rx: 8, fill: "#0007", stroke: "#fff", sw: 2 }) + txt(1780, 902, "sua marca", 28, { a: "middle" }),
  telafinal: () => `<rect width="1920" height="1080" fill="#05091855"/>` + [[115, "Vídeo sugerido"], [1190, "Último envio"]].map(([x, t]) => ret(x, 560, 614, 345, { rx: 14, fill: "#06102acc", stroke: "#fff", sw: 4 }) + gic("play", x + 307, 705, 90) + txt(x + 307, 820, t, 34, { a: "middle" })).join("") +
    `<circle cx="960" cy="732" r="150" fill="#06102acc" stroke="#fff" stroke-width="4"/>` + txt(960, 746, "Inscrever-se", 36, { a: "middle" }) + selo(960, 70, "tela final: últimos 5 a 20 s do vídeo", 32) +
    ret(115, 180, 1690, 300, { rx: 16, stroke: "#3fd6c4", sw: 4, dash: "18 14" }) + txt(960, 345, "espaço livre para a chamada", 40, { a: "middle", cor: "#bff5ee" }),
  thumb: () => ret(1632, 918, 250, 118, { rx: 14, fill: "#000d" }) + txt(1757, 1000, "12:34", 72, { a: "middle", p: 700 }),
};

const PRESETS = [
  { id: "reels", curto: "Reels", g: "v", nome: "Instagram Reels", ic: "mReels", safe: [100, 250, 930, 1580], ui: "reels", zonas: ["nome e câmera", "legenda, perfil e música", "botões"], nota: "Topo 250 px, base 340 px, botões à direita. É a regra que a conferência de qualidade já usa (texto entre y 250 e 1580)." },
  { id: "stories", curto: "Stories", g: "v", nome: "Instagram Stories", ic: "mStories", safe: [65, 250, 1015, 1580], ui: "stories", zonas: ["barras e perfil", "caixa de resposta", ""], nota: "Topo 250 px (barras de progresso e perfil), base 340 px (resposta)." },
  { id: "tiktok", curto: "TikTok", g: "v", nome: "TikTok", ic: "mTiktok", safe: [65, 190, 930, 1380], ui: "tiktok", zonas: ["abas e busca", "legenda longa e menu", "botões"], nota: "Base de até 540 px com legenda longa; direita 150 px. Medições de mercado." },
  { id: "shorts", curto: "Shorts", g: "v", nome: "YouTube Shorts", ic: "mShorts", safe: [60, 200, 910, 1500], ui: "shorts", zonas: ["busca e menu", "canal, título e menu", "botões"], nota: "Aproximado: topo 200, base 420, direita 170 px. As fontes divergem bastante nesta rede." },
  { id: "todas", curto: "3 redes", g: "v", nome: "Reels + TikTok + Shorts", ic: "mTres", safe: [100, 250, 910, 1380], zonas: ["topo de qualquer rede", "base do TikTok (a maior)", "botões"], nota: "Para postar o mesmo vídeo nas três: o que está dentro da moldura aparece no Reels, no TikTok e no Shorts." },
  { id: "anuncio", curto: "Anúncio", g: "v", nome: "Anúncio em Reels", ic: "mAnuncio", safe: [65, 269, 1015, 1248], zonas: ["14% do topo", "35% de baixo (botão do anúncio)", ""], nota: "Recomendação da Meta para anúncio: 14% em cima, 35% embaixo, 6% nos lados." },
  { id: "capa", curto: "Capa", g: "v", nome: "Capa e recortes do Instagram", ic: "mCapa", recortes: [[0, 240, 1080, 1440, "perfil 3:4"], [0, 285, 1080, 1350, "feed 4:5"]], nota: "Onde o Reel é cortado na grade do perfil (3:4) e no feed (4:5): título de capa dentro." },
  { id: "feed", curto: "Feed 4:5", g: "f", nome: "Feed 4:5", ic: "mInsta", recortes: [[34, 0, 1012, 1350, "perfil 3:4"]], safe: [100, 100, 980, 1250], nota: "Vídeo de feed 1080×1350: margem de 100 px e o corte lateral da grade do perfil." },
  { id: "yt", curto: "Player", g: "h", nome: "YouTube (player)", ic: "mYoutube", safe: [96, 130, 1824, 890], ui: "yt", zonas: ["título e cartão", "barra e controles", ""], nota: "O que os controles cobrem quando o mouse está em cima ou o vídeo está pausado." },
  { id: "telafinal", curto: "Tela final", g: "h", nome: "YouTube: tela final", ic: "mYtFinal", ui: "telafinal", soUi: true, nota: "Modelo de disposição para os últimos 20 s: deixe o fundo limpo onde entram os vídeos e o botão." },
  { id: "thumb", curto: "Miniatura", g: "h", nome: "YouTube: miniatura", ic: "mYtMini", ui: "thumb", safe: [96, 54, 1824, 1026], cantos: [[1632, 918, 288, 162]], nota: "O canto de baixo à direita leva a duração do vídeo: nada importante ali." },
  { id: "margens", curto: "Margens", g: "h", nome: "Margens de TV e aula", ic: "mUniversal", margens: true, nota: "Ação 3,5% (linha de fora) e título 5% (linha de dentro), padrão de transmissão." },
  { id: "recortes", curto: "Recortes", g: "h", nome: "Recorte para vertical", ic: "mRecorte", recortes: [[656, 0, 607, 1080, "9:16"], [528, 0, 864, 1080, "4:5"], [420, 0, 1080, 1080, "1:1"]], nota: "O que sobra se o 16:9 virar Reels, feed ou quadrado." },
];
function composicao(p, sel) {
  const { w, h } = p, l = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-opacity=".4" stroke-width="5"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fff" stroke-width="2.200"/>`;
  let s = "";
  if (sel.has("tercos")) s += l(w / 3, 0, w / 3, h) + l(2 * w / 3, 0, 2 * w / 3, h) + l(0, h / 3, w, h / 3) + l(0, 2 * h / 3, w, 2 * h / 3);
  if (sel.has("centro")) s += l(w / 2, 0, w / 2, h) + l(0, h / 2, w, h / 2);
  if (sel.has("aurea")) s += l(w * .382, 0, w * .382, h) + l(w * .618, 0, w * .618, h) + l(0, h * .382, w, h * .382) + l(0, h * .618, w, h * .618);
  if (sel.has("diagonais")) s += l(0, 0, w, h) + l(w, 0, 0, h);
  if (sel.has("olhos")) s += ret(0, h * .3, w, h * .07, { fill: "#3fd6c4", o: .18 }) + l(0, h * .3, w, h * .3) + l(0, h * .37, w, h * .37) + selo(w / 2, h * .3 - 60, "olhos aqui");
  if (sel.has("margem")) { const m = p.g === "h" ? 100 * h / 1080 : 100; s += ret(m, m, w - 2 * m, h - 2 * m, { stroke: "#6ea8ff", sw: 5, dash: "22 14" }); }
  return s;
}

function guia(p, estilo) {
  if (!p) return "";
  const { w, h } = p; let s = "";
  if (p.recortes) {
    const [x, y, rw, rh] = p.recortes[0];
    s += fora(w, h, x, y, rw, rh, estilo === "linhas" ? 0 : .55);
    p.recortes.forEach(([x, y, rw, rh, nome], i) => {
      s += ret(x + 3, y + 3, rw - 6, rh - 6, { stroke: ["#3fd6c4", "#6ea8ff", "#b79bff"][i], sw: 5, dash: i ? "20 14" : "" });
      s += selo(w / 2, Math.max(...p.recortes.map((r) => r[1])) + 36 + i * 78, nome, 32);
    });
    if (p.safe) { const [a, b, c, d] = p.safe; s += ret(a, b, c - a, d - b, { stroke: "#fff", sw: 3, dash: "10 10" }); }
    return s;
  }
  if (p.margens) return ret(67, 38, 1786, 1004, { stroke: "#fff", sw: 3 }) + ret(96, 54, 1728, 972, { stroke: "#3fd6c4", sw: 4, dash: "18 12" }) + selo(960, 70, "título 5%", 30);
  if (p.soUi) return estilo === "linhas" ? [[115, 560], [1190, 560]].map(([x, y]) => ret(x, y, 614, 345, { stroke: "#3fd6c4", sw: 4, dash: "18 12" })).join("") + `<circle cx="960" cy="732" r="150" fill="none" stroke="#3fd6c4" stroke-width="4" stroke-dasharray="18 12"/>` : UI[p.ui]();
  const [a, b, c, d] = p.safe;
  if (estilo === "interface" && p.ui) return UI[p.ui]() + moldura(a, b, c - a, d - b, { sw: 4, dash: "18 14" });
  if (estilo !== "linhas") {
    s += fora(w, h, a, b, c - a, d - b, .5);
    for (const [x, y, cw, ch] of p.cantos || []) s += ret(x, y, cw, ch, { fill: "#e5484dbb" }) + txt(x + cw / 2, y + ch / 2 + 12, "duração", 36, { a: "middle" });
    const [cima, baixo, lado] = p.zonas || [];
    if (cima) s += txt(w / 2, b / 2 + 12, cima, p.g === "h" ? 32 : 36, { a: "middle", cor: "#dbe4ff" });
    if (baixo) s += txt(w / 2, (d + h) / 2 + 12, baixo, p.g === "h" ? 32 : 36, { a: "middle", cor: "#dbe4ff" });
    if (lado && w - c >= 100) s += `<g transform="rotate(-90 ${(c + w) / 2} ${(b + d) / 2})">${txt((c + w) / 2, (b + d) / 2 + 12, lado, 36, { a: "middle", cor: "#dbe4ff" })}</g>`;
  }
  s += moldura(a, b, c - a, d - b, { sw: 5, dash: estilo === "linhas" ? "18 14" : "" });
  for (const [x, y, cw, ch] of estilo === "linhas" ? p.cantos || [] : []) s += ret(x, y, cw, ch, { stroke: "#e5484d", sw: 4, dash: "14 10" });
  return s;
}

const COMPS = [["tercos", "Terços"], ["centro", "Centro"], ["aurea", "Áurea"], ["diagonais", "Diagonais"], ["olhos", "Linha dos olhos"], ["margem", "Margem 100 px"]];
const ESTILOS = [["interface", "Como no app"], ["zonas", "Zonas cobertas"], ["linhas", "Só linhas"]];
const LIMPO = { id: "limpo", curto: "Composição", nome: "Sem rede", ic: "mLimpo", nota: "Só as linhas de composição." };
const PADRAO = { v: "reels", f: "feed", h: "yt", q: "limpo" };
const FORMATOS = { v: "Vídeo vertical 9:16", f: "Vídeo 4:5", h: "Vídeo horizontal 16:9", q: "Vídeo quadrado" };
const linha = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;
// as redes aparecem com a cara da logo de cada uma (cores próprias), para reconhecer de relance; o selinho diz qual é o uso
const branco = (d) => `<g fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;
const insta = (d) => `<rect x="1" y="1" width="22" height="22" rx="6.5" fill="url(#gu-ig)"/>${branco(d)}`;
const camera = `<rect x="5" y="5" width="14" height="14" rx="4.2"/><circle cx="12" cy="12" r="3.3"/><circle cx="16.1" cy="7.9" r=".5" fill="#fff"/>`;
const reels = `<rect x="4.5" y="4.5" width="15" height="15" rx="4"/><path d="M4.5 9h15M8.8 4.7l2.6 4.3M13.6 4.6l2.6 4.4"/><path d="M10 11.6l5 2.8-5 2.8z" fill="#fff" stroke="none"/>`;
const nota = "M12.53.02C13.84 0 15.14.01 16.44 0c.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z";
const tiktok = `<rect x="1" y="1" width="22" height="22" rx="6.5" fill="#000" stroke="#fff" stroke-opacity=".3"/><g transform="translate(12 12) scale(.62) translate(-12 -12)"><path d="${nota}" fill="#25f4ee" transform="translate(-1.2 .8)"/><path d="${nota}" fill="#fe2c55" transform="translate(1.2 -.8)"/><path d="${nota}" fill="#fff"/></g>`;
const youtube = `<rect x=".5" y="4" width="23" height="16" rx="4.8" fill="#f00"/><path d="M9.7 8.4l6.2 3.6-6.2 3.6z" fill="#fff"/>`;
const shorts = `<path fill="#f00" d="M18.93 9.99l-1.44-.6 1.72-.91c1.35-.72 1.86-2.4 1.13-3.75s-2.4-1.86-3.75-1.13L6.4 9c-1.06.56-1.7 1.68-1.65 2.87.05 1.2.78 2.25 1.88 2.72l1.44.6-1.72.91c-1.35.72-1.86 2.4-1.13 3.75s2.4 1.86 3.75 1.13l10.2-5.41c1.06-.56 1.7-1.68 1.65-2.87-.05-1.2-.78-2.25-1.89-2.71z"/><path d="M9.75 14.96V9.04L15 12z" fill="#fff"/>`;
const selinho = (d) => `<circle cx="18.6" cy="18.6" r="5.9" fill="#2f7bff" stroke="#0e1636" stroke-width="1.1"/>${d}`;
const LOGOS = {
  mInsta: insta(camera), mReels: insta(reels), mStories: insta(`<circle cx="12" cy="12" r="7.3" stroke-dasharray="9.3 2.2"/><path d="M12 8.8v6.4M8.8 12h6.4"/>`),
  mAnuncio: insta(reels) + selinho(`<path d="M15.6 17.7v1.8l1.4.1 4 2v-6l-4 2.1z" fill="#fff"/>`),
  mCapa: insta(camera) + selinho(branco(`<path d="M16 16h5.2v5.2H16zM18.6 16v5.2M16 18.6h5.2" stroke-width=".9"/>`)),
  mTiktok: tiktok, mShorts: shorts, mYoutube: youtube,
  mYtFinal: youtube + selinho(`<path d="M15.4 17h2.6v3.2h-2.6zM19.2 17h2.6v3.2h-2.6z" fill="#fff"/>`),
  mYtMini: youtube + selinho(`<path d="M15.2 21l2.5-3.6 1.6 1.9 1-1.1 1.8 2.8z" fill="#fff"/><circle cx="20.2" cy="16.4" r="1" fill="#fff"/>`),
};
const logo = (d, larg = 24, classe = "") => `<svg class="gu-logo ${classe}" viewBox="0 0 ${larg} 24" aria-hidden="true">${d}</svg>`;
const icone = (n) => n === "mTres" ? logo(`${insta(reels)}<g transform="translate(26)">${tiktok}</g><g transform="translate(52)">${shorts}</g>`, 76, "gu-tres") : LOGOS[n] ? logo(LOGOS[n]) : linha(n);
// o degradê do Instagram é definido uma vez só, num SVG à parte (os ícones repetidos apontam para ele)
const DEGRADE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><radialGradient id="gu-ig" cx="30%" cy="107%" r="150%"><stop offset="0" stop-color="#fdf497"/><stop offset=".05" stop-color="#fdf497"/><stop offset=".45" stop-color="#fd5949"/><stop offset=".6" stop-color="#d6249f"/><stop offset=".9" stop-color="#285aeb"/></radialGradient></defs></svg>`;
let degrade = false;

// a escolha do editor (uma rede por formato; aparência, composição e força valem para todos)
const est = { on: false, v: PADRAO.v, f: PADRAO.f, h: PADRAO.h, q: PADRAO.q, estilo: "interface", comp: [], op: .9 };
try { Object.assign(est, JSON.parse(localStorage.getItem("rv-guias") || "{}")); } catch {}
if (!Array.isArray(est.comp)) est.comp = [];
const guardar = () => { try { localStorage.setItem("rv-guias", JSON.stringify(est)); } catch {} };

// o clique no botão com o menu aberto só fecha: anotado antes de o menu flutuante se fechar sozinho
let menu = null, fecharMenu = null, abertoNoClique = false;
window.addEventListener("pointerdown", () => { abertoNoClique = !!menu?.isConnected; }, true);

function criar({ player, video, botao, aviso }) {
  let camada = null, feito = "";
  if (!degrade) { document.body?.insertAdjacentHTML("beforeend", DEGRADE); degrade = true; }
  const medidas = () => { const v = video(), w = v?.videoWidth, h = v?.videoHeight; if (!w || !h) return null;
    const r = w / h, g = r > 1.2 ? "h" : r >= .9 ? "q" : r >= .7 ? "f" : "v", W = g === "h" ? 1920 : 1080;
    return { g, w: W, h: Math.round(W / r) }; };
  const preset = (g) => PRESETS.find((p) => p.id === est[g] && p.g === g) || LIMPO;

  function pintarBotao() {
    const b = botao(); if (!b) return;
    const g = medidas()?.g, p = g ? preset(g) : null, ligado = est.on && !!p;
    const html = icone(ligado ? p.ic : "grade"); // só o ícone: o nome do guia fica na dica
    if (b.dataset.html !== html) { b.dataset.html = html; b.innerHTML = html; }
    b.classList.toggle("on", ligado);
    b.title = `${ligado ? "Guias: " + p.nome : "Guias de rede social e composição na prévia"}${window.Teclas?.nome("guias") ? ` (${Teclas.nome("guias")} liga e desliga)` : ""}. Só na tela: não entra no vídeo.`;
  }
  function desenhar() {
    pintarBotao();
    if (!camada) return;
    const m = medidas(), p = m && { ...preset(m.g), ...m };
    const chave = !est.on || !p ? "" : [p.id, p.w, p.h, est.estilo, est.comp.join(), est.op].join("|");
    if (chave === feito) return;
    camada.innerHTML = chave ? `<svg viewBox="0 0 ${p.w} ${p.h}"><g opacity="${est.op}">${p.id === "limpo" ? "" : guia(p, est.estilo)}${composicao(p, new Set(est.comp))}</g></svg>` : "";
    feito = chave;
  }
  const mudar = (o) => { Object.assign(est, o); guardar(); desenhar(); };

  // Menu enxuto (opção C do editor, 20/12/2026): as redes em lista e Aparência, Composição e Força em submenus ao lado
  let sub = "";
  function htmlSub(m, p) {
    const op = (attr, ligado, t) => `<button type="button" ${attr} class="${ligado ? "on" : ""}" aria-pressed="${ligado}"><span>${t}</span><i class="gu-ck">${ligado ? ic("ok") : ""}</i></button>`;
    if (sub === "estilo") return ESTILOS.map(([v, t]) => op(`data-estilo="${v}"`, est.estilo === v, t)).join("");
    if (sub === "comp") return COMPS.map(([v, t]) => op(`data-comp="${v}"`, est.comp.includes(v), t)).join("");
    if (sub === "forca") return `<label class="gu-forca"><input type="range" data-op min="30" max="100" value="${Math.round(est.op * 100)}" aria-label="Força da guia"><b>${Math.round(est.op * 100)}%</b></label>`;
    return "";
  }
  function htmlMenu() {
    const m = medidas(), p = preset(m.g);
    const redes = [...PRESETS.filter((x) => x.g === m.g), LIMPO];
    const curto = FORMATOS[m.g].split(" ").pop();
    const ESTILO_T = Object.fromEntries(ESTILOS), tem = p.ui || p.safe || p.recortes;
    const sb = (k, t, v) => `<button type="button" data-sub="${k}" class="gu-sb ${sub === k ? "aberto" : ""}" aria-haspopup="menu"><span>${t}</span><small>${v}</small><i>›</i></button>`;
    return `<div class="gu-topo"><b>Guias</b><small>${curto}</small><button type="button" data-ligar class="gu-liga ${est.on ? "on" : ""}" role="switch" aria-checked="${est.on}" title="Ligar ou desligar as guias (só na tela: não entra no vídeo)" aria-label="Ligar ou desligar as guias"><i></i></button></div>
      <div class="gu-redes">${redes.map((x) => { const on = est.on && x.id === p.id; return `<button type="button" data-rede="${x.id}" class="${on ? "on" : ""}" title="${x.nota}">${icone(x.ic)}<span>${x.nome}</span><i class="gu-ck">${on ? ic("ok") : ""}</i></button>`; }).join("")}</div>
      <div class="gu-sep"></div>
      ${tem ? sb("estilo", "Aparência", ESTILO_T[est.estilo]) : ""}${sb("comp", "Composição", est.comp.length ? est.comp.length + (est.comp.length > 1 ? " ligadas" : " ligada") : "nenhuma")}${sb("forca", "Força", Math.round(est.op * 100) + "%")}
      <div class="gu-flyout" ${sub ? "" : "hidden"}>${htmlSub(m, p)}</div>`;
  }
  function abrirMenu() {
    if (!medidas()) return aviso("Renderize uma prévia primeiro");
    const el = menu = document.createElement("div"); el.className = "ctx-menu gu-menu"; sub = "";
    // à direita do vídeo quando cabe (ele fica à vista enquanto se escolhe); sem espaço, colado no botão, com a borda direita alinhada a ele
    // (nunca do outro lado do vídeo: 21/12/2026, o menu aparecia longe do botão quando o vídeo ocupava a largura toda)
    const posicionar = () => { const r = botao().getBoundingClientRect(), v = player.getBoundingClientRect(), W = el.offsetWidth, H = el.offsetHeight;
      const x = v.right + 10 + W <= innerWidth - 8 ? v.right + 10 : Math.min(r.right - W, innerWidth - W - 8);
      el.style.left = Math.max(8, x) + "px"; const t0 = (document.getElementById("barra-janela")?.offsetHeight || 0) + 8; // não fica embaixo da barra da janela
      el.style.top = Math.max(t0, Math.min(r.top - H - 8 >= t0 ? r.top - H - 8 : r.bottom - H, innerHeight - H - 8)) + "px"; };
    // o submenu abre ao lado da linha; sem espaço à direita, vai para a esquerda
    const alinhar = () => { const f = el.querySelector(".gu-flyout"), b = el.querySelector(".gu-sb.aberto"); if (!f || f.hidden || !b) return;
      const re = el.getBoundingClientRect(); f.classList.toggle("esq", re.right + f.offsetWidth + 6 > innerWidth - 8);
      f.style.top = Math.max(-re.top + 8, b.offsetTop - 4 - (Math.max(0, re.top + b.offsetTop - 4 + f.offsetHeight - (innerHeight - 8)))) + "px"; };
    const refazer = () => { el.innerHTML = htmlMenu(); alinhar(); };
    el.innerHTML = htmlMenu();
    el.addEventListener("pointerover", (e) => { const b = e.target.closest("button"); if (!b || b.closest(".gu-flyout")) return;
      const novo = b.dataset.sub || ""; if (novo === sub) return; sub = novo; refazer(); });
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const d = b.dataset, g = medidas()?.g; if (!g) return;
      if (d.sub) { sub = sub === d.sub ? "" : d.sub; refazer(); return; }
      if (d.ligar !== undefined) mudar({ on: !est.on });
      else if (d.rede) mudar({ on: true, [g]: d.rede });
      else if (d.estilo) mudar({ on: true, estilo: d.estilo });
      else if (d.comp) mudar({ on: true, comp: est.comp.includes(d.comp) ? est.comp.filter((x) => x !== d.comp) : [...est.comp, d.comp] });
      refazer();
    });
    el.addEventListener("input", (e) => { if (e.target.dataset.op === undefined) return; mudar({ on: true, op: e.target.value / 100 });
      e.target.nextElementSibling.textContent = e.target.value + "%"; el.querySelector('[data-sub="forca"] small').textContent = e.target.value + "%"; });
    fecharMenu = Teclas.flutuar(0, 0, el); posicionar();
  }
  return {
    montar() { // o player é refeito a cada mountVideo
      camada?.remove(); feito = "";
      camada = document.createElement("div"); camada.className = "gu-camada"; player.insertBefore(camada, player.querySelector("canvas.rabisco")); // traços do rabisco ficam por cima
      video()?.addEventListener("loadedmetadata", desenhar);
      desenhar();
    },
    desenhar,
    alternar() { if (!medidas()) return aviso("Renderize uma prévia primeiro"); mudar({ on: !est.on }); },
    menu() { if (abertoNoClique) { fecharMenu?.(); return; } abrirMenu(); },
  };
}
window.Guias = { criar };
})();
