// EditClau como aplicativo (15/11/2026): service worker mínimo, só para o Chrome/Edge aceitarem instalar o EditClau
// como aplicativo. Não guarda nada em cache nem intercepta pedidos (sem "fetch"): tudo continua vindo do servidor local.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
