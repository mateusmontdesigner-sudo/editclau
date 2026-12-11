// EditClau - Criado por Mateus Silva, 2026
// marcas-pasta.js — montar o kit de uma marca a partir de uma pasta (04/12/2026).
// O editor aponta a pasta mãe do marketing (arquivos misturados: vídeos, vendas, planilhas, artes…). O EditClau varre
// tudo sozinho, grátis e local, e monta uma PROPOSTA: logos, ícones e elementos, cores (tiradas dos logos), fontes (arquivos
// .ttf/.otf da pasta, com o nome lido de dentro do arquivo), encerramentos e o manual da marca. Nada vai para o kit sem o
// editor conferir na tela (caixinha em cada item). O que ficar em dúvida o editor pode pedir ao Claude para classificar
// ("EditClau Marca: …", regras/marca-pasta.md): o Claude olha as imagens e o manual e reescreve a proposta.
// Ao salvar, fonte sem arquivo é procurada nas fontes do Windows e, se não houver, baixada do Google Fonts (gratuitas);
// fonte paga fica "sem arquivo" no relatório. Os arquivos continuam onde estão: o kit só aponta para eles.
// Propostas em .marcas-propostas/ (pasta escondida: não viaja no pacote nem no perfil). Fontes baixadas em
// .marcas-arquivos/fontes/ (vão no "Meu perfil", como as outras cópias do banco de Marcas).
"use strict";
const fs = require("fs"), path = require("path"), https = require("https"), crypto = require("crypto");

const EXT_VIDEO = /\.(mp4|mov|m4v|webm)$/i;
const EXT_ARTE = /\.(png|jpe?g|webp|gif|svg|avif|bmp|ai|eps|pdf|psd|psb|cdr|tiff?)$/i;
const EXT_FONTE = /\.(ttf|otf|ttc|woff2?)$/i;
const EXT_RASTER = /\.(png|jpe?g|webp|gif|bmp|avif)$/i;
const EXT_MODELO = /\.(mogrt|aep|prproj|indd|idml|fig|sketch|xd)$/i;
// pastas que nunca têm material da marca: sistema, caches e prévias do Premiere/After, quadros de render
const PULAR_DIR = /^(node_modules|__macosx|\$recycle\.bin|system volume information|\..*|adobe premiere pro (video previews|audio previews|auto-save)|adobe after effects auto-save|media cache( files)?|.*\.prv|.*\.aep_ame|salvamento autom.*|frames?|quadros|render cache|cache|proxies|proxy|refer[eê]ncias?|refs|inspira[cç][aã]o|inspira[cç][oõ]es)$/i;
const MAX_ARQ = 60000, MAX_ITENS = 700, MAX_MS = 25000;
// ordem de preferência quando o mesmo logo aparece em vários formatos (o primeiro fica marcado)
const PREF = ["svg", "png", "webp", "ai", "eps", "pdf", "psd", "jpg", "jpeg", "tif", "tiff", "gif", "bmp", "avif", "cdr", "psb"];

const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[_\-.]+/g, " ").replace(/\s+/g, " ").trim();
const RE = {
  encerramento: /encerr|assinatura|vinheta|fechament|\bending\b|\boutro\b|logo ?anim|anima\w* (de |do )?logo|abertura|\bintro\b|bumper/,
  manual: /manual|brand ?book|brandbook|guia (de )?marca|guideline|identidade|id visual|book da marca|manual da marca/,
  icone: /icone|icon|simbolo|symbol|\bselo|elemento|grafismo|textura|pattern|padrao|padronagem|\bshape|\bformas?\b|sticker|adesivo|favicon|avatar|mascote|ilustra|\bseta|\bbadge|\bmarca d agua|watermark/,
  peca: /mockup|\bsua ?logo|catalogo|\bprodutos?\b|brindes?\b|cardapio|panfleto|embalage|\bkit pdv|apresenta/,
  paleta: /paleta|palette|swatch|\bcores\b|\bcor\b/,
  logo: /\blogo|logotipo|logomarca|assinatura visual|\bbrand\b|\bmarca\b|horizontal|vertical|positiv|negativ|monocrom|reduzid|principal|secundari|\bversao|\bversoes|lockup|\bcor(es)? (da )?marca/,
  foto: /\bdsc|\bimg \d|\bimg\d|\bfoto|\bphoto|mockup|screenshot|captura|\bprint\b|whatsapp|\bbanner|\bpost\b|\bposts\b|stories|\bstory\b|\bfeed\b|carrossel|anuncio|campanha|arte final|\bflyer|folder|panfleto|cartaz|outdoor|thumbnail|\bthumb|\bcapa\b|catalogo|produto|evento|\bvenda/,
  modelo: /template|\bmodelo|\bmolde/,
};
const titulo = (nome) => { const t = path.parse(nome).name.replace(/[_]+/g, " ").replace(/\s*-\s*/g, " - ").replace(/\s+/g, " ").trim(); return t.charAt(0).toUpperCase() + t.slice(1); };

// ---- nome de verdade de uma fonte (tabela "name" do TTF/OTF): família tipográfica (id 16, senão 1) e estilo (17, senão 2)
function nomeDaFonte(arq) {
  let fd; try { fd = fs.openSync(arq, "r"); } catch { return null; }
  try {
    const ler = (pos, n) => { const b = Buffer.alloc(n); const lido = fs.readSync(fd, b, 0, n, pos); return lido === n ? b : null; };
    let base = 0, cab = ler(0, 12); if (!cab) return null;
    if (cab.toString("latin1", 0, 4) === "ttcf") { const o = ler(12, 4); if (!o) return null; base = o.readUInt32BE(0); cab = ler(base, 12); if (!cab) return null; }
    const n = cab.readUInt16BE(4); const dir = ler(base + 12, n * 16); if (!dir) return null;
    let off = -1, len = 0; for (let i = 0; i < n; i++) if (dir.toString("latin1", i * 16, i * 16 + 4) === "name") { off = dir.readUInt32BE(i * 16 + 8); len = dir.readUInt32BE(i * 16 + 12); }
    if (off < 0 || len > 2 ** 20) return null;
    const t = ler(off, len); if (!t) return null;
    const cont = t.readUInt16BE(2), strOff = t.readUInt16BE(4), achados = {};
    for (let i = 0; i < cont; i++) {
      const r = 6 + i * 12; if (r + 12 > t.length) break;
      const plat = t.readUInt16BE(r), lang = t.readUInt16BE(r + 4), id = t.readUInt16BE(r + 6), l = t.readUInt16BE(r + 8), o = t.readUInt16BE(r + 10);
      if (![1, 2, 4, 16, 17].includes(id)) continue;
      const s = t.slice(strOff + o, strOff + o + l); let txt;
      if (plat === 3 || plat === 0) { const b = Buffer.from(s); for (let k = 0; k + 1 < b.length; k += 2) { const x = b[k]; b[k] = b[k + 1]; b[k + 1] = x; } txt = b.toString("utf16le"); }
      else if (plat === 1) txt = s.toString("latin1"); else continue;
      const nota = (plat === 3 && (lang === 0x409 || lang === 0x416)) ? 2 : plat === 3 ? 1 : 0; // inglês/português primeiro
      if (!achados[id] || achados[id].nota < nota) achados[id] = { txt: txt.replace(/\0/g, "").trim(), nota };
    }
    const fam = (achados[16] || achados[1])?.txt, est = (achados[17] || achados[2])?.txt;
    return fam ? { familia: fam, peso: est || "Regular", completo: achados[4]?.txt || "" } : null;
  } catch { return null; } finally { try { fs.closeSync(fd); } catch {} }
}

// fontes instaladas no Windows (do sistema e do usuário): família normalizada → [{ caminho, peso }]; lida uma vez
let fontesPC = null;
function fontesInstaladas() {
  if (fontesPC) return fontesPC;
  fontesPC = new Map();
  const dirs = [path.join(process.env.WINDIR || "C:\\Windows", "Fonts"), process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Microsoft", "Windows", "Fonts")].filter(Boolean);
  for (const d of dirs) {
    let l = []; try { l = fs.readdirSync(d); } catch {}
    for (const f of l) {
      if (!/\.(ttf|otf|ttc)$/i.test(f)) continue;
      const c = path.join(d, f), nm = nomeDaFonte(c); if (!nm) continue;
      const k = norm(nm.familia).replace(/ /g, ""); if (!fontesPC.has(k)) fontesPC.set(k, []);
      fontesPC.get(k).push({ caminho: c, peso: nm.peso });
    }
  }
  return fontesPC;
}
const pesoNum = (p) => { const t = norm(p); return /thin|hairline/.test(t) ? 100 : /extra ?light|ultra ?light/.test(t) ? 200 : /light/.test(t) ? 300 : /semi ?bold|demi/.test(t) ? 600 : /extra ?bold|ultra ?bold/.test(t) ? 800 : /black|heavy/.test(t) ? 900 : /bold/.test(t) ? 700 : /medium/.test(t) ? 500 : 400; };
const italico = (p) => /italic|oblique/.test(norm(p));
function instaladaNoPC(familia, peso) {
  const l = fontesInstaladas().get(norm(familia).replace(/ /g, "")); if (!l || !l.length) return null;
  const alvo = pesoNum(peso || "Regular"), it = italico(peso || "");
  return (l.find((x) => pesoNum(x.peso) === alvo && italico(x.peso) === it) || l.find((x) => pesoNum(x.peso) === alvo) || l[0]).caminho;
}

// ---- Google Fonts (gratuitas): o CSS da API antiga devolve .ttf; família que não existe lá = 400
const baixarTexto = (url) => new Promise((res) => {
  https.get(url, { headers: { "User-Agent": "EditClau" }, timeout: 20000 }, (r) => {
    if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { r.resume(); return baixarTexto(r.headers.location).then(res); }
    if (r.statusCode !== 200) { r.resume(); return res(null); }
    const p = []; r.on("data", (c) => p.push(c)); r.on("end", () => res(Buffer.concat(p)));
  }).on("error", () => res(null)).on("timeout", function () { this.destroy(); res(null); });
});
async function baixarDoGoogle(familia, peso, pasta) {
  const w = pesoNum(peso || "Regular"), it = italico(peso || "");
  const css = await baixarTexto(`https://fonts.googleapis.com/css?family=${encodeURIComponent(familia.trim())}:${w}${it ? "i" : ""}`);
  const m = css && /url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/.exec(css.toString("utf8"));
  if (!m) return null;
  const bin = await baixarTexto(m[1]); if (!bin || bin.length < 1000) return null;
  fs.mkdirSync(pasta, { recursive: true });
  const arq = path.join(pasta, `${familia.replace(/[\\/:*?"<>|\s]+/g, "")}-${String(peso || "Regular").replace(/[\\/:*?"<>|\s]+/g, "") || "Regular"}.ttf`);
  fs.writeFileSync(arq, bin); return arq;
}

module.exports = function criar(ctx) {
  const { APP, send, readBody, streamFile, previaArq, EXT_PREVIA, extrairCores, criarOuAcharMarca, abrirAgente, falhaAgente } = ctx;
  // SVG: as cores estão escritas no próprio arquivo (fill, stroke, stop-color); as mais usadas primeiro
  function coresDoSvg(arq) {
    let t = ""; try { const st = fs.statSync(arq); if (st.size > 3e6) return []; t = fs.readFileSync(arq, "utf8"); } catch { return []; }
    const n = {};
    const soma = (h) => { h = h.toLowerCase(); if (h.length === 4) h = "#" + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; n[h] = (n[h] || 0) + 1; };
    for (const m of t.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-z])/gi)) soma(m[0]);
    for (const m of t.matchAll(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/gi)) soma("#" + [m[1], m[2], m[3]].map((v) => Math.min(255, +v).toString(16).padStart(2, "0")).join(""));
    return Object.keys(n).sort((p, q) => n[q] - n[p]).slice(0, 8);
  }
  const PASTA = path.join(APP, ".marcas-propostas"), FONTES = path.join(APP, ".marcas-arquivos", "fontes");
  const arqProposta = (pid) => path.join(PASTA, pid + ".json");
  const lerProposta = (pid) => { if (!/^[a-f0-9]{10}$/.test(String(pid))) return null; try { return JSON.parse(fs.readFileSync(arqProposta(pid), "utf8")); } catch { return null; } };
  const gravarProposta = (p) => { fs.mkdirSync(PASTA, { recursive: true }); fs.writeFileSync(arqProposta(p.id), JSON.stringify(p, null, 2), "utf8"); };
  const limparVelhas = () => { try { for (const f of fs.readdirSync(PASTA)) { const c = path.join(PASTA, f); if (Date.now() - fs.statSync(c).mtimeMs > 30 * 864e5) fs.rmSync(c, { force: true }); } } catch {} };

  // ---- varrer: lista os arquivos (com limite de quantidade e de tempo) e classifica cada um pelo nome e pela pasta
  async function varrer(raiz, nomeMarca) {
    // palavras do nome da marca (sem as genéricas de pasta): arquivo com esse nome e quase nada mais tende a ser o logo
    const marcaTok = norm(nomeMarca || path.basename(raiz)).split(" ").filter((t) => t.length > 1 && !/^(assets?|arquivos?|marca|marcas|idv|pasta|de|da|do|das|dos|logos?|kit|brand|material|materiais|marketing|mkt)$/.test(t));
    const t0 = Date.now(), vistos = [], ignorados = { planilhas: 0, documentos: 0, videos: 0, audios: 0, compactados: 0, outros: 0 };
    let cortado = false;
    const pilha = [[raiz, 0]];
    while (pilha.length) {
      const [dir, nivel] = pilha.pop(); let ents = [];
      try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
      for (const e of ents) {
        const c = path.join(dir, e.name);
        if (e.isDirectory()) { if (!PULAR_DIR.test(e.name) && nivel < 14) pilha.push([c, nivel + 1]); continue; }
        if (!e.isFile()) continue;
        vistos.push(c);
        if (vistos.length >= MAX_ARQ || Date.now() - t0 > MAX_MS) { cortado = true; pilha.length = 0; break; }
      }
    }
    const itens = [], fontes = [];
    // sequência de quadros (render de animação: "logo (0-00-00-04).png", "frame_0012.png"…): 6 ou mais na mesma pasta = ignora
    const chaveSeq = (c) => path.dirname(c) + "|" + norm(path.parse(c).name.replace(/[\s_\-(]*[\d\-]+\)?\s*$/, ""));
    const seq = new Map(); for (const c of vistos) if (EXT_RASTER.test(c) && /\d\)?\s*$/.test(path.parse(c).name)) { const k = chaveSeq(c); seq.set(k, (seq.get(k) || 0) + 1); }
    for (const c of vistos) {
      const rel = path.relative(raiz, c), nome = path.basename(c), ext = path.extname(c).slice(1).toLowerCase();
      const nNome = norm(path.parse(nome).name), nPasta = norm(path.dirname(rel)), tudo = nPasta + " " + nNome;
      let st; try { st = fs.statSync(c); } catch { continue; }
      if (EXT_FONTE.test(c)) { fontes.push({ caminho: c, rel, ext }); continue; }
      if (EXT_VIDEO.test(c)) {
        if (RE.encerramento.test(nNome) || RE.encerramento.test(nPasta)) itens.push({ caminho: c, rel, ext, tamanho: st.size, secao: "encerramentos", marcado: true, nome: titulo(nome), motivo: "vídeo com nome de encerramento ou vinheta" });
        else ignorados.videos++;
        continue;
      }
      if (EXT_MODELO.test(c)) { itens.push({ caminho: c, rel, ext, tamanho: st.size, secao: "outros", marcado: false, nome: titulo(nome), motivo: "modelo editável (After, Premiere, InDesign…)" }); continue; }
      if (EXT_ARTE.test(c)) {
        let secao, motivo, marcado = true;
        if (EXT_RASTER.test(c) && (seq.get(chaveSeq(c)) || 0) >= 6) { ignorados.quadros = (ignorados.quadros || 0) + 1; continue; }
        if (ext === "pdf" && (RE.manual.test(nNome) || RE.manual.test(nPasta))) { secao = "outros"; motivo = "manual da marca"; }
        else if (RE.peca.test(tudo)) { secao = "ignorado"; motivo = "parece mockup, produto ou peça de venda"; marcado = false; }
        else if (EXT_RASTER.test(c) && RE.paleta.test(tudo)) { secao = "outros"; motivo = "imagem de paleta de cores (as cores dela entram na sugestão)"; marcado = false; }
        else if (RE.icone.test(nNome)) { secao = "icones"; motivo = "o nome do arquivo fala em ícone, símbolo ou elemento"; }
        else if (RE.logo.test(nNome)) { secao = "logos"; motivo = "o nome do arquivo fala em logo ou versão da marca"; }
        else if (RE.foto.test(tudo) || (EXT_RASTER.test(c) && /jpe?g/.test(ext) && st.size > 4 * 2 ** 20)) { secao = "ignorado"; motivo = "parece foto, post ou peça de campanha"; marcado = false; }
        else if (RE.icone.test(nPasta)) { secao = "icones"; motivo = "está numa pasta de ícones ou elementos"; }
        else if (RE.logo.test(nPasta)) { secao = "logos"; motivo = "está numa pasta de logos"; }
        else if (RE.modelo.test(tudo)) { secao = "outros"; motivo = "modelo (template)"; marcado = false; }
        else if (marcaTok.length && marcaTok.every((t) => nNome.includes(t)) && nNome.length <= marcaTok.join(" ").length + 22) { secao = "logos"; motivo = "o arquivo tem o nome da marca"; }
        else { secao = "duvida"; motivo = "não deu para saber pelo nome"; marcado = false; }
        itens.push({ caminho: c, rel, ext, tamanho: st.size, secao, marcado, nome: titulo(nome), motivo });
        continue;
      }
      if (/\.(xlsx?|csv|ods|numbers)$/i.test(c)) ignorados.planilhas++;
      else if (/\.(docx?|pptx?|txt|rtf|odt|odp|key|pages|md|html?)$/i.test(c)) ignorados.documentos++;
      else if (/\.(mp3|wav|m4a|aac|ogg|flac|aiff?)$/i.test(c)) ignorados.audios++;
      else if (/\.(zip|rar|7z|tar|gz)$/i.test(c)) ignorados.compactados++;
      else ignorados.outros++;
    }
    // o mesmo logo em vários formatos (logo.png, logo.ai, logo.pdf): fica marcado o mais prático, os outros vêm desmarcados
    const grupos = new Map();
    for (const it of itens) if (it.secao === "logos" || it.secao === "icones") { const k = it.secao + "|" + norm(path.parse(it.rel).name); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(it); }
    for (const g of grupos.values()) {
      if (g.length < 2) continue;
      g.sort((a, b) => (PREF.indexOf(a.ext) + 99) % 99 - (PREF.indexOf(b.ext) + 99) % 99 || b.tamanho - a.tamanho);
      g.slice(1).forEach((x) => { x.marcado = false; x.motivo = `o mesmo arquivo em ${g[0].ext.toUpperCase()} ficou marcado`; });
    }
    // ordem: o que importa primeiro; corta em MAX_ITENS (o resto entra na contagem)
    const ordem = { logos: 0, icones: 1, encerramentos: 2, outros: 3, duvida: 4, ignorado: 5 };
    itens.sort((a, b) => ordem[a.secao] - ordem[b.secao] || a.rel.localeCompare(b.rel, "pt"));
    const sobra = Math.max(0, itens.length - MAX_ITENS); itens.length = Math.min(itens.length, MAX_ITENS);
    itens.forEach((it, i) => { it.i = i; });
    // fontes: nome e estilo lidos do próprio arquivo; uma por família + estilo (o .otf/.ttf ganha do .woff)
    const porNome = new Map();
    for (const f of fontes) {
      const nm = /\.(ttf|otf|ttc)$/i.test(f.caminho) ? nomeDaFonte(f.caminho) : null;
      const base = path.parse(f.caminho).name, partes = base.split(/[-_]/);
      const familia = nm?.familia || partes[0], peso = nm?.peso || partes.slice(1).join(" ") || "Regular";
      const k = norm(familia) + "|" + norm(peso), ja = porNome.get(k);
      if (!ja || (/woff/.test(ja.ext) && !/woff/.test(f.ext))) porNome.set(k, { familia, peso, caminho: f.caminho, rel: f.rel, ext: f.ext, marcado: true, origem: "pasta" });
    }
    const listaFontes = [...porNome.values()].sort((a, b) => a.familia.localeCompare(b.familia) || pesoNum(a.peso) - pesoNum(b.peso));
    listaFontes.forEach((f, i) => { f.i = i; f.instalada = !!instaladaNoPC(f.familia, f.peso); });
    // cores: as dos primeiros logos marcados (imagem, ou a prévia de AI/EPS/PDF/PSD)
    const cores = [], dist = (p, q) => { const h = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); const [a, b] = [h(p), h(q)]; return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
    const paletas = itens.filter((x) => /paleta de cores/.test(x.motivo)).slice(0, 2), logosCor = itens.filter((x) => x.secao === "logos" && x.marcado && (EXT_RASTER.test(x.caminho) || EXT_PREVIA.test(x.caminho) || /\.svg$/i.test(x.caminho))).slice(0, 4);
    for (const it of [...paletas, ...logosCor]) {
      const svg = /\.svg$/i.test(it.caminho), fonte = svg || EXT_RASTER.test(it.caminho) ? it.caminho : await previaArq(it.caminho).catch(() => null); if (!fonte) continue;
      for (const hex of (svg ? coresDoSvg(fonte) : await extrairCores(fonte)) || []) if (cores.length < 8 && cores.every((c) => dist(c.hex, hex) > 40)) cores.push({ hex, nome: "", uso: "", marcado: true, origem: (/paleta/.test(it.motivo) ? "paleta: " : "logo: ") + it.nome });
    }
    // cinzas, quase branco e quase preto vêm desmarcados (costumam ser fundo ou contorno, não cor da marca)
    for (const c of cores) { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.hex.slice(i, i + 2), 16)), mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 24) c.marcado = false; }
    return { itens, fontes: listaFontes, cores, ignorados, cortado, sobra, total: vistos.length, ms: Date.now() - t0 };
  }

  const comUrls = (p) => ({ ...p, itens: p.itens.map((it) => ({ ...it, url: EXT_RASTER.test(it.caminho) || /\.svg$/i.test(it.caminho) ? `/api/marcas/proposta/${p.id}/arq/${it.i}` : null, previa: EXT_PREVIA.test(it.caminho) ? `/api/marcas/proposta/${p.id}/prev/${it.i}` : null, video: EXT_VIDEO.test(it.caminho) ? `/api/marcas/proposta/${p.id}/arq/${it.i}` : null })),
    fontes: p.fontes.map((f) => ({ ...f, url: f.caminho ? `/api/marcas/proposta/${p.id}/fonte/${f.i}` : null })) });

  function pedidoClaude(p) {
    return `EditClau Marca: classificar a pasta da marca "${p.nome}". Leia antes regras/marca-pasta.md do EditClau (${path.join(APP, "regras", "marca-pasta.md").replace(/\\/g, "/")}).\n` +
      `Proposta para revisar e reescrever: ${arqProposta(p.id).replace(/\\/g, "/")}\nPasta da marca: ${p.raiz.replace(/\\/g, "/")}\n` +
      `Olhe os itens em dúvida, ignorados e os já classificados, leia o manual da marca se houver (cores e fontes), ajuste secao/marcado/nome de cada item, as cores e as fontes, e grave "pedido.status": "pronta" com um resumo. Não crie a marca: o editor confere e salva na tela.`;
  }

  async function tratar(req, res, u, seg) {
    // POST /api/marcas/varrer {caminho, nome?}
    if (seg[2] === "varrer" && req.method === "POST") {
      const b = await readBody(req), raiz = path.resolve(String(b.caminho || "x:"));
      if (!String(b.caminho || "").trim() || !fs.existsSync(raiz) || !fs.statSync(raiz).isDirectory()) return send(res, 400, { erro: "pasta não encontrada" });
      limparVelhas();
      const r = await varrer(raiz, b.nome);
      const p = { id: crypto.randomBytes(5).toString("hex"), raiz, nome: String(b.nome || "").trim().slice(0, 60) || titulo(path.basename(raiz)), criada: new Date().toISOString(), ...r, pedido: null };
      gravarProposta(p); return send(res, 200, comUrls(p));
    }
    if (seg[2] !== "proposta") return false;
    const p = lerProposta(seg[3]); if (!p) return send(res, 404, { erro: "proposta não encontrada (talvez tenha passado de 30 dias): varra a pasta de novo" });
    if (!seg[4] && req.method === "GET") return send(res, 200, comUrls(p));
    // arquivos da proposta (só os que ela lista): imagem/vídeo, prévia de AI/EPS/PDF/PSD e fonte
    if ((seg[4] === "arq" || seg[4] === "prev") && req.method === "GET") {
      const it = p.itens.find((x) => x.i === +seg[5]); if (!it || !fs.existsSync(it.caminho)) return send(res, 404, {});
      if (seg[4] === "arq") return streamFile(req, res, it.caminho);
      const png = await previaArq(it.caminho).catch(() => null); return png ? streamFile(req, res, png) : send(res, 404, {});
    }
    if (seg[4] === "fonte" && req.method === "GET") { const f = p.fontes.find((x) => x.i === +seg[5]); return f && f.caminho && fs.existsSync(f.caminho) ? streamFile(req, res, f.caminho) : send(res, 404, {}); }
    // pedir ao Claude: grava o pedido na proposta e abre o agente na pasta da marca
    if (seg[4] === "claude" && req.method === "POST") {
      const b = await readBody(req).catch(() => ({}));
      if (b && b.cancelar) { p.pedido = null; gravarProposta(p); return send(res, 200, comUrls(p)); }
      if (b && b.estado) Object.assign(p, aplicarEstado(p, b.estado)); // o que o editor já mexeu na tela vai junto
      p.pedido = { status: "aguardando", em: new Date().toISOString() }; gravarProposta(p);
      const prompt = pedidoClaude(p), r = abrirAgente(p.raiz, prompt, { motor: b?.motor, tarefa: "imagem" });
      if (!r.ok) { p.pedido = null; gravarProposta(p); return falhaAgente(res, r, p.raiz, prompt); }
      return send(res, 200, { ...comUrls(p), motor: r.motor, prompt });
    }
    // salvar: cria a marca (ou junta numa que já tem esse nome) com o que ficou marcado
    if (seg[4] === "salvar" && req.method === "POST") {
      const b = await readBody(req), est = aplicarEstado(p, b), nome = String(b.nome || p.nome).trim().slice(0, 60);
      if (!nome) return send(res, 400, { erro: "dê um nome à marca" });
      const fontes = [], relatorio = [];
      for (const f of est.fontes.filter((x) => x.marcado)) {
        let caminho = f.caminho && fs.existsSync(f.caminho) ? f.caminho : "", como = caminho ? "arquivo da pasta" : "";
        if (!caminho) { const c = instaladaNoPC(f.familia, f.peso); if (c) { caminho = c; como = "já instalada no Windows"; } }
        if (!caminho) { const c = await baixarDoGoogle(f.familia, f.peso, path.join(FONTES, norm(f.familia).replace(/ /g, "-"))); if (c) { caminho = c; como = "baixada do Google Fonts"; } }
        relatorio.push({ familia: f.familia, peso: f.peso, como: como || "sem arquivo: não está na pasta, nem no Windows, nem no Google Fonts (fonte paga? peça o arquivo ao marketing)" });
        fontes.push({ familia: f.familia, peso: f.peso || "", uso: f.uso || "", caminho });
      }
      const itens = est.itens.filter((x) => x.marcado && ["logos", "icones", "outros"].includes(x.secao)).map((x) => ({ secao: x.secao, caminho: x.caminho, nome: x.nome }));
      const encerramentos = est.itens.filter((x) => x.marcado && x.secao === "encerramentos").map((x) => ({ caminho: x.caminho, nome: x.nome }));
      const cores = est.cores.filter((x) => x.marcado).map((x) => ({ hex: x.hex, nome: x.nome || "", uso: x.uso || "" }));
      const ic = Number.isInteger(b.capa) ? est.itens.find((x) => x.i === b.capa && x.marcado && ["logos", "icones", "outros"].includes(x.secao)) : null; // capa escolhida na tela
      const r = await criarOuAcharMarca({ nome, itens, cores, fontes, encerramentos, capa: ic ? ic.caminho : null });
      p.salva = { em: new Date().toISOString(), marca: r.id }; gravarProposta(p);
      return send(res, 200, { marca: r.id, juntou: r.juntou, n: { itens: itens.length, cores: cores.length, fontes: fontes.length, encerramentos: encerramentos.length }, fontes: relatorio });
    }
    return send(res, 404, { erro: "rota não encontrada" });
  }

  // o que o editor mexeu na tela: secao/marcado/nome por item, fontes e cores (cores e fontes novas também valem)
  function aplicarEstado(p, b) {
    const itens = p.itens.map((it) => { const m = (b.itens || []).find((x) => x.i === it.i); return m ? { ...it, secao: ["logos", "icones", "outros", "encerramentos", "duvida", "ignorado"].includes(m.secao) ? m.secao : it.secao, marcado: !!m.marcado, nome: String(m.nome || it.nome).slice(0, 80) } : it; });
    const fontes = Array.isArray(b.fontes) ? b.fontes.map((f, i) => { const o = p.fontes.find((x) => x.i === f.i); return { ...(o || {}), i: o ? o.i : 1000 + i, familia: String(f.familia || o?.familia || "").trim().slice(0, 60), peso: String(f.peso ?? o?.peso ?? "").trim().slice(0, 30), uso: String(f.uso ?? o?.uso ?? "").trim().slice(0, 40), marcado: !!f.marcado, caminho: o?.caminho || "" }; }).filter((f) => f.familia) : p.fontes;
    const cores = Array.isArray(b.cores) ? b.cores.map((c) => ({ hex: String(c.hex || "").toLowerCase(), nome: String(c.nome || "").slice(0, 40), uso: String(c.uso || "").slice(0, 40), marcado: !!c.marcado, origem: c.origem || "" })).filter((c) => /^#[0-9a-f]{6}$/.test(c.hex)) : p.cores;
    return { itens, fontes, cores, nome: String(b.nome || p.nome).slice(0, 60) };
  }

  return { tratar, nomeDaFonte, instaladaNoPC };
};
