// EditClau - Criado por Mateus Silva, 2026
// Ditado das notas (05/12/2026): mantém o ditado.py carregado enquanto há uso e o desliga depois de 10 min parado.
"use strict";
const { spawn } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const OCIOSO = 10 * 60 * 1000;
const DICA = "Nota de revisão de vídeo, em português do Brasil: corte seco, transição, lettering, legenda, B-roll, zoom, trilha, efeito sonoro, enquadramento, título, motion, frame.";

// modelo inteiro no computador (download pela metade não tem o model.bin no snapshot)
function temModelo(m) {
  const hub = require("./ferramentas").hubHF(os.homedir());
  try { return fs.readdirSync(hub).some((d) => d.endsWith("faster-whisper-" + m) && fs.readdirSync(path.join(hub, d, "snapshots")).some((s) => fs.existsSync(path.join(hub, d, "snapshots", s, "model.bin")))); } catch { return false; }
}
// o EditClau inteiro usa um modelo só
const MODELO = "medium";

// onde o pip deste Python pode ter instalado (na pasta dele ou na do usuário)
function pastasPacotes(py) {
  const sp = [path.join(py.dir, "Lib", "site-packages")];
  if (py.menor) sp.push(path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "Python", "Python3" + py.menor, "site-packages"));
  return sp;
}
// o que falta para o Ditar funcionar neste PC como deve: [{ id, nome, mb }]. placa = placaNvidia() ou null
function faltando(py, placa) {
  const f = [], tem = (...m) => !!py && pastasPacotes(py).some((d) => fs.existsSync(path.join(d, ...m)));
  if (!tem("faster_whisper") || !tem("numpy")) f.push({ id: "pacotes", nome: "Programa de transcrição (faster-whisper)", mb: 100 });
  if (!temModelo(MODELO)) f.push({ id: "modelo", nome: "Modelo de voz em português", mb: 1500 });
  if (placa && placa.cuda >= 12 && !tem("nvidia", "cublas", "bin")) f.push({ id: "nvidia", nome: "Bibliotecas da placa NVIDIA (ditado rápido)", mb: 737 });
  return f;
}
// baixa o que falta, um por vez; avisa(texto, pct)
async function instalar(py, placa, avisa) {
  const { rodarProg, hubHF } = require("./ferramentas");
  const itens = faltando(py, placa), total = itens.reduce((s, i) => s + i.mb, 0) || 1;
  const pip = (...pac) => rodarProg(py.exe, ["-m", "pip", "install", "--no-input", ...pac]);
  const peso = (d) => { let n = 0; try { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); n += e.isDirectory() ? peso(f) : e.isFile() ? fs.statSync(f).size : 0; } } catch {} return n; };
  let antes = 0;
  for (const it of itens) {
    const pct = (parte) => avisa(it.nome, Math.min(99, Math.round(((antes + it.mb * parte) / total) * 100)));
    pct(0);
    if (it.id === "pacotes") await pip("faster-whisper", "numpy");
    if (it.id === "nvidia") await pip("--no-deps", "nvidia-cublas-cu12"); // sem as dependências: o nvrtc (178 MB) não é usado pelo ctranslate2
    if (it.id === "modelo") {
      const pasta = path.join(hubHF(os.homedir()), "models--Systran--faster-whisper-medium", "blobs");
      const relogio = setInterval(() => pct(Math.min(0.98, peso(pasta) / (it.mb * 1048576))), 1000);
      try { await rodarProg(py.exe, ["-c", "from faster_whisper import download_model; download_model('medium')"]); }
      finally { clearInterval(relogio); }
    }
    antes += it.mb;
  }
  const resta = faltando(py, placa);
  if (resta.length) throw new Error("não terminou de instalar: " + resta.map((i) => i.nome).join(", "));
}

module.exports = Object.assign(criar, { faltando, instalar });

function criar({ python, termos }) {
  let w = null, timer = null, fila = Promise.resolve();
  const desligar = () => { clearTimeout(timer); if (w) { w.proc.kill(); w = null; } };
  const adiar = () => { clearTimeout(timer); timer = setTimeout(desligar, OCIOSO); timer.unref?.(); };

  function ligar() {
    if (w) return w;
    const exe = python();
    if (!exe) throw new Error("Falta o Python: instale pelo assistente de boas-vindas");
    const modelo = MODELO, nomes = (termos?.() || []).slice(0, 30);
    const proc = spawn(exe, ["-u", path.join(__dirname, "ditado.py"), modelo, DICA + (nomes.length ? " Nomes: " + nomes.join(", ") + "." : "")], { windowsHide: true, env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
    const eu = { proc, modelo, onde: "", espera: [], resto: "", erro: "" };
    eu.pronto = new Promise((ok, falha) => eu.espera.push({ ok, falha }));
    eu.pronto.catch(() => {});
    proc.stdout.setEncoding("utf8");
    proc.stdout.on("data", (d) => {
      const linhas = (eu.resto + d).split("\n"); eu.resto = linhas.pop();
      for (const l of linhas) {
        let j; try { j = JSON.parse(l); } catch { continue; }
        if (j.pronto) eu.onde = j.onde;
        eu.espera.shift()?.ok(j);
      }
    });
    proc.stderr.on("data", (d) => { eu.erro = (eu.erro + d).slice(-2000); });
    const caiu = (e) => { const m = String(e?.message || eu.erro.trim().split("\n").pop() || "o ditado parou"); eu.espera.splice(0).forEach((p) => p.falha(new Error(m))); if (w === eu) w = null; };
    proc.on("error", caiu); proc.on("exit", () => caiu());
    proc.stdin.on("error", () => {});
    return (w = eu);
  }

  async function transcrever(audio) {
    const arq = path.join(os.tmpdir(), `editclau-ditado-${process.pid}-${Date.now()}.webm`);
    fs.writeFileSync(arq, audio);
    const vez = fila.then(async () => {
      clearTimeout(timer);
      const eu = ligar(); await eu.pronto;
      const j = await new Promise((ok, falha) => { eu.espera.push({ ok, falha }); eu.proc.stdin.write(arq + "\n"); });
      if (j.erro) throw new Error(j.erro);
      return { texto: j.texto || "", modelo: eu.modelo, onde: eu.onde };
    });
    fila = vez.catch(() => {});
    try { return await vez; } finally { fs.rm(arq, { force: true }, () => {}); adiar(); }
  }

  const preparar = () => { ligar(); adiar(); };
  return { transcrever, preparar, desligar };
}
