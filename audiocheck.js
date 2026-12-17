// EditClau - Criado por Mateus Silva, 2026
// Checagem de áudio da prévia (medida, não "ouvida"): volume geral (LUFS), pico, silêncios no meio, final cortado
// e, nos projetos HyperFrames, trilha competindo com a voz (mixa voz e trilha separadas a partir das tags <audio>).
// Uso no servidor: checarAudio(dir, arquivoDaPrevia) -> { em, lufs, pico, avisos: [{ ini, fim, nivel, texto }] }
// Linha de comando: node audiocheck.js "<pasta do projeto>"
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");
const { attr, num, catSom } = require("./faixas-core"); // fonte única da regra de faixas (catSom respeita data-faixa)

const ff = (args) => new Promise((res) => execFile("ffmpeg", ["-hide_banner", "-nostats", ...args], { windowsHide: true, maxBuffer: 1 << 26 }, (e, so, se) => res(String(se || ""))));
const temAudio = (f) => new Promise((res) => execFile("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", f], { windowsHide: true }, (e, so) => res(!!String(so || "").trim())));
const duracao = (f) => new Promise((res) => execFile("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { windowsHide: true }, (e, so) => res(parseFloat(so) || 0)));
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// ebur128: integrado (I), pico verdadeiro e a curva momentânea (M) / curta (S) a cada 0,1 s
async function medir(f) {
  const log = await ff(["-i", f, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"]);
  const curva = [];
  for (const m of log.matchAll(/t:\s*([\d.]+)\s+TARGET:[^M]*M:\s*(-?[\d.]+|-inf)\s+S:\s*(-?[\d.]+|-inf)/g)) curva.push({ t: +m[1], M: m[2] === "-inf" ? -120 : +m[2], S: m[3] === "-inf" ? -120 : +m[3] });
  const resumo = log.slice(log.lastIndexOf("Summary"));
  const I = resumo.match(/I:\s*(-?[\d.]+|-inf)\s*LUFS/), P = resumo.match(/Peak:\s*(-?[\d.]+|-inf)\s*dBFS/);
  return { curva, lufs: I && I[1] !== "-inf" ? +I[1] : null, pico: P && P[1] !== "-inf" ? +P[1] : null };
}
// junta instantes marcados em trechos contínuos (com tolerância de 0,3 s) e descarta os curtos
function trechos(pontos, minimo = 1) {
  const out = [];
  for (const t of pontos) { const u = out[out.length - 1]; if (u && t - u.fim <= 0.35) u.fim = t; else out.push({ ini: t, fim: t }); }
  return out.filter((x) => x.fim - x.ini >= minimo);
}

// sons do index.html (mesma regra do exportar.js, via faixas-core): data-faixa manda; sem ela, voz/trilha/sfx pelo nome
function sonsDoProjeto(dir) {
  let html = ""; try { html = fs.readFileSync(path.join(dir, "index.html"), "utf8"); } catch { return []; }
  const out = [];
  for (const m of html.matchAll(/<(audio|video)\b[^>]*>/g)) {
    const tag = m[0], src = attr(tag, "src"); if (!src) continue;
    if (m[1] === "video" && attr(tag, "data-has-audio") !== "true") continue;
    if (/\smuted[\s>=]/.test(tag)) continue;
    const arq = path.resolve(dir, src); if (!fs.existsSync(arq)) continue;
    out.push({ arq, cat: catSom(tag, src, attr(tag, "id") || ""), start: num(attr(tag, "data-start")), dur: attr(tag, "data-duration"), mediaStart: num(attr(tag, "data-media-start")), vol: num(attr(tag, "data-volume"), 1) });
  }
  return out;
}
// mixa só os sons de uma categoria na linha do tempo do vídeo (mono 48 kHz) para medir separado
async function mixar(sons, total, saida) {
  if (!sons.length) return false;
  const ins = sons.flatMap((s) => ["-i", s.arq]);
  const fc = sons.map((s, i) => `[${i}:a]atrim=start=${s.mediaStart}${s.dur ? `:duration=${num(s.dur)}` : ""},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=mono,volume=${s.vol},adelay=${Math.round(s.start * 1000)}[a${i}]`);
  fc.push(`${sons.map((_, i) => `[a${i}]`).join("")}amix=inputs=${sons.length}:normalize=0,apad=whole_dur=${total},atrim=duration=${total}[o]`);
  // -t trava o tamanho: sem ele, um apad sem fim já encheu o disco com um WAV de 36 GB
  await ff(["-y", ...ins, "-filter_complex", fc.join(";"), "-map", "[o]", "-t", String(total), saida]);
  return fs.existsSync(saida);
}

async function checarAudio(dir, previa) {
  const r = { em: new Date().toISOString(), lufs: null, pico: null, avisos: [] };
  const aviso = (ini, fim, nivel, texto) => r.avisos.push({ ini: +ini.toFixed(2), fim: +fim.toFixed(2), nivel, texto });
  if (!(await temAudio(previa))) { r.semAudio = true; return r; }
  const total = await duracao(previa);
  const mix = await medir(previa);
  r.lufs = mix.lufs; r.pico = mix.pico;
  // volume geral (redes sociais: perto de −14 LUFS)
  if (mix.lufs != null && mix.lufs < -20) aviso(0, total, "atencao", `Volume geral baixo (${mix.lufs.toFixed(1)} LUFS). Para redes sociais o alvo é perto de −14 LUFS.`);
  if (mix.lufs != null && mix.lufs > -9) aviso(0, total, "atencao", `Volume geral muito alto (${mix.lufs.toFixed(1)} LUFS): tende a soar comprimido e distorcido. Alvo perto de −14 LUFS.`);
  if (mix.pico != null && mix.pico > -1) aviso(0, total, "atencao", `Pico em ${mix.pico.toFixed(1)} dBFS: risco de distorção (o ideal é ficar abaixo de −1).`);
  // silêncios no meio (mais de 1,5 s, fora do começo e do fim)
  const sil = await ff(["-i", previa, "-vn", "-af", "silencedetect=noise=-50dB:d=1.5", "-f", "null", "-"]);
  const ini = [...sil.matchAll(/silence_start:\s*(-?[\d.]+)/g)].map((m) => +m[1]), fim = [...sil.matchAll(/silence_end:\s*([\d.]+)/g)].map((m) => +m[1]);
  ini.forEach((a, i) => { const b = fim[i] ?? total; if (a > 0.5 && b < total - 0.5) aviso(a, b, "info", `Silêncio de ${(b - a).toFixed(1)} s (${mmss(a)}–${mmss(b)}). Se não for intencional, o áudio some aqui.`); });
  // final cortado: som ainda alto nos últimos 0,15 s (um fade em andamento já estaria bem mais baixo)
  const fimAlto = mix.curva.filter((p) => p.t >= total - 0.15).some((p) => p.M > -24);
  if (fimAlto && total > 2) aviso(total - 1, total, "info", "O áudio termina alto, sem fade: pode soar como corte seco no fim.");
  // trilha × voz (só quando dá para separar pelos <audio> do projeto)
  const sons = sonsDoProjeto(dir), voz = sons.filter((s) => s.cat === "voz"), trilha = sons.filter((s) => s.cat === "trilha");
  if (voz.length && trilha.length) {
    const tmp = path.join(dir, "renders", "editclau", ".audio-check");
    fs.rmSync(tmp, { recursive: true, force: true }); // sobra de uma checagem interrompida
    fs.mkdirSync(tmp, { recursive: true });
    try {
      const fv = path.join(tmp, "voz.wav"), ft = path.join(tmp, "trilha.wav");
      if ((await mixar(voz, total, fv)) && (await mixar(trilha, total, ft))) {
        const [mv, mt] = await Promise.all([medir(fv), medir(ft)]);
        // momentâneo (janela de 0,4 s): a média de 3 s "arrasta" a voz para depois de ela acabar
        const porT = new Map(mt.curva.map((p) => [Math.round(p.t * 10), p.M]));
        // onde há fala (voz acima de −40) e a trilha está a menos de 6 LU dela
        const ruins = mv.curva.filter((p) => p.M > -40 && (porT.get(Math.round(p.t * 10)) ?? -120) > p.M - 6).map((p) => p.t);
        for (const tr of trechos(ruins, 1)) {
          const dif = mv.curva.filter((p) => p.t >= tr.ini && p.t <= tr.fim).map((p) => p.M - (porT.get(Math.round(p.t * 10)) ?? -120));
          const media = dif.reduce((a, b) => a + b, 0) / dif.length;
          const quanto = media <= 0 ? `a trilha está ${Math.abs(media).toFixed(0)} LU acima da voz` : `a trilha está só ${media.toFixed(0)} LU abaixo da voz`;
          aviso(tr.ini, tr.fim, "atencao", `Trilha alta sob a voz (${mmss(tr.ini)}–${mmss(tr.fim)}): ${quanto}. O ideal é 10–15 LU abaixo para a fala ficar clara.`);
        }
        r.vozTrilha = { voz: mv.lufs, trilha: mt.lufs };
      }
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  return r;
}

module.exports = { checarAudio };

if (require.main === module) { // node audiocheck.js "<pasta>"
  const dir = path.resolve(process.argv[2] || ".");
  checarAudio(dir, path.join(dir, "renders", "editclau", "previa.mp4")).then((r) => console.log(JSON.stringify(r, null, 2)));
}
