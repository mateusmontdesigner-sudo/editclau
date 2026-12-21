// EditClau - Criado por Mateus Silva, 2026
// Colorista: mede a cor e trata vídeo ou imagem com o Color Grading do EffectCraft (o Lumetri dele), tudo
// local e sem créditos. O original nunca é tocado: grava uma cópia tratada (prévia da revisão, quadro de
// prova, entrega tratada) e a mesma receita vai para o Lumetri de cada clipe no XML do Premiere (exportar.js).
// Cor só com pedido do editor; o LUT de conversão (D-Log, D-Log2…) só quando ele pede o LUT. Regras em
// regras/cor.md; o papel é a skill colorista.
//
// Uso:
//   node cor.js medir "<vídeo ou imagem>" ["<outro>" …] [--quadros 3] [--json]
//   node cor.js aplicar "<origem>" --saida "<arquivo>" (--receita "<COR.json>" | --ajustes '{"contraste":20}')
//        [--lut "<arquivo.cube>"] [--largura 1080] [--fps 30] [--inicio S] [--duracao S]
//        [--quadro S] [--sem-comparar] [--manter] [--json]
//   node cor.js controles             lista os ajustes que a receita aceita
//
//   --receita   o COR.json do projeto: o item do arquivo (pelo nome) + o look dele + o item "*" (vale para todos).
//   --quadro S  só um quadro (PNG) no segundo S, para provar a receita antes de tratar o vídeo inteiro.
//   --largura   largura da saída (padrão: a da origem); --fps muda a cadência (prévia da revisão: 30).
//
// Grava a saída, "<saída>.cor.json" (receita aplicada, medidas antes e depois, avisos) e, sem --sem-comparar,
// "<saída>.comparar.jpg" (antes e depois lado a lado).
// Antivírus: só chama effectcraft-cli.exe, ffmpeg e ffprobe direto (spawn, sem shell).
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const FERR = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "EditClau", "ferramentas");
const IMAGEM = /\.(png|jpe?g|webp|tiff?|bmp)$/i;

// ---------- os controles da receita: nome em português → caminho no EffectCraft e parâmetro no Lumetri do Premiere
// (pr = id do <parameter> no FCP XML, mapa em premiere/lumetri-lut.json; pr null = só na prévia do EditClau; desde 07/12/2026 todos vão para o Premiere)
const CONTROLES = {
  temperatura: { ec: "basicCorrection/whiteBalance/temperature", pr: 7, padrao: 0, faixa: "−100 a 100" },
  tonalidade: { ec: "basicCorrection/whiteBalance/tint", pr: 8, padrao: 0, faixa: "−100 a 100 (verde ↔ magenta)" },
  exposicao: { ec: "basicCorrection/tone/exposure", pr: 11, padrao: 0, faixa: "−5 a 5 (stops)" },
  contraste: { ec: "basicCorrection/tone/contrast", pr: 12, padrao: 0, faixa: "−100 a 100" },
  realces: { ec: "basicCorrection/tone/highlights", pr: 13, padrao: 0, faixa: "−100 a 100" },
  sombras: { ec: "basicCorrection/tone/shadows", pr: 14, padrao: 0, faixa: "−100 a 100" },
  brancos: { ec: "basicCorrection/tone/whites", pr: 15, padrao: 0, faixa: "−100 a 100" },
  pretos: { ec: "basicCorrection/tone/blacks", pr: 16, padrao: 0, faixa: "−100 a 100" },
  saturacao: { ec: "basicCorrection/saturation", pr: 20, padrao: 100, faixa: "0 a 200 (100 = igual)" },
  filmeDesbotado: { ec: "creative/adjustments/fadedFilm", pr: 28, padrao: 0, faixa: "0 a 100" },
  nitidez: { ec: "creative/adjustments/sharpen", pr: 29, padrao: 0, faixa: "−100 a 100" },
  vibracao: { ec: "creative/adjustments/vibrance", pr: 30, padrao: 0, faixa: "−100 a 100" },
  saturacaoCriativa: { ec: "creative/adjustments/creativeSaturation", pr: 31, padrao: 100, faixa: "0 a 200" },
  equilibrioTom: { ec: "creative/adjustments/tintBalance", pr: 33, padrao: 0, faixa: "−100 a 100 (sombras ↔ realces)" },
  vinheta: { ec: "vignette/vignetteAmount", pr: 51, padrao: 0, faixa: "−3 a 3 (negativo escurece as bordas)" },
  vinhetaPontoMedio: { ec: "vignette/vignetteMidpoint", pr: 52, padrao: 50, faixa: "0 a 100" },
  vinhetaArredondamento: { ec: "vignette/vignetteRoundness", pr: 53, padrao: 0, faixa: "−100 a 100" },
  vinhetaDifusao: { ec: "vignette/vignetteFeather", pr: 54, padrao: 50, faixa: "0 a 100" },
  curva: { ec: "curves/rgbCurves/master", pr: "curva", tipo: "curva", faixa: "pontos 0–1, ex.: \"0,0 0.25,0.18 0.75,0.82 1,1\" (curva em S)" },
  curvaVermelha: { ec: "curves/rgbCurves/red", pr: "curva", bloco: 1, tipo: "curva", faixa: "pontos 0–1" },
  curvaVerde: { ec: "curves/rgbCurves/green", pr: "curva", bloco: 2, tipo: "curva", faixa: "pontos 0–1" },
  curvaAzul: { ec: "curves/rgbCurves/blue", pr: "curva", bloco: 3, tipo: "curva", faixa: "pontos 0–1" },
  matizSaturacao: { ec: "curves/hueSaturationCurves/hueVsSat", pr: "matizSat", tipo: "texto", faixa: "pontos \"matiz,saturação\": matiz 0–1 (0 = vermelho, 0,33 = verde, 0,67 = azul), saturação 0–1 (0,5 = igual, 0 = cinza, 1 = ~dobro). Ex.: \"0,0.5 0.33,0.3 0.67,0.5 1,0.5\" tira saturação do verde" },
  tomSombras: { ec: "creative/adjustments/shadowTint", pr: "tons", indice: 0, tipo: "cor", faixa: "{\"matiz\": graus, \"forca\": 0–1} ou [r,g,b] (0,5 = neutro)" },
  tomRealces: { ec: "creative/adjustments/highlightTint", pr: "tons", indice: 2, tipo: "cor", faixa: "como tomSombras" },
  rodaSombras: { ec: "colorWheels/shadowsWheel", pr: "rodas", indice: 0, tipo: "cor", faixa: "como tomSombras (ex.: sombras azuladas = matiz 220)" },
  rodaMeios: { ec: "colorWheels/midtonesWheel", pr: "rodas", indice: 3, tipo: "cor", faixa: "como tomSombras" },
  rodaRealces: { ec: "colorWheels/highlightsWheel", pr: "rodas", indice: 6, tipo: "cor", faixa: "como tomSombras (ex.: realces quentes = matiz 35)" },
};
// cor de roda ou tom → {matiz em graus, forca 0–1}, a forma que o Premiere grava (inverso do corDaRoda)
function matizForca(v) {
  if (!Array.isArray(v)) return { matiz: (((Number(v.matiz) || 0) % 360) + 360) % 360, forca: Math.max(0, Math.min(1, Number(v.forca) || 0)) };
  const [r, g, b] = v.map((x) => Number(x) - 0.5), a = r - (g + b) / 2, s = (Math.sqrt(3) / 2) * (g - b);
  return { matiz: ((Math.atan2(s, a) * 180) / Math.PI + 360) % 360, forca: Math.min(1, Math.hypot(a, s) / 0.75) };
}

// cor da roda: {matiz, forca} → [r,g,b,1] em volta de 0,5 (neutro); [r,g,b] passa direto
function corDaRoda(v) {
  if (Array.isArray(v)) return [v[0], v[1], v[2], v[3] == null ? 1 : v[3]].map(Number);
  const h = (Number(v.matiz) || 0) * Math.PI / 180, f = Math.max(0, Math.min(1, Number(v.forca) || 0)) * 0.5;
  return [0.5 + f * Math.cos(h), 0.5 + f * Math.cos(h - 2.0944), 0.5 + f * Math.cos(h + 2.0944), 1].map((x) => +x.toFixed(5));
}
const pontosCurva = (s) => String(s).trim().split(/\s+/).map((p) => p.split(",").map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite));

// ---------- receita (COR.json do projeto)
// { "looks": { "<nome>": { ajustes } }, "itens": { "*": { look?, ajustes?, lut? }, "<arquivo>": { espaco?, lut?, look?, ajustes? } } }
// O item casa pelo nome do arquivo (assets/previa/x.mp4 e assets/cortes/x.mp4 são o mesmo take). Ordem: "*" → look do item → ajustes do item.
function lerCor(dir) {
  const f = path.join(dir, "COR.json");
  if (!fs.existsSync(f)) return null;
  try { const j = JSON.parse(fs.readFileSync(f, "utf8")); j._dir = dir; return j; } catch (e) { throw new Error("COR.json inválido: " + e.message); }
}
function receitaPara(cor, arquivo) {
  if (!cor) return null;
  const itens = cor.itens || {}, looks = cor.looks || {};
  const nome = path.basename(String(arquivo)).toLowerCase();
  const chave = Object.keys(itens).find((k) => k !== "*" && path.basename(k).toLowerCase() === nome);
  const geral = itens["*"] || null, item = chave ? itens[chave] : null;
  if (!geral && !item) return null;
  const ajustes = {}, usados = [];
  for (const parte of [geral, item]) {
    if (!parte) continue;
    if (parte.look) { if (!looks[parte.look]) throw new Error(`look "${parte.look}" não existe em COR.json`); Object.assign(ajustes, looks[parte.look]); usados.push(parte.look); }
    Object.assign(ajustes, parte.ajustes || {});
  }
  const lutRel = (item && item.lut !== undefined ? item.lut : geral && geral.lut) || null;
  return { chave: chave || "*", looks: usados, espaco: (item && item.espaco) || (geral && geral.espaco) || null, lut: lutRel ? path.resolve(cor._dir || ".", lutRel) : null, ajustes };
}
function validarAjustes(aj) {
  const ruins = Object.keys(aj).filter((k) => !CONTROLES[k]);
  if (ruins.length) throw new Error(`ajuste(s) desconhecido(s): ${ruins.join(", ")}. Veja: node cor.js controles`);
}
// o que da receita ainda não vai para o Premiere (fica só na prévia e na entrega tratada)
const soNaPrevia = (aj) => Object.keys(aj || {}).filter((k) => CONTROLES[k] && CONTROLES[k].pr === null);

// ---------- Premiere: valores do Lumetri no FCP XML (usado pelo exportar.js)
function numPremiere(v) { const n = Number(v); return Number.isInteger(n) ? n + "." : String(n); }
function curvaPremiere(blocos) {
  // 4 blocos de 65 doubles (mestra, vermelho, verde, azul; ordem conferida na amostra de 07/12/2026):
  // [uint32 0 + uint32 nº de pontos] e até 32 pares x,y. Aceita só os pontos da mestra (uso antigo) ou [mestra, r, g, b].
  if (Array.isArray(blocos) && blocos[0] && typeof blocos[0][0] === "number") blocos = [blocos];
  const buf = Buffer.alloc(2080);
  for (let b = 0; b < 4; b++) {
    const dado = blocos && blocos[b], pts = dado && dado.length >= 2 ? dado.slice(0, 32) : [[0, 0], [1, 1]], o = b * 520;
    buf.writeUInt32LE(0, o); buf.writeUInt32LE(pts.length, o + 4);
    pts.forEach(([x, y], i) => { buf.writeDoubleLE(x, o + 8 + i * 16); buf.writeDoubleLE(y, o + 16 + i * 16); });
  }
  return buf.toString("base64");
}
// matiz × saturação (param 42): 65 doubles, [uint32 3 + uint32 nº de pontos] e até 32 pares (matiz 0–1, desvio).
// No Premiere o neutro é 0 e a faixa é −1 a 1 (−1 = cinza); no EffectCraft é 0 a 1 com 0,5 neutro: desvio = (saturação − 0,5) × 2.
// Escala medida numa faixa de cores em 07/12/2026: desvio −0,5 tirou só ~57% da cor do verde no Premiere.
function matizSatPremiere(pontos) {
  const buf = Buffer.alloc(520), pts = pontos.slice(0, 32);
  buf.writeUInt32LE(3, 0); buf.writeUInt32LE(pts.length, 4);
  pts.forEach(([x, y], i) => { buf.writeDoubleLE(x, 8 + i * 16); buf.writeDoubleLE(Math.max(-1, Math.min(1, (y - 0.5) * 2)), 16 + i * 16); });
  return buf.toString("base64");
}
// doubles little-endian em base64 (rodas = param 47, 12 doubles; tons = param 32, 4 doubles)
const doublesB64 = (arr) => { const b = Buffer.alloc(arr.length * 8); arr.forEach((v, i) => b.writeDoubleLE(v, i * 8)); return b.toString("base64"); };
// troca o valor de cada parâmetro no <filter> do Lumetri (modelo de premiere/lumetri-lut.json)
function aplicarNoFiltro(filtro, ajustes) {
  const troca = (id, valor) => {
    const re = new RegExp(`(<parameterid>${id}</parameterid>(?:(?!</parameter>)[\\s\\S])*?<value>)[^<]*(</value>)`);
    if (!re.test(filtro)) return false;
    filtro = filtro.replace(re, (m, a, b) => a + valor + b); return true;
  };
  const curvas = [], tons = [0, 0, 0, 0], rodas = [0, 0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 0, 0.5, 0];
  let temCurva = false, temTons = false, temRodas = false;
  for (const [k, v] of Object.entries(ajustes || {})) {
    const c = CONTROLES[k]; if (!c || c.pr == null) continue;
    if (c.pr === "curva") { curvas[c.bloco || 0] = pontosCurva(v); temCurva = true; }
    else if (c.pr === "matizSat") { const p = pontosCurva(v); if (p.length) troca(42, matizSatPremiere(p)); }
    // tons criativos: [matiz das sombras, força, matiz dos realces, força]
    else if (c.pr === "tons") { const m = matizForca(v); tons[c.indice] = m.matiz; tons[c.indice + 1] = m.forca; temTons = true; }
    // rodas: 4 grupos [matiz, luminância (0,5 = igual), força]: sombras, meios-tons, realces, (4º sem uso)
    else if (c.pr === "rodas") { const m = matizForca(v); rodas[c.indice] = m.matiz; rodas[c.indice + 2] = m.forca; temRodas = true; }
    else troca(c.pr, `-91445760000000000,${numPremiere(v)},0,0,0,0,0,0`);
  }
  if (temCurva) troca(39, curvaPremiere(curvas));
  if (temTons) troca(32, doublesB64(tons));
  if (temRodas) troca(47, doublesB64(rodas));
  return { filtro, troca };
}

// ---------- ferramentas
function rodar(cmd, args, { cwd, binario } = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: binario ? "buffer" : "utf8", windowsHide: true, maxBuffer: 256 * 1024 * 1024 });
  if (r.error) throw new Error(`${path.basename(cmd)}: ${r.error.message}`);
  return r;
}
function cliEffectCraft() {
  return [process.env.EFFECTCRAFT_CLI, path.join(FERR, "effectcraft", "effectcraft-cli.exe")].filter(Boolean).find((c) => fs.existsSync(c));
}
function sondar(arq) {
  const r = rodar("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,color_transfer,color_primaries,color_space,nb_frames:format=duration", "-of", "json", arq]);
  const j = JSON.parse(r.stdout || "{}"), s = (j.streams || []).find((x) => x.codec_type === "video");
  if (!s) throw new Error("sem imagem: " + arq);
  const [a, b] = String(s.r_frame_rate || "0/1").split("/").map(Number);
  const imagem = IMAGEM.test(arq) || !Number(j.format && j.format.duration);
  return { w: s.width, h: s.height, fps: b ? a / b : a, dur: imagem ? 0 : Number(j.format.duration), imagem, codec: s.codec_name, pix: s.pix_fmt || "", transf: s.color_transfer || "", prim: s.color_primaries || "", audio: (j.streams || []).some((x) => x.codec_type === "audio") };
}
// espaço de cor: metadados + nome do arquivo + a imagem (log parece lavado: pouco contraste e pouca cor)
function espacoDe(arq, info, med) {
  const nome = path.basename(arq).toLowerCase(), bits = /10|12/.test(info.pix) ? (/12/.test(info.pix) ? 12 : 10) : 8;
  let palpite = "Rec.709", por = "padrão";
  if (info.transf === "arib-std-b67") { palpite = "HLG"; por = "metadado (arib-std-b67)"; }
  else if (info.transf === "smpte2084") { palpite = "PQ / HDR10"; por = "metadado (smpte2084)"; }
  else if (/d[-_ ]?log ?2|dlog2/.test(nome)) { palpite = "D-Log2"; por = "nome do arquivo"; }
  else if (/d[-_ ]?log|dlog/.test(nome)) { palpite = "D-Log"; por = "nome do arquivo"; }
  else if (/s[-_]?log|v[-_]?log|c[-_]?log|f[-_]?log|n[-_]?log|log/.test(nome)) { palpite = "log (marca a confirmar)"; por = "nome do arquivo"; }
  else if (med && med.faixa < 45 && med.saturacao < 12) { palpite = "log? (imagem lavada)"; por = "imagem: pouco contraste e pouca cor"; }
  return { palpite, por, bits, transferencia: info.transf || "?", primarias: info.prim || "?" };
}

// ---------- medir um quadro: luz em %, saturação, cor das sombras e dos realces, quente/frio
function quadroRGB(arq, t, larg = 192) {
  const args = ["-v", "error"];
  if (t > 0) args.push("-ss", String(t));
  args.push("-i", arq, "-frames:v", "1", "-vf", `scale=${larg}:-2:flags=area`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-");
  const r = rodar("ffmpeg", args, { binario: true });
  if (r.status !== 0 || !r.stdout || !r.stdout.length) throw new Error("ffmpeg não leu o quadro de " + arq + " em " + t + " s");
  return r.stdout;
}
function medirQuadro(buf) {
  const n = Math.floor(buf.length / 3), Y = new Float32Array(n);
  let somaSat = 0, nSat = 0;
  for (let i = 0; i < n; i++) {
    const r = buf[i * 3], g = buf[i * 3 + 1], b = buf[i * 3 + 2];
    Y[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx > 12) { somaSat += (mx - mn) / mx; nSat++; }
  }
  const ord = Float32Array.from(Y).sort(), pc = (p) => ord[Math.min(n - 1, Math.floor(p * n))] / 2.55;
  const p20 = ord[Math.floor(0.2 * n)], p80 = ord[Math.floor(0.8 * n)], p40 = ord[Math.floor(0.4 * n)], p60 = ord[Math.floor(0.6 * n)];
  const media = (filtro) => { let r = 0, g = 0, b = 0, c = 0; for (let i = 0; i < n; i++) if (filtro(Y[i])) { r += buf[i * 3]; g += buf[i * 3 + 1]; b += buf[i * 3 + 2]; c++; } return c ? [r / c, g / c, b / c] : [0, 0, 0]; };
  // tom: desvio de cor em relação ao cinza, como matiz (graus) e força (0–100)
  const tom = ([r, g, b]) => {
    const m = (r + g + b) / 3 || 1, x = (r - m) / m, y = (b - m) / m, z = (g - m) / m;
    const a = x - 0.5 * (z + y), bb = 0.866 * (z - y);
    return { matiz: Math.round(((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360), forca: +(Math.hypot(a, bb) * 100).toFixed(1) };
  };
  const meios = media((y) => y >= p40 && y <= p60);
  return {
    pretos: +pc(0.01).toFixed(1), mediana: +pc(0.5).toFixed(1), brancos: +pc(0.99).toFixed(1), faixa: +(pc(0.99) - pc(0.01)).toFixed(1),
    saturacao: +(nSat ? (somaSat / nSat) * 100 : 0).toFixed(1),
    sombras: tom(media((y) => y <= p20)), realces: tom(media((y) => y >= p80)),
    quente: +(((meios[0] - meios[2]) / ((meios[0] + meios[1] + meios[2]) / 3 || 1)) * 100).toFixed(1),
  };
}
function mediaDe(ms) {
  const m = (k) => +(ms.reduce((s, x) => s + x[k], 0) / ms.length).toFixed(1);
  return { pretos: m("pretos"), mediana: m("mediana"), brancos: m("brancos"), faixa: m("faixa"), saturacao: m("saturacao"), quente: m("quente"), sombras: ms[Math.floor(ms.length / 2)].sombras, realces: ms[Math.floor(ms.length / 2)].realces };
}
function medir(arq, quadros = 3) {
  const info = sondar(arq);
  const tempos = info.imagem ? [0] : Array.from({ length: quadros }, (_, i) => +(info.dur * (quadros === 1 ? 0.5 : 0.1 + (0.8 * i) / (quadros - 1))).toFixed(2));
  const porQuadro = tempos.map((t) => ({ t, ...medirQuadro(quadroRGB(arq, t)) }));
  const med = mediaDe(porQuadro);
  return { arquivo: arq, w: info.w, h: info.h, duracao: +info.dur.toFixed(2), espaco: espacoDe(arq, info, med), media: med, quadros: porQuadro };
}
const linhaMedida = (m) => `pretos ${m.pretos}% · mediana ${m.mediana}% · brancos ${m.brancos}% · saturação ${m.saturacao} · ${m.quente >= 0 ? "quente" : "frio"} ${Math.abs(m.quente)} · sombras ${m.sombras.matiz}°/${m.sombras.forca} · realces ${m.realces.matiz}°/${m.realces.forca}`;

// ---------- aplicar a receita pelo EffectCraft
function aplicar(fonte, opt) {
  const t0 = Date.now(), avisos = [];
  const CLI = cliEffectCraft();
  if (!CLI) throw new Error(`EffectCraft não encontrado em ${path.join(FERR, "effectcraft")}. Veja regras/recorte.md → "Instalar num PC".`);
  const info = sondar(fonte);
  // receita
  let rec = { chave: "--ajustes", looks: [], lut: null, ajustes: {} };
  if (opt.receita) {
    const arqR = path.resolve(opt.receita);
    const cor = JSON.parse(fs.readFileSync(arqR, "utf8")); cor._dir = path.dirname(arqR);
    rec = receitaPara(cor, fonte) || rec;
    if (rec.chave === "--ajustes" && !opt.ajustes) avisos.push(`o COR.json não tem item para ${path.basename(fonte)} nem "*": saiu sem ajuste`);
  }
  if (opt.ajustes) Object.assign(rec.ajustes, typeof opt.ajustes === "string" ? JSON.parse(opt.ajustes) : opt.ajustes);
  if (opt.lut) rec.lut = path.resolve(opt.lut);
  validarAjustes(rec.ajustes);
  if (rec.lut && !fs.existsSync(rec.lut)) throw new Error("LUT não encontrado: " + rec.lut);
  const fora = soNaPrevia(rec.ajustes);
  if (fora.length) avisos.push(`ainda não vai para o Premiere (fica só na prévia e na entrega tratada): ${fora.join(", ")}`);

  const saida = path.resolve(opt.saida);
  if (saida.toLowerCase() === fonte.toLowerCase()) throw new Error("--saida não pode ser o próprio arquivo de origem");
  const umQuadro = info.imagem || opt.quadro != null;
  const ext = umQuadro ? (/\.(jpe?g)$/i.test(saida) ? "jpg" : "png") : "mp4";
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "editclau-cor-"));
  process.on("exit", () => { if (!opt.manter) try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} });

  // 1) entrada do EffectCraft: quadro em PNG 16 bits (prova e imagem) ou o vídeo (trecho em ProRes 10 bits, sem perder o log)
  const inicio = Math.max(0, Number(opt.inicio) || 0);
  const duracao = info.imagem ? 0 : Math.min(Number(opt.duracao) || info.dur - inicio, info.dur - inicio);
  const tQuadro = info.imagem ? 0 : opt.quadro != null ? Math.max(0, Math.min(info.dur - 0.05, Number(opt.quadro))) : inicio + duracao / 2;
  let entrada = fonte, r;
  if (umQuadro) {
    entrada = path.join(tmp, "quadro.png");
    r = rodar("ffmpeg", ["-v", "error", "-y", ...(info.imagem ? [] : ["-ss", String(tQuadro)]), "-i", fonte, "-frames:v", "1", "-pix_fmt", "rgb48le", entrada]);
    if (r.status !== 0) throw new Error("ffmpeg não tirou o quadro: " + (r.stderr || "").slice(-300));
  } else if (inicio > 0 || duracao < info.dur - 0.05) {
    entrada = path.join(tmp, "trecho.mov");
    r = rodar("ffmpeg", ["-v", "error", "-y", "-ss", String(inicio), "-i", fonte, "-t", String(duracao), "-an", "-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le", entrada]);
    if (r.status !== 0) throw new Error("ffmpeg não cortou o trecho: " + (r.stderr || "").slice(-300));
  }

  // 2) projeto do EffectCraft: importar, Color Grading, cada ajuste
  const ef = "effects/#1/", set = (p, value) => ({ command: "prop.set", params: { layer: 1, path: ef + p, value } });
  const passos = [
    { command: "file.import", params: { paths: [entrada], newComp: true } },
    { command: "effect.apply", params: { effect: "Color Grading", layers: [1] } },
  ];
  if (rec.lut) passos.push(set("basicCorrection/inputLut", 1), set("basicCorrection/inputLutFile", rec.lut.replace(/\\/g, "/")));
  for (const [k, v] of Object.entries(rec.ajustes)) {
    const c = CONTROLES[k];
    passos.push(set(c.ec, c.tipo === "cor" ? corDaRoda(v) : c.tipo ? String(v) : Number(v)));
  }
  const proj = path.join(tmp, "cor.ecproj");
  fs.writeFileSync(path.join(tmp, "passos.json"), JSON.stringify(passos));
  r = rodar(CLI, ["--empty", "run", "--commands", path.join(tmp, "passos.json"), "--save-as", proj, "--json"], { cwd: tmp });
  fs.writeFileSync(path.join(tmp, "effectcraft.log"), (r.stdout || "") + "\n---\n" + (r.stderr || ""));
  if (r.status !== 0 || !fs.existsSync(proj)) throw new Error("o EffectCraft não aplicou a receita: " + ((r.stderr || "") + (r.stdout || "")).slice(-600));

  // 3) render
  const tR = Date.now();
  // cópia da prévia (assets/previa/) sai sempre leve (19/12/2026): até 1280 px no lado maior, ~3 Mbps e keyframe a cada 1 s.
  // Em 1080p a 20 Mbps a prévia ao vivo engasgava.
  const previaLeve = !umQuadro && /[\\/]assets[\\/]previa[\\/][^\\/]+$/i.test(saida);
  const escala = Math.min(opt.largura ? Math.min(1, Number(opt.largura) / info.w) : 1, previaLeve ? 1280 / Math.max(info.w, info.h) : 1);
  if (umQuadro) {
    const png = ext === "png" ? saida : path.join(tmp, "saida.png");
    r = rodar(CLI, ["render-frame", "--project", proj, "--time", "0", "--scale", String(escala), "--out", png], { cwd: tmp });
    if (r.status !== 0 || !fs.existsSync(png)) throw new Error("o EffectCraft não renderizou o quadro: " + (r.stderr || "").slice(-400));
    if (png !== saida) { r = rodar("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", saida]); if (r.status !== 0) throw new Error("ffmpeg não gravou o JPG"); }
  } else {
    const mp4 = path.join(tmp, "cor.mp4"), fps = Number(opt.fps) || info.fps;
    const largura = Math.round((info.w * escala) / 2) * 2, altura = Math.round((info.h * escala) / 2) * 2;
    r = rodar(CLI, ["render", "--project", proj, "--out", mp4, "--format", "h264", "--audio", "off", "--fps", String(+fps.toFixed(3)), "--resolution", String(escala), "--quality", "best", "--bitrate", String(Math.round(Math.max(12000, (largura * altura * fps) / 3000)))], { cwd: tmp });
    if (r.status !== 0 || !fs.existsSync(mp4)) {
      const txt = (r.stderr || "") + (r.stdout || "");
      throw new Error(/memory|mem[oó]ria|alloc/i.test(txt) ? "o EffectCraft ficou sem memória: use --largura menor ou trecho mais curto" : "o EffectCraft não renderizou o vídeo: " + txt.slice(-500));
    }
    // som original do trecho, sem reprocessar a imagem
    const args = ["-v", "error", "-y", "-i", mp4];
    if (info.audio) args.push("-ss", String(inicio), "-t", String(duracao), "-i", fonte, "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "256k", "-shortest");
    args.push(...(previaLeve ? ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-force_key_frames", "expr:gte(t,n_forced)"] : ["-c:v", "copy"]), "-movflags", "+faststart", saida);
    r = rodar("ffmpeg", args);
    if (r.status !== 0) throw new Error("ffmpeg não gravou o MP4 final: " + (r.stderr || "").slice(-300));
    const out = sondar(saida);
    if (Math.abs(out.dur - duracao) > 2 / fps) avisos.push(`o MP4 tem ${out.dur.toFixed(2)} s e a origem ${duracao.toFixed(2)} s`);
  }
  const segRender = (Date.now() - tR) / 1000;

  // 4) medidas antes e depois (mesmo quadro) e a comparação
  const tDepois = umQuadro ? 0 : tQuadro - inicio;
  const antes = medirQuadro(quadroRGB(fonte, info.imagem ? 0 : tQuadro)), depois = medirQuadro(quadroRGB(saida, tDepois));
  let comparar = null;
  if (!opt["sem-comparar"]) {
    comparar = saida.replace(/\.[^.\\/]+$/, "") + ".comparar.jpg";
    const rot = (t) => `drawtext=text='${t}':x=14:y=14:fontsize=30:fontcolor=white:box=1:boxcolor=black@0.6:fontfile='C\\:/Windows/Fonts/arial.ttf'`;
    r = rodar("ffmpeg", ["-v", "error", "-y", ...(info.imagem ? [] : ["-ss", String(tQuadro)]), "-i", fonte, ...(umQuadro ? [] : ["-ss", String(tDepois)]), "-i", saida, "-filter_complex", `[0:v]scale=-2:900,format=rgb24,${rot("Antes")}[a];[1:v]scale=-2:900,format=rgb24,${rot("Depois")}[b];[a][b]hstack`, "-frames:v", "1", "-q:v", "3", comparar]);
    if (r.status !== 0) { avisos.push("não consegui gravar a comparação: " + (r.stderr || "").slice(-200)); comparar = null; }
  }
  const res = {
    ok: true, fonte, saida, tipo: umQuadro ? "quadro" : "video", quadro: umQuadro && !info.imagem ? tQuadro : null,
    inicio: umQuadro ? null : inicio, duracao: umQuadro ? null : +duracao.toFixed(3), largura: previaLeve ? Math.round((info.w * escala) / 2) * 2 : opt.largura ? Number(opt.largura) : info.w,
    receita: { item: rec.chave, looks: rec.looks, lut: rec.lut, ajustes: rec.ajustes },
    espaco: espacoDe(fonte, info, antes), medidas: { antes, depois }, avisos, comparar,
    segundos: { render: +segRender.toFixed(1), total: +((Date.now() - t0) / 1000).toFixed(1) }, criado: new Date().toISOString(),
  };
  fs.writeFileSync(saida.replace(/\.[^.\\/]+$/, "") + ".cor.json", JSON.stringify(res, null, 2));
  return res;
}

module.exports = { CONTROLES, lerCor, receitaPara, validarAjustes, soNaPrevia, aplicarNoFiltro, curvaPremiere, medir, medirQuadro, espacoDe };

// ---------- linha de comando
if (require.main === module) {
  const argv = process.argv.slice(2), cmd = argv[0], opt = {}, soltos = [];
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { soltos.push(a); continue; }
    const k = a.slice(2);
    if (["json", "manter", "sem-comparar"].includes(k)) opt[k] = true; else opt[k] = argv[++i];
  }
  const json = !!opt.json;
  const falhar = (msg) => { if (json) console.log(JSON.stringify({ ok: false, erro: msg })); else console.error("ERRO: " + msg); process.exit(1); };
  try {
    for (const t of ["ffmpeg", "ffprobe"]) if (spawnSync(t, ["-version"], { windowsHide: true }).error) falhar(`${t} não encontrado no PATH`);
    if (cmd === "controles") {
      if (json) console.log(JSON.stringify(CONTROLES, null, 1));
      else for (const [k, c] of Object.entries(CONTROLES)) console.log(`${k.padEnd(22)} ${c.faixa}${c.pr == null ? "   [só prévia; Premiere ainda não]" : ""}`);
    } else if (cmd === "medir") {
      if (!soltos.length) falhar("informe o vídeo ou a imagem");
      const out = soltos.map((a) => { const f = path.resolve(a); if (!fs.existsSync(f)) falhar("arquivo não encontrado: " + a); return medir(f, Math.max(1, Math.min(12, Number(opt.quadros) || 3))); });
      if (json) console.log(JSON.stringify(out.length === 1 ? out[0] : out, null, 1));
      else for (const m of out) console.log(`${path.basename(m.arquivo)} · ${m.espaco.palpite} (${m.espaco.por}, ${m.espaco.bits} bits)\n  ${linhaMedida(m.media)}`);
    } else if (cmd === "aplicar") {
      const f = soltos[0] && path.resolve(soltos[0]);
      if (!f || !fs.existsSync(f)) falhar("informe a origem (arquivo não encontrado: " + (soltos[0] || "nenhum") + ")");
      if (!opt.saida) falhar('informe --saida "<arquivo>"');
      if (!opt.receita && !opt.ajustes && !opt.lut) falhar("informe --receita, --ajustes ou --lut");
      const res = aplicar(f, opt);
      if (json) console.log(JSON.stringify(res));
      else {
        console.log(`Pronto (${res.tipo}, ${res.segundos.total} s): ${res.saida}`);
        console.log(`  antes:  ${linhaMedida(res.medidas.antes)}\n  depois: ${linhaMedida(res.medidas.depois)}`);
        for (const a of res.avisos) console.log("  AVISO: " + a);
        if (res.comparar) console.log(`Confira: ${res.comparar}`);
      }
    } else {
      console.log("uso: node cor.js medir|aplicar|controles … (veja o topo do arquivo)"); process.exit(cmd ? 1 : 0);
    }
  } catch (e) { falhar(e.message); }
}
