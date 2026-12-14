// EditClau - Criado por Mateus Silva, 2026
// Quadros das notas da revisão, para o Claude VER o que está aplicando (ele enxerga imagens, não assiste vídeo).
// Uso: node quadros.js "<pasta do projeto>" antes  [r2]   -> o quadro de cada nota como o projeto está agora (antes de mexer)
//      node quadros.js "<pasta do projeto>" depois [r2]   -> os mesmos quadros depois de mexer, e o antes | depois lado a lado
// Saída: renders/editclau/quadros/<rodada>/{antes,depois,comparar}/NN.jpg  (e a lista no terminal, para abrir cada imagem)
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
let rev;
try { rev = JSON.parse(fs.readFileSync(path.join(dir, "REVISAO.json"), "utf8")); } catch { console.error("Não achei o REVISAO.json em " + dir); process.exit(1); }
const rodadas = rev.rodadas || [];
// rodada pedida, ou a última pronta para o Claude (antes) / a última finalizada ou aplicada (depois)
const rodada = process.argv[4] ? rodadas.find((r) => r.id === process.argv[4].toLowerCase())
  : [...rodadas].reverse().find((r) => (fase === "antes" ? ["finalizada"] : ["finalizada", "aplicada"]).includes(r.status)) || rodadas[rodadas.length - 1];
if (!rodada?.notas?.length) { console.error("Nenhuma nota nessa rodada."); process.exit(1); }

const fps = rev.fps || 30;
const base = path.join(dir, "renders", "editclau", "quadros", rodada.id);
const pasta = (f) => { const p = path.join(base, f); fs.mkdirSync(p, { recursive: true }); return p; };
const ff = (args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { windowsHide: true });
const notas = rodada.notas.slice().sort((a, b) => a.frame - b.frame);
const tempo = (n) => +((n.frame + 0.5) / fps).toFixed(3); // meio do quadro, para não cair no anterior

// 1) quadros direto do código (HyperFrames): uma chamada só com todos os instantes
let fonte = null, pngs = null;
const ehHF = fs.existsSync(path.join(dir, "hyperframes.json")) && fs.existsSync(path.join(dir, "index.html"));
if (ehHF) {
  const tmp = path.join(dir, ".hyperframes", "editclau-quadros-notas");
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const ats = [...new Set(notas.map(tempo))];
  const r = spawnSync("cmd.exe", ["/d", "/s", "/c", "npx", "hyperframes", "snapshot", ".", "--at", ats.join(","), "--no-end", "--keep", "-o", tmp], { cwd: dir, windowsHide: true, encoding: "utf8", maxBuffer: 1 << 26 });
  const achados = Object.fromEntries(ats.map((s) => [s, path.join(tmp, `at-${s}s.png`)]).filter(([, f]) => fs.existsSync(f)));
  if (r.status === 0 && Object.keys(achados).length === ats.length) { pngs = achados; fonte = "código do projeto (hyperframes snapshot, sem render)"; }
  else console.log(`(Não consegui os quadros direto do código${r.status !== 0 ? ": " + String(r.stderr || r.stdout || "").trim().split(/\r?\n/).pop() : ""}; uso a prévia renderizada.)`);
}
// 2) reserva: a prévia renderizada
const previa = path.join(dir, "renders", "editclau", "previa.mp4");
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
