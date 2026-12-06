// Modelos de transcrição sem uso (05/12/2026). O EditClau usa só o faster-whisper medium. Com o medium inteiro no PC:
// o small (que o próprio EditClau instalava) sai sozinho, uma vez; os outros (base, large…, Parakeet do HyperFrames)
// podem ser de outro programa e só saem pelo botão Remover da Configuração.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const { hubHF } = require("./ferramentas");
const MINIMO = 1.4e9; // model.bin do medium tem ~1,5 GB

function mediumInteiro(home = os.homedir(), minimo = MINIMO) {
  const snap = path.join(hubHF(home), "models--Systran--faster-whisper-medium", "snapshots");
  try { return fs.readdirSync(snap).some((s) => { try { return fs.statSync(path.join(snap, s, "model.bin")).size >= minimo; } catch { return false; } }); } catch { return false; }
}
function tamanho(d) {
  let n = 0;
  try { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); n += e.isDirectory() ? tamanho(f) : e.isFile() ? fs.statSync(f).size : 0; } } catch {}
  return n;
}
const pastaSmall = (home) => path.join(hubHF(home), "models--Systran--faster-whisper-small");
// [{ nome, pasta, bytes }]; vazio enquanto o medium não estiver inteiro (sem ele, um destes ainda pode ser o que transcreve)
function semUso(home = os.homedir(), minimo) {
  if (!mediumInteiro(home, minimo)) return [];
  const hub = hubHF(home), l = [];
  try { for (const d of fs.readdirSync(hub)) { const m = /^models--.+?--faster-whisper-(.+)$/.exec(d); if (m && m[1] !== "medium") l.push({ nome: "faster-whisper " + m[1], pasta: path.join(hub, d) }); } } catch {}
  const par = path.join(home, ".cache", "hyperframes", "parakeet");
  if (fs.existsSync(par)) l.push({ nome: "Parakeet (HyperFrames)", pasta: par });
  return l.map((x) => ({ ...x, bytes: tamanho(x.pasta) }));
}
// true se apagou o small agora
function limparSmall(home = os.homedir(), minimo) {
  const d = pastaSmall(home);
  if (!mediumInteiro(home, minimo) || !fs.existsSync(d)) return false;
  fs.rmSync(d, { recursive: true, force: true });
  return true;
}
function remover(home = os.homedir(), minimo) {
  let liberado = 0; const falhas = [];
  for (const x of semUso(home, minimo)) {
    try { fs.rmSync(x.pasta, { recursive: true, force: true }); liberado += x.bytes; } catch { falhas.push(x.nome); }
  }
  return { liberado, falhas };
}
module.exports = { mediumInteiro, semUso, limparSmall, remover };
