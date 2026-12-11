// EditClau - Criado por Mateus Silva, 2026
// Transcrição única do EditClau (05/12/2026): mapa do vídeo, separador de voz e decupagem usam esta, com o faster-whisper
// medium. Uso: node transcrever.js "<vídeo ou áudio>" [--saida arquivo.json]
// grava <arquivo sem extensão>.transcript.json = [{ text, start, end }] (o que a Montagem lê).
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const { spawnSync } = require("child_process");

function python() {
  const port = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "EditClau", "ferramentas", "python", "python.exe");
  for (const py of [port, "python"]) {
    const r = spawnSync(py, ["-c", "import faster_whisper"], { windowsHide: true });
    if (!r.error && r.status === 0) return py;
  }
  return null;
}
// segmentos com as palavras; lança Error com o motivo
function transcrever(arq) {
  const py = python();
  if (!py) throw new Error("falta o Python com o faster-whisper (veja regras/instalacao.md)");
  const r = spawnSync(py, [path.join(__dirname, "transcrever.py"), arq], { encoding: "utf8", windowsHide: true, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
  if (r.error || r.status !== 0) throw new Error(String(r.stderr || r.error?.message || "").trim().split("\n").pop() || "a transcrição falhou");
  return JSON.parse(r.stdout.trim().split("\n").pop());
}
module.exports = { transcrever };

if (require.main === module) {
  const args = process.argv.slice(2), i = args.indexOf("--saida"), saida = i >= 0 ? args.splice(i, 2)[1] : null;
  if (!args[0] || !fs.existsSync(args[0])) { console.error('Uso: node transcrever.js "<vídeo ou áudio>" [--saida arquivo.json]'); process.exit(1); }
  try {
    const arq = path.resolve(args[0]), t = transcrever(arq);
    const palavras = t.segmentos.flatMap((s) => s.palavras.map((w) => ({ text: w.p, start: w.t, end: w.fim })));
    const f = saida ? path.resolve(saida) : path.join(path.dirname(arq), path.basename(arq, path.extname(arq)) + ".transcript.json");
    fs.writeFileSync(f, JSON.stringify(palavras, null, 2), "utf8");
    console.log(`✔ ${palavras.length} palavras (faster-whisper medium, ${t.onde}) → ${f}`);
  } catch (e) { console.error("✖ " + e.message); process.exit(1); }
}
