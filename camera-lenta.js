// EditClau - Criado por Mateus Silva, 2026
// Câmera lenta suave de um trecho da gravação: o EffectCraft portátil (Pixel Motion, fluxo óptico)
// inventa os quadros que faltam em vez de repetir, e o resultado sai como um MP4 novo do trecho para
// entrar na composição. Tudo local, sem créditos. O vídeo original não é tocado e a cor não muda.
//
// Uso:
//   node camera-lenta.js "<vídeo>" --saida "<arquivo.mp4>" --inicio 4 --duracao 1.5 [--velocidade 25]
//        [--mistura] [--largura 1080] [--sem-comparar] [--manter] [--json]
//
//   --velocidade  % da velocidade original, de 5 a 99 (padrão 25 = 4 vezes mais lento). O MP4 dura
//                 duracao × 100 / velocidade.
//   --mistura     em vez de inventar quadros, mistura os vizinhos (Frame Mix): fica com "rastro", mas
//                 não deforma; use se o Pixel Motion derreter algo (mão na frente do rosto, objeto fino).
//   --largura     largura do MP4 (padrão: a da gravação).
//
// Sai sem som (câmera lenta pede trilha ou SFX próprios). Grava "<saída>.mp4", "<saída>.json" e, sem
// --sem-comparar, "<saída>.comparar.mp4" (quadro repetido × câmera lenta suave, lado a lado).
// Antivírus: só chama effectcraft-cli.exe, ffmpeg e ffprobe direto (spawn, sem shell).
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const FERR = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "EditClau", "ferramentas");
const MAX_SAIDA = 3600;   // quadros do MP4 final (2 min a 30 fps)

// ---------- argumentos
const argv = process.argv.slice(2);
const opt = { velocidade: 25 };
const soltos = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) { soltos.push(a); continue; }
  const k = a.slice(2);
  if (["json", "manter", "mistura", "sem-comparar"].includes(k)) opt[k] = true;
  else opt[k] = argv[++i];
}
const comoJson = !!opt.json;
const log = (...m) => { if (!comoJson) console.log(...m); };
function falhar(msg, extra) {
  if (comoJson) console.log(JSON.stringify({ ok: false, erro: msg, ...extra }));
  else console.error("ERRO: " + msg);
  process.exit(1);
}

const fonte = soltos[0] && path.resolve(soltos[0]);
if (!fonte || !fs.existsSync(fonte)) falhar("informe o vídeo de origem (arquivo não encontrado: " + (soltos[0] || "nenhum") + ")");
if (!opt.saida) falhar("informe --saida \"<arquivo.mp4>\"");
const saida = path.resolve(/\.mp4$/i.test(opt.saida) ? opt.saida : opt.saida + ".mp4");
if (saida.toLowerCase() === fonte.toLowerCase()) falhar("--saida não pode ser o próprio vídeo de origem");
const base = saida.replace(/\.mp4$/i, "");
const vel = Number(opt.velocidade);
if (!(vel >= 5 && vel < 100)) falhar("--velocidade precisa ser um número de 5 a 99 (% da velocidade original)");
if (opt.duracao == null) falhar("informe --duracao (segundos do trecho original que vão ficar lentos)");

// ---------- ferramentas
const CLI = [process.env.EFFECTCRAFT_CLI, path.join(FERR, "effectcraft", "effectcraft-cli.exe")].filter(Boolean).find((c) => fs.existsSync(c));
if (!CLI) falhar(`EffectCraft não encontrado em ${path.join(FERR, "effectcraft")}. Veja regras/recorte.md → "Instalar num PC".`);
function rodar(cmd, args, { cwd } = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw new Error(`${path.basename(cmd)}: ${r.error.message}`);
  return r;
}
for (const t of ["ffmpeg", "ffprobe"]) if (spawnSync(t, ["-version"], { windowsHide: true }).error) falhar(`${t} não encontrado no PATH`);

function sondar(arq) {
  const r = rodar("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate,nb_frames:format=duration", "-of", "json", arq]);
  try {
    const j = JSON.parse(r.stdout), s = j.streams[0];
    const [a, b] = String(s.r_frame_rate).split("/").map(Number);
    return { w: s.width, h: s.height, fps: b ? a / b : a, dur: Number(j.format.duration), quadros: Number(s.nb_frames) || null };
  } catch { falhar("não consegui ler o vídeo com o ffprobe: " + arq); }
}

// quantos quadros são iguais ao anterior (câmera lenta "engasgando")
function repetidos(arq) {
  const r = rodar("ffmpeg", ["-v", "error", "-i", arq, "-vf", "scale=320:-2,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-", "-an", "-f", "null", "-"]);
  const v = ((r.stdout || "") + (r.stderr || "")).match(/YAVG=[0-9.]+/g) || [];
  return { iguais: v.filter((x) => Number(x.slice(5)) < 0.3).length, total: v.length };
}

function main() {
  const t0 = Date.now();
  const info = sondar(fonte);
  const inicio = Math.max(0, Number(opt.inicio) || 0);
  const duracao = Math.min(Number(opt.duracao), info.dur - inicio);
  if (!(duracao > 0)) falhar(`trecho vazio: o vídeo tem ${info.dur.toFixed(2)} s`);
  const fps = Math.round(info.fps * 1000) / 1000;
  const durSaida = (duracao * 100) / vel;
  const quadrosSaida = Math.round(durSaida * fps);
  if (quadrosSaida > MAX_SAIDA) falhar(`o MP4 teria ${quadrosSaida} quadros (máximo ${MAX_SAIDA}). Use um trecho mais curto ou velocidade maior.`);
  const largura = Math.round(Number(opt.largura) / 2) * 2 || info.w;
  const altura = Math.round((info.h * largura) / info.w / 2) * 2;

  fs.mkdirSync(path.dirname(saida), { recursive: true });
  const tmp = fs.mkdtempSync(path.join(path.dirname(saida), ".lenta-tmp-"));
  process.on("exit", () => { if (!opt.manter) try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} });

  // 1) trecho (o original não é tocado)
  log(`Trecho: ${inicio.toFixed(2)} s → ${(inicio + duracao).toFixed(2)} s a ${vel}% → ${durSaida.toFixed(2)} s (${quadrosSaida} quadros a ${fps} fps), ${largura}×${altura}`);
  const trecho = path.join(tmp, "trecho.mp4");
  let r = rodar("ffmpeg", ["-v", "error", "-y", "-ss", String(inicio), "-i", fonte, "-t", String(duracao), "-an", "-vf", `scale=${largura}:${altura}`, "-r", String(fps), "-c:v", "libx264", "-crf", "12", "-preset", "fast", "-pix_fmt", "yuv420p", trecho]);
  if (r.status !== 0) falhar("ffmpeg não conseguiu cortar o trecho", { stderr: r.stderr.slice(-600) });

  // 2) EffectCraft: esticar a camada, ligar o Frame Blending e renderizar (tudo numa execução)
  const modo = opt.mistura ? "frameMix" : "pixelMotion";
  log(`Câmera lenta (${opt.mistura ? "mistura de quadros" : "Pixel Motion"})…`);
  const tE = Date.now();
  const lento = path.join(tmp, "lento.mp4");
  const passos = [
    { command: "file.import", params: { paths: [trecho], newComp: true } },
    { command: "layer.timeStretch", params: { layers: [1], percent: +(10000 / vel).toFixed(4) } },
    { command: "comp.settings", params: { duration: +durSaida.toFixed(4) } },
    { command: "layer.frameBlending", params: { layers: [1], mode: modo } },
    { command: "renderQueue.add", params: { format: "h264", output: lento, audio: "off", bitrate: Math.round(Math.max(20000, (largura * altura * fps) / 2500)) } },
    { command: "renderQueue.render", params: { wait: true } },
  ];
  fs.writeFileSync(path.join(tmp, "passos.json"), JSON.stringify(passos));
  r = rodar(CLI, ["--empty", "run", "--commands", path.join(tmp, "passos.json"), "--json"], { cwd: tmp });
  fs.writeFileSync(path.join(tmp, "effectcraft.log"), (r.stdout || "") + "\n---\n" + (r.stderr || ""));
  if (r.status !== 0 || !fs.existsSync(lento)) {
    const txt = (r.stderr || "") + (r.stdout || "");
    falhar(/memory|mem[oó]ria|alloc/i.test(txt) ? "o EffectCraft ficou sem memória: feche outros programas ou use --largura menor / trecho mais curto" : "o EffectCraft não conseguiu gerar a câmera lenta", { stderr: (r.stderr || "").slice(-800), stdout: (r.stdout || "").slice(-800) });
  }
  const segE = (Date.now() - tE) / 1000;

  // 3) MP4 final (só remux, com faststart)
  r = rodar("ffmpeg", ["-v", "error", "-y", "-i", lento, "-c:v", "copy", "-an", "-movflags", "+faststart", saida]);
  if (r.status !== 0) falhar("ffmpeg não conseguiu gravar o MP4 final", { stderr: r.stderr.slice(-600) });

  // 4) conferência
  const avisos = [];
  const out = sondar(saida);
  if (Math.abs(out.dur - durSaida) > 2 / fps) avisos.push(`o MP4 tem ${out.dur.toFixed(2)} s e deveria ter ${durSaida.toFixed(2)} s`);
  const rep = repetidos(saida);
  if (!opt.mistura && rep.total && rep.iguais / rep.total > 0.25) avisos.push(`${rep.iguais} de ${rep.total} quadros iguais ao anterior: o Pixel Motion pode não ter funcionado (ou o trecho tem pouca mudança)`);

  let comparar = null;
  if (!opt["sem-comparar"]) {
    comparar = base + ".comparar.mp4";
    const h = 640, rot = (t) => `drawtext=text='${t}':x=12:y=12:fontsize=24:fontcolor=white:box=1:boxcolor=black@0.6:fontfile='C\\:/Windows/Fonts/arial.ttf'`;
    r = rodar("ffmpeg", ["-v", "error", "-y", "-i", trecho, "-i", saida, "-filter_complex",
      `[0:v]setpts=PTS*${100 / vel},fps=${fps},scale=-2:${h},${rot("Quadro repetido")}[a];[1:v]scale=-2:${h},${rot(opt.mistura ? "Mistura" : "Pixel Motion")}[b];[a][b]hstack=shortest=1`,
      "-an", "-c:v", "libx264", "-crf", "24", "-preset", "fast", "-pix_fmt", "yuv420p", comparar]);
    if (r.status !== 0) { avisos.push("não consegui gravar a comparação: " + (r.stderr || "").slice(-200)); comparar = null; }
  }

  const res = {
    ok: true, fonte, saida, inicio: +inicio.toFixed(3), duracao: +duracao.toFixed(3), velocidade: vel,
    duracaoSaida: +out.dur.toFixed(3), fps, largura, altura, modo, quadrosIguais: rep.iguais, quadros: rep.total,
    avisos, comparar, segundos: { camaraLenta: +segE.toFixed(1), total: +((Date.now() - t0) / 1000).toFixed(1) },
    criado: new Date().toISOString(),
  };
  fs.writeFileSync(base + ".json", JSON.stringify(res, null, 2));
  if (comoJson) { console.log(JSON.stringify(res)); return; }
  log(`  pronto em ${segE.toFixed(0)} s · ${out.dur.toFixed(2)} s de vídeo · ${rep.iguais} de ${rep.total} quadros repetidos`);
  for (const a of avisos) log("  AVISO: " + a);
  log(`Câmera lenta: ${saida} (sem som)`);
  if (comparar) log(`Confira: ${comparar} (procure mão, braço ou borda "derretendo" nos quadros inventados)`);
}

try { main(); } catch (e) { falhar(e.message); }
