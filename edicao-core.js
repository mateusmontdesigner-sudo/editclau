// EditClau - Criado por Mateus Silva, 2026
// Editor de edição do EditClau ("Preparar timeline"): transforma o projeto HyperFrames em trilhas renderizadas e separadas que o
// editor mexe como num Premiere básico (tela #/ed/<id>, public/edicao.js). O HTML do Claude (index.html) continua sendo a fonte do
// conteúdo; a edição do editor fica em EDICAO.json e vira um HTML próprio (edicao.html) para a prévia e o vídeo final.
//
//   node edicao-core.js preparar "<pasta>"        renderiza as camadas (exportar.js, modo camadas) e monta/atualiza o EDICAO.json
//   node edicao-core.js html "<pasta>" [--final]  grava edicao.html (prévia) ou edicao-final.html (filmagem dos puros)
//
// Arquivos na pasta do projeto: EDICAO.json, edicao.html, edicao-final.html, edicao/camadas (qualidade cheia, hardlink do cache
// renders/camadas), edicao/prev (cópias leves para tocar no navegador), edicao/audio (som com volume animado, só no render).
// Só Node + ffmpeg/ffprobe (regra do antivírus em regras/codigo.md); o render das camadas roda pelo próprio exportar.js.
const fs = require("fs");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

const ARQ = "EDICAO.json", PASTA = "edicao";
const APP = __dirname;
const r3 = (x) => Math.round(x * 1000) / 1000;
const log = (s) => console.log(s);
const item = (id, nome, estado, extra) => log("@ec-item " + JSON.stringify({ id, nome, estado, ...extra }));
// ruído do grão (o mesmo SVG fractal que os projetos usam), em data URI
const GRAO_CSS = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>")`;
const NOME_SOM = { voz: "Voz", trilha: "Trilha", vinheta: "Vinhetas", sfx: "Efeitos sonoros" };
// propriedades de um clipe (valor padrão) — as mesmas no editor (public/edicao.js) e no HTML final
const PADRAO = { x: 0, y: 0, escala: 100, rot: 0, opac: 100, blur: 0, cropE: 0, cropD: 0, cropT: 0, cropB: 0, vol: 100, sx: 0, sy: 8, sBlur: 12, sOpac: 0 };

function lerEdicao(dir) { try { return JSON.parse(fs.readFileSync(path.join(dir, ARQ), "utf8")); } catch { return null; } }
function gravarEdicao(dir, ed) { ed.atualizado = new Date().toISOString(); fs.writeFileSync(path.join(dir, ARQ), JSON.stringify(ed, null, 1), "utf8"); return ed; }
const ativa = (dir) => { const ed = lerEdicao(dir); return ed && ed.ativa !== false && ed.trilhas?.length ? ed : null; };

function duracao(f) {
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" });
  return +String(r.stdout || "").trim() || 0;
}
// trechos com algo visível numa camada com transparência: alfa medido quadro a quadro (reduzido), como o camadaVazia do exportador
function segmentosAlfa(f, fps) {
  const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-i", f, "-an", "-vf", "alphaextract,format=gray,scale=iw/8:ih/8:flags=area,signalstats,metadata=print:key=lavfi.signalstats.YMAX:file=-", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 28 });
  const segs = []; let t = null, a = null, ult = null; const q = 1 / (fps || 30);
  for (const l of String(r.stdout || "").split(/\r?\n/)) {
    const mt = l.match(/pts_time:([\d.]+)/); if (mt) { t = +mt[1]; continue; }
    const mv = l.match(/YMAX=(\d+)/); if (!mv || t == null) continue;
    if (+mv[1] > 1) { if (a == null) a = t; ult = t; }
    else if (a != null) { segs.push([a, ult + q]); a = null; } // um quadro vazio já separa (um texto saindo e o próximo entrando)
  }
  if (a != null) segs.push([a, ult + q]);
  return segs.filter(([x, y]) => y - x >= q * 0.99).map(([x, y]) => [r3(x), r3(y)]);
}
// cópia leve para tocar no navegador: 540 de largura; com alfa em WebM (VP9), sem alfa em H.264 com keyframe a cada 0,5 s (pular rápido)
function proxy(orig, saida, alpha, fps) {
  if (fs.existsSync(saida) && fs.statSync(saida).mtimeMs >= fs.statSync(orig).mtimeMs && fs.statSync(saida).size > 0) return;
  const g = String(Math.max(1, Math.round((fps || 30) / 2)));
  const args = alpha
    ? ["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "36", "-deadline", "realtime", "-cpu-used", "8", "-row-mt", "1", "-auto-alt-ref", "0", "-g", g]
    : ["-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p", "-g", g];
  const tmp = saida + ".tmp" + path.extname(saida);
  const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", orig, "-an", "-vf", "scale=540:-2", ...args, tmp], { encoding: "utf8", maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`cópia leve de ${path.basename(orig)}: ${r.stderr}`);
  fs.rmSync(saida, { force: true }); fs.renameSync(tmp, saida);
}
function hardlink(origem, alvo) {
  fs.mkdirSync(path.dirname(alvo), { recursive: true });
  fs.rmSync(alvo, { force: true });
  try { fs.linkSync(origem, alvo); } catch { fs.copyFileSync(origem, alvo); }
}

// roda o exportar.js no modo camadas e devolve o "@ec-camadas" (as linhas de andamento passam direto para o log do job)
function rodarExportador(dir, extraEnv = {}) {
  return new Promise((ok, erro) => {
    const p = spawn(process.execPath, [path.join(APP, "exportar.js"), dir, "premiere"], { env: { ...process.env, EXPORTAR_CAMADAS: "1", EXPORTAR_EFEITOS_POR_TIPO: "1", ...extraEnv }, windowsHide: true });
    let resto = "", dados = null, errTxt = "";
    p.stdout.on("data", (d) => { resto += d; const ls = resto.split(/\r?\n/); resto = ls.pop(); for (const l of ls) { if (l.startsWith("@ec-camadas ")) dados = JSON.parse(l.slice(12)); else log(l); } });
    p.stderr.on("data", (d) => { errTxt += d; process.stderr.write(d); });
    p.on("close", (c) => { if (resto.startsWith("@ec-camadas ")) dados = JSON.parse(resto.slice(12)); c === 0 && dados ? ok(dados) : erro(new Error(errTxt.trim().split(/\r?\n/).pop() || "o exportador falhou")); });
  });
}

// ----------------------------------------------------------------- preparar / atualizar
async function preparar(dir) {
  const d = await rodarExportador(dir);
  const fps = d.fps || 30, base = path.join(dir, PASTA);
  fs.mkdirSync(path.join(base, "camadas"), { recursive: true }); fs.mkdirSync(path.join(base, "prev"), { recursive: true });
  const midias = {}, trilhas = [], novos = [];
  // camadas de imagem: de cima para baixo na timeline = do fim para o começo da lista do exportador (filmagem embaixo de tudo)
  const visuais = d.camadas.filter((c) => !c.vazia && !c.falhou);
  const falhas = d.camadas.filter((c) => c.falhou).map((c) => c.nome);
  if (falhas.length) log(`AVISO: ficaram fora da timeline (não renderizaram): ${falhas.join(", ")}`);
  const ordem = [...visuais.filter((c) => c.id !== "cortes").reverse(), ...visuais.filter((c) => c.id === "cortes")];
  let n = 0;
  for (const c of ordem) {
    if (c.nativo) { // efeito desenhado pelo próprio editor (grão): sem arquivo, um clipe do vídeo inteiro
      const mid = "n:" + c.nativo, tid = "v-" + c.id;
      midias[mid] = { tipo: c.nativo, dur: d.total };
      trilhas.push({ id: tid, tipo: "video", nome: "Efeito · Grão", faixa: c.id });
      novos.push({ trilha: tid, midia: mid, ini: 0, dur: r3(d.total), in: 0, nome: "Grão", props: { opac: 8 }, orig: { faixa: c.id, ini: 0, dur: r3(d.total), in: 0 } });
      continue;
    }
    const ext = c.alpha ? "mov" : "mp4", final = path.join(base, "camadas", `${c.id}.${ext}`), prev = path.join(base, "prev", `${c.id}.${c.alpha ? "webm" : "mp4"}`);
    const rot = `Preparando ${c.id === "cortes" ? "Filmagem" : c.nome}`;
    item("prev:" + c.id, rot, "rodando", { pct: Math.round((n++ / ordem.length) * 100) });
    hardlink(path.join(dir, c.arq), final);
    proxy(final, prev, c.alpha, fps);
    const mid = "m:" + c.id;
    midias[mid] = { arq: path.relative(dir, final).replace(/\\/g, "/"), prev: path.relative(dir, prev).replace(/\\/g, "/"), tipo: "video", alpha: c.alpha, dur: r3(duracao(final)) };
    const tid = "v-" + (c.id === "cortes" ? "filmagem" : c.id);
    trilhas.push({ id: tid, tipo: "video", nome: c.id === "cortes" ? "Filmagem" : c.nome.replace(/^Efeitos · /, "Efeito · "), faixa: c.id });
    if (c.id === "cortes") {
      const ks = d.cortes; // um clipe por corte, no tempo dele dentro da filmagem montada (cortes que se sobrepõem: o seguinte assume)
      ks.forEach((k, i) => {
        const a = k.start, b = Math.min(k.start + k.dur, ks[i + 1] ? ks[i + 1].start : Infinity, d.total);
        if (b - a > 0.01) novos.push({ trilha: tid, midia: mid, ini: r3(a), dur: r3(b - a), in: r3(a), nome: path.basename(k.src).replace(/\.[^.]+$/, ""), orig: { faixa: c.id, ini: r3(a), dur: r3(b - a), in: r3(a) } });
      });
    } else {
      segmentosAlfa(final, fps).forEach(([a, b], i) => novos.push({ trilha: tid, midia: mid, ini: a, dur: r3(b - a), in: a, nome: `${c.nome.replace(/^Efeitos · /, "")} ${i + 1}`, orig: { faixa: c.id, ini: a, dur: r3(b - a), in: a } }));
    }
    item("prev:" + c.id, rot, "feito", { pct: 100 });
  }
  // som: um clipe por <audio>/<video com som>, direto do arquivo do projeto (o navegador toca), por tipo
  for (const cat of ["voz", "trilha", "vinheta", "sfx"]) {
    const lista = d.sons.filter((s) => s.cat === cat); if (!lista.length) continue;
    const tid = "a-" + cat; trilhas.push({ id: tid, tipo: "audio", nome: NOME_SOM[cat], faixa: "som:" + cat });
    for (const s of lista) {
      const mid = "a:" + s.src;
      if (!midias[mid]) midias[mid] = { arq: s.src, prev: s.src, tipo: "audio", dur: r3(duracao(path.resolve(dir, s.src))) };
      const dur = s.dur != null ? s.dur : Math.max(0.04, (midias[mid].dur - s.mediaStart) / (s.rate || 1));
      novos.push({ trilha: tid, midia: mid, ini: r3(s.start), dur: r3(dur), in: r3(s.mediaStart), vel: s.rate || 1, nome: s.id || path.basename(s.src).replace(/\.[^.]+$/, ""),
        props: { vol: Math.round(s.vol * 100) }, fadeIn: s.fadeIn || 0, fadeOut: s.fadeOut || 0, orig: { faixa: "som:" + cat, ini: r3(s.start), dur: r3(dur), in: r3(s.mediaStart), src: s.src } });
    }
  }
  const velho = lerEdicao(dir);
  const ed = velho && velho.trilhas?.length ? remapear(velho, novos, trilhas, midias) : novaEdicao(novos, trilhas, midias);
  ed.falhas = falhas;
  Object.assign(ed, { versao: 1, ativa: true, w: d.w, h: d.h, fps, duracao: d.total, preparadaEm: new Date().toISOString(), htmlMtime: mtimeHtml(dir),
    leiaMe: "Edição do EDITOR feita no EditClau sobre as camadas renderizadas do projeto (não é para o Claude editar à mão). Depois de mudar o index.html, rode: node \"<EditClau>/edicao-core.js\" preparar \"<pasta>\" (remapeia a edição sobre as camadas novas) e publique a prévia." });
  gravarEdicao(dir, ed);
  fs.writeFileSync(path.join(dir, "edicao.html"), htmlEdicao(dir, ed), "utf8");
  log(`Timeline pronta: ${ed.trilhas.length} trilhas, ${ed.clipes.length} clipes.`);
  return ed;
}
let seq = 0;
const novoId = (ed) => { const i = Math.max(seq, ...ed.clipes.map((c) => +String(c.id).slice(1) || 0)) + 1; seq = i; return "c" + i; };
function novaEdicao(novos, trilhas, midias) {
  const ed = { trilhas, midias, clipes: [], marcadores: [], excluidos: [] };
  for (const c of novos) ed.clipes.push({ id: novoId(ed), vel: 1, props: {}, kf: {}, ...c });
  return ed;
}
// a edição do editor sobrevive a uma camada nova (o Claude mudou o projeto): cada clipe novo procura o clipe velho da mesma faixa
// cujo trecho original mais se sobrepõe; o deslocamento, o aparo, as propriedades e os keyframes do editor são reaplicados
function remapear(velho, novos, trilhasNovas, midias) {
  seq = Math.max(seq, ...velho.clipes.map((c) => +String(c.id).slice(1) || 0)); // ids novos nunca repetem os da edição velha
  const ed = { ...velho, midias, clipes: [], excluidos: velho.excluidos || [], marcadores: velho.marcadores || [] };
  const trilhas = [...velho.trilhas];
  for (const t of trilhasNovas) if (!trilhas.some((x) => x.faixa === t.faixa)) { // faixa nova: entra perto das do mesmo tipo
    const i = t.tipo === "video" ? trilhas.findIndex((x) => x.tipo === "video") : trilhas.length;
    trilhas.splice(Math.max(0, i), 0, t);
  }
  ed.trilhas = trilhas;
  const sobrep = (a, b) => Math.max(0, Math.min(a.ini + a.dur, b.ini + b.dur) - Math.max(a.ini, b.ini));
  const grupos = new Map(); // assinatura do trecho original -> clipes velhos (o editor pode ter dividido ou duplicado)
  for (const c of velho.clipes) { if (!c.orig) continue; const k = `${c.orig.faixa}|${c.orig.ini}|${c.orig.dur}|${c.orig.src || ""}`; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(c); }
  const usados = new Set();
  for (const nc of novos) {
    if (ed.excluidos.some((x) => x.faixa === nc.orig.faixa && sobrep(x, nc.orig) > 0.5 * Math.min(x.dur, nc.orig.dur))) continue;
    let melhor = null, mv = 0;
    for (const [k, cs] of grupos) { if (usados.has(k)) continue; const o = cs[0].orig; if (o.faixa !== nc.orig.faixa || (o.src || "") !== (nc.orig.src || "")) continue; const s = sobrep(o, nc.orig); if (s > mv) { mv = s; melhor = k; } }
    const trilhaPadrao = trilhas.find((t) => t.faixa === nc.orig.faixa)?.id || nc.trilha;
    if (!melhor) { ed.clipes.push({ id: novoId(ed), vel: 1, props: {}, kf: {}, ...nc, trilha: trilhaPadrao }); continue; }
    usados.add(melhor);
    const cs = grupos.get(melhor), o = cs[0].orig, delta = nc.orig.in - o.in;
    for (const c of cs) {
      const dur = cs.length === 1 ? Math.max(0.04, c.dur + (nc.orig.dur - o.dur)) : c.dur;
      ed.clipes.push({ ...c, midia: nc.midia, ini: r3(c.ini + delta), in: r3(c.in + delta), dur: r3(dur), orig: nc.orig, trilha: trilhas.some((t) => t.id === c.trilha) ? c.trilha : trilhaPadrao });
    }
  }
  for (const c of velho.clipes) if (!c.orig) ed.clipes.push(c); // clipe sem origem (criado à parte) continua
  return ed;
}
function mtimeHtml(dir) {
  let t = 0; const v = (f) => { try { t = Math.max(t, fs.statSync(f).mtimeMs); } catch {} };
  v(path.join(dir, "index.html"));
  try { for (const f of fs.readdirSync(path.join(dir, "compositions"))) v(path.join(dir, "compositions", f)); } catch {}
  return t;
}

// ----------------------------------------------------------------- HTML da edição (HyperFrames)
const val = (c, p) => (c.props && c.props[p] != null ? c.props[p] : PADRAO[p]);
// curva de um keyframe até o próximo (k.e), a mesma do editor (public/edicao.js): linear (padrão), suave, acelera, desacelera, segura
const curva = (e, u) => e === "suave" ? (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2) : e === "ent" ? u * u : e === "sai" ? 1 - (1 - u) * (1 - u) : e === "seg" ? (u >= 1 ? 1 : 0) : u;
// no GSAP: power1 é quadrática (t²), a mesma conta de cima
const easeGsap = (e) => ({ suave: "power1.inOut", ent: "power1.in", sai: "power1.out", seg: "steps(1)" }[e] || "none");
// no ffmpeg (volume animado): u é a expressão do progresso de 0 a 1
const curvaExpr = (e, u) => e === "suave" ? `if(lt(${u},0.5),2*pow(${u},2),1-pow(2-2*(${u}),2)/2)` : e === "ent" ? `pow(${u},2)` : e === "sai" ? `1-pow(1-(${u}),2)` : e === "seg" ? "0" : u;
// valor de uma propriedade no tempo local tl (s desde o começo do clipe): keyframes com curva, segura antes do 1º e depois do último
function valorEm(c, p, tl) {
  const k = c.kf && c.kf[p]; if (!k || !k.length) return val(c, p);
  if (tl <= k[0].t) return k[0].v; if (tl >= k[k.length - 1].t) return k[k.length - 1].v;
  for (let i = 0; i < k.length - 1; i++) if (tl >= k[i].t && tl <= k[i + 1].t) { const u = (tl - k[i].t) / (k[i + 1].t - k[i].t || 1); return k[i].v + (k[i + 1].v - k[i].v) * curva(k[i].e, u); }
  return val(c, p);
}
const cssTransform = (x, y, rot, e) => `translate(${r3(x)}px,${r3(y)}px) rotate(${r3(rot)}deg) scale(${r3(e / 100)})`;
const cssClip = (e, d, t, b) => `inset(${r3(t)}% ${r3(d)}% ${r3(b)}% ${r3(e)}%)`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
// volume animado: o HTML só aceita volume fixo, então o som desse clipe sai pronto do ffmpeg (com a curva) em edicao/audio
function exprVolume(c) {
  const k = c.kf.vol; let e = `${r3(k[k.length - 1].v / 100)}`;
  for (let i = k.length - 2; i >= 0; i--) { const a = k[i], b = k[i + 1], dt = b.t - a.t || 0.001; e = `if(lt(t,${r3(b.t)}),${r3(a.v / 100)}+(${r3((b.v - a.v) / 100)})*(${curvaExpr(a.e, `(t-${r3(a.t)})/${r3(dt)}`)}),${e})`; }
  return `if(lt(t,${r3(k[0].t)}),${r3(k[0].v / 100)},${e})`;
}
function somComCurva(dir, c, m) {
  const out = path.join(dir, PASTA, "audio", `${c.id}.wav`); fs.mkdirSync(path.dirname(out), { recursive: true });
  const tempo = []; let v = c.vel || 1; while (v > 2) { tempo.push("atempo=2"); v /= 2; } while (v < 0.5) { tempo.push("atempo=0.5"); v /= 0.5; } if (v !== 1) tempo.push(`atempo=${r3(v)}`);
  const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-ss", String(c.in), "-t", String(c.dur * (c.vel || 1)), "-i", path.resolve(dir, m.arq), "-vn",
    "-af", [...tempo, `volume='${exprVolume(c)}':eval=frame`].join(","), "-c:a", "pcm_s16le", out], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`som de ${c.nome}: ${r.stderr}`);
  return path.relative(dir, out).replace(/\\/g, "/");
}
function htmlEdicao(dir, ed, { final = false } = {}) {
  const W = ed.w || 1080, H = ed.h || 1920, FPS = ed.fps || 30;
  let gsapSrc = "https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js";
  try { const m = fs.readFileSync(path.join(dir, "index.html"), "utf8").match(/<script[^>]+src="([^"]*gsap[^"]*)"/); if (m) gsapSrc = m[1]; } catch {}
  const solo = ed.trilhas.some((t) => t.tipo === "audio" && t.solo);
  const tv = ed.trilhas.filter((t) => t.tipo === "video" && !t.oculta).reverse(); // de baixo para cima = ordem de desenho
  const ta = ed.trilhas.filter((t) => t.tipo === "audio" && !t.mudo && (!solo || t.solo));
  const corpo = [], tweens = [];
  const puro = path.join(dir, PASTA, "camadas", "cortes-puro.mp4");
  const arqDe = (m, c) => (final && c.midia === "m:cortes" && fs.existsSync(puro) ? `${PASTA}/camadas/cortes-puro.mp4` : m.arq);
  const CROP = ["cropE", "cropD", "cropT", "cropB"];
  tv.forEach((t, z) => {
    for (const c of ed.clipes.filter((x) => x.trilha === t.id).sort((a, b) => a.ini - b.ini)) {
      const m = ed.midias[c.midia]; if (!m) continue;
      const temKf = (p) => !!(c.kf && c.kf[p] && c.kf[p].length);
      const st = [`z-index:${z + 1}`, `transform:${cssTransform(val(c, "x"), val(c, "y"), val(c, "rot"), val(c, "escala"))}`, `opacity:${r3(val(c, "opac") / 100)}`];
      if (val(c, "blur")) st.push(`filter:blur(${r3(val(c, "blur"))}px)`);
      if (CROP.some((p) => val(c, p) || temKf(p))) st.push(`clip-path:${cssClip(...CROP.map((p) => val(c, p)))}`);
      if (m.tipo === "grao") { // grão nativo: ruído SVG com mistura "overlay" sobre o que está embaixo; o tremido é o fundo pulando 12×/s
        corpo.push(`<div class="ec-w clip" id="w-${c.id}" style="${st.join(";")};mix-blend-mode:overlay" data-start="${r3(c.ini)}" data-duration="${r3(c.dur)}" data-track-index="${z + 1}" data-faixa="${esc(t.faixa || t.id)}" data-faixa-nome="${esc(t.nome)}"><div class="ec-t" id="t-${c.id}"><div class="ec-grao" id="g-${c.id}"></div></div></div>`);
        tweens.push(`tl.fromTo('#g-${c.id}',{backgroundPosition:'0px 0px'},{backgroundPosition:'${Math.round(c.dur * 12) * 37}px ${Math.round(c.dur * 12) * 53}px',ease:'steps(${Math.max(1, Math.round(c.dur * 12))})',duration:${r3(c.dur)},immediateRender:false},${r3(c.ini)});`);
      }
      if (m.tipo === "grao") { const sel = `#w-${c.id}`; if (["opac"].some(temKf)) { const k = c.kf.opac; tweens.push(`tl.set('${sel}',{opacity:${k[0].v / 100}},0);`); for (let i = 0; i < k.length - 1; i++) tweens.push(`tl.fromTo('${sel}',{opacity:${k[i].v / 100}},{opacity:${k[i + 1].v / 100},duration:${r3(Math.max(0.001, k[i + 1].t - k[i].t))},ease:'${easeGsap(k[i].e)}',immediateRender:false},${r3(c.ini + k[i].t)});`); } continue; }
      corpo.push(`<div class="ec-w" id="w-${c.id}" style="${st.join(";")}"><div class="ec-t" id="t-${c.id}"${val(c, "sOpac") > 0 ? ` style="filter:drop-shadow(${r3(val(c, "sx"))}px ${r3(val(c, "sy"))}px ${r3(val(c, "sBlur"))}px rgba(0,0,0,${r3(val(c, "sOpac") / 100)}))"` : ""}><video id="${c.id}" class="clip" src="${esc(arqDe(m, c))}" data-start="${r3(c.ini)}" data-duration="${r3(c.dur)}" data-media-start="${r3(c.in)}"${(c.vel || 1) !== 1 ? ` data-playback-rate="${r3(c.vel)}"` : ""} data-track-index="${z + 1}" data-faixa="${esc(t.faixa || t.id)}" data-faixa-nome="${esc(t.nome)}" muted playsinline></video></div></div>`);
      // keyframes: um tween entre cada par (GSAP, com a curva do keyframe de saída), no tempo absoluto do vídeo
      const sel = `#w-${c.id}`;
      const grupos = [["x", "x", (v) => v], ["y", "y", (v) => v], ["rot", "rotation", (v) => v], ["escala", "scale", (v) => v / 100], ["opac", "opacity", (v) => v / 100], ["blur", "filter", (v) => `blur(${r3(v)}px)`]];
      if (["x", "y", "rot", "escala"].some(temKf)) tweens.push(`tl.set('${sel}',{x:${r3(val(c, "x"))},y:${r3(val(c, "y"))},rotation:${r3(val(c, "rot"))},scale:${r3(val(c, "escala") / 100)}},0);`);
      for (const [p, g, f] of grupos) {
        if (!temKf(p)) continue; const k = c.kf[p];
        tweens.push(`tl.set('${sel}',{${g}:${JSON.stringify(f(k[0].v))}},0);`);
        for (let i = 0; i < k.length - 1; i++) tweens.push(`tl.fromTo('${sel}',{${g}:${JSON.stringify(f(k[i].v))}},{${g}:${JSON.stringify(f(k[i + 1].v))},duration:${r3(Math.max(0.001, k[i + 1].t - k[i].t))},ease:'${easeGsap(k[i].e)}',immediateRender:false},${r3(c.ini + k[i].t)});`);
      }
      if (CROP.some(temKf)) { // recorte: amostrado a cada 1/10 s entre o primeiro e o último keyframe
        const ks = CROP.flatMap((p) => (c.kf[p] || []).map((x) => x.t)), t0 = Math.min(...ks), t1 = Math.max(...ks);
        tweens.push(`tl.set('${sel}',{clipPath:'${cssClip(...CROP.map((p) => valorEm(c, p, t0)))}'},0);`);
        for (let tt = t0; tt < t1 - 1e-6; tt += 0.1) { const u = Math.min(t1, tt + 0.1); tweens.push(`tl.fromTo('${sel}',{clipPath:'${cssClip(...CROP.map((p) => valorEm(c, p, tt)))}'},{clipPath:'${cssClip(...CROP.map((p) => valorEm(c, p, u)))}',duration:${r3(u - tt)},ease:'none',immediateRender:false},${r3(c.ini + tt)});`); }
      }
      // transição (dissolver): entrada e saída pela opacidade de uma camada de dentro, separada da opacidade do clipe
      if (c.transIn > 0) { tweens.push(`tl.set('#t-${c.id}',{opacity:0},0);`); tweens.push(`tl.fromTo('#t-${c.id}',{opacity:0},{opacity:1,duration:${r3(c.transIn)},ease:'none',immediateRender:false},${r3(c.ini)});`); }
      if (c.transOut > 0) tweens.push(`tl.fromTo('#t-${c.id}',{opacity:1},{opacity:0,duration:${r3(c.transOut)},ease:'none',immediateRender:false},${r3(c.ini + c.dur - c.transOut)});`);
    }
  });
  for (const t of ta) for (const c of ed.clipes.filter((x) => x.trilha === t.id)) {
    const m = ed.midias[c.midia]; if (!m) continue;
    const curva = !!(c.kf && c.kf.vol && c.kf.vol.length);
    const src = curva ? somComCurva(dir, c, m) : m.arq;
    corpo.push(`<audio id="${c.id}" class="clip" src="${esc(src)}" data-start="${r3(c.ini)}" data-duration="${r3(c.dur)}" data-media-start="${curva ? 0 : r3(c.in)}"${!curva && (c.vel || 1) !== 1 ? ` data-playback-rate="${r3(c.vel)}"` : ""} data-volume="${curva ? 1 : r3(val(c, "vol") / 100)}"${c.fadeIn ? ` data-fade-in="${r3(c.fadeIn)}"` : ""}${c.fadeOut ? ` data-fade-out="${r3(c.fadeOut)}"` : ""} data-faixa="${esc((t.faixa || "").replace(/^som:/, "") || "voz")}"></audio>`);
  }
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${W}, height=${H}" />
<!-- Gerado pelo EditClau a partir do EDICAO.json (edição do editor). Não edite à mão: mude a edição no EditClau. -->
<script src="${esc(gsapSrc)}"></script>
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #000; }
#root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; background: #000; }
.ec-w, .ec-t { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; transform-origin: 50% 50%; }
.ec-w video { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: fill; display: block; }
.ec-grao { position: absolute; inset: -50%; background-image: ${GRAO_CSS}; background-size: 160px 160px; }
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-width="${W}" data-height="${H}" data-duration="${r3(ed.duracao)}" data-fps="${FPS}">
${corpo.join("\n")}
</div>
<script>
const tl = gsap.timeline({ paused: true });
${tweens.join("\n")}
window.__timelines = window.__timelines || {};
window.__timelines["main"] = tl;
</script>
</body>
</html>
`;
}

// vídeo final de uma edição: a filmagem renderizada dos puros (como a versão final aprovada) e o HTML que aponta para ela
async function htmlFinal(dir) {
  const ed = ativa(dir); if (!ed) throw new Error("o projeto não tem edição ativa (EDICAO.json)");
  const d = await rodarExportador(dir, { EXPORTAR_PURO: "1" });
  const c = d.camadas[0]; if (c) hardlink(path.join(dir, c.arq), path.join(dir, PASTA, "camadas", "cortes-puro.mp4"));
  fs.writeFileSync(path.join(dir, "edicao-final.html"), htmlEdicao(dir, ed, { final: true }), "utf8");
  return path.join(dir, "edicao-final.html");
}

module.exports = { GRAO_CSS, preparar, lerEdicao, gravarEdicao, ativa, htmlEdicao, htmlFinal, mtimeHtml, ARQ, PASTA, PADRAO };

if (require.main === module) {
  const [cmd, alvo, op] = process.argv.slice(2), dir = path.resolve(alvo || process.cwd());
  (async () => {
    if (cmd === "preparar") await preparar(dir);
    else if (cmd === "html" && op === "--final") log("Gravado: " + await htmlFinal(dir));
    else if (cmd === "html") { const ed = ativa(dir); if (!ed) throw new Error("sem edição ativa"); fs.writeFileSync(path.join(dir, "edicao.html"), htmlEdicao(dir, ed), "utf8"); log("Gravado: edicao.html"); }
    else { console.error('Uso: node edicao-core.js preparar|html "<pasta>" [--final]'); process.exit(1); }
  })().catch((e) => { console.error("ERRO: " + e.message); process.exit(1); });
}
