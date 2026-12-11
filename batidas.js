// EditClau - Criado por Mateus Silva, 2026
// Batida da trilha (04/12/2026): acha o andamento (BPM), cada batida, o começo de cada compasso e as viradas
// de energia da música (onde ela cresce ou cai), para os cortes, transições e revelações caírem no tempo da música.
// Grátis e local: só Node + o ffmpeg que o EditClau já usa (sem Python, sem serviço pago).
//
// Uso:
//   node batidas.js "<pasta do projeto>"   analisa as trilhas do index.html (data-faixa="trilha") e, se ainda não
//                                         houver nenhuma, as do MONTAGEM.json (uso trilha/abertura/fechamento);
//                                         grava renders/editclau/batidas/<nome>.json e mostra o resumo.
//   node batidas.js "<arquivo de áudio>"   analisa só esse arquivo e mostra o resumo (--json imprime o JSON todo).
//   --saida "<arquivo.json>"               grava o resultado nesse arquivo (com um arquivo de áudio).
//   --bpm 99.4                             força o andamento (quando o resumo avisar "andamento ambíguo").
//
// No JSON: bpm, confianca (alta | media | baixa), batidas e compassos em segundos DO ARQUIVO; viradas
// [{ t, tipo: "sobe" | "cai", db }]; e, para a trilha que já está no index.html, os mesmos tempos já no relógio
// do vídeo (noVideo), contando data-start e data-media-start da tag.
// Método: fluxo espectral em bandas log (onset), autocorrelação com preferência perto de 120 BPM (andamento) e
// programação dinâmica de Ellis (2007) para as batidas; compasso de 4 tempos pelo grave (bumbo).
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");

const SR = 22050, NFFT = 2048, HOP = 512, FPS = SR / HOP, MAX_S = 600;

function decodificar(arq) {
  return new Promise((res, rej) => execFile("ffmpeg", ["-hide_banner", "-nostats", "-v", "error", "-i", arq, "-t", String(MAX_S), "-ac", "1", "-ar", String(SR), "-f", "f32le", "-"],
    { windowsHide: true, encoding: "buffer", maxBuffer: 1 << 30 }, (e, so, se) => {
      if (e && !(so && so.length)) return rej(new Error("o ffmpeg não leu o áudio: " + String(se || e.message).trim().split("\n").pop()));
      const b = Buffer.from(so); res(new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4)));
    }));
}

// FFT radix-2 no lugar (re, im)
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) { const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
}

// 128 bandas mel triangulares de 0 a 11 kHz (escala do librosa); as de até 150 Hz são o grave (bumbo, baixo)
const hz2mel = (f) => (f < 1000 ? f * 3 / 200 : 15 + Math.log(f / 1000) / (Math.log(6.4) / 27));
const mel2hz = (m) => (m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27));
function bandas(nb = 128) {
  const mmax = hz2mel(SR / 2), pts = []; for (let i = 0; i < nb + 2; i++) pts.push(mel2hz(mmax * i / (nb + 1)));
  const out = [];
  for (let b = 0; b < nb; b++) { const f0 = pts[b], f1 = pts[b + 1], f2 = pts[b + 2], w = [];
    const a = Math.max(0, Math.floor(f0 * NFFT / SR)), z = Math.min(NFFT / 2, Math.ceil(f2 * NFFT / SR));
    for (let k = a; k <= z; k++) { const f = k * SR / NFFT, v = f <= f1 ? (f - f0) / (f1 - f0 || 1) : (f2 - f) / (f2 - f1 || 1); if (v > 0) w.push([k, v * 2 / (f2 - f0)]); }
    out.push({ w, grave: f2 <= 150 }); }
  return out;
}

function analisarSinal(x) {
  const n = x.length, pad = NFFT / 2, frames = Math.max(1, Math.floor((n + 2 * pad - NFFT) / HOP) + 1);
  const win = new Float64Array(NFFT); for (let i = 0; i < NFFT; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / NFFT);
  const B = bandas(), nb = B.length;
  const L = new Float32Array(frames * nb), rms = new Float32Array(frames);
  const re = new Float64Array(NFFT), im = new Float64Array(NFFT), pw = new Float64Array(NFFT / 2 + 1);
  let maxDb = -Infinity;
  for (let f = 0; f < frames; f++) {
    let e = 0;
    for (let i = 0; i < NFFT; i++) { const k = f * HOP + i - pad, v = k >= 0 && k < n ? x[k] : 0; re[i] = v * win[i]; im[i] = 0; e += v * v; }
    rms[f] = Math.sqrt(e / NFFT);
    fft(re, im);
    for (let k = 0; k <= NFFT / 2; k++) pw[k] = re[k] * re[k] + im[k] * im[k];
    for (let b = 0; b < nb; b++) { let p = 0; for (const [k, v] of B[b].w) p += pw[k] * v;
      const db = 10 * Math.log10(p + 1e-10); L[f * nb + b] = db; if (db > maxDb) maxDb = db; }
  }
  // como o power_to_db do librosa: teto de 80 dB abaixo do máximo, depois fluxo (só o que sobe)
  const piso = maxDb - 80, on = new Float32Array(frames), grave = new Float32Array(frames), nGrave = B.filter((b) => b.grave).length || 1;
  for (let f = 1; f < frames; f++) { let s = 0, g = 0;
    for (let b = 0; b < nb; b++) { const d = Math.max(piso, L[f * nb + b]) - Math.max(piso, L[(f - 1) * nb + b]); if (d > 0) { s += d; if (B[b].grave) g += d; } }
    on[f] = s / nb; grave[f] = g / nGrave; }
  return { on, grave, rms, frames };
}

const media = (a, i0 = 0, i1 = a.length) => { let s = 0; for (let i = i0; i < i1; i++) s += a[i]; return i1 > i0 ? s / (i1 - i0) : 0; };
const desvio = (a) => { const m = media(a); let s = 0; for (const v of a) s += (v - m) ** 2; return Math.sqrt(s / Math.max(1, a.length)) || 1; };

// andamento: autocorrelação do onset, com preferência log-normal em 120 BPM (1 oitava de desvio, como o librosa)
// A autocorrelação é feita em janelas de ~8,9 s (384 quadros, como o tempograma do librosa), cada uma normalizada,
// e depois somada: a média global deixava um trecho forte decidir sozinho e confundia 4/3 do andamento.
function andamento(on) {
  const n = on.length, W = Math.min(384, n), lagMin = Math.floor(FPS * 60 / 240), lagMax = Math.min(W - 1, Math.ceil(FPS * 60 / 40));
  const ac = new Float64Array(lagMax + 1), hw = new Float64Array(W); for (let i = 0; i < W; i++) hw[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (W - 1 || 1));
  const seg = new Float64Array(W); let janelas = 0;
  for (let ini = 0; ini + W <= n; ini += 32) {
    for (let i = 0; i < W; i++) seg[i] = on[ini + i] * hw[i];
    let a0 = 0; for (let i = 0; i < W; i++) a0 += seg[i] * seg[i]; if (a0 <= 1e-12) continue;
    for (let lag = lagMin; lag <= lagMax; lag++) { let s = 0; for (let i = 0; i + lag < W; i++) s += seg[i] * seg[i + lag]; ac[lag] += s / a0; }
    janelas++;
  }
  if (!janelas) return { bpm: 120, pico: 0 };
  let best = -1, bl = lagMin, soma = 0, cont = 0; const v = new Float64Array(lagMax + 1);
  for (let lag = lagMin; lag <= lagMax; lag++) { const bpm = 60 * FPS / lag, w = Math.exp(-0.5 * (Math.log2(bpm / 120)) ** 2); v[lag] = ac[lag] * w;
    if (ac[lag] > 0) { soma += ac[lag]; cont++; } if (v[lag] > best) { best = v[lag]; bl = lag; } }
  // refino parabólico do pico
  const fino = (l) => { if (l > lagMin && l < lagMax) { const a = ac[l - 1], b = ac[l], c = ac[l + 1], den = a - 2 * b + c; if (den < 0) return l + 0.5 * (a - c) / den; } return l; };
  const bpm = 60 * FPS / fino(bl);
  // andamento ambíguo: outro pico forte que não é o dobro nem a metade (ex.: 4/3, música com tercinas).
  // A escolha fica, mas o resumo avisa e o --bpm força o outro.
  let alt = null;
  for (let l = lagMin + 1; l < lagMax; l++) { if (!(v[l] >= v[l - 1] && v[l] >= v[l + 1]) || l === bl) continue;
    const b2 = 60 * FPS / fino(l), r = b2 / bpm; if ([0.5, 1, 2].some((k) => Math.abs(r / k - 1) < 0.06)) continue;
    if (v[l] >= 0.75 * best && (!alt || v[l] > alt.forca)) alt = { bpm: +b2.toFixed(1), forca: v[l] }; }
  return { bpm, pico: ac[bl] / ((soma / Math.max(1, cont)) || 1), alt: alt ? { bpm: alt.bpm, forca: +(alt.forca / best).toFixed(2) } : null };
}

// batidas: programação dinâmica de Ellis (tightness 100, como o librosa)
function batidas(on, bpm) {
  const n = on.length, p = 60 * FPS / bpm, sd = desvio(on);
  const o = Float64Array.from(on, (v) => v / sd);
  // onset suavizado por uma gaussiana estreita (p/32)
  const w = [], r = Math.max(1, Math.round(p / 32 * 4)); for (let k = -r; k <= r; k++) w.push(Math.exp(-0.5 * (k * 32 / p) ** 2));
  const loc = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = -r; k <= r; k++) { const j = i + k; if (j >= 0 && j < n) s += o[j] * w[k + r]; } loc[i] = s; }
  const cum = new Float64Array(n), prev = new Int32Array(n).fill(-1), t0 = Math.round(p / 2), t1 = Math.round(2 * p);
  for (let i = 0; i < n; i++) { let bv = -Infinity, bj = -1;
    for (let j = i - t1; j <= i - t0; j++) { if (j < 0) continue; const v = cum[j] - 100 * Math.log((i - j) / p) ** 2; if (v > bv) { bv = v; bj = j; } }
    cum[i] = loc[i] + (bj >= 0 ? bv : 0); prev[i] = bj; }
  // termina no melhor ponto do último período
  let fim = n - 1; for (let i = Math.max(0, n - Math.ceil(p)); i < n; i++) if (cum[i] > cum[fim]) fim = i;
  const fr = []; for (let i = fim; i >= 0; i = prev[i]) fr.push(i); fr.reverse();
  // tira as batidas fracas do começo e do fim (silêncio, cauda), como o trim do librosa
  const lim = 0.5 * Math.sqrt(media(Float64Array.from(fr, (i) => loc[i] * loc[i])));
  let a = 0, z = fr.length - 1; while (a <= z && loc[fr[a]] < lim) a++; while (z >= a && loc[fr[z]] < lim) z--;
  return fr.slice(a, z + 1);
}

// compasso de 4 tempos: a fase em que o grave bate mais forte é o "1"
function compassos(fr, on, grave) {
  if (fr.length < 8) return { fase: 0, conf: 0 };
  const forca = (i) => { let g = 0, o = 0; for (let k = -2; k <= 2; k++) { g = Math.max(g, grave[i + k] || 0); o = Math.max(o, on[i + k] || 0); } return 2 * g + o; };
  const sc = [0, 0, 0, 0], ct = [0, 0, 0, 0];
  fr.forEach((f, i) => { sc[i % 4] += forca(f); ct[i % 4]++; });
  const m = sc.map((s, k) => s / (ct[k] || 1)), ord = [...m].sort((a, b) => b - a);
  return { fase: m.indexOf(ord[0]), conf: ord[1] > 0 ? ord[0] / ord[1] : 1 };
}

// viradas: compasso cuja energia sobe ou cai ≥ 4 dB contra os 2 anteriores (entrada do refrão, drop, respiro)
function viradas(comp, rms) {
  const db = (t0, t1) => { const a = Math.floor(t0 * FPS), z = Math.max(a + 1, Math.floor(t1 * FPS)); return 20 * Math.log10(Math.sqrt(media(Float64Array.from(rms.subarray(a, z), (v) => v * v))) + 1e-9); };
  const e = []; for (let i = 0; i + 1 < comp.length; i++) e.push(db(comp[i], comp[i + 1]));
  const out = []; let ult = -Infinity;
  for (let i = 2; i < e.length; i++) {
    const antes = (e[i - 1] + e[i - 2]) / 2, d = e[i] - antes;
    if (Math.abs(d) >= 4 && i - ult >= 4) { out.push({ t: +comp[i].toFixed(3), tipo: d > 0 ? "sobe" : "cai", db: +d.toFixed(1) }); ult = i; }
  }
  return out;
}

async function analisar(arq, opc = {}) {
  const x = await decodificar(arq);
  if (x.length < SR * 2) throw new Error("áudio curto demais para achar a batida (menos de 2 s)");
  const { on, grave, rms } = analisarSinal(x);
  const a = andamento(on), pico = a.pico;
  // andamento do tempograma; outro candidato quase tão forte (não o dobro nem a metade) vira aviso, e o --bpm força
  const bpm = opc.bpm > 0 ? opc.bpm : a.bpm, fr = batidas(on, bpm);
  const alt = opc.bpm > 0 || !a.alt || a.alt.forca < 0.95 ? null : a.alt;
  // +1 quadro: o fluxo acusa o golpe ~1 quadro de análise (23 ms) antes; medido com cliques sintéticos (erro final < 10 ms)
  const t = (f) => +((f + 1) / FPS).toFixed(3);
  const bt = fr.map(t);
  const { fase, conf: confComp } = compassos(fr, on, grave);
  const comp = bt.filter((_, i) => i % 4 === fase);
  // confiança: quanto o onset nas batidas se destaca do resto e quão marcado é o pico do andamento
  const nasBatidas = media(Float64Array.from(fr, (f) => Math.max(on[f - 1] || 0, on[f], on[f + 1] || 0))), geral = media(on) || 1e-9;
  const razao = nasBatidas / geral;
  const confianca = razao >= 1.8 && pico >= 2 && !alt ? "alta" : razao >= 1.3 ? "media" : "baixa";
  return {
    arquivo: arq, duracao: +(x.length / SR).toFixed(2), bpm: +bpm.toFixed(1), confianca, intervalo: +(60 / bpm).toFixed(3),
    alternativa: alt, forcado: opc.bpm > 0 || undefined, compasso: { tempos: 4, primeiro: comp[0] ?? null, conf: +confComp.toFixed(2) },
    batidas: bt, compassos: comp, viradas: viradas(comp, rms), gerado: new Date().toISOString(),
  };
}

// trilhas do projeto: index.html (data-faixa="trilha" ou nome de música) e, sem nenhuma, o MONTAGEM.json
function trilhasDoProjeto(dir) {
  const out = []; let html = ""; try { html = fs.readFileSync(path.join(dir, "index.html"), "utf8"); } catch {}
  let catSom = null, attr = null, num = null; try { ({ catSom, attr, num } = require("./faixas-core")); } catch {}
  for (const m of html.matchAll(/<audio\b[^>]*>/g)) {
    const tag = m[0], src = attr ? attr(tag, "src") : (tag.match(/\ssrc="([^"]*)"/) || [])[1]; if (!src) continue;
    const cat = catSom ? catSom(tag, src, attr(tag, "id") || "") : (/data-faixa="trilha"/.test(tag) ? "trilha" : "");
    if (cat !== "trilha") continue;
    const arq = path.resolve(dir, src); if (!fs.existsSync(arq)) continue;
    out.push({ arq, id: attr(tag, "id") || "", start: num(attr(tag, "data-start")), mediaStart: num(attr(tag, "data-media-start")), dur: attr(tag, "data-duration") == null ? null : num(attr(tag, "data-duration")) });
  }
  if (out.length) return out;
  try { const m = JSON.parse(fs.readFileSync(path.join(dir, "MONTAGEM.json"), "utf8"));
    for (const i of m?.etapas?.audio?.itens || []) { if (!/trilha|abertura|fechamento/.test(i.uso || "")) continue;
      const cand = [i.f, path.resolve(dir, String(i.f || ""))].filter(Boolean).find((c) => path.isAbsolute(c) && fs.existsSync(c));
      if (cand) out.push({ arq: cand, id: "", noMontagem: true, uso: i.uso }); }
  } catch {}
  return out;
}

const fmt = (s) => { const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r.toFixed(2).padStart(5, "0")}`; };
function resumo(r) {
  const linhas = [`${path.basename(r.arquivo)}: ${r.bpm} BPM (uma batida a cada ${r.intervalo} s; compasso de 4 = ${(r.intervalo * 4).toFixed(2)} s), confiança ${r.confianca}`,
    `  ${r.batidas.length} batidas, ${r.compassos.length} compassos; primeiro "1" em ${r.compasso.primeiro == null ? "—" : fmt(r.compasso.primeiro)} do arquivo`];
  if (r.viradas.length) linhas.push("  viradas: " + r.viradas.map((v) => `${fmt(v.t)} ${v.tipo === "sobe" ? "▲ sobe" : "▼ cai"} ${Math.abs(v.db)} dB`).join(" · "));
  if (r.alternativa) linhas.push(`  ⚠ andamento ambíguo: pode ser ${r.alternativa.bpm} BPM (força ${Math.round(r.alternativa.forca * 100)}% da escolhida). Confira se os cortes caem nos golpes; se não, rode de novo com --bpm ${r.alternativa.bpm}.`);
  if (r.confianca === "baixa") linhas.push("  ⚠ batida pouco marcada (ambiente, piano livre, sem percussão): corte pelas frases da música, não pela batida.");
  if (r.noVideo) linhas.push(`  no vídeo: primeiro "1" em ${r.noVideo.compassos[0] == null ? "—" : fmt(r.noVideo.compassos[0])}`);
  return linhas.join("\n");
}

async function main() {
  const args = process.argv.slice(2), alvo = args.find((a, i) => !a.startsWith("--") && !["--saida", "--bpm"].includes(args[i - 1]));
  const json = args.includes("--json"), iS = args.indexOf("--saida"), saida = iS >= 0 ? args[iS + 1] : null;
  const iB = args.indexOf("--bpm"), opc = { bpm: iB >= 0 ? +args[iB + 1] : 0 };
  if (!alvo) { console.error('Uso: node batidas.js "<pasta do projeto | arquivo de áudio>" [--json] [--saida arquivo.json]'); process.exit(2); }
  const st = fs.existsSync(alvo) ? fs.statSync(alvo) : null;
  if (!st) { console.error("Não achei: " + alvo); process.exit(1); }
  if (st.isFile()) {
    const r = await analisar(alvo, opc);
    if (saida) fs.writeFileSync(saida, JSON.stringify(r, null, 1));
    console.log(json ? JSON.stringify(r, null, 1) : resumo(r)); return;
  }
  const lista = trilhasDoProjeto(alvo);
  if (!lista.length) { console.log("Nenhuma trilha no projeto: marque a trilha com data-faixa=\"trilha\" no index.html ou escolha uma na etapa Áudio da Montagem."); return; }
  const pasta = path.join(alvo, "renders", "editclau", "batidas"); fs.mkdirSync(pasta, { recursive: true });
  for (const t of lista) {
    try {
      const r = await analisar(t.arq, opc);
      if (!t.noMontagem) { // relógio do vídeo: data-start + (tempo no arquivo − data-media-start), só o que toca
        const ini = t.mediaStart || 0, fim = t.dur == null ? Infinity : ini + t.dur;
        const conv = (a) => a.filter((s) => s >= ini && s <= fim).map((s) => +(t.start + s - ini).toFixed(3));
        r.noVideo = { id: t.id, start: t.start, mediaStart: ini, batidas: conv(r.batidas), compassos: conv(r.compassos),
          viradas: r.viradas.filter((v) => v.t >= ini && v.t <= fim).map((v) => ({ ...v, t: +(t.start + v.t - ini).toFixed(3) })) };
      }
      const nome = path.basename(t.arq).replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "_");
      fs.writeFileSync(path.join(pasta, nome + ".json"), JSON.stringify(r, null, 1));
      console.log(resumo(r) + `\n  gravado em renders/editclau/batidas/${nome}.json`);
    } catch (e) { console.log(`${path.basename(t.arq)}: não deu para analisar (${e.message})`); }
  }
}

if (require.main === module) main().catch((e) => { console.error("Erro: " + e.message); process.exit(1); });
module.exports = { analisar, trilhasDoProjeto };
