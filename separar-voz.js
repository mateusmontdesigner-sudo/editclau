// Separa a VOZ de um vídeo ou áudio: tira música de fundo e ruído (rua, trânsito, ar-condicionado) e grava
// um WAV só com a fala, no mesmo tempo do original (dá para pôr no lugar do áudio da gravação sem ressincronizar).
// Usa modelos abertos de separação (Roformer, pelo audio-separator) no ambiente portátil
// %LOCALAPPDATA%\EditClau\ferramentas\voz, tudo local, sem créditos. Com placa NVIDIA roda na placa.
//
// Uso:
//   node separar-voz.js "<vídeo ou áudio>" --saida "<voz.wav>" [--inicio 30] [--duracao 40]
//        [--modo limpo|rapido] [--conferir] [--manter] [--json]
//
//   --modo limpo   (padrão) 2 passadas: Roformer "bleedless" (voz sem vazar música) + UVR-DeNoise (ruído).
//                  Escolhido pelo editor no teste de 01/12/2026 (Short gravado num posto de gasolina).
//   --modo rapido  1 passada: BS-Roformer. Quase igual no teste; use se o limpo der problema.
//   --conferir     transcreve o que foi TIRADO (faster-whisper do Python portátil) e avisa se saiu fala junto.
//   --manter       não apaga a pasta temporária (as faixas de cada passada).
//
// Grava: <saída> (só a voz, mesma taxa e canais do original), "<saída sem .wav>.tirado.wav" (a soma do que
// os modelos descartaram: música e ruído, para ouvir) e "<saída>.json" (níveis antes/depois, tempo, avisos).
// Nunca toca no original. Detalhe e quando usar: regras/voz.md.
//
// Antivírus: só chama ffmpeg, ffprobe e o python.exe dos ambientes portáteis (spawn, sem shell).
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

const FERR = process.env.EDITCLAU_FERRAMENTAS || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "EditClau", "ferramentas");
const AMB = path.join(FERR, "voz");
const MODELOS_DIR = path.join(FERR, "voz-modelos"); // à parte do ambiente: atualizar o ambiente não baixa os modelos de novo
const MODOS = {
  limpo: ["mel_band_roformer_kim_ft2_bleedless_unwa.ckpt", "UVR-DeNoise.pth"],
  rapido: ["model_bs_roformer_ep_317_sdr_12.9755.ckpt"],
};
// nome da faixa que fica (voz) em cada modelo, como o audio-separator escreve no arquivo
const FICA = { "UVR-DeNoise.pth": /\(No Noise\)/i };
const FICA_PADRAO = /\(vocals\)/i;

// ---------- argumentos
const argv = process.argv.slice(2);
const opt = { modo: "limpo" };
const soltos = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) { soltos.push(a); continue; }
  const k = a.slice(2);
  if (["json", "manter", "conferir"].includes(k)) opt[k] = true;
  else opt[k] = argv[++i];
}
const comoJson = !!opt.json;
const log = (...m) => { if (!comoJson) console.log(...m); };
function falhar(msg, extra) {
  if (comoJson) console.log(JSON.stringify({ ok: false, erro: msg, ...extra }));
  else console.error("ERRO: " + msg);
  process.exit(1);
}

const fonte = soltos[0] && path.resolve(soltos[0]);
if (!fonte || !fs.existsSync(fonte)) falhar("informe o vídeo ou áudio de origem (arquivo não encontrado: " + (soltos[0] || "nenhum") + ")");
if (!opt.saida) falhar("informe --saida \"<voz.wav>\"");
const saida = path.resolve(/\.wav$/i.test(opt.saida) ? opt.saida : opt.saida + ".wav");
if (saida === fonte) falhar("a saída não pode ser o próprio arquivo de origem");
const tirado = saida.replace(/\.wav$/i, "") + ".tirado.wav";
if (!MODOS[opt.modo]) falhar(`--modo ${opt.modo} não existe (use limpo ou rapido)`);
const inicio = opt.inicio != null ? Number(opt.inicio) : null;
const duracao = opt.duracao != null ? Number(opt.duracao) : null;
if ((inicio != null && !(inicio >= 0)) || (duracao != null && !(duracao > 0))) falhar("--inicio e --duracao são segundos (números)");

// ---------- ferramentas
// o separador roda pelo python.exe do ambiente, nunca pelo audio-separator.exe: os .exe de Scripts guardam o caminho
// de onde o ambiente nasceu (a instalação monta numa pasta .novo e troca no fim) e quebram depois da troca
const PY_AMB = path.join(AMB, "Scripts", "python.exe");
const SEP_CLI = ["-c", "from audio_separator.utils.cli import main; main()"];
if (!fs.existsSync(PY_AMB)) falhar(`o separador de voz não está instalado (${AMB}). Veja regras/voz.md → "Instalar num PC".`);
for (const t of ["ffmpeg", "ffprobe"]) if (spawnSync(t, ["-version"], { windowsHide: true }).error) falhar(`${t} não encontrado no PATH`);

function rodar(cmd, args, o = {}) {
  const r = spawnSync(cmd, args, { encoding: "utf8", windowsHide: true, maxBuffer: 256 * 1024 * 1024, ...o });
  if (r.error) throw new Error(`${path.basename(cmd)}: ${r.error.message}`);
  return r;
}
function rodarAsync(cmd, args, env) {
  return new Promise((ok) => {
    const p = spawn(cmd, args, { windowsHide: true, env: { ...process.env, PYTHONIOENCODING: "utf-8", ...env } });
    let txt = "";
    const pega = (d) => { txt += d; if (txt.length > 200000) txt = txt.slice(-100000); };
    p.stderr.on("data", pega); p.stdout.on("data", pega);
    p.on("close", (code) => ok({ code, txt }));
    p.on("error", (e) => ok({ code: -1, txt: e.message }));
  });
}

// níveis em janelas de 50 ms (mono 16 kHz): piso (5%), pausas (20%) e fala (90%), em dB
function niveis(arq) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", arq, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], { windowsHide: true, maxBuffer: 2 * 1024 * 1024 * 1024 });
  const b = r.stdout; if (!b || !b.length) return null;
  const x = new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4));
  const J = 800, db = [];
  for (let i = 0; i + J <= x.length; i += J) { let s = 0; for (let k = i; k < i + J; k++) s += x[k] * x[k]; db.push(20 * Math.log10(Math.sqrt(s / J) + 1e-7)); }
  if (!db.length) return null;
  db.sort((a, c) => a - c);
  const p = (q) => +db[Math.min(db.length - 1, Math.floor(q * db.length))].toFixed(1);
  return { piso: p(0.05), pausas: p(0.2), fala: p(0.9) };
}

async function main() {
  const t0 = Date.now();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "separar-voz-"));
  // falhar() sai com process.exit e pula o finally: limpa a pasta temporária na saída também
  process.on("exit", () => { if (!opt.manter) try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} });
  try {
    // 1) áudio do original (trecho, se pedido), na taxa e canais dele
    const pr = rodar("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=sample_rate,channels", "-of", "json", fonte]);
    const st = (() => { try { return JSON.parse(pr.stdout).streams[0]; } catch { return null; } })();
    if (!st) falhar("o arquivo de origem não tem áudio");
    const sr = +st.sample_rate || 48000, canais = Math.min(2, +st.channels || 2);
    const orig = path.join(tmp, "original.wav");
    const corte = [...(inicio != null ? ["-ss", String(inicio)] : []), "-i", fonte, ...(duracao != null ? ["-t", String(duracao)] : [])];
    let r = rodar("ffmpeg", ["-v", "error", "-y", ...corte, "-vn", "-ac", "2", "-ar", "44100", "-c:a", "pcm_f32le", orig]);
    if (r.status !== 0 || !fs.existsSync(orig)) falhar("não consegui tirar o áudio da origem", { stderr: (r.stderr || "").slice(-500) });

    // 2) passadas de separação
    fs.mkdirSync(MODELOS_DIR, { recursive: true });
    // placa NVIDIA: o torch do ambiente enxerga CUDA? Com placa, meia precisão (--use_autocast): 40% mais rápido e a
    // diferença para a precisão normal ficou 71 dB abaixo da voz no teste (inaudível)
    const tq = fs.existsSync(PY_AMB) ? spawnSync(PY_AMB, ["-c", "import torch;print(torch.cuda.is_available())"], { encoding: "utf8", windowsHide: true }) : null;
    const placa = /True/.test(tq?.stdout || "");
    let atual = orig;
    const descartes = []; // faixas que cada modelo tirou (música, ruído): somadas viram o .tirado.wav
    const segPassadas = [];
    for (const [i, modelo] of MODOS[opt.modo].entries()) {
      const pasta = path.join(tmp, "p" + (i + 1)); fs.mkdirSync(pasta);
      log(`Passada ${i + 1}/${MODOS[opt.modo].length}: ${modelo}…`);
      const tp = Date.now();
      const res = await rodarAsync(PY_AMB, [...SEP_CLI, atual, "-m", modelo, "--model_file_dir", MODELOS_DIR, "--output_dir", pasta, "--output_format", "WAV", ...(placa ? ["--use_autocast"] : [])]);
      const fica = FICA[modelo] || FICA_PADRAO;
      const arq = fs.readdirSync(pasta).find((f) => fica.test(f));
      if (res.code !== 0 || !arq) falhar(`a separação falhou na passada ${i + 1} (${modelo})`, { saida: res.txt.slice(-1200) });
      const outra = fs.readdirSync(pasta).find((f) => f !== arq && /.wav$/i.test(f));
      if (outra) descartes.push(path.join(pasta, outra));
      atual = path.join(pasta, arq);
      segPassadas.push(+((Date.now() - tp) / 1000).toFixed(1));
    }

    // 3) voz final na taxa/canais do original, e o que foi tirado (original − voz)
    fs.mkdirSync(path.dirname(saida), { recursive: true });
    r = rodar("ffmpeg", ["-v", "error", "-y", "-i", atual, "-ac", String(canais), "-ar", String(sr), "-c:a", "pcm_s24le", saida]);
    if (r.status !== 0) falhar("não consegui gravar a voz", { stderr: (r.stderr || "").slice(-500) });
    // o tirado é a soma do que cada modelo descartou (não original − voz: o modelo mexe um pouco no nível e na fase
    // da fala, e a subtração deixaria eco de voz que parece "fala perdida" sem ser)
    const ent = descartes.flatMap((d) => ["-i", d]);
    const filtro = descartes.length > 1 ? `${descartes.map((_, i) => `[${i}:a]`).join("")}amix=inputs=${descartes.length}:normalize=0:duration=longest` : "anull";
    r = rodar("ffmpeg", ["-v", "error", "-y", ...ent, "-filter_complex", filtro, "-ac", String(canais), "-ar", String(sr), "-c:a", "pcm_s24le", tirado]);
    if (r.status !== 0) falhar("não consegui gravar o que foi tirado", { stderr: (r.stderr || "").slice(-500) });

    // 4) medidas e avisos
    const antes = niveis(orig), depois = niveis(saida), fora = niveis(tirado);
    const avisos = [];
    if (antes && depois && antes.fala - depois.fala > 3) avisos.push(`a fala ficou ${(antes.fala - depois.fala).toFixed(1)} dB mais baixa: confira se a voz não foi junto com o fundo`);
    if (antes && depois && antes.piso - depois.piso < 3) avisos.push("quase nada saiu do fundo: o áudio já era limpo ou o ruído está grudado na voz");
    if (antes && antes.fala < -45) avisos.push("o trecho quase não tem fala: o separador não serve para trecho sem voz clara");

    let conferencia = null;
    if (opt.conferir) {
      const PY = [path.join(FERR, "python", "python.exe"), PY_AMB].find((c) => fs.existsSync(c));
      const codigo = [
        "import sys,subprocess,numpy as np",
        "from faster_whisper import WhisperModel",
        "raw=subprocess.run(['ffmpeg','-nostdin','-v','error','-i',sys.argv[1],'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout",
        "m=WhisperModel('small',device='cpu',compute_type='int8')",
        "seg,_=m.transcribe(np.frombuffer(raw,np.float32),language='pt',vad_filter=True)",
        "print(' '.join(s.text.strip() for s in seg if s.no_speech_prob<0.6))",
      ].join("\n");
      log("Conferindo se saiu fala junto com o fundo…");
      const c = PY ? rodar(PY, ["-c", codigo, tirado], { env: { ...process.env, PYTHONIOENCODING: "utf-8" } }) : null;
      if (!c || c.status !== 0) avisos.push("não consegui transcrever o que foi tirado (falta o faster-whisper no Python portátil)");
      else {
        const txt = (c.stdout || "").trim().replace(/\s+/g, " ");
        const palavras = txt.replace(/\b(música|musica|aplausos|risos|legendas?.*|obrigad[oa].*)\b/gi, "").split(/\s+/).filter((w) => w.length > 2);
        conferencia = { textoTirado: txt.slice(0, 600), palavras: palavras.length };
        if (palavras.length >= 8) avisos.push(`o que foi tirado tem fala reconhecível (${palavras.length} palavras): ouça o .tirado.wav antes de usar`);
      }
    }

    const res = {
      ok: true, saida, tirado, fonte,
      inicio, duracao, modo: opt.modo, modelos: MODOS[opt.modo],
      placa: placa ? "NVIDIA (CUDA)" : "processador",
      niveis: { antes, depois, tirado: fora },
      conferencia, avisos,
      tempo: { passadas: segPassadas, total: +((Date.now() - t0) / 1000).toFixed(1) },
      em: new Date().toISOString(),
      temporario: opt.manter ? tmp : null,
    };
    fs.writeFileSync(saida + ".json", JSON.stringify(res, null, 2));
    if (comoJson) console.log(JSON.stringify(res));
    else {
      log(`Pronto: ${saida} (${res.tempo.total} s, na ${res.placa})`);
      if (antes && depois) log(`Fundo entre as palavras: ${antes.piso} → ${depois.piso} dB; fala: ${antes.fala} → ${depois.fala} dB`);
      log(`O que foi tirado, para ouvir: ${tirado}`);
      for (const a of avisos) log("AVISO: " + a);
    }
  } catch (e) {
    falhar(e.message);
  }
}
main();
