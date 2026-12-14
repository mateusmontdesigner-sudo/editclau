// EditClau - Criado por Mateus Silva, 2026
// Exportar o MP4 final (14/12/2026, regras/versao-final.md): renderiza o vídeo inteiro em qualidade máxima a partir dos
// arquivos puros e mostra o andamento na tela da revisão (barra no botão "Exportar MP4").
//
// Uso: node exportar-mp4.js "<pasta do projeto>" "<pasta de entrega>" ["<nome do arquivo sem .mp4>"]
//
// O que faz:
//  1. troca, só durante o render, as cópias leves de assets/previa/ pelos puros (assets/cortes, cenas ou material, com o
//     mesmo nome e qualquer extensão de vídeo; upscale conferido no MONTAGEM.json vence), no index.html e nas compositions;
//  2. roda "npx hyperframes render" e grava o andamento em renders/editclau/exportar-mp4.json
//     { estado: "rodando" | "ok" | "erro", pct, etapa, inicio, atualizado, arquivo?, erro? } (a revisão lê a cada 4 s);
//  3. volta os HTML como estavam (também se o render falhar ou for interrompido; se sobrar cópia de segurança de uma
//     exportação que morreu no meio, ela é restaurada no começo da próxima) e grava o MP4 na raiz da pasta de entrega
//     (arquivo de mesmo nome já existente vira "-v1", "-v2"…; nada é apagado).
// Não registra nada no REVISAO.json: quem confere o arquivo e marca "exportacao.mp4" é o Claude (passo 3 da regra).
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const dir = path.resolve(process.argv[2] || process.cwd()).replace(/[\\/]+$/, "");
const entrega = process.argv[3] ? path.resolve(process.argv[3]) : null;
if (!entrega || !fs.existsSync(path.join(dir, "index.html"))) {
  console.error('Uso: node exportar-mp4.js "<pasta do projeto>" "<pasta de entrega>" ["<nome do arquivo>"]');
  process.exit(2);
}
const nomeBase = (process.argv[4] || (/^editclau$/i.test(path.basename(dir)) ? path.basename(path.dirname(dir)) : path.basename(dir)))
  .replace(/\.mp4$/i, "").replace(/[\\/:*?"<>|]/g, "-");

const pastaRender = path.join(dir, "renders", "editclau");
const statusF = path.join(pastaRender, "exportar-mp4.json");
const bakDir = path.join(pastaRender, "_exportar-mp4-bak");
fs.mkdirSync(pastaRender, { recursive: true });

const inicio = new Date().toISOString();
let ultimoStatus = 0;
function status(o, forcar) {
  const agora = Date.now();
  if (!forcar && agora - ultimoStatus < 1000) return;
  ultimoStatus = agora;
  try { fs.writeFileSync(statusF, JSON.stringify({ inicio, ...o, atualizado: new Date().toISOString() }, null, 2)); } catch {}
}

// ------------------------------------------------------------ cópias leves → puros (mesma busca do exportar.js)
const EXT_VIDEO = [".mp4", ".mov", ".mxf", ".mts", ".m4v", ".mkv"];
const UPSCALE = (() => {
  for (const d of [dir, path.dirname(dir), path.dirname(path.dirname(dir))]) {
    try { const m = JSON.parse(fs.readFileSync(path.join(d, "MONTAGEM.json"), "utf8")); if (m?.decupagem?.upscale) return { base: d, mapa: m.decupagem.upscale }; } catch {}
  }
  return { base: dir, mapa: {} };
})();
const viaUpscale = (rel) => {
  const abs = path.resolve(dir, rel), chave = path.relative(UPSCALE.base, abs).replace(/\\/g, "/"), u = UPSCALE.mapa[chave];
  if (!u?.ok || !u.arq) return null;
  const f = path.resolve(UPSCALE.base, u.arq);
  return fs.existsSync(f) ? path.relative(dir, f).replace(/\\/g, "/") : null;
};
function fontePura(rel) {
  const partes = rel.replace(/\\/g, "/").split("/"), i = partes.map((x) => x.toLowerCase()).lastIndexOf("previa");
  if (i < 0) return viaUpscale(rel) || rel;
  const base = partes.slice(i + 1).join("/"), semExt = base.replace(/\.[^./]+$/, "");
  for (const pasta of ["cortes", "cenas", "material"]) for (const ext of [path.extname(base), ...EXT_VIDEO]) for (const e of [ext, ext.toUpperCase()]) {
    const cand = [...partes.slice(0, i), pasta, semExt + e].join("/");
    if (fs.existsSync(path.resolve(dir, cand))) return viaUpscale(cand) || cand;
  }
  return null; // sem puro: fica a cópia leve (avisado no fim)
}

// ------------------------------------------------------------ cópia de segurança dos HTML
const htmls = () => ["index.html", ...(fs.existsSync(path.join(dir, "compositions")) ? fs.readdirSync(path.join(dir, "compositions")).filter((f) => /\.html$/i.test(f) && !/^_exp_/.test(f)).map((f) => "compositions/" + f) : [])];
const salvos = [];
function restaurar() {
  if (!fs.existsSync(bakDir)) return 0;
  let n = 0;
  const anda = (d, rel = "") => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f), r = rel ? rel + "/" + f : f; if (fs.statSync(p).isDirectory()) anda(p, r); else { fs.copyFileSync(p, path.join(dir, r)); n++; } } };
  anda(bakDir);
  fs.rmSync(bakDir, { recursive: true, force: true });
  return n;
}
const sobra = restaurar(); // exportação anterior que morreu no meio: volta os HTML antes de tudo
if (sobra) console.log(`Restaurados ${sobra} HTML de uma exportação anterior interrompida.`);

if (fs.existsSync(path.join(dir, "COR.json"))) {
  const msg = "o projeto tem COR.json: o MP4 final sai das cópias tratadas em assets/cor/ (regras/cor.md, passo 6), não dos puros. Exporte pelo caminho da regra.";
  status({ estado: "erro", pct: 0, etapa: "", erro: msg }, true); console.error("✗ " + msg); process.exit(1);
}

const trocas = [], semPuro = new Set();
for (const rel of htmls()) {
  const f = path.join(dir, rel), html = fs.readFileSync(f, "utf8");
  const novo = html.replace(/(<video\b[^>]*\ssrc=")([^"]+)(")/g, (m, a, src, b) => {
    if (!/(^|\/)previa\//i.test(src) && !viaUpscale(src)) return m;
    const p = fontePura(src);
    if (!p) { semPuro.add(src); return m; }
    if (p !== src) trocas.push(`${src} → ${p}`);
    return a + p + b;
  });
  if (novo !== html) {
    const b = path.join(bakDir, rel); fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(f, b);
    fs.writeFileSync(f, novo); salvos.push(rel);
  }
}
console.log(trocas.length ? `Puros no render final:\n  ${[...new Set(trocas)].join("\n  ")}` : "Nenhuma cópia leve para trocar (o projeto já aponta para os arquivos puros).");
if (semPuro.size) console.log(`⚠ Sem arquivo puro (sai da cópia leve): ${[...semPuro].join(", ")}`);

// ------------------------------------------------------------ render
fs.mkdirSync(entrega, { recursive: true });
const final = path.join(entrega, nomeBase + ".mp4");
const tmp = path.join(entrega, "_" + nomeBase + ".render.tmp.mp4");
fs.rmSync(tmp, { force: true });
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const q = (a) => (/[\s()&,]/.test(a) ? `"${a}"` : a); // no Windows o npx roda pelo shell: caminho com espaço vai entre aspas
const ETAPA = { compile: "Preparando", extract: "Lendo a filmagem", extract_video: "Lendo a filmagem", audio: "Mixando o som", process_audio: "Mixando o som", capture: "Desenhando os quadros", encode: "Codificando", assemble: "Juntando" };

let pct = 0, etapa = "Começando", acabou = false;
status({ estado: "rodando", pct, etapa, arquivo: final }, true);
const filho = spawn(npx, ["--yes", "hyperframes", "render", ".", "--format", "mp4", "--quality", "delivery", "-o", tmp].map(q), { cwd: dir, shell: true, windowsHide: true });
let resto = "", ultimaLinha = "", ultimoPct = -1;
const ler = (buf) => {
  resto += buf.toString();
  const linhas = resto.split(/\r?\n|\r/); resto = linhas.pop();
  for (const l of linhas) {
    const m = l.match(/@hf-progress\s+(\{.*\})/);
    if (m) {
      try { const j = JSON.parse(m[1]); if (typeof j.pct === "number") pct = Math.max(pct, Math.min(99, j.pct)); if (j.code) etapa = ETAPA[j.code] || j.code; } catch {}
      status({ estado: "rodando", pct, etapa, arquivo: final });
      if (pct !== ultimoPct && pct % 10 === 0) { console.log(`  ${pct}% · ${etapa}`); ultimoPct = pct; }
      continue;
    }
    const t = l.replace(/\x1b\[[0-9;]*m/g, "").trim();
    if (t && !/[█░]/.test(t) && t !== ultimaLinha) { ultimaLinha = t; if (/erro|error|fail|✗|ENOENT/i.test(t)) console.log("  " + t.slice(0, 200)); }
  }
};
filho.stdout.on("data", ler); filho.stderr.on("data", ler);

function encerrar(ok, erro) {
  if (acabou) return; acabou = true;
  const n = restaurar();
  if (n) console.log(`HTML do projeto de volta às cópias leves (${n} arquivo(s)).`);
  if (!ok) {
    fs.rmSync(tmp, { force: true });
    status({ estado: "erro", pct, etapa, erro }, true);
    console.error("✗ Exportação falhou: " + erro);
    process.exit(1);
  }
  // nome já usado: o antigo vira -v1, -v2… (nunca apagar uma entrega)
  if (fs.existsSync(final)) {
    let v = 1; while (fs.existsSync(path.join(entrega, `${nomeBase}-v${v}.mp4`))) v++;
    fs.renameSync(final, path.join(entrega, `${nomeBase}-v${v}.mp4`));
    console.log(`O MP4 anterior com o mesmo nome virou "${nomeBase}-v${v}.mp4".`);
  }
  fs.renameSync(tmp, final);
  status({ estado: "ok", pct: 100, etapa: "Pronto", arquivo: final }, true);
  console.log(`✓ MP4 final: ${final}`);
  process.exit(0);
}
filho.on("close", (c) => encerrar(c === 0 && fs.existsSync(tmp), `o render terminou com código ${c}${ultimaLinha ? " (" + ultimaLinha.slice(0, 160) + ")" : ""}`));
filho.on("error", (e) => encerrar(false, e.message));
for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => { try { filho.kill(); } catch {} encerrar(false, "exportação interrompida"); });
