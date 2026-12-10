// o que a página do EditClau enxerga da janela própria: só o arraste de arquivo para outros programas
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("editclauJanela", { arrastar: (arq) => ipcRenderer.send("arrastar", arq) });
