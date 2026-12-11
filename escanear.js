#!/usr/bin/env node
// EditClau - Criado por Mateus Silva, 2026
// escanear.js — medição quadro a quadro de uma referência (método em regras/escanear-referencia.md).
// Só Node + ffmpeg/ffprobe (spawn direto, sem shell; nada que o antivírus barre).
//
// Comandos:
//   node escanear.js info   <vídeo>
//   node escanear.js quadros <vídeo> --inicio s --duracao s --saida <pasta> [--largura px]
//       todos os quadros do trecho em PNG, numerados pelo quadro do vídeo (f<N>.png, N = tempo × fps)
//   node escanear.js medir  <vídeo> --inicio s --duracao s [--regiao x0,y0,x1,y1] [--cor claro|amarelo|branco|verde|hex:RRGGBB[:tol]] [--json]
//       por quadro: ritmo (diferença para o anterior), luz (luminância, % estourado), nitidez da imagem e,
//       na região, a caixa do elemento pela cor, pixels, cor média, nitidez da borda, halo e a distância ao ponto final
//   node escanear.js tira   --ref <vídeo> --ref-t t1,t2,… --rec <vídeo> --rec-t t1,t2,… --saida <x.jpg> [--altura 300] [--colunas 4]
//       pares referência × recriação nos mesmos instantes relativos, numa folha só
//   node escanear.js cena   <vídeo> [--t t1,t2,…] [--regiao x0,y0,x1,y1] [--rec <vídeo> [--rec-t t1,t2,…]] [--json]
//       leitura de cena (luz, cor das sombras e das luzes, saturação, foco por faixa, textura e paleta) em cada instante;
//       --regiao tira moldura preta e rosto da conta; com --rec, mede a recriação do mesmo jeito. Sem --t, 6 instantes espalhados. Como ler: analista-de-referencia/cena.md
"use strict";
const { spawn, execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (nome, padrao) => { const i = args.indexOf("--" + nome); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : padrao; };
const tem = (nome) => args.includes("--" + nome);
const sair = (msg) => { console.error("ERRO: " + msg); process.exit(1); };

function info(video) {
  const out = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate,avg_frame_rate,nb_frames:stream_side_data=rotation:format=duration", "-of", "json", video], { encoding: "utf8" });
  const j = JSON.parse(out), s = j.streams[0] || {};
  const fr = (x) => { const [a, b] = String(x || "0/1").split("/").map(Number); return b ? a / b : 0; };
  const rot = Math.abs(Number(((s.side_data_list || [])[0] || {}).rotation || 0));
  const w = rot === 90 || rot === 270 ? s.height : s.width, h = rot === 90 || rot === 270 ? s.width : s.height;
  const fps = fr(s.r_frame_rate), media = fr(s.avg_frame_rate);
  return { largura: w, altura: h, fps: Math.round(fps * 1000) / 1000, fpsMedio: Math.round(media * 1000) / 1000, variavel: Math.abs(fps - media) > 0.05, duracao: Number(j.format.duration), quadros: Number(s.nb_frames) || null };
}

// busca exata (sem o 1º quadro duplicado da busca rápida): início alinhado ao quadro; busca rápida até 1 s antes e decodifica o resto
function busca(ini, fps) { const q = Math.round(ini * fps), t = q / fps, pre = Math.max(0, t - 1); return { q, args: ["-ss", pre.toFixed(4), "-i"], depois: ["-ss", (t - pre - 0.5 / fps).toFixed(4), "-fps_mode", "passthrough"] }; }
// lê os quadros do trecho como RGB cru, um por vez (memória constante)
function lerQuadros(video, ini, dur, largura, cadaQuadro) {
  return new Promise((ok, erro) => {
    const vf = largura ? [`scale=${largura}:-2`] : [];
    const bz = busca(ini, info(video).fps);
    const p = spawn("ffmpeg", ["-v", "error", ...bz.args, video, ...bz.depois, "-t", String(dur), ...(vf.length ? ["-vf", vf.join(",")] : []), "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"], { windowsHide: true });
    let w = 0, h = 0, buf = Buffer.alloc(0), n = 0;
    const meta = info(video); w = largura || meta.largura; h = largura ? Math.round((meta.altura * largura) / meta.largura / 2) * 2 : meta.altura;
    const tam = w * h * 3;
    p.stdout.on("data", (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= tam) { cadaQuadro(buf.subarray(0, tam), w, h, n++); buf = buf.subarray(tam); }
    });
    let err = ""; p.stderr.on("data", (d) => (err += d));
    p.on("close", (c) => (c === 0 ? ok({ w, h, n }) : erro(new Error(err || "ffmpeg saiu com " + c))));
    p.on("error", erro);
  });
}

// critério de cor do elemento
function criterio(nome) {
  nome = nome || "claro";
  if (nome.startsWith("hex:")) {
    const [, hex, tol] = nome.split(":"); const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16), t = Number(tol || 40);
    return (R, G, B) => Math.abs(R - r) <= t && Math.abs(G - g) <= t && Math.abs(B - b) <= t;
  }
  return {
    amarelo: (R, G, B) => R > 195 && G > 175 && B < 160 && Math.abs(R - G) < 45,
    branco: (R, G, B) => R > 200 && G > 200 && B > 200,
    verde: (R, G, B) => G > 150 && G - R > 70 && G - B > 30,
    claro: (R, G, B) => (R > 195 && G > 175 && Math.abs(R - G) < 45) && (B < 160 || B > 150),
  }[nome] || sair("cor desconhecida: " + nome);
}
// percentil de um histograma de 0..255 (gradientes)
function percentil(hist, total, p) { let alvo = total * p, soma = 0; for (let i = 0; i < hist.length; i++) { soma += hist[i]; if (soma >= alvo) return i; } return hist.length - 1; }

async function medir(video) {
  const m = info(video), ini = Number(opt("inicio", 0)), dur = Number(opt("duracao", Math.min(5, m.duracao)));
  const reg = (opt("regiao", "") || "").split(",").map(Number); const temReg = reg.length === 4 && reg.every((x) => !isNaN(x));
  const ok = criterio(opt("cor", "claro"));
  const linhas = []; let ant = null;
  await lerQuadros(video, ini, dur, null, (q, w, h, i) => {
    const N = Math.round(ini * m.fps) + i;
    // ritmo, luz e nitidez da imagem inteira (amostra a cada 2 px para ficar rápido)
    let soma = 0, est = 0, dif = 0, cont = 0; const hg = new Uint32Array(256); let hgN = 0;
    for (let y = 0; y < h - 2; y += 2) for (let x = 0; x < w - 2; x += 2) {
      const k = (y * w + x) * 3, L = (q[k] + q[k + 1] + q[k + 2]) / 3; soma += L; if (L > 245) est++; cont++;
      if (ant) dif += Math.abs(L - (ant[k] + ant[k + 1] + ant[k + 2]) / 3);
      const k2 = (y * w + x + 1) * 3, k3 = ((y + 1) * w + x) * 3;
      const g = Math.min(255, Math.round(Math.hypot((q[k2] + q[k2 + 1] + q[k2 + 2]) / 3 - L, (q[k3] + q[k3 + 1] + q[k3 + 2]) / 3 - L)));
      hg[g]++; hgN++;
    }
    const linha = { quadro: N, t: +(N / m.fps).toFixed(3), lum: +(soma / cont).toFixed(1), estourado: +((100 * est) / cont).toFixed(1), dif: ant ? +(dif / cont).toFixed(1) : null, nitidez: percentil(hg, hgN, 0.99) };
    if (temReg) {
      const [x0, y0, x1, y1] = reg; let px = 0, sr = 0, sg = 0, sb = 0, halo = 0; const linhasY = new Uint32Array(h), colsX = new Uint32Array(w); const he = new Uint32Array(256); let heN = 0;
      for (let y = Math.max(0, y0); y < Math.min(h - 1, y1); y++) for (let x = Math.max(0, x0); x < Math.min(w - 1, x1); x++) {
        const k = (y * w + x) * 3, R = q[k], G = q[k + 1], B = q[k + 2];
        if (ok(R, G, B)) { px++; sr += R; sg += G; sb += B; linhasY[y]++; colsX[x]++; }
        else if (G - R > 25 && G > 60) halo++;
        const L = (R + G + B) / 3, k2 = k + 3, k3 = k + w * 3;
        he[Math.min(255, Math.round(Math.hypot((q[k2] + q[k2 + 1] + q[k2 + 2]) / 3 - L, (q[k3] + q[k3 + 1] + q[k3 + 2]) / 3 - L)))]++; heN++;
      }
      const pc = (arr, p) => { let alvo = px * p, soma = 0; for (let i = 0; i < arr.length; i++) { soma += arr[i]; if (soma >= alvo) return i; } return arr.length - 1; };
      const t = pc(linhasY, 0.01), b = pc(linhasY, 0.99), l = pc(colsX, 0.01), r = pc(colsX, 0.99);
      Object.assign(linha, px >= 80 ? { px, topo: t, base: b, esq: l, dir: r, larg: r - l, alt: b - t, cor: [Math.round(sr / px), Math.round(sg / px), Math.round(sb / px)], borda: percentil(he, heN, 0.995), halo } : { px, borda: percentil(he, heN, 0.995), halo });
    }
    linhas.push(linha); ant = Buffer.from(q);
  });
  // quadros repetidos (animação "em dois"/"em três") e distância ao ponto final (curva)
  const iguais = linhas.filter((x) => x.dif !== null && x.dif < 0.6).length;
  // ritmo do ELEMENTO: parado em relação ao quadro anterior (mesma caixa e pixels a ±1,5%) = animação em dois/três
  for (let i = 1; i < linhas.length; i++) { const a = linhas[i - 1], b = linhas[i]; if (a.topo !== undefined && b.topo !== undefined) b.parado = Math.abs(a.topo - b.topo) <= 1 && Math.abs(a.esq - b.esq) <= 1 && Math.abs(a.larg - b.larg) <= 2 && Math.abs(a.px - b.px) <= 0.015 * a.px; }
  const parados = linhas.filter((x) => x.parado).length;
  const comCaixa = linhas.filter((x) => x.topo !== undefined);
  if (comCaixa.length > 2) {
    const fim = comCaixa[comCaixa.length - 1];
    for (const x of comCaixa) { x.resto = { topo: x.topo - fim.topo, esq: x.esq - fim.esq, larg: x.larg - fim.larg }; }
    let anterior = null;
    for (const x of comCaixa) { const v = x.resto.topo; if (anterior !== null && v !== anterior && Math.abs(anterior) > 2) x.fracao = +(v / anterior).toFixed(2); if (anterior === null || v !== anterior) anterior = v; }
  }
  const resumo = { video: path.basename(video), ...m, inicio: ini, duracao: dur, regiao: temReg ? reg : null, cor: opt("cor", "claro"), quadrosMedidos: linhas.length, quadrosIguaisAoAnterior: iguais, elementoParadoNoQuadro: parados };
  if (tem("json")) return console.log(JSON.stringify({ resumo, quadros: linhas }, null, 1));
  console.log(`# ${resumo.video} · ${m.largura}×${m.altura} · ${m.fps} qps${m.variavel ? " (VARIÁVEL)" : ""} · ${ini}–${(ini + dur).toFixed(2)} s · ${linhas.length} quadros, ${iguais} iguais ao anterior${temReg ? `, elemento parado em ${parados} (em dois ≈ metade)` : ""}`);
  console.log(temReg ? "| quadro | t | lum | estour.% | dif | nitidez | px | topo | base | esq | dir | larg | alt | resto topo | fração | parado | cor | borda | halo |" : "| quadro | t | lum | estour.% | dif | nitidez |");
  console.log(temReg ? "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|" : "|---|---|---|---|---|---|");
  for (const x of linhas) {
    const base = `| f${x.quadro} | ${x.t} | ${x.lum} | ${x.estourado} | ${x.dif ?? "-"} | ${x.nitidez} |`;
    if (!temReg) { console.log(base); continue; }
    console.log(x.topo === undefined ? `${base} ${x.px} | - | - | - | - | - | - | - | - | - | - | ${x.borda} | ${x.halo} |`
      : `${base} ${x.px} | ${x.topo} | ${x.base} | ${x.esq} | ${x.dir} | ${x.larg} | ${x.alt} | ${x.resto ? x.resto.topo : "-"} | ${x.fracao ?? "-"} | ${x.parado ? "=" : ""} | ${x.cor.join(",")} | ${x.borda} | ${x.halo} |`);
  }
}

async function quadros(video) {
  const m = info(video), ini = Number(opt("inicio", 0)), dur = Number(opt("duracao", 3)), saida = opt("saida") || sair("falta --saida <pasta>");
  fs.mkdirSync(saida, { recursive: true });
  const largura = opt("largura"), primeiro = Math.round(ini * m.fps);
  const vf = largura ? ["-vf", `scale=${largura}:-2`] : [];
  const bz = busca(ini, m.fps);
  execFileSync("ffmpeg", ["-v", "error", "-y", ...bz.args, video, ...bz.depois, "-t", String(dur), ...vf, "-start_number", String(primeiro), path.join(saida, "f%04d.png")], { windowsHide: true });
  const n = fs.readdirSync(saida).filter((f) => /^f\d{4}\.png$/.test(f)).length;
  console.log(`${n} quadros em ${saida} (f${String(primeiro).padStart(4, "0")}.png = ${ini} s; ${m.fps} qps)`);
}

function tira() {
  const ref = opt("ref") || sair("falta --ref"), rec = opt("rec") || sair("falta --rec"), saida = opt("saida") || sair("falta --saida");
  const rt = (opt("ref-t") || "").split(",").map(Number), ct = (opt("rec-t") || "").split(",").map(Number);
  if (!rt.length || rt.length !== ct.length || rt.some(isNaN) || ct.some(isNaN)) sair("--ref-t e --rec-t precisam ter a mesma quantidade de tempos");
  const alt = Number(opt("altura", 300)), col = Number(opt("colunas", 4));
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "tira-"));
  rt.forEach((t, i) => {
    const a = path.join(tmp, `r${i}.png`), b = path.join(tmp, `m${i}.png`), p = path.join(tmp, `p${String(i).padStart(3, "0")}.png`);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(t), "-i", ref, "-frames:v", "1", "-vf", `scale=-2:${alt}`, a], { windowsHide: true });
    execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(ct[i]), "-i", rec, "-frames:v", "1", "-vf", `scale=-2:${alt}`, b], { windowsHide: true });
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", a, "-i", b, "-filter_complex", "[0][1]hstack", p], { windowsHide: true });
  });
  const linhas = Math.ceil(rt.length / col);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(tmp, "p%03d.png"), "-vf", `tile=${col}x${linhas}:padding=4:color=white`, "-frames:v", "1", saida], { windowsHide: true });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`tira: ${saida} (${rt.length} pares; em cada par, referência à esquerda e recriação à direita)`);
}

// LEITURA DE CENA (07/12/2026): o que dá profundidade, matéria e clima a um quadro, em número
function quadroCru(video, t, m, reg) {
  const [x0, y0, x1, y1] = reg || [0, 0, m.largura, m.altura], rw = x1 - x0, rh = y1 - y0;
  if (!(x0 >= 0 && y0 >= 0 && rw >= 50 && rh >= 50 && x1 <= m.largura && y1 <= m.altura)) sair(`--regiao fora do quadro (${m.largura}×${m.altura})`);
  const w = Math.min(1080, rw) & ~1, h = Math.round((rh * w) / rw / 2) * 2;
  const q = execFileSync("ffmpeg", ["-v", "error", "-ss", String(t), "-i", video, "-frames:v", "1", "-vf", `crop=${rw}:${rh}:${x0}:${y0},scale=${w}:${h}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"], { windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
  if (q.length < w * h * 3) throw new Error(`sem quadro em ${t} s`);
  return { q, w, h };
}
function lerCena({ q, w, h }) {
  const hl = new Uint32Array(256), hg = new Uint32Array(256), faixas = Array.from({ length: 5 }, () => new Uint32Array(256)), cols = Array.from({ length: 3 }, () => new Uint32Array(256)), caixas = new Map();
  const L = (k) => 0.2126 * q[k] + 0.7152 * q[k + 1] + 0.0722 * q[k + 2]; let n = 0, sat = 0;
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const k = (y * w + x) * 3, l = L(k), g = Math.min(255, Math.round(Math.hypot(L(k + 3) - l, L(k + w * 3) - l) * 2)); // ×2: meio nível de precisão
    hl[Math.round(l)]++; hg[g]++; faixas[Math.floor((y / h) * 5)][g]++; cols[Math.floor((x / w) * 3)][g]++; n++;
    const mx = Math.max(q[k], q[k + 1], q[k + 2]), mn = Math.min(q[k], q[k + 1], q[k + 2]); sat += mx ? (mx - mn) / mx : 0;
    if (!(x % 3) && !(y % 3)) { const c = ((q[k] >> 4) << 8) | ((q[k + 1] >> 4) << 4) | (q[k + 2] >> 4), v = caixas.get(c) || [0, 0, 0, 0]; v[0]++; v[1] += q[k]; v[2] += q[k + 1]; v[3] += q[k + 2]; caixas.set(c, v); }
  }
  const p = (a) => percentil(hl, n, a), p20 = p(0.2), p85 = p(0.85), media = (ok) => { let c = 0, r = 0, g = 0, b = 0; for (let k = 0; k < w * h * 3; k += 6) if (ok(L(k))) { c++; r += q[k]; g += q[k + 1]; b += q[k + 2]; } return c ? [r / c, g / c, b / c] : [0, 0, 0]; };
  const hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""), somb = media((l) => l <= p20), luz = media((l) => l >= p85);
  const rel = (lista) => { const v = lista.map((a) => percentil(a, a.reduce((s, x) => s + x, 0), 0.98)), mx = Math.max(...v, 1); return v.map((x) => +(x / mx).toFixed(2)); };
  // paleta: junta as caixas de cor mais cheias com as vizinhas
  const cores = [...caixas.values()].sort((a, b) => b[0] - a[0]), pal = [], tot = cores.reduce((s, v) => s + v[0], 0);
  for (const v of cores) { const c = [v[1] / v[0], v[2] / v[0], v[3] / v[0]], d = pal.map((a) => Math.hypot(...a.c.map((z, i) => z - c[i]))), i = d.indexOf(Math.min(...d)); if (pal.length && (d[i] < 48 || pal.length >= 8)) pal[i].n += v[0]; else pal.push({ c, n: v[0] }); }
  return { escuro: p(0.05), meio: p(0.5), claro: p(0.95), faixaDeLuz: p(0.95) - p(0.05), sombra: hex(somb), calorSombra: Math.round(somb[0] - somb[2]), luz: hex(luz), calorLuz: Math.round(luz[0] - luz[2]), saturacao: Math.round((100 * sat) / n), focoTopoBase: rel(faixas), focoEsqDir: rel(cols), textura: percentil(hg, n, 0.5) / 2,
    paleta: pal.sort((a, b) => b.n - a.n).slice(0, 6).map((a) => ({ cor: hex(a.c), pct: Math.round((100 * a.n) / tot) })) };
}
function cena(video) {
  const reg = opt("regiao") ? opt("regiao").split(",").map(Number) : null;
  const lista = (v, nome) => { const m = info(v), t = opt(nome) ? opt(nome).split(",").map(Number) : [0.04, 0.22, 0.4, 0.58, 0.76, 0.94].map((k) => +(k * m.duracao).toFixed(2)); if (t.some(isNaN)) sair(`--${nome} precisa ser uma lista de segundos`); return t.map((x) => ({ t: x, ...lerCena(quadroCru(v, x, m, nome === "t" ? reg : null)) })); };
  const grupos = [["referência", video, lista(video, "t")]]; if (opt("rec")) grupos.push(["recriação", opt("rec"), lista(opt("rec"), "rec-t")]);
  if (tem("json")) return console.log(JSON.stringify(grupos.map(([papel, v, quadros]) => ({ papel, video: path.basename(v), quadros })), null, 1));
  for (const [papel, v, qs] of grupos) {
    console.log(`
# Leitura de cena · ${papel} · ${path.basename(v)}
| t | escuro/meio/claro | faixa de luz | sombras (R−B) | luzes (R−B) | sat.% | foco topo→base | foco esq→dir | textura | paleta |
|---|---|---|---|---|---|---|---|---|---|`);
    for (const x of qs) console.log(`| ${x.t} | ${x.escuro}/${x.meio}/${x.claro} | ${x.faixaDeLuz} | ${x.sombra} (${x.calorSombra}) | ${x.luz} (${x.calorLuz}) | ${x.saturacao} | ${x.focoTopoBase.join(" ")} | ${x.focoEsqDir.join(" ")} | ${x.textura} | ${x.paleta.map((c) => `${c.cor} ${c.pct}%`).join(", ")} |`);
  }
}

(async () => {
  try {
    if (cmd === "info") console.log(JSON.stringify(info(args[1] || sair("falta o vídeo")), null, 1));
    else if (cmd === "quadros") await quadros(args[1] || sair("falta o vídeo"));
    else if (cmd === "medir") await medir(args[1] || sair("falta o vídeo"));
    else if (cmd === "tira") tira();
    else if (cmd === "cena") cena(args[1] || sair("falta o vídeo"));
    else { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 17).map((l) => l.replace(/^\/\/ ?/, "")).join("\n")); }
  } catch (e) { sair(e.message); }
})();
