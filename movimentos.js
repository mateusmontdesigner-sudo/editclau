// EditClau - Criado por Mateus Silva, 2026
// movimentos.js — lê o movimento de câmera de cada <video> do projeto HyperFrames, sem render e sem o Studio.
// Abre o HTML num Chrome headless (o mesmo que o "hyperframes render" usa), anda a timeline quadro a quadro e mede a
// transformação REAL de cada <video> (escala, deslocamento, rotação, em pixels do quadro da composição), com todos os
// ancestrais (câmera, wrapper, scaleX do T04…) já compostos. Funciona seja qual for o jeito que o movimento foi escrito.
//
// Uso:   node movimentos.js "<pasta do projeto>" [index.html] [--fps=30] [--ids=a,b]
// Saída: JSON em stdout (uma linha, prefixo "@ec-movimentos ") { w, h, fps, total, videos: [{ id, src, ini, dur, amostras: [{ t, sx, sy, cx, cy, op, vis }] (centro e escala do vídeo no quadro da composição) }] }
// Também pode ser usado como módulo: require("./movimentos").medir(dir, opts)
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
const { spawnSync } = require("child_process");

// puppeteer-core e o Chrome que o próprio HyperFrames usa (sem instalar nada): acha no cache do npx
function acharPuppeteer() {
  const raizes = [process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "npm-cache", "_npx"), process.env.APPDATA && path.join(process.env.APPDATA, "npm-cache", "_npx"), path.join(os.homedir(), ".npm", "_npx")].filter((p) => p && fs.existsSync(p));
  const cands = [];
  for (const r of raizes) for (const d of fs.readdirSync(r)) {
    const hf = path.join(r, d, "node_modules", "hyperframes", "package.json"), pp = path.join(r, d, "node_modules", "puppeteer-core");
    if (fs.existsSync(hf) && fs.existsSync(pp)) cands.push({ pp, v: JSON.parse(fs.readFileSync(hf, "utf8")).version || "0", t: fs.statSync(hf).mtimeMs });
  }
  cands.sort((a, b) => b.t - a.t);
  if (!cands.length) throw new Error("não achei o puppeteer-core do HyperFrames (rode um 'npx hyperframes render' uma vez)");
  return require(cands[0].pp);
}
function acharChrome() {
  const r = spawnSync("cmd.exe", ["/d", "/s", "/c", "npx", "--yes", "hyperframes", "browser", "path"], { encoding: "utf8", windowsHide: true });
  const m = String(r.stdout || "").split(/\r?\n/).map((s) => s.trim()).find((s) => /chrome.*\.exe$/i.test(s) && fs.existsSync(s));
  if (!m) throw new Error("não achei o Chrome do HyperFrames (npx hyperframes browser ensure)");
  return m;
}

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".mp4": "video/mp4", ".mov": "video/quicktime", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".webm": "video/webm", ".wav": "audio/wav", ".mp3": "audio/mpeg" };
function servir(dir, runtime) {
  return new Promise((ok) => {
    const s = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "") || "index.html";
      if (rel === "__runtime.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(fs.readFileSync(runtime)); }
      const f = path.resolve(dir, rel);
      if (!f.startsWith(path.resolve(dir)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
      const ext = path.extname(f).toLowerCase();
      if (ext === ".html") {
        const html = fs.readFileSync(f, "utf8"), tag = `<script src="/__runtime.js"></script>`;
        res.writeHead(200, { "Content-Type": MIME[".html"], "Cache-Control": "no-cache" });
        return res.end(/<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + tag) : tag + html);
      }
      // os <video> não precisam tocar: só a posição importa. Mesmo assim serve o arquivo (Range) para o metadata carregar
      const st = fs.statSync(f), r = req.headers.range;
      if (r) { const m = /bytes=(\d*)-(\d*)/.exec(r), a = +m[1] || 0, b = m[2] ? +m[2] : st.size - 1; res.writeHead(206, { "Content-Type": MIME[ext] || "application/octet-stream", "Content-Range": `bytes ${a}-${b}/${st.size}`, "Accept-Ranges": "bytes", "Content-Length": b - a + 1 }); return fs.createReadStream(f, { start: a, end: b }).pipe(res); }
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream", "Content-Length": st.size, "Accept-Ranges": "bytes" });
      fs.createReadStream(f).pipe(res);
    }).listen(0, "127.0.0.1", () => ok(s));
  });
}

async function medir(dir, { html = "index.html", fps = 30, ids = null, passo = 1 } = {}) {
  const puppeteer = acharPuppeteer(), exe = acharChrome();
  const runtime = path.join(__dirname, "vendor", "hyperframes", "hyperframe.runtime.iife.js");
  const srv = await servir(dir, runtime), porta = srv.address().port;
  const br = await puppeteer.launch({ executablePath: exe, headless: "shell", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required", "--mute-audio"] });
  try {
    const pg = await br.newPage();
    await pg.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
    await pg.goto(`http://127.0.0.1:${porta}/${html}`, { waitUntil: "load", timeout: 60000 });
    await pg.waitForFunction(() => window.__timelines && Object.keys(window.__timelines).length > 0, { timeout: 30000 });
    await new Promise((r) => setTimeout(r, 800)); // sub-composições (data-composition-src) entram logo depois do load
    const info = await pg.evaluate(() => {
      const root = document.querySelector("[data-composition-id]") || document.body;
      const main = window.__timelines.main || Object.values(window.__timelines)[0];
      return { w: +root.getAttribute("data-width") || root.clientWidth, h: +root.getAttribute("data-height") || root.clientHeight, total: main.duration(), tls: Object.keys(window.__timelines) };
    });
    const r = await pg.evaluate(async (fpsA, idsA, passoA) => {
      // caixa do elemento depois de TODAS as transformações dos ancestrais (câmera, wrapper, scaleX…): getBoundingClientRect.
      // Vale para zoom e deslocamento (rotação e inclinação não são lidas; o Premiere recebe só escala uniforme + posição)
      const raiz = document.querySelector("[data-composition-id='main']") || document.querySelector("[data-composition-id]");
      const ro = raiz.getBoundingClientRect();
      const caixa = (el) => { const q = el.getBoundingClientRect(); return { sx: q.width / el.offsetWidth, sy: q.height / el.offsetHeight, cx: q.left - ro.left + q.width / 2, cy: q.top - ro.top + q.height / 2 }; };
      const vids = [...document.querySelectorAll("video")].filter((v) => !idsA || idsA.includes(v.id));
      const main = window.__timelines.main || Object.values(window.__timelines)[0];
      const total = main.duration(), n = Math.ceil(total * fpsA);
      const seek = (t) => { for (const k of Object.keys(window.__timelines)) { try { window.__timelines[k].seek(t, false); } catch {} } };
      const saida = vids.map((v) => ({ id: v.id, src: v.getAttribute("src"), ini: +v.getAttribute("data-start") || 0, dur: +v.getAttribute("data-duration") || 0, mediaStart: +v.getAttribute("data-media-start") || 0, w: v.offsetWidth, h: v.offsetHeight, amostras: [] }));
      for (let i = 0; i <= n; i += passoA) {
        const t = Math.min(total, i / fpsA); seek(t);
        await new Promise((r) => requestAnimationFrame(r));
        vids.forEach((v, k) => {
          const m = caixa(v);
          // visibilidade real: opacidade e visibilidade de toda a cadeia
          let op = 1, vis = true;
          for (let nn = v; nn && nn.nodeType === 1; nn = nn.parentElement) { const c = getComputedStyle(nn); op *= parseFloat(c.opacity); if (c.visibility === "hidden" || c.display === "none") vis = false; }
          saida[k].amostras.push({ t: +t.toFixed(4), sx: +m.sx.toFixed(4), sy: +m.sy.toFixed(4), cx: +m.cx.toFixed(2), cy: +m.cy.toFixed(2), op: +op.toFixed(3), vis });
        });
      }
      return saida;
    }, fps, ids, passo);
    return { ...info, fps, videos: r };
  } finally { await br.close().catch(() => {}); srv.close(); }
}
module.exports = { medir };

if (require.main === module) {
  const a = process.argv.slice(2), dir = path.resolve(a.find((x) => !x.startsWith("--")) || ".");
  const arg = (n, d) => { const x = a.find((s) => s.startsWith("--" + n + "=")); return x ? x.slice(n.length + 3) : d; };
  const html = a.filter((x) => !x.startsWith("--"))[1] || "index.html";
  medir(dir, { html, fps: +arg("fps", 30), ids: arg("ids", "") ? arg("ids", "").split(",") : null })
    .then((r) => console.log("@ec-movimentos " + JSON.stringify(r)))
    .catch((e) => { console.error("movimentos.js: " + e.message); process.exit(1); });
}
