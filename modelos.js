// EditClau - Criado por Mateus Silva, 2026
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
  const hf = path.join(home, ".cache", "hyperframes");
  const par = path.join(hf, "parakeet"), opc = path.join(hf, "optional");
  if (fs.existsSync(par)) l.push({ nome: "Parakeet (HyperFrames)", pasta: par });
  if (fs.existsSync(opc)) l.push({ nome: "Motor do Parakeet (HyperFrames)", pasta: opc });
  return [...l, ...extras(home)].map((x) => ({ ...x, bytes: x.pastas ? x.pastas.reduce((t, p) => t + tamanho(p), 0) : tamanho(x.pasta) }));
}
// Cache do HyperFrames que não depende do modelo e se baixa ou refaz sozinho quando preciso (13/12/2026): só pelo botão Remover
function extras(home) {
  const hf = path.join(home, ".cache", "hyperframes"), l = [];
  const bg = path.join(hf, "background-removal");
  if (fs.existsSync(bg)) l.push({ nome: "Modelo de recorte de fundo (HyperFrames)", pasta: bg });
  // nvrtc (~180 MB): veio como dependência do cublas e o ctranslate2 roda na placa sem ele (testado)
  const nv = [path.join(process.env.LOCALAPPDATA || path.join(home, "AppData", "Local"), "EditClau", "ferramentas", "python", "Lib", "site-packages", "nvidia", "cuda_nvrtc")];
  try { const u = path.join(process.env.APPDATA || path.join(home, "AppData", "Roaming"), "Python"); for (const v of fs.readdirSync(u)) nv.push(path.join(u, v, "site-packages", "nvidia", "cuda_nvrtc")); } catch {}
  const nvr = nv.filter((p) => fs.existsSync(p));
  if (nvr.length) l.push({ nome: "Biblioteca NVIDIA sem uso (nvrtc)", pastas: nvr });
  const hist = path.join(hf, "history"), velhas = [];
  try { for (const d of fs.readdirSync(hist)) { const p = path.join(hist, d); if (Date.now() - fs.statSync(p).mtimeMs > 30 * 864e5) velhas.push(p); } } catch {}
  if (velhas.length) l.push({ nome: "Histórico antigo do HyperFrames (+30 dias)", pastas: velhas });
  return l;
}
// ffplay.exe (~220 MB) vem junto com o FFmpeg completo e o EditClau nunca o chama: sai sozinho, em silêncio. true se apagou algum
function limparFfplay(home = os.homedir(), ferr) {
  const raizes = [path.join(process.env.LOCALAPPDATA || path.join(home, "AppData", "Local"), "Microsoft", "WinGet", "Packages")];
  if (ferr) raizes.push(ferr);
  let apagou = false;
  const varre = (d, nivel) => {
    let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of es) {
      const f = path.join(d, e.name);
      if (e.isDirectory() && nivel < 5) varre(f, nivel + 1);
      else if (e.isFile() && /^ffplay\.exe$/i.test(e.name) && fs.statSync(f).size > 5e6) { try { fs.rmSync(f, { force: true }); apagou = true; } catch {} }
    }
  };
  for (const r of raizes) { if (/winget/i.test(r)) { try { for (const p of fs.readdirSync(r)) if (/ffmpeg/i.test(p)) varre(path.join(r, p), 0); } catch {} } else varre(r, 0); }
  return apagou;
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
    try { for (const p of x.pastas || [x.pasta]) fs.rmSync(p, { recursive: true, force: true }); liberado += x.bytes; } catch { falhas.push(x.nome); }
  }
  return { liberado, falhas };
}
module.exports = { mediumInteiro, semUso, limparSmall, limparFfplay, remover };
