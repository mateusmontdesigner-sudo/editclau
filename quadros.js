// EditClau - Criado por Mateus Silva, 2026
// Quadros das notas da revisão, para o Claude VER o que está aplicando (ele enxerga imagens, não assiste vídeo).
// Uso: node quadros.js "<pasta do projeto>" antes  [r2]   -> o quadro de cada nota como o projeto está agora (antes de mexer)
//      node quadros.js "<pasta do projeto>" depois [r2]   -> os mesmos quadros depois de mexer, e o antes | depois lado a lado
// Saída: renders/editclau/quadros/<rodada>/{antes,depois,comparar}/NN.jpg  (e a lista no terminal, para abrir cada imagem)
//
// Conferência profunda de UMA nota (20/12/2026, regras/revisao.md): vários quadros em vez de um só.
//      node quadros.js "<pasta>" antes|depois [r2] --nota 2 --trecho 3.2-5.4 [--passo 3]   -> movimento: todos os quadros do trecho
//      node quadros.js "<pasta>" antes|depois [r2] --nota 2 --em 2.0,3.1,4.2               -> coisa parada: só esses instantes
// Grava em <rodada>/trecho-NN/: os quadros, <fase>.mp4 com TODOS eles (para o escanear.js medir) e folhas com 1 a cada --passo
// (padrão 3 no trecho, 1 no --em). No "depois", cada casa da folha é o par antes | depois.
//
// Projeto HyperFrames (revisão ao vivo, 08/11/2026): os quadros saem direto do código pelo "hyperframes snapshot --at" (o mesmo
// navegador do render, só nos instantes das notas, numa passada), então NÃO precisa renderizar a prévia inteira para conferir.
// Sem HyperFrames, ou se o snapshot falhar, usa a prévia renderizada (renders/editclau/previa.mp4).
const fs = require("fs");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");

const dir = path.resolve(process.argv[2] || ".").replace(/[\\/]+$/, "");
const fase = (process.argv[3] || "antes").toLowerCase();
if (!["antes", "depois"].includes(fase)) { console.error('Fase deve ser "antes" ou "depois".'); process.exit(1); }
// IA em caixa isolada (ex.: Codex, 22/12/2026): o navegador do HyperFrames não abre lá dentro e o comando travava mais de 1 min. Avisa na hora
if (process.env.CODEX_SANDBOX_NETWORK_DISABLED === "1" || /[\\/]Packages[\\/][^\\/]+[\\/]AC([\\/]|$)/i.test(process.env.LOCALAPPDATA || "")) {
  console.log("Os quadros não abrem dentro da sua proteção, e isso é esperado: não tente de novo nem peça para desligar a proteção.\nAplique a mudança mesmo assim. Deixe a nota \"pendente\", com a resposta começando por \"Aplicada, aguardando conferência:\", e anote no diário: proximo \"conferir os quadros da rodada\". Quem confere é o editor ou o Claude (regras/manual.md, \"IA em caixa isolada\").");
  process.exit(3);
}
let rev;
try { rev = JSON.parse(fs.readFileSync(path.join(dir, "REVISAO.json"), "utf8")); } catch { console.error("Não achei o REVISAO.json em " + dir); process.exit(1); }
const rodadas = rev.rodadas || [];
// rodada pedida, ou a última pronta para o Claude (antes) / a última finalizada ou aplicada (depois)
const pedida = process.argv[4] && !process.argv[4].startsWith("--") ? process.argv[4] : null;
const opc = (nome) => { const i = process.argv.indexOf("--" + nome); return i >= 0 ? process.argv[i + 1] : undefined; };
const rodada = pedida ? rodadas.find((r) => r.id === pedida.toLowerCase())
  : [...rodadas].reverse().find((r) => (fase === "antes" ? ["finalizada"] : ["finalizada", "aplicada"]).includes(r.status)) || rodadas[rodadas.length - 1];
if (!rodada?.notas?.length) { console.error("Nenhuma nota nessa rodada."); process.exit(1); }

const fps = rev.fps || 30;
const base = path.join(dir, "renders", "editclau", "quadros", rodada.id);
const pasta = (f) => { const p = path.join(base, f); fs.mkdirSync(p, { recursive: true }); return p; };
const ff = (args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { windowsHide: true });
const notas = rodada.notas.slice().sort((a, b) => a.frame - b.frame);
const tempo = (n) => +((n.frame + 0.5) / fps).toFixed(3); // meio do quadro, para não cair no anterior

const ehHF = fs.existsSync(path.join(dir, "hyperframes.json")) && fs.existsSync(path.join(dir, "index.html"));
const previa = path.join(dir, "renders", "editclau", "previa.mp4");

// Conferência profunda (--trecho / --em): trata só esse pedaço e sai, sem tocar nos quadros das notas
if (opc("trecho") !== undefined || opc("em") !== undefined) { trecho(); process.exit(0); }

function snapshot(ats, nome) {
  const tmp = path.join(dir, ".hyperframes", nome);
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const r = spawnSync("cmd.exe", ["/d", "/s", "/c", "npx", "hyperframes", "snapshot", ".", "--at", ats.join(","), "--no-end", "--keep", "-o", tmp], { cwd: dir, windowsHide: true, encoding: "utf8", maxBuffer: 1 << 26 });
  const achados = Object.fromEntries(ats.map((s) => [s, path.join(tmp, `at-${s}s.png`)]).filter(([, f]) => fs.existsSync(f)));
  if (r.status === 0 && Object.keys(achados).length === ats.length) return achados;
  console.log(`(Não consegui os quadros direto do código${r.status !== 0 ? ": " + String(r.stderr || r.stdout || "").trim().split(/\r?\n/).pop() : ""}; uso a prévia renderizada.)`);
  // antivírus apagou o HyperFrames (21/12/2026): dizer de uma vez, para o Claude avisar o editor em vez de tentar de novo
  try { const fer = require("./ferramentas"); if (fer.hyperframesBarrado()) console.log("AVISO: " + fer.AVISO_HF); } catch {}
  return null;
}

function trecho() {
  const nn = String(Number(opc("nota") || 1)).padStart(2, "0");
  let quadros, passo;
  if (opc("trecho") !== undefined) {
    const [de, ate] = String(opc("trecho")).split("-").map(Number);
    if (!(de >= 0 && ate > de)) { console.error("Use --trecho <início>-<fim> em segundos (ex.: 3.2-5.4)."); process.exit(1); }
    if (ate - de > 10) { console.error("Trecho de mais de 10 s: confira em pedaços."); process.exit(1); }
    const a = Math.floor(de * fps), b = Math.ceil(ate * fps);
    quadros = Array.from({ length: b - a }, (_, i) => a + i);
    passo = Math.max(1, Number(opc("passo") || 3));
  } else {
    quadros = [...new Set(String(opc("em")).split(",").map(Number).filter((t) => t >= 0).map((t) => Math.floor(t * fps)))].sort((x, y) => x - y);
    passo = Math.max(1, Number(opc("passo") || 1));
  }
  if (!quadros.length) { console.error("Nenhum instante para conferir."); process.exit(1); }
  const raiz = path.join(base, `trecho-${nn}`), saida = path.join(raiz, fase);
  fs.rmSync(saida, { recursive: true, force: true }); fs.mkdirSync(saida, { recursive: true });
  const ats = quadros.map((q) => +((q + 0.5) / fps).toFixed(3));
  if (ehHF) console.log(`Tirando ${quadros.length} quadro(s) do código: leva cerca de ${Math.round(15 + quadros.length * 0.9)} s...`);
  const achados = ehHF ? snapshot(ats, "editclau-quadros-trecho") : null;
  if (!achados && !fs.existsSync(previa)) { console.error("Não consegui os quadros: o snapshot falhou e não há prévia renderizada."); process.exit(1); }
  const nome = (i) => path.join(saida, `${String(i + 1).padStart(4, "0")}.jpg`);
  quadros.forEach((q, i) => ff([...(achados ? ["-i", achados[ats[i]]] : ["-ss", ats[i].toFixed(3), "-i", previa]), "-frames:v", "1", "-vf", "scale=-2:720", "-q:v", "3", nome(i)]));
  if (achados) fs.rmSync(path.dirname(Object.values(achados)[0]), { recursive: true, force: true }); // PNGs grandes: já viraram JPG
  const video = path.join(raiz, `${fase}.mp4`);
  if (opc("trecho") !== undefined) ff(["-framerate", String(fps), "-i", path.join(saida, "%04d.jpg"), "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", video]);

  // folhas 4×3; no "depois", cada casa é o par antes | depois
  const antes = path.join(raiz, "antes"), pares = fase === "depois" && quadros.every((_, i) => fs.existsSync(path.join(antes, path.basename(nome(i)))));
  const escolhidos = quadros.map((q, i) => ({ q, i })).filter(({ i }) => i % passo === 0 || i === quadros.length - 1);
  const casas = path.join(raiz, ".casas"); fs.rmSync(casas, { recursive: true, force: true }); fs.mkdirSync(casas);
  escolhidos.forEach(({ i }, k) => {
    const c = path.join(casas, `${String(k + 1).padStart(4, "0")}.jpg`);
    if (pares) ff(["-i", path.join(antes, path.basename(nome(i))), "-i", nome(i), "-filter_complex", "[0:v]scale=-2:400,pad=iw+6:ih:0:0:color=yellow[a];[1:v]scale=-2:400[b];[a][b]hstack", "-q:v", "3", c]);
    else ff(["-i", nome(i), "-vf", "scale=-2:400", "-q:v", "3", c]);
  });
  const nFolhas = Math.ceil(escolhidos.length / 12), folhas = [];
  for (let p = 0; p < nFolhas; p++) {
    const f = path.join(raiz, `folha-${fase}-${p + 1}.jpg`);
    ff(["-start_number", String(p * 12 + 1), "-i", path.join(casas, "%04d.jpg"), "-vf", "tile=4x3:nb_frames=12:padding=8:color=white", "-frames:v", "1", "-q:v", "3", f]);
    folhas.push({ f, qs: escolhidos.slice(p * 12, p * 12 + 12).map((e) => e.q) });
  }
  fs.rmSync(casas, { recursive: true, force: true });
  if (fase === "depois" && !pares) console.log("(Sem o 'antes' deste mesmo trecho: rode antes de mexer, com o mesmo --trecho ou --em, para ter a comparação.)");
  console.log(`Rodada ${rodada.id.toUpperCase()} · nota ${nn} · ${fase} · ${quadros.length} quadro(s) de ${(quadros[0] / fps).toFixed(2)} s a ${((quadros[quadros.length - 1] + 1) / fps).toFixed(2)} s · ${achados ? "direto do código" : "da prévia renderizada"}`);
  folhas.forEach(({ f, qs }) => console.log(`  folha (da esquerda para a direita, 4 por linha${pares ? "; cada casa: antes | depois" : ""}): ${f}\n    quadros: ${qs.join(", ")}`));
  console.log(`  cada quadro, um por um (0001.jpg = o primeiro da lista): ${saida}`);
  if (opc("trecho") !== undefined) console.log(`  todos os quadros em vídeo, a 720 px de altura (meça com o escanear.js medir; compare em % ou antes × depois): ${video}`);
}

// 1) quadros direto do código (HyperFrames): uma chamada só com todos os instantes
let fonte = null, pngs = null;
if (ehHF) {
  pngs = snapshot([...new Set(notas.map(tempo))], "editclau-quadros-notas");
  if (pngs) fonte = "código do projeto (hyperframes snapshot, sem render)";
}
// 2) reserva: a prévia renderizada
if (!pngs) {
  if (!fs.existsSync(previa)) { console.error("Não consegui os quadros: o snapshot falhou e não há prévia renderizada (renders/editclau/previa.mp4)."); process.exit(1); }
  fonte = `prévia renderizada de ${new Date(fs.statSync(previa).mtimeMs).toLocaleString("pt-BR")}`;
}

console.log(`Rodada ${rodada.id.toUpperCase()} · ${notas.length} nota(s) · ${fase} · quadros do ${fonte}`);
notas.forEach((n, i) => {
  const nn = String(i + 1).padStart(2, "0"), t = tempo(n);
  const saida = path.join(pasta(fase), `${nn}.jpg`);
  if (pngs) ff(["-i", pngs[t], "-vf", "scale=-2:720", "-q:v", "3", saida]);
  else ff(["-ss", t.toFixed(3), "-i", previa, "-frames:v", "1", "-vf", "scale=-2:720", "-q:v", "3", saida]);
  console.log(`\nNota ${nn} · ${n.tc} · ${n.status}\n  "${String(n.texto).replace(/\s+/g, " ").slice(0, 160)}"\n  ${fase}: ${saida}`);
  // rabisco do editor (círculo, seta, traço) sobre o quadro: aponta o lugar exato; o "depois" compara com o quadro limpo
  if (n.marcacao?.arquivo && fase === "antes") {
    const mc = path.join(dir, n.marcacao.arquivo);
    console.log(fs.existsSync(mc) ? `  marcação do editor (abra: o rabisco aponta o lugar exato): ${mc}` : `  (a nota tem marcação, mas o arquivo sumiu: ${n.marcacao.arquivo})`);
  }
  if (n.ponto) console.log(`  alfinete ${n.ponto.num}: x ${Math.round(n.ponto.x * 100)}% · y ${Math.round(n.ponto.y * 100)}%${n.ponto.forma ? ` · ${n.ponto.forma} até x ${Math.round(n.ponto.x2 * 100)}% · y ${Math.round(n.ponto.y2 * 100)}%` : ""}`);
  if (fase === "depois") {
    const antes = path.join(base, "antes", `${nn}.jpg`);
    if (fs.existsSync(antes)) {
      const comp = path.join(pasta("comparar"), `${nn}.jpg`);
      ff(["-i", antes, "-i", saida, "-filter_complex", "[0:v]scale=-2:720,pad=iw+16:ih:0:0:color=white[a];[1:v]scale=-2:720[b];[a][b]hstack", "-q:v", "3", comp]);
      console.log(`  comparar (antes | depois): ${comp}`);
    } else console.log("  (sem quadro 'antes' desta nota: rode a fase antes da próxima vez)");
  }
});
console.log(`\nAbra cada imagem e confira ${fase === "antes" ? "o que a nota pede antes de mexer" : "se a mudança aparece no quadro antes de marcar a nota como feita"}.`);
// gravação limpa (15/11/2026): no fim da rodada, nada pode ficar por cima da filmagem fora do trecho do efeito
if (fase === "depois" && ehHF) {
  const l = spawnSync(process.execPath, [path.join(__dirname, "limpeza.js"), dir], { encoding: "utf8", windowsHide: true });
  console.log("\n" + String(l.stdout || "").trim());
  if (l.status === 1) console.log("A rodada só termina com a gravação limpa: corrija os itens ✗ acima (regras/montagem.md › Gravação limpa).");
  // qualidade medida (21/11/2026, editor-base/qualidade.md): tempo e linhas dos blocos de texto, margens, áreas seguras, áudio.
  // Modo rápido (sem o contraste do hyperframes check); a checagem completa roda antes de entregar.
  console.log("\nMedindo a qualidade do texto (leva cerca de 1 s por segundo de vídeo)...");
  const q = spawnSync(process.execPath, [path.join(__dirname, "qualidade.js"), dir, "--rapido"], { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 26 });
  console.log(String(q.stdout || q.stderr || "").trim());
  if (q.status === 1) console.log("Corrija os erros ✗ da qualidade antes de dar a rodada como aplicada.");
}
