// o que a página do EditClau enxerga da janela própria: só o arraste de arquivo para outros programas
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("editclauJanela", {
  arrastar: (arq) => ipcRenderer.send("arrastar", arq),
  // botão direito nos campos de texto: a janela avisa, a página desenha o menu (public/direito.js) e pede a ação
  aoMenuTexto: (fn) => ipcRenderer.on("menu-texto", (e, p) => fn(p)),
  editar: (cmd, v) => ipcRenderer.send("editar", cmd, v),
});
