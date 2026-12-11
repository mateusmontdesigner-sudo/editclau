// EditClau - Criado por Mateus Silva, 2026
// previa-arquivo.js — miniatura PNG de arquivos que o navegador não mostra: AI, EPS, PDF, PSD/PSB e TIFF (01/12/2026).
// Usado pelo banco de Marcas. Nada novo para instalar; cada formato tem um caminho e uma reserva:
//  - PDF e AI (o AI do Illustrator desde o CS guarda um PDF dentro): página 1 renderizada com fundo transparente pelo
//    PyMuPDF (fitz) do Python, quando algum Python do PC tem o pacote. Reserva: a miniatura que o Illustrator grava no XMP
//    (também quando o AI foi salvo sem "Criar arquivo compatível com PDF": o PDF de dentro é só o aviso do Illustrator).
//  - EPS: a prévia TIFF que vem no cabeçalho binário do EPS (o Illustrator grava em paleta com transparência, que nem o
//    ffmpeg nem o Pillow abrem: decodificada aqui). Reserva: a miniatura do XMP. Sem Ghostscript, não há render do PostScript.
//  - PSD/PSB: a imagem composta pelo ffmpeg. Reserva: a miniatura JPEG dos recursos do Photoshop (recurso 1036).
//  - TIFF: ffmpeg.
// Cache em %LOCALAPPDATA%\EditClau\previas (fora do pacote), pela chave caminho + tamanho + data; o arquivo mudou, a prévia muda.
// Só chama ffmpeg e python.exe direto (regra do antivírus).
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto"), { execFile } = require("child_process");

const EXT_PREVIA = /\.(ai|eps|pdf|psd|psb|tiff?)$/i;
const LADO = 800;
const LAPP = process.env.LOCALAPPDATA || path.join(require("os").homedir(), "AppData", "Local");
const CACHE = path.join(LAPP, "EditClau", "previas");

const rodar = (exe, args, opt = {}) => new Promise((res) => {
  const p = execFile(exe, args, { windowsHide: true, maxBuffer: 1 << 26, timeout: 60000, encoding: "buffer", ...opt }, (e, so, se) => res({ ok: !e, so, se: String(se || "") }));
  if (opt.entrada) { p.stdin.on("error", () => {}); p.stdin.end(opt.entrada); }
});
const existeNaoVazio = (f) => { try { return fs.statSync(f).size > 0; } catch { return false; } };
const escala = `scale='if(gt(iw,ih),min(${LADO},iw),-2)':'if(gt(iw,ih),-2,min(${LADO},ih))':flags=lanczos`;

// imagem qualquer (JPEG, TIFF, PSD…) → PNG pelo ffmpeg
async function ffmpegPng(entrada, saida, buffer) {
  const args = ["-v", "error", "-y", ...(buffer ? ["-i", "pipe:0"] : ["-i", entrada]), "-frames:v", "1", "-vf", escala + ",format=rgba", saida];
  const r = await rodar("ffmpeg", args, buffer ? { entrada: buffer } : {});
  return r.ok && existeNaoVazio(saida);
}
// pixels RGBA crus → PNG pelo ffmpeg
async function rgbaPng(rgba, w, h, saida) {
  const r = await rodar("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-i", "pipe:0", "-frames:v", "1", "-vf", escala, saida], { entrada: rgba });
  return r.ok && existeNaoVazio(saida);
}

// miniatura JPEG do XMP (xmpGImg:image, em base64), que Illustrator/InDesign gravam em AI, EPS e PDF
function miniaturaXmp(buf) {
  const s = buf.toString("latin1"), i = s.indexOf("xmpGImg:image");
  if (i < 0) return null;
  const m = /xmpGImg:image(?:>|=")([\sA-Za-z0-9+/=&#;x]+?)(?:<|")/.exec(s.slice(i, i + 4e6));
  if (!m) return null;
  const b64 = m[1].replace(/&#xA;|&#10;|\s/g, "");
  const jpg = Buffer.from(b64, "base64");
  return jpg.length > 100 && jpg[0] === 0xff && jpg[1] === 0xd8 ? jpg : null;
}

// TIFF sem compressão: RGB/RGBA/cinza e paleta (com ou sem transparência, associada ou não) → RGBA
function tiffParaRgba(b) {
  if (b.length < 8) return null;
  const le = b[0] === 0x49; if (!le && b[0] !== 0x4d) return null;
  const u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o)), u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
  if (u16(2) !== 42) return null;
  const ifd = u32(4), n = u16(ifd), tags = {};
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + k * 12, tag = u16(e), tipo = u16(e + 2), cont = u32(e + 4), tam = tipo === 3 ? 2 : tipo === 4 ? 4 : 1;
    const onde = cont * tam <= 4 ? e + 8 : u32(e + 8), vals = [];
    for (let j = 0; j < Math.min(cont, 1024); j++) vals.push(tam === 2 ? u16(onde + 2 * j) : tam === 4 ? u32(onde + 4 * j) : b[onde + j]);
    tags[tag] = vals;
  }
  const w = tags[256]?.[0], h = tags[257]?.[0], bits = tags[258]?.[0] || 1, comp = tags[259]?.[0] || 1, foto = tags[262]?.[0], spp = tags[277]?.[0] || 1;
  if (!w || !h || comp !== 1 || bits !== 8 || (tags[284]?.[0] || 1) !== 1) return null;
  const extra = tags[338]?.[0], tiras = tags[273] || [], tamTiras = tags[279] || [], rps = tags[278]?.[0] || h;
  const px = Buffer.alloc(w * h * spp); let pos = 0;
  for (let t = 0; t < tiras.length && pos < px.length; t++) { const pedaco = b.subarray(tiras[t], tiras[t] + (tamTiras[t] || w * rps * spp)); pedaco.copy(px, pos); pos += pedaco.length; }
  const mapa = tags[320], out = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const p = px.subarray(i * spp, i * spp + spp); let r, g, bl, a = 255;
    if (foto === 3 && mapa) { const ix = p[0]; r = mapa[ix] >> 8; g = mapa[256 + ix] >> 8; bl = mapa[512 + ix] >> 8; if (spp > 1) a = p[1]; }
    else if (foto === 2 && spp >= 3) { r = p[0]; g = p[1]; bl = p[2]; if (spp > 3) a = p[3]; }
    else if (foto === 1 || foto === 0) { r = g = bl = foto === 0 ? 255 - p[0] : p[0]; if (spp > 1) a = p[1]; }
    else return null;
    if (extra === 1 && a > 0 && a < 255 && foto !== 3) { r = Math.min(255, Math.round(r * 255 / a)); g = Math.min(255, Math.round(g * 255 / a)); bl = Math.min(255, Math.round(bl * 255 / a)); }
    out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = bl; out[i * 4 + 3] = a;
  }
  return { w, h, rgba: out };
}

// recurso 1036 do PSD (miniatura JPEG)
function miniaturaPsd(fd) {
  const cab = Buffer.alloc(30); fs.readSync(fd, cab, 0, 30, 0);
  if (cab.toString("latin1", 0, 4) !== "8BPS") return null;
  const tamCores = cab.readUInt32BE(26), ini = 30 + tamCores, l = Buffer.alloc(4); fs.readSync(fd, l, 0, 4, ini);
  const tamRec = l.readUInt32BE(0); if (tamRec > 64 * 2 ** 20) return null;
  const r = Buffer.alloc(tamRec); fs.readSync(fd, r, 0, tamRec, ini + 4);
  for (let o = 0; o + 12 <= r.length;) {
    if (r.toString("latin1", o, o + 4) !== "8BIM") break;
    const idr = r.readUInt16BE(o + 4), nl = r[o + 6], pn = o + 6 + ((nl + 2) & ~1), tam = r.readUInt32BE(pn), dados = pn + 4;
    if (idr === 1036 || idr === 1033) { const jpg = r.subarray(dados + 28, dados + tam); if (jpg[0] === 0xff && jpg[1] === 0xd8) return Buffer.from(jpg); }
    o = dados + tam + (tam & 1);
  }
  return null;
}

// Python que tem o PyMuPDF (o portátil do EditClau, o do PATH ou os instalados), achado uma vez
let pyFitz;
function pythonComFitz() {
  if (pyFitz !== undefined) return pyFitz;
  const PROG = [process.env.ProgramFiles, process.env["ProgramFiles(x86)"]].filter(Boolean), dirs = [path.join(LAPP, "EditClau", "ferramentas", "python")];
  for (const d of String(process.env.PATH || "").split(path.delimiter)) if (d && !/WindowsApps/i.test(d) && fs.existsSync(path.join(d, "python.exe"))) dirs.push(d);
  for (const base of [path.join(LAPP, "Programs", "Python"), ...PROG]) { try { for (const n of fs.readdirSync(base).sort().reverse()) if (/^Python3\d+$/i.test(n)) dirs.push(path.join(base, n)); } catch {} }
  const appdata = process.env.APPDATA || "";
  for (const d of dirs) {
    if (!fs.existsSync(path.join(d, "python.exe"))) continue;
    const menor = /Python3(\d+)/i.exec(d)?.[1], sp = [path.join(d, "Lib", "site-packages"), ...(menor && appdata ? [path.join(appdata, "Python", "Python3" + menor, "site-packages")] : [])];
    if (sp.some((s) => fs.existsSync(path.join(s, "fitz")) || fs.existsSync(path.join(s, "pymupdf")))) return (pyFitz = path.join(d, "python.exe"));
  }
  return (pyFitz = null);
}
const PY_PDF = `import sys
try:
    import pymupdf as f
except Exception:
    import fitz as f
d=f.open(sys.argv[1], filetype="pdf")
p=d[0]; r=p.rect; z=${LADO}/max(r.width,r.height,1)
import re
t=p.get_text().strip()
if sys.argv[1].lower().endswith(".ai") and len(t)<600 and re.search(r"sem conte|without pdf|compat|salvar|save|op..es d|options",t,re.I): sys.exit(3)
p.get_pixmap(matrix=f.Matrix(z,z),alpha=True).save(sys.argv[2])`;
async function pdfPng(arq, saida) {
  const py = pythonComFitz(); if (!py) return false;
  const r = await rodar(py, ["-c", PY_PDF, arq, saida], { env: { ...process.env, PYTHONWARNINGS: "ignore", PYTHONIOENCODING: "utf-8" } });
  return r.ok && existeNaoVazio(saida);
}

async function gerar(arq, saida) {
  const ext = path.extname(arq).slice(1).toLowerCase();
  const lerTudo = () => (fs.statSync(arq).size <= 300 * 2 ** 20 ? fs.readFileSync(arq) : null);
  if (ext === "pdf" || ext === "ai") {
    if (await pdfPng(arq, saida)) return "render";
    const b = lerTudo(), jpg = b && miniaturaXmp(b);
    return jpg && (await ffmpegPng(null, saida, jpg)) ? "miniatura" : null;
  }
  if (ext === "eps") {
    const b = lerTudo(); if (!b) return null;
    if (b.readUInt32LE(0) === 0xc6d3d0c5) { // EPS com cabeçalho binário: prévia TIFF embutida
      const off = b.readUInt32LE(20), tam = b.readUInt32LE(24);
      if (off && tam && off + tam <= b.length) {
        const tif = b.subarray(off, off + tam), px = tiffParaRgba(tif);
        if (px && (await rgbaPng(px.rgba, px.w, px.h, saida))) return "tiff";
        if (await ffmpegPng(null, saida, tif)) return "tiff";
      }
    }
    const jpg = miniaturaXmp(b);
    return jpg && (await ffmpegPng(null, saida, jpg)) ? "miniatura" : null;
  }
  if (ext === "psd" || ext === "psb") {
    if (await ffmpegPng(arq, saida)) return "composta";
    let fd; try { fd = fs.openSync(arq, "r"); const jpg = miniaturaPsd(fd); return jpg && (await ffmpegPng(null, saida, jpg)) ? "miniatura" : null; } catch { return null; } finally { if (fd != null) fs.closeSync(fd); }
  }
  if (ext === "tif" || ext === "tiff") {
    if (await ffmpegPng(arq, saida)) return "ffmpeg";
    const b = lerTudo(), px = b && tiffParaRgba(b);
    return px && (await rgbaPng(px.rgba, px.w, px.h, saida)) ? "tiff" : null;
  }
  return null;
}

// fila: no máximo 2 conversões ao mesmo tempo; o mesmo arquivo pedido duas vezes espera a mesma conversão
const emCurso = new Map(); let rodando = 0; const espera = [];
const vez = () => new Promise((r) => { if (rodando < 2) { rodando++; r(); } else espera.push(r); });
const solta = () => { const p = espera.shift(); if (p) p(); else rodando--; };

// caminho do PNG da prévia (gerado na hora se faltar) ou null quando não deu
async function previa(arq) {
  if (!EXT_PREVIA.test(arq)) return null;
  let st; try { st = fs.statSync(arq); } catch { return null; }
  const chave = crypto.createHash("sha1").update(`${path.resolve(arq).toLowerCase()}|${st.size}|${Math.round(st.mtimeMs)}|v2`).digest("hex").slice(0, 20);
  const png = path.join(CACHE, chave + ".png"), falhou = png + ".falhou";
  if (existeNaoVazio(png)) return png;
  if (fs.existsSync(falhou) && !(pythonComFitz() && /\.(ai|pdf)$/i.test(arq))) return null;
  if (emCurso.has(chave)) return emCurso.get(chave);
  const job = (async () => {
    await vez();
    try {
      fs.mkdirSync(CACHE, { recursive: true });
      const tmp = png + ".tmp.png";
      const como = await gerar(arq, tmp).catch(() => null);
      if (como && existeNaoVazio(tmp)) { fs.renameSync(tmp, png); try { fs.rmSync(falhou, { force: true }); } catch {} return png; }
      try { fs.rmSync(tmp, { force: true }); fs.writeFileSync(falhou, ""); } catch {}
      return null;
    } finally { solta(); emCurso.delete(chave); }
  })();
  emCurso.set(chave, job);
  return job;
}

module.exports = { previa, EXT_PREVIA, CACHE };
