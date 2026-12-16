// EditClau - Criado por Mateus Silva, 2026
// EditClau como aplicativo (15/11/2026): instalado pelo Chrome/Edge, abre numa janela própria sem a barra do navegador
// (manifest.webmanifest com display_override "window-controls-overlay": só ficam os botões de minimizar, maximizar e
// fechar no canto, e a faixa invisível #barra-janela serve para arrastar a janela). Aqui: o service worker mínimo (sem cache), o
// pedido de instalação do navegador guardado para o botão "Instalar como aplicativo" e o estado (navegador ou aplicativo).
(function () {
  // pastas na frente (16/12/2026): os pedidos ao servidor dizem que vêm da janela própria e, quando a resposta traz
  // X-EditClau-Abrir, é a janela que abre o Explorador (explorador.js no servidor)
  if (window.editclauJanela?.abrirPasta) {
    const pedir = window.fetch.bind(window);
    window.fetch = async (u, o) => {
      if (typeof u !== "string" || !u.startsWith("/api/")) return pedir(u, o);
      const h = new Headers(o?.headers || {}); h.set("X-EditClau-Janela", "1");
      const r = await pedir(u, { ...o, headers: h });
      const a = r.headers.get("X-EditClau-Abrir");
      if (a) try { const d = JSON.parse(decodeURIComponent(a)); window.editclauJanela.abrirPasta(d.p, d.sel); } catch {}
      return r;
    };
  }
  try { if ("serviceWorker" in navigator && window.self === window.top) navigator.serviceWorker.register("/sw.js").catch(() => {}); } catch {}
  let pedido = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); pedido = e; document.dispatchEvent(new Event("editclau-app")); });
  window.addEventListener("appinstalled", () => {
    pedido = null; document.dispatchEvent(new Event("editclau-app"));
    // o navegador cria o atalho dele na Área de Trabalho ao lado do nosso ("EditClau (1)"): o servidor apaga o duplicado
    for (const t of [3000, 12000]) setTimeout(() => fetch("/api/aplicativo/atalhos", { method: "POST" }).catch(() => {}), t);
  });
  // "navegador" (aba comum), "aplicativo" (janela própria) ou "sem-barra" (janela própria sem a barra do navegador)
  const semBarra = () => { try { return !!navigator.windowControlsOverlay?.visible || matchMedia("(display-mode: window-controls-overlay)").matches; } catch { return false; } };
  // só os botões do Windows (11/12/2026): marca a página (app.css desce o conteúdo e cria a área de arrastar) e
  // diz à janela própria a cor dos botões, que é a do texto do tema
  const faixa = () => {
    document.documentElement.classList.toggle("sem-barra", semBarra());
    document.documentElement.classList.toggle("janela-propria", !!window.editclauJanela);
    if (document.body) window.editclauJanela?.controles?.(getComputedStyle(document.body).color);
  };
  faixa();
  document.addEventListener("DOMContentLoaded", faixa);
  navigator.windowControlsOverlay?.addEventListener("geometrychange", faixa);
  new MutationObserver(() => setTimeout(faixa, 50)).observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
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
