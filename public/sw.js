// EditClau - Criado por Mateus Silva, 2026
// EditClau como aplicativo (15/11/2026): service worker mínimo, para o Chrome/Edge aceitarem instalar o EditClau
// como aplicativo. Não guarda nada em cache: tudo continua vindo do servidor local.
// Tela "Ligando o EditClau…" (08/12/2026): logo depois de ligar o PC, o Windows só roda o atalho de inicialização
// do EditClau depois dos outros programas (OneDrive, Spotify…), e o aplicativo aberto antes disso dava a tela de erro
// do Chrome. Agora, se a ABERTURA da página falha porque o servidor ainda não está no ar, aparece uma tela de espera
// que confere o servidor a cada segundo e abre o EditClau sozinha quando ele responde. Só a navegação passa por aqui;
// os outros pedidos (api, vídeos, imagens) seguem direto, sem o service worker.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

const ESPERA = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>EditClau</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#061a2d">
<style>
html,body{height:100%;margin:0;background:#03050f;color:#e8eeff;font:15px/1.5 system-ui,"Segoe UI",sans-serif}
main{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;padding:24px;box-sizing:border-box}
h1{font-size:20px;font-weight:600;margin:0}
p{margin:0;color:#8e9ac6;max-width:440px}
.giro{width:28px;height:28px;border:3px solid rgba(64,96,200,.3);border-top-color:#1b6cf2;border-radius:50%;animation:g 1s linear infinite}
@keyframes g{to{transform:rotate(360deg)}}
#dica{display:none}
button{background:#1b6cf2;color:#fff;border:0;border-radius:8px;padding:8px 16px;font:inherit;cursor:pointer}
</style></head><body><main>
<h1>Ligando o EditClau…</h1>
<div class="giro"></div>
<p>O servidor ainda está ligando. Logo depois de ligar o computador isso pode levar 1 ou 2 minutos; a tela abre sozinha.</p>
<p id="dica">Está demorando mais que o normal. Se o EditClau não abrir, feche esta janela e abra pelo atalho <b>EditClau</b> da Área de Trabalho: ele liga o servidor na hora.<br><br><button onclick="location.reload()">Tentar de novo</button></p>
</main><script>
var t0 = Date.now();
function confere() {
  if (Date.now() - t0 > 150000) document.getElementById("dica").style.display = "block";
  fetch("/api/banco", { cache: "no-store" }).then(function (r) { if (r.ok) location.reload(); else setTimeout(confere, 1000); })
    .catch(function () { setTimeout(confere, 1000); });
}
setTimeout(confere, 1000);
</script></body></html>`;

self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return; // só a abertura da página
  e.respondWith(fetch(e.request).catch(() => new Response(ESPERA, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } })));
});
