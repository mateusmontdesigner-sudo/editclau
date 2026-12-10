// Janela própria do EditClau (10/12/2026): as mesmas telas do navegador (o servidor continua o mesmo), mais o arraste de
// arquivos para o Premiere, o CapCut etc. (só dos Meus assets). Aberta pelo "EditClau (janela).vbs".
const { app, BrowserWindow, ipcMain, nativeImage, shell, screen } = require("electron");
const fs = require("fs");
const path = require("path");

const EDITCLAU = path.join(__dirname, "..");
const ENDERECO = "http://localhost:4000";
const doEditClau = (u) => /^http:\/\/(localhost|127\.0\.0\.1):4000(\/|$)/.test(u);
const dentro = (f, pasta) => path.resolve(f).toLowerCase().startsWith(path.resolve(pasta).toLowerCase().replace(/[\\/]+$/, "") + path.sep);
const liberado = (f) => { try { return JSON.parse(fs.readFileSync(path.join(EDITCLAU, "meus-assets.json"), "utf8")).pastas.some((p) => dentro(f, p.path)) && fs.statSync(f).isFile(); } catch { return false; } };

const guardado = () => path.join(app.getPath("userData"), "janela.json");
function posicao() {
  try {
    const p = JSON.parse(fs.readFileSync(guardado(), "utf8"));
    if (screen.getAllDisplays().some((d) => p.x < d.bounds.x + d.bounds.width - 100 && p.x + p.width > d.bounds.x + 100 && p.y >= d.bounds.y - 20 && p.y < d.bounds.y + d.bounds.height - 100)) return p;
  } catch {}
  return { width: 1400, height: 900 };
}

const APPID = "EditClau.Janela";
app.setAppUserModelId(APPID);
let janela;
if (!app.requestSingleInstanceLock()) app.quit();
else app.on("second-instance", () => { if (janela) { if (janela.isMinimized()) janela.restore(); janela.focus(); } });

app.whenReady().then(() => {
  const p = posicao();
  janela = new BrowserWindow({
    ...p, minWidth: 900, minHeight: 600, backgroundColor: "#0b1022", title: "EditClau", autoHideMenuBar: true,
    icon: path.join(EDITCLAU, "public", "app-512.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, spellcheck: true },
  });
  // fixar na barra de tarefas fixa o EditClau (e nao o electron.exe sem a pasta)
  janela.setAppDetails({ appId: APPID, appIconPath: path.join(EDITCLAU, "public", "editclau.ico"), appIconIndex: 0, relaunchDisplayName: "EditClau", relaunchCommand: `"${process.execPath}" "${__dirname}"` });
  if (p.maximizada) janela.maximize();
  janela.on("close", () => { try { fs.writeFileSync(guardado(), JSON.stringify({ ...janela.getNormalBounds(), maximizada: janela.isMaximized() })); } catch {} });

  const wc = janela.webContents;
  // telas do EditClau abrem aqui; o resto (sites, claude://) vai para o programa padrão do Windows
  const fora = (u) => { if (/^(https?|claude|mailto):/i.test(u)) shell.openExternal(u); };
  wc.setWindowOpenHandler(({ url }) => { if (doEditClau(url)) return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true } }; fora(url); return { action: "deny" }; });
  wc.on("will-navigate", (e, url) => { if (!doEditClau(url)) { e.preventDefault(); fora(url); } });
  // servidor ainda ligando: espera numa tela simples e tenta de novo; desligado (ex.: aberto pelo ícone fixado), liga uma vez
  let religou = false;
  wc.on("did-fail-load", (e, cod, desc, url, principal) => {
    if (!principal || cod === -3) return;
    if (!religou) { religou = true; shell.openPath(path.join(EDITCLAU, "Religar EditClau.vbs")); }
    wc.loadURL("data:text/html;charset=utf-8," + encodeURIComponent("<body style='background:#0b1022;color:#eef2ff;font:16px Segoe UI;display:grid;place-items:center;height:100vh;margin:0'>Ligando o EditClau…</body>"));
    setTimeout(() => janela && !janela.isDestroyed() && janela.loadURL(ENDERECO), 2000);
  });

  ipcMain.on("arrastar", (e, arq) => {
    if (!doEditClau(e.senderFrame.url) || typeof arq !== "string" || !liberado(arq)) return;
    let icone = nativeImage.createFromPath(path.join(EDITCLAU, "public", "app-512.png"));
    if (/\.(png|jpe?g)$/i.test(arq)) { const m = nativeImage.createFromPath(arq); if (!m.isEmpty()) icone = m; }
    e.sender.startDrag({ file: path.resolve(arq), icon: icone.resize({ width: 72 }) });
  });

  janela.loadURL(ENDERECO);
});
app.on("window-all-closed", () => app.quit());
