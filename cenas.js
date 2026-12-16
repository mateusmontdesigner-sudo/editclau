// EditClau - Criado por Mateus Silva, 2026
// Decupagem › Recortar cenas: o primeiro corte do vídeo. Propõe as cenas de um bruto (proporCenas), gera cada cena como um
// arquivo próprio (gerarCena) e confere o arquivo que volta do upscale (conferirUpscale).
// Regras (regras/montagem.md, "Decupagem"): o bruto nunca é alterado; a cena sai SEM recodificar por padrão (mesmo codec, cor,
// bit-depth, fps, resolução e o áudio do bruto: HLG continua HLG). Como a cópia começa no keyframe anterior ao ponto marcado,
// a cena pode trazer uma sobra no começo (gravada em "entrada"). Modo "exato": ProRes 422 HQ, corta no quadro, mantém as
// etiquetas de cor do bruto (sem conversão) e o áudio em PCM.
// Linha de comando: node cenas.js "<bruto>" [pausa s]   (só propõe e lista)
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");

const run = (bin, args) => new Promise((res) => execFile(bin, args, { windowsHide: true, maxBuffer: 1 << 28 }, (e, so, se) => res({ ok: !e, so: String(so || ""), se: String(se || "") })));
const ffprobeJson = async (f) => { const r = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,color_primaries,color_transfer,color_space,color_range:stream_tags=alpha_mode:stream_side_data=rotation", "-of", "json", f]); try { return JSON.parse(r.so); } catch { return {}; } };
async function info(f) {
  const j = await ffprobeJson(f), v = (j.streams || []).find((s) => s.codec_type === "video") || {}, a = (j.streams || []).find((s) => s.codec_type === "audio");
  const [n, d] = String(v.r_frame_rate || "0/1").split("/").map(Number);
  const rot = Math.abs(+((v.side_data_list || []).find((x) => x.rotation != null)?.rotation || 0)) % 180 === 90; // celular em pé: a imagem aparece girada
  return { dur: parseFloat(j.format?.duration) || 0, fps: d ? n / d : 0, w: (rot ? v.height : v.width) || 0, h: (rot ? v.width : v.height) || 0, codec: v.codec_name || "", pix: v.pix_fmt || "", audio: !!a,
    // WebM VP8/VP9 guarda o alfa à parte: o pix_fmt diz yuv420p e o canal só aparece na etiqueta alpha_mode
    alpha: /^(yuva|rgba|argb|bgra|abgr|gbrap|ya)/.test(v.pix_fmt || "") || Object.entries(v.tags || {}).some(([k, t]) => /^alpha_mode$/i.test(k) && String(t) === "1"), cor: { primaries: v.color_primaries, transfer: v.color_transfer, space: v.color_space, range: v.color_range } };
}

// Sequência FCP 7 (xmeml) para o Premiere: os vídeos um depois do outro na V1, o som deles na A1 (desligado se houver voz limpa)
// e a voz limpa de cada um na A2. itens: [{ arq, voz?, nome }] (caminhos absolutos). Devolve o XML.
async function xmlSequencia(itens, nomeSeq) {
  const infos = []; for (const it of itens) infos.push(await info(it.arq));
  const base = infos.find((x) => x.fps) || { fps: 30, w: 1920, h: 1080 };
  const FPS = base.fps, tb = Math.round(FPS), ntsc = Math.abs(FPS - tb) > 0.01 ? "TRUE" : "FALSE", fr = (s) => Math.round(s * FPS);
  const rate = `<rate><timebase>${tb}</timebase><ntsc>${ntsc}</ntsc></rate>`;
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const url = (p) => "file://localhost/" + encodeURI(p.replace(/\\/g, "/")).replace(/#/g, "%23").replace(/\(/g, "%28").replace(/\)/g, "%29");
  const temVoz = itens.some((x) => x.voz);
  let t = 0, idc = 0, idf = 0; const V = [], A1 = [], A2 = [];
  for (let i = 0; i < itens.length; i++) {
    const it = itens[i], inf = infos[i], dur = fr(inf.dur); if (!dur) continue;
    const fid = `f${++idf}`, som = `<audio><samplecharacteristics><depth>24</depth><samplerate>48000</samplerate></samplecharacteristics><channelcount>2</channelcount></audio>`;
    const file = `<file id="${fid}"><name>${esc(require("path").basename(it.arq))}</name><pathurl>${url(it.arq)}</pathurl>${rate}<duration>${dur}</duration><media><video><samplecharacteristics>${rate}<width>${inf.w}</width><height>${inf.h}</height></samplecharacteristics></video>${inf.audio ? som : ""}</media></file>`;
    const pos = `<start>${t}</start><end>${t + dur}</end><in>0</in><out>${dur}</out>`;
    V.push(`<clipitem id="c${++idc}"><name>${esc(it.nome)}</name><enabled>TRUE</enabled>${rate}${pos}${file}</clipitem>`);
    if (inf.audio) A1.push(`<clipitem id="c${++idc}"><name>${esc(it.nome)}</name><enabled>${temVoz ? "FALSE" : "TRUE"}</enabled>${rate}${pos}<file id="${fid}"/><sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack></clipitem>`);
    if (it.voz) { const vi = await info(it.voz), vd = Math.min(dur, fr(vi.dur));
      A2.push(`<clipitem id="c${++idc}"><name>${esc(it.nome)} - voz</name><enabled>TRUE</enabled>${rate}<start>${t}</start><end>${t + vd}</end><in>0</in><out>${vd}</out><file id="f${++idf}"><name>${esc(require("path").basename(it.voz))}</name><pathurl>${url(it.voz)}</pathurl>${rate}<duration>${fr(vi.dur)}</duration><media>${som}</media></file><sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack></clipitem>`); }
    t += dur;
  }
  const trilha = (cl, lig = true) => `<track>${cl.join("")}<enabled>${lig ? "TRUE" : "FALSE"}</enabled><locked>FALSE</locked></track>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="5">
<sequence id="seq"><name>${esc(nomeSeq)}</name><duration>${t}</duration>${rate}
<timecode>${rate}<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode>
<media>
<video><format><samplecharacteristics>${rate}<width>${base.w}</width><height>${base.h}</height><anamorphic>FALSE</anamorphic><pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance></samplecharacteristics></format>${trilha(V)}</video>
<audio><numOutputChannels>2</numOutputChannels><format><samplecharacteristics><depth>24</depth><samplerate>48000</samplerate></samplecharacteristics></format>${A1.length ? trilha(A1, !temVoz) : ""}${A2.length ? trilha(A2) : ""}</audio>
</media></sequence>
</xmeml>
`;
}

// keyframe <= alvo (a cópia sem recodificar só pode começar num keyframe)
async function keyframeLE(src, alvo) {
  const ini = Math.max(0, alvo - 4);
  const r = await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-skip_frame", "nokey", "-show_entries", "frame=best_effort_timestamp_time", "-of", "csv=p=0", "-read_intervals", `${ini.toFixed(3)}%${(alvo + 1).toFixed(3)}`, src]);
  let kf = 0;
  for (const l of r.so.split(/\r?\n/)) { const t = parseFloat(l); if (!isNaN(t) && t <= alvo + 1e-3 && t > kf) kf = t; }
  return kf;
}

// Proposta de cenas: trechos com som separados por pausas longas (silencedetect) e quebrados onde a imagem muda de plano
// (detecção de cena do ffmpeg, numa cópia pequena). Só propõe: o editor ajusta entrada/saída, nome e o que entra.
async function proporCenas(arq, { pausa = 1.2, ruido = -35, limiarCena = 0.35, folga = 0.25, minDur = 0.8 } = {}) {
  pausa = Math.min(10, Math.max(0.4, +pausa || 1.2)); ruido = Math.min(-15, Math.max(-70, +ruido || -35));
  const inf = await info(arq), dur = inf.dur;
  if (!dur) throw new Error("não consegui ler a duração do vídeo");
  // pausas longas
  const sil = [];
  if (inf.audio) {
    const r = await run("ffmpeg", ["-hide_banner", "-nostats", "-i", arq, "-vn", "-af", `silencedetect=noise=${ruido}dB:d=${pausa}`, "-f", "null", "-"]);
    let ini = null;
    for (const l of r.se.split(/\r?\n/)) {
      const a = l.match(/silence_start: (-?[\d.]+)/), b = l.match(/silence_end: ([\d.]+)/);
      if (a) ini = Math.max(0, +a[1]); if (b && ini != null) { sil.push([ini, +b[1]]); ini = null; }
    }
    if (ini != null) sil.push([ini, dur]);
  }
  // trechos com som
  let trechos = [], t = 0;
  for (const [a, b] of sil) { if (a - t > 0.05) trechos.push({ ini: t, fim: a }); t = b; }
  if (dur - t > 0.05) trechos.push({ ini: t, fim: dur });
  if (!trechos.length) trechos = [{ ini: 0, fim: dur }]; // sem som: o vídeo inteiro (as trocas de plano ainda dividem)
  // trocas de plano
  const trocas = [];
  {
    const r = await run("ffmpeg", ["-hide_banner", "-nostats", "-i", arq, "-an", "-vf", `scale=192:-2,select='gt(scene,${limiarCena})',showinfo`, "-f", "null", "-"]);
    for (const l of r.se.split(/\r?\n/)) { const m = l.match(/pts_time:([\d.]+)/); if (m && /Parsed_showinfo/.test(l)) trocas.push(+m[1]); }
  }
  const cenas = [];
  for (const tr of trechos) {
    const pts = [tr.ini, ...trocas.filter((x) => x > tr.ini + minDur && x < tr.fim - minDur), tr.fim];
    for (let i = 0; i < pts.length - 1; i++) cenas.push({ ini: pts[i], fim: pts[i + 1], motivo: i > 0 ? "troca de plano" : sil.length ? "fala entre pausas" : "trecho" });
  }
  // folga nas pontas cortadas por pausa (não passa da pausa vizinha) e junta o que ficou curto demais com a vizinha
  const out = [];
  for (const c of cenas) {
    const ini = c.motivo === "troca de plano" ? c.ini : Math.max(0, c.ini - folga), fim = Math.min(dur, c.fim + folga);
    const ult = out[out.length - 1];
    if (ult && (fim - ini < minDur || ini - ult.fim < 0.05) && ini - ult.fim < pausa) { ult.fim = Math.max(ult.fim, fim); continue; }
    out.push({ ini: +ini.toFixed(3), fim: +fim.toFixed(3), motivo: c.motivo });
  }
  return { dur, fps: inf.fps, w: inf.w, h: inf.h, audio: inf.audio, pausas: sil.length, trocas: trocas.length, cenas: out.filter((c) => c.fim - c.ini >= 0.3) };
}

// Gera uma cena. modo "copia" (padrão): sem recodificar, começa no keyframe <= ini (entrada = ini - kf). modo "exato": ProRes
// 422 HQ, começa no quadro pedido, mesmas etiquetas de cor do bruto, áudio PCM. Devolve { kf, entrada, dur, recodificado }.
async function gerarCena(src, ini, fim, saida, { modo = "copia" } = {}) {
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  const inf = await info(src);
  if (modo !== "exato") {
    const kf = await keyframeLE(src, ini), fast = /\.(mp4|mov|m4v)$/i.test(saida) ? ["-movflags", "+faststart"] : [];
    for (const som of [["-c:a", "copy"], ["-c:a", "aac", "-b:a", "320k"], ["-an"]]) {
      const r = await run("ffmpeg", ["-nostdin", "-v", "error", "-y", "-ss", kf.toFixed(6), "-i", src, "-t", Math.max(0.05, fim - kf).toFixed(6), "-map", "0:v:0", "-map", "0:a:0?", "-c:v", "copy", ...som, ...fast, saida]);
      if (r.ok && fs.existsSync(saida) && fs.statSync(saida).size > 0) {
        const d = (await info(saida)).dur;
        return { kf, entrada: +(ini - kf).toFixed(3), dur: d, recodificado: false, semAudio: som[0] === "-an" && inf.audio, arquivo: saida };
      }
    }
    // não deu para copiar (codec/contêiner): cai no exato, numa .mov ao lado
    saida = saida.replace(/\.[^.]+$/, ".mov");
  }
  const c = inf.cor, tags = [...(c.primaries && c.primaries !== "unknown" ? ["-color_primaries", c.primaries] : []), ...(c.transfer && c.transfer !== "unknown" ? ["-color_trc", c.transfer] : []), ...(c.space && c.space !== "unknown" ? ["-colorspace", c.space] : []), ...(c.range && c.range !== "unknown" ? ["-color_range", c.range] : [])];
  const r = await run("ffmpeg", ["-nostdin", "-v", "error", "-y", "-ss", ini.toFixed(6), "-i", src, "-t", Math.max(0.05, fim - ini).toFixed(6), "-map", "0:v:0", "-map", "0:a:0?",
    "-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le", "-vendor", "apl0", ...tags, "-c:a", "pcm_s24le", saida]);
  if (!r.ok) throw new Error(`cena de ${path.basename(src)}: ${r.se.trim().split(/\r?\n/).pop()}`);
  return { kf: ini, entrada: 0, dur: (await info(saida)).dur, recodificado: true, arquivo: saida };
}

// transcrição do bruto (<bruto>.transcript.json, palavras com start/end) recortada e deslocada para a cena (começa em kf)
function transcricaoDaCena(srcTranscript, kf, fim, saida) {
  let tr; try { tr = JSON.parse(fs.readFileSync(srcTranscript, "utf8")); } catch { return 0; }
  if (!Array.isArray(tr)) return 0;
  const out = tr.filter((w) => w && w.start != null && w.end != null && +w.end > kf && +w.start < fim).map((w) => ({ ...w, start: +Math.max(0, +w.start - kf).toFixed(3), end: +(Math.min(fim, +w.end) - kf).toFixed(3) }));
  if (!out.length) return 0;
  fs.writeFileSync(saida, JSON.stringify(out, null, 2), "utf8");
  return out.length;
}

// o arquivo que voltou do upscale precisa ter a mesma duração e o mesmo fps do que foi mandado (senão legenda e voz desalinham)
async function conferirUpscale(base, up) {
  const a = await info(base), b = await info(up), avisos = [];
  if (!b.dur) return { ok: false, avisos: ["não consegui ler o arquivo"] };
  if (Math.abs(a.dur - b.dur) > 0.15) avisos.push(`duração diferente: ${b.dur.toFixed(2)} s (a cena tem ${a.dur.toFixed(2)} s)`);
  if (a.fps && b.fps && Math.abs(a.fps - b.fps) > 0.05) avisos.push(`fps diferente: ${b.fps.toFixed(3)} (a cena tem ${a.fps.toFixed(3)})`);
  if (b.w && a.w && b.w * b.h < a.w * a.h) avisos.push(`resolução menor que a da cena (${b.w}×${b.h} < ${a.w}×${a.h})`);
  return { ok: !avisos.length, avisos, w: b.w, h: b.h, fps: b.fps, dur: b.dur, audio: b.audio, de: { w: a.w, h: a.h } };
}

module.exports = { proporCenas, gerarCena, transcricaoDaCena, conferirUpscale, info, xmlSequencia };

if (require.main === module) {
  proporCenas(path.resolve(process.argv[2]), { pausa: process.argv[3] }).then((r) => {
    console.log(`${r.dur.toFixed(2)} s · ${r.w}×${r.h} · ${r.fps.toFixed(3)} fps · pausas ${r.pausas} · trocas de plano ${r.trocas}`);
    r.cenas.forEach((c, i) => console.log(`Cena ${String(i + 1).padStart(2, "0")}  ${c.ini.toFixed(2)} → ${c.fim.toFixed(2)}  (${(c.fim - c.ini).toFixed(2)} s, ${c.motivo})`));
  }).catch((e) => { console.error(e.message); process.exit(1); });
}
