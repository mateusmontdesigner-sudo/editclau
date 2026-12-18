// EditClau - Criado por Mateus Silva, 2026
// Exporta um projeto HyperFrames em faixas totalmente separadas, com os cortes sem tratamento de cor,
// pronto para o Premiere (XML que monta a sequência com cada corte e cada som como clipe) ou para o CapCut (arquivos + guia).
// A cor vai junto, sempre separável dos cortes (17/12/2026): efeito ou estilo que mexe na cor sai na "Filmagem com movimentos";
// o tratamento pedido (COR.json) e o LUT (data-lut) vão no Lumetri de cada clipe no Premiere e, no CapCut, que não lê efeito,
// aplicados na "Filmagem com movimentos".
//
// Separação (exportador v4):
//   Imagem: cada corte de filmagem isolado (arquivo próprio, no tempo em que entra) e uma camada com transparência
//           para cada faixa marcada no projeto: Fundos, Gráficos (animações, ícones, cards, imagens), Recortes, Textos e
//           Efeitos (transições, glitch, flashes, grão, vinheta). Mais a "Filmagem montada" só de referência.
//   Som:    Voz, Trilha e Efeitos sonoros em trilhas próprias; no Premiere cada som é um clipe editável. Os cortes trazem o
//           som do próprio bruto e a "Filmagem montada" traz o mix inteiro: o som separado continua sendo a entrega de áudio.
//   CapCut: não importa XML, então a filmagem também sai num arquivo com a duração do vídeo (cada corte já no tempo dele),
//           para tudo entrar em 00:00 alinhado; os cortes isolados vão em "Cortes soltos".
// A faixa de cada elemento vem do atributo data-faixa (ver FAIXAS); o que não tiver marca cai em "Textos e gráficos".
//
// Uso: node exportar.js "<pasta do projeto>" premiere|capcut
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const os = require("os");
const { attr, num, normFaixa, ehAlpha, catSom, arvore, pastaEntrega, casaDoProjeto, faixaEfetiva } = require("./faixas-core"); // fonte única da regra de faixas

const dir = path.resolve(process.argv[2] || process.cwd()).replace(/[\\/]+$/, "");
const editor = (process.argv[3] || "premiere").toLowerCase();
if (!["premiere", "capcut"].includes(editor)) { console.error("Editor deve ser premiere ou capcut"); process.exit(1); }
const log = (s) => console.log(s);
// exportação parcial: --so=id,id (cortes, montada, voz, trilha, sfx e o id de cada camada); sem isso, exporta tudo
const SO = (process.argv.slice(4).find((a) => a.startsWith("--so=")) || "").slice(5);
const SEL = SO ? new Set(SO.split(",").map((x) => x.trim()).filter(Boolean)) : null;
const quer = (id) => !SEL || SEL.has(id);
// formato da entrega no Premiere (09/11/2026): padrão = UMA FAIXA POR TIPO (filmagem: um arquivo por trecho contínuo do bruto, com os planos
// como clipes no XML; voz, trilha e efeitos sonoros: um arquivo cada, com os efeitos soltos numa subpasta). --separado = o formato antigo
// (um arquivo por corte e por som). O CapCut já recebia a filmagem e os sons em arquivos únicos e não muda.
const SEPARADO = process.argv.slice(4).includes("--separado") || !!process.env.EXPORTAR_SEPARADO;
const JUNTAR = (process.argv[3] || "premiere").toLowerCase() === "premiere" && !SEPARADO;
// Movimentos de câmera (13/11/2026, só Premiere, só HTML do Claude): a filmagem sai em DUAS trilhas, uma com os movimentos já aplicados
// (render só de imagem, qualidade alta, a que vale por padrão) e a dos cortes puros com os zooms/deslocamentos como keyframes de
// Scale e Center, para mexer no Premiere. EXPORTAR_SEM_MOVIMENTOS=1 volta ao que era (sem keyframes, referência desligada).
const BAKE = !process.env.EXPORTAR_SEM_MOVIMENTOS; // filmagem com movimentos (Premiere e CapCut)
const MOV = editor === "premiere" && BAKE;        // keyframes nos cortes: só o Premiere lê (XML); o CapCut recebe os cortes sem movimento
// Plano no bruto inteiro (09/12/2026, pedido do editor): <video> com data-bruto (arquivo original, relativo ao projeto) e
// data-bruto-ini (s em que o corte de assets/ começa dentro dele): no Premiere o plano aponta para o original INTEIRO (hardlink,
// sem recodificar), com o in/out no ponto certo, para dar para estender o corte. EXPORTAR_SEM_BRUTO=1 volta às cópias com alça.
const BRUTO_INTEIRO = editor === "premiere" && !process.env.EXPORTAR_SEM_BRUTO;
const GAP_JUNTAR = 3; // s: planos do mesmo bruto separados por até isso no bruto entram no mesmo arquivo
// andamento por faixa para o card do EditClau (uma linha por mudança de estado: fila, rodando, feito, reaproveitado)
const item = (id, nome, estado, extra) => log("@ec-item " + JSON.stringify({ id, nome, estado, ...extra }));
// mesmo número de Chrome em paralelo que a prévia do EditClau (1 por 2 núcleos, até 8; automático com pouca memória)
// Entrega com 1 worker só (17/12/2026): com vários workers do HyperFrames, cada Chrome desenha 1 quadro a cada N e o desfoque
// animado (filter: blur das entradas) sai com o valor do quadro anterior daquele Chrome: a entrada "recomeça" a cada N quadros
// e o elemento desfoca de novo depois de entrar. Medido (num projeto de aula, 6 workers: recomeça a cada 0,2 s; 1 worker: certo, igual ao
// snapshot). Custo medido: ~30% mais lento (15 s de vídeo: 51 s → 66 s).
const WORKERS = "1";
const ler = (f) => fs.readFileSync(f, "utf8");
// --html=edicao.html: exporta a EDIÇÃO do editor (editor de edição do EditClau) em vez do HTML do Claude. Cada <video> com
// data-faixa vira a faixa dela (uma por trilha da edição, nome em data-faixa-nome) e o cache das camadas ganha o prefixo "ed-"
const HTML_ALVO = ((process.argv.slice(4).find((a) => a.startsWith("--html=")) || "").slice(7) || "index.html").replace(/[\\/]/g, "");
const EDICAO = HTML_ALVO !== "index.html";
const indexPath = path.join(dir, HTML_ALVO);
if (!fs.existsSync(indexPath) || !fs.existsSync(path.join(dir, "hyperframes.json"))) {
  console.error("Só projetos HyperFrames por enquanto (não achei index.html + hyperframes.json)."); process.exit(1);
}
const index = ler(indexPath);

// ------------------------------------------------------------ faixas
// ordem = de baixo para cima na timeline
const FAIXAS = [
  { id: "fundos", nome: "Fundos" },
  { id: "graficos", nome: "Gráficos e animações" },
  { id: "textos-graficos", nome: "Textos e gráficos" }, // sem marca (projetos antigos)
  { id: "recortes", nome: "Recortes" },
  { id: "textos", nome: "Textos" },
  { id: "legendas", nome: "Legendas" }, // 23/11/2026: a legenda sai em faixa própria, por cima dos textos
  { id: "efeitos", nome: "Efeitos e transições" },
];
const ROTULO_SEL = Object.fromEntries([...FAIXAS.map((f) => [f.id, f.nome]), ["cortes", "Cortes"], ["montada", "Filmagem montada"], ["voz", "Voz"], ["trilha", "Trilha"], ["sfx", "Efeitos sonoros"], ["vinheta", "Som da abertura e do encerramento"]]);
// ------------------------------------------------------------ leitura do HTML (attr/num/normFaixa vêm do faixas-core)
const rootTag = index.match(/<[a-z]+\b[^>]*data-composition-id="main"[^>]*>/) || index.match(/<[a-z]+\b[^>]*id="root"[^>]*>/);
const TOTAL = num(rootTag && attr(rootTag[0], "data-duration"), 0);
if (!TOTAL) { console.error("Não achei a duração do vídeo (data-duration do root)."); process.exit(1); }
const W = num(rootTag && attr(rootTag[0], "data-width"), 1080), H = num(rootTag && attr(rootTag[0], "data-height"), 1920);
const FPS = num(rootTag && attr(rootTag[0], "data-fps"), 30);

// faixa efetiva de um elemento: a marca dele ou do ancestral mais próximo; vídeo é corte (ou recorte se tiver alfa)
// EXPORTAR_EFEITOS_POR_TIPO=1 (editor de edição): cada tipo de efeito vira uma faixa própria ("efeitos-grao", "efeitos-vinheta"…),
// decidido pelo id/classe do elemento ou do ancestral mais próximo que diga o tipo
const EFEITOS_POR_TIPO = !!process.env.EXPORTAR_EFEITOS_POR_TIPO;
const TIPOS_EFEITO = [["grao", "Grão e ruído", /grain|gr[aã]o|noise|ru[ií]do|film/i], ["vinheta", "Vinheta", /vign|vinheta/i],
  ["glitch", "Glitch", /glitch|rgb|chroma|aberra/i], ["flash", "Flash e luz", /flash|leak|light|luz|brilho|glow|bloom/i],
  ["escurecer", "Escurecimento", /scrim|escur|shade|sombra|dark|dim/i], ["transicao", "Transições", /wipe|transi|swipe|whip|cortina|mask/i],
  ["desfoque", "Desfoque", /blur|desfoq/i]];
function tipoEfeito(no) {
  for (let n = no; n && n.tag; n = n.pai) { const t = `${attr(n.tag, "id") || ""} ${attr(n.tag, "class") || ""}`; for (const [id, , re] of TIPOS_EFEITO) if (re.test(t)) return id; }
  return "outros";
}
// camada por cima que muda a cor da filmagem (véu com mix-blend-mode de cor, backdrop-filter de cor, ou marcada data-efeito-cor):
// sozinha, numa faixa com transparência, ela perde o efeito. Sai dentro da "Filmagem com movimentos".
function efeitoDeCor(no) {
  if (!BAKE || EDICAO || no.nome === "video" || no.nome === "audio") return false;
  if (/\sdata-efeito-cor\b/.test(no.tag)) return true;
  const st = attr(no.tag, "style") || "";
  return /backdrop-filter\s*:[^;]*\b(grayscale|saturate|sepia|hue-rotate)\(/i.test(st) || /mix-blend-mode\s*:\s*(color|hue|saturation)\s*(;|!|$)/i.test(st);
}
function faixaDe(no) {
  if (no.nome !== "video" && no.nome !== "audio") for (let n = no; n && n.tag; n = n.pai) if (efeitoDeCor(n)) return "cortes";
  if (EDICAO && no.nome === "video" && attr(no.tag, "data-faixa") && attr(no.tag, "data-faixa") !== "cortes") return "ed-" + attr(no.tag, "data-faixa");
  if (no.nome === "video") return ehAlpha(attr(no.tag, "src"), attr(no.tag, "id"), dir) ? "recortes" : "cortes";
  const f = faixaEfetiva(no); // marca própria > texto/efeito dentro de gráfico > marca herdada (ver faixas-core)
  return EFEITOS_POR_TIPO && f === "efeitos" ? "efeitos-" + tipoEfeito(no) : f;
}

// faixa com que um elemento contribui: a marca (própria ou herdada); sem marca, só conta se nada abaixo dele tem
// marca nem vídeo (contêineres neutros não criam a camada "Textos e gráficos")
function contribui(no) {
  const f = faixaDe(no);
  if (f !== "textos-graficos") return f;
  const algoMarcado = (n) => n.filhos.some((c) => c.nome === "video" || attr(c.tag, "data-faixa") || algoMarcado(c));
  return algoMarcado(no) ? null : f;
}

// ------------------------------------------------------------ inventário: cenas, cortes, sons e faixas presentes
const cenas = []; // { id, src, start, dur, faixas:Set }
const cortes = []; // { id, src, start, dur, mediaStart, rate, cena }
const sons = []; // { id, src, start, dur, mediaStart, vol, rate, fadeIn, fadeOut, cat }
// o som de uma peça pronta (abertura, encerramento, vinheta) não é trilha, mesmo marcado assim: tem categoria própria
const catDoSom = (tag, src, id) => { const c = catSom(tag, src, id); return c === "trilha" && /abertura|encerramento|fechamento|vinheta/i.test(path.basename(src || "") + " " + id) ? "vinheta" : c; };
function somDe(tag, offset) {
  const src = attr(tag, "src"); if (!src) return;
  const ehAudio = /^<audio\b/i.test(tag);
  if (!ehAudio && attr(tag, "data-has-audio") !== "true") return;
  if (/\smuted[\s>=]/.test(tag)) return;
  sons.push({ src, id: attr(tag, "id") || "", start: offset + num(attr(tag, "data-start")), dur: attr(tag, "data-duration") != null ? num(attr(tag, "data-duration")) : null,
    mediaStart: num(attr(tag, "data-media-start")), vol: num(attr(tag, "data-volume"), 1), rate: num(attr(tag, "data-playback-rate"), 1),
    fadeIn: num(attr(tag, "data-fade-in")), fadeOut: num(attr(tag, "data-fade-out")), cat: catDoSom(tag, src, attr(tag, "id") || "") });
}
function corteDe(tag, offset, cena) {
  const src = attr(tag, "src"); if (!src || ehAlpha(src, attr(tag, "id"), dir)) return;
  cortes.push({ id: attr(tag, "id") || path.basename(src), src, start: offset + num(attr(tag, "data-start")), dur: attr(tag, "data-duration") != null ? num(attr(tag, "data-duration")) : null,
    mediaStart: num(attr(tag, "data-media-start")), rate: num(attr(tag, "data-playback-rate"), 1), cena,
    lut: attr(tag, "data-lut") || null, espacoCor: attr(tag, "data-espaco-cor") || null,
    bruto: attr(tag, "data-bruto") || null, brutoIni: num(attr(tag, "data-bruto-ini")) });
}
const faixasIndex = new Set();
for (const no of arvore(index)) {
  const host = attr(no.tag, "data-composition-src");
  if (host) {
    const f = path.join(dir, host), html = fs.existsSync(f) ? ler(f) : "";
    const start = num(attr(no.tag, "data-start")), id = attr(no.tag, "id") || host;
    const fx = new Set();
    for (const s of arvore(html)) {
      if (s.nome === "video") { corteDe(s.tag, start, id); somDe(s.tag, start); }
      if (s.nome === "audio") { somDe(s.tag, start); continue; }
      if (/\sid="root"/.test(s.tag)) continue;
      const f = contribui(s); if (f) fx.add(f);
    }
    fx.delete("cortes");
    const fimCena = start + num(attr(no.tag, "data-duration"), TOTAL);
    for (const k of cortes) if (k.cena === id) { const fim = k.dur != null ? k.start + k.dur : fimCena; k.dur = Math.min(fim, fimCena) - k.start; }
    cenas.push({ id, src: host, start, dur: fimCena - start, faixas: fx, no, corEfeito: arvore(html).some(efeitoDeCor) });
    continue;
  }
  if (no.nome === "audio") { somDe(no.tag, 0); continue; }
  if (no.nome === "video" && EDICAO && faixaDe(no).startsWith("ed-")) { faixasIndex.add(faixaDe(no)); continue; } // trilha da edição (camada já renderizada, sem som)
  if (no.nome === "video") { corteDe(no.tag, 0, null); somDe(no.tag, 0); continue; }
  if (/data-composition-id="main"|\sid="root"/.test(no.tag)) continue;
  // elementos do próprio index: só contam os que estão dentro do root
  if (!["script", "style", "html", "head", "body", "meta", "title", "link"].includes(no.nome)) { const f = contribui(no); if (f) faixasIndex.add(f); }
}
// o mesmo trecho de filmagem escrito duas vezes no HTML (ex.: a cópia desfocada do fundo + a principal, mesma mídia no mesmo
// tempo) é um corte só: o exportador entregava um arquivo e um clipe para cada <video>, e o editor via o corte repetido
{
  const fim = (k) => (k.dur != null ? k.start + k.dur : Infinity);
  const ficou = [], repetidos = [];
  for (const k of [...cortes].sort((a, b) => a.start - b.start)) {
    const o = ficou.find((x) => x.src === k.src && x.rate === k.rate && Math.abs((k.mediaStart - x.mediaStart) / x.rate - (k.start - x.start)) < 0.1 && k.start < fim(x) - 0.05 && x.start < fim(k) - 0.05);
    if (o) { repetidos.push(k); if (o.dur != null && k.dur != null) o.dur = Math.max(fim(o), fim(k)) - o.start; } else ficou.push(k);
  }
  if (repetidos.length) { cortes.splice(0, cortes.length, ...ficou); log(`Cortes repetidos ignorados: ${repetidos.length} (${repetidos.map((k) => path.basename(k.src) + " em " + k.start.toFixed(2) + " s").join(", ")})`); }
  const vistos = new Set(), unicos = sons.filter((x) => { const c = [x.src, x.cat, x.start.toFixed(3), x.dur, x.mediaStart, x.rate, x.vol].join("|"); if (vistos.has(c)) return false; vistos.add(c); return true; });
  if (unicos.length !== sons.length) { log(`Sons repetidos ignorados: ${sons.length - unicos.length}`); sons.splice(0, sons.length, ...unicos); }
}
// faixa sem conteúdo de verdade não vira arquivo nem trilha vazia: o HTML cita um corte/som cujo arquivo não existe, um áudio
// sem som (mudo, volume 0) ou uma camada que renderiza 100% transparente. Cada ausência fica anotada (motivo) para o log, para a
// tela "O que exportar?" e para o LEIA-ME.
const ausentes = []; // { id, nome, motivo }
const ausente = (id, nome, motivo) => { if (!ausentes.some((a) => a.id === id)) ausentes.push({ id, nome, motivo }); };
{
  const nomeCat = { voz: "Voz", trilha: "Trilha", sfx: "Efeitos sonoros", vinheta: "Som da abertura e do encerramento" };
  const semArquivo = { cortes: [], sons: {} };
  const k0 = cortes.length;
  const cortesOk = cortes.filter((k) => fs.existsSync(path.resolve(dir, k.src)) || (semArquivo.cortes.push(k.src), false));
  if (semArquivo.cortes.length) { cortes.splice(0, cortes.length, ...cortesOk); log(`AVISO: ${k0 - cortes.length} corte(s) sem arquivo, ignorado(s): ${semArquivo.cortes.join(", ")}`); }
  if (!cortes.length) ausente("cortes", "Cortes dos brutos", k0 ? "os arquivos dos brutos não existem" : "o projeto não tem filmagem");
  const mudo = (s) => { // devolve o motivo de não valer entregar este som, ou null
    const f = path.resolve(dir, s.src);
    if (!fs.existsSync(f)) return "arquivo não existe";
    if (s.vol <= 0) return "volume zero";
    if (!String(spawnSync("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=index", "-of", "csv=p=0", f], { encoding: "utf8" }).stdout || "").trim()) return "o arquivo não tem áudio";
    const r = spawnSync("ffmpeg", ["-nostdin", "-hide_banner", "-ss", String(s.mediaStart), ...(s.dur != null ? ["-t", String(s.dur * s.rate)] : []), "-i", f, "-vn", "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 26 });
    const m = String(r.stderr || "").match(/max_volume:\s*(-?[\d.]+|-inf) dB/);
    if (m && (m[1] === "-inf" || +m[1] <= -70)) return "silêncio total";
    return null;
  };
  const vistosSom = new Map();
  const bons = sons.filter((s) => {
    const c = [s.src, s.mediaStart, s.dur, s.rate, s.vol].join("|");
    if (!vistosSom.has(c)) vistosSom.set(c, mudo(s));
    const motivo = vistosSom.get(c);
    if (motivo) { (semArquivo.sons[s.cat] = semArquivo.sons[s.cat] || []).push(`${path.basename(s.src)} (${motivo})`); return false; }
    return true;
  });
  sons.splice(0, sons.length, ...bons);
  for (const cat of ["voz", "trilha", "sfx", "vinheta"]) {
    const dig = semArquivo.sons[cat];
    if (dig) log(`AVISO: ${nomeCat[cat]}: ${dig.length} som(ns) ignorado(s): ${dig.join(", ")}`);
    if (!sons.some((s) => s.cat === cat) && (cat !== "vinheta" || dig)) ausente(cat, nomeCat[cat], dig ? dig[0].replace(/^.*\((.*)\)$/, "$1") : "o projeto não tem " + nomeCat[cat].toLowerCase());
  }
}
const faixasPresentes = new Set([...faixasIndex, ...cenas.flatMap((c) => [...c.faixas])]);
if (EFEITOS_POR_TIPO) { // as faixas de cada tipo de efeito entram no lugar de "Efeitos" (por cima de tudo)
  const sub = [...TIPOS_EFEITO.map(([id, nome]) => ({ id: "efeitos-" + id, nome: "Efeitos · " + nome })), { id: "efeitos-outros", nome: "Efeitos · Outros" }];
  FAIXAS.splice(FAIXAS.findIndex((f) => f.id === "efeitos"), 1, ...sub.filter((s) => faixasPresentes.has(s.id)));
}
if (EDICAO) { // as trilhas da edição, de baixo para cima (ordem do HTML da edição), cada uma uma faixa
  const vistas = [];
  for (const no of arvore(index)) if (no.nome === "video") { const f = faixaDe(no); if (f.startsWith("ed-") && !vistas.some((x) => x.id === f)) vistas.push({ id: f, nome: attr(no.tag, "data-faixa-nome") || f.slice(3) }); }
  FAIXAS.splice(0, FAIXAS.length, ...vistas);
  if (/class="ec-w clip"[^>]*data-faixa="efeitos-grao"/.test(index)) ausente("efeitos-grao", "Grão (efeito do editor)", "não vai como faixa: ponha um grão por cima no Premiere/CapCut");
}
const camadas = FAIXAS.filter((f) => faixasPresentes.has(f.id));
log(`Cortes: ${cortes.length} · Camadas: ${camadas.map((c) => c.nome).join(" · ") || "nenhuma"}`);
log(`Sons: ${sons.length} (voz ${sons.filter((s) => s.cat === "voz").length}, trilha ${sons.filter((s) => s.cat === "trilha").length}, efeitos sonoros ${sons.filter((s) => s.cat === "sfx").length})`);
if (faixasPresentes.has("textos-graficos")) log(`Aviso: há elementos sem data-faixa; eles saem juntos em "Textos e gráficos".`);

// ------------------------------------------------------------ cache
const CACHE = path.join(dir, "renders", "camadas");
fs.mkdirSync(CACHE, { recursive: true });
function maisNovo(p) {
  const st = fs.statSync(p);
  if (st.isFile()) return st.mtimeMs;
  let t = 0;
  for (const e of fs.readdirSync(p)) if (!e.startsWith(".")) t = Math.max(t, maisNovo(path.join(p, e)));
  return t;
}
const versao = Math.max(...["index.html", "compositions", "assets", "COR.json", ...(EDICAO ? [HTML_ALVO, "edicao"] : [])].filter((p) => fs.existsSync(path.join(dir, p))).map((p) => maisNovo(path.join(dir, p))));
const valido = (f) => fs.existsSync(f) && fs.statSync(f).mtimeMs > versao && fs.statSync(f).size > 0;
const VERSAO_EXPORTADOR = 7; // mude quando a forma de separar as camadas mudar: invalida o cache
const arqCache = (id, ext) => path.join(CACHE, `${EDICAO ? "ed-" : ""}${id}.v${VERSAO_EXPORTADOR}.${ext}`);
for (const f of fs.readdirSync(CACHE)) if (!new RegExp(`\\.v${VERSAO_EXPORTADOR}\\.(mov|mp4)(\\.(vazia8|cheia8))?$`).test(f)) fs.rmSync(path.join(CACHE, f), { recursive: true, force: true }); // recursive: render interrompido deixa pasta ".…hf-transaction-…"
// sobras de uma exportação interrompida (servidor reiniciado no meio): os HTML temporários das camadas, na raiz e nas cenas
try { for (const f of fs.readdirSync(dir)) if (/^_camada-.+\.html$/.test(f)) fs.rmSync(path.join(dir, f), { force: true }); } catch {}
try { for (const f of fs.readdirSync(path.join(dir, "compositions"))) if (/^_exp_/.test(f)) fs.rmSync(path.join(dir, "compositions", f), { force: true }); } catch {}

// a tela de exportar pergunta o que existe no projeto antes de o editor escolher o que levar (nada é criado na pasta).
// Camada já renderizada antes e vista como 100% transparente também conta como vazia (sem render não dá para saber: entra na lista)
if (process.env.EXPORTAR_LISTAR) {
  const vaziaNoCache = (c) => { const f = arqCache(c.id, "mov"); return valido(f) && fs.existsSync(f + ".vazia8") && fs.statSync(f + ".vazia8").mtimeMs >= fs.statSync(f).mtimeMs; };
  for (const c of camadas.filter(vaziaNoCache)) ausente(c.id, c.nome, "sem nada visível (transparente)");
  const n = (cat) => sons.filter((x) => x.cat === cat).length;
  console.log("@ec-lista " + JSON.stringify({ cortes: cortes.length, camadas: camadas.filter((c) => !vaziaNoCache(c)).map((c) => ({ id: c.id, nome: c.nome })), sons: { voz: n("voz"), trilha: n("trilha"), sfx: n("sfx"), vinheta: n("vinheta") }, ausentes }));
  process.exit(0);
}

// ------------------------------------------------------------ HTML de cada camada (sem cor; só a faixa dela aparece)
// trocarPuros: no render "filmagem pura" do editor de edição (vídeo final), as cópias leves de assets/previa viram os puros de
// assets/cortes, como a versão final aprovada faz (regras/versao-final.md)
let trocarPuros = false;
// só no render da "Filmagem com movimentos": manterEfeitoCor deixa o data-color-grading do efeito ou estilo, e corMap (CapCut)
// diz qual cópia com cor (assets/cor/) entra no lugar de cada take com COR.json ou data-lut
let manterEfeitoCor = false, corMap = new Map();
const semCor = (html) => {
  const h = manterEfeitoCor ? html : html.replace(/\sdata-color-grading=("[^"]*"|'[^']*')/g, "");
  return !trocarPuros ? h : h.replace(/(<video\b[^>]*\ssrc=")([^"]+)(")/g, (m, a, src, b) => { if (corMap.has(src)) return a + corMap.get(src) + b; const f = fontePura(src); return f.puro || f.upscale ? a + f.rel + b : m; });
};
const temporarios = [];
const comAtributo = (tag, a) => (new RegExp(`\\s${a}\\b`).test(tag) ? tag : tag.replace(/^<([a-zA-Z][\w-]*)/, `<$1 ${a}`));
const comClasse = (tag, cls = "exp-fora") => (/\sclass="/.test(tag) ? tag.replace(/\sclass="/, ` class="${cls} `) : tag.replace(/^<([a-zA-Z][\w-]*)/, `<$1 class="${cls}"`));
// esconde o que não é da faixa alvo; mantém visível o caminho até os elementos dela (o render injeta os quadros
// de vídeo ao lado do <video>, então esconder um ancestral esconderia a filmagem)
function filtrar(html, alvo, extraVisivel) {
  const nos = arvore(html);
  const tem = new Map();
  const marca = (no) => {
    if (tem.has(no)) return tem.get(no);
    let v = faixaDe(no) === alvo || (extraVisivel && extraVisivel(no));
    for (const f of no.filhos) if (marca(f)) v = true;
    tem.set(no, v); return v;
  };
  nos.forEach(marca);
  let out = "", pos = 0;
  for (const no of nos) {
    if (/\sid="root"/.test(no.tag) || /data-composition-id="main"/.test(no.tag) || ["script", "style", "head", "html", "body", "meta", "title"].includes(no.nome)) continue;
    let tag = no.tag;
    const dentro = tem.get(no) || (no.pai && no.pai.tag && faixaDe(no.pai) === alvo && faixaDe(no) === alvo);
    if (no.nome === "video" && faixaDe(no) !== alvo) tag = comAtributo(tag, "data-hidden"); // o render ignora CSS em vídeo
    else if (!dentro && no.nome !== "audio") tag = comClasse(tag);
    // ancestral que só serve de caminho (leva o movimento até o elemento da faixa): fica sem a pintura dele, senão o card,
    // o fundo ou a sombra do pai apareceriam também nesta camada e as faixas sairiam misturadas
    else if (alvo !== "cortes" && dentro && faixaDe(no) !== alvo && no.nome !== "video" && no.nome !== "audio" && !attr(no.tag, "data-composition-src")) tag = comClasse(tag, "exp-caminho");
    if (tag !== no.tag) { out += html.slice(pos, no.ini) + tag; pos = no.fimTag; }
  }
  return out + html.slice(pos);
}
const CSS_CAMADA = ".exp-fora{visibility:hidden!important}.exp-caminho{background:none!important;border-color:transparent!important;box-shadow:none!important;outline:none!important;backdrop-filter:none!important;text-shadow:none!important}.exp-caminho::before,.exp-caminho::after{visibility:hidden!important}html,body,#root{background:transparent!important}";
function cenaDaCamada(cena, alvo) {
  let html = filtrar(semCor(ler(path.join(dir, cena.src))), alvo);
  const estilo = `<style id="exportar-camada-cena">${CSS_CAMADA}</style>`;
  html = html.includes("</template>") ? html.replace(/<\/template>(?![\s\S]*<\/template>)/, estilo + "</template>") : html + estilo;
  const rel = `${path.dirname(cena.src).replace(/\\/g, "/")}/_exp_${alvo}_${path.basename(cena.src)}`;
  fs.writeFileSync(path.join(dir, rel), html); temporarios.push(path.join(dir, rel));
  return rel;
}
function htmlDaCamada(alvo) {
  let html = semCor(index);
  // cenas: as que têm algo da faixa usam a cópia filtrada; as outras saem inteiras
  for (const c of cenas) {
    const tag = c.no.tag;
    const novo = c.faixas.has(alvo) || (alvo === "cortes" && (c.corEfeito || cortes.some((k) => k.cena === c.id)))
      ? tag.replace(`data-composition-src="${c.src}"`, `data-composition-src="${cenaDaCamada(c, alvo)}"`)
      : comAtributo(tag, "data-hidden");
    html = html.split(tag).join(novo);
  }
  // elementos do index: mesma regra (cenas já resolvidas acima ficam visíveis como caminho)
  html = filtrar(html, alvo, (no) => !!attr(no.tag, "data-composition-src") && !/\sdata-hidden\b/.test(no.tag));
  return html.replace("</head>", `<style id="exportar-camada">${CSS_CAMADA}</style></head>`);
}

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
function render(alvo, nomeCamada, saida, alpha, alta) {
  const nome = `_camada-${alvo}.html`;
  fs.writeFileSync(path.join(dir, nome), htmlDaCamada(alvo));
  temporarios.push(path.join(dir, nome));
  log(`Renderizando "${nomeCamada}"…`);
  // alta: filmagem com movimentos (Premiere): CRF 10 e quadros do bruto em PNG (sem 2ª compressão); cor e HDR seguem o que o HyperFrames lê do bruto
  const fmt = alpha ? ["--format", "mov"] : alta ? ["--format", "mp4", "--crf", "10", "--video-frame-format", "png"] : ["--format", "mp4", "--quality", "delivery"];
  const tmp = saida + ".tmp" + path.extname(saida);
  const q = (a) => (/[\s()&]/.test(a) ? `"${a}"` : a); // no Windows o npx roda pelo shell: caminhos com espaço vão entre aspas
  // a saída do render vai direto para o log: é dela que a barra de progresso do EditClau tira a porcentagem
  const r = spawnSync(npx, ["--yes", "hyperframes", "render", ".", "-c", nome, ...fmt, ...(WORKERS ? ["--workers", WORKERS] : []), "-o", tmp].map(q), { cwd: dir, shell: true, stdio: ["ignore", "inherit", "inherit"] });
  if (r.status !== 0 || !fs.existsSync(tmp)) throw new Error(`render da camada ${nomeCamada} falhou (detalhes acima)`);
  // a camada não leva som; apaga o render antigo antes (ele pode estar ligado a uma entrega por hardlink)
  fs.rmSync(saida, { force: true });
  const ff = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", tmp, "-map", "0:v", "-c", "copy", saida], { encoding: "utf8" });
  fs.rmSync(tmp, { force: true });
  if (ff.status !== 0) throw new Error("ffmpeg (tirar áudio): " + ff.stderr);
}

// camada sem nada visível (todos os quadros 100% transparentes): não vale entregar uma faixa vazia. O veredito fica ao lado
// do arquivo do cache (".vazia"/".cheia"); o alfa é medido em todos os quadros, reduzido, para não perder um flash curto
function camadaVazia(f) {
  // ".vazia8"/".cheia8": medido em 8 bits (antes, em 10 bits, o vazio lia 256 e nunca dava vazia)
  const vz = f + ".vazia8", ch = f + ".cheia8", novo = (p) => fs.existsSync(p) && fs.statSync(p).mtimeMs >= fs.statSync(f).mtimeMs;
  if (novo(vz)) return true; if (novo(ch)) return false;
  const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-i", f, "-an", "-vf", "alphaextract,format=gray,scale=iw/8:ih/8:flags=area,signalstats,metadata=print:key=lavfi.signalstats.YMAX:file=-", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 28 });
  const maximos = [...String(r.stdout || "").matchAll(/signalstats\.YMAX=(\d+)/g)].map((m) => +m[1]);
  if (r.status !== 0 || !maximos.length) return false; // na dúvida, entrega
  const vazia = Math.max(...maximos) <= 1;
  try { fs.writeFileSync(vazia ? vz : ch, ""); } catch {}
  return vazia;
}

// a entrega aponta para o mesmo arquivo do cache (hardlink): aparece nas duas pastas e ocupa espaço uma vez só
function entregar(origem, alvo) {
  fs.mkdirSync(path.dirname(alvo), { recursive: true });
  fs.rmSync(alvo, { force: true });
  try { fs.linkSync(origem, alvo); } catch { fs.copyFileSync(origem, alvo); }
}

// ------------------------------------------------------------ cortes isolados (sem cor: mesmas tags de cor e pixel do arquivo)
var temHdr; // var sem valor inicial: probe() é chamada também por código acima daqui
function probe(f) {
  const r = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,width,height,r_frame_rate,pix_fmt,color_primaries,color_transfer,color_space,color_range:stream_side_data=rotation:format=duration", "-of", "json", f], { encoding: "utf8" });
  try {
    const j = JSON.parse(r.stdout); const s = j.streams[0] || {}; const [a, b] = String(s.r_frame_rate || "30/1").split("/");
    // celular em pé grava deitado + rotação: o ffmpeg gira ao recodificar, então o corte sai de pé
    const rot = Math.abs(num((s.side_data_list || []).find((d) => d.rotation != null)?.rotation)) % 180 === 90;
    if (/arib-std-b67|smpte2084/i.test(s.color_transfer || "")) temHdr = true; // filmagem HLG/PQ: o LEIA-ME diz o passo de cor no Premiere
    return { ...s, ...(rot ? { width: s.height, height: s.width } : {}), fps: +a / (+b || 1), duracao: num(j.format && j.format.duration) };
  } catch { return {}; }
}
const tagsCor = (p) => [["-color_primaries", p.color_primaries], ["-color_trc", p.color_transfer], ["-colorspace", p.color_space], ["-color_range", p.color_range]]
  .filter(([, v]) => v && v !== "unknown").flat();
// keyframe (tempo em s) imediatamente antes de "alvo": o seek do -c copy sempre cai num keyframe, então copiar a
// partir daqui começa cravado nesse quadro, sem conversão. Janela de 2,5 s para trás (GOP típico < 1 s); lê um pouco
// além do alvo para não perder o keyframe mais próximo por causa do limite do intervalo de leitura.
function keyframeLE(src, alvo) {
  const ini = Math.max(0, alvo - 2.5);
  const r = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-skip_frame", "nokey", "-show_entries", "frame=best_effort_timestamp_time", "-of", "csv=p=0", "-read_intervals", `${ini.toFixed(3)}%${(alvo + 1).toFixed(3)}`, src], { encoding: "utf8", maxBuffer: 1 << 26 });
  let kf = 0;
  for (const l of String(r.stdout || "").split(/\r?\n/)) { const t = parseFloat(l); if (!isNaN(t) && t <= alvo + 1e-3 && t > kf) kf = t; }
  return kf;
}
// corte SEM recodificar (-c copy): mantém o codec, o espaço de cor, o bit-depth, os fps e a resolução do bruto, exatamente
// (regra da equipe). Começa no keyframe <= ini e vai até "fim"; devolve o início real do arquivo (kf, <= ini), para o
// XML saber onde está o quadro pedido. Devolve null se o codec/contêiner não permitir copiar (aí o chamador recodifica).
const SOM_DO_CORTE = [["-c:a", "copy"], ["-c:a", "aac", "-b:a", "320k"], ["-an"]];
function copiarCorte(src, ini, fim, saida) {
  const kf = keyframeLE(src, ini);
  const faststart = /\.(mp4|mov|m4v)$/i.test(saida) ? ["-movflags", "+faststart"] : [];
  // 6 casas: arredondar o kf para baixo o jogaria antes do keyframe real e o -ss cairia no keyframe ANTERIOR
  // (o corte começaria um GOP mais cedo e a entrada calculada ficaria errada por ~0,5 s)
  // o som do bruto vem junto; se o contêiner não aceitar o codec dele, converte só o som, sem tocar na imagem
  for (const som of SOM_DO_CORTE) {
    const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-ss", kf.toFixed(6), "-i", src, "-t", Math.max(0.001, fim - kf).toFixed(6), "-map", "0:v:0", "-map", "0:a:0?", "-c:v", "copy", ...som, ...faststart, saida], { encoding: "utf8" });
    if (r.status === 0 && fs.existsSync(saida) && fs.statSync(saida).size > 0) return kf;
  }
  return null;
}
// fallback quando a cópia não é possível: recodifica em alta qualidade preservando pixel e cor (sem HLG→SDR). Começa
// exatamente em "ini" (recodificando dá para cortar no quadro certo), então o início real é o próprio ini.
function cortar(src, ini, dur, saida, p) {
  let r;
  for (const som of SOM_DO_CORTE.slice(1)) {
    r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-ss", String(ini), "-t", String(dur), "-i", src, "-map", "0:v:0", "-map", "0:a:0?",
      "-c:v", "libx264", "-crf", "12", "-preset", "medium", ...(p.pix_fmt ? ["-pix_fmt", p.pix_fmt] : []), ...tagsCor(p), ...som, saida], { encoding: "utf8" });
    if (r.status === 0) return;
  }
  throw new Error(`corte de ${path.basename(src)}: ${r.stderr}`);
}
const temAudio = (f) => !!String(spawnSync("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=index", "-of", "csv=p=0", f], { encoding: "utf8" }).stdout || "").trim();

// ------------------------------------------------------------ CapCut: a filmagem inteira num arquivo só, com a duração do vídeo
// Cada arquivo começa em 00:00 e dura o vídeo todo, com o corte no tempo dele: entra alinhado, sem posicionar à mão. Junta
// numa trilha o que é plano seguido (a sobreposição curta de uma transição: o plano seguinte assume no início dele) e abre
// outra para o que passa junto de verdade (fundo desfocado + plano nítido) ou tem outro espaço de cor. A trilha de cima leva
// transparência (senão o preto dos vazios esconderia a de baixo). Recodifica sem converter a cor: mesmo pixel e mesmas tags do
// bruto, HLG continua HLG. O bit a bit fica nos "Cortes soltos".
const SOBREPOE = 1; // s: a partir daqui (ou de metade do plano mais curto) dois planos passam juntos e não são emenda
function trilhasDeCorte(pecas) {
  const familia = (p) => [p.pix_fmt, p.color_transfer, p.color_primaries, p.color_space].join("|");
  const trilhas = [];
  for (const c of [...pecas].sort((a, b) => a.start - b.start)) {
    const tr = trilhas.find((t) => {
      const u = t[t.length - 1];
      return familia(u.p) === familia(c.p) && u.start + u.dur - c.start <= Math.min(SOBREPOE, Math.min(u.dur, c.dur) / 2) + 1e-3;
    });
    if (tr) tr.push(c); else trilhas.push([c]);
  }
  return trilhas;
}
function encoderDe(p, alpha) {
  if (alpha) return { ext: ".mov", args: ["-c:v", "prores_ks", "-profile:v", "4", "-pix_fmt", "yuva444p10le", "-vendor", "apl0"], pix: "yuva444p10le" };
  if (p.codec_name === "hevc") return { ext: ".mp4", args: ["-c:v", "libx265", "-crf", "14", "-preset", "fast", "-tag:v", "hvc1", "-x265-params", "log-level=error", "-pix_fmt", p.pix_fmt], pix: p.pix_fmt };
  if (p.codec_name === "h264") return { ext: ".mp4", args: ["-c:v", "libx264", "-crf", "12", "-preset", "medium", "-pix_fmt", p.pix_fmt], pix: p.pix_fmt };
  return { ext: ".mov", args: ["-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le", "-vendor", "apl0"], pix: "yuv422p10le" };
}
// só a imagem: o som entra depois (a mesma imagem serve de cache). aoAndar(0..1) dá o andamento para o card
function renderTrilhaCortes(trilha, alpha, saida, enc, aoAndar) {
  const base = trilha[0].p, g = trilha.reduce((a, c) => (c.p.width * c.p.height > a.width * a.height ? c.p : a), base);
  const w = g.width || W, h = g.height || H;
  // a taxa é múltipla da do projeto (59,94 → 60 em projeto de 30): assim o número de quadros dá exatamente a duração das outras faixas
  const maiorFps = Math.max(...trilha.map((c) => c.p.fps || FPS)), fpsT = FPS * Math.max(1, Math.round(maiorFps / FPS));
  const quadro = (t) => Math.round(t * fpsT), total = quadro(TOTAL);
  const comum = [...enc.args, ...tagsCor(base), "-g", String(Math.round(fpsT)), "-r", String(fpsT), "-an"];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "editclau-cortes-"));
  try {
    const partes = [];
    const parte = (args, n, rot) => {
      const arq = `${String(partes.length).padStart(4, "0")}${enc.ext}`;
      const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-y", ...args, "-frames:v", String(n), ...comum, path.join(tmp, arq)], { encoding: "utf8" });
      if (r.status !== 0) throw new Error(`${rot}: ${r.stderr}`);
      partes.push(arq);
    };
    // o preto gerado não tem cor marcada e o ffmpeg ignora as opções de saída nesse caso: sem marcar aqui, a trilha que começa num vazio perde as tags do bruto
    const marcaCor = [["color_primaries", base.color_primaries], ["color_trc", base.color_transfer], ["colorspace", base.color_space], ["range", base.color_range]].filter(([, v]) => v && v !== "unknown").map(([k, v]) => `${k}=${v}`).join(":");
    const vazio = (n) => parte(["-f", "lavfi", "-i", `color=c=black${alpha ? "@0.0" : ""}:s=${w}x${h}:r=${fpsT},format=${enc.pix}${marcaCor ? `,setparams=${marcaCor}` : ""}`], n, "vazio da trilha de cortes");
    let cursor = 0;
    trilha.forEach((c, i) => {
      const prox = trilha[i + 1], ini = Math.min(quadro(c.start), total), fim = Math.min(quadro(c.start + c.dur), prox ? quadro(prox.start) : total, total);
      aoAndar(i / trilha.length);
      if (ini > cursor) { vazio(ini - cursor); cursor = ini; }
      if (fim <= cursor) return;
      const cheio = c.p.width === w && c.p.height === h;
      const vf = [`setpts=(PTS-STARTPTS)/${c.rate}`, `fps=${fpsT}`, "tpad=stop=-1:stop_mode=clone", ...(alpha ? [`format=${enc.pix}`] : []),
        ...(cheio ? [] : [`scale=${w}:${h}:force_original_aspect_ratio=decrease`, `pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=black${alpha ? "@0.0" : ""}`]), `format=${enc.pix}`];
      parte(["-ss", c.mediaStart.toFixed(6), "-i", c.src, "-map", "0:v:0", "-vf", vf.join(",")], fim - cursor, `corte ${path.basename(c.src)}`);
      cursor = fim;
    });
    if (cursor < total) vazio(total - cursor);
    fs.writeFileSync(path.join(tmp, "lista.txt"), partes.map((a) => `file '${a}'`).join("\n"));
    fs.rmSync(saida, { force: true });
    const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(tmp, "lista.txt"), "-c", "copy", ...(enc.ext === ".mp4" ? ["-movflags", "+faststart"] : []), saida], { encoding: "utf8" });
    if (r.status !== 0) throw new Error(`juntar a trilha de cortes: ${r.stderr}`);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
// imagem + som num arquivo só (a imagem não é tocada); sem som, é só a imagem
function juntarSom(video, audio, saida) {
  fs.rmSync(saida, { force: true });
  if (!audio) return entregar(video, saida);
  const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", video, "-i", audio, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "320k", "-t", String(TOTAL), ...(/\.mp4$/i.test(saida) ? ["-movflags", "+faststart"] : []), saida], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`pôr o som em ${path.basename(saida)}: ${r.stderr}`);
}
const ALCA = 0.5; // sobra (s) antes e depois de cada corte no Premiere, para transições e ajuste fino
// regra da equipe: revisar pode ser com cópia leve (convertida), mas a exportação sai sempre do arquivo sem conversão.
// Cópia leve fica numa pasta "previa" (ex.: assets/previa/x.mp4) e o puro numa pasta "cortes" ao lado, com o mesmo nome
// (assets/cortes/x.mp4, qualquer extensão de vídeo). Achou o puro: o corte sai dele; não achou: avisa no LEIA-ME.
const EXT_VIDEO = [".mp4", ".mov", ".mxf", ".mts", ".m4v", ".mkv"];
// Decupagem (09/11/2026): a cena recortada fica em assets/cenas/ (mesmo papel do puro). E se o arquivo voltou do upscale e foi
// conferido (decupagem.upscale no MONTAGEM.json, chave = o puro), a exportação sai do upscale: mesma duração e fps, mais resolução.
const UPSCALE = (() => {
  for (const d of [dir, path.dirname(dir), path.dirname(path.dirname(dir))]) { // trecho isolado: o MONTAGEM.json é o do vídeo inteiro
    try { const m = JSON.parse(fs.readFileSync(path.join(d, "MONTAGEM.json"), "utf8")); if (m?.decupagem?.upscale) return { base: d, mapa: m.decupagem.upscale }; } catch {}
  }
  return { base: dir, mapa: {} };
})();
const viaUpscale = (r) => {
  const abs = path.resolve(dir, r), chave = path.relative(UPSCALE.base, abs).replace(/\\/g, "/"), u = UPSCALE.mapa[chave];
  if (!u?.ok || !u.arq) return null;
  const f = path.resolve(UPSCALE.base, u.arq);
  return fs.existsSync(f) ? path.relative(dir, f).replace(/\\/g, "/") : null;
};
function fontePura(rel) {
  const partes = rel.replace(/\\/g, "/").split("/"), i = partes.map((x) => x.toLowerCase()).lastIndexOf("previa");
  if (i < 0) { const up = viaUpscale(rel); return up ? { rel: up, leve: false, upscale: true } : { rel, leve: false }; }
  const base = partes.slice(i + 1).join("/"), semExt = base.replace(/\.[^./]+$/, "");
  for (const pasta of ["cortes", "cenas", "material"]) for (const ext of [path.extname(base), ...EXT_VIDEO]) for (const e of [ext, ext.toUpperCase()]) {
    const cand = [...partes.slice(0, i), pasta, semExt + e].join("/");
    if (fs.existsSync(path.resolve(dir, cand))) { const up = viaUpscale(cand); return up ? { rel: up, leve: true, puro: true, upscale: true } : { rel: cand, leve: true, puro: true }; }
  }
  return { rel, leve: true, puro: false };
}
const semPuro = []; // cortes que só tinham a cópia leve
let brutosInteiros = 0; // arquivos originais entregues inteiros (data-bruto)
const recodificados = []; // cortes que não deu para copiar sem recodificar (codec/contêiner): recodificados preservando a cor

// ------------------------------------------------------------ áudio
function mixar(lista, saida) {
  if (!lista.length) return false;
  const ins = [], fc = [];
  lista.forEach((s, i) => {
    ins.push("-i", path.resolve(dir, s.src));
    const f = [`atrim=start=${s.mediaStart}${s.dur != null ? `:duration=${s.dur * s.rate}` : ""}`, "asetpts=PTS-STARTPTS"];
    if (s.rate !== 1) f.push(`atempo=${s.rate}`);
    f.push("aresample=48000", "aformat=channel_layouts=stereo", `volume=${s.vol}`);
    if (s.fadeIn) f.push(`afade=t=in:d=${s.fadeIn}`);
    if (s.fadeOut && s.dur) f.push(`afade=t=out:st=${Math.max(0, s.dur - s.fadeOut)}:d=${s.fadeOut}`);
    const ms = Math.round(s.start * 1000);
    f.push(`adelay=${ms}|${ms}`);
    fc.push(`[${i}:a]${f.join(",")}[a${i}]`);
  });
  fc.push(`${lista.map((_, i) => `[a${i}]`).join("")}amix=inputs=${lista.length}:normalize=0:dropout_transition=0,apad=whole_dur=${TOTAL}[o]`);
  // -nostdin: sem ele o ffmpeg pode ficar esperando o teclado e travar a exportação
  const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-y", ...ins, "-filter_complex", fc.join(";"), "-map", "[o]", "-t", String(TOTAL), "-c:a", "pcm_s24le", "-ar", "48000", saida], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`mix do áudio: ${r.stderr}`);
  return true;
}
// um som sozinho, já cortado, sem volume nem fade aplicados (o volume vai no XML / no guia)
function somIsolado(s, saida) {
  const f = [`atrim=start=${s.mediaStart}${s.dur != null ? `:duration=${s.dur * s.rate}` : ""}`, "asetpts=PTS-STARTPTS", "aresample=48000", "aformat=channel_layouts=stereo"];
  const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", path.resolve(dir, s.src), "-af", f.join(","), "-c:a", "pcm_s24le", saida], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`som ${s.src}: ${r.stderr}`);
  const p = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", saida], { encoding: "utf8" });
  return num(p.stdout.trim(), s.dur || 0);
}

// diagnóstico: EXPORTAR_SO_HTML=1 grava os HTML de cada camada (_camada-*.html e cópias das cenas) e para, sem renderizar
if (process.env.EXPORTAR_SO_HTML) {
  for (const c of [{ id: "cortes" }, ...camadas]) fs.writeFileSync(path.join(dir, `_camada-${c.id}.html`), htmlDaCamada(c.id));
  log("HTML das camadas gravados (sem render)."); process.exit(0);
}

// EXPORTAR_CAMADAS=1 (botão "Preparar timeline"): só renderiza a filmagem montada e cada camada com transparência no cache
// (renders/camadas), sem pasta de entrega, e devolve a lista numa linha "@ec-camadas" para o preparar.js montar o EDICAO.json
if (process.env.EXPORTAR_CAMADAS) {
  // EXPORTAR_PURO=1: só a filmagem, renderizada dos puros (vídeo final do editor de edição), no cache "cortes-puro"
  const puro = !!process.env.EXPORTAR_PURO;
  trocarPuros = puro;
  const alvos = puro ? [{ id: "cortes", nome: "Filmagem (puros)", alpha: false, cacheId: "cortes-puro" }]
    : [{ id: "cortes", nome: "Filmagem", alpha: false }, ...camadas.map((c) => ({ ...c, alpha: true }))];
  const arq = (c) => arqCache(c.cacheId || c.id, c.alpha ? "mov" : "mp4");
  for (const c of alvos) item("cam:" + c.id, c.nome, valido(arq(c)) ? "reaproveitado" : "fila");
  const out = [];
  let etapa = 0; const pend = alvos.filter((c) => !valido(arq(c))).length;
  try {
    // grão/ruído: o editor desenha ao vivo (efeito nativo, com a mistura "overlay" sobre a filmagem); renderizado à parte ele não
    // funciona (a mistura precisa da filmagem embaixo) e pesa dezenas de GB (ruído em tela cheia não comprime)
    const NATIVOS = { "efeitos-grao": "grao" };
    for (const c of alvos) {
      if (NATIVOS[c.id]) { item("cam:" + c.id, c.nome + " (efeito do editor, sem render)", "feito", { pct: 100 }); out.push({ id: c.id, nome: c.nome, nativo: NATIVOS[c.id] }); continue; }
      const cache = arq(c);
      if (valido(cache)) log(`"${c.nome}": usando o render já feito (projeto não mudou).`);
      else {
        item("cam:" + c.id, c.nome, "rodando", { pct: 0 }); log(`ETAPA ${++etapa}/${pend}: ${c.nome}`);
        // uma camada que não renderiza não derruba o preparo: fica de fora, com aviso, e as outras seguem
        try { render(c.id, c.nome, cache, c.alpha); } catch (e) { log(`AVISO: a camada "${c.nome}" não renderizou (${e.message}); fica fora da timeline.`); item("cam:" + c.id, c.nome, "erro", { pct: 100 }); ausente(c.id, c.nome, "não renderizou"); out.push({ id: c.id, nome: c.nome, falhou: true }); continue; }
        item("cam:" + c.id, c.nome, "feito", { pct: 100 });
      }
      const vazia = c.alpha && camadaVazia(cache);
      if (vazia) ausente(c.id, c.nome, "sem nada visível (transparente)");
      out.push({ id: c.id, nome: c.nome, arq: path.relative(dir, cache).replace(/\\/g, "/"), alpha: c.alpha, vazia });
    }
  } finally { for (const f of temporarios) fs.rmSync(f, { force: true }); }
  const ordem = [...cortes].sort((a, b) => a.start - b.start);
  console.log("@ec-camadas " + JSON.stringify({ w: W, h: H, fps: FPS, total: TOTAL, camadas: out, ausentes,
    cortes: ordem.map((k) => ({ id: k.id, src: k.src, start: k.start, dur: k.dur != null ? k.dur : TOTAL - k.start })),
    sons: sons.map((s) => ({ id: s.id, src: s.src, cat: s.cat, start: s.start, dur: s.dur, mediaStart: s.mediaStart, vol: s.vol, rate: s.rate, fadeIn: s.fadeIn, fadeOut: s.fadeOut })) }));
  process.exit(0);
}

// ------------------------------------------------------------ pasta de entrega
// EDITCLAU_ENTREGA_TESTE=<pasta>: exporta numa pasta de teste (uma subpasta por projeto) em vez da Entrega de verdade
const entrega = process.env.EDITCLAU_ENTREGA_TESTE ? path.join(process.env.EDITCLAU_ENTREGA_TESTE, path.basename(dir)) : pastaEntrega(dir);
// exportação parcial (09/11/2026): se já existe a entrega completa ("Faixas Premiere"/"Faixas CapCut", com o XML ou os arquivos), a
// parcial ATUALIZA os arquivos escolhidos dentro dela (mesmos nomes; o XML e o resto ficam). Ela é montada numa pasta temporária e só
// no fim troca os arquivos, para não deixar a entrega pela metade se der erro. Sem entrega completa, vai para uma pasta própria.
const pastaCompleta = path.join(entrega, editor === "premiere" ? "Faixas Premiere" : "Faixas CapCut");
const temCompleta = fs.existsSync(pastaCompleta) && fs.readdirSync(pastaCompleta).some((f) => /\.(xml|mov|mp4)$/i.test(f));
const ATUALIZA = !!SEL && temCompleta;
const rotuloSel = SEL ? " - " + (SEL.size === 1 ? String(ROTULO_SEL[[...SEL][0]] || [...SEL][0]).replace(/[\\/:*?"<>|]+/g, "-").trim() : "seleção (" + SEL.size + ")") : "";
// Entrega anterior intacta até o fim (01/12/2026): a exportação completa (e a parcial em pasta própria) é montada em
// "Entrega/.exportando-<pasta>" e só no fim troca de lugar com a pasta de verdade. Cancelar ou dar erro no meio não apaga mais a
// entrega que já estava lá (antes a pasta era esvaziada ao começar). O XML já aponta para a pasta final (`naEntrega`).
// O filho de trecho (EXPORTAR_FILHO) continua gravando direto: o pai faz hardlink dos arquivos dele logo depois.
const pastaAlvo = ATUALIZA ? pastaCompleta : path.join(entrega, (editor === "premiere" ? "Faixas Premiere" : "Faixas CapCut") + rotuloSel);
const TROCA = !ATUALIZA && !process.env.EXPORTAR_FILHO;
const destino = ATUALIZA ? path.join(entrega, ".atualizando-" + path.basename(pastaCompleta)) : TROCA ? path.join(entrega, ".exportando-" + path.basename(pastaAlvo)) : pastaAlvo;
const naEntrega = (p) => TROCA && (p === destino || p.startsWith(destino + path.sep)) ? path.join(pastaAlvo, path.relative(destino, p)) : p;
// sobras de uma exportação cancelada antes (montagem pela metade, pasta antiga que não saiu)
try { for (const f of fs.readdirSync(entrega)) if (f === path.basename(destino) || f.startsWith(".antiga-" + path.basename(pastaAlvo) + "-")) fs.rmSync(path.join(entrega, f), { recursive: true, force: true }); } catch {}
fs.mkdirSync(destino, { recursive: true });
// se um arquivo da exportação anterior está aberto (CapCut, Premiere, player), o Windows não deixa trocar a pasta no fim:
// confere todos antes (renomeando e voltando), para avisar já, e não depois do render inteiro
const todos = (d) => fs.readdirSync(d).flatMap((f) => { const a = path.join(d, f); return fs.statSync(a).isDirectory() ? todos(a) : [a]; });
const presosEm = (d) => { try { return todos(d).filter((a) => { const b = a + ".verificando"; try { fs.renameSync(a, b); fs.renameSync(b, a); return false; } catch { return true; } }); } catch { return []; } };
const pastaVelha = TROCA ? pastaAlvo : destino;
const emUso = presosEm(pastaVelha);
if (emUso.length) {
  console.error(`ARQUIVO EM USO: ${emUso.map((a) => path.relative(pastaVelha, a)).join(", ")} (da exportação anterior). Feche o ${editor === "capcut" ? "CapCut" : "Premiere"} ou o programa que está com ele aberto e exporte de novo.`);
  if (TROCA) fs.rmSync(destino, { recursive: true, force: true });
  process.exit(3);
}
for (const f of fs.readdirSync(destino)) fs.rmSync(path.join(destino, f), { recursive: true, force: true });
const projeto = path.basename(casaDoProjeto(dir));
const tc = (s) => { const m = Math.floor(s / 60), r = s - m * 60; return `${String(m).padStart(2, "0")}m${r.toFixed(2).padStart(5, "0").replace(".", "s")}`; };
const limpa = (s) => String(s).replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim();
// nome relevante de cada material trazido de outro programa ("Apresentador", "Apoio - tags na mão"…): o `rotulo` do MONTAGEM.json
// (dado pelo editor na Montagem ou pelo Claude) manda nos nomes dos arquivos e dos clipes; sem ele, vale o nome do arquivo, como antes
const ROTULOS = (() => {
  const mp = new Map();
  try {
    const mg = JSON.parse(ler(path.join(dir, "MONTAGEM.json")));
    for (const x of mg.material || []) if (x.rotulo) for (const r of [x.arquivo, x.previa]) if (r) mp.set(path.basename(r, path.extname(r)).toLowerCase(), limpa(x.rotulo));
  } catch {}
  return mp;
})();
const rotuloDoArquivo = (rel) => ROTULOS.get(path.basename(rel, path.extname(rel)).toLowerCase()) || "";

const pecas = []; // cortes já resolvidos (arquivo puro, tempos), para a trilha do CapCut com a duração do vídeo
const guiaLinha = []; // arquivos dessa trilha, para o guia
const V = []; // trilhas de vídeo: { nome, clipes: [{ arq, start, dur, in, out, fps, w, h, alpha, nome }] , ref? }
const A = []; // trilhas de áudio: { nome, clipes: [{ arq, start, dur, in, out, vol, nome }] }
const guiaCortes = [], guiaSons = [], guiaCamadas = [];
const lutPlanos = []; // { n, start, dur, lut, aj, look, espaco } — só com cor pedida pelo editor: <video data-lut> ou COR.json do colorista
// receita de cor do colorista (COR.json na raiz do projeto, regras/cor.md): LUT e ajustes de cada take pelo nome do arquivo
let COR = null;
try { COR = require("./cor.js").lerCor(dir); } catch (e) { log("AVISO: " + e.message + " (a entrega sai sem a cor do colorista)"); }
function corDoTake(src) {
  if (!COR) return null;
  try { const r = require("./cor.js").receitaPara(COR, src); return r && (r.lut || Object.keys(r.ajustes).length) ? r : null; }
  catch (e) { log("AVISO: COR.json: " + e.message); return null; }
}
// planos seguidos com o mesmo LUT e os mesmos ajustes viram um trecho só
function trechosDeLut() {
  const ts = [];
  for (const p of [...lutPlanos].sort((a, b) => a.start - b.start)) {
    const u = ts[ts.length - 1];
    if (u && u.lut === p.lut && JSON.stringify(u.aj) === JSON.stringify(p.aj) && p.start <= u.fim + 0.05) { u.fim = Math.max(u.fim, p.start + p.dur); u.planos.push(p.n); }
    else ts.push({ lut: p.lut, aj: p.aj, look: p.look, espaco: p.espaco, ini: p.start, fim: p.start + p.dur, planos: [p.n] });
  }
  return ts;
}
// copia o .cube para LUTs/ da entrega (uma vez) e devolve o caminho dele lá; null se o arquivo não existe
const lutsCopiados = new Map();
function lutNaEntrega(rel) {
  if (lutsCopiados.has(rel)) return lutsCopiados.get(rel);
  const orig = path.resolve(dir, rel);
  let alvo = null;
  if (fs.existsSync(orig)) { fs.mkdirSync(path.join(destino, "LUTs"), { recursive: true }); alvo = path.join(destino, "LUTs", path.basename(orig)); fs.copyFileSync(orig, alvo); }
  else log("AVISO: LUT " + rel + " não existe; o trecho fica sem LUT na entrega");
  lutsCopiados.set(rel, alvo);
  return alvo;
}
// CapCut não lê Lumetri nem LUT do XML: com cor pedida, a "Filmagem com movimentos" sai das cópias com cor (assets/cor/),
// feitas ou reaproveitadas pelo exportar-mp4.js --so-cor, as mesmas do Exportar MP4. Os cortes continuam puros.
let pedeCorCapcut = editor === "capcut" && BAKE && !EDICAO && quer("montada") && (fs.existsSync(path.join(dir, "COR.json")) || cortes.some((k) => k.lut));
let corNoMov = false, corFalhou = null;
function copiasComCor() {
  log("Cor: preparando as cópias com cor para a \"Filmagem com movimentos\"…");
  const r = spawnSync(process.execPath, [path.join(__dirname, "exportar-mp4.js"), dir, "--so-cor"], { encoding: "utf8", maxBuffer: 1 << 26, windowsHide: true });
  const m = String(r.stdout || "").match(/@ec-cor (.+)/);
  if (r.status !== 0 || !m) throw new Error((String(r.stderr || "").trim().split(/\r?\n/).pop() || "o cor.js não respondeu").replace(/^✗ Exportação falhou: /, ""));
  for (const l of String(r.stdout).split(/\r?\n/)) if (l.startsWith("⚠ ")) log("AVISO: " + l.slice(2));
  return new Map(Object.entries(JSON.parse(m[1])));
}
function modeloLumetriOk() { try { return !!JSON.parse(fs.readFileSync(path.join(__dirname, "premiere", "lumetri-lut.json"), "utf8")).filtro; } catch { return false; } }
try {
  // o plano inteiro aparece no card antes de começar
  const ordem = quer("cortes") ? [...cortes].sort((a, b) => a.start - b.start) : [];
  const aRender = [...(quer("montada") ? [BAKE ? { id: "cortes", cache: "cortes-mov", nome: "Filmagem com movimentos", alpha: false, mov: true } : { id: "cortes", nome: "Filmagem montada (referência)", alpha: false }] : []), ...camadas.filter((c) => quer(c.id)).map((c) => ({ ...c, alpha: true }))];
  const jaFeito = (c) => valido(arqCache(c.cache || c.id, c.alpha ? "mov" : "mp4"));
  // movimentos de câmera de cada corte (movimentos.js: Chrome headless anda a timeline e mede cada <video>; sem Studio, sem render)
  const movimentos = new Map();
  if (MOV && !EDICAO && ordem.length) {
    item("mov", "Movimentos de câmera", "rodando", { pct: 0 });
    log("Movimentos de câmera: medindo o zoom e o deslocamento de cada corte (sem render)…");
    const r = spawnSync(process.execPath, [path.join(__dirname, "movimentos.js"), dir, "index.html", "--fps=" + FPS, "--ids=" + [...new Set(ordem.map((k) => k.id))].join(",")], { encoding: "utf8", maxBuffer: 512 * 2 ** 20, windowsHide: true });
    const m = String(r.stdout || "").match(/@ec-movimentos (.+)/);
    if (r.status !== 0 || !m) log("AVISO: não consegui medir os movimentos de câmera (" + String(r.stderr || "").trim().split("\n").pop().slice(0, 200) + "); os cortes saem sem keyframes.");
    else { try { for (const v of JSON.parse(m[1]).videos) if (!movimentos.has(v.id)) movimentos.set(v.id, v); } catch (e) { log("AVISO: leitura dos movimentos falhou: " + e.message); } }
    item("mov", "Movimentos de câmera", "feito", { pct: 100 });
  }
  // keyframes de um corte: escala (relativa ao enquadramento) e centro (fração do quadro) a cada quadro, reduzidos (Ramer–Douglas–Peucker)
  const chavesDe = (k, dur) => {
    const mv = movimentos.get(k.id); if (!mv || !mv.amostras.length) return null;
    if (Math.abs(mv.w - W) > 2 || Math.abs(mv.h - H) > 2) { log(`Movimento de ${k.id}: o vídeo não ocupa o quadro todo (${mv.w}×${mv.h}); sem keyframes nesse corte.`); return null; }
    const f0 = Math.round(k.start * FPS), n = Math.max(1, Math.round(dur * FPS));
    const pts = [];
    for (const a of mv.amostras) { const f = Math.round(a.t * FPS); if (f >= f0 && f <= f0 + n) pts.push({ f: f - f0, s: a.sy, x: (a.cx - W / 2) / W, y: (a.cy - H / 2) / H }); }
    if (pts.length < 2) return null;
    const TS = 0.004, TP = 0.002, erro = (p, a, b) => { const u = b.f === a.f ? 0 : (p.f - a.f) / (b.f - a.f); return Math.max(Math.abs(p.s - (a.s + (b.s - a.s) * u)) / TS, Math.abs(p.x - (a.x + (b.x - a.x) * u)) / TP, Math.abs(p.y - (a.y + (b.y - a.y) * u)) / TP); };
    const manter = new Set([0, pts.length - 1]);
    const rdp = (i, j) => { let mx = 0, im = -1; for (let t = i + 1; t < j; t++) { const e = erro(pts[t], pts[i], pts[j]); if (e > mx) { mx = e; im = t; } } if (mx > 1 && im > 0) { manter.add(im); rdp(i, im); rdp(im, j); } };
    rdp(0, pts.length - 1);
    const kf = [...manter].sort((a, b) => a - b).map((i) => pts[i]);
    const parado = kf.every((q) => Math.abs(q.s - kf[0].s) < TS && Math.abs(q.x - kf[0].x) < TP && Math.abs(q.y - kf[0].y) < TP);
    return parado ? { fixo: kf[0] } : { kf };
  };
  if (ordem.length) item("cortes", "Cortes de filmagem", "fila", { n: 0, total: ordem.length });
  for (const c of aRender) item("cam:" + c.id, c.nome, jaFeito(c) ? "reaproveitado" : "fila");
  if (sons.length) item("sons", "Sons (voz, trilha e efeitos)", "fila", { n: 0, total: sons.length });
  if (editor === "capcut" && ordem.length) item("linha", "Filmagem com a duração do vídeo", "fila");

  // 1) cortes isolados (CapCut e --separado) ou um arquivo por trecho contínuo do bruto (Premiere, padrão)
  const trilhasCorte = []; // fim de cada trilha de cortes, para não sobrepor
  const infos = ordem.map((k) => {
    const original = BRUTO_INTEIRO && k.bruto && fs.existsSync(path.resolve(dir, k.bruto)) ? k.bruto : null;
    if (BRUTO_INTEIRO && k.bruto && !original) log(`AVISO: ${k.src}: o bruto ${k.bruto} não existe; o corte sai da cópia com alça`);
    const fonte = original ? { rel: original, leve: false, inteiro: true } : fontePura(k.src), src = path.resolve(dir, fonte.rel), p = probe(src);
    if (fonte.leve && fonte.puro) log(`Corte: ${k.src} é cópia de revisão; uso o puro ${fonte.rel}`);
    if (fonte.leve && !fonte.puro) { semPuro.push(k.src); log(`AVISO: ${k.src} é cópia de revisão e não achei o puro (pasta cortes ao lado); o corte sai dela`); }
    const dur = k.dur != null ? k.dur : Math.max(0, (p.duracao || 0) - k.mediaStart) / k.rate;
    return { k, fonte, src, p, dur, usoIni: k.mediaStart + (fonte.inteiro ? k.brutoIni : 0), usoDur: dur * k.rate, ext: (path.extname(fonte.rel) || ".mp4").toLowerCase() }; // a cópia mantém o contêiner/codec do bruto
  });
  // grupos: planos do mesmo bruto cujos trechos usados ficam a até GAP_JUNTAR s um do outro viram UM arquivo (na ordem do bruto)
  const grupos = [];
  if (JUNTAR) {
    const porSrc = new Map();
    infos.forEach((x) => { (porSrc.get(x.src) || porSrc.set(x.src, []).get(x.src)).push(x); });
    for (const lista of porSrc.values()) {
      lista.sort((a, b) => a.usoIni - b.usoIni);
      let g = null;
      for (const x of lista) {
        if (g && (x.fonte.inteiro || x.usoIni - g.fimUso <= GAP_JUNTAR)) { g.itens.push(x); g.fimUso = Math.max(g.fimUso, x.usoIni + x.usoDur); }
        else { g = { itens: [x], iniUso: x.usoIni, fimUso: x.usoIni + x.usoDur }; grupos.push(g); }
      }
    }
    grupos.sort((a, b) => Math.min(...a.itens.map((x) => x.k.start)) - Math.min(...b.itens.map((x) => x.k.start)));
    grupos.forEach((g, gi) => g.itens.forEach((x) => { x.grupo = g; g.n = String(gi + 1).padStart(2, "0"); }));
    log(`Filmagem: ${infos.length} plano(s) em ${grupos.length} arquivo(s) (um por trecho contínuo do bruto).`);
  }
  infos.forEach((x, i) => {
    const { k, fonte, src, p, dur, usoIni, usoDur, ext } = x;
    const n = String(i + 1).padStart(2, "0");
    let arq, entrada, durArq;
    item("cortes", "Cortes de filmagem", "rodando", { n: i, total: ordem.length, pct: Math.round(i / ordem.length * 100) });
    if (JUNTAR) {
      const g = x.grupo;
      if (!g.arq && fonte.inteiro) { // bruto inteiro: o próprio original (hardlink), o plano usa só o trecho dele
        g.arq = path.join(destino, "Cortes", `Filmagem ${g.n} - ${path.basename(fonte.rel)}`);
        fs.mkdirSync(path.dirname(g.arq), { recursive: true });
        log(`Filmagem ${g.n}: ${fonte.rel} inteiro (${g.itens.length} plano(s), ${g.itens.map((y) => y.usoIni.toFixed(2) + " s").join(", ")})`);
        entregar(src, g.arq); g.kf = 0; g.durArq = p.duracao || g.fimUso; g.temAudio = temAudio(g.arq); brutosInteiros++;
      }
      if (!g.arq) { // o arquivo do grupo sai uma vez, na primeira vez que um plano dele aparece
        const gIni = g.iniUso, gFim = g.fimUso, antes = Math.min(ALCA, gIni), depois = Math.max(0, Math.min(ALCA, (p.duracao || gFim) - gFim));
        const reqIni = gIni - antes, reqFim = gFim + depois;
        g.arq = path.join(destino, "Cortes", `Filmagem ${g.n} - ${rotuloDoArquivo(fonte.rel) || limpa(path.basename(fonte.rel, path.extname(fonte.rel)))} - ${tc(gIni)}${ext}`);
        fs.mkdirSync(path.dirname(g.arq), { recursive: true });
        log(`Filmagem ${g.n}: ${k.src} (${gIni.toFixed(2)}–${gFim.toFixed(2)} s do bruto, ${g.itens.length} plano(s))`);
        let kf = copiarCorte(src, reqIni, reqFim, g.arq);
        if (kf == null) { recodificados.push(k.src); log(`AVISO: não deu para copiar ${path.basename(src)} sem recodificar; recodifiquei preservando a cor`); cortar(src, reqIni, reqFim - reqIni, g.arq, p); kf = reqIni; }
        g.kf = kf; g.durArq = reqFim - kf; g.temAudio = temAudio(g.arq);
      }
      arq = g.arq; entrada = usoIni - g.kf; durArq = g.durArq;
    } else if (fonte.inteiro) {
      arq = path.join(destino, "Cortes", `Corte ${n} - ${tc(k.start)} - ${path.basename(fonte.rel)}`);
      fs.mkdirSync(path.dirname(arq), { recursive: true });
      log(`Corte ${n}/${ordem.length}: ${fonte.rel} inteiro (${usoIni.toFixed(2)}–${(usoIni + usoDur).toFixed(2)} s) → ${tc(k.start)}`);
      entregar(src, arq); entrada = usoIni; durArq = p.duracao || usoIni + usoDur; brutosInteiros++;
    } else {
      // alças (sobra antes/depois) quando a mídia tem; a cópia ainda pode começar antes (no keyframe), o que só aumenta a sobra
      const antes = Math.min(ALCA, usoIni);
      const depois = Math.max(0, Math.min(ALCA, (p.duracao || usoIni + usoDur) - usoIni - usoDur));
      const reqIni = usoIni - antes, reqFim = usoIni + usoDur + depois;
      arq = path.join(destino, editor === "capcut" ? "Cortes soltos" : "Cortes", `Corte ${n} - ${tc(k.start)} - ${rotuloDoArquivo(fonte.rel) || limpa(path.basename(fonte.rel, path.extname(fonte.rel)))}${ext}`);
      fs.mkdirSync(path.dirname(arq), { recursive: true });
      log(`Corte ${n}/${ordem.length}: ${k.src} (${usoIni.toFixed(2)}–${(usoIni + usoDur).toFixed(2)} s) → ${tc(k.start)}`);
      // cópia sem recodificar (mantém codec/cor do bruto); começa no keyframe <= reqIni, então o quadro pedido fica em usoIni−kf
      let kf = copiarCorte(src, reqIni, reqFim, arq);
      if (kf == null) { recodificados.push(k.src); log(`AVISO: não deu para copiar ${path.basename(src)} sem recodificar; recodifiquei preservando a cor`); cortar(src, reqIni, reqFim - reqIni, arq, p); kf = reqIni; }
      entrada = usoIni - kf; durArq = reqFim - kf;
    }
    pecas.push({ src, start: k.start, dur, mediaStart: usoIni, rate: k.rate, p });
    let t = trilhasCorte.findIndex((fim) => fim <= k.start + 1e-3);
    if (t < 0) { trilhasCorte.push(0); t = trilhasCorte.length - 1; }
    trilhasCorte[t] = k.start + dur;
    const rc = corDoTake(k.src), lutK = k.lut || (rc && rc.lut) || null, ajK = rc && Object.keys(rc.ajustes).length ? rc.ajustes : null;
    (V[t] = V[t] || { corte: true, nome: JUNTAR ? `Filmagem${t ? " " + (t + 1) : ""}` : `Cortes ${t + 1}`, clipes: [] }).clipes.push({ arq, lut: lutK, aj: ajK, start: k.start, dur, in: entrada, out: entrada + usoDur, fps: p.fps || FPS, w: p.width || W, h: p.height || H, rate: k.rate, nome: rotuloDoArquivo(fonte.rel) ? `${rotuloDoArquivo(fonte.rel)} ${n}` : `${JUNTAR ? "Plano" : "Corte"} ${n}`, temAudio: JUNTAR ? x.grupo.temAudio : temAudio(arq), durArq, mov: MOV ? chavesDe(k, dur) : null });
    const corta = editor === "capcut" && entrada > 0.04 ? ` · corte o 1º ${entrada.toFixed(2)} s (sobra antes do ponto)` : "";
    if (lutK || ajK) lutPlanos.push({ n, start: k.start, dur, lut: lutK, aj: ajK, look: rc && rc.looks.length ? rc.looks.join(" + ") : (ajK ? "ajustes" : ""), espaco: k.espacoCor || (rc && rc.espaco) || (lutK ? path.basename(lutK, path.extname(lutK)) : "como gravado") });
    guiaCortes.push(`| ${n} | \`${path.basename(arq)}\` | ${tc(k.start)} → ${tc(k.start + dur)} | ${fonte.rel}${fonte.leve && !fonte.puro ? " ⚠ cópia de revisão" : ""} · ${usoIni.toFixed(2)}–${(usoIni + usoDur).toFixed(2)} s${k.rate !== 1 ? ` · velocidade ${k.rate}×` : ""}${p.width ? ` · ${p.width}×${p.height}` : ""}${corta} |`);
  });

  if (ordem.length) item("cortes", "Cortes de filmagem", "feito", { n: ordem.length, total: ordem.length, pct: 100 });

  // 2) camadas visuais (cada faixa marcada) + vídeo montado de referência
  let etapa = 0, numCamada = SEL && !quer("cortes") && !quer("montada") ? 1 : 2; // CapCut: a referência é a 1; as camadas seguem em 2, 3… sem pular número quando uma sai vazia
  const pendentes = aRender.filter((c) => !jaFeito(c)).length;
  aRender.forEach((c, i) => {
    let cache = arqCache(c.cache || c.id, c.alpha ? "mov" : "mp4");
    trocarPuros = !!c.mov; // a filmagem com movimentos sai dos arquivos puros (não das cópias leves da revisão)
    manterEfeitoCor = !!c.mov;
    if (c.mov && pedeCorCapcut) {
      const comCor = arqCache("cortes-mov-cor", "mp4");
      if (valido(comCor)) { cache = comCor; corNoMov = true; }
      else {
        item("cam:" + c.id, c.nome, "rodando", { pct: 0 });
        try { corMap = copiasComCor(); if (corMap.size) { cache = comCor; corNoMov = true; } }
        catch (e) { corFalhou = e.message; log("AVISO: a cor não entrou na Filmagem com movimentos: " + e.message + " (ela sai sem a cor)"); }
      }
    }
    if (valido(cache)) log(`"${c.nome}": usando o render já feito (projeto não mudou).`);
    else {
      item("cam:" + c.id, c.nome, "rodando", { pct: 0 });
      log(`ETAPA ${++etapa}/${Math.max(etapa, pendentes)}: ${c.nome}`); render(c.id, c.nome, cache, c.alpha, c.mov);
      item("cam:" + c.id, c.nome, "feito", { pct: 100 });
    }
    manterEfeitoCor = false; corMap = new Map();
    const ref = c.id === "cortes";
    if (!ref && camadaVazia(cache)) { ausente(c.id, c.nome, "sem nada visível (transparente)"); log(`"${c.nome}": sem nada visível; não exportada.`); item("cam:" + c.id, c.nome + " (vazia, não exportada)", "feito", { pct: 100 }); return; }
    const nome = editor === "capcut"
      ? (ref ? (c.mov ? `Filmagem com movimentos.mp4` : `Referência - Filmagem montada.mp4`) : `${numCamada++} - ${c.nome}.mov`)
      : (ref ? (c.mov ? `Filmagem com movimentos.mp4` : `Referência - Filmagem montada.mp4`) : `${c.nome}.mov`);
    const arq = path.join(destino, nome);
    entregar(cache, arq);
    const trilha = { nome: c.nome, ref, clipes: [{ arq, start: 0, dur: TOTAL, in: 0, out: TOTAL, fps: FPS, w: W, h: H, alpha: c.alpha, nome: c.nome }] };
    if (ref) V.refTrilha = trilha; else { V.push(trilha); guiaCamadas.push(`| ${editor === "capcut" ? i + 1 : "V" + V.length} | \`${nome}\` | ${c.nome} | 00:00 → fim |`); }
  });

  // 3) áudio: no Premiere cada som vira um clipe; no CapCut um arquivo por tipo + os efeitos sonoros soltos
  const ROT = { voz: "Voz", trilha: "Trilha", sfx: "Efeitos sonoros", vinheta: "Vinhetas" };
  let feitos = 0;
  if (sons.length) item("sons", "Sons (voz, trilha e efeitos)", "rodando", { n: 0, total: sons.length, pct: 0 });
  for (const cat of ["voz", "trilha", "sfx", "vinheta"]) {
    if (!quer(cat)) continue;
    const lista = sons.filter((s) => s.cat === cat).sort((a, b) => a.start - b.start);
    if (!lista.length) continue;
    const pasta = path.join(destino, editor === "capcut" ? "Áudio" : "Áudio", cat === "sfx" && (editor === "capcut" || JUNTAR) ? "Efeitos sonoros soltos" : (editor === "premiere" ? ROT[cat] : ""));
    if (JUNTAR) { // uma faixa por tipo: um arquivo com o tipo inteiro (volumes e fades já aplicados) e um clipe só no XML
      const stem = path.join(destino, "Áudio", `${ROT[cat]}.wav`);
      fs.mkdirSync(path.dirname(stem), { recursive: true });
      mixar(lista, stem);
      A.push({ cat, t: 0, nome: ROT[cat], clipes: [{ arq: stem, start: 0, dur: TOTAL, in: 0, out: TOTAL, vol: 1, nome: ROT[cat] }] });
      guiaSons.push(`| ${ROT[cat]} | \`Áudio/${ROT[cat]}.wav\` | 00:00 → fim (${lista.length} som(ns), já com volumes e fades) |`);
      if (cat !== "sfx") { feitos += lista.length; item("sons", "Sons (voz, trilha e efeitos)", "rodando", { n: feitos, total: sons.length, pct: Math.round(feitos / sons.length * 100) }); continue; }
    }
    if (editor === "capcut") {
      const stem = path.join(destino, "Áudio", `${ROT[cat]}.wav`);
      fs.mkdirSync(path.dirname(stem), { recursive: true });
      mixar(lista, stem);
      guiaSons.push(`| ${ROT[cat]} | \`Áudio/${ROT[cat]}.wav\` | 00:00 → fim (já com volumes e fades) |`);
      if (cat !== "sfx") continue;
    }
    fs.mkdirSync(pasta, { recursive: true });
    const fins = [];
    lista.forEach((s, i) => {
      const n = String(i + 1).padStart(2, "0");
      const nome = `${ROT[cat]} ${n} - ${tc(s.start)} - ${limpa(path.basename(s.src, path.extname(s.src)))}.wav`;
      const arq = path.join(pasta, nome);
      const d = somIsolado(s, arq) / (s.rate || 1);
      feitos++; item("sons", "Sons (voz, trilha e efeitos)", "rodando", { n: feitos, total: sons.length, pct: Math.round(feitos / sons.length * 100) });
      if (JUNTAR) { guiaSons.push(`| ${ROT[cat]} ${n} (solto) | \`Áudio/Efeitos sonoros soltos/${nome}\` | ${tc(s.start)} · volume ${s.vol} |`); return; }
      if (editor === "capcut") { guiaSons.push(`| ${ROT[cat]} ${n} | \`Áudio/Efeitos sonoros soltos/${nome}\` | ${tc(s.start)} · volume ${s.vol} |`); return; }
      let t = fins.findIndex((fim) => fim <= s.start + 1e-3);
      if (t < 0) { fins.push(0); t = fins.length - 1; }
      fins[t] = s.start + d;
      const nomeTrilha = `${ROT[cat]}${fins.length > 1 || t > 0 ? " " + (t + 1) : ""}`;
      let tr = A.find((x) => x.cat === cat && x.t === t);
      if (!tr) { tr = { cat, t, nome: nomeTrilha, clipes: [] }; A.push(tr); }
      tr.clipes.push({ arq, start: s.start, dur: d, in: 0, out: d, vol: s.vol, nome: `${ROT[cat]} ${n}`, fadeIn: s.fadeIn, fadeOut: s.fadeOut });
    });
  }
  if (sons.length) item("sons", "Sons (voz, trilha e efeitos)", "feito", { n: sons.length, total: sons.length, pct: 100 });

  // 4) a "Filmagem montada" é para comparar: leva o mix inteiro (o som separado continua em Áudio/). Arquivo próprio, sem hardlink,
  // porque o render guardado no cache é mudo
  if (V.refTrilha && sons.length && !BAKE) {
    const arq = V.refTrilha.clipes[0].arq, cache = arqCache("cortes", "mp4"), mix = path.join(os.tmpdir(), `editclau-mix-${process.pid}.wav`);
    try { mixar(sons, mix); juntarSom(cache, mix, arq); } finally { fs.rmSync(mix, { force: true }); }
  }

  // 5) CapCut: filmagem com a duração do vídeo. O som dela é o que a montagem toca: a voz, se o projeto tem voz (a mesma de
  // Áudio/Voz.wav); senão, o som dos próprios brutos no tempo de cada corte.
  if (editor === "capcut" && pecas.length) {
    const trilhas = trilhasDeCorte(pecas), vozStem = path.join(destino, "Áudio", "Voz.wav");
    trilhas.forEach((tr, t) => {
      const alpha = t > 0, enc = encoderDe(tr[0].p, alpha);
      const nomeT = `1${trilhas.length > 1 ? "abcdefghij"[t] || t + 1 : ""} - Cortes${enc.ext}`, arq = path.join(destino, nomeT);
      const cache = arqCache(`linha-${t}`, enc.ext.slice(1)), pct = (x) => Math.round(((t + x) / trilhas.length) * 100);
      item("linha", "Filmagem com a duração do vídeo", "rodando", { pct: pct(0) });
      if (valido(cache)) log(`"${nomeT}": usando a trilha já feita (projeto não mudou).`);
      else { log(`Montando "${nomeT}" (${tr.length} corte(s), duração do vídeo)…`); renderTrilhaCortes(tr, alpha, cache, enc, (x) => item("linha", "Filmagem com a duração do vídeo", "rodando", { pct: pct(x) })); }
      const comSom = tr.filter((c) => temAudio(c.src));
      let audio = null, mixBrutos = null, somDela = "sem som (os brutos não têm áudio)";
      if (t === 0 && fs.existsSync(vozStem)) { audio = vozStem; somDela = "a voz (a mesma de `Áudio/Voz.wav`)"; }
      else if (comSom.length) {
        audio = mixBrutos = path.join(os.tmpdir(), `editclau-brutos-${process.pid}-${t}.wav`); somDela = "o som dos brutos, no tempo de cada corte";
        mixar(tr.map((c, i) => ({ ...c, vol: 1, fadeIn: 0, fadeOut: 0, dur: Math.min(c.dur, tr[i + 1] ? tr[i + 1].start - c.start : c.dur) })).filter((c) => comSom.some((x) => x.src === c.src) && c.dur > 0), audio);
      }
      try { juntarSom(cache, audio, arq); } finally { if (mixBrutos) fs.rmSync(mixBrutos, { force: true }); }
      guiaLinha.push(`| ${nomeT.split(" ")[0]} | \`${nomeT}\` | ${tr.length} corte(s) · ${tr[0].p.width}×${tr[0].p.height}${alpha ? " · com transparência" : ""} · som: ${somDela} | 00:00 → fim |`);
    });
    item("linha", "Filmagem com a duração do vídeo", "feito", { pct: 100 });
  }
} finally {
  for (const f of temporarios) fs.rmSync(f, { force: true });
}

// ------------------------------------------------------------ Premiere: XML (FCP 7) com cada corte, camada e som como clipe
const notaTrechos = [];
if (editor === "premiere" && !SEL && !fs.existsSync(path.join(dir, "TRECHO.json"))) {
  const pastaTr = path.join(dir, "trechos");
  const lista = fs.existsSync(pastaTr) ? fs.readdirSync(pastaTr).map((n) => path.join(pastaTr, n)).filter((d) => fs.existsSync(path.join(d, "TRECHO.json")) && fs.existsSync(path.join(d, "index.html"))) : [];
  for (const td of lista) {
    let info; try { info = JSON.parse(ler(path.join(td, "TRECHO.json"))); } catch { continue; }
    const nomeT = info.nome || path.basename(td), ini = +info.ini, fim = +info.fim;
    if (!(fim > ini)) continue;
    item("trecho:" + path.basename(td), `Trecho "${nomeT}" no lugar (${tc(ini)}–${tc(fim)})`, "rodando", { pct: 0 });
    log(`Trecho "${nomeT}": exportando as faixas dele para pôr no lugar (${tc(ini)}–${tc(fim)})…`);
    const r = spawnSync(process.execPath, [__filename, td, "premiere", ...(SEPARADO ? ["--separado"] : [])], { encoding: "utf8", maxBuffer: 256 * 2 ** 20, windowsHide: true, env: { ...process.env, EXPORTAR_FILHO: "1" } });
    const saida = (r.stdout || "") + (r.stderr || "");
    for (const l of saida.split(/\r?\n/)) if (l && !l.startsWith("@ec-") && !l.startsWith("PASTA:")) log("  [trecho] " + l.slice(0, 300));
    const m = saida.match(/@ec-faixas (.+)/);
    if (r.status !== 0 || !m) {
      const motivo = (r.stderr || "").trim().split(/\r?\n/).pop() || "erro na exportação do trecho";
      log(`AVISO: trecho "${nomeT}" ficou de fora: ${motivo}`); notaTrechos.push(`⚠ Trecho **${nomeT}** (${tc(ini)}–${tc(fim)}) ficou de fora: ${motivo}. As faixas originais continuam nesse intervalo.`);
      item("trecho:" + path.basename(td), `Trecho "${nomeT}" (ficou de fora)`, "feito", { pct: 100 }); continue;
    }
    const tf = JSON.parse(m[1]), sub = path.join(destino, limpa(`Trecho - ${nomeT}`));
    // arquivos do trecho dentro da entrega do vídeo inteiro (hardlink; cópia se não der)
    const levar = (arq) => { const novo = path.join(sub, path.relative(tf.pasta, arq)); if (!fs.existsSync(novo)) { fs.mkdirSync(path.dirname(novo), { recursive: true }); try { fs.linkSync(arq, novo); } catch { fs.copyFileSync(arq, novo); } } return novo; };
    // corta um clipe no intervalo [ini, fim): sobra o pedaço de antes e o de depois (in/out acompanham a velocidade do clipe)
    const fatiar = (c) => {
      const a = c.start, b = c.start + c.dur; if (b <= ini + 1e-3 || a >= fim - 1e-3) return [c];
      const r = c.dur > 0 ? (c.out - c.in) / c.dur : 1, partes = [];
      if (a < ini - 1e-3) partes.push({ ...c, dur: ini - a, out: c.in + (ini - a) * r, fadeOut: 0, nome: c.nome + " (antes do trecho)" });
      if (b > fim + 1e-3) partes.push({ ...c, start: fim, dur: b - fim, in: c.in + (fim - a) * r, fadeIn: 0, movOff: (c.movOff || 0) + Math.round((fim - a) * FPS), nome: c.nome + " (depois do trecho)" });
      return partes;
    };
    for (const tr of V) tr.clipes = tr.clipes.flatMap(fatiar);
    for (const tr of A) tr.clipes = tr.clipes.flatMap(fatiar);
    const poe = (c) => ({ ...c, arq: levar(c.arq), start: c.start + ini });
    for (const tr of tf.V) V.push({ ...tr, nome: `Trecho ${nomeT} · ${tr.nome}`, clipes: tr.clipes.map(poe) });
    for (const tr of tf.A) A.push({ ...tr, nome: `Trecho ${nomeT} · ${tr.nome}`, clipes: tr.clipes.map(poe) });
    if (V.refTrilha) { V.refTrilha.clipes = V.refTrilha.clipes.flatMap(fatiar); if (tf.ref) V.refTrilha.clipes.push(...tf.ref.clipes.map(poe)); }
    notaTrechos.push(`**Trecho ${nomeT}** (${tc(ini)}–${tc(fim)}): as faixas originais foram cortadas nesse intervalo e as do trecho entram no lugar, nas trilhas "Trecho ${nomeT} · …" (arquivos em \`${path.basename(sub)}/\`). É o mesmo conteúdo das faixas exportadas no próprio trecho.`);
    item("trecho:" + path.basename(td), `Trecho "${nomeT}" no lugar (${tc(ini)}–${tc(fim)})`, "feito", { pct: 100 });
  }
}
if (editor === "premiere") {
  const url = (p) => "file://localhost/" + encodeURI(naEntrega(p).replace(/\\/g, "/")).replace(/#/g, "%23").replace(/\(/g, "%28").replace(/\)/g, "%29");
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const ntsc = (fps) => Math.abs(fps - Math.round(fps)) > 0.01;
  const rate = (fps) => `<rate><timebase>${Math.round(fps)}</timebase><ntsc>${ntsc(fps) ? "TRUE" : "FALSE"}</ntsc></rate>`;
  const fr = (s, fps = FPS) => Math.round(s * fps);
  let idf = 0, idc = 0;
  const arquivosXml = new Map();
  const fileTag = (c, video) => {
    if (arquivosXml.has(c.arq)) return `<file id="${arquivosXml.get(c.arq)}"/>`;
    const id = `f${++idf}`; arquivosXml.set(c.arq, id);
    const fps = video ? c.fps : FPS;
    const somMedia = `<audio><samplecharacteristics><depth>24</depth><samplerate>48000</samplerate></samplecharacteristics><channelcount>2</channelcount></audio>`;
    const media = video
      ? `<video><samplecharacteristics>${rate(fps)}<width>${c.w}</width><height>${c.h}</height><pixelaspectratio>square</pixelaspectratio></samplecharacteristics></video>${c.temAudio ? somMedia : ""}`
      : somMedia;
    return `<file id="${id}"><name>${esc(path.basename(c.arq))}</name><pathurl>${url(c.arq)}</pathurl>${rate(fps)}<duration>${fr(Math.max(c.out + 1, c.durArq || 0), fps)}</duration><media>${media}</media></file>`;
  };
  // escala para cobrir o quadro (o vídeo do HyperFrames usa object-fit: cover). Com movimentos medidos (c.mov), a escala e o centro
  // viram keyframes (Scale e Center do Basic Motion): escala = cobrir × zoom da câmera; centro = fração do quadro (0,0 = meio)
  const movimento = (c) => {
    const esc100 = Math.max(W / c.w, H / c.h) * 100;
    const par = (id, nome, vmin, vmax, corpo) => `<parameter><parameterid>${id}</parameterid><name>${nome}</name><valuemin>${vmin}</valuemin><valuemax>${vmax}</valuemax>${corpo}</parameter>`;
    const efeito = (pars) => `<filter><effect><name>Basic Motion</name><effectid>basic</effectid><effectcategory>motion</effectcategory><effecttype>motion</effecttype><mediatype>video</mediatype>${pars}</effect></filter>`;
    const ctr = (x, y) => `<value><horiz>${x.toFixed(5)}</horiz><vert>${y.toFixed(5)}</vert></value>`;
    const m = c.mov;
    if (!m) return Math.abs(esc100 - 100) < 0.5 ? "" : efeito(par("scale", "Scale", 0, 1000, `<value>${esc100.toFixed(2)}</value>`));
    if (m.fixo) { const q = m.fixo; return efeito(par("scale", "Scale", 0, 1000, `<value>${(esc100 * q.s).toFixed(2)}</value>`) + ((Math.abs(q.x) > 1e-4 || Math.abs(q.y) > 1e-4) ? par("center", "Center", "", "", ctr(q.x, q.y)) : "")); }
    // keyframes do corte inteiro → só o pedaço que este clipe usa (movOff = frames já cortados do começo), com as pontas interpoladas
    const nf = Math.round(c.dur * FPS), off = c.movOff || 0, ks = m.kf;
    const em = (f) => { let i = ks.findIndex((q) => q.f >= f); if (i < 0) return ks[ks.length - 1]; if (i === 0 || ks[i].f === f) return ks[i]; const A0 = ks[i - 1], B0 = ks[i], u = (f - A0.f) / (B0.f - A0.f); return { f, s: A0.s + (B0.s - A0.s) * u, x: A0.x + (B0.x - A0.x) * u, y: A0.y + (B0.y - A0.y) * u }; };
    const dentro = [{ ...em(off), f: 0 }, ...ks.filter((q) => q.f > off && q.f < off + nf).map((q) => ({ ...q, f: q.f - off })), { ...em(off + nf), f: nf }];
    const kS = dentro.map((q) => `<keyframe><when>${q.f}</when><value>${(esc100 * q.s).toFixed(2)}</value></keyframe>`).join("");
    const kC = dentro.map((q) => `<keyframe><when>${q.f}</when>${ctr(q.x, q.y)}</keyframe>`).join("");
    return efeito(par("scale", "Scale", 0, 1000, kS) + par("center", "Center", "", "", kC));
  };
  const nivel = (v) => (v === 1 ? "" : `<filter><effect><name>Audio Levels</name><effectid>audiolevels</effectid><effectcategory>audiolevels</effectcategory><effecttype>audiolevels</effecttype><mediatype>audio</mediatype><parameter><parameterid>level</parameterid><name>Level</name><valuemin>0</valuemin><valuemax>3.98109</valuemax><value>${v}</value></parameter></effect></filter>`);
  const clipV = (c) => `<clipitem id="c${++idc}"><name>${esc(c.nome)}</name><enabled>TRUE</enabled>${rate(FPS)}<start>${fr(c.start)}</start><end>${fr(c.start + c.dur)}</end><in>${fr(c.in)}</in><out>${fr(c.out)}</out>${fileTag(c, true)}${c.alpha ? "<alphatype>straight</alphatype>" : ""}${movimento(c)}${c.lut || c.aj ? lumetri(c.lut, c.aj) : ""}</clipitem>`;
  const clipA = (c) => `<clipitem id="c${++idc}"><name>${esc(c.nome)}</name><enabled>${c.desligado ? "FALSE" : "TRUE"}</enabled>${rate(FPS)}<start>${fr(c.start)}</start><end>${fr(c.start + c.dur)}</end><in>${fr(c.in)}</in><out>${fr(c.out)}</out>${fileTag(c, false)}<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>${nivel(c.vol)}</clipitem>`;
  const trilhaV = (t, ligada = true) => `<track>${t.clipes.map(clipV).join("")}<enabled>${ligada ? "TRUE" : "FALSE"}</enabled><locked>FALSE</locked></track>`;
  const trilhaA = (t) => `<track>${t.clipes.map(clipA).join("")}<enabled>${t.desligada ? "FALSE" : "TRUE"}</enabled><locked>FALSE</locked></track>`;
  // LUT pedido pelo editor (data-lut): Lumetri Color com o LUT de entrada no próprio clipe, pelo modelo tirado de um XML do
  // Premiere (premiere/lumetri-lut.json). Camada de ajuste não dá: o FCP XML não tem esse item (o Premiere grava "Vídeo preto").
  let modeloLumetri;
  // Com o COR.json do colorista, os ajustes da receita entram nos parâmetros do mesmo Lumetri (cor.js → aplicarNoFiltro).
  const lumetri = (rel, aj) => {
    if (modeloLumetri === undefined) {
      try { modeloLumetri = JSON.parse(fs.readFileSync(path.join(__dirname, "premiere", "lumetri-lut.json"), "utf8")); }
      catch (e) { modeloLumetri = null; log("AVISO: modelo do Lumetri (premiere/lumetri-lut.json) não abriu; cor só pelo LEIA-ME"); }
    }
    if (!modeloLumetri) return "";
    const abs = rel ? lutNaEntrega(rel) : null;
    if (!abs && !aj) return "";
    const p = abs ? naEntrega(abs).replace(/\//g, "\\") : "";
    // sem LUT (amostra do Premiere de 07/12/2026): Blob = só o BOM do UTF-16 ("/v4="), p4 sem <value>, p5 = 0
    const blob = p ? Buffer.from(modeloLumetri.blob.split("{{LUT}}").join(p), "utf8").toString("base64") : "/v4=";
    let filtro = modeloLumetri.filtro.replace("{{BLOB}}", blob).replace("{{P4}}", Buffer.from(p + "\0", "utf16le").toString("base64"));
    const cor = require("./cor.js");
    if (!p) filtro = filtro.replace(/(<parameterid>4<\/parameterid>(?:(?!<\/parameter>)[\s\S])*?)<value>[^<]*<\/value>/, "$1").replace(/(<parameterid>5<\/parameterid>(?:(?!<\/parameter>)[\s\S])*?<value>)[^<]*(<\/value>)/, "$1-91445760000000000,0,0,0,0,0,0,0$2");
    if (aj) filtro = cor.aplicarNoFiltro(filtro, aj).filtro;
    return filtro;
  };
  // a "Filmagem com movimentos" é um arquivo só com o vídeo todo: com LUT pedido, ela é dividida nos trechos de cada espaço
  // de cor (o corte entre trechos fica no começo do trecho seguinte) e cada pedaço leva o seu LUT
  if (lutPlanos.length && V.refTrilha) {
    // plano sem cor antes, entre ou depois dos trechos fica num pedaço sem Lumetri (17/12/2026: antes o LUT do vizinho o cobria)
    const ts = trechosDeLut(), pedacos = [];
    ts.forEach((t, i) => {
      if (!i && t.ini >= 0.05) pedacos.push({ ini: -1e9, fim: t.ini });
      const prox = ts[i + 1], cola = prox && prox.ini <= t.fim + 0.05;
      const fim = cola ? prox.ini : !prox && t.fim >= TOTAL - 0.05 ? 1e9 : t.fim;
      pedacos.push({ ini: !i && t.ini < 0.05 ? -1e9 : t.ini, fim, lut: t.lut, aj: t.aj, espaco: t.espaco });
      if (!cola && fim < 1e9) pedacos.push({ ini: fim, fim: prox ? prox.ini : 1e9 });
    });
    V.refTrilha.clipes = V.refTrilha.clipes.flatMap((c) => {
      const r = c.dur > 0 ? (c.out - c.in) / c.dur : 1, partes = [];
      for (const q of pedacos) {
        const a = Math.max(c.start, q.ini), b = Math.min(c.start + c.dur, q.fim);
        if (b - a < 0.5 / FPS) continue;
        partes.push({ ...c, start: a, dur: b - a, in: c.in + (a - c.start) * r, out: c.in + (b - c.start) * r, lut: q.lut, aj: q.aj, nome: c.nome + (q.espaco ? " · " + q.espaco : "") });
      }
      return partes.length ? partes : [c];
    });
  }
  // som dos próprios brutos, cada um sob o seu corte (mesmos in/out da imagem). Se o projeto tem voz, a trilha vem desligada,
  // senão dobraria com ela: o editor liga quando quiser o som original
  const temVoz = sons.some((s) => s.cat === "voz");
  const somCortes = V.map((t, i) => ({ cat: "cortes", t: i, desligada: temVoz, clipes: t.clipes.filter((c) => c.temAudio).map((c) => ({ ...c, vol: 1, desligado: temVoz })) })).filter((t) => t.clipes.length);
  const ordemA = [...A, ...somCortes].sort((a, b) => ["voz", "trilha", "vinheta", "sfx", "cortes"].indexOf(a.cat) - ["voz", "trilha", "vinheta", "sfx", "cortes"].indexOf(b.cat) || a.t - b.t);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="5">
<sequence id="seq"><name>${esc(projeto)} - faixas</name><duration>${fr(TOTAL)}</duration>${rate(FPS)}
<timecode>${rate(FPS)}<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode>
<media>
<video><format><samplecharacteristics>${rate(FPS)}<width>${W}</width><height>${H}</height><anamorphic>FALSE</anamorphic><pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance></samplecharacteristics></format>${MOV && V.refTrilha ? trilhaV(V.refTrilha, true) : ""}${V.map((t) => trilhaV(t, !(MOV && V.refTrilha && t.corte))).join("")}${!MOV && V.refTrilha ? trilhaV(V.refTrilha, false) : ""}</video>
<audio><numOutputChannels>2</numOutputChannels><format><samplecharacteristics><depth>24</depth><samplerate>48000</samplerate></samplecharacteristics></format>${ordemA.map(trilhaA).join("")}</audio>
</media></sequence>
</xmeml>
`;
  fs.writeFileSync(path.join(destino, `${projeto} - faixas.xml`), xml);
  if (process.env.EXPORTAR_FILHO) log("@ec-faixas " + JSON.stringify({ V: [...V], ref: V.refTrilha || null, A, total: TOTAL, pasta: destino }));
}

// ------------------------------------------------------------ camadas de LUT (07/12/2026; só quando o editor pede: o <video> traz data-lut)
// Os cortes continuam puros (log). Os .cube vão para LUTs/ na entrega e o LEIA-ME diz qual LUT vai em cada trecho, para a camada
// de ajuste no Premiere/CapCut. Sem data-lut nos vídeos (o normal), nada disto acontece.
let notaLut = "";
if (lutPlanos.length) {
  const nomesLut = new Map(lutPlanos.filter((p) => p.lut).map((p) => { const a = lutNaEntrega(p.lut); return [p.lut, a && path.basename(a)]; }));
  const trechosLut = trechosDeLut();
  const noXml = editor === "premiere" && modeloLumetriOk();
  const temAj = lutPlanos.some((p) => p.aj);
  log("Cor: " + [...new Set([...nomesLut.values()].filter(Boolean))].length + " LUT(s) em LUTs/, " + trechosLut.length + " trecho(s)" + (temAj ? ", com a receita do colorista" : "") + (noXml ? "; Lumetri já nos clipes do XML." : " para camada de ajuste."));
  if (temAj) {
    // receita do colorista: copia o COR.json para a entrega e diz o que o Premiere não recebe (fica só na prévia)
    try { fs.copyFileSync(path.join(dir, "COR.json"), path.join(destino, "COR.json")); } catch {}
    const fora = [...new Set(lutPlanos.flatMap((p) => require("./cor.js").soNaPrevia(p.aj)))];
    notaLut += "\n## Cor do colorista (pedido do editor)\n\n"
      + (noXml ? "Cada clipe da filmagem vem com **Lumetri Color** com a receita do colorista (`COR.json`, copiado aqui): correção básica, criativo (com os tons de sombras e realces), curvas RGB e matiz × saturação, rodas de cor e vinheta, nos mesmos valores da prévia do EditClau. Mexa à vontade no Lumetri de cada clipe. "
        : corNoMov ? "A `Filmagem com movimentos.mp4` **já vem com a cor aplicada**. O `1 - Cortes` e os `Cortes soltos` continuam sem cor; para refazer neles, os valores estão no `COR.json` (copiado aqui). "
        : "O CapCut não recebe o efeito pronto: refaça a cor pelos valores do `COR.json` (copiado aqui) ou peça a entrega tratada. ")
      + (fora.length ? `**Refazer à mão no Premiere** (ainda só na prévia do EditClau): ${fora.join(", ")}. ` : "")
      + "A prévia do EditClau usa o Color Grading do EffectCraft, recriação do Lumetri: o LUT sai igual; os demais controles ficam muito próximos, confira no olho.\n";
  }
  const comoFazer = editor === "premiere"
    ? "no painel Projeto, **Novo item › Camada de ajuste**; nela, **Lumetri Color › Correção básica › LUT de entrada › Procurar…** e escolha o `.cube` da pasta `LUTs/`"
    : "**Ajuste** na timeline e, nele, **Filtros › LUT** com o `.cube` da pasta `LUTs/`";
  if (nomesLut.size) notaLut = "\n## LUT por espaço de cor (pedido do editor)\n\n"
    + "Os arquivos de corte estão **em log, sem LUT gravado** (puros, como saíram da câmera). Os LUTs de cada espaço de cor estão em `LUTs/`. "
    + (noXml
      ? "No XML, **cada corte e cada trecho da \"Filmagem com movimentos\" já vêm com Lumetri Color › LUT de entrada** do seu espaço de cor (efeito no clipe, separável: desligue o fx para ver o log). "
        + "Ajuste fino de cor de um trecho inteiro: uma **camada de ajuste** por cima da filmagem e abaixo dos textos e gráficos, só com correção (o LUT já está nos clipes).\n\n"
      : (corNoMov ? "A `Filmagem com movimentos.mp4` **já vem com o LUT aplicado**: o passo abaixo é só para quem montar em cima do `1 - Cortes`. " : "") + "Crie **uma camada de ajuste por espaço de cor** (" + comoFazer + "), ponha **logo acima da filmagem e abaixo das camadas de texto e gráficos** "
        + "e estique cada uma nos trechos abaixo (copie e cole a camada pronta em cada trecho do mesmo LUT).\n\n")
    + notaLut;
  notaLut += "\n| Trecho | LUT | Espaço de cor | Look | Planos |\n|---|---|---|---|---|\n"
    + trechosLut.map((t) => "| " + tc(t.ini) + " → " + tc(t.fim) + " | " + (t.lut ? "`" + (nomesLut.get(t.lut) || t.lut + " (não achado)") + "`" : "—") + " | " + t.espaco + " | " + (t.look || "—") + " | " + t.planos.join(", ") + " |").join("\n")
    + "\n";
}

// ------------------------------------------------------------ guia
const nV = V.length, nRef = V.refTrilha ? 1 : 0;
const notaHdr = editor === "premiere" && temHdr ? "**Filmagem HLG/PQ:** depois de importar o XML, abra **Sequência › Configurações da sequência › Gerenciamento de cores** e escolha **Configuração de cores: Rec. 709 direto (SDR)**. Sem isso a imagem aparece mais clara do que é.\n\n" : "";
const notaCor = notaHdr + (corFalhou ? `⚠ **A cor não entrou na \`Filmagem com movimentos.mp4\`**: ${corFalhou}. Corrija e exporte de novo.\n\n` : "")
  + (BAKE && V.refTrilha ? "Efeito ou estilo que mexe na cor (P&B de um trecho, look da ficha) **vem aplicado na `Filmagem com movimentos.mp4`**.\n\n" : "")
  + "Os cortes saem **sem tratamento de cor**: são **copiados do arquivo puro sem recodificar** (mesmo codec, espaço de cor, bit-depth, fps e resolução do bruto — HLG continua HLG); a cor e o upscale ficam com você. Como a cópia começa no keyframe anterior ao ponto, cada corte traz uma pequena sobra antes (no Premiere o ponto de entrada do XML já aponta o quadro certo)."
  + (semPuro.length ? `\n\n⚠ **Sem o arquivo puro** (saíram da cópia de revisão, convertida): ${semPuro.map((s) => "`" + s + "`").join(", ")}. Ponha o puro numa pasta \`cortes\` ao lado da \`previa\`, com o mesmo nome, e exporte de novo.` : "")
  + (recodificados.length ? `\n\n⚠ **Recodificados** (não deu para copiar o codec sem recodificar; preservei a cor, mas não é bit a bit): ${recodificados.map((s) => "`" + s + "`").join(", ")}.` : "");
const notaFaixas = faixasPresentes.has("textos-graficos") ? "\n> Este projeto tem elementos sem marca de faixa (`data-faixa`): eles saem juntos em \"Textos e gráficos\". Projetos montados a partir de agora vêm com textos, gráficos e efeitos separados.\n" : "";
const guia = editor === "premiere"
  ? `# ${projeto} — faixas para o Premiere

1. No Premiere: **Arquivo › Importar** e escolha \`${projeto} - faixas.xml\`. A sequência abre montada:
   - **Filmagem** (V1${nV > 1 ? "…" : ""}): ${JUNTAR ? "uma trilha só, com um arquivo por trecho contínuo do bruto (em `Cortes/`); cada plano da montagem é um clipe dessa trilha, no tempo dele, apontando para o mesmo arquivo. Há " + ALCA + " s de sobra antes e depois do trecho (quando a mídia tem) e o material entre os planos vizinhos continua no arquivo, então dá para trocar transição e ajustar cada corte." : "cada corte de filmagem é um clipe próprio, no tempo dele, com " + ALCA + " s de sobra antes e depois (quando a mídia tem) para você trocar transição e ajustar o corte. Estão em `Cortes/`."}
   - **Camadas com transparência** por cima, uma por trilha (fundos, gráficos/animações, textos, efeitos/transições).
   - ${MOV ? "**Filmagem com movimentos** (V1, ligada): a filmagem como ficou na montagem (enquadrada, com zoom, câmera e desfoque aplicados), um arquivo só, só imagem, em qualidade alta (`Filmagem com movimentos.mp4`). Vale por padrão. A trilha de cima, **Filmagem**, traz os mesmos cortes puros **desligada**, com os zooms e deslocamentos como **keyframes de Scale e Center** (Effect Controls › Motion): para ajustar um movimento, desligue a V1, ligue a Filmagem e mexa nos keyframes. Zoom esticado na horizontal (borrão direcional) e rotação não viram keyframe; desfoque só existe na V1." : "**Filmagem montada**: a filmagem como ficou na montagem (enquadrada, desfocada, com os movimentos), numa trilha desligada no topo, só para comparar. O arquivo traz o mix inteiro do vídeo."}
   - **Áudio**: ${JUNTAR ? "uma trilha por tipo (Voz, Trilha, Efeitos sonoros), cada uma com um arquivo só em `Áudio/`, já com os volumes e fades da montagem. Os efeitos sonoros também vêm um a um em `Áudio/Efeitos sonoros soltos/` (no tempo do nome), para quando precisar mexer em um." : "Voz, Trilha e Efeitos sonoros em trilhas próprias; cada som é um clipe (arquivos em `Áudio/`), com o volume da montagem já no clipe."}
   - **Som dos cortes**: cada corte traz o som do próprio bruto (quando o bruto tem), numa trilha de áudio por baixo${sons.some((s) => s.cat === "voz") ? " que vem **desligada**, para não dobrar com a voz; ligue quando quiser o som original" : ""}.
${brutosInteiros ? "   - **Cortes não destrutivos**: os planos marcados com o bruto de origem apontam para o **arquivo original inteiro** (" + brutosInteiros + " arquivo(s) em \`Cortes/\`, os próprios brutos, sem recodificar), com o ponto de entrada e saída da montagem. Arraste a ponta do clipe para estender o plano com o material que vem antes ou depois.\n" : ""}2. Fades e transições da montagem não viram efeitos do Premiere: estão desenhados nas camadas ou ficam para você refazer nos cortes.

| ${JUNTAR ? "Plano" : "Corte"} | Arquivo | Na timeline | Origem |
|---|---|---|---|
${guiaCortes.join("\n")}

| Trilha | Arquivo | Conteúdo | Tempo |
|---|---|---|---|
${guiaCamadas.join("\n")}
${JUNTAR && guiaSons.length ? "\n| Som | Arquivo | Onde |\n|---|---|---|\n" + guiaSons.join("\n") + "\n" : ""}${notaFaixas}
${notaCor}
`
  : `# ${projeto} — faixas para o CapCut

Todas as faixas têm a **mesma duração** (${tc(TOTAL)}) e começam em 00:00: é só pôr cada uma no **início da timeline** que cada faixa e cada corte já ficam no tempo certo (proporção ${W}×${H}).

1. **Filmagem** (\`1 - Cortes\`): cada corte já está no tempo dele, com preto onde não há filmagem, e já vem com som. Vai embaixo de tudo. Enquadre uma vez na proporção do projeto (o arquivo mantém o tamanho do bruto).
2. **Camadas com transparência** (\`2 - …\`, \`3 - …\`): cada uma numa trilha nova acima, na ordem dos números.
3. **Áudio**: \`Trilha\` e \`Efeitos sonoros\` em trilhas de áudio (já com volumes e fades).${pecas.length && sons.some((s) => s.cat === "voz") ? " A **voz já está dentro do \`1 - Cortes\`**; \`Áudio/Voz.wav\` é a mesma voz separada: se usar, silencie o som do \`1 - Cortes\`, senão dobra." : " \`Voz\` também, se houver."} Para mexer em cada efeito sonoro, use \`Áudio/Efeitos sonoros soltos\` no tempo do nome.
4. **\`Cortes soltos\`** (opcional): cada corte isolado, copiado do bruto bit a bit e com o som dele, para trocar a transição ou mexer num corte sozinho. Esses não têm a duração do vídeo: entram no tempo indicado no nome.
5. ${BAKE ? "\`Filmagem com movimentos.mp4\`: a filmagem como ficou na montagem (enquadrada, com zoom, câmera e desfoque já aplicados), um arquivo só, **só imagem**, qualidade alta, com a duração do vídeo. Ponha por cima do \`1 - Cortes\` (o som vem dele) quando quiser os movimentos prontos; o \`1 - Cortes\` é a filmagem **sem** movimento, para você refazer os zooms no CapCut (ele não lê os keyframes)." : "\`Referência - Filmagem montada.mp4\`: a filmagem como ficou na montagem (enquadrada, desfocada, com os movimentos), com o mix inteiro, só para comparar; não precisa entrar no projeto."}

| Faixa | Arquivo | Conteúdo | Tempo |
|---|---|---|---|
${guiaLinha.join("\n")}

**Cortes soltos**

| Corte | Arquivo | Na timeline | Origem |
|---|---|---|---|
${guiaCortes.join("\n")}

| Ordem | Arquivo | Conteúdo | Tempo |
|---|---|---|---|
${guiaCamadas.join("\n")}

| Som | Arquivo | Onde |
|---|---|---|
${guiaSons.join("\n")}
${notaFaixas}
${notaCor} As camadas .mov têm transparência (ProRes 4444), que o CapCut lê direto. O \`1 - Cortes\` é recodificado para caber na duração do vídeo, sem conversão de cor (mesmo pixel e mesmas tags do bruto); o bit a bit do bruto está nos \`Cortes soltos\`.
`;
const vazios = ausentes.filter((a) => !SEL || SEL.has(a.id));
if (vazios.length) log(`Faixas sem conteúdo (não exportadas): ${vazios.map((a) => `${a.nome} (${a.motivo})`).join("; ")}`);
fs.writeFileSync(path.join(destino, "LEIA-ME.md"), (notaTrechos.length ? `> ${notaTrechos.join("\n>\n> ")}\n\n` : "") + (vazios.length ? `> **Faixas sem conteúdo, não exportadas**: ${vazios.map((a) => `${a.nome} (${a.motivo})`).join("; ")}.\n\n` : "") + (SEL ? `> **Exportação parcial**: só ${[...SEL].map((x) => ROTULO_SEL[x] || x).join(", ")}. O restante do projeto não está nesta pasta (a entrega completa fica em "Faixas ${editor === "premiere" ? "Premiere" : "CapCut"}").\n\n` : "") + guia + notaLut);
log(`Entrega: ${cortes.length} cortes, ${nV} trilha(s) de imagem${nRef ? " + referência" : ""}, ${sons.length} som(ns).`);
// parcial sobre a entrega completa: troca só os arquivos que saíram agora (mesmo nome; no CapCut a camada "N - Nome.mov" acha a
// da entrega pelo nome, porque o número muda numa exportação parcial). O XML e o resto da entrega completa ficam como estão.
let pastaFinal = destino;
if (ATUALIZA) {
  const novos = todos(destino).filter((a) => !/\.xml$/i.test(a) && path.basename(a) !== "LEIA-ME.md");
  const alvoDe = (a) => {
    const rel = path.relative(destino, a), base = path.basename(rel), m = editor === "capcut" && path.dirname(rel) === "." && base.match(/^\d+ - (.+\.mov)$/);
    if (m) { const ja = fs.readdirSync(pastaCompleta).find((f) => f.replace(/^\d+ - /, "") === m[1]); if (ja) return path.join(pastaCompleta, ja); }
    return path.join(pastaCompleta, rel);
  };
  const pares = novos.map((a) => [a, alvoDe(a)]);
  const presos = pares.filter(([, b]) => { if (!fs.existsSync(b)) return false; const c = b + ".verificando"; try { fs.renameSync(b, c); fs.renameSync(c, b); return false; } catch { return true; } });
  if (presos.length) {
    console.error(`ARQUIVO EM USO: ${presos.map(([, b]) => path.relative(pastaCompleta, b)).join(", ")} (na entrega completa). Feche o ${editor === "capcut" ? "CapCut" : "Premiere"} ou o programa que está com ele aberto e exporte de novo.`);
    process.exit(3);
  }
  const trocados = [];
  // sobras: o nome do corte/som leva número e tempo, então se o projeto mudou o nome novo não sobrescreve o velho e os dois ficavam
  // na entrega (cortes duplicados). Em cada subpasta que saiu agora (Cortes, Áudio/Voz…), o que não veio na exportação nova sai.
  // Só arquivos soltos dessas subpastas; as camadas .mov e o XML da raiz nunca entram aqui.
  const sobrasRemovidas = [];
  const porPasta = new Map();
  for (const [a] of pares) { const d = path.dirname(path.relative(destino, a)); if (d !== ".") (porPasta.get(d) || porPasta.set(d, new Set()).get(d)).add(path.basename(a)); }
  for (const [d, nomes] of porPasta) {
    const velha = path.join(pastaCompleta, d);
    let lista = []; try { lista = fs.readdirSync(velha, { withFileTypes: true }); } catch {}
    for (const f of lista) if (f.isFile() && !nomes.has(f.name) && /^(Corte|Filmagem|Voz|Trilha|Efeitos sonoros|Vinhetas) \d+ - /.test(f.name)) {
      try { fs.rmSync(path.join(velha, f.name), { force: true }); sobrasRemovidas.push(path.join(d, f.name)); } catch {}
    }
  }
  for (const [a, b] of pares) {
    fs.mkdirSync(path.dirname(b), { recursive: true });
    fs.rmSync(b, { force: true });
    try { fs.renameSync(a, b); } catch { fs.copyFileSync(a, b); }
    trocados.push(path.relative(pastaCompleta, b));
  }
  fs.rmSync(destino, { recursive: true, force: true });
  const leia = path.join(pastaCompleta, "LEIA-ME.md"), quando = new Date().toLocaleString("pt-BR");
  try { fs.appendFileSync(leia, `\n\n> **Atualizado em ${quando}** (exportação parcial: ${[...SEL].map((x) => ROTULO_SEL[x] || x).join(", ")}): ${trocados.map((x) => "\`" + x + "\`").join(", ")}. Os demais arquivos e o XML são da exportação completa anterior.\n`); } catch {}
  log(`Entrega completa atualizada: ${trocados.length} arquivo(s) trocado(s) em "${path.basename(pastaCompleta)}".`);
  if (sobrasRemovidas.length) log(`Sobras da exportação anterior removidas: ${sobrasRemovidas.length} (${sobrasRemovidas.slice(0, 8).join(", ")}${sobrasRemovidas.length > 8 ? "…" : ""}). O XML da entrega completa não foi refeito: exporte as faixas completas de novo para ele apontar para os cortes novos.`);
  pastaFinal = pastaCompleta;
}
// troca no fim: a entrega anterior sai de lado (.antiga-…), a nova entra no lugar e só então a anterior é apagada
if (TROCA) {
  const presos = presosEm(pastaAlvo);
  if (presos.length) {
    fs.rmSync(destino, { recursive: true, force: true });
    console.error(`ARQUIVO EM USO: ${presos.map((a) => path.relative(pastaAlvo, a)).join(", ")} (da exportação anterior, aberto durante a exportação). A entrega anterior ficou como estava. Feche o ${editor === "capcut" ? "CapCut" : "Premiere"} ou o programa que está com ele aberto e exporte de novo.`);
    process.exit(3);
  }
  const antiga = path.join(entrega, ".antiga-" + path.basename(pastaAlvo) + "-" + Date.now());
  const tenta = (f) => { for (let i = 0; ; i++) { try { return f(); } catch (e) { if (i >= 4) throw e; const ate = Date.now() + 600; while (Date.now() < ate); } } };
  if (fs.existsSync(pastaAlvo)) {
    try { tenta(() => fs.renameSync(pastaAlvo, antiga)); }
    catch (e) { fs.rmSync(destino, { recursive: true, force: true }); console.error(`Não consegui trocar a pasta "${path.basename(pastaAlvo)}" (${e.code || e.message}): a entrega anterior ficou como estava. Feche o que estiver usando essa pasta (Explorer, Premiere, CapCut) e exporte de novo.`); process.exit(3); }
  }
  try { tenta(() => fs.renameSync(destino, pastaAlvo)); }
  catch (e) { try { fs.renameSync(antiga, pastaAlvo); } catch {} fs.rmSync(destino, { recursive: true, force: true }); console.error(`Não consegui pôr a entrega nova no lugar (${e.code || e.message}): a anterior ficou como estava. Exporte de novo.`); process.exit(3); }
  fs.rmSync(antiga, { recursive: true, force: true });
  pastaFinal = pastaAlvo;
}
log(`PASTA: ${pastaFinal}`);
