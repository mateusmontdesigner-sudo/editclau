// EditClau como aplicativo (15/11/2026): instalado pelo Chrome/Edge, abre numa janela própria sem a barra do navegador
// (manifest.webmanifest com display_override "window-controls-overlay": só ficam os botões de minimizar, maximizar e
// fechar no canto, e a faixa invisível #barra-janela serve para arrastar a janela). Aqui: o service worker mínimo (sem cache), o
// pedido de instalação do navegador guardado para o botão "Instalar como aplicativo" e o estado (navegador ou aplicativo).
(function () {
  try { if ("serviceWorker" in navigator && window.self === window.top) navigator.serviceWorker.register("/sw.js").catch(() => {}); } catch {}
  let pedido = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); pedido = e; document.dispatchEvent(new Event("editclau-app")); });
  window.addEventListener("appinstalled", () => {
    pedido = null; document.dispatchEvent(new Event("editclau-app"));
    // o navegador cria o atalho dele na Área de Trabalho ao lado do nosso ("EditClau (1)"): o servidor apaga o duplicado
    for (const t of [3000, 12000]) setTimeout(() => fetch("/api/aplicativo/atalhos", { method: "POST" }).catch(() => {}), t);
  });
  // "navegador" (aba comum), "aplicativo" (janela própria) ou "sem-barra" (janela própria sem a barra do navegador)
  window.modoJanela = () => {
    if (window.editclauJanela) return "aplicativo"; // janela própria do EditClau (janela/main.js)
    try {
      if (matchMedia("(display-mode: window-controls-overlay)").matches) return "sem-barra";
      if (matchMedia("(display-mode: standalone)").matches) return "aplicativo";
    } catch {}
    return "navegador";
  };
  window.podeInstalarApp = () => !!pedido;
  // cor dos controles da janela = a do fundo do programa no canto (--cor-janela do tema, app.css); chamada ao trocar o tema
  window.corDaJanela = () => { try { const c = getComputedStyle(document.documentElement).getPropertyValue("--cor-janela").trim(); const m = document.querySelector('meta[name="theme-color"]'); if (c && m) m.setAttribute("content", c); } catch {} };
  window.corDaJanela();
  // abre a janela de instalação do próprio navegador; devolve true se o editor instalou
  window.instalarComoApp = async () => {
    if (!pedido) return false;
    const p = pedido; pedido = null;
    p.prompt();
    const r = await p.userChoice.catch(() => ({ outcome: "dismissed" }));
    document.dispatchEvent(new Event("editclau-app"));
    return r.outcome === "accepted";
  };
})();
