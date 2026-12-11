// EditClau - Criado por Mateus Silva, 2026
// Oficina de efeitos do motion: monta uma composição no EffectCraft portátil a partir de uma receita
// (efeitos/<nome>.js), renderiza e entrega o efeito pronto para entrar no HyperFrames. Tudo local, sem créditos.
// O HyperFrames continua montando o vídeo; aqui sai só o que ele não faz bem: partículas, estilhaços, luz,
// brilho forte, transições de luz e 3D com luz, sombra e câmera.
//
// Uso:
//   node efeito.js --lista                         receitas e os parâmetros de cada uma
//   node efeito.js <receita> --saida "<arquivo>" [--<parâmetro> valor ...]
//        [--largura 1920 --altura 1080 --fps 30] [--rascunho] [--fundo "<vídeo>" [--fundo-inicio s]]
//        [--quadros 0.5,1,2] [--mov] [--manter] [--json]
//
//   --rascunho  metade da resolução e qualidade de rascunho: para conferir tempo e posição rápido.
//   --fundo     vídeo para a prévia do efeito transparente (sem ele, fundo escuro). Só a prévia; o efeito sai sozinho.
//   --quadros   instantes (s) da tira de conferência; padrão: os da receita (meio dos movimentos incluído).
//   --mov       grava também "<saída>.mov" (ProRes 4444 com alfa) para Premiere/CapCut, quando o efeito é transparente.
//
// Grava "<saída>.webm" (efeito transparente, VP9 com alfa) ou "<saída>.mp4" (efeito que já traz a filmagem, como
// a transição entre takes), "<saída>.composto.mp4" (prévia sobre o --fundo, quando transparente),
// "<saída>.quadros.jpg" (tira com o tempo escrito), "<saída>.ecproj" (o projeto, abre no EffectCraft para ajuste
// à mão) e "<saída>.json" (receita, parâmetros, tempos). Vídeos de entrada são lidos direto, nunca alterados.
// Antivírus: só chama effectcraft-cli.exe, ffmpeg e ffprobe direto (spawn, sem shell).
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const FERR = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "EditClau", "ferramentas");
const PASTA_RECEITAS = path.join(__dirname, "efeitos");

// ---------- argumentos
const argv = process.argv.slice(2);
const opt = {}, soltos = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) { soltos.push(a); continue; }
  const k = a.slice(2);
  if (["json", "manter", "mov", "rascunho", "lista"].includes(k)) opt[k] = true;
  else opt[k] = argv[++i];
}
const comoJson = !!opt.json;
const log = (...m) => { if (!comoJson) console.log(...m); };
function falhar(msg, extra) {
  if (comoJson) console.log(JSON.stringify({ ok: false, erro: msg, ...extra }));
  else console.error("ERRO: " + msg);
  process.exit(1);
}

// ---------- receitas
const receitas = () => fs.readdirSync(PASTA_RECEITAS).filter((f) => /\.js$/.test(f)).map((f) => f.replace(/\.js$/, ""));
const carregar = (nome) => {
  const f = path.join(PASTA_RECEITAS, nome.replace(/[^\w-]/g, "") + ".js");
  if (!fs.existsSync(f)) falhar(`receita "${nome}" não existe. Receitas: ${receitas().join(", ")}`);
  return require(f);
};
if (opt.lista) {
  // padrão que depende do tamanho do quadro: mostra o valor no 1920×1080
  const padrao = (d) => (typeof d.padrao === "function" ? d.padrao({ W: 1920, H: 1080 }) + " no 1920×1080" : d.padrao);
  const lista = receitas().map((n) => { const r = carregar(n); return { receita: n, descricao: r.descricao, saida: r.alfa ? "webm transparente" : "mp4",
    params: Object.fromEntries(Object.entries(r.params).map(([k, d]) => [k, { ...d, padrao: padrao(d) }])) }; });
  if (comoJson) console.log(JSON.stringify({ ok: true, receitas: lista }, null, 2));
  else for (const r of lista) {
    console.log(`\n${r.receita}  (${r.saida})\n  ${r.descricao}`);
    for (const [k, p] of Object.entries(r.params)) console.log(`  --${k.padEnd(14)} ${p.desc}${p.padrao !== undefined ? ` (padrão: ${p.padrao})` : ""}`);
  }
  process.exit(0);
}
if (!soltos[0]) falhar("informe a receita (node efeito.js --lista mostra as que existem)");
const R = carregar(soltos[0]);
if (!opt.saida) falhar('informe --saida "<arquivo>"');
const base = path.resolve(opt.saida).replace(/\.(webm|mp4|mov)$/i, "");
fs.mkdirSync(path.dirname(base), { recursive: true });

// ---------- ferramentas
const CLI = [process.env.EFFECTCRAFT_CLI, path.join(FERR, "effectcraft", "effectcraft-cli.exe")].filter(Boolean).find((c) => fs.existsSync(c));
if (!CLI) falhar(`EffectCraft não encontrado em ${path.join(FERR, "effectcraft")}. Veja regras/recorte.md → "Instalar num PC".`);
for (const t of ["ffmpeg", "ffprobe"]) if (spawnSync(t, ["-version"], { windowsHide: true }).error) falhar(`${t} não encontrado no PATH`);
const rodar = (cmd, args, o = {}) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", windowsHide: true, maxBuffer: 256 * 1024 * 1024, ...o });
  if (r.error) falhar(`${path.basename(cmd)}: ${r.error.message}`);
  return r;
};
function sondar(arq) {
  const r = rodar("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", arq]);
  try { const j = JSON.parse(r.stdout); return { w: j.streams[0].width, h: j.streams[0].height, dur: Number(j.format.duration) }; }
  catch { falhar("não consegui ler o vídeo com o ffprobe: " + arq); }
}

// ---------- parâmetros: os da receita, com padrão; tipo num/texto/cor/video/ponto
const W = Math.round(Number(opt.largura) || 1920), H = Math.round(Number(opt.altura) || 1080), FPS = Number(opt.fps) || 30;
const conhecidos = new Set(["saida", "largura", "altura", "fps", "fundo", "fundo-inicio", "quadros", "json", "manter", "mov", "rascunho"]);
for (const k of Object.keys(opt)) if (!conhecidos.has(k) && !(k in R.params)) falhar(`--${k} não é parâmetro de "${soltos[0]}". Parâmetros: ${Object.keys(R.params).map((x) => "--" + x).join(" ")}`);
const p = {};
for (const [k, d] of Object.entries(R.params)) {
  let v = opt[k] ?? (typeof d.padrao === "function" ? d.padrao({ W, H }) : d.padrao);
  if (v === undefined) { if (d.obrigatorio) falhar(`informe --${k} (${d.desc})`); continue; }
  if (d.tipo === "num") { v = Number(v); if (!Number.isFinite(v)) falhar(`--${k} precisa ser um número`); }
  if (d.tipo === "ponto") { v = Array.isArray(v) ? v : String(v).split(/[,;\s]+/).map(Number); if (v.length !== 2 || v.some((x) => !Number.isFinite(x))) falhar(`--${k} precisa de x,y`); }
  if (d.tipo === "cor" && !/^#[0-9a-f]{6}$/i.test(v)) falhar(`--${k} precisa de uma cor #rrggbb`);
  if (d.tipo === "video") { v = path.resolve(v); if (!fs.existsSync(v)) falhar(`--${k}: vídeo não encontrado: ${v}`); }
  p[k] = v;
}

// ---------- ajudas para as receitas: curvas no relógio do vídeo (expressões), cor, vídeos de entrada
const lim = (ini, dur) => `var p=Math.min(1,Math.max(0,(time-(${ini}))/${dur}));`;
const ctx = {
  W, H, FPS,
  // devolvem uma expressão que termina com o valor "e" de 0 a 1 (use: `${ctx.out3(a,b)}e*100`)
  out3: (ini, dur) => `${lim(ini, dur)}var e=1-Math.pow(1-p,3);`, // entrada que desacelera (power3.out)
  in2: (ini, dur) => `${lim(ini, dur)}var e=p*p;`, // saída que acelera suave (power2.in)
  inOut2: (ini, dur) => `${lim(ini, dur)}var e=p<0.5?2*p*p:1-Math.pow(-2*p+2,2)/2;`, // A→B dentro da tela (curva S)
  inOut3: (ini, dur) => `${lim(ini, dur)}var e=p<0.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;`,
  rgb: (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).concat(1),
  // vídeo de entrada: importa o arquivo como está e põe na comp a partir de "inicio" (s do arquivo), cobrindo o quadro
  videos: [], escala: 100,
  video(arq, inicio = 0) {
    const s = sondar(arq);
    if (inicio + 0.05 >= s.dur) falhar(`o início ${inicio} s passa do fim de ${path.basename(arq)} (${s.dur.toFixed(2)} s)`);
    this.videos.push({ arq, inicio, ...s });
    const nome = path.basename(arq);
    // cobre o quadro inteiro (sem barras), centrado; a escala fica em ctx.escala para a receita animar em cima dela
    this.escala = Math.max(W / s.w, H / s.h) * 100;
    return [["file.import", { paths: [arq] }], ["layer.addItem", { item: nome, time: -inicio }],
      ["prop.set", { path: "transform/position", value: [W / 2, H / 2, 0] }], ["prop.set", { path: "transform/scale", value: [this.escala, this.escala, 100] }]];
  },
};
const M = R.montar(p, ctx);
const dur = M.duracao;
const passos = [["comp.new", { name: "efeito", width: W, height: H, frameRate: FPS, duration: dur, ...(M.comp || {}) }], ...M.passos];

// ---------- montar e renderizar
const tmp = fs.mkdtempSync(path.join(path.dirname(base), ".efeito-tmp-"));
const proj = base + ".ecproj";
const t0 = Date.now();
fs.writeFileSync(path.join(tmp, "passos.json"), JSON.stringify(passos.map(([command, params]) => ({ command, params: params || {} }))));
fs.rmSync(proj, { force: true });
let r = rodar(CLI, ["--empty", "--save-as", proj, "run", "--commands", path.join(tmp, "passos.json")], { cwd: tmp });
fs.writeFileSync(path.join(tmp, "montar.log"), (r.stdout || "") + "\n---\n" + (r.stderr || ""));
if (r.status !== 0 || !fs.existsSync(proj)) falhar("o EffectCraft não montou a receita", { stderr: (r.stderr || "").slice(-1200) });
// expressão com erro vira valor parado sem aviso: confere cada uma no meio do efeito
const erros = [];
r =rodar(CLI, ["--project", proj, "script", "--eval", "var out=[];var c=app.project.activeItem||app.project.item(1);for(var i=1;i<=c.numLayers;i++){var L=c.layer(i);(function v(g){for(var j=1;j<=g.numProperties;j++){var q=g.property(j);if(q.numProperties!==undefined&&q.numProperties>0)v(q);else if(q.expressionEnabled&&q.expressionError)out.push(L.name+' / '+q.name+': '+q.expressionError);}})(L);}out.join('\\n')"], { cwd: tmp });
if (r.status === 0) { let s = r.stdout.trim(); try { s = JSON.parse(s); } catch {} if (/\S/.test(s)) erros.push(...String(s).split(/\r?\n/)); }
if (erros.length) falhar("expressão com erro na receita: " + erros.join("; "));
const tMontar = (Date.now() - t0) / 1000;

const alfa = !!R.alfa, ext = alfa ? ".webm" : ".mp4", out = base + ext;
const extra = opt.rascunho ? ["--resolution", "half", "--quality", "draft"] : ["--quality", "best"];
log(`Renderizando ${path.basename(out)} (${dur} s${opt.rascunho ? ", rascunho" : ""})…`);
const t1 = Date.now();
r = rodar(CLI, ["--project", proj, "render", "--comp", "efeito", "--out", out, "--format", alfa ? "webm" : "h264", ...(alfa ? ["--channels", "rgba"] : []), "--audio", "off", ...extra], { cwd: tmp });
fs.writeFileSync(path.join(tmp, "render.log"), (r.stdout || "") + "\n---\n" + (r.stderr || ""));
if (r.status !== 0 || !fs.existsSync(out)) {
  const txt = (r.stderr || "") + (r.stdout || "");
  falhar(/memory|mem[oó]ria|alloc/i.test(txt) ? "o EffectCraft ficou sem memória: feche outros programas ou use --rascunho" : "o EffectCraft não renderizou o efeito", { stderr: txt.slice(-800) });
}
const tRender = (Date.now() - t1) / 1000;
if (alfa && opt.mov) {
  r = rodar(CLI, ["--project", proj, "render", "--comp", "efeito", "--out", base + ".mov", "--format", "prores", "--prores", "4444", "--channels", "rgba", "--audio", "off", ...extra], { cwd: tmp });
  if (r.status !== 0) log("aviso: o .mov não saiu: " + (r.stderr || "").slice(-300));
}

// ---------- prévia sobre um fundo (só quando transparente) e tira de quadros
let previa = out;
if (alfa) {
  previa = base + ".composto.mp4";
  const fundo = opt.fundo
    ? ["-ss", String(Number(opt["fundo-inicio"]) || 0), "-t", String(dur), "-i", path.resolve(opt.fundo)]
    : ["-f", "lavfi", "-t", String(dur), "-i", `color=c=0x0d1326:s=${W}x${H}:r=${FPS}`];
  r = rodar("ffmpeg", ["-v", "error", "-y", ...fundo, "-c:v", "libvpx-vp9", "-i", out, "-filter_complex",
    `[0]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},format=yuv420p[b];[1]scale=${W}:${H}[e];[b][e]overlay=0:0:shortest=1,format=yuv420p`,
    "-c:v", "libx264", "-crf", "18", "-an", previa]);
  if (r.status !== 0) { log("aviso: a prévia composta não saiu: " + (r.stderr || "").slice(-300)); previa = null; }
}
const quadros = (opt.quadros ? String(opt.quadros).split(/[,;\s]+/).map(Number) : M.quadros || [0.25, 0.5, 0.75].map((f) => f * dur)).filter((t) => Number.isFinite(t) && t >= 0 && t < dur);
const tira = base + ".quadros.jpg";
if (previa && quadros.length) {
  const cw = 480, ch = Math.round((cw * H) / W / 2) * 2, cols = Math.min(4, quadros.length);
  const sel = quadros.map((t, i) => `[0]trim=start=${t}:duration=${(1.5 / FPS).toFixed(3)},setpts=PTS-STARTPTS,scale=${cw}:${ch},drawtext=text='${t.toFixed(2)} s':x=10:y=10:fontsize=24:fontcolor=yellow:box=1:boxcolor=black@0.6[q${i}]`).join(";");
  const junta = quadros.length === 1 ? "[q0]null" : `${quadros.map((_, i) => `[q${i}]`).join("")}xstack=inputs=${quadros.length}:layout=${quadros.map((_, i) => `${(i % cols) * cw}_${Math.floor(i / cols) * ch}`).join("|")}:fill=black`;
  r = rodar("ffmpeg", ["-v", "error", "-y", "-i", previa, "-filter_complex", `${sel};${junta}`, "-frames:v", "1", tira]);
  if (r.status !== 0) log("aviso: a tira de quadros não saiu: " + (r.stderr || "").slice(-300));
}

const versao = (rodar(CLI, ["--empty", "info"]).stdout.match(/EffectCraft ([\d.]+)/) || [])[1];
const info = {
  ok: true, receita: soltos[0], saida: out, transparente: alfa, mov: alfa && opt.mov && fs.existsSync(base + ".mov") ? base + ".mov" : null,
  composto: alfa ? previa : null, quadros: fs.existsSync(tira) ? tira : null, projeto: proj,
  largura: W, altura: H, fps: FPS, duracao: dur, rascunho: !!opt.rascunho, parametros: p, entradas: ctx.videos.map((v) => ({ arq: v.arq, inicio: v.inicio })),
  tempos: { montar: +tMontar.toFixed(1), render: +tRender.toFixed(1) }, ferramenta: "EffectCraft " + (versao || "?"), em: new Date().toISOString(),
};
fs.writeFileSync(base + ".json", JSON.stringify(info, null, 2));
if (!opt.manter) fs.rmSync(tmp, { recursive: true, force: true });
if (comoJson) console.log(JSON.stringify(info));
else {
  log(`✔ ${out} (render ${tRender.toFixed(1)} s)`);
  if (info.composto) log(`  prévia: ${info.composto}`);
  if (info.quadros) log(`  confira os quadros: ${info.quadros}`);
  log(`  projeto (abre no EffectCraft): ${proj}`);
}
