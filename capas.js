// EditClau - Criado por Mateus Silva, 2026
// capas.js — capa de cada card de Vídeo que acompanha a ETAPA do projeto (17/11/2026).
// A capa mostra o estado mais recente do vídeo, sem esperar a prévia: o bruto, o material que voltou de outro programa, a decupagem,
// a montagem ao vivo (quadros tirados do código, sem render), a prévia renderizada ou o MP4 final exportado, o que for mais novo.
// Passando o mouse, o cursor percorre 6 quadros dessa fonte. Também dá a COR de cada projeto: a cor da marca (Marcas) quando o
// nome/pasta cita uma, senão uma cor estável pelo nome.
// Quadros em .capas-cache/ (escondida, de cada PC, fora do pacote). Um de cada vez, em fila; nada roda enquanto o projeto renderiza.
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { execFile } = require("child_process");

const N = 6, LARG = 480;
const VID = /\.(mp4|mov|m4v|webm|mkv|mxf|avi)$/i;
const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
const st = (f) => { try { const s = fs.statSync(f); return s.isFile() ? s : null; } catch { return null; } };
const sha = (t) => crypto.createHash("sha1").update(String(t)).digest("hex").slice(0, 10);

module.exports = function criar(ctx) {
  const { APP, readJson, pastaEntrega, lerMarcas, jobRodando } = ctx;
  const CACHE = path.join(APP, ".capas-cache");

  // ---------- fonte de imagem mais recente do projeto
  const videosDe = (pasta, prof = 0) => {
    let out = []; let ents = []; try { ents = fs.readdirSync(pasta, { withFileTypes: true }); } catch { return out; }
    for (const e of ents) {
      if (e.name.startsWith(".")) continue;
      const f = path.join(pasta, e.name);
      if (e.isFile() && VID.test(e.name) && !/\.novo-/.test(e.name)) { const s = st(f); if (s && s.size > 0) out.push({ file: f, mtime: s.mtimeMs, size: s.size }); }
      else if (e.isDirectory() && prof < 1 && !/^(node_modules|renders|Entrega|assets|compositions|trechos|revisao-midia|edicao|snaps|storyboard|Decupagem)$/i.test(e.name)) out = out.concat(videosDe(f, prof + 1));
    }
    return out;
  };
  const maisNovoDe = (lista) => lista.slice().sort((a, b) => b.mtime - a.mtime)[0] || null;
  const mtimeVivo = (dir) => {
    let t = 0; const s = st(path.join(dir, "index.html")); if (s) t = s.mtimeMs;
    try { for (const f of fs.readdirSync(path.join(dir, "compositions"))) { const x = st(path.join(dir, "compositions", f)); if (x) t = Math.max(t, x.mtimeMs); } } catch {}
    return t;
  };
  function finalDe(dir, rev) {
    const e = rev?.exportacao || {}, a = rev?.aprovacao || {};
    const t = (x) => Date.parse(x?.em) || 0;
    const mp4 = [e.mp4, a.exportado].filter(Boolean).sort((x, y) => t(y) - t(x))[0];
    if (!mp4 || mp4.manual || !mp4.arquivo) return null;
    const cands = [mp4.arquivo, path.join(pastaEntrega(dir), mp4.arquivo), path.join(dir, mp4.arquivo)];
    for (const c of cands) { const s = st(c); if (s && s.size > 0) return { file: c, mtime: s.mtimeMs, size: s.size }; }
    return null;
  }

  // devolve { fonte, rotulo, key, tipo } da melhor fonte; tipo "video" (arquivo) ou "vivo" (quadros do código)
  function estado(dir, type) {
    const rev = readJson(path.join(dir, "REVISAO.json"), null), mg = readJson(path.join(dir, "MONTAGEM.json"), null);
    const rodadas = rev?.rodadas || [], nR = rodadas.length, ultima = rodadas[nR - 1];
    const R = nR ? "R" + (ultima?.id ? String(ultima.id).replace(/^r/i, "") : nR) : "";
    const final = finalDe(dir, rev);
    const prev = st(path.join(dir, "renders", "editclau", "previa.mp4"));
    const hf = type === "hyperframes" && st(path.join(dir, "index.html"));
    const tVivo = hf ? mtimeVivo(dir) : 0;
    const montado = hf && (mg?.status === "montada" || nR > 0 || prev || final);
    const pick = (fonte, rotulo, tipo, file, mtime, size) => ({ fonte, rotulo, tipo, file, mtime, key: fonte + "-" + Math.round(mtime) + "-" + (size || 0) });
    // o mais novo entre MP4 final, prévia e o código ao vivo; empate favorece o arquivo renderizado
    if (final && final.mtime >= tVivo - 1000) return pick("final", "MP4 final", "video", final.file, final.mtime, final.size);
    if (prev && prev.mtimeMs >= tVivo - 1000) return pick("previa", R ? `${R} · prévia` : "Prévia", "video", path.join(dir, "renders", "editclau", "previa.mp4"), prev.mtimeMs, prev.size);
    if (montado) return pick("vivo", R ? `${R} · ao vivo` : "Montagem ao vivo", "vivo", null, tVivo, 0);
    const dec = maisNovoDe(videosDe(path.join(dir, "assets", "cortes")).concat(videosDe(path.join(dir, "assets", "cenas"))));
    if (dec) return pick("decupagem", "Decupagem", "video", dec.file, dec.mtime, dec.size);
    const mat = maisNovoDe(videosDe(path.join(dir, "assets", "material")));
    if (mat) return pick("material", "Material", "video", mat.file, mat.mtime, mat.size);
    const bru = videosDe(dir).concat(videosDe(path.join(dir, "Bruto"))).sort((a, b) => a.file.localeCompare(b.file, "pt", { numeric: true }))[0];
    if (bru) return pick("bruto", "Bruto", "video", bru.file, bru.mtime, bru.size);
    return null;
  }

  // ---------- cor do projeto
  const hash = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const hslHex = (h, s, l) => { s /= 100; l /= 100; const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return "#" + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join(""); };
  const hexSL = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return null; const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; return { l, s: d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)) }; };
  function cor(rel, nome, marcaId) {
    const texto = norm(rel + " " + nome);
    let marcas = []; try { marcas = lerMarcas(); } catch {}
    let melhor = marcaId ? marcas.find((m) => m.id === marcaId && (m.cores || []).length) || null : null; // o board já diz a marca (Marcas)
    if (!melhor) for (const m of marcas) {
      const n = norm(m.nome); if (!n || !(m.cores || []).length) continue;
      if (new RegExp("(^|[^a-z0-9])" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^a-z0-9]|$)").test(texto) && (!melhor || n.length > norm(melhor.nome).length)) melhor = m;
    }
    if (melhor) {
      const uso = melhor.cores.find((c) => /princip|prim|marca|destaque/i.test(c.uso || "")) || melhor.cores.map((c) => ({ c, v: hexSL(c.hex) })).filter((x) => x.v && x.v.l > 0.12 && x.v.l < 0.9).sort((a, b) => b.v.s - a.v.s)[0]?.c || melhor.cores[0];
      return { hex: uso.hex, marca: melhor.nome };
    }
    return { hex: hslHex(hash(norm(nome || rel)) % 360, 62, 56), marca: null };
  }

  // ---------- quadros
  const pastaDe = (dir, key) => path.join(CACHE, sha(dir.toLowerCase()), key);
  const prontos = (p) => { for (let i = 0; i < N; i++) if (!st(path.join(p, i + ".jpg"))) return false; return true; };
  const exec = (cmd, args, opts = {}) => new Promise((res) => execFile(cmd, args, { windowsHide: true, maxBuffer: 1 << 26, ...opts }, (e, so, se) => res({ e, so: String(so || ""), se: String(se || "") })));
  const duracaoVideo = async (f) => { const r = await exec("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]); const d = parseFloat(r.so); return d > 0 ? d : 0; };
  function duracaoVivo(dir) {
    try {
      const h = fs.readFileSync(path.join(dir, "index.html"), "utf8"), tag = (h.match(/<[^>]*data-composition-id="main"[^>]*>/) || h.match(/<[^>]*id="root"[^>]*>/) || [""])[0];
      const d = parseFloat((tag.match(/data-duration="([\d.]+)"/) || [])[1]);
      if (d > 0) return d;
    } catch {}
    return 0;
  }
  async function gerar(dir, est, pasta) {
    fs.mkdirSync(pasta, { recursive: true });
    const tmp = pasta + ".parcial"; fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    let ok = true;
    if (est.tipo === "video") {
      const dur = await duracaoVideo(est.file) || 4;
      for (let i = 0; i < N && ok; i++) {
        const t = Math.max(0, dur * (i + 0.5) / N);
        const r = await exec("ffmpeg", ["-v", "error", "-y", "-ss", t.toFixed(3), "-i", est.file, "-frames:v", "1", "-vf", `scale=${LARG}:-2`, "-q:v", "4", path.join(tmp, i + ".jpg")]);
        if (r.e || !st(path.join(tmp, i + ".jpg"))) ok = false;
      }
    } else {
      const dur = duracaoVivo(dir) || 12, ats = Array.from({ length: N }, (_, i) => +(dur * (i + 0.5) / N).toFixed(2));
      const raw = path.join(dir, ".hyperframes", "editclau-capa"); fs.rmSync(raw, { recursive: true, force: true }); fs.mkdirSync(raw, { recursive: true });
      const r = await exec("cmd.exe", ["/d", "/s", "/c", "npx", "hyperframes", "snapshot", ".", "--at", ats.join(","), "--no-end", "--keep", "-o", raw], { cwd: dir, timeout: 240000 });
      for (let i = 0; i < N && ok; i++) {
        const png = path.join(raw, `at-${ats[i]}s.png`);
        if (!st(png)) { ok = false; break; }
        const f = await exec("ffmpeg", ["-v", "error", "-y", "-i", png, "-vf", `scale=${LARG}:-2`, "-q:v", "4", path.join(tmp, i + ".jpg")]);
        if (f.e) ok = false;
      }
      fs.rmSync(raw, { recursive: true, force: true });
      if (r.e && !ok) ok = false;
    }
    if (!ok) { fs.rmSync(tmp, { recursive: true, force: true }); return false; }
    fs.rmSync(pasta, { recursive: true, force: true }); fs.renameSync(tmp, pasta);
    // guarda só as 2 gerações mais novas deste projeto
    try { const raiz = path.dirname(pasta); const todas = fs.readdirSync(raiz).map((n) => ({ n, t: fs.statSync(path.join(raiz, n)).mtimeMs })).sort((a, b) => b.t - a.t); for (const x of todas.slice(2)) fs.rmSync(path.join(raiz, x.n), { recursive: true, force: true }); } catch {}
    return true;
  }
  const fila = []; const naFila = new Map(); let rodando = false, falhas = new Map();
  function pedir(dir, est) {
    const pasta = pastaDe(dir, est.key);
    if (prontos(pasta)) return Promise.resolve(true);
    if (naFila.has(pasta)) return naFila.get(pasta);
    if ((falhas.get(pasta) || 0) > Date.now() - 120000) return Promise.resolve(false); // falhou há pouco: não insiste
    const p = new Promise((res) => { fila.push({ dir, est, pasta, res }); });
    naFila.set(pasta, p); roda(); return p;
  }
  async function roda() {
    if (rodando) return; rodando = true;
    while (fila.length) {
      const it = fila.shift();
      let ok = false;
      try { if (it.est.tipo === "vivo" && jobRodando && jobRodando(it.dir)) { falhas.set(it.pasta, Date.now() - 100000); ok = false; } else ok = await gerar(it.dir, it.est, it.pasta); } catch { ok = false; }
      if (!ok) falhas.set(it.pasta, Date.now());
      naFila.delete(it.pasta); it.res(ok);
    }
    rodando = false;
  }

  // ---------- API usada pelo server.js
  const STABILIZA = 45000; // o código mudou há menos que isso (o Claude ainda está editando): usa os quadros anteriores
  function resumo(dir, type, nomeProjeto, rel) {
    let est = null; try { est = estado(dir, type); } catch {}
    const c = cor(rel, nomeProjeto);
    if (!est) return { cor: c.hex, marca: c.marca, capa: null };
    const pasta = pastaDe(dir, est.key), pronta = prontos(pasta);
    return { cor: c.hex, marca: c.marca, capa: { fonte: est.fonte, rotulo: est.rotulo, v: est.key, n: N, pronta, em: Math.round(est.mtime) } };
  }
  async function servir(req, res, u, dir, type, send, streamFile) {
    const i = Math.max(0, Math.min(N - 1, parseInt(u.searchParams.get("i"), 10) || 0));
    const est = estado(dir, type);
    if (!est) { send(res, 404, { erro: "sem imagem ainda" }); return; }
    let pasta = pastaDe(dir, est.key), atual = true;
    if (!prontos(pasta)) {
      const calmo = est.tipo !== "vivo" || Date.now() - est.mtime > STABILIZA;
      if (calmo) {
        const p = pedir(dir, est);
        if (est.tipo === "video") await Promise.race([p, new Promise((r) => setTimeout(r, 20000))]); // vídeo: espera um pouco; o código ao vivo demora e é pedido de novo pela tela
      }
      if (!prontos(pasta)) { // sem os quadros novos: serve os da geração anterior deste projeto, se houver
        try { const raiz = path.dirname(pasta), ant = fs.readdirSync(raiz).map((n) => path.join(raiz, n)).filter((p) => !/\.parcial$/.test(p) && prontos(p)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]; if (ant) { pasta = ant; atual = false; } } catch {}
      }
    }
    const f = path.join(pasta, i + ".jpg");
    if (!st(f)) { res.writeHead(503, { "Content-Type": "application/json; charset=utf-8", "Retry-After": "5", "Cache-Control": "no-store" }); res.end(JSON.stringify({ preparando: true })); return; }
    res.setHeader("Cache-Control", atual ? "public, max-age=31536000, immutable" : "no-store");
    streamFile(req, res, f);
  }
  return { resumo, servir, estado, cor };
};
