// EditClau - Criado por Mateus Silva, 2026
// Núcleo da leitura de faixas: a MESMA regra usada para exportar faixas (exportar.js), para a timeline da revisão
// (faixas.js) e para a checagem de áudio (audiocheck.js). Antes cada um tinha sua cópia e elas divergiram — p.ex.
// o audiocheck classificava o som só pelo nome do arquivo e ignorava o data-faixa, então um som data-faixa="trilha"
// com nome de voz era medido como voz. Aqui há uma fonte só; cada arquivo importa o que usa.
//
// catSom(tag, src, id): voz | trilha | sfx. Respeita data-faixa (e apelidos); sem marca, decide pelo nome do arquivo/id.
// ehAlpha(src, id): o <video> é recorte (tem transparência) e não filmagem.
// arvore(html): árvore simples de elementos (quem contém quem), com ini/fimTag (posição no texto) para quem reescreve o HTML.
// normFaixa / ALIAS: normaliza a marca de faixa e seus apelidos. attr / num: ler atributo e número de uma tag.

const fs = require("fs");
const path = require("path");

// marca de faixa e apelidos aceitos no data-faixa
const ALIAS = { fundo: "fundos", grafico: "graficos", "gráfico": "graficos", "gráficos": "graficos", animacao: "graficos", animacoes: "graficos", "animação": "graficos", "animações": "graficos",
  texto: "textos", legenda: "legendas", legendas: "legendas", caption: "legendas", captions: "legendas", efeito: "efeitos", transicao: "efeitos", transicoes: "efeitos", "transição": "efeitos", "transições": "efeitos", overlay: "efeitos",
  recorte: "recortes", sfx: "sfx", efeitos_sonoros: "sfx", musica: "trilha", "música": "trilha", fala: "voz", narracao: "voz", "narração": "voz" };
const normFaixa = (v) => { if (!v) return null; const k = v.trim().toLowerCase(); return ALIAS[k] || k; };

const attr = (tag, n) => { const m = tag.match(new RegExp(`\\s${n}\\s*=\\s*"([^"]*)"`)); return m ? m[1] : null; };
const num = (v, d = 0) => (v == null || v === "" || isNaN(+v) ? d : +v);

// .mov/.webm sozinhos NÃO bastam: o material que volta do Premiere/CapCut costuma ser .mov sem transparência (é filmagem, não recorte).
// Com a pasta do projeto, olha o arquivo de verdade (formato de pixel com alfa, ou alpha_mode do webm); sem poder olhar, vale a extensão, como antes.
const _alfa = new Map();
function temAlfaReal(src, dir) {
  if (!dir || !src) return null;
  let f = path.resolve(dir, src); if (!fs.existsSync(f)) { try { f = path.resolve(dir, decodeURI(src)); } catch {} }
  let st; try { st = fs.statSync(f); } catch { return null; }
  const k = f + "|" + st.mtimeMs + "|" + st.size; if (_alfa.has(k)) return _alfa.get(k);
  let r = null;
  try {
    const o = require("child_process").spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=pix_fmt:stream_tags", "-of", "json", f], { encoding: "utf8", timeout: 20000 });
    const s = JSON.parse(o.stdout || "{}").streams?.[0];
    if (s) r = /^(yuva|rgba|bgra|argb|abgr|gbrap|ya\d|ayuv)/i.test(s.pix_fmt || "") || Object.entries(s.tags || {}).some(([a, b]) => /alpha_mode/i.test(a) && String(b) === "1");
  } catch {}
  _alfa.set(k, r); return r;
}
const ehAlpha = (src, id, dir) => {
  if (/recorte|alpha|cutout|matte/i.test((src || "") + " " + (id || ""))) return true;
  if (!/\.(webm|mov)$/i.test(src || "")) return false;
  const r = temAlfaReal(src, dir); return r == null ? true : r;
};

// categoria do som: data-faixa manda (voz/trilha/sfx); sem ela, pelo nome do arquivo e do id
const catSom = (tag, src, id) => {
  const f = normFaixa(attr(tag, "data-faixa"));
  if (["voz", "trilha", "sfx"].includes(f)) return f;
  return /trilha|music|musica|música|bgm|soundtrack/i.test(src + " " + id) ? "trilha"
    : /\/sfx\/|sfx|whoosh|click|clk|impact|impacto|golpe|swoosh|pop|riser|^wh\d|^imp\d/i.test(src + " " + id) ? "sfx" : "voz";
};

// árvore simples de elementos (o suficiente para saber quem contém quem); ini/fimTag = onde a tag começa/termina no texto
const VAZIOS = new Set(["img", "br", "hr", "input", "meta", "link", "source", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "stop", "use", "image",
  "feturbulence", "fecolormatrix", "feblend", "fegaussianblur", "feoffset", "femerge", "femergenode", "fedisplacementmap", "fecomposite", "feflood"]);
function arvore(html) {
  const re = /<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>|<\/?([a-zA-Z][\w-]*)\b[^>]*?\/?>/g;
  const raiz = { filhos: [], pai: null }, pilha = [raiz], nos = [];
  let m;
  while ((m = re.exec(html))) {
    if (m[1] || m[0].startsWith("<!--")) continue;
    const nome = m[2].toLowerCase();
    if (m[0].startsWith("</")) { for (let i = pilha.length - 1; i > 0; i--) if (pilha[i].nome === nome) { pilha.length = i; break; } continue; }
    if (nome === "template") continue;
    const pai = pilha[pilha.length - 1];
    // texto do próprio elemento (o que vem logo depois da tag de abertura, antes da próxima tag): diz se ele é um texto
    const prox = html.indexOf("<", m.index + m[0].length);
    const texto = html.slice(m.index + m[0].length, prox < 0 ? undefined : prox).replace(/&nbsp;|\s+/g, " ").trim();
    const no = { ini: m.index, fimTag: m.index + m[0].length, tag: m[0], nome, pai, filhos: [], texto };
    pai.filhos.push(no); nos.push(no);
    if (!VAZIOS.has(nome) && !m[0].endsWith("/>")) pilha.push(no);
  }
  return nos;
}

// Faixa de um elemento que NÃO é vídeo. A marca própria (data-faixa) sempre vale. Sem marca própria ele herda a do ancestral
// marcado mais próximo, MAS, se herdou "graficos" (ou nada), ele só fica nessa faixa quando é mesmo arte: um elemento com
// texto próprio vira "textos" e um com cara de efeito (glitch, flash, grão, vinheta, overlay, transição…) vira "efeitos".
// Assim o texto de dentro de um card de animação e o brilho dentro de uma animação saem nas faixas deles, não misturados.
const RE_EFEITO = /(^|[\s_-])(glitch|flash|grain|grao|grão|noise|ruido|ruído|vinheta|vignette|scanlines?|overlay|leak|transicao|transição|transition|wipe|shake|escurec\w*)($|[\s_-])/i;
// Legenda em faixa própria (23/11/2026, pedido do editor): a legenda (fala transcrita) sai separada dos outros textos.
// É legenda o que está num elemento (ou dentro de um) com data-faixa="legenda(s)"/"caption(s)", data-track-kind="captions",
// ou id/data-composition-id "legendas"/"captions"/"subtitles" (ou classe "legenda(s)"). Dentro dele, texto, gráfico e o sem
// marca viram "legendas" (a pílula de fundo vai junto); efeito e vídeo continuam nas faixas deles.
const RE_LEGENDA = /(^|[\s_-])(legendas?|captions?|subtitles?)($|[\s_-])/i;
const tagLegenda = (tag) => normFaixa(attr(tag, "data-faixa")) === "legendas" || attr(tag, "data-track-kind") === "captions"
  || RE_LEGENDA.test(`${attr(tag, "id") || ""} ${attr(tag, "data-composition-id") || ""}`) || /(^|\s)legendas?(\s|$)/i.test(attr(tag, "class") || "");
const dentroDeLegenda = (no) => { for (let n = no; n && n.tag; n = n.pai) if (tagLegenda(n.tag)) return true; return false; };
const comoLegenda = (f, no) => (["textos", "graficos", "textos-graficos", "legendas"].includes(f) && dentroDeLegenda(no) ? "legendas" : f);
function faixaEfetiva(no, padrao) { return comoLegenda(faixaEfetivaBase(no, padrao), no); }
function faixaEfetivaBase(no, padrao = "textos-graficos") {
  let herdada = null, propria = false;
  for (let n = no; n && n.tag; n = n.pai) { const f = normFaixa(attr(n.tag, "data-faixa")); if (f) { herdada = f; propria = n === no; break; } }
  if (!herdada) herdada = padrao;
  if (!propria && (herdada === "graficos" || herdada === "textos-graficos")) {
    if (no.texto || no.nome === "text" || no.nome === "tspan") return "textos";
    if (RE_EFEITO.test((attr(no.tag, "class") || "") + " " + (attr(no.tag, "id") || ""))) return "efeitos";
  }
  return herdada;
}

// Pasta ENTREGA do projeto — exclusiva das entregas, e a MESMA para tudo: o MP4 final (exportado pelo Claude) na
// raiz dela e as faixas em "Faixas Premiere" / "Faixas CapCut". A regra mora só aqui (ficava duplicada no
// exportar.js e no servidor, e divergia): usa a "Entrega" AO LADO da pasta do projeto quando ela já existe (peça
// com várias composições, ex.: <peça>/Entrega + <peça>/card-final, como nos projetos pessoais); senão, "Entrega"
// DENTRO da pasta do projeto, criada por quem grava. Nunca mais cai em "exportar/".
// Exceção: um TRECHO isolado (tem TRECHO.json) entrega sempre na Entrega DELE, nunca na do vídeo inteiro — o trecho
// é entregue sozinho (regra "Trecho isolado") e as duas entregas têm as mesmas subpastas ("Faixas Premiere"), que
// se misturariam. Vale para o trecho na raiz do projeto e para o layout trechos/<nome>/.
// Projeto em subpasta (10/12/2026): numa pasta que é do editor, o projeto mora em <pasta>/EditClau (meta.json "subpasta": true)
// e a "casa" é a pasta de cima: dela vêm o nome, as gravações e a Entrega. Projeto antigo: a casa é a própria pasta.
// O board também mora em subpasta (17/12/2026). Os outros dois nomes valem quando "EditClau" já está ocupada: board numa
// pasta que já tem vídeo vai para "EditClau Board"; vídeo numa pasta que já tem board vai para "EditClau Vídeo".
const SUBPASTA = "EditClau", SUBPASTA_BOARD = "EditClau Board", SUBPASTA_VIDEO = "EditClau Vídeo";
const casaDoProjeto = (dir) => {
  if (![SUBPASTA, SUBPASTA_BOARD, SUBPASTA_VIDEO].includes(path.basename(dir))) return dir;
  try { return JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8")).subpasta === true ? path.dirname(dir) : dir; } catch { return dir; }
};
const pastaEntrega = (dir) => {
  const casa = casaDoProjeto(dir);
  if (casa !== dir) return path.join(casa, "Entrega");
  if (!fs.existsSync(path.join(dir, "TRECHO.json"))) {
    const irma = path.join(path.dirname(dir), "Entrega");
    try { if (fs.statSync(irma).isDirectory()) return irma; } catch {}
  }
  return path.join(dir, "Entrega");
};

module.exports = { faixaEfetiva, comoLegenda, tagLegenda, ALIAS, normFaixa, attr, num, ehAlpha, catSom, VAZIOS, arvore, pastaEntrega, SUBPASTA, SUBPASTA_BOARD, SUBPASTA_VIDEO, casaDoProjeto };
