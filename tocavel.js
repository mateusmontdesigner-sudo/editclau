// EditClau - Criado por Mateus Silva, 2026
// Cópia para ver e ouvir de qualquer vídeo, áudio ou imagem que o navegador não abre (CineForm, ProRes, MXF, AIFF, TIFF, PSD…).
// Só o ffmpeg e o previa-arquivo.js. O original nunca é tocado; a cópia fica em cache (.miniaturas/tocavel, de cada PC) e é
// refeita só quando o arquivo muda. Quem pede é a tela, pelo public/tocavel.js (rotas /api/tocavel no server.js).
//   modo "tocar":  vídeo -> mp4 H.264 (com transparência: webm VP9 com alfa); só áudio -> m4a
//   modo "quadro": um quadro do vídeo em PNG, para miniatura
//   modo "imagem": a imagem em PNG
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { spawn, execFile } = require("child_process");
const { previa } = require("./previa-arquivo");

const PASTA = path.join(__dirname, ".miniaturas", "tocavel");
const DIAS = 7;
const jobs = new Map(); // chave -> { pct, erro }
const filas = { pesada: { n: 0, max: 1, espera: [] }, leve: { n: 0, max: 2, espera: [] } };
async function naFila(f, fn) {
  if (f.n < f.max) f.n++; else await new Promise((r) => f.espera.push(r));
  try { return await fn(); } finally { const p = f.espera.shift(); if (p) p(); else f.n--; }
}
function sondar(file) {
  return new Promise((ok) => {
    execFile("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name,pix_fmt:stream_disposition=attached_pic:stream_tags=alpha_mode:format=duration", "-of", "json", file], { windowsHide: true, timeout: 30000 }, (e, so) => {
      try {
        const j = JSON.parse(so), ss = j.streams || [];
        ok({ v: ss.find((s) => s.codec_type === "video" && !s.disposition?.attached_pic) || null, a: ss.find((s) => s.codec_type === "audio") || null, dur: parseFloat(j.format?.duration) || 0 });
      } catch { ok(null); }
    });
  });
}
function ffmpeg(args, dur, job) {
  return new Promise((ok, falha) => {
    const p = spawn("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-nostdin", "-progress", "pipe:1", ...args], { windowsHide: true });
    let erro = "";
    p.stdout.on("data", (b) => { const m = String(b).match(/out_time_us=(\d+)/g); if (m && dur) job.pct = Math.min(99, Math.round(+m[m.length - 1].split("=")[1] / 1e4 / dur)); });
    p.stderr.on("data", (b) => { erro = (erro + b).slice(-2000); });
    p.on("close", (c) => (c === 0 ? ok() : falha(new Error(erro.trim().split(/\r?\n/).pop() || "ffmpeg " + c))));
    p.on("error", falha);
  });
}
const temAlfa = (v) => /^(yuva|gbrap|rgba|bgra|argb|abgr|ya\d|ayuv)/.test(v.pix_fmt || "") || v.tags?.alpha_mode === "1";
const AUDIO_AAC = ["-c:a", "aac", "-b:a", "192k", "-ac", "2"];
const CABE = "scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))'";
function receita(file, modo, s) {
  if (modo === "imagem") return { ext: ".png", fila: "leve", args: ["-i", file, "-frames:v", "1", "-vf", "scale='min(2560,iw)':-1"] };
  if (modo === "quadro") {
    if (!s?.v) return null;
    return { ext: ".png", fila: "leve", args: ["-ss", String(Math.min(1, s.dur / 3).toFixed(2)), "-i", file, "-map", "0:v:0", "-frames:v", "1", "-vf", "scale='min(640,iw)':-1"] };
  }
  if (!s || (!s.v && !s.a)) return null;
  if (!s.v) return { ext: ".m4a", fila: "leve", args: ["-i", file, "-vn", ...AUDIO_AAC, "-movflags", "+faststart"] };
  const audio = (cod) => (s.a ? ["-map", "0:a:0", ...cod] : ["-an"]);
  if (temAlfa(s.v)) {
    const dec = { vp9: ["-c:v", "libvpx-vp9"], vp8: ["-c:v", "libvpx"] }[s.v.codec_name] || [];
    return { ext: ".webm", fila: "pesada", args: [...dec, "-i", file, "-map", "0:v:0", "-vf", "format=gbrap," + CABE + ":out_color_matrix=bt709:out_range=tv,format=yuva420p",
      "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-auto-alt-ref", "0", "-deadline", "realtime", "-cpu-used", "8", "-row-mt", "1", "-b:v", "2500k", "-g", "30",
      "-colorspace", "bt709", "-color_range", "tv", ...audio(["-c:a", "libopus", "-b:a", "128k", "-ac", "2"])] };
  }
  // H.264 comum só muda de caixa (segundos, sem perder qualidade); o resto vira H.264 leve
  if (s.v.codec_name === "h264" && /^yuvj?420p$/.test(s.v.pix_fmt || "")) return { ext: ".mp4", fila: "leve", args: ["-i", file, "-map", "0:v:0", "-c:v", "copy", ...audio(AUDIO_AAC), "-movflags", "+faststart"] };
  return { ext: ".mp4", fila: "pesada", args: ["-i", file, "-map", "0:v:0", "-vf", CABE + ",crop=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-g", "30", ...audio(AUDIO_AAC), "-movflags", "+faststart"] };
}
function limpar() {
  try {
    for (const n of fs.readdirSync(PASTA)) { const p = path.join(PASTA, n); try { if (Date.now() - fs.statSync(p).mtimeMs > DIAS * 86400000) fs.unlinkSync(p); } catch {} }
  } catch {}
}
function pronta(chave) {
  for (const ext of [".mp4", ".webm", ".m4a", ".png"]) {
    const f = path.join(PASTA, chave + ext);
    try { if (fs.statSync(f).size > 0) return f; } catch {}
  }
  return null;
}
// estado da cópia de um arquivo; o primeiro pedido começa a conversão e os seguintes acompanham
function pedir(file, modo) {
  if (!["tocar", "quadro", "imagem"].includes(modo)) return { estado: "nao" };
  let st; try { st = fs.statSync(file); } catch { return { estado: "nao" }; }
  const chave = crypto.createHash("sha1").update(`${path.resolve(file).toLowerCase()}|${st.size}|${Math.round(st.mtimeMs)}|${modo}|v1`).digest("hex").slice(0, 24);
  const f = pronta(chave);
  if (f) { try { fs.utimesSync(f, new Date(), new Date()); } catch {} return { estado: "pronto", url: "/api/tocavel/arquivo/" + chave }; }
  let job = jobs.get(chave);
  if (job) return job.erro ? { estado: "erro", erro: job.erro } : { estado: "convertendo", pct: job.pct };
  jobs.set(chave, (job = { pct: 0, erro: null }));
  (async () => {
    fs.mkdirSync(PASTA, { recursive: true }); limpar();
    const s = await naFila(filas.leve, () => sondar(file));
    const r = receita(file, modo, s);
    if (!r) throw new Error("o arquivo não tem vídeo nem áudio que dê para ler");
    const fin = path.join(PASTA, chave + r.ext), tmp = path.join(PASTA, ".novo-" + chave + r.ext);
    try {
      try { await naFila(filas[r.fila], () => ffmpeg([...r.args, tmp], modo === "tocar" ? s?.dur : 0, job)); }
      catch (e) {
        // PSD, AI, EPS e PDF que o ffmpeg não lê: a prévia que as Marcas já usam
        const p = modo === "imagem" ? await previa(file).catch(() => null) : null;
        if (!p) throw e;
        fs.copyFileSync(p, tmp);
      }
      fs.renameSync(tmp, fin);
    } finally { fs.rmSync(tmp, { force: true }); }
  })().then(() => jobs.delete(chave), (e) => {
    job.erro = String(e && e.message || e).slice(0, 300);
    setTimeout(() => jobs.delete(chave), 60000).unref();
  });
  return { estado: "convertendo", pct: 0 };
}
const arquivo = (chave) => (/^[a-f0-9]{24}$/.test(String(chave)) ? pronta(chave) : null);

module.exports = { pedir, arquivo };
