// EditClau - Criado por Mateus Silva, 2026
// Rastreia um ponto de um trecho da gravação (rosto, mão, objeto) e entrega o caminho dele quadro a
// quadro em JSON, para um elemento do HyperFrames (etiqueta, seta, ícone, círculo) acompanhar o
// movimento. Usa o rastreador de movimento do EffectCraft portátil (tudo local, sem créditos) e o ffmpeg.
// Não gera vídeo: o EffectCraft só calcula o caminho; quem desenha é o HyperFrames.
//
// Uso:
//   node rastreio.js "<vídeo>" --ponto 495,930 --saida "<arquivo.json>" [--inicio 2] [--duracao 4]
//        [--largura 1080] [--tamanho 70] [--busca 180] [--json]
//
//   --ponto     o ponto a seguir, em pixels do vídeo já reduzido para --largura (padrão 1080). Escolha
//               um detalhe com contraste que não some (base do nariz, canto do olho, botão, logotipo).
//   --tamanho   lado do quadrado do detalhe, em px (padrão 70).
//   --busca     lado da área onde ele procura o detalhe no quadro seguinte (padrão 180). Movimento
//               rápido pede busca maior (e fica mais lento).
//   --quadro    só grava "<saída>.quadro.png" (1º quadro do trecho com grade de 100 px, já na --largura)
//               para escolher o --ponto olhando, e sai.
//
// Grava "<saída>.json" com os pontos [tempo no trecho, x, y, confiança] e "<saída>.conferir.jpg" (4
// quadros do trecho com um quadrado vermelho onde o rastreio está): olhe se o quadrado ficou em cima
// do detalhe do começo ao fim. Confiança baixa ou pulo grande entre quadros vira aviso.
//
// Lê o vídeo original sem tocar nele. Detalhe, uso no HyperFrames e limites: regras/rastreio.md.
// Antivírus: só chama effectcraft-cli.exe, ffmpeg e ffprobe direto (spawn, sem shell).
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const FERR = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "EditClau", "ferramentas");
const MAX_QUADROS = 1800;   // 60 s a 30 fps: mais que isso, faça em partes
const CONF_MIN = 0.8;       // abaixo disso o quadro vira aviso

// ---------- argumentos
const argv = process.argv.slice(2);
const opt = { largura: 1080, tamanho: 70, busca: 180 };
const soltos = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) { soltos.push(a); continue; }
  const k = a.slice(2);
  if (["json", "manter", "quadro"].includes(k)) opt[k] = true;
  else opt[k] = argv[++i];
}
const comoJson = !!opt.json;
const log = (...m) => { if (!comoJson) console.log(...m); };
function falhar(msg, extra) {
  if (comoJson) console.log(JSON.stringify({ ok: false, erro: msg, ...extra }));
  else console.error("ERRO: " + msg);
  process.exit(1);
}
const nums = (s, n, nome) => {
  if (s == null) return null;
  const v = String(s).split(/[,;\s]+/).map(Number);
  if (v.length !== n || v.some((x) => !Number.isFinite(x))) falhar(`--${nome} precisa de ${n} números separados por vírgula`);
  return v;
};

const fonte = soltos[0] && path.resolve(soltos[0]);
if (!fonte || !fs.existsSync(fonte)) falhar("informe o vídeo de origem (arquivo não encontrado: " + (soltos[0] || "nenhum") + ")");
if (!opt.saida) falhar("informe --saida \"<arquivo.json>\"");
const saida = path.resolve(/\.json$/i.test(opt.saida) ? opt.saida : opt.saida + ".json");
const base = saida.replace(/\.json$/i, "");
const largura = Math.round(Number(opt.largura)) || 1080;
const tamanho = Math.max(10, Math.round(Number(opt.tamanho)) || 70);
const busca = Math.max(tamanho + 10, Math.round(Number(opt.busca)) || 180);
const ponto = nums(opt.ponto, 2, "ponto");
if (!ponto && !opt.quadro) falhar("informe --ponto x,y (use --quadro para ver as coordenadas do 1º quadro)");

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
  const r = rodar("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate:format=duration", "-of", "json", arq]);
  try {
    const j = JSON.parse(r.stdout), s = j.streams[0];
    const [a, b] = String(s.r_frame_rate).split("/").map(Number);
    return { w: s.width, h: s.height, fps: b ? a / b : a, dur: Number(j.format.duration) };
  } catch { falhar("não consegui ler o vídeo com o ffprobe: " + arq); }
}

// lê os quadros-chave do rastreador pelo modelo de objetos do EffectCraft (o mesmo do After Effects)
const JSX = `
var c = null;
for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i) instanceof CompItem) c = app.project.item(i);
var pt = c.layer(1).property("ADBE MTrackers").property(1).property(1);
var fc = pt.property("featureCenter") || pt.property("Feature Center");
var cf = pt.property("confidence") || pt.property("Confidence");
var out = [];
for (var k = 1; k <= fc.numKeys; k++) {
  var v = fc.keyValue(k), conf = cf && cf.numKeys >= k ? cf.keyValue(k) : -1;
  out.push([fc.keyTime(k).toFixed(4), v[0].toFixed(2), v[1].toFixed(2), (+conf).toFixed(3)].join(","));
}
writeLn("PONTOS " + out.join(";"));
`;

function main() {
  const t0 = Date.now();
  const info = sondar(fonte);
  const inicio = Math.max(0, Number(opt.inicio) || 0);
  const duracao = Math.min(Number(opt.duracao) || info.dur - inicio, info.dur - inicio);
  if (!(duracao > 0)) falhar(`trecho vazio: o vídeo tem ${info.dur.toFixed(2)} s`);
  const fps = Math.round(info.fps * 1000) / 1000;
  const total = Math.round(duracao * fps);
  if (total > MAX_QUADROS) falhar(`trecho longo demais: ${total} quadros (máximo ${MAX_QUADROS}). Faça em partes com --inicio/--duracao.`);
  const altura = Math.round((info.h * largura) / info.w / 2) * 2;
  if (ponto && (ponto[0] < 0 || ponto[1] < 0 || ponto[0] > largura || ponto[1] > altura)) falhar(`--ponto fora do quadro (${largura}×${altura})`);

  fs.mkdirSync(path.dirname(saida), { recursive: true });
  const tmp = fs.mkdtempSync(path.join(path.dirname(saida), ".rastreio-tmp-"));
  process.on("exit", () => { if (!opt.manter) try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} });

  // 1) trecho reduzido (o original não é tocado)
  log(`Trecho: ${inicio.toFixed(2)} s → ${(inicio + duracao).toFixed(2)} s (${total} quadros a ${fps} fps), ${largura}×${altura}`);
  const trecho = path.join(tmp, "trecho.mp4");
  let r = rodar("ffmpeg", ["-v", "error", "-y", "-ss", String(inicio), "-i", fonte, "-t", String(duracao), "-an", "-vf", `scale=${largura}:${altura}`, "-r", String(fps), "-c:v", "libx264", "-crf", "14", "-preset", "fast", "-pix_fmt", "yuv420p", trecho]);
  if (r.status !== 0) falhar("ffmpeg não conseguiu cortar o trecho", { stderr: r.stderr.slice(-600) });

  if (opt.quadro) {
    const q = base + ".quadro.png";
    r = rodar("ffmpeg", ["-v", "error", "-y", "-i", trecho, "-frames:v", "1", "-vf", "drawgrid=w=100:h=100:t=2:c=white@0.6,drawgrid=w=500:h=500:t=4:c=yellow@0.8", q]);
    if (r.status !== 0) falhar("ffmpeg não conseguiu gravar o quadro", { stderr: r.stderr.slice(-400) });
    const res = { ok: true, quadro: q, largura, altura, grade: "linhas brancas a cada 100 px, amarelas a cada 500 px" };
    if (comoJson) console.log(JSON.stringify(res)); else log(`Quadro com grade: ${q} (${largura}×${altura}; branco a cada 100 px, amarelo a cada 500 px)`);
    return;
  }

  // 2) rastreio no EffectCraft
  log(`Rastreando o ponto ${ponto.join(",")} (detalhe ${tamanho} px, busca ${busca} px)…`);
  const tR = Date.now();
  const passos = [
    { command: "file.import", params: { paths: [trecho], newComp: true } },
    { command: "track.new", params: { kind: "transform", position: true } },
    { command: "track.setPoint", params: { point: 1, center: ponto, featureSize: [tamanho, tamanho], searchSize: [busca, busca], time: 0 } },
    { command: "track.analyze", params: { direction: "forward", wait: true } },
  ];
  fs.writeFileSync(path.join(tmp, "passos.json"), JSON.stringify(passos));
  const proj = path.join(tmp, "rastreio.ecproj");
  r = rodar(CLI, ["--empty", "run", "--commands", path.join(tmp, "passos.json"), "--save-as", proj, "--json"], { cwd: tmp });
  if (r.status !== 0 || !fs.existsSync(proj)) falhar("o EffectCraft não conseguiu rastrear", { stderr: (r.stderr || "").slice(-800), stdout: (r.stdout || "").slice(-800) });
  fs.writeFileSync(path.join(tmp, "ler.jsx"), JSX);
  r = rodar(CLI, ["script", path.join(tmp, "ler.jsx"), proj], { cwd: tmp });
  const linha = ((r.stdout || "").split(/\r?\n/).find((l) => l.startsWith("PONTOS ")) || "").slice(7);
  const pontos = linha ? linha.split(";").map((s) => s.split(",").map(Number)) : [];
  // a confiança vem em % (0–100) no EffectCraft 0.25.1; guarda de 0 a 1
  if (pontos.some((p) => p[3] > 1.5)) for (const p of pontos) if (p[3] >= 0) p[3] /= 100;
  if (pontos.length < 2) falhar("o EffectCraft não devolveu o caminho do rastreio", { stdout: (r.stdout || "").slice(-600), stderr: (r.stderr || "").slice(-600) });
  const segR = (Date.now() - tR) / 1000;

  // 3) medidas: confiança e pulos entre quadros
  const confs = pontos.map((p) => p[3]).filter((c) => c >= 0);
  const confMin = confs.length ? Math.min(...confs) : null;
  const confMedia = confs.length ? confs.reduce((s, c) => s + c, 0) / confs.length : null;
  let passoMax = 0, passoEm = 0;
  for (let i = 1; i < pontos.length; i++) {
    const d = Math.hypot(pontos[i][1] - pontos[i - 1][1], pontos[i][2] - pontos[i - 1][2]);
    if (d > passoMax) { passoMax = d; passoEm = pontos[i][0]; }
  }
  const avisos = [];
  const baixos = pontos.filter((p) => p[3] >= 0 && p[3] < CONF_MIN);
  if (baixos.length) avisos.push(`confiança abaixo de ${CONF_MIN} em ${baixos.length} quadro(s), a partir de ${baixos[0][0].toFixed(2)} s: o detalhe pode ter sumido ou mudado (olhe o .conferir.jpg)`);
  const limitePasso = Math.max(25, largura * 0.04);
  if (passoMax > limitePasso) avisos.push(`pulo de ${passoMax.toFixed(0)} px entre dois quadros em ${passoEm.toFixed(2)} s: pode ter escorregado para outro detalhe`);
  if (pontos.length < total - 1) avisos.push(`o rastreio parou em ${pontos[pontos.length - 1][0].toFixed(2)} s (${pontos.length} de ${total} quadros)`);

  // 4) folha de conferência: 4 quadros com um quadrado vermelho onde o rastreio está
  const conferir = base + ".conferir.jpg";
  const idx = [0, Math.round((pontos.length - 1) / 3), Math.round(((pontos.length - 1) * 2) / 3), pontos.length - 1];
  // um só passe pelo trecho: cada quadrado só aparece no seu quadro (enable), e o select/tile junta os 4
  const lado = Math.max(tamanho, 40), esp = Math.max(4, Math.round(largura / 180));
  const caixas = idx.map((k) => { const [, x, y] = pontos[k]; return `drawbox=x=${Math.round(x - lado / 2)}:y=${Math.round(y - lado / 2)}:w=${lado}:h=${lado}:c=red:t=${esp}:enable='eq(n\\,${k})'`; });
  const vf = [...caixas, `select='${idx.map((k) => `eq(n\\,${k})`).join("+")}'`, "scale=360:-2", `tile=${idx.length}x1`].join(",");
  r = rodar("ffmpeg", ["-v", "error", "-y", "-i", trecho, "-vf", vf, "-frames:v", "1", "-fps_mode", "passthrough", conferir]);
  const temConferir = r.status === 0 && fs.existsSync(conferir);
  if (!temConferir) avisos.push("não consegui gravar a folha de conferência: " + (r.stderr || "").slice(-200));

  const res = {
    ok: true, fonte, inicio: +inicio.toFixed(3), duracao: +duracao.toFixed(3), fps, largura, altura, ponto, tamanho, busca,
    quadros: pontos.length, confMin: confMin == null ? null : +confMin.toFixed(3), confMedia: confMedia == null ? null : +confMedia.toFixed(3),
    passoMax: +passoMax.toFixed(1), avisos, conferir: temConferir ? conferir : null,
    segundos: { rastreio: +segR.toFixed(1), total: +((Date.now() - t0) / 1000).toFixed(1) },
    criado: new Date().toISOString(),
    uso: "pontos = [tempo no trecho (s, 0 = --inicio), x, y, confiança], em pixels do quadro de largura×altura",
    pontos: pontos.map((p) => [+p[0].toFixed(4), +p[1].toFixed(2), +p[2].toFixed(2), +p[3].toFixed(3)]),
  };
  fs.writeFileSync(saida, JSON.stringify(res));
  if (comoJson) { console.log(JSON.stringify({ ...res, pontos: undefined, saida })); return; }
  log(`  ${pontos.length} quadros em ${segR.toFixed(0)} s · confiança mínima ${confMin == null ? "?" : confMin.toFixed(2)} (média ${confMedia == null ? "?" : confMedia.toFixed(2)}) · maior pulo ${passoMax.toFixed(0)} px`);
  for (const a of avisos) log("  AVISO: " + a);
  log(`Caminho: ${saida}`);
  if (temConferir) log(`Confira ${conferir} (o quadrado vermelho ficou em cima do detalhe nos 4 quadros?)`);
}

try { main(); } catch (e) { falhar(e.message); }
