// EditClau - Criado por Mateus Silva, 2026
// Render de reserva SEM o programa do HyperFrames (22/12/2026). Só para quando o "npx hyperframes" estiver barrado (ex.: o
// antivírus acusando o hyperframes.mjs, como em 21–22/12/2026). Não substitui o exportar-mp4.js nem é chamado por nenhum botão:
// quem roda é o Claude, a pedido do editor. Regra: regras/versao-final.md, "Sem o HyperFrames".
//
// Como funciona: a janela do EditClau (o electron.exe das ferramentas) abre o projeto escondida, com o runtime de
// vendor/hyperframes (o mesmo da revisão ao vivo), e desenha quadro a quadro (render-janela/janela/main.js); o ffmpeg codifica.
// Os vídeos que o navegador não toca (CineForm, ProRes…) e as cópias leves de assets/previa/ viram cópias para o navegador
// feitas a partir dos puros (cortes, cenas ou material; com cor, as de assets/cor/), num cache fora do projeto. O som é mixado
// pelas tags <audio>/<video> com a mesma conta do mixar() do exportar.js e passa por um limitador (pico ~ -2 dBTP).
// Nada do projeto é alterado: as trocas são feitas pelo servidor local da janela, não no HTML.
//
// Uso: node render-janela.js "<pasta do projeto>" ["<pasta de entrega>"] [--saida <arquivo.mp4>] [--de <s>] [--ate <s>]
//                            [--partes <n>] [--conferir <t1,t2,…>]
//   sem pasta de entrega nem --saida: grava na pasta de entrega do projeto (pastaEntrega), com o nome do projeto; o de mesmo nome
//   vira "-v1", "-v2"… (nada é apagado). --conferir só tira PNGs desses tempos (em segundos) e para.
// Testado num projeto de aula (3:17, 1920×1080): 5 918 quadros em ~5 min com 3 partes; Kaspersky não acusou.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto");
const { spawn, spawnSync } = require("child_process");
const { attr, num, arvore, pastaEntrega } = require("./faixas-core");

const args = process.argv.slice(2);
const opc = (n) => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : null; };
const posicionais = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
const dir = path.resolve(posicionais[0] || "").replace(/[\\/]+$/, "");
if (!posicionais[0] || !fs.existsSync(path.join(dir, "index.html"))) {
  console.error('Uso: node render-janela.js "<pasta do projeto>" ["<pasta de entrega>"] [--saida x.mp4] [--de s] [--ate s] [--partes n] [--conferir t1,t2]');
  process.exit(2);
}
const APP = __dirname;
const FERR = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "EditClau", "ferramentas");
const ELECTRON = path.join(FERR, "janela", "electron.exe");
const RUNTIME = path.join(APP, "vendor", "hyperframes", "hyperframe.runtime.iife.js");
const CACHE = path.join(process.env.LOCALAPPDATA || os.tmpdir(), "EditClau", "render-janela");
const falhar = (m) => { console.error("✗ " + m); process.exit(1); };
if (!fs.existsSync(ELECTRON)) falhar("a janela do EditClau não está instalada (" + ELECTRON + ")");
if (!fs.existsSync(RUNTIME)) falhar("falta o runtime em vendor/hyperframes");
const sh = (cmd, a, o = {}) => spawnSync(cmd, a, { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 26, ...o });
if (sh("ffmpeg", ["-version"]).status !== 0) falhar("o ffmpeg não está no PATH");

// ------------------------------------------------------------ projeto
const ler = (f) => fs.readFileSync(f, "utf8");
const index = ler(path.join(dir, "index.html"));
const raizTag = (index.match(/<[^>]*data-composition-id="main"[^>]*>/) || index.match(/<[^>]*id="root"[^>]*>/) || [""])[0];
const W = Math.round(num(attr(raizTag, "data-width"), 1920)), H = Math.round(num(attr(raizTag, "data-height"), 1080));
const FPS = Math.round(num(attr(raizTag, "data-fps"), 30)) || 30;
const DUR = num(attr(raizTag, "data-duration"), 0);
if (!(DUR > 0)) falhar("não achei a duração (data-duration) da composição principal");
const htmls = ["index.html", ...(fs.existsSync(path.join(dir, "compositions")) ? fs.readdirSync(path.join(dir, "compositions")).filter((f) => /\.html$/i.test(f) && !/^_exp_/.test(f)).map((f) => "compositions/" + f) : [])];
const chave = (src) => src.replace(/\\/g, "/").replace(/^\.\//, "");
const avisos = [];

// cópias leves → puros (a mesma busca do exportar-mp4.js)
const EXT_VIDEO = [".mp4", ".mov", ".mxf", ".mts", ".m4v", ".mkv"];
const UPSCALE = (() => {
  for (const d of [dir, path.dirname(dir), path.dirname(path.dirname(dir))]) {
    try { const m = JSON.parse(ler(path.join(d, "MONTAGEM.json"))); if (m?.decupagem?.upscale) return { base: d, mapa: m.decupagem.upscale }; } catch {}
  }
  return { base: dir, mapa: {} };
})();
const viaUpscale = (rel) => {
  const abs = path.resolve(dir, rel), k = path.relative(UPSCALE.base, abs).replace(/\\/g, "/"), u = UPSCALE.mapa[k];
  if (!u?.ok || !u.arq) return null;
  const f = path.resolve(UPSCALE.base, u.arq);
  return fs.existsSync(f) ? path.relative(dir, f).replace(/\\/g, "/") : null;
};
function fontePura(rel) {
  const partes = chave(rel).split("/"), i = partes.map((x) => x.toLowerCase()).lastIndexOf("previa");
  if (i < 0) return viaUpscale(rel) || rel;
  const base = partes.slice(i + 1).join("/"), semExt = base.replace(/\.[^./]+$/, "");
  for (const pasta of ["cortes", "cenas", "material"]) for (const ext of [path.extname(base), ...EXT_VIDEO]) for (const e of [ext, ext.toUpperCase()]) {
    const cand = [...partes.slice(0, i), pasta, semExt + e].join("/");
    if (fs.existsSync(path.resolve(dir, cand))) return viaUpscale(cand) || cand;
  }
  return null;
}
// com cor (COR.json ou <video data-lut>): só serve a cópia tratada de assets/cor/; sem ela, para e diz como fazer
const temCor = fs.existsSync(path.join(dir, "COR.json"));
function fonteComCor(src, tag) {
  const nome = path.basename(chave(src)).replace(/\.[^.]+$/, "");
  const partes = chave(src).split("/"), i = partes.map((x) => x.toLowerCase()).findLastIndex((x) => ["previa", "cortes", "cenas", "material"].includes(x));
  const cand = [...(i >= 0 ? partes.slice(0, i) : ["assets"]), "cor", nome + ".mp4"].join("/");
  if (fs.existsSync(path.resolve(dir, cand))) return cand;
  if (attr(tag, "data-lut") || (temCor && i >= 0)) return false;
  return null;
}

function sondar(f) {
  const r = sh("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name,pix_fmt,width,height:stream_tags=alpha_mode:format=duration", "-of", "json", f]);
  try {
    const j = JSON.parse(r.stdout), v = (j.streams || []).find((s) => s.codec_type === "video");
    if (!v) return null;
    return { codec: v.codec_name, alfa: /a/.test(v.pix_fmt || "") && !/^(gray)/.test(v.pix_fmt || "") || v.tags?.alpha_mode === "1", w: v.width, h: v.height, dur: +j.format?.duration || 0 };
  } catch { return null; }
}

// ------------------------------------------------------------ vídeos: o que o navegador vai tocar
const RE_VIDEO = /<video\b[^>]*>/gi;
const fontes = new Map(); // src (como no HTML) → arquivo de origem relativo ao projeto
for (const rel of htmls) {
  for (const m of ler(path.join(dir, rel)).matchAll(RE_VIDEO)) {
    const tag = m[0], src = attr(tag, "src");
    if (!src || /^(https?:|data:|blob:)/i.test(src) || fontes.has(chave(src))) continue;
    let origem = null;
    const cor = temCor || attr(tag, "data-lut") ? fonteComCor(src, tag) : null;
    if (cor === false) falhar(`o projeto tem cor e falta a cópia tratada de ${path.basename(src)}: rode antes  node "${path.join(APP, "exportar-mp4.js")}" "${dir}" --so-cor`);
    if (cor) origem = cor;
    else if (/(^|\/)previa\//i.test(chave(src)) || viaUpscale(src)) {
      origem = fontePura(src);
      if (!origem) { avisos.push(`sem arquivo puro, saiu da cópia leve: ${path.basename(src)}`); origem = chave(src); }
    } else origem = chave(src);
    fontes.set(chave(src), origem);
  }
}

// cópia para o navegador: H.264 (sem transparência) ou VP9 com alfa, na taxa do projeto e com quadro-chave a cada 15
// (o render pula de quadro em quadro). Fica no cache e é reaproveitada enquanto o arquivo de origem não mudar.
fs.mkdirSync(path.join(CACHE, "copias"), { recursive: true });
try { for (const f of fs.readdirSync(path.join(CACHE, "copias"))) { const p = path.join(CACHE, "copias", f); if (Date.now() - fs.statSync(p).mtimeMs > 3 * 864e5) fs.rmSync(p, { force: true }); } } catch {}
const NAVEGADOR = new Set(["h264", "vp8", "vp9", "av1"]);
const trocas = {}, aFazer = [];
for (const [src, origem] of fontes) {
  const abs = path.resolve(dir, origem);
  if (!fs.existsSync(abs)) { avisos.push(`arquivo não existe: ${origem}`); continue; }
  const s = sondar(abs);
  if (!s) { avisos.push(`não consegui ler ${origem}`); continue; }
  if (origem === src && NAVEGADOR.has(s.codec) && s.w <= W * 2) continue; // o navegador já toca o próprio arquivo
  const st = fs.statSync(abs);
  const id = crypto.createHash("sha1").update([abs, st.size, st.mtimeMs, FPS, W, H, s.alfa ? "a" : "o"].join("|")).digest("hex").slice(0, 16);
  const destino = path.join(CACHE, "copias", `${id}.${s.alfa ? "webm" : "mp4"}`);
  trocas[src] = destino;
  if (fs.existsSync(destino) && fs.existsSync(destino + ".ok")) { fs.utimesSync(destino, new Date(), new Date()); continue; }
  const escala = s.w > W || s.h > H ? `,scale=${W}:${H}:force_original_aspect_ratio=decrease:force_divisible_by=2` : "";
  const a = s.alfa
    ? ["-vf", `fps=${FPS}${escala},format=yuva420p`, "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "14", "-deadline", "good", "-cpu-used", "5", "-row-mt", "1", "-auto-alt-ref", "0", "-g", "15"]
    : ["-vf", `fps=${FPS}${escala},format=yuv420p`, "-c:v", "libx264", "-preset", "fast", "-crf", "12", "-g", "15", "-bf", "0"];
  aFazer.push({ origem, abs, destino, args: ["-nostdin", "-v", "error", "-y", "-i", abs, ...a, "-an", destino + ".parcial" + (s.alfa ? ".webm" : ".mp4")] });
}

// ------------------------------------------------------------ som (a mesma conta do mixar() do exportar.js)
const sons = [];
function somDe(tag, offset) {
  const src = attr(tag, "src"); if (!src) return;
  if (!/^<audio\b/i.test(tag) && attr(tag, "data-has-audio") !== "true") return;
  if (/\smuted[\s>=]/.test(tag)) return;
  const arq = /(^|\/)previa\//i.test(chave(src)) ? fontePura(src) || chave(src) : chave(src); // som de vídeo: do puro
  sons.push({ src: arq, start: offset + num(attr(tag, "data-start")), dur: attr(tag, "data-duration") != null ? num(attr(tag, "data-duration")) : null,
    mediaStart: num(attr(tag, "data-media-start")), vol: num(attr(tag, "data-volume"), 1), rate: num(attr(tag, "data-playback-rate"), 1),
    fadeIn: num(attr(tag, "data-fade-in")), fadeOut: num(attr(tag, "data-fade-out")) });
}
for (const no of arvore(index)) {
  const host = attr(no.tag, "data-composition-src");
  if (host) {
    const f = path.join(dir, host); if (!fs.existsSync(f)) continue;
    const start = num(attr(no.tag, "data-start"));
    for (const s of arvore(ler(f))) if (s.nome === "audio" || s.nome === "video") somDe(s.tag, start);
    continue;
  }
  if (no.nome === "audio" || no.nome === "video") somDe(no.tag, 0);
}
const sonsOk = sons.filter((s) => s.vol > 0 && fs.existsSync(path.resolve(dir, s.src)) && String(sh("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=index", "-of", "csv=p=0", path.resolve(dir, s.src)]).stdout || "").trim());

// ------------------------------------------------------------ saída
const DE_S = Math.max(0, num(opc("de"), 0)), ATE_S = Math.min(DUR, num(opc("ate"), DUR));
const Q0 = Math.round(DE_S * FPS), Q1 = Math.round(ATE_S * FPS);
const nomeBase = (/^editclau( board| vídeo)?$/i.test(path.basename(dir)) ? path.basename(path.dirname(dir)) : path.basename(dir)).replace(/[\\/:*?"<>|]/g, "-");
const final = opc("saida") ? path.resolve(opc("saida")) : path.join(posicionais[1] ? path.resolve(posicionais[1]) : pastaEntrega(dir), nomeBase + (Q0 || Q1 < Math.round(DUR * FPS) ? ` (${DE_S}-${ATE_S}s)` : "") + ".mp4");
const trabalho = path.join(CACHE, "trabalho-" + process.pid);
fs.mkdirSync(trabalho, { recursive: true });
const limpar = () => { try { fs.rmSync(trabalho, { recursive: true, force: true }); } catch {} };
const cfgF = path.join(trabalho, "config.json");
fs.writeFileSync(cfgF, JSON.stringify({ projeto: dir, runtime: RUNTIME, duracao: DUR, fps: FPS, largura: W, altura: H, trocas, trabalho, crf: 16 }, null, 1));
const JANELA = path.join(APP, "render-janela", "janela");
const rodarJanela = (extra, tag) => new Promise((ok) => {
  const p = spawn(ELECTRON, [JANELA, `--cfg=${cfgF}`, `--tag=${tag}`, ...extra], { windowsHide: true, stdio: "ignore" });
  p.on("error", (e) => ok(-1)); p.on("close", ok);
});
const seg = (ms) => `${Math.round(ms / 1000)} s`;

(async () => {
  const t0 = Date.now();
  console.log(`Render pela janela: ${nomeBase} · ${W}×${H} · ${FPS} fps · ${DE_S}–${ATE_S} s (${Q1 - Q0} quadros)`);
  // 1. cópias para o navegador, em paralelo
  if (aFazer.length) {
    console.log(`Cópias para o navegador: ${aFazer.length} (${aFazer.map((x) => path.basename(x.origem)).join(", ")})`);
    const erros = await Promise.all(aFazer.map((x) => new Promise((ok) => {
      const parcial = x.args[x.args.length - 1];
      const p = spawn("ffmpeg", x.args, { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
      let e = ""; p.stderr.on("data", (d) => (e += d));
      p.on("close", (c) => { if (c === 0) { fs.renameSync(parcial, x.destino); fs.writeFileSync(x.destino + ".ok", x.abs); ok(null); } else ok(`${path.basename(x.origem)}: ${e.trim().slice(-300)}`); });
    })));
    if (erros.some(Boolean)) { limpar(); falhar("cópia para o navegador: " + erros.filter(Boolean).join(" | ")); }
    console.log(`  prontas em ${seg(Date.now() - t0)}`);
  }
  // só conferir alguns tempos
  if (opc("conferir")) {
    const pasta = path.join(path.dirname(final), "_conferir-render-janela");
    const c = await rodarJanela([`--png=${pasta}`, `--so=${opc("conferir")}`, `--log=${path.join(trabalho, "conferir.log")}`], "c");
    if (c === 0) { limpar(); console.log(`PNGs em ${pasta}`); process.exit(0); }
    falhar("a janela não conseguiu tirar os quadros (veja " + path.join(trabalho, "conferir.log") + ")");
  }
  // 2. som
  const som = path.join(trabalho, "som.wav");
  if (sonsOk.length) {
    const ins = [], fc = [];
    sonsOk.forEach((s, i) => {
      ins.push("-i", s.src);
      const f = [`atrim=start=${s.mediaStart}${s.dur != null ? `:duration=${s.dur * s.rate}` : ""}`, "asetpts=PTS-STARTPTS"];
      if (s.rate !== 1) f.push(`atempo=${s.rate}`);
      f.push("aresample=48000", "aformat=channel_layouts=stereo", `volume=${s.vol}`);
      if (s.fadeIn) f.push(`afade=t=in:d=${s.fadeIn}`);
      if (s.fadeOut && s.dur) f.push(`afade=t=out:st=${Math.max(0, s.dur - s.fadeOut)}:d=${s.fadeOut}`);
      const ms = Math.round(s.start * 1000); f.push(`adelay=${ms}|${ms}`);
      fc.push(`[${i}:a]${f.join(",")}[a${i}]`);
    });
    fc.push(`${sonsOk.map((_, i) => `[a${i}]`).join("")}amix=inputs=${sonsOk.length}:normalize=0:dropout_transition=0,apad=whole_dur=${DUR}[o]`);
    const filtro = path.join(trabalho, "som.filtro.txt"); fs.writeFileSync(filtro, fc.join(";\n"));
    // caminhos relativos (cwd = projeto): com 200 sons e caminhos absolutos a linha de comando passa do limite do Windows
    const r = sh("ffmpeg", ["-nostdin", "-v", "error", "-y", ...ins, "-/filter_complex", filtro, "-map", "[o]", "-t", String(DUR), "-c:a", "pcm_s24le", "-ar", "48000", som], { cwd: dir });
    if (r.status !== 0) { limpar(); falhar("mix do som: " + (r.error ? r.error.message : r.stderr.trim().slice(-500))); }
    console.log(`Som: ${sonsOk.length} sons mixados`);
  } else console.log("Som: o projeto não tem som");
  // 3. quadros, em partes paralelas
  const n = Math.max(1, Math.min(+(opc("partes") || Math.min(3, Math.floor(os.cpus().length / 4) || 1)), 6));
  const tam = Math.ceil((Q1 - Q0) / n), partes = [];
  for (let i = 0; i < n; i++) { const a = Q0 + i * tam, b = Math.min(Q1, a + tam); if (b > a) partes.push({ i, a, b, mp4: path.join(trabalho, `parte${i}.mp4`), log: path.join(trabalho, `parte${i}.log`) }); }
  console.log(`Quadros: ${partes.length} parte(s) ao mesmo tempo`);
  const t1 = Date.now();
  const vigia = setInterval(() => {
    let feitos = 0;
    for (const p of partes) { try { const m = [...ler(p.log).matchAll(/quadro (\d+)\//g)].pop(); if (m) feitos += +m[1] - p.a; } catch {} }
    const pct = Math.min(99, Math.round((100 * feitos) / (Q1 - Q0)));
    console.log(`  ${pct}% · ${feitos}/${Q1 - Q0} quadros · ${seg(Date.now() - t1)}`);
  }, 15000);
  const cods = await Promise.all(partes.map((p) => rodarJanela([`--de=${p.a}`, `--ate=${p.b}`, `--saida=${p.mp4}`, `--log=${p.log}`], "p" + p.i)));
  clearInterval(vigia);
  const falhasQ = partes.reduce((s, p) => { try { return s + (+((ler(p.log).match(/falhas (\d+)/) || [])[1] || 0)); } catch { return s; } }, 0);
  if (cods.some((c) => c !== 0) || partes.some((p) => !fs.existsSync(p.mp4))) {
    const ultimo = partes.map((p) => { try { return ler(p.log).trim().split("\n").pop(); } catch { return "sem log"; } }).join(" | ");
    falhar(`a janela não terminou (códigos ${cods.join(", ")}): ${ultimo}  (registro em ${trabalho})`);
  }
  if (falhasQ) avisos.push(`${falhasQ} vídeo(s) sem confirmar o quadro (ver os logs das partes)`);
  console.log(`  100% em ${seg(Date.now() - t1)}`);
  // 4. junta, põe o som e confere
  const lista = path.join(trabalho, "lista.txt");
  fs.writeFileSync(lista, partes.map((p) => `file '${p.mp4.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`).join("\n"));
  const video = path.join(trabalho, "video.mp4");
  let r = sh("ffmpeg", ["-nostdin", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista, "-c", "copy", video]);
  if (r.status !== 0) falhar("juntar as partes: " + r.stderr.trim().slice(-400));
  fs.mkdirSync(path.dirname(final), { recursive: true });
  const tmp = path.join(path.dirname(final), "_" + path.basename(final, ".mp4") + ".janela.tmp.mp4");
  const durSaida = (Q1 - Q0) / FPS;
  const comSom = sonsOk.length ? ["-ss", String(DE_S), "-t", String(durSaida), "-i", som, "-map", "0:v", "-map", "1:a", "-af", "alimiter=limit=0.708:attack=5:release=50:level=0:latency=1", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"] : ["-map", "0:v"];
  r = sh("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", video, ...comSom, "-c:v", "copy", "-t", String(durSaida), "-movflags", "+faststart", tmp]);
  if (r.status !== 0) falhar("pôr o som: " + r.stderr.trim().slice(-400));
  const s = sondar(tmp), d = s?.dur || 0;
  if (!s || s.w !== W || s.h !== H || Math.abs(d - durSaida) > 0.2) falhar(`o arquivo saiu diferente do esperado (${s ? `${s.w}×${s.h}, ${d.toFixed(2)} s` : "sem vídeo"}): ${tmp}`);
  if (fs.existsSync(final)) { let v = 1; while (fs.existsSync(final.replace(/\.mp4$/i, `-v${v}.mp4`))) v++; fs.renameSync(final, final.replace(/\.mp4$/i, `-v${v}.mp4`)); console.log(`O arquivo anterior virou -v${v}`); }
  fs.renameSync(tmp, final);
  let volume = "";
  if (sonsOk.length) { const e = sh("ffmpeg", ["-nostdin", "-v", "info", "-i", final, "-map", "0:a", "-af", "ebur128=peak=true", "-f", "null", "-"]).stderr || ""; const I = (e.match(/I:\s+(-?[\d.]+) LUFS/g) || []).pop(), P = (e.match(/Peak:\s+(-?[\d.]+) dBFS/g) || []).pop(); volume = ` · som ${I ? I.replace(/\s+/g, " ") : "?"}, ${P ? P.replace(/\s+/g, " ") : "?"}`; }
  limpar();
  console.log(`✓ ${final}\n  ${W}×${H} · ${FPS} fps · ${d.toFixed(2)} s${volume} · ${seg(Date.now() - t0)} no total`);
  for (const a of avisos) console.log("⚠ " + a);
})().catch((e) => { limpar(); falhar(e && e.stack || String(e)); });
