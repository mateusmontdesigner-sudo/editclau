// EditClau - Criado por Mateus Silva, 2026
// Prende uma arte (PNG) ou um texto a uma superfície da cena filmada (chão, parede, mesa) com o
// rastreador de câmera 3D do EffectCraft portátil: a arte fica "no lugar" enquanto a câmera anda.
// Entrega a arte sozinha em vídeo com fundo transparente (WebM VP9 com alfa, que o navegador e o
// HyperFrames tocam) para pôr por cima da filmagem na composição; a filmagem não é tocada.
// Tudo local, sem créditos.
//
// Uso:
//   node camera3d.js "<vídeo>" --saida "<arquivo.webm>" --inicio 20.8 --duracao 3.4
//        (--arte "<arte.png>" | --texto "EDITCLAU") [--area x0,y0,x1,y1] [--quando 1.5] [--tamanho 100]
//        [--largura 720] [--girar 90 [--espelhar]] [--mov] [--refazer] [--manter] [--json]
//
//   --area      retângulo (px do quadro na --largura) da superfície onde a arte deita, no instante
//               --quando (s do trecho; padrão: o meio). Padrão: a metade central do quadro. Veja os
//               pontos que a câmera resolveu em "<saída>.pontos.jpg" e escolha a área por ele.
//   --tamanho   % do tamanho da área (padrão 100): a largura da arte cobre a área de pontos escolhida.
//   --girar     graus (90, -90, 180…) para girar a arte no plano, no lugar do giro automático; com
//               --espelhar, espelha também. Por padrão o script mede com uma imagem de teste para que
//               lado a arte aparece no --quando e a deixa em pé e legível sozinho (parede costuma
//               sair girada 90° ou vista por trás).
//   --mov       grava também "<saída>.mov" (ProRes 4444 com alfa) para Premiere/CapCut.
//   --refazer   refaz a análise da câmera (por padrão, reaproveita "<saída>.solucao.ecproj" se o trecho
//               for o mesmo, e só reposiciona a arte: segundos em vez de ~1 min).
//
// Grava "<saída>.webm", "<saída>.composto.mp4" (filmagem + arte, para conferir), "<saída>.pontos.jpg"
// (quadro do --quando com os pontos resolvidos em verde e a --area em amarelo) e "<saída>.json".
// Antivírus: só chama effectcraft-cli.exe, ffmpeg e ffprobe direto (spawn, sem shell).
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const FERR = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "EditClau", "ferramentas");
const MAX_QUADROS = 1800;
const MIN_PONTOS = 6;

// ---------- argumentos
const argv = process.argv.slice(2);
const opt = { tamanho: 100 };
const soltos = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) { soltos.push(a); continue; }
  const k = a.slice(2);
  if (["json", "manter", "mov", "refazer", "espelhar"].includes(k)) opt[k] = true;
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
if (!opt.saida) falhar("informe --saida \"<arquivo.webm>\"");
const saida = path.resolve(/\.webm$/i.test(opt.saida) ? opt.saida : opt.saida.replace(/\.(mov|mp4)$/i, "") + ".webm");
const base = saida.replace(/\.webm$/i, "");
const arte = opt.arte && path.resolve(opt.arte);
if (arte && !fs.existsSync(arte)) falhar("arte não encontrada: " + opt.arte);
if (!arte && !opt.texto) falhar("informe --arte \"<arte.png>\" ou --texto \"...\"");
const area = nums(opt.area, 4, "area");
const tamanho = Math.max(5, Number(opt.tamanho) || 100);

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
  } catch { falhar("não consegui ler o arquivo com o ffprobe: " + arq); }
}
// roda passos no EffectCraft; devolve a lista de resultados
function ec(passos, { projeto, salvar, nome }) {
  const arq = path.join(tmp, nome + ".json");
  fs.writeFileSync(arq, JSON.stringify(passos));
  const args = projeto ? ["--project", projeto] : ["--empty"];
  args.push("run", "--commands", arq, "--json");
  if (salvar) args.push("--save-as", salvar);
  const r = rodar(CLI, args, { cwd: tmp });
  fs.writeFileSync(path.join(tmp, nome + ".log"), (r.stdout || "") + "\n---\n" + (r.stderr || ""));
  let res = null;
  try { const j = JSON.parse(r.stdout); res = Array.isArray(j) ? j : j.result; } catch {}
  if (r.status !== 0 || !res) {
    const txt = (r.stderr || "") + (r.stdout || "");
    falhar(/memory|mem[oó]ria|alloc/i.test(txt) ? "o EffectCraft ficou sem memória: feche outros programas ou use --largura menor / trecho mais curto" : `o EffectCraft falhou (${nome})`, { stderr: (r.stderr || "").slice(-800), stdout: (r.stdout || "").slice(-800) });
  }
  return res;
}
const resultado = (res, cmd) => (res.find((x) => x.command === cmd) || {}).result;
function renderizar(proj, out, extra) {
  const r = rodar(CLI, ["render", proj, "--out", out, "--audio", "off", ...extra], { cwd: tmp });
  if (r.status !== 0 || !fs.existsSync(out)) falhar("o EffectCraft não conseguiu renderizar " + path.basename(out), { stderr: (r.stderr || "").slice(-600) });
}

let tmp;
function main() {
  const t0 = Date.now();
  const info = sondar(fonte);
  const inicio = Math.max(0, Number(opt.inicio) || 0);
  const duracao = Math.min(Number(opt.duracao) || info.dur - inicio, info.dur - inicio);
  if (!(duracao > 0)) falhar(`trecho vazio: o vídeo tem ${info.dur.toFixed(2)} s`);
  const fps = Math.round(info.fps * 1000) / 1000;
  const total = Math.round(duracao * fps);
  if (total > MAX_QUADROS) falhar(`trecho longo demais: ${total} quadros (máximo ${MAX_QUADROS}). Faça em partes.`);
  const largura = Math.round(Number(opt.largura) / 2) * 2 || info.w;
  const altura = Math.round((info.h * largura) / info.w / 2) * 2;
  const quando = Math.min(duracao - 1 / fps, Math.max(0, opt.quando == null ? duracao / 2 : Number(opt.quando)));
  const caixa = area || [largura * 0.25, altura * 0.25, largura * 0.75, altura * 0.75];

  fs.mkdirSync(path.dirname(saida), { recursive: true });
  tmp = fs.mkdtempSync(path.join(path.dirname(saida), ".camera3d-tmp-"));
  process.on("exit", () => { if (!opt.manter) try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} });

  // 1) trecho (o original não é tocado). Fica salvo ao lado da solução para reaproveitar.
  const solucao = base + ".solucao.ecproj", solInfo = base + ".solucao.json", trecho = base + ".solucao.mp4";
  const chave = { fonte, mtime: fs.statSync(fonte).mtimeMs, inicio, duracao, largura };
  let reusar = false;
  if (!opt.refazer && fs.existsSync(solucao) && fs.existsSync(trecho) && fs.existsSync(solInfo)) {
    try { const s = JSON.parse(fs.readFileSync(solInfo, "utf8")); reusar = JSON.stringify(s.chave) === JSON.stringify(chave); } catch {}
  }
  log(`Trecho: ${inicio.toFixed(2)} s → ${(inicio + duracao).toFixed(2)} s (${total} quadros a ${fps} fps), ${largura}×${altura}`);
  let sol;
  if (reusar) {
    sol = JSON.parse(fs.readFileSync(solInfo, "utf8"));
    log("Reaproveitando a análise da câmera já feita (use --refazer para refazer).");
  } else {
    let r = rodar("ffmpeg", ["-v", "error", "-y", "-ss", String(inicio), "-i", fonte, "-t", String(duracao), "-an", "-vf", `scale=${largura}:${altura}`, "-r", String(fps), "-c:v", "libx264", "-crf", "12", "-preset", "fast", "-pix_fmt", "yuv420p", trecho]);
    if (r.status !== 0) falhar("ffmpeg não conseguiu cortar o trecho", { stderr: r.stderr.slice(-600) });
    // 2) análise da câmera: ângulo de visão variável + lente (celular grande-angular). No teste, o
    // modo automático tratou a câmera andando como "tripé girando" e resolveu bem menos quadros.
    log("Analisando o movimento da câmera (≈ 1 min para 3 s)…");
    const tA = Date.now();
    const res = ec([
      { command: "file.import", params: { paths: [trecho], newComp: true } },
      { command: "track.camera", params: { layer: 1, shotType: "variable", lensDistortion: true, detailed: true, wait: true } },
      { command: "camera.solveStatus", params: { layer: 1 } },
    ], { salvar: solucao, nome: "analise" });
    const st = resultado(res, "camera.solveStatus") || {};
    const tc = resultado(res, "track.camera") || {};
    sol = { chave, segundos: +((Date.now() - tA) / 1000).toFixed(1), metodo: st.methodUsed, quadrosResolvidos: st.solvedFrames, quadros: st.frames, erroMedio: st.averageError, pontos: st.points, camadaFilmagem: tc.layer };
    fs.writeFileSync(solInfo, JSON.stringify(sol, null, 2));
    if (!st.solvedFrames) falhar("o rastreador não conseguiu resolver a câmera neste trecho (pouco movimento da câmera, imagem lisa ou trecho curto demais)", { status: st });
  }

  // 3) pontos resolvidos no --quando e escolha dos que estão na --area
  const res = ec([{ command: "camera.points", params: { time: +quando.toFixed(4) } }], { projeto: solucao, nome: "pontos" });
  const vis = ((resultado(res, "camera.points") || {}).points) || [];
  const dentro = vis.filter((p) => p.error < 1 && p.comp[0] >= caixa[0] && p.comp[0] <= caixa[2] && p.comp[1] >= caixa[1] && p.comp[1] <= caixa[3]);
  // folha dos pontos (sempre: é por ela que se escolhe a --area)
  const pontosJpg = base + ".pontos.jpg";
  const marcas = vis.slice(0, 600).map((p) => `drawbox=x=${Math.round(p.comp[0] - 3)}:y=${Math.round(p.comp[1] - 3)}:w=6:h=6:c=${p.error < 1 ? "lime" : "red"}:t=fill`);
  const vf = [`select='eq(n\\,${Math.round(quando * fps)})'`, "drawgrid=w=100:h=100:t=1:c=white@0.4", ...marcas,
    `drawbox=x=${Math.round(caixa[0])}:y=${Math.round(caixa[1])}:w=${Math.round(caixa[2] - caixa[0])}:h=${Math.round(caixa[3] - caixa[1])}:c=yellow:t=3`].join(",");
  fs.writeFileSync(path.join(tmp, "pontos.txt"), vf);
  rodar("ffmpeg", ["-v", "error", "-y", "-i", trecho, "-/vf", path.join(tmp, "pontos.txt"), "-frames:v", "1", "-fps_mode", "passthrough", pontosJpg]);
  if (dentro.length < MIN_PONTOS) falhar(`só ${dentro.length} ponto(s) resolvido(s) dentro da --area em ${quando.toFixed(2)} s (mínimo ${MIN_PONTOS}). Abra ${pontosJpg} e escolha uma área com mais pontos verdes, ou outro --quando.`, { pontosJpg, visiveis: vis.length });

  // 4) arte presa à superfície: um null no plano dos pontos; a arte (3D) vira filha dele
  log(`Prendendo ${arte ? "a arte" : `o texto "${opt.texto}"`} em ${dentro.length} pontos da área…`);
  const ids = dentro.map((p) => p.id);
  const proj = path.join(tmp, "arte.ecproj");
  // Um null no plano dos pontos; a arte (PNG ou texto) e uma "sonda" (PNG de teste com os cantos
  // coloridos, do mesmo tamanho) viram filhas dele. A sonda mostra para que lado a arte aparece na
  // tela: no chão ela costuma sair em pé, mas numa parede o plano pode sair girado 90° ou visto por
  // trás (espelhado). O script gira/espelha até a arte ficar em pé e legível, e esconde a sonda.
  const dim = arte ? sondar(arte) : { w: 600, h: 300 };
  const sondaPng = path.join(tmp, "sonda.png");
  rodar("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=blue:s=${dim.w}x${dim.h}`, "-vf",
    "drawbox=x=0:y=0:w=iw/2:h=ih/2:c=red:t=fill,drawbox=x=iw/2:y=0:w=iw/2:h=ih/2:c=lime:t=fill,format=rgba", "-frames:v", "1", sondaPng]);
  const r1 = ec([
    { command: "camera.createFromSolve", params: { kind: "null", points: ids } },
    { command: "file.import", params: { paths: arte ? [sondaPng, arte] : [sondaPng] } },
  ], { projeto: solucao, salvar: proj, nome: "null" });
  const cs = resultado(r1, "camera.createFromSolve"), imp = resultado(r1, "file.import");
  const nulo = cs.layers[0];
  const camadaDe = (r) => { const x = resultado(r, "layer.addItem") || resultado(r, "layer.newText") || {}; return x.layer || x.id; };
  const sonda = camadaDe(ec([{ command: "layer.addItem", params: { item: imp.items[0], index: 1 } }], { projeto: proj, salvar: proj, nome: "add-sonda" }));
  const nova = camadaDe(ec([arte
    ? { command: "layer.addItem", params: { item: imp.items[1], index: 1 } }
    : { command: "layer.newText", params: { text: String(opt.texto), size: 100, fill: [1, 1, 1] } }], { projeto: proj, salvar: proj, nome: "add-arte" }));
  if (!sonda || !nova) falhar("não consegui pôr a arte na composição do EffectCraft");
  // escala: a largura da arte cobre --tamanho % da área de pontos (texto: ~56 unidades por caractere a 100 px)
  const larguraArte = arte ? dim.w : Math.max(1, String(opt.texto).length * 56);
  const escala = (100 * cs.target.size * (tamanho / 100)) / larguraArte;
  const escalaSonda = (100 * cs.target.size * (tamanho / 100)) / dim.w;
  ec([
    { command: "layer.setSwitch", params: { layers: [sonda, nova], switch: "threeD", value: true } },
    { command: "layer.setParent", params: { layers: [sonda, nova], parent: nulo, compensate: false } },
    ...(arte ? [] : [{ command: "layer.centerAnchor", params: { layers: [nova] } }]),
    { command: "prop.set", params: { layer: sonda, path: "transform/position", value: [0, 0, 0] } },
    { command: "prop.set", params: { layer: nova, path: "transform/position", value: [0, 0, 0] } },
    { command: "prop.set", params: { layer: sonda, path: "transform/scale", value: [escalaSonda, escalaSonda, escalaSonda] } },
  ], { projeto: proj, salvar: proj, nome: "arte" });

  // mede a sonda num giro/espelho: onde ficam o vermelho (alto-esq.), o verde (alto-dir.) e o azul (baixo)
  const projSonda = path.join(tmp, "sonda.ecproj");
  function medir(giro, espelho) {
    ec([
      { command: "layer.setSwitch", params: { layers: [sol.camadaFilmagem, nova], switch: "video", value: false } },
      { command: "prop.set", params: { layer: sonda, path: "transform/rotation", value: giro } },
      { command: "prop.set", params: { layer: sonda, path: "transform/scale", value: [espelho ? -escalaSonda : escalaSonda, escalaSonda, escalaSonda] } },
    ], { projeto: proj, salvar: projSonda, nome: "sonda" });
    const png = path.join(tmp, "sonda-quadro.png");
    rodar(CLI, ["render-frame", "--project", projSonda, "--time", quando.toFixed(4), "--max-side", "480", "--out", png], { cwd: tmp });
    if (!fs.existsSync(png)) return null;
    const d = sondar(png);
    const raw = spawnSync("ffmpeg", ["-v", "error", "-i", png, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { windowsHide: true, maxBuffer: 64 * 1024 * 1024 }).stdout;
    const soma = { r: [0, 0, 0], g: [0, 0, 0], b: [0, 0, 0] };
    for (let i = 0, n = d.w * d.h; i < n; i++) {
      const R = raw[i * 4], G = raw[i * 4 + 1], B = raw[i * 4 + 2], A = raw[i * 4 + 3];
      if (A < 128) continue;
      const k = R > 150 && G < 90 && B < 90 ? "r" : G > 150 && R < 90 && B < 90 ? "g" : B > 150 && R < 90 && G < 90 ? "b" : null;
      if (k) { const x = i % d.w, y = (i / d.w) | 0; soma[k][0] += x; soma[k][1] += y; soma[k][2]++; }
    }
    if (soma.r[2] < 20 || soma.g[2] < 20 || soma.b[2] < 20) return null; // a sonda não apareceu no quadro
    const c = (k) => [soma[k][0] / soma[k][2], soma[k][1] / soma[k][2]];
    const [R, G, B] = [c("r"), c("g"), c("b")];
    const cima = [(R[0] + G[0]) / 2 - B[0], (R[1] + G[1]) / 2 - B[1]], dir = [G[0] - R[0], G[1] - R[1]];
    const n = Math.hypot(...cima) || 1;
    return { emPe: -cima[1] / n, espelhada: dir[0] * cima[1] - dir[1] * cima[0] > 0 };
  }
  let giro = 0, espelho = false, orientacao = "sem medir";
  if (opt.girar != null) { giro = Number(opt.girar) || 0; espelho = !!opt.espelhar; orientacao = "manual"; }
  else {
    const m0 = medir(0, false);
    if (!m0) orientacao = "sonda fora do quadro: arte sem endireitar";
    else {
      espelho = m0.espelhada;
      let melhor = { giro: 0, emPe: espelho ? -2 : m0.emPe };
      for (const g of [0, 90, -90, 180]) {
        if (melhor.emPe > 0.7) break;
        if (g === 0 && !espelho) continue;
        const m = medir(g, espelho);
        if (m && m.emPe > melhor.emPe) melhor = { giro: g, emPe: m.emPe };
      }
      giro = melhor.giro;
      orientacao = `automática: giro ${giro}°${espelho ? ", espelhada de volta" : ""} (em pé ${melhor.emPe.toFixed(2)})`;
    }
  }
  log(`  orientação da arte: ${orientacao}`);
  ec([
    { command: "layer.setSwitch", params: { layers: [sonda], switch: "video", value: false } },
    { command: "prop.set", params: { layer: nova, path: "transform/rotation", value: giro } },
    { command: "prop.set", params: { layer: nova, path: "transform/scale", value: [espelho ? -escala : escala, escala, escala] } },
  ], { projeto: proj, salvar: proj, nome: "orientar" });

  // 5) renders: composto (conferir), depois só a arte com alfa
  const composto = base + ".composto.mp4";
  renderizar(proj, composto, ["--format", "h264"]);
  ec([{ command: "layer.setSwitch", params: { layers: [sol.camadaFilmagem], switch: "video", value: false } }], { projeto: proj, salvar: proj, nome: "esconder" });
  renderizar(proj, saida, ["--format", "webm", "--webm-codec", "vp9", "--channels", "rgba"]);
  let mov = null;
  if (opt.mov) { mov = base + ".mov"; renderizar(proj, mov, ["--format", "prores", "--prores", "4444", "--channels", "rgba"]); }

  // 6) conferência: o WebM tem alfa? e o texto/arte aparece?
  const avisos = [];
  const pr = rodar("ffprobe", ["-v", "error", "-show_entries", "stream_tags=alpha_mode:stream=pix_fmt", "-of", "json", saida]);
  const temAlfa = /alpha_mode"\s*:\s*"1"|yuva/i.test(pr.stdout || "");
  if (!temAlfa) avisos.push("o WebM parece não ter canal alfa: confira se o fundo sai transparente");
  if (sol.quadrosResolvidos != null && sol.quadros && sol.quadrosResolvidos < sol.quadros * 0.85) avisos.push(`a câmera só foi resolvida em ${sol.quadrosResolvidos} de ${sol.quadros} quadros: a arte some ou escorrega fora deles`);
  if (/sonda/.test(orientacao)) avisos.push("não deu para medir para que lado a arte ficou (ela está fora do quadro no --quando): confira no composto e, se sair girada ou espelhada, use --girar 90|-90|180 e --espelhar");
  if (sol.erroMedio > 1) avisos.push(`erro médio da solução ${sol.erroMedio.toFixed(2)} px (acima de 1): a arte pode escorregar`);

  const out = {
    ok: true, fonte, saida, mov, composto, pontosJpg, inicio: +inicio.toFixed(3), duracao: +duracao.toFixed(3), fps, largura, altura,
    arte: arte || null, texto: arte ? null : String(opt.texto), area: caixa.map(Math.round), quando: +quando.toFixed(3), pontosUsados: dentro.length,
    orientacao: { giro, espelhada: espelho, como: orientacao },
    camera: { metodo: sol.metodo, quadrosResolvidos: sol.quadrosResolvidos, quadros: sol.quadros, erroMedio: sol.erroMedio == null ? null : +sol.erroMedio.toFixed(3), reaproveitada: reusar },
    alfa: temAlfa, avisos, segundos: { analise: reusar ? 0 : sol.segundos, total: +((Date.now() - t0) / 1000).toFixed(1) }, criado: new Date().toISOString(),
  };
  fs.writeFileSync(base + ".json", JSON.stringify(out, null, 2));
  if (comoJson) { console.log(JSON.stringify(out)); return; }
  log(`  câmera: ${sol.quadrosResolvidos}/${sol.quadros} quadros, erro médio ${sol.erroMedio == null ? "?" : sol.erroMedio.toFixed(2)} px · ${dentro.length} pontos na área`);
  for (const a of avisos) log("  AVISO: " + a);
  log(`Arte transparente: ${saida}${mov ? ` (e ${mov})` : ""}`);
  log(`Confira: ${composto} (a arte fica parada no lugar enquanto a câmera anda?) e ${pontosJpg}`);
}

try { main(); } catch (e) { falhar(e.message); }
