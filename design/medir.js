// EditClau - Criado por Mateus Silva, 2026
// EditClau Design — medidor de arte parada (modo Arte da skill analista-de-referencia): lê uma imagem (post, slide, capa,
// banner, print) e dá em número o que o olho estima mal. Tudo na base 1080 de largura, a mesma do motor design/arte.js.
// Sem dependências: Node + ffmpeg. Não altera a imagem.
//
// Uso:
//   node medir.js <imagem> [--rec <recriação>] [--saida <pasta>] [--caixa x0,y0,x1,y1] [--par x,y,x,y[;x,y,x,y…]] [--json]
//
// - paleta com a % de área, luz (escuro/meio/claro), saturação, temperatura de sombras e luzes, textura;
// - vazio (% da área sem detalhe), peso visual (centro da atenção em x e y), simetria e faixas de conteúdo com a margem;
// - --caixa: mede dentro de um retângulo (um bloco de texto, um card): extremos do que há nele e as faixas (linhas de texto);
// - --par: contraste WCAG entre dois pontos (letra e fundo), média de 3×3 px em cada um;
// - --rec: mede também a recriação e mostra a diferença; --saida grava grade.jpg (régua de 100 em 100) e testes.jpg
//   (original, cinza, borrão de 20 px e miniatura; com --rec, a recriação na linha de baixo).
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const a = process.argv.slice(2), opt = (n) => { const i = a.indexOf("--" + n); return i >= 0 ? a[i + 1] : null; }, tem = (n) => a.includes("--" + n);
const sair = (m) => { console.error(m); process.exit(1); };
const img = a[0]; if (!img || img.startsWith("--")) sair("uso: node medir.js <imagem> [--rec <imagem>] [--saida <pasta>] [--caixa x0,y0,x1,y1] [--par x,y,x,y;…] [--json]");
const ff = (args) => execFileSync("ffmpeg", ["-v", "error", ...args], { windowsHide: true, maxBuffer: 256 * 1024 * 1024 });
const BASE = 1080;

function abrir(f) {
  if (!fs.existsSync(f)) sair("não achei " + f);
  const [W, H] = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", f], { windowsHide: true }).toString().trim().split(/[,\r\n]+/).map(Number);
  if (!W || !H) sair("não consegui ler a imagem " + f);
  const w = BASE, h = Math.round((H * BASE) / W);
  if (h > 12000) sair("imagem alta demais; corte antes de medir");
  // transparência vira branco, para não medir pixel escondido
  const q = ff(["-i", f, "-frames:v", "1", "-filter_complex", `color=white:s=${w}x${h}[b];[0:v]scale=${w}:${h}:flags=area,format=rgba[i];[b][i]overlay=shortest=1:format=gbrp,format=rgb24`, "-f", "rawvideo", "pipe:1"]);
  if (q.length < w * h * 3) sair("imagem incompleta: " + f);
  return { f, W, H, w, h, q };
}
const hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const pct = (hist, n, p) => { let s = 0; for (let i = 0; i < hist.length; i++) if ((s += hist[i]) >= n * p) return i; return hist.length - 1; };

// faixas com conteúdo numa projeção (linhas ou colunas com detalhe), juntando vãos de até `vao` px
function faixas(proj, min, vao, ini) {
  const out = []; let s = -1, ult = -1;
  for (let i = 0; i <= proj.length; i++) {
    if (i < proj.length && proj[i] >= min) { if (s < 0) s = i; ult = i; }
    else if (s >= 0 && (i === proj.length || i - ult > vao)) { if (ult - s >= 5) out.push([s + ini, ult + 1 + ini]); s = -1; }
  }
  return out;
}

function medir({ W, H, w, h, q }, caixa) {
  const L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = 0.2126 * q[i * 3] + 0.7152 * q[i * 3 + 1] + 0.0722 * q[i * 3 + 2];
  const [x0, y0, x1, y1] = caixa || [0, 0, w, h];
  const hl = new Uint32Array(256), hg = new Uint32Array(512), lin = new Uint32Array(y1 - y0), col = new Uint32Array(x1 - x0), caixas = new Map();
  const C = 20, cx = Math.ceil((x1 - x0) / C), cy = Math.ceil((y1 - y0) / C), cel = new Float32Array(cx * cy);
  let n = 0, sat = 0, pe = 0, px = 0, py = 0, sim = 0, sn = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * w + x, k = i * 3, l = L[i];
    const g = x < w - 1 && y < h - 1 ? Math.hypot(L[i + 1] - l, L[i + w] - l) : 0;
    n++; hl[Math.round(l)]++; hg[Math.min(511, Math.round(g * 2))]++;
    const mx = Math.max(q[k], q[k + 1], q[k + 2]), mn = Math.min(q[k], q[k + 1], q[k + 2]); sat += mx ? (mx - mn) / mx : 0;
    if (g > 24) { lin[y - y0]++; col[x - x0]++; cel[Math.floor((y - y0) / C) * cx + Math.floor((x - x0) / C)]++; pe += g; px += g * (x - x0); py += g * (y - y0); }
    const e = y * w + (x0 + x1 - 1 - x); if (x < (x0 + x1) / 2) { sim += Math.abs(l - L[e]); sn++; }
    if (!(x % 3) && !(y % 3)) { const c = ((q[k] >> 4) << 8) | ((q[k + 1] >> 4) << 4) | (q[k + 2] >> 4), v = caixas.get(c) || [0, 0, 0, 0]; v[0]++; v[1] += q[k]; v[2] += q[k + 1]; v[3] += q[k + 2]; caixas.set(c, v); }
  }
  const p20 = pct(hl, n, 0.2), p85 = pct(hl, n, 0.85);
  const media = (ok) => { let c = 0, r = 0, g = 0, b = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * w + x; if (ok(L[i])) { c++; r += q[i * 3]; g += q[i * 3 + 1]; b += q[i * 3 + 2]; } } return c ? [r / c, g / c, b / c] : [0, 0, 0]; };
  const somb = media((l) => Math.round(l) <= p20), luz = media((l) => Math.round(l) >= p85);
  // as cores mais cheias, juntando as vizinhas; um destaque pequeno e saturado conta mesmo com pouca área
  const cores = [...caixas.values()].sort((p, r) => r[0] - p[0]), pal = [], tot = cores.reduce((s, v) => s + v[0], 0);
  for (const v of cores) { const c = [v[1] / v[0], v[2] / v[0], v[3] / v[0]]; let m = 1e9, j = -1; pal.forEach((z, i) => { const d = Math.hypot(...z.c.map((t, i2) => t - c[i2])); if (d < m) { m = d; j = i; } }); if (j >= 0 && (m < 52 || pal.length >= 14)) pal[j].n += v[0]; else pal.push({ c, n: v[0] }); }
  const sa = (c) => Math.max(...c) - Math.min(...c), ord = pal.sort((p, r) => r.n - p.n), top = ord.slice(0, 6).filter((z) => z.n / tot > 0.001), dest = ord.slice(6).filter((z) => sa(z.c) > 110 && z.n / tot > 0.002).slice(0, 2);
  const cheias = cel.reduce((s, v) => s + (v > C * C * 0.02 ? 1 : 0), 0);
  const fl = faixas(lin, 2, 3, y0), fc = faixas(col, 2, 8, x0);
  const lim = (f, i, j) => (f.length ? [f[0][0] - i, j - f[f.length - 1][1]] : [null, null]);
  const [mt, mb] = lim(fl, y0, y1), [me, md] = lim(fc, x0, x1);
  return { original: `${W}×${H}`, base: `${w}×${h}`, proporcao: +(W / H).toFixed(3), luz: [pct(hl, n, 0.05), pct(hl, n, 0.5), pct(hl, n, 0.95)], saturacao: Math.round((100 * sat) / n),
    sombras: hex(somb), calorSombras: Math.round(somb[0] - somb[2]), luzes: hex(luz), calorLuzes: Math.round(luz[0] - luz[2]), textura: pct(hg, n, 0.5) / 2,
    vazio: Math.round(100 * (1 - cheias / (cx * cy))), peso: pe ? [Math.round((100 * px) / pe / (x1 - x0)), Math.round((100 * py) / pe / (y1 - y0))] : null, simetria: Math.round(100 - (100 * sim) / sn / 255),
    margens: { topo: mt, direita: md, base: mb, esquerda: me }, linhas: fl, colunas: fc,
    paleta: [...top, ...dest].map((z) => ({ cor: hex(z.c), pct: +((100 * z.n) / tot).toFixed(1) })) };
}
function contraste(im, par) {
  const pt = (x, y) => { if (!(x >= 1 && y >= 1 && x < im.w - 1 && y < im.h - 1)) sair("ponto fora da imagem: " + x + "," + y); const c = [0, 0, 0]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (let k = 0; k < 3; k++) c[k] += im.q[((y + j) * im.w + x + i) * 3 + k] / 9; return c; };
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const [x, y, x2, y2] = par, c1 = pt(x, y), c2 = pt(x2, y2), l1 = lum(c1), l2 = lum(c2);
  return { a: hex(c1), b: hex(c2), contraste: Math.floor((100 * (Math.max(l1, l2) + 0.05)) / (Math.min(l1, l2) + 0.05)) / 100 };
}
function folhas(ims, pasta) {
  fs.mkdirSync(pasta, { recursive: true });
  const esc = (im) => `color=white:s=${im.w}x${im.h}`;
  ims.forEach((im, i) => ff(["-y", "-i", im.f, "-filter_complex", `${esc(im)}[b];[0:v]scale=${im.w}:${im.h},format=rgba[i];[b][i]overlay=shortest=1:format=gbrp,drawgrid=w=100:h=100:t=1:c=cyan@0.55,drawgrid=w=500:h=500:t=3:c=magenta@0.8`, "-frames:v", "1", "-q:v", "3", path.join(pasta, i ? "grade-rec.jpg" : "grade.jpg")]));
  const h = Math.round((ims[0].h * 400) / ims[0].w / 2) * 2, ent = [], fil = [];
  ims.forEach((im, i) => {
    ent.push("-i", im.f);
    fil.push(`${esc(im)}[b${i}];[${i}:v]scale=${im.w}:${im.h},format=rgba[i${i}];[b${i}][i${i}]overlay=shortest=1:format=gbrp,split=4[o${i}][c${i}][d${i}][m${i}];[o${i}]scale=400:${h},setsar=1[o2${i}];[c${i}]hue=s=0,scale=400:${h},setsar=1[c2${i}];[d${i}]gblur=sigma=20,scale=400:${h},setsar=1[d2${i}];[m${i}]scale=160:-2,pad=400:${h}:(ow-iw)/2:(oh-ih)/2:white,setsar=1[m2${i}];[o2${i}][c2${i}][d2${i}][m2${i}]hstack=4[l${i}]`);
  });
  ff(["-y", ...ent, "-filter_complex", fil.join(";") + (ims.length > 1 ? ";[l0][l1]vstack[s]" : ";[l0]null[s]"), "-map", "[s]", "-frames:v", "1", "-q:v", "3", path.join(pasta, "testes.jpg")]);
}

const ims = [abrir(img)]; if (opt("rec")) ims.push(abrir(opt("rec")));
const caixa = opt("caixa") ? opt("caixa").split(",").map(Number) : null;
if (caixa && !(caixa.length === 4 && caixa.every(Number.isInteger) && caixa[0] >= 0 && caixa[1] >= 0 && caixa[2] - caixa[0] >= 10 && caixa[3] - caixa[1] >= 10 && ims.every((im) => caixa[2] <= im.w && caixa[3] <= im.h))) sair(`--caixa x0,y0,x1,y1 em px inteiros da base 1080 (imagem: ${ims.map((i) => i.w + "×" + i.h).join(" e ")})`);
const pares = opt("par") ? opt("par").split(";").map((p) => p.split(",").map(Number)) : [];
if (pares.some((p) => p.length !== 4 || !p.every(Number.isInteger))) sair("--par x,y,x,y (letra e fundo, em px da base 1080)");
const R = ims.map((im) => ({ ...medir(im, caixa), contrastes: pares.map((p) => contraste(im, p)) }));
if (opt("saida")) folhas(ims, path.resolve(opt("saida")));
if (tem("json")) console.log(JSON.stringify(R.map((r, i) => ({ papel: i ? "recriação" : "referência", arquivo: path.basename(ims[i].f), ...r })), null, 1));
else {
  const l = (nome, f) => console.log(`| ${nome} | ${R.map(f).join(" | ")} |`), fx = (v) => v.slice(0, 14).map(([p, u]) => `${p}–${u} (${u - p})`).join(", ") + (v.length > 14 ? ` … +${v.length - 14}` : "");
  console.log(`| medida (base 1080${caixa ? ", caixa " + caixa.join(",") : ""}) | referência |${R[1] ? " recriação |" : ""}\n|---|---|${R[1] ? "---|" : ""}`);
  l("tamanho original", (r) => `${r.original} (${r.proporcao})`); l("escuro / meio / claro", (r) => r.luz.join(" / ")); l("saturação %", (r) => r.saturacao);
  l("sombras (R−B)", (r) => `${r.sombras} (${r.calorSombras})`); l("luzes (R−B)", (r) => `${r.luzes} (${r.calorLuzes})`); l("textura", (r) => r.textura);
  l("vazio %", (r) => r.vazio); l("peso visual x / y %", (r) => (r.peso ? r.peso.join(" / ") : "—")); l("simetria %", (r) => r.simetria);
  l("margens topo/dir/base/esq", (r) => Object.values(r.margens).map((v) => v ?? "—").join(" / "));
  l("faixas na vertical (altura)", (r) => fx(r.linhas)); l("faixas na horizontal (largura)", (r) => fx(r.colunas)); l("paleta", (r) => r.paleta.map((c) => `${c.cor} ${c.pct}%`).join(", "));
  pares.forEach((p, i) => l(`contraste ${p.join(",")}`, (r) => `${r.contrastes[i].a} × ${r.contrastes[i].b} = ${r.contrastes[i].contraste}:1`));
}
