// EditClau - Criado por Mateus Silva, 2026
// Meus assets (10/12/2026): elementos do PC que o editor usa nos vídeos (fundos, transições, texturas, efeitos, packs).
// Os arquivos ficam onde estão; aqui só se guarda a lista de pastas e os favoritos (meus-assets.json, de cada PC) e as
// miniaturas e prévias leves (.miniaturas/assets). Só Node e ffmpeg.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFile, spawn } = require("child_process");

const APP = __dirname;
const ARQ = path.join(APP, "meus-assets.json");
const CACHE = path.join(APP, ".miniaturas", "assets");
const VIDEO = [".mp4", ".mov", ".webm", ".m4v", ".mkv", ".avi", ".mxf", ".gif"];
const IMAGEM = [".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"];
const tipoDe = (f) => { const e = path.extname(f).toLowerCase(); return VIDEO.includes(e) ? "video" : IMAGEM.includes(e) ? "imagem" : null; };

let dados = { pastas: [], favoritos: [], ocultas: [] }; // ocultas: subpastas que o editor removeu (o disco não muda)
try { dados = { ...dados, ...JSON.parse(fs.readFileSync(ARQ, "utf8")) }; } catch {}
const salvar = () => fs.writeFileSync(ARQ, JSON.stringify(dados, null, 2), "utf8");
const norm = (p) => path.resolve(p).toLowerCase().replace(/[\\/]+$/, "");
const permitido = (f) => !!f && !!tipoDe(f) && dados.pastas.some((p) => norm(f).startsWith(norm(p.path) + path.sep));

const dentro = (a, b) => a === b || a.startsWith(b + path.sep); // a é a própria b ou está dentro dela
const pular = (e) => e.name.startsWith(".") || e.name === "__MACOSX";
function temElemento(d, nivel = 0) {
  let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return false; }
  return es.some((e) => !pular(e) && (e.isDirectory() ? nivel < 8 && temElemento(path.join(d, e.name), nivel + 1) : !!tipoDe(e.name)));
}

let varredura = { t: 0, itens: [] };
function varrer(forcar) {
  if (!forcar && Date.now() - varredura.t < 60000) return varredura.itens;
  const itens = [], fora = new Set(dados.ocultas.map(norm));
  for (const raiz of dados.pastas) {
    const andar = (d, nivel) => {
      if (nivel > 8 || itens.length >= 20000) return;
      let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const e of es) {
        if (pular(e)) continue;
        const full = path.join(d, e.name);
        if (e.isDirectory()) { if (!fora.has(norm(full))) andar(full, nivel + 1); continue; }
        const tipo = tipoDe(e.name); if (!tipo) continue;
        let st; try { st = fs.statSync(full); } catch { continue; }
        const rel = path.relative(raiz.path, path.dirname(full)).split(path.sep).filter(Boolean);
        itens.push({ f: full, nome: e.name, tipo, pasta: [raiz.label, ...rel], size: st.size, mtime: st.mtimeMs });
      }
    };
    andar(raiz.path, 0);
  }
  itens.sort((a, b) => a.pasta.join("/").localeCompare(b.pasta.join("/"), "pt", { numeric: true }) || a.nome.localeCompare(b.nome, "pt", { numeric: true }));
  varredura = { t: Date.now(), itens };
  return itens;
}

const lista = (forcar) => {
  const fav = new Set(dados.favoritos);
  return { pastas: dados.pastas.map((p, i) => ({ i, ...p, existe: fs.existsSync(p.path) })), itens: varrer(forcar).map((x) => ({ ...x, fav: fav.has(x.f) })) };
};

// pasta dentro de outra já cadastrada: recusa (ou devolve o que tinha sido removido dela); pasta que contém cadastradas:
// entra no lugar delas; pasta sem nenhuma imagem ou vídeo que se reconheça: não entra
function juntarPasta(p) {
  p = String(p || "").trim().replace(/[\\/]+$/, "");
  let st; try { st = fs.statSync(p); } catch { return { erro: "pasta não encontrada: " + p }; }
  if (!st.isDirectory()) return { erro: "isso não é uma pasta: " + p };
  const n = norm(p), base = path.basename(p) || p;
  const raiz = dados.pastas.find((r) => dentro(n, norm(r.path)));
  const voltam = new Set(dados.ocultas.filter((o) => dentro(norm(o), n) || (raiz && dentro(n, norm(o)))));
  if (raiz && !voltam.size) return { erro: `"${base}" já está nos Meus assets` };
  if (!temElemento(p)) return { erro: `"${base}" não tem imagens nem vídeos que o EditClau reconheça` };
  dados.ocultas = dados.ocultas.filter((o) => !voltam.has(o));
  let label = raiz?.label;
  if (!raiz) {
    dados.pastas = dados.pastas.filter((r) => !dentro(norm(r.path), n));
    label = base; let k = 2;
    while (dados.pastas.some((r) => r.label === label)) label = `${base} (${k++})`;
    dados.pastas.push({ label, path: p });
  }
  salvar(); varredura.t = 0;
  return { ok: true, label };
}
// a chave de uma pasta da árvore é "rótulo/sub/subsub"
function daChave(chave) {
  const [label, ...rel] = String(chave).split("/");
  const r = dados.pastas.find((x) => x.label === label); if (!r) return null;
  const p = rel.length ? path.join(r.path, ...rel) : r.path;
  return dentro(norm(p), norm(r.path)) ? { r, p, raiz: !rel.length } : null;
}
// remover: a pasta de cima sai da lista; a subpasta fica anotada em "ocultas". Nada é apagado do disco.
function tirarPastas(chaves) {
  const alvos = (Array.isArray(chaves) ? chaves : []).map(daChave).filter(Boolean);
  for (const a of alvos) if (!a.raiz && !dados.ocultas.includes(a.p)) dados.ocultas.push(a.p);
  for (const a of alvos) if (a.raiz) { dados.pastas = dados.pastas.filter((r) => r !== a.r); dados.ocultas = dados.ocultas.filter((o) => !dentro(norm(o), norm(a.p))); }
  salvar(); varredura.t = 0;
  return alvos.length;
}
function favorito(f, ligado) {
  if (!permitido(f)) return false;
  dados.favoritos = dados.favoritos.filter((x) => x !== f); if (ligado) dados.favoritos.push(f); salvar(); return true;
}

// miniaturas e prévias: no máximo 2 ffmpeg por vez, e o mesmo pedido uma vez só
const emCurso = new Map(); let ativos = 0; const fila = [];
const naVez = (fn) => new Promise((ok) => { fila.push({ fn, ok }); proximo(); });
function proximo() {
  if (ativos >= 2 || !fila.length) return;
  const { fn, ok } = fila.shift(); ativos++;
  fn().then(ok, () => ok(null)).finally(() => { ativos--; proximo(); });
}
const chave = (f) => { const st = fs.statSync(f); return crypto.createHash("sha1").update(`${f}|${st.mtimeMs}|${st.size}`).digest("hex"); };
const ff = (args, timeout = 180000) => new Promise((ok) => execFile("ffmpeg", ["-v", "error", "-y", ...args], { windowsHide: true, timeout, maxBuffer: 1 << 24 }, (e) => ok(!e)));
const sonda = (f) => new Promise((ok) => execFile("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,pix_fmt,width,height:stream_tags=alpha_mode:format=duration", "-of", "json", f], { windowsHide: true, timeout: 60000 }, (e, so) => {
  try { const j = JSON.parse(so), s = j.streams[0]; ok({ codec: s.codec_name, pix: s.pix_fmt || "", w: s.width, h: s.height, dur: +j.format.duration || 0, alfa: /^(yuva|rgba|argb|bgra|abgr|gbrap|ya)/.test(s.pix_fmt || "") || s.tags?.alpha_mode === "1" }); } catch { ok(null); }
}));
const pronto = (p) => { try { return fs.statSync(p).size > 0; } catch { return false; } };
function gerar(saida, fazer) {
  if (pronto(saida)) return Promise.resolve(saida);
  if (!emCurso.has(saida)) emCurso.set(saida, naVez(async () => {
    fs.mkdirSync(CACHE, { recursive: true });
    const tmp = saida.replace(/(\.\w+)$/, ".tmp$1");
    const ok = await fazer(tmp);
    if (ok && pronto(tmp)) { fs.renameSync(tmp, saida); return saida; }
    try { fs.rmSync(tmp, { force: true }); } catch {}
    return null;
  }).finally(() => emCurso.delete(saida)));
  return emCurso.get(saida);
}
// miniatura em PNG (guarda a transparência); vídeo: quadro a 40% (fundo preto de entrada costuma enganar no começo)
async function miniatura(f) {
  return gerar(path.join(CACHE, chave(f) + ".png"), async (tmp) => {
    const vf = ["-frames:v", "1", "-vf", "scale='min(360,iw)':-2", "-pix_fmt", "rgba"];
    if (tipoDe(f) === "imagem") return ff(["-i", f, ...vf, tmp]);
    const s = await sonda(f);
    // webm VP8/VP9 só mantém o alfa com o decodificador libvpx
    const dec = s?.alfa && /^vp[89]$/.test(s.codec) ? ["-c:v", s.codec === "vp9" ? "libvpx-vp9" : "libvpx"] : [];
    return ff([...dec, "-ss", String((s?.dur || 0) * 0.4), "-i", f, ...vf, tmp]);
  });
}
// prévia que o navegador toca: o próprio arquivo quando já serve; senão uma cópia leve (webm quando tem transparência)
async function previa(f) {
  const s = await sonda(f), ext = path.extname(f).toLowerCase();
  if (!s) return null;
  const leve = fs.statSync(f).size < 40 * 1048576 && Math.max(s.w, s.h) <= 1920;
  if (leve && ([".mp4", ".m4v"].includes(ext) && s.codec === "h264" && s.pix === "yuv420p" || ext === ".webm" && /^vp[89]$/.test(s.codec))) return f;
  const dec = s.alfa && /^vp[89]$/.test(s.codec) ? ["-c:v", s.codec === "vp9" ? "libvpx-vp9" : "libvpx"] : [];
  const base = [...dec, "-t", "12", "-i", f, "-an"], vf = "scale='min(480,iw)':-2";
  const k = chave(f);
  return s.alfa
    ? gerar(path.join(CACHE, k + ".webm"), (tmp) => ff([...base, "-vf", vf, "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-deadline", "realtime", "-cpu-used", "8", "-b:v", "700k", tmp]))
    : gerar(path.join(CACHE, k + ".mp4"), (tmp) => ff([...base, "-vf", vf, "-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-pix_fmt", "yuv420p", "-movflags", "+faststart", tmp]));
}

// janela grande: qualidade cheia, inteiro e com som. O próprio arquivo quando o navegador toca; senão uma cópia boa.
// A prévia acima é leve de propósito (cartões da grade) e ficava borrada ampliada.
async function ver(f) {
  const s = await sonda(f), ext = path.extname(f).toLowerCase();
  if (!s) return null;
  if (ext === ".gif" || [".mp4", ".m4v", ".mov"].includes(ext) && s.codec === "h264" && s.pix === "yuv420p" || ext === ".webm" && /^vp[89]$/.test(s.codec)) return f;
  const dec = s.alfa && /^vp[89]$/.test(s.codec) ? ["-c:v", s.codec === "vp9" ? "libvpx-vp9" : "libvpx"] : [];
  const base = [...dec, "-i", f], k = chave(f);
  const tam = (n) => ["-vf", `scale='min(${n},iw)':'min(${n},ih)':force_original_aspect_ratio=decrease:force_divisible_by=2`];
  return s.alfa
    ? gerar(path.join(CACHE, k + ".ver.webm"), (tmp) => ff([...base, ...tam(1280), "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-deadline", "realtime", "-cpu-used", "6", "-b:v", "4M", "-c:a", "libopus", tmp], 900000))
    : gerar(path.join(CACHE, k + ".ver.mp4"), (tmp) => ff([...base, ...tam(1920), "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", tmp], 900000));
}

// rotas /api/assets (chamadas pelo server.js)
async function rotas(req, res, seg, u, { send, readBody, streamFile }) {
  const acao = seg[2], f = u.searchParams.get("f") || "";
  if (!acao && req.method === "GET") return send(res, 200, lista(u.searchParams.has("atualizar")));
  if (acao === "pastas" && req.method === "POST" && seg[3] === "tirar") return send(res, 200, { ok: true, n: tirarPastas((await readBody(req)).chaves) });
  if (acao === "pastas" && req.method === "POST" && seg[3] === "mostrar") {
    const a = daChave((await readBody(req)).chave);
    if (!a || !fs.existsSync(a.p)) return send(res, 404, { erro: "pasta não encontrada" });
    spawn("explorer.exe", [path.resolve(a.p)], { detached: true }).unref();
    return send(res, 200, { ok: true });
  }
  if (acao === "pastas" && req.method === "POST") { const r = juntarPasta((await readBody(req)).path); return send(res, r.erro ? 400 : 200, r); }
  if (req.method === "POST" && (acao === "fav" || acao === "mostrar")) {
    const b = await readBody(req);
    if (!permitido(b.f)) return send(res, 403, { erro: "arquivo fora das pastas dos Meus assets" });
    if (acao === "fav") favorito(b.f, !!b.on);
    else spawn("explorer.exe", ["/select,", path.resolve(b.f)], { detached: true }).unref();
    return send(res, 200, { ok: true });
  }
  if (req.method === "GET" && ["arquivo", "miniatura", "previa", "ver"].includes(acao)) {
    if (!permitido(f)) return send(res, 403, {});
    if (!fs.existsSync(f)) return send(res, 404, { erro: "arquivo não encontrado" });
    const saida = acao === "arquivo" ? f : acao === "miniatura" ? await miniatura(f) : acao === "ver" ? await ver(f) : await previa(f);
    return saida ? streamFile(req, res, saida) : send(res, 422, { erro: "o ffmpeg não conseguiu ler este arquivo" });
  }
  return send(res, 404, { erro: "rota desconhecida" });
}

// cópia leve em WebM, para o painel do Premiere quando o navegador dele não toca MP4
function leveWebm(f) {
  return gerar(path.join(CACHE, chave(f) + ".painel.webm"), (tmp) => ff(["-i", f, "-vf", "scale='min(480,iw)':-2", "-c:v", "libvpx", "-deadline", "realtime", "-cpu-used", "8", "-b:v", "900k", "-c:a", "libopus", "-b:a", "96k", tmp]));
}

// para o painel do Premiere: o que muda a lista (e a releitura na hora quando um arquivo entra ou sai das pastas)
const invalidar = () => { varredura.t = 0; };
const raizes = () => dados.pastas.map((p) => p.path);
const marca = () => JSON.stringify([raizes(), dados.favoritos, dados.ocultas]);

module.exports = { rotas, lista, permitido, leveWebm, invalidar, raizes, marca };
