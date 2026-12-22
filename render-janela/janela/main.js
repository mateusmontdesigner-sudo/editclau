// EditClau - Criado por Mateus Silva, 2026
// Render de reserva (22/12/2026): desenha quadro a quadro um projeto HyperFrames na janela do EditClau (Electron), sem o
// programa do HyperFrames (npx hyperframes). Quem chama é o render-janela.js; ver regras/versao-final.md, "Sem o HyperFrames".
// A página roda com o runtime de vendor/hyperframes (o mesmo da revisão ao vivo). Para cada quadro: __player.renderSeek(t),
// espera os vídeos chegarem no quadro, capturePage() e manda o bitmap BGRA ao ffmpeg pela entrada padrão.
// Uso: electron.exe <esta pasta "janela"> --cfg=<config.json> --de=<quadro> --ate=<quadro> --saida=<mp4> --log=<arquivo> --tag=<nome>
//      … --png=<pasta> --so=<t1,t2,…>   só alguns tempos, em PNG (conferência)
// A pasta se chama "janela" de propósito: o resources/app do electron.exe do EditClau carrega o main.js da pasta "janela" que
// vier no argumento; sem o resources/app, o Electron lê o package.json daqui.
const { app, BrowserWindow } = require("electron");
const fs = require("fs"), path = require("path"), http = require("http"), { spawn } = require("child_process");

const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
const cfg = JSON.parse(fs.readFileSync(arg("cfg"), "utf8"));
const W = cfg.largura || 1920, H = cfg.altura || 1080, FPS = cfg.fps || 30;
const TOTAL = Math.round(cfg.duracao * FPS);
const DE = +arg("de", 0), ATE = Math.min(+arg("ate", TOTAL), TOTAL);
const SAIDA = arg("saida", ""), PNG = arg("png", ""), SO = arg("so", "");
const LOG = arg("log", path.join(cfg.trabalho || __dirname, "render.log"));
const log = (t) => { try { fs.appendFileSync(LOG, `[${new Date().toISOString()}] ${t}\n`); } catch {} };

// perfil próprio, para não dividir o cache e a trava com a janela do EditClau aberta
app.setPath("userData", path.join(cfg.trabalho || path.join(__dirname, ".."), "perfil-" + arg("tag", "a")));
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
app.commandLine.appendSwitch("force-device-scale-factor", "1");
app.commandLine.appendSwitch("disable-renderer-backgrounding");
app.commandLine.appendSwitch("disable-background-timer-throttling");

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webm": "video/webm", ".mp4": "video/mp4", ".mov": "video/quicktime", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".aac": "audio/aac", ".ogg": "audio/ogg", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf", ".json": "application/json", ".webp": "image/webp", ".gif": "image/gif" };
const RAIZ = path.resolve(cfg.projeto);
function servidor() {
  return new Promise((ok) => {
    const s = http.createServer((req, res) => {
      let rel = ""; try { rel = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "") || "index.html"; } catch { res.writeHead(400); return res.end(); }
      if (rel === "__runtime.js") return enviar(req, res, cfg.runtime);
      const troca = cfg.trocas && cfg.trocas[rel];
      const f = troca || path.resolve(RAIZ, rel);
      if (!troca && !f.startsWith(RAIZ)) { res.writeHead(403); return res.end(); }
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { log("404 " + rel); res.writeHead(404); return res.end(); }
      if (/\.html?$/i.test(f)) { // runtime no começo do <head>, como a revisão ao vivo faz
        let h = fs.readFileSync(f, "utf8");
        const tag = `<script src="/__runtime.js"></script>`;
        h = /<head[^>]*>/i.test(h) ? h.replace(/<head[^>]*>/i, (m) => m + tag) : tag + h;
        res.writeHead(200, { "Content-Type": MIME[".html"], "Cache-Control": "no-store" });
        return res.end(h);
      }
      enviar(req, res, f);
    });
    s.listen(0, "127.0.0.1", () => ok(s.address().port));
  });
}
function enviar(req, res, f) { // com Range: o <video> pula pelo arquivo
  const st = fs.statSync(f), tipo = MIME[path.extname(f).toLowerCase()] || "application/octet-stream";
  const r = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (r) {
    const a = r[1] ? +r[1] : 0, b = r[2] ? Math.min(+r[2], st.size - 1) : st.size - 1;
    res.writeHead(206, { "Content-Type": tipo, "Content-Range": `bytes ${a}-${b}/${st.size}`, "Accept-Ranges": "bytes", "Content-Length": b - a + 1 });
    return fs.createReadStream(f, { start: a, end: b }).pipe(res);
  }
  res.writeHead(200, { "Content-Type": tipo, "Content-Length": st.size, "Accept-Ranges": "bytes" });
  fs.createReadStream(f).pipe(res);
}

// um quadro: pede o tempo ao runtime e só volta quando cada vídeo visível que mudou de tempo apresentou o quadro novo
const QUADRO_JS = (t) => `(async (t) => {
  const vids = [...document.querySelectorAll('video')];
  const antes = vids.map(v => v.currentTime);
  const quadros = vids.map(v => new Promise(res => { if (!v.requestVideoFrameCallback) return res(0); let feito = false; v.requestVideoFrameCallback(() => { feito = true; res(1); }); setTimeout(() => { if (!feito) res(-1); }, 4000); }));
  window.__player.renderSeek(t);
  if (window.__hfWaitForSeekCompletion) { try { await window.__hfWaitForSeekCompletion(t); } catch (e) {} }
  const esperar = [];
  const visivel = (v) => v.getClientRects().length > 0 && getComputedStyle(v).visibility !== 'hidden';
  vids.forEach((v, i) => {
    if (Math.abs(v.currentTime - antes[i]) > 1e-4 && visivel(v)) esperar.push(quadros[i]);
    if (v.seeking) esperar.push(new Promise(res => { v.addEventListener('seeked', () => res(2), { once: true }); setTimeout(() => res(-2), 4000); }));
  });
  const r = await Promise.all(esperar);
  await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
  return { falhas: r.filter(x => x < 0).length, vids: vids.filter(visivel).map(v => v.id + '@' + v.currentTime.toFixed(3) + (v.readyState < 2 ? '!rs' + v.readyState : '')) };
})(${t})`;

app.whenReady().then(async () => {
  const porta = await servidor();
  const win = new BrowserWindow({ width: W, height: H, show: false, useContentSize: true, frame: false, paintWhenInitiallyHidden: true,
    webPreferences: { offscreen: true, backgroundThrottling: false, contextIsolation: true, nodeIntegration: false } });
  win.webContents.setAudioMuted(true);
  win.webContents.setFrameRate(60);
  win.webContents.on("console-message", (e) => { if (e && (e.level === "error" || e.level === "warning")) log("console: " + String(e.message).slice(0, 300)); });
  win.webContents.on("render-process-gone", (e, d) => { log("página caiu: " + JSON.stringify(d)); app.exit(3); });
  await win.loadURL(`http://127.0.0.1:${porta}/index.html`);
  let pronto = false;
  for (let i = 0; i < 600 && !pronto; i++) { pronto = await win.webContents.executeJavaScript("!!(window.__player && window.__playerReady)"); if (!pronto) await new Promise((r) => setTimeout(r, 100)); }
  if (!pronto) { log("erro: o runtime não ficou pronto em 60 s"); app.exit(6); return; }
  const dur = await win.webContents.executeJavaScript("window.__player.getDuration()");
  log(`pronto: duração ${dur}, quadros ${DE}..${ATE}`);
  await win.webContents.executeJavaScript(`Promise.all([...document.querySelectorAll('video')].map(v => v.readyState >= 1 ? 1 : new Promise(r => { v.addEventListener('loadedmetadata', r, { once: true }); setTimeout(r, 20000); })))`);

  const pega = async () => {
    let img = await win.webContents.capturePage();
    const sz = img.getSize();
    if (sz.width !== W || sz.height !== H) img = img.resize({ width: W, height: H, quality: "best" });
    return img;
  };

  if (SO) {
    fs.mkdirSync(PNG, { recursive: true });
    for (const t of SO.split(",").map(Number)) {
      const r = await win.webContents.executeJavaScript(QUADRO_JS(t));
      fs.writeFileSync(path.join(PNG, `t-${t.toFixed(2)}.png`), (await pega()).toPNG());
      log(`t=${t} ${JSON.stringify(r)}`);
    }
    app.exit(0); return;
  }

  const ff = spawn("ffmpeg", ["-nostdin", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", `${W}x${H}`, "-r", String(FPS), "-i", "-",
    "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", String(cfg.crf || 16),
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-r", String(FPS), SAIDA], { windowsHide: true, stdio: ["pipe", "ignore", "pipe"] });
  let errFF = ""; ff.stderr.on("data", (d) => { errFF += d; });
  const fim = new Promise((r) => ff.on("close", r));
  const t0 = Date.now(); let falhas = 0;
  for (let q = DE; q < ATE; q++) {
    const r = await win.webContents.executeJavaScript(QUADRO_JS(q / FPS));
    if (r.falhas) { falhas += r.falhas; log(`quadro ${q} (t=${(q / FPS).toFixed(3)}): ${r.falhas} vídeo(s) sem confirmar o quadro ${JSON.stringify(r.vids)}`); }
    const buf = (await pega()).toBitmap();
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if ((q - DE) % 30 === 0) log(`quadro ${q}/${ATE} · ${((q - DE + 1) / ((Date.now() - t0) / 1000)).toFixed(1)} q/s`);
  }
  ff.stdin.end();
  const cod = await fim;
  log(`fim: ffmpeg ${cod} ${errFF.trim()} · falhas ${falhas} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  app.exit(cod === 0 ? 0 : 4);
}).catch((e) => { log("erro: " + (e && e.stack || e)); app.exit(5); });
