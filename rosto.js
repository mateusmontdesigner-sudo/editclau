// EditClau - Criado por Mateus Silva, 2026
// Rastreia o ROSTO de quem fala num trecho da gravação e entrega, quadro a quadro, em JSON:
//   - 26 pontos do rosto (sobrancelhas, olhos, pupilas, nariz, boca, queixo, mandíbula);
//   - medidas (posição, tamanho e giro da cabeça, abertura dos olhos e da boca, sobrancelhas);
//   - o contorno do rosto (16 pontos, da testa ao queixo);
//   - prontos para o HyperFrames: "olhos" (centro, ângulo, escala) e "oval" (elipse do rosto).
// Serve para desfocar um rosto, prender óculos/etiqueta/adesivo ao rosto (girando e crescendo junto),
// reagir a piscar ou a abrir a boca e manter o rosto no centro num zoom.
// Usa o rastreio de rosto do EffectCraft portátil com o modelo MediaPipe Face Landmarker (tudo local,
// sem créditos) e o ffmpeg. Não gera vídeo: quem desenha é o HyperFrames.
//
// Uso:
//   node rosto.js "<vídeo>" --saida "<arquivo.json>" [--inicio 2] [--duracao 4] [--largura 1080]
//        [--caixa x0,y0,x1,y1] [--quadro] [--manter] [--json]
//
//   --caixa   área onde procurar o rosto (pixels do vídeo já reduzido para --largura). Sem ela, procura no
//             quadro inteiro; use quando houver mais de uma pessoa, em volta do rosto que interessa.
//   --quadro  só grava "<saída>.quadro.png" (1º quadro com grade de 100 px) para escolher a --caixa, e sai.
//
// Grava "<saída>.json" e "<saída>.conferir.jpg" (4 quadros com os pontos em vermelho e a oval em verde):
// os pontos têm que estar nos olhos, no nariz e na boca do começo ao fim.
//
// Lê o vídeo original sem tocar nele. Detalhe, uso no HyperFrames e limites: regras/rosto.md.
// Antivírus: só chama effectcraft-cli.exe, ffmpeg e ffprobe direto (spawn, sem shell).
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const FERR = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "EditClau", "ferramentas");
const MAX_QUADROS = 1800;   // 60 s a 30 fps
const MODELO = "mediapipe-face";

// ---------- argumentos
const argv = process.argv.slice(2);
const opt = { largura: 1080 };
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
const caixa = nums(opt.caixa, 4, "caixa");

// ---------- ferramentas
const CLI = [process.env.EFFECTCRAFT_CLI, path.join(FERR, "effectcraft", "effectcraft-cli.exe")].filter(Boolean).find((c) => fs.existsSync(c));
if (!CLI) falhar(`EffectCraft não encontrado em ${path.join(FERR, "effectcraft")}. Veja regras/recorte.md → "Instalar num PC".`);
function rodar(cmd, args, { cwd } = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", windowsHide: true, maxBuffer: 256 * 1024 * 1024 });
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

// o modelo MediaPipe não vem no EffectCraft: confere antes de rodar (o clássico, que vem, não achou rosto no teste)
function modeloInstalado() {
  const r = rodar(CLI, ["--empty", "exec", "face.models"]);
  try { return !!JSON.parse(r.stdout).models.find((m) => m.id === MODELO && m.installed); } catch { return false; }
}

// lê pontos, medidas e contorno pelo modelo de objetos do EffectCraft (o mesmo do After Effects)
const JSX = `
var c = null;
for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i) instanceof CompItem) c = app.project.item(i);
var L = c.layer(1), fx = L.property("ADBE Effect Parade"), out = { efeitos: {}, contorno: [] };
function r2(x) { return Math.round(x * 100) / 100; }
for (var e = 1; e <= fx.numProperties; e++) {
  var ef = fx.property(e), o = {};
  for (var k = 1; k <= ef.numProperties; k++) {
    var p = ef.property(k); if (!p.numKeys) continue; var a = [];
    for (var j = 1; j <= p.numKeys; j++) { var v = p.keyValue(j); a.push([Math.round(p.keyTime(j) * 10000) / 10000].concat(v.length ? [r2(v[0]), r2(v[1])] : [r2(v)])); }
    o[p.name] = a;
  }
  out.efeitos[ef.name] = o;
}
var m = L.property("ADBE Mask Parade").property(1).property("ADBE Mask Shape");
for (var j = 1; j <= m.numKeys; j++) {
  var vs = m.keyValue(j).vertices, q = [];
  for (var n = 0; n < vs.length; n++) q.push([r2(vs[n][0]), r2(vs[n][1])]);
  out.contorno.push([Math.round(m.keyTime(j) * 10000) / 10000, q]);
}
writeLn("ROSTO " + JSON.stringify(out));
`;

// nomes dos pontos no JSON (chave curta → nome no EffectCraft)
const PONTOS = {
  sobrancelhaEsqInterna: "Left Eyebrow Inner", sobrancelhaEsqMeio: "Left Eyebrow Middle", sobrancelhaEsqExterna: "Left Eyebrow Outer",
  sobrancelhaDirInterna: "Right Eyebrow Inner", sobrancelhaDirMeio: "Right Eyebrow Middle", sobrancelhaDirExterna: "Right Eyebrow Outer",
  olhoEsqInterno: "Left Eye Inner", olhoEsqExterno: "Left Eye Outer", olhoEsqCima: "Left Eye Top", olhoEsqBaixo: "Left Eye Bottom", pupilaEsq: "Left Pupil",
  olhoDirInterno: "Right Eye Inner", olhoDirExterno: "Right Eye Outer", olhoDirCima: "Right Eye Top", olhoDirBaixo: "Right Eye Bottom", pupilaDir: "Right Pupil",
  pontaNariz: "Nose Tip", narinaEsq: "Left Nostril", narinaDir: "Right Nostril",
  bocaEsq: "Mouth Left", bocaDir: "Mouth Right", bocaCima: "Mouth Top", bocaBaixo: "Mouth Bottom",
  queixo: "Chin", mandibulaEsq: "Left Jaw", mandibulaDir: "Right Jaw",
};
const MEDIDAS = {
  cabecaX: "Head Position X", cabecaY: "Head Position Y", cabecaEscala: "Head Scale",
  giroX: "Head Orientation X", giroY: "Head Orientation Y", giroZ: "Head Orientation Z",
  olhoEsqAbertura: "Left Eye Openness", olhoDirAbertura: "Right Eye Openness",
  sobrancelhaEsq: "Left Eyebrow Distance from Eye", sobrancelhaDir: "Right Eyebrow Distance from Eye",
  bocaAbertura: "Mouth Openness", bocaLargura: "Mouth Width", bocaDesvioX: "Mouth Offset X", bocaDesvioY: "Mouth Offset Y",
};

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
  if (caixa && (caixa[0] >= caixa[2] || caixa[1] >= caixa[3])) falhar("--caixa precisa ser x0,y0,x1,y1 com x0 < x1 e y0 < y1");

  fs.mkdirSync(path.dirname(saida), { recursive: true });
  const tmp = fs.mkdtempSync(path.join(path.dirname(saida), ".rosto-tmp-"));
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

  if (!modeloInstalado()) falhar(`o modelo de rosto MediaPipe não está instalado no EffectCraft. Peça licença ao editor (3,8 MB, Google, Apache-2.0) e rode: "${CLI}" --empty exec face.model.download --params "{\\"id\\":\\"${MODELO}\\",\\"wait\\":true}"`);

  // 2) rastreio do rosto no EffectCraft
  const [x0, y0, x1, y1] = caixa || [0, 0, largura, altura];
  log(`Rastreando o rosto (${caixa ? "na caixa " + caixa.join(",") : "no quadro inteiro"}, modelo MediaPipe)…`);
  const tR = Date.now();
  const passos = [
    { command: "face.model.select", params: { id: MODELO, wait: true } },
    { command: "file.import", params: { paths: [trecho], newComp: true } },
    { command: "mask.new", params: { vertices: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], closed: true } },
    { command: "track.mask", params: { method: "faceDetailed", direction: "forward", wait: true } },
    { command: "track.extractFaceMeasurements", params: {} },
  ];
  fs.writeFileSync(path.join(tmp, "passos.json"), JSON.stringify(passos));
  const proj = path.join(tmp, "rosto.ecproj");
  r = rodar(CLI, ["--empty", "run", "--commands", path.join(tmp, "passos.json"), "--save-as", proj, "--json"], { cwd: tmp });
  if (r.status !== 0 && /no Face Track Points/i.test((r.stderr || "") + (r.stdout || ""))) falhar(`nenhum rosto encontrado no trecho (rosto de costas, coberto, pequeno demais ou fora da --caixa). Veja o 1º quadro com --quadro.`);
  if (r.status !== 0 || !fs.existsSync(proj)) falhar("o EffectCraft não conseguiu rastrear o rosto",{ stderr: (r.stderr || "").slice(-800), stdout: (r.stdout || "").slice(-800) });
  fs.writeFileSync(path.join(tmp, "ler.jsx"), JSX);
  r = rodar(CLI, ["script", path.join(tmp, "ler.jsx"), proj], { cwd: tmp });
  const linha = ((r.stdout || "").split(/\r?\n/).find((l) => l.startsWith("ROSTO ")) || "").slice(6);
  let lido;
  try { lido = JSON.parse(linha); } catch { falhar("não consegui ler o resultado do EffectCraft", { stdout: (r.stdout || "").slice(-600), stderr: (r.stderr || "").slice(-600) }); }
  const fxP = lido.efeitos["Face Track Points"], fxM = lido.efeitos["Face Measurements"] || {};
  if (!fxP || !fxP["Nose Tip"] || fxP["Nose Tip"].length < 2) falhar("nenhum rosto encontrado no trecho (rosto de costas, coberto, pequeno demais ou fora da --caixa). Veja o 1º quadro com --quadro.");
  const segR = (Date.now() - tR) / 1000;

  // 3) monta o JSON: uma lista de tempos e, para cada ponto/medida, um valor por quadro
  const tempos = fxP["Nose Tip"].map((k) => k[0]);
  const n = tempos.length;
  const pontos = {}, medidas = {};
  for (const [curto, nome] of Object.entries(PONTOS)) if (fxP[nome]) pontos[curto] = fxP[nome].map((k) => [k[1], k[2]]);
  for (const [curto, nome] of Object.entries(MEDIDAS)) if (fxM[nome]) medidas[curto] = fxM[nome].map((k) => +(+k[1]).toFixed(2));
  const contorno = lido.contorno.length === n ? lido.contorno.map((k) => k[1]) : null;

  // prontos para o HyperFrames
  const P = (nome, i) => pontos[nome][i];
  const olhos = [], oval = [];
  for (let i = 0; i < n; i++) {
    const e = P("pupilaEsq", i), d = P("pupilaDir", i);
    olhos.push([+((e[0] + d[0]) / 2).toFixed(1), +((e[1] + d[1]) / 2).toFixed(1),
      +(Math.atan2(d[1] - e[1], d[0] - e[0]) * 180 / Math.PI).toFixed(2), +Math.hypot(d[0] - e[0], d[1] - e[1]).toFixed(1)]);
    let cx, cy, rx, ry;
    if (contorno) {
      const xs = contorno[i].map((v) => v[0]), ys = contorno[i].map((v) => v[1]);
      const a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), dd = Math.max(...ys);
      cx = (a + b) / 2; cy = (c + dd) / 2; rx = (b - a) / 2 * 1.12; ry = (dd - c) / 2 * 1.12;
    } else {
      const lj = P("mandibulaEsq", i), rj = P("mandibulaDir", i), ch = P("queixo", i);
      const topo = (P("sobrancelhaEsqInterna", i)[1] + P("sobrancelhaDirInterna", i)[1]) / 2 - (ch[1] - P("pontaNariz", i)[1]);
      cx = (lj[0] + rj[0]) / 2; cy = (topo + ch[1]) / 2; rx = (rj[0] - lj[0]) / 2 * 1.25; ry = (ch[1] - topo) / 2 * 1.1;
    }
    oval.push([+cx.toFixed(1), +cy.toFixed(1), +rx.toFixed(1), +ry.toFixed(1)]);
  }

  // 4) avisos: rosto perdido no meio, pulos do nariz, piscadas e fala (informativo)
  const avisos = [];
  if (n < total - 1) avisos.push(`o rosto foi seguido em ${n} de ${total} quadros (parou em ${tempos[n - 1].toFixed(2)} s): o rosto pode ter saído, virado ou sido coberto`);
  let passoMax = 0, passoEm = 0;
  for (let i = 1; i < n; i++) {
    const a = pontos.pontaNariz[i - 1], b = pontos.pontaNariz[i];
    const dd = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (dd > passoMax) { passoMax = dd; passoEm = tempos[i]; }
  }
  const olhoMed = olhos.reduce((s, o) => s + o[3], 0) / n;
  if (passoMax > Math.max(30, olhoMed * 0.5)) avisos.push(`pulo de ${passoMax.toFixed(0)} px do nariz em ${passoEm.toFixed(2)} s: pode ter trocado de rosto ou errado nesse quadro (olhe o .conferir.jpg)`);
  const piscadas = [];
  if (medidas.olhoEsqAbertura && medidas.olhoDirAbertura) {
    let fechado = false;
    for (let i = 0; i < n; i++) {
      const f = medidas.olhoEsqAbertura[i] < 5 && medidas.olhoDirAbertura[i] < 5;
      if (f && !fechado) piscadas.push(+tempos[i].toFixed(2));
      fechado = f;
    }
  }

  // 5) folha de conferência: 4 quadros com os pontos (vermelho) e a oval (verde, em 8 pontinhos)
  const conferir = base + ".conferir.jpg";
  const idx = [0, Math.round((n - 1) / 3), Math.round(((n - 1) * 2) / 3), n - 1];
  const t = Math.max(8, Math.round(largura / 120));
  const filtros = [];
  for (const k of idx) {
    const quadro = Math.round(tempos[k] * fps);
    const en = `enable='eq(n,${quadro})'`;
    for (const v of Object.values(pontos)) filtros.push(`drawbox=x=${Math.round(v[k][0] - t / 2)}:y=${Math.round(v[k][1] - t / 2)}:w=${t}:h=${t}:c=red:t=fill:${en}`);
    const [cx, cy, rx, ry] = oval[k];
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      filtros.push(`drawbox=x=${Math.round(cx + rx * Math.cos(ang) - t / 2)}:y=${Math.round(cy + ry * Math.sin(ang) - t / 2)}:w=${t}:h=${t}:c=lime:t=fill:${en}`);
    }
  }
  // recorta em volta do rosto (com folga) para os pontos aparecerem
  const xs = oval.flatMap((o) => [o[0] - o[2], o[0] + o[2]]), ys = oval.flatMap((o) => [o[1] - o[3], o[1] + o[3]]);
  const folga = 0.35 * (Math.max(...xs) - Math.min(...xs));
  const cx0 = Math.max(0, Math.round(Math.min(...xs) - folga)), cy0 = Math.max(0, Math.round(Math.min(...ys) - folga));
  const cw = Math.min(largura - cx0, Math.round(Math.max(...xs) - Math.min(...xs) + 2 * folga)) & ~1;
  const ch = Math.min(altura - cy0, Math.round(Math.max(...ys) - Math.min(...ys) + 2 * folga)) & ~1;
  const quadros = idx.map((k) => Math.round(tempos[k] * fps));
  filtros.push(`crop=${cw}:${ch}:${cx0}:${cy0}`, `select='${quadros.map((q) => `eq(n,${q})`).join("+")}'`, "scale=360:-2", `tile=${idx.length}x1`);
  const script = path.join(tmp, "conferir.txt");
  fs.writeFileSync(script, filtros.join(","));
  r = rodar("ffmpeg", ["-v", "error", "-y", "-i", trecho, "-/vf", script, "-frames:v", "1", "-fps_mode", "passthrough", conferir]);
  const temConferir = r.status === 0 && fs.existsSync(conferir);
  if (!temConferir) avisos.push("não consegui gravar a folha de conferência: " + (r.stderr || "").slice(-200));

  const res = {
    ok: true, fonte, inicio: +inicio.toFixed(3), duracao: +duracao.toFixed(3), fps, largura, altura, caixa: caixa || null, modelo: MODELO,
    quadros: n, passoMaxNariz: +passoMax.toFixed(1), piscadas, avisos, conferir: temConferir ? conferir : null,
    segundos: { rastreio: +segR.toFixed(1), total: +((Date.now() - t0) / 1000).toFixed(1) },
    criado: new Date().toISOString(),
    uso: "tempos[i] = segundos no trecho (0 = --inicio); cada lista tem um valor por quadro, no mesmo índice. Pixels do quadro largura×altura. "
      + "olhos[i] = [centro x, centro y, ângulo em graus, distância entre as pupilas em px]; oval[i] = [centro x, centro y, raio x, raio y]; "
      + "contorno[i] = 16 pontos [x,y] em volta do rosto; esquerda/direita = lado da imagem. Medidas: aberturas e larguras em % do tamanho do rosto, giros em graus.",
    tempos: tempos.map((x) => +(+x).toFixed(4)), olhos, oval, pontos, medidas, contorno,
  };
  fs.writeFileSync(saida, JSON.stringify(res));
  if (comoJson) { console.log(JSON.stringify({ ok: true, saida, quadros: n, passoMaxNariz: res.passoMaxNariz, piscadas, avisos, conferir: res.conferir, segundos: res.segundos })); return; }
  log(`  rosto em ${n} quadros em ${segR.toFixed(0)} s · maior pulo do nariz ${passoMax.toFixed(0)} px · ${piscadas.length} piscada(s)${piscadas.length ? " em " + piscadas.join(", ") + " s" : ""}`);
  for (const a of avisos) log("  AVISO: " + a);
  log(`Rosto: ${saida}`);
  if (temConferir) log(`Confira ${conferir} (pontos vermelhos nos olhos, nariz e boca; oval verde em volta do rosto, nos 4 quadros?)`);
}

try { main(); } catch (e) { falhar(e.message); }
