// EditClau - Criado por Mateus Silva, 2026
// Estabiliza um trecho tremido da gravação com o Warp Stabilizer do EffectCraft portátil (tudo local,
// sem créditos) e entrega um MP4 novo do trecho, já com o som original, para entrar no lugar da
// filmagem tremida na composição. O vídeo original não é tocado.
//
// ATENÇÃO (regra da equipe): o resultado é uma filmagem nova (com zoom para esconder as bordas), ou
// seja, mexe na gravação. Só use com a exceção do editor; veja regras/estabilizar.md.
//
// Uso:
//   node estabilizar.js "<vídeo>" --saida "<arquivo.mp4>" [--inicio 2] [--duracao 4] [--largura 1080]
//        [--suavidade 50] [--parado] [--metodo warp|perspectiva|posicao|rotacao] [--zoom-max 150]
//        [--sem-comparar] [--manter] [--json]
//
//   --suavidade   0 a 200 (padrão 50): quanto do movimento da câmera é alisado. Mais alto = mais liso,
//                 mais zoom.
//   --parado      tira todo o movimento da câmera (como tripé). Pede mais zoom.
//   --metodo      warp (padrão, Subspace Warp), perspectiva, rotacao (posição, escala e rotação) ou
//                 posicao. Se a imagem "ondular" (pessoa entortando), use perspectiva ou rotacao.
//   --zoom-max    maior zoom automático aceito, em % (padrão 150).
//   --largura     largura do MP4 (padrão: a da gravação).
//
// Grava "<saída>.mp4" (H.264 com o áudio do trecho) e, se não houver --sem-comparar,
// "<saída>.comparar.mp4" (antes e depois lado a lado, pequeno, para conferir).
// Antivírus: só chama effectcraft-cli.exe, ffmpeg e ffprobe direto (spawn, sem shell).
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const FERR = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "EditClau", "ferramentas");
const MAX_QUADROS = 1800;   // 60 s a 30 fps: mais que isso, faça em partes
const ZOOM_AVISO = 125;     // acima disso o enquadramento aperta bastante
const METODOS = { posicao: 0, rotacao: 1, perspectiva: 2, warp: 3 };

// ---------- argumentos
const argv = process.argv.slice(2);
const opt = { suavidade: 50, metodo: "warp", "zoom-max": 150 };
const soltos = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) { soltos.push(a); continue; }
  const k = a.slice(2);
  if (["json", "manter", "parado", "sem-comparar"].includes(k)) opt[k] = true;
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
const suavidade = Math.max(0, Math.min(200, Number(opt.suavidade)));
if (!Number.isFinite(suavidade)) falhar("--suavidade precisa ser um número de 0 a 200");
const metodo = METODOS[String(opt.metodo).toLowerCase()];
if (metodo == null) falhar("--metodo precisa ser warp, perspectiva, rotacao ou posicao");
const zoomMax = Math.max(100, Math.min(300, Number(opt["zoom-max"]) || 150));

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
  const r = rodar("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height,r_frame_rate:format=duration", "-of", "json", arq]);
  try {
    const j = JSON.parse(r.stdout), s = j.streams.find((x) => x.codec_type === "video");
    const [a, b] = String(s.r_frame_rate).split("/").map(Number);
    return { w: s.width, h: s.height, fps: b ? a / b : a, dur: Number(j.format.duration), audio: j.streams.some((x) => x.codec_type === "audio") };
  } catch { falhar("não consegui ler o vídeo com o ffprobe: " + arq); }
}

function main() {
  const t0 = Date.now();
  const info = sondar(fonte);
  const inicio = Math.max(0, Number(opt.inicio) || 0);
  const duracao = Math.min(Number(opt.duracao) || info.dur - inicio, info.dur - inicio);
  if (!(duracao > 0)) falhar(`trecho vazio: o vídeo tem ${info.dur.toFixed(2)} s`);
  const fps = Math.round(info.fps * 1000) / 1000;
  const total = Math.round(duracao * fps);
  if (total > MAX_QUADROS) falhar(`trecho longo demais: ${total} quadros (máximo ${MAX_QUADROS}). Faça em partes com --inicio/--duracao.`);
  const largura = Math.round(Number(opt.largura) / 2) * 2 || info.w;
  const altura = Math.round((info.h * largura) / info.w / 2) * 2;

  fs.mkdirSync(path.dirname(saida), { recursive: true });
  const tmp = fs.mkdtempSync(path.join(path.dirname(saida), ".estabilizar-tmp-"));
  process.on("exit", () => { if (!opt.manter) try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} });

  // 1) trecho (o original não é tocado); áudio à parte, sem reprocessar
  log(`Trecho: ${inicio.toFixed(2)} s → ${(inicio + duracao).toFixed(2)} s (${total} quadros a ${fps} fps), ${largura}×${altura}`);
  const trecho = path.join(tmp, "trecho.mp4");
  let r = rodar("ffmpeg", ["-v", "error", "-y", "-ss", String(inicio), "-i", fonte, "-t", String(duracao), "-an", "-vf", `scale=${largura}:${altura}`, "-r", String(fps), "-c:v", "libx264", "-crf", "12", "-preset", "fast", "-pix_fmt", "yuv420p", trecho]);
  if (r.status !== 0) falhar("ffmpeg não conseguiu cortar o trecho", { stderr: r.stderr.slice(-600) });

  // 2) Warp Stabilizer + render na MESMA execução: ao salvar o projeto e renderizar depois, a análise
  // se perde e o vídeo sai igual ao tremido (testado no EffectCraft 0.25.1)
  log(`Estabilizando (suavidade ${suavidade}${opt.parado ? ", sem movimento" : ""}, método ${opt.metodo})…`);
  const tE = Date.now();
  const estab = path.join(tmp, "estab.mp4");
  const ef = "effects/#1";
  const ajustes = [
    { command: "prop.set", params: { layer: 1, path: `${ef}/stabilization/smoothness`, value: suavidade } },
    { command: "prop.set", params: { layer: 1, path: `${ef}/stabilization/result`, value: opt.parado ? 1 : 0 } },
    { command: "prop.set", params: { layer: 1, path: `${ef}/borders/autoScale/maximumScale`, value: zoomMax } },
  ];
  if (metodo !== 3) {
    ajustes.push({ command: "prop.set", params: { layer: 1, path: `${ef}/stabilization/method`, value: metodo } });
    ajustes.push({ command: "warp.analyze", params: { layer: 1, wait: true } });
  }
  const passos = [
    { command: "file.import", params: { paths: [trecho], newComp: true } },
    { command: "track.warpStabilizer", params: { layer: 1, wait: true } },
    ...ajustes,
    { command: "warp.status", params: { layer: 1 } },
    { command: "renderQueue.add", params: { format: "h264", output: estab, audio: "off", bitrate: Math.round(Math.max(20000, (largura * altura * fps) / 2500)) } },
    { command: "renderQueue.render", params: { wait: true } },
  ];
  fs.writeFileSync(path.join(tmp, "passos.json"), JSON.stringify(passos));
  r = rodar(CLI, ["--empty", "run", "--commands", path.join(tmp, "passos.json"), "--json"], { cwd: tmp });
  fs.writeFileSync(path.join(tmp, "effectcraft.log"), (r.stdout || "") + "\n---\n" + (r.stderr || ""));
  let status = null;
  // sem --save-as o CLI devolve a lista de passos direto; com ele, {result: [...]}
  try { const j = JSON.parse(r.stdout); status = (Array.isArray(j) ? j : j.result).find((x) => x.command === "warp.status").result; } catch {}
  if (r.status !== 0 || !fs.existsSync(estab)) {
    const txt = (r.stderr || "") + (r.stdout || "");
    const memoria = /memory|mem[oó]ria|alloc/i.test(txt);
    falhar(memoria ? "o EffectCraft ficou sem memória: feche outros programas ou use --largura menor / trecho mais curto" : "o EffectCraft não conseguiu estabilizar", { stderr: (r.stderr || "").slice(-800), stdout: (r.stdout || "").slice(-800) });
  }
  const segE = (Date.now() - tE) / 1000;
  const zoom = status && Number.isFinite(status.autoScale) ? status.autoScale : null;

  // 3) MP4 final: vídeo estabilizado + áudio original do trecho
  const args = ["-v", "error", "-y", "-i", estab];
  if (info.audio) args.push("-ss", String(inicio), "-t", String(duracao), "-i", fonte, "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "256k", "-shortest");
  args.push("-c:v", "copy", "-movflags", "+faststart", saida);
  r = rodar("ffmpeg", args);
  if (r.status !== 0) falhar("ffmpeg não conseguiu gravar o MP4 final", { stderr: r.stderr.slice(-600) });

  // 4) avisos
  const avisos = [];
  if (zoom != null && zoom >= zoomMax - 0.5) avisos.push(`o zoom bateu no limite (${zoomMax}%): pode sobrar borda preta ou tremor; tente --suavidade menor, sem --parado ou trecho mais curto`);
  else if (zoom != null && zoom > ZOOM_AVISO) avisos.push(`zoom de ${zoom.toFixed(0)}%: o enquadramento fica bem mais justo e a imagem perde nitidez; confira se nada importante saiu do quadro`);
  if (status && Number.isFinite(status.validFraction) && status.validFraction < 0.7) avisos.push(`só ${(status.validFraction * 100).toFixed(0)}% do quadro ficou com imagem válida antes do zoom: movimento forte demais para este trecho`);
  if (status && status.banner) avisos.push("o estabilizador avisou: " + status.banner);
  const out = sondar(saida);
  if (Math.abs(out.dur - duracao) > 2 / fps) avisos.push(`o MP4 tem ${out.dur.toFixed(2)} s e o trecho tem ${duracao.toFixed(2)} s`);

  // 5) comparação lado a lado (pequena)
  let comparar = null;
  if (!opt["sem-comparar"]) {
    comparar = base + ".comparar.mp4";
    const h = 640, rot = (t) => `drawtext=text='${t}':x=12:y=12:fontsize=26:fontcolor=white:box=1:boxcolor=black@0.6:fontfile='C\\:/Windows/Fonts/arial.ttf'`;
    r = rodar("ffmpeg", ["-v", "error", "-y", "-i", trecho, "-i", saida, "-filter_complex", `[0:v]scale=-2:${h},${rot("Antes")}[a];[1:v]scale=-2:${h},${rot("Depois")}[b];[a][b]hstack`, "-an", "-c:v", "libx264", "-crf", "24", "-preset", "fast", "-pix_fmt", "yuv420p", comparar]);
    if (r.status !== 0) { avisos.push("não consegui gravar a comparação: " + (r.stderr || "").slice(-200)); comparar = null; }
  }

  const res = {
    ok: true, fonte, saida, inicio: +inicio.toFixed(3), duracao: +duracao.toFixed(3), fps, largura, altura,
    suavidade, parado: !!opt.parado, metodo: opt.metodo, zoom: zoom == null ? null : +zoom.toFixed(1),
    areaValida: status && Number.isFinite(status.validFraction) ? +status.validFraction.toFixed(3) : null,
    audio: info.audio, avisos, comparar,
    segundos: { estabilizar: +segE.toFixed(1), total: +((Date.now() - t0) / 1000).toFixed(1) },
    criado: new Date().toISOString(),
  };
  fs.writeFileSync(base + ".json", JSON.stringify(res, null, 2));
  if (comoJson) { console.log(JSON.stringify(res)); return; }
  log(`  pronto em ${segE.toFixed(0)} s · zoom ${zoom == null ? "?" : zoom.toFixed(0) + "%"}${info.audio ? " · com o áudio original" : " · sem áudio na origem"}`);
  for (const a of avisos) log("  AVISO: " + a);
  log(`Vídeo estabilizado: ${saida}`);
  if (comparar) log(`Confira: ${comparar} (antes e depois lado a lado)`);
}

try { main(); } catch (e) { falhar(e.message); }
