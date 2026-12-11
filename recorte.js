// EditClau - Criado por Mateus Silva, 2026
// Recorta a pessoa (ou outro objeto) de um trecho de gravação e entrega um WebM VP9 com fundo
// transparente, para pôr por cima da filmagem no HyperFrames (ex.: título atrás da pessoa).
// Usa o EffectCraft portátil (recorte por IA com o SAM 2.1, tudo local, sem créditos) e o ffmpeg.
//
// Uso:
//   node recorte.js "<vídeo>" --saida "<arquivo.webm>" [--inicio 2] [--duracao 3]
//        [--ponto 480,1440] [--caixa 40,680,940,1920] [--largura 1080] [--modelo sam2.1-hiera-tiny]
//        [--workers 2] [--manter] [--json]
//
//   --ponto / --caixa  em pixels do vídeo já reduzido para --largura (padrão 1080). Sem eles: ponto no
//                      centro, a 70% da altura (peito de quem fala para a câmera), caixa de 4–96% da
//                      largura, de 20% da altura até a borda de baixo.
//   --quadro           só grava "<saída>.quadro.png" (1º quadro do trecho com grade de 100 px, já na
//                      --largura) para escolher --ponto/--caixa olhando, e sai.
//   --so-teste         só faz o teste do 1º quadro (~12 s), grava "<saída>.teste.png" e sai: olhe a
//                      imagem e ajuste antes do recorte longo.
//   --manter           não apaga a pasta temporária (projeto .ecproj e PNGs), para conferir.
//
// Antes do recorte longo, um teste no 1º quadro confere a máscara: recusa se ela pega os dois cantos
// de cima (pegou o fundo), se ficar quase vazia ou se cobrir quase tudo. Sempre grava
// "<saída>.teste.png" (o que ficou visível sobre rosa, com grade): olhe se braços e mãos vieram, que
// isso a conta não pega.
//
// Lê o vídeo original sem tocar nele. Grava só a saída e, ao lado, "<saída>.json" com o que foi feito.
// Detalhe e limites: regras/recorte.md.
//
// Por que quadro a quadro: no EffectCraft 0.25.1 o render completo ("render") sai 100% transparente
// quando a camada tem Object Matte; o render de um quadro ("render-frame") sai certo (testado em
// 29/11/2026). Quando corrigirem, dá para trocar pelo render direto em WebM.
//
// Antivírus: só chama effectcraft-cli.exe, ffmpeg e ffprobe direto (spawn, sem shell).
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

const FERR = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "EditClau", "ferramentas");
const MAX_QUADROS = 600; // limite do Object Matte por aplicação

// ---------- argumentos
const argv = process.argv.slice(2);
const opt = { workers: 2, largura: 1080, modelo: "sam2.1-hiera-tiny" };
const soltos = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) { soltos.push(a); continue; }
  const k = a.slice(2);
  if (["json", "manter", "quadro", "so-teste"].includes(k)) opt[k] = true;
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
const saida = path.resolve(opt.saida.endsWith(".webm") ? opt.saida : opt.saida + ".webm");
if (path.resolve(saida) === fonte) falhar("a saída não pode ser o próprio vídeo de origem");
const largura = Math.round(Number(opt.largura)) || 1080;
const workers = Math.max(1, Math.min(4, Math.round(Number(opt.workers)) || 2));
let ponto = nums(opt.ponto, 2, "ponto");
let caixa = nums(opt.caixa, 4, "caixa");

// ---------- ferramentas
function acharCli() {
  const cands = [process.env.EFFECTCRAFT_CLI, path.join(FERR, "effectcraft", "effectcraft-cli.exe")].filter(Boolean);
  return cands.find((c) => fs.existsSync(c));
}
const CLI = acharCli();
if (!CLI) falhar(`EffectCraft não encontrado em ${path.join(FERR, "effectcraft")}. Veja regras/recorte.md → "Instalar num PC".`);

function rodar(cmd, args, { cwd } = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw new Error(`${path.basename(cmd)}: ${r.error.message}`);
  return r;
}
function rodarAsync(cmd, args) {
  return new Promise((ok) => {
    const p = spawn(cmd, args, { windowsHide: true });
    let err = "";
    p.stderr.on("data", (d) => { err += d; });
    p.stdout.on("data", () => {});
    p.on("close", (code) => ok({ code, err }));
    p.on("error", (e) => ok({ code: -1, err: e.message }));
  });
}
for (const t of ["ffmpeg", "ffprobe"]) {
  const r = spawnSync(t, ["-version"], { windowsHide: true });
  if (r.error) falhar(`${t} não encontrado no PATH`);
}

// ---------- modelo
function garantirModelo() {
  const r = rodar(CLI, ["--empty", "exec", "roto.models"]);
  let lista;
  try { lista = JSON.parse(r.stdout).models; } catch { falhar("não consegui ler a lista de modelos do EffectCraft", { saida: r.stdout?.slice(0, 400), stderr: r.stderr?.slice(0, 400) }); }
  const m = lista.find((x) => x.id === opt.modelo);
  if (!m) falhar(`modelo desconhecido: ${opt.modelo} (há: ${lista.map((x) => x.id).join(", ")})`);
  if (!m.installed) falhar(`o modelo ${opt.modelo} não está instalado no EffectCraft. Veja regras/recorte.md → "Instalar num PC".`);
}

// ---------- medidas da máscara num PNG com alfa
// cobertura = fração visível do quadro; cantos = quanto dos dois quadrados de 6% no alto (esq./dir.) está visível
function medirAlfa(png, w, h) {
  const media = (vf) => {
    const r = rodar("ffmpeg", ["-v", "error", "-i", png, "-vf", `${vf}alphaextract,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-`, "-f", "null", "-"]);
    const v = Number(((r.stdout || "").match(/YAVG=([\d.]+)/) || [])[1]);
    return Number.isFinite(v) ? v / 255 : null;
  };
  const c = Math.max(8, Math.round(Math.min(w, h) * 0.06));
  return {
    cobertura: media(""),
    cantoEsq: media(`crop=${c}:${c}:0:0,`),
    cantoDir: media(`crop=${c}:${c}:${w - c}:0,`),
  };
}

// ---------- vídeo
function sondar(arq) {
  const r = rodar("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate:format=duration", "-of", "json", arq]);
  try {
    const j = JSON.parse(r.stdout);
    const s = j.streams[0];
    const [a, b] = String(s.r_frame_rate).split("/").map(Number);
    return { w: s.width, h: s.height, fps: b ? a / b : a, dur: Number(j.format.duration) };
  } catch { falhar("não consegui ler o vídeo com o ffprobe: " + arq); }
}

async function main() {
  const t0 = Date.now();
  garantirModelo();
  const info = sondar(fonte);
  const inicio = Math.max(0, Number(opt.inicio) || 0);
  const duracao = Math.min(Number(opt.duracao) || info.dur - inicio, info.dur - inicio);
  if (!(duracao > 0)) falhar(`trecho vazio: o vídeo tem ${info.dur.toFixed(2)} s`);
  const fps = Math.round(info.fps * 1000) / 1000;
  const total = Math.round(duracao * fps);
  if (total > MAX_QUADROS) falhar(`trecho longo demais: ${total} quadros (máximo ${MAX_QUADROS}, ${(MAX_QUADROS / fps).toFixed(1)} s a ${fps} fps). Recorte em partes com --inicio/--duracao.`);
  const altura = Math.round((info.h * largura) / info.w / 2) * 2;

  if (!ponto) ponto = [Math.round(largura / 2), Math.round(altura * 0.7)];
  // Caixa padrão (testes de 29/11/2026): tem de ir até a borda de baixo (quem fala para a câmera sai por
  // ela; caixa que corta o corpo faz o SAM pegar só o tronco, sem braços) e não pode ser o quadro
  // inteiro (aí o SAM fica com a parede e tira a pessoa), nem estreita (12–88% cortou os cotovelos e o
  // SAM deixou os braços de fora). 4–96% da largura, de 20% da altura até embaixo. Plano diferente
  // (pessoa de lado, de corpo inteiro): --quadro / --so-teste e passe --ponto/--caixa.
  if (!caixa) caixa = [Math.round(largura * 0.04), Math.round(altura * 0.2), Math.round(largura * 0.96), altura];

  fs.mkdirSync(path.dirname(saida), { recursive: true });
  const tmp = fs.mkdtempSync(path.join(path.dirname(saida), ".recorte-tmp-"));
  const limpar = () => { if (!opt.manter) try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} };
  process.on("exit", limpar);

  try {
    // 1) trecho reduzido (o original não é tocado)
    log(`Trecho: ${inicio.toFixed(2)} s → ${(inicio + duracao).toFixed(2)} s (${total} quadros a ${fps} fps), ${largura}×${altura}`);
    const trecho = path.join(tmp, "trecho.mp4");
    let r = rodar("ffmpeg", ["-v", "error", "-y", "-ss", String(inicio), "-i", fonte, "-t", String(duracao), "-an", "-vf", `scale=${largura}:${altura}`, "-r", String(fps), "-c:v", "libx264", "-crf", "14", "-preset", "fast", "-pix_fmt", "yuv420p", trecho]);
    if (r.status !== 0) falhar("ffmpeg não conseguiu cortar o trecho", { stderr: r.stderr.slice(-600) });

    // --quadro: só o 1º quadro com grade, para escolher ponto/caixa
    if (opt.quadro) {
      const q = saida.replace(/\.webm$/i, "") + ".quadro.png";
      r = rodar("ffmpeg", ["-v", "error", "-y", "-i", trecho, "-frames:v", "1", "-vf", "drawgrid=w=100:h=100:t=2:c=white@0.6,drawgrid=w=500:h=500:t=4:c=yellow@0.8", q]);
      if (r.status !== 0) falhar("ffmpeg não conseguiu gravar o quadro", { stderr: r.stderr.slice(-400) });
      const res = { ok: true, quadro: q, largura, altura, grade: "linhas brancas a cada 100 px, amarelas a cada 500 px", pontoPadrao: ponto, caixaPadrao: caixa };
      if (comoJson) console.log(JSON.stringify(res)); else log(`Quadro com grade: ${q} (${largura}×${altura}; branco a cada 100 px, amarelo a cada 500 px). Padrão: --ponto ${ponto.join(",")} --caixa ${caixa.join(",")}`);
      return;
    }

    // 2a) teste rápido no 1º quadro: a máscara pegou a pessoa?
    log(`Testando o 1º quadro (ponto ${ponto.join(",")}, caixa ${caixa.join(",")})…`);
    const tT = Date.now();
    const passosTeste = [
      { command: "roto.model.select", params: { id: opt.modelo, wait: true } },
      { command: "file.import", params: { paths: [trecho], newComp: true } },
      // com track:false a máscara não é calculada antes de salvar (o quadro sai vazio); 2 quadros acompanhados
      { command: "objectMatte.apply", params: { point: ponto, box: caixa, frame: 0, track: true, after: 1 } },
      { command: "objectMatte.propagate", params: { direction: "forward", wait: true } },
      { command: "objectMatte.freeze", params: { wait: true } },
    ];
    fs.writeFileSync(path.join(tmp, "teste.json"), JSON.stringify(passosTeste));
    const projTeste = path.join(tmp, "teste.ecproj");
    r = rodar(CLI, ["--empty", "run", "--commands", path.join(tmp, "teste.json"), "--save-as", projTeste, "--json"], { cwd: tmp });
    if (r.status !== 0 || !fs.existsSync(projTeste)) falhar("o EffectCraft não conseguiu fazer o teste do 1º quadro", { stderr: (r.stderr || "").slice(-800), stdout: (r.stdout || "").slice(-800) });
    const pngTeste = path.join(tmp, "teste.png");
    r = rodar(CLI, ["--project", projTeste, "render-frame", "--comp", "trecho", "--frame", "0", "--transparent", "--out", pngTeste]);
    if (r.status !== 0 || !fs.existsSync(pngTeste)) falhar("o EffectCraft não renderizou o quadro de teste", { stderr: (r.stderr || "").slice(-600) });
    const mt = medirAlfa(pngTeste, largura, altura);
    const verTeste = saida.replace(/\.webm$/i, "") + ".teste.png";
    rodar("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=#e0218a:s=${largura}x${altura}`, "-i", pngTeste, "-filter_complex", "overlay,drawgrid=w=100:h=100:t=1:c=white@0.4", "-frames:v", "1", verTeste]);
    const segTeste = (Date.now() - tT) / 1000;
    const pctTxt = mt.cobertura == null ? "?" : (mt.cobertura * 100).toFixed(0) + "%";
    log(`  teste em ${segTeste.toFixed(0)} s: máscara cobre ${pctTxt} do quadro`);
    let motivo = null;
    if (mt.cobertura == null) motivo = "não consegui medir a máscara do teste";
    else if (mt.cantoEsq > 0.5 && mt.cantoDir > 0.5) motivo = "a máscara pegou o fundo (os dois cantos de cima ficaram visíveis)";
    else if (mt.cobertura < 0.03) motivo = `a máscara ficou quase vazia (${pctTxt} do quadro)`;
    else if (mt.cobertura > 0.85) motivo = `a máscara cobre quase tudo (${pctTxt} do quadro)`;
    if (motivo) falhar(`${motivo}. Veja ${verTeste} (o que ficou visível sobre rosa) e rode de novo com --ponto/--caixa (use --quadro para ver as coordenadas).`, { teste: verTeste, medidas: mt, ponto, caixa });
    if (opt["so-teste"]) {
      const res = { ok: true, teste: verTeste, medidas: mt, ponto, caixa, largura, altura, segundos: +segTeste.toFixed(1) };
      if (comoJson) console.log(JSON.stringify(res)); else log(`Teste ok. Confira ${verTeste} (braços e mãos vieram?) e rode sem --so-teste com o mesmo --ponto/--caixa.`);
      return;
    }

    // 2b) recorte no EffectCraft
    log(`Recortando com ${opt.modelo} (ponto ${ponto.join(",")}, caixa ${caixa.join(",")})…`);
    const passos = [
      { command: "roto.model.select", params: { id: opt.modelo, wait: true } },
      { command: "file.import", params: { paths: [trecho], newComp: true } },
      { command: "objectMatte.apply", params: { point: ponto, box: caixa, frame: 0, track: true, after: Math.max(1, total - 1) } },
      { command: "objectMatte.propagate", params: { direction: "forward", wait: true } },
      { command: "objectMatte.freeze", params: { wait: true } },
    ];
    fs.writeFileSync(path.join(tmp, "passos.json"), JSON.stringify(passos, null, 1));
    const proj = path.join(tmp, "recorte.ecproj");
    const tR = Date.now();
    r = rodar(CLI, ["--empty", "run", "--commands", path.join(tmp, "passos.json"), "--save-as", proj, "--json"], { cwd: tmp });
    if (r.status !== 0 || !fs.existsSync(proj)) falhar("o EffectCraft não conseguiu recortar", { stderr: (r.stderr || "").slice(-800), stdout: (r.stdout || "").slice(-800) });
    const segRecorte = (Date.now() - tR) / 1000;
    log(`  recorte pronto em ${segRecorte.toFixed(0)} s`);

    // 3) quadros com alfa, um por um (ver nota no topo), em paralelo
    const pasta = path.join(tmp, "quadros");
    fs.mkdirSync(pasta);
    const comp = path.basename(trecho, path.extname(trecho));
    const tQ = Date.now();
    let prox = 0, feitos = 0;
    const falhas = [];
    async function trabalhador() {
      while (prox < total) {
        const n = prox++;
        const out = path.join(pasta, `q_${String(n).padStart(4, "0")}.png`);
        let res = await rodarAsync(CLI, ["--project", proj, "render-frame", "--comp", comp, "--frame", String(n), "--transparent", "--out", out]);
        if (res.code !== 0 || !fs.existsSync(out)) res = await rodarAsync(CLI, ["--project", proj, "render-frame", "--comp", comp, "--frame", String(n), "--transparent", "--out", out]);
        if (res.code !== 0 || !fs.existsSync(out)) falhas.push({ quadro: n, erro: res.err.slice(-300) });
        feitos++;
        if (!comoJson && (feitos % 15 === 0 || feitos === total)) process.stdout.write(`\r  quadros ${feitos}/${total}`);
      }
    }
    await Promise.all(Array.from({ length: Math.min(workers, total) }, trabalhador));
    if (!comoJson) process.stdout.write("\n");
    if (falhas.length) falhar(`${falhas.length} quadro(s) não renderizaram`, { falhas: falhas.slice(0, 5) });
    const segQuadros = (Date.now() - tQ) / 1000;

    // 4) conferir que não saiu vazio (o defeito do render completo)
    const meio = path.join(pasta, `q_${String(Math.floor(total / 2)).padStart(4, "0")}.png`);
    const mm = medirAlfa(meio, largura, altura);
    const cobertura = mm.cobertura;
    if (cobertura !== null && cobertura < 0.005) falhar("o recorte saiu vazio (nenhum pixel visível no quadro do meio). Ajuste --ponto/--caixa para cair em cima da pessoa.");
    if (mm.cantoEsq > 0.5 && mm.cantoDir > 0.5) falhar("no meio do trecho a máscara passou a pegar o fundo (os dois cantos de cima ficaram visíveis). Ajuste --ponto/--caixa ou recorte um trecho menor.", { medidas: mm });

    // 5) WebM VP9 com alfa
    log("Gerando o WebM com transparência…");
    r = rodar("ffmpeg", ["-v", "error", "-y", "-framerate", String(fps), "-i", path.join(pasta, "q_%04d.png"), "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "30", "-row-mt", "1", "-auto-alt-ref", "0", saida]);
    if (r.status !== 0 || !fs.existsSync(saida)) falhar("ffmpeg não conseguiu gerar o WebM", { stderr: r.stderr.slice(-600) });

    const res = {
      ok: true,
      saida,
      fonte,
      inicio: +inicio.toFixed(3),
      duracao: +duracao.toFixed(3),
      fps,
      quadros: total,
      largura,
      altura,
      ponto,
      caixa,
      modelo: opt.modelo,
      cobertura: cobertura === null ? null : +cobertura.toFixed(3),
      tempo: { teste: +segTeste.toFixed(1), recorte: +segRecorte.toFixed(1), quadros: +segQuadros.toFixed(1), total: +((Date.now() - t0) / 1000).toFixed(1) },
      tamanhoMB: +(fs.statSync(saida).size / 1048576).toFixed(2),
      em: new Date().toISOString(),
      ferramenta: "EffectCraft " + (rodar(CLI, ["--empty", "info"]).stdout.match(/EffectCraft ([\d.]+)/) || [])[1],
      temporario: opt.manter ? tmp : null,
    };
    fs.writeFileSync(saida + ".json", JSON.stringify(res, null, 2));
    if (comoJson) console.log(JSON.stringify(res));
    else {
      log(`Pronto: ${saida} (${res.tamanhoMB} MB, ${res.tempo.total} s no total; pessoa ocupa ${(res.cobertura * 100).toFixed(0)}% do quadro do meio)`);
      log(`No HyperFrames: <video class="clip" … src="assets/${path.basename(saida)}" muted playsinline> por cima da filmagem, no mesmo tempo do trecho (início ${res.inicio} s da gravação).`);
    }
  } catch (e) {
    falhar(e.message);
  }
}
main();
