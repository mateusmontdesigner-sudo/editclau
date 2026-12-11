// EditClau - Criado por Mateus Silva, 2026
// Trecho isolado: refazer só um pedaço do vídeo (ex.: entrou uma fala nova num ponto) sem mexer no vídeo inteiro.
//
// O trecho é um projeto HyperFrames próprio em <projeto>/trechos/<nome>/, com TRECHO.json dizendo de onde veio:
//   { versao, nome, origem, ini, fim, criado, status: "separado", pedido, referencia }
// ini/fim = o intervalo do vídeo inteiro que o trecho substitui (segundos). O trecho começa no 0 (= ini) e pode
// ficar mais longo ou mais curto que fim − ini (ex.: a fala nova é maior). Ele nunca é juntado sozinho ao vídeo inteiro.
//
// Como o trecho é montado (o HyperFrames não aceita data-start negativo nem renderiza "de X a Y"):
//   - compositions/ é copiada (o Claude edita as cópias); as outras pastas do projeto (assets/ etc.) viram junções
//     (o mesmo conteúdo, sem copiar gigabytes); arquivos soltos da raiz citados no HTML viram link físico ou cópia;
//   - no index.html só ficam os elementos com tempo que encostam em [ini, fim), deslocados em −ini e cortados no fim;
//   - vídeo/som que começava antes da entrada ganha data-media-start somado (continua do ponto certo);
//   - cena (data-composition-src) que começava antes da entrada ganha uma cópia própria da composição em que a
//     timeline é "embrulhada" (tweenFromTo) para começar no ponto certo, e os vídeos/sons de dentro são deslocados igual.
// Só Node (fs): nenhum programa externo é aberto (regra do antivírus, ver LEIA-ME).
const fs = require("fs");
const path = require("path");
const { attr, num } = require("./faixas-core");

const PASTA = "trechos";
const ARQ = "TRECHO.json";
// pastas do projeto que não entram no trecho (saídas, revisão e o próprio lugar dos trechos)
const NAO_LIGAR = new Set(["compositions", "renders", "out", "exportar", "entrega", PASTA, "revisao-midia", "node_modules", "snaps", "snaps-trecho"]);
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const r3 = (x) => Math.round(x * 1000) / 1000;
const slug = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "trecho";

// troca (ou cria) um atributo numa tag de abertura
function setAttr(tag, n, v) {
  const re = new RegExp(`\\s${n}\\s*=\\s*"[^"]*"`);
  if (re.test(tag)) return tag.replace(re, ` ${n}="${v}"`);
  return tag.replace(/\s*(\/?)>$/, ` ${n}="${v}"$1>`);
}
const tirarAttr = (tag, n) => tag.replace(new RegExp(`\\s${n}\\s*=\\s*"[^"]*"`), "");

// recorta o tempo de um trecho de HTML: cada tag com data-start entre [a, b) vira (start − a) e é cortada em b.
// Devolve o HTML novo e as cenas que começavam antes de a (precisam de cópia deslocada).
function recortarTempo(html, a, b, { soMidia = false } = {}) {
  const cenasAntes = [];
  const out = html.replace(/<(video|audio|div|img|section|span|canvas|svg)\b[^>]*\sdata-start\s*=\s*"[^"]*"[^>]*>(\s*<\/\1>)?/gi, (tag, nome, fecha) => {
    const abre = fecha ? tag.slice(0, tag.length - fecha.length) : tag;
    const sAttr = attr(abre, "data-start");
    if (sAttr == null || isNaN(+sAttr)) return tag; // "intro + 0.5" e afins: fica como está
    const midia = /^(video|audio)$/i.test(nome), cena = !!attr(abre, "data-composition-src");
    if (soMidia && !midia) return tag;
    const s = +sAttr, d = attr(abre, "data-duration") == null ? Infinity : num(attr(abre, "data-duration"), Infinity), e = s + d;
    if (e <= a + 1e-6 || s >= b - 1e-6) { // fora do trecho: some (se for vazio) ou fica escondido
      if (fecha || /\/>$/.test(abre)) return "";
      return setAttr(setAttr(setAttr(abre, "data-hidden", "true"), "data-start", "0"), "data-duration", "0.001");
    }
    const ns = Math.max(0, s - a), nd = Math.min(e, b) - Math.max(s, a);
    let t = setAttr(abre, "data-start", r3(ns));
    if (isFinite(nd)) t = setAttr(t, "data-duration", r3(nd));
    if (s < a) {
      if (midia) {
        const rate = num(attr(abre, "data-playback-rate"), 1);
        t = setAttr(t, "data-media-start", r3(num(attr(abre, "data-media-start"), 0) + (a - s) * rate));
        if (attr(t, "data-fade-in") != null) t = setAttr(t, "data-fade-in", "0.015");
      } else if (cena) cenasAntes.push({ offset: r3(a - s), dur: r3(nd), src: attr(abre, "data-composition-src"), id: attr(abre, "data-composition-id") || attr(abre, "id") });
      if (cena) t = setAttr(t, "data-ec-desloc", r3(a - s)); // marca para trocar o src pela cópia deslocada
    }
    return t + (fecha || "");
  });
  return { html: out, cenasAntes };
}

// cópia da composição que começa `offset` segundos depois do início (a cena já estava rodando na entrada do trecho)
function deslocarComposicao(srcAbs, destAbs, compId, offset, dur) {
  let h = fs.readFileSync(srcAbs, "utf8");
  // vídeos e sons de dentro da cena: mesmo corte de tempo (local à cena)
  h = recortarTempo(h, offset, offset + dur, { soMidia: true }).html;
  const embrulho = `
  <script>
    // EditClau · trecho: esta cena já estava rodando quando o trecho começa; a timeline dela começa em ${offset} s
    (function () {
      const k = ${JSON.stringify(compId)}, tl = window.__timelines[k];
      if (!tl || tl.__ecTrecho) return;
      const w = gsap.timeline({ paused: true }); w.__ecTrecho = true;
      w.add(tl.tweenFromTo(${offset}, ${r3(offset + dur)}, { ease: "none" }), 0);
      window.__timelines[k] = w;
    })();
  </script>
`;
  h = /<\/template>\s*$/i.test(h) ? h.replace(/<\/template>\s*$/i, embrulho + "</template>\n") : h + embrulho;
  fs.writeFileSync(destAbs, h, "utf8");
}

function ligarPasta(alvo, link) {
  try { fs.symlinkSync(alvo, link, "junction"); return "junção"; }
  catch { fs.cpSync(alvo, link, { recursive: true }); return "cópia"; }
}
function ligarArquivo(alvo, link) {
  try { fs.linkSync(alvo, link); } catch { fs.copyFileSync(alvo, link); }
}

// cria o trecho; devolve { dir, info }
function criarTrecho(dir, { ini, fim, nome, pedido, referencia }) {
  ini = r3(+ini); fim = r3(+fim);
  if (!(fim > ini) || ini < 0) throw Object.assign(new Error("marque a entrada (I) antes da saída (O)"), { code: 400 });
  const index = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  const root = index.match(/<[a-z]+\b[^>]*data-composition-id="main"[^>]*>/i);
  const total = num(root && attr(root[0], "data-duration"), 0);
  if (total && fim > total + 0.05) fim = r3(total);
  nome = String(nome || "").trim() || `${ini.toFixed(1)}s`;
  let tdir = path.join(dir, PASTA, slug(nome));
  for (let k = 2; fs.existsSync(tdir); k++) tdir = path.join(dir, PASTA, `${slug(nome)}-${k}`);
  fs.mkdirSync(tdir, { recursive: true });

  // composições: cópia (o Claude edita aqui)
  if (fs.existsSync(path.join(dir, "compositions"))) fs.cpSync(path.join(dir, "compositions"), path.join(tdir, "compositions"), { recursive: true });
  for (const f of ["hyperframes.json", "package.json"]) if (fs.existsSync(path.join(dir, f))) fs.copyFileSync(path.join(dir, f), path.join(tdir, f));
  // o que o HTML usa: pastas (assets/ e afins) viram junção para as do projeto; arquivos soltos da raiz, link físico.
  // assets/ entra sempre (é onde o Claude põe mídia nova); pastas do Premiere, entregas etc. ficam de fora.
  const todoHtml = [index, ...(fs.existsSync(path.join(tdir, "compositions")) ? fs.readdirSync(path.join(tdir, "compositions")).filter((f) => f.endsWith(".html")).map((f) => fs.readFileSync(path.join(tdir, "compositions", f), "utf8")) : [])].join("\n");
  const usadas = new Set(fs.existsSync(path.join(dir, "assets")) ? ["assets"] : []), ligadas = [];
  for (const m of todoHtml.matchAll(/(?:\s(?:src|href)\s*=\s*"|url\(\s*["']?)([^"')\s:]+)/gi)) {
    const rel = decodeURIComponent(m[1]).replace(/^\.\//, ""), topo = rel.split("/")[0];
    if (!topo || topo === ".." || rel.startsWith("#") || rel.startsWith("data")) continue;
    if (rel.includes("/")) { if (!NAO_LIGAR.has(topo.toLowerCase())) usadas.add(topo); continue; }
    const a = path.join(dir, rel), b = path.join(tdir, rel);
    try { if (fs.statSync(a).isFile() && !fs.existsSync(b)) ligarArquivo(a, b); } catch {}
  }
  for (const p of usadas) {
    const a = path.join(dir, p);
    try { if (fs.statSync(a).isDirectory() && !fs.existsSync(path.join(a, ARQ))) ligadas.push(`${p} (${ligarPasta(a, path.join(tdir, p))})`); } catch {}
  }

  // index: recorte de tempo e cenas deslocadas
  let { html, cenasAntes } = recortarTempo(index, ini, fim);
  for (const c of cenasAntes) {
    const src = c.src, base = src.replace(/\.html$/i, ""), novo = `${base}__trecho.html`;
    const compId = (fs.readFileSync(path.join(tdir, src), "utf8").match(/data-composition-id="([^"]+)"/) || [])[1] || c.id;
    deslocarComposicao(path.join(tdir, src), path.join(tdir, novo), compId, c.offset, c.dur);
    html = html.replace(new RegExp(`(<[a-z]+\\b[^>]*data-composition-src=")${src.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}("[^>]*data-ec-desloc="[^"]*"[^>]*>)`, "i"), `$1${novo}$2`);
  }
  html = html.replace(/\sdata-ec-desloc="[^"]*"/g, "");
  if (root) html = html.replace(root[0], setAttr(root[0], "data-duration", r3(fim - ini)));
  const tc = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}.${String(Math.round((s % 1) * 10)).padStart(1, "0")}`;
  html = html.replace(/(<head[^>]*>)/i, `$1\n    <!-- EditClau · TRECHO "${nome.replace(/-->/g, "")}" do vídeo inteiro (${tc(ini)}–${tc(fim)}). Projeto separado: o 0 daqui = ${ini} s do vídeo inteiro.
         compositions/ são cópias (pode editar); assets/ é a MESMA pasta do vídeo inteiro (acrescente arquivos novos, não altere os que existem).
         Nada daqui volta para o vídeo inteiro sozinho. Ver TRECHO.json. -->`);
  fs.writeFileSync(path.join(tdir, "index.html"), html, "utf8");
  const meta = readJson(path.join(dir, "meta.json"), {});
  fs.writeFileSync(path.join(tdir, "meta.json"), JSON.stringify({ id: `${meta.id || path.basename(dir)} · trecho ${nome}`, name: `${meta.name || path.basename(dir)} · Trecho ${nome}`, createdAt: new Date().toISOString() }, null, 2), "utf8");

  // referência do editor (ex.: o .mov com a fala nova): copiada para referencia/
  let ref = null;
  if (referencia && fs.existsSync(referencia) && fs.statSync(referencia).isFile()) {
    fs.mkdirSync(path.join(tdir, "referencia"), { recursive: true });
    ref = "referencia/" + path.basename(referencia);
    fs.copyFileSync(referencia, path.join(tdir, ref));
  }
  const info = { versao: 1, nome, origem: path.resolve(dir), ini, fim, criado: new Date().toISOString(), status: "separado", pedido: String(pedido || ""), referencia: ref, ligadas };
  fs.writeFileSync(path.join(tdir, ARQ), JSON.stringify(info, null, 2), "utf8");
  return { dir: tdir, info };
}

// trechos de um projeto: trechos/* e (compatível) subpastas diretas com TRECHO.json
function listarTrechos(dir) {
  const out = [], olhar = (d) => { const i = readJson(path.join(d, ARQ), null); if (i && fs.existsSync(path.join(d, "index.html"))) out.push({ dir: d, info: i }); };
  try { for (const e of fs.readdirSync(path.join(dir, PASTA), { withFileTypes: true })) if (e.isDirectory()) olhar(path.join(dir, PASTA, e.name)); } catch {}
  try { for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory() && e.name !== PASTA && !e.name.startsWith(".")) olhar(path.join(dir, e.name)); } catch {}
  return out.sort((a, b) => a.info.ini - b.info.ini);
}
const lerTrecho = (dir) => readJson(path.join(dir, ARQ), null);

module.exports = { criarTrecho, listarTrechos, lerTrecho, recortarTempo, PASTA, ARQ };
