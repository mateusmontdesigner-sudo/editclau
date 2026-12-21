// EditClau - Criado por Mateus Silva, 2026
// o que a página do EditClau enxerga da janela própria: arraste de arquivo, menu de texto, pastas e notificações do Windows
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("editclauJanela", {
  arrastar: (arq) => ipcRenderer.send("arrastar", arq),
  // cor dos botões de minimizar, maximizar e fechar (a janela não tem barra de título)
  controles: (cor) => ipcRenderer.send("controles", cor),
  // botão direito nos campos de texto: a janela avisa, a página desenha o menu (public/direito.js) e pede a ação
  aoMenuTexto: (fn) => ipcRenderer.on("menu-texto", (e, p) => fn(p)),
  editar: (cmd, v) => ipcRenderer.send("editar", cmd, v),
  // pasta ou arquivo a mostrar no Explorador: quem abre é a janela, para ele vir na frente
  abrirPasta: (p, selecionar) => ipcRenderer.send("abrir-pasta", p, !!selecionar),
  // notificação do Windows (public/notificacoes.js): o clique volta com o id do aviso; o tique mantém os avisos com a janela escondida
  notificar: (n) => ipcRenderer.send("notificar", n),
  aoClicarNotificacao: (fn) => ipcRenderer.on("notificacao-clique", (e, id) => fn(id)),
  aoTique: (fn) => ipcRenderer.on("tique", () => fn()),
});
