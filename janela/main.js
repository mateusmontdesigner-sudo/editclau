// EditClau - Criado por Mateus Silva, 2026
// Janela própria do EditClau (10/12/2026): as mesmas telas do navegador (o servidor continua o mesmo), mais o arraste de
// arquivos para o Premiere, o CapCut etc. (só dos Meus assets). Aberta pelo "EditClau (janela).vbs".
const { app, BrowserWindow, ipcMain, nativeImage, shell, screen, Notification } = require("electron");
const fs = require("fs");
const path = require("path");

const EDITCLAU = path.join(__dirname, "..");
const ENDERECO = "http://localhost:4000";
const doEditClau = (u) => /^http:\/\/(localhost|127\.0\.0\.1):4000(\/|$)/.test(u);
const dentro = (f, pasta) => path.resolve(f).toLowerCase().startsWith(path.resolve(pasta).toLowerCase().replace(/[\\/]+$/, "") + path.sep);
// só sai arrastado o que está nas pastas que a pessoa apontou: as dos Meus assets e as do Banco de áudio
const lerJson = (n) => { try { return JSON.parse(fs.readFileSync(path.join(EDITCLAU, n), "utf8")); } catch { return {}; } };
const pastasLiberadas = () => [...(lerJson("meus-assets.json").pastas || []), ...(lerJson("editclau.config.json").audioRoots || [])].map((p) => (typeof p === "string" ? p : p.path)).filter(Boolean);
const liberado = (f) => { try { return pastasLiberadas().some((p) => dentro(f, p)) && fs.statSync(f).isFile(); } catch { return false; } };

const guardado = () => path.join(app.getPath("userData"), "janela.json");
function posicao() {
  try {
    const p = JSON.parse(fs.readFileSync(guardado(), "utf8"));
    if (screen.getAllDisplays().some((d) => p.x < d.bounds.x + d.bounds.width - 100 && p.x + p.width > d.bounds.x + 100 && p.y >= d.bounds.y - 20 && p.y < d.bounds.y + d.bounds.height - 100)) return p;
  } catch {}
  return { width: 1400, height: 900 };
}

// 21/12/2026: era "EditClau.Janela"; o Windows guardou para esse ID o ícone do Electron (de um Electron.lnk que o próprio
// Electron criou) e seguia mostrando o atom no menu Iniciar e nas notificações. ID novo = nada em cache, ícone lido do atalho.
const APPID = "EditClau.App";
app.setAppUserModelId(APPID);
let janela;
if (!app.requestSingleInstanceLock()) app.quit();
else app.on("second-instance", (e, argv) => {
  if (!janela) return;
  if (janela.isMinimized()) janela.restore();
  // chamada de fora (painel do Premiere): vem para a frente e vai ao projeto pedido
  janela.setAlwaysOnTop(true); janela.show(); janela.focus(); janela.setAlwaysOnTop(false);
  const r = rotaDe(argv); if (r) janela.webContents.executeJavaScript(`location.hash = ${JSON.stringify(r)}`).catch(() => {});
});
// --rota=#/p/<projeto>: abrir direto num projeto
function rotaDe(argv) { const a = argv.find((x) => x.startsWith("--rota=")), r = a ? a.slice(7) : ""; return /^#\/(p|montagem)\/[\w-]+$/.test(r) ? r : ""; }

app.whenReady().then(() => {
  const p = posicao();
  janela = new BrowserWindow({
    ...p, minWidth: 900, minHeight: 600, backgroundColor: "#0b1022", title: "EditClau", autoHideMenuBar: true,
    icon: path.join(EDITCLAU, "public", "app-512.png"),
    // sem barra de título (11/12/2026): só os botões de minimizar, maximizar e fechar, com fundo transparente;
    // a página desce o conteúdo e cria a área de arrastar (aplicativo.js + app.css)
    titleBarStyle: "hidden", titleBarOverlay: { color: "#00000000", symbolColor: "#eef2ff", height: 32 },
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
    wc.loadURL("data:text/html;charset=utf-8," + encodeURIComponent("<body style='-webkit-app-region:drag;background:#0b1022;color:#eef2ff;font:16px Segoe UI;display:grid;place-items:center;height:100vh;margin:0'>Ligando o EditClau…</body>"));
    setTimeout(() => janela && !janela.isDestroyed() && janela.loadURL(ENDERECO), 2000);
  });

  // botão direito em campo de texto ou texto selecionado (só chega aqui quando a página não abriu um menu dela)
  try { wc.session.setSpellCheckerLanguages(["pt-BR", "en-US"]); } catch {}
  wc.on("context-menu", (e, p) => {
    if (!doEditClau(wc.getURL()) || (!p.isEditable && !p.selectionText.trim())) return;
    wc.send("menu-texto", { x: p.x, y: p.y, editavel: p.isEditable, errada: p.misspelledWord, sugestoes: p.dictionarySuggestions.slice(0, 5),
      pode: { cortar: p.editFlags.canCut, copiar: p.editFlags.canCopy, colar: p.editFlags.canPaste } });
  });
  ipcMain.on("editar", (e, cmd, v) => {
    if (!doEditClau(e.senderFrame.url)) return;
    const w = e.sender;
    if (cmd === "cut" || cmd === "copy" || cmd === "paste" || cmd === "selectAll") w[cmd]();
    else if (cmd === "corrigir" && typeof v === "string") w.replaceMisspelling(v);
    else if (cmd === "aprender" && typeof v === "string") w.session.addWordToSpellCheckerDictionary(v);
  });

  // abre só pasta (ou arquivo de fonte, para o visualizador do Windows); arquivo qualquer é só mostrado, nunca executado
  ipcMain.on("abrir-pasta", (e, alvo, selecionar) => {
    if (!doEditClau(e.senderFrame.url) || typeof alvo !== "string" || !path.isAbsolute(alvo)) return;
    const f = path.resolve(alvo);
    let st; try { st = fs.statSync(f); } catch { return; }
    if (selecionar) shell.showItemInFolder(f);
    else if (st.isDirectory() || /\.(ttf|otf|ttc|woff2?)$/i.test(f)) shell.openPath(f);
  });

  ipcMain.on("controles", (e, cor) => {
    if (!doEditClau(e.senderFrame.url) || typeof cor !== "string" || !/^(#[0-9a-f]{3,8}|rgba?\([\d.,\s%]+\))$/i.test(cor)) return;
    try { janela.setTitleBarOverlay({ color: "#00000000", symbolColor: cor, height: 32 }); } catch {}
  });

  ipcMain.on("arrastar", (e, arq) => {
    if (!doEditClau(e.senderFrame.url) || typeof arq !== "string" || !liberado(arq)) return;
    let icone = nativeImage.createFromPath(path.join(EDITCLAU, "public", "app-512.png"));
    if (/\.(png|jpe?g)$/i.test(arq)) { const m = nativeImage.createFromPath(arq); if (!m.isEmpty()) icone = m; }
    e.sender.startDrag({ file: path.resolve(arq), icon: icone.resize({ width: 72 }) });
  });

  // Notificações do Windows (21/12/2026): a página (public/notificacoes.js) decide o que avisar; aqui só se mostra o cartão do
  // Windows e, no clique, a janela vem para a frente e a página faz a ação do aviso. As notificações ficam guardadas até
  // fechar ou clicar (sem a referência, o Windows perde o clique).
  // Nome e ícone da notificação (21/12/2026): o Windows tira do atalho do menu Iniciar que tem o mesmo AppUserModelID.
  // O "EditClau" que o EditClau.vbs cria recebe o ID aqui (só o ID; alvo e ícone ficam os do .vbs). Sem nenhum atalho com
  // o ID, o próprio Electron cria um "Electron.lnk" no menu Iniciar ao mostrar a primeira notificação: a notificação sai
  // como "Electron" e, quando os dois atalhos têm o ID, o menu Iniciar lista o EditClau como "Electron" (a busca por
  // "EditClau" não acha nada). Por isso o Electron.lnk que aponta para o electron.exe da janela é apagado.
  // Com o executável marcado "EditClau" (marcarJanela), o atalho que o Electron regrava a cada notificação é o próprio
  // EditClau.lnk, apontando para o electron.exe SEM a pasta (21/12/2026; não há como desligar). Quem segura isso é o
  // resources/app (janelaSemArgumento no ferramentas.js): sem argumento, o electron.exe abre este main.js.
  const PROGRAMAS = path.join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs");
  let atalhoPronto = false;
  function prepararAtalho() {
    if (atalhoPronto) return true;
    try {
      const lnk = path.join(PROGRAMAS, "EditClau.lnk"); if (!fs.existsSync(lnk)) return false;
      if (shell.readShortcutLink(lnk).appUserModelId !== APPID) shell.writeShortcutLink(lnk, "update", { appUserModelId: APPID });
      const el = path.join(PROGRAMAS, "Electron.lnk");
      if (fs.existsSync(el) && path.resolve(shell.readShortcutLink(el).target || "").toLowerCase() === path.resolve(process.execPath).toLowerCase()) fs.unlinkSync(el);
      return (atalhoPronto = true);
    } catch { return false; }
  }
  prepararAtalho(); setTimeout(prepararAtalho, 15000); // no primeiro uso, o .vbs cria o atalho logo depois de abrir a janela
  const vivas = new Set();
  const frente = () => { if (janela.isMinimized()) janela.restore(); janela.show(); janela.setAlwaysOnTop(true); janela.focus(); janela.setAlwaysOnTop(false); };
  ipcMain.on("notificar", (e, n) => {
    if (!doEditClau(e.senderFrame.url) || !n || typeof n.titulo !== "string" || !Notification.isSupported()) return;
    if (!prepararAtalho()) return; // sem o atalho EditClau com o ID, o Electron criaria o "Electron.lnk"
    const t = (s, max) => (typeof s === "string" ? s.slice(0, max) : "");
    const nota = new Notification({ title: t(n.titulo, 120), body: t(n.corpo, 300), icon: path.join(EDITCLAU, "public", "app-512.png"), silent: !!n.silencioso });
    const solta = () => vivas.delete(nota);
    nota.on("click", () => { solta(); frente(); if (typeof n.id === "string") wc.send("notificacao-clique", n.id); });
    nota.on("close", solta); nota.on("failed", solta);
    vivas.add(nota); if (vivas.size > 20) vivas.delete(vivas.values().next().value);
    nota.show();
    if (!janela.isFocused()) janela.flashFrame(true); // o ícone da barra de tarefas pisca até a janela voltar
  });
  janela.on("focus", () => janela.flashFrame(false));
  // com a janela minimizada ou atrás de outro programa a página fica "escondida" e o navegador segura os relógios dela;
  // o tique a cada 8 s faz o vigia (andamento.js) e os avisos do chat seguirem consultando
  setInterval(() => { if (!janela.isDestroyed() && (!janela.isFocused() || janela.isMinimized())) wc.send("tique"); }, 8000);

  const inicial = rotaDe(process.argv);
  janela.loadURL(ENDERECO + (inicial ? "/" + inicial : ""));
});
app.on("window-all-closed", () => app.quit());
