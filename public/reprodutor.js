// EditClau - Criado por Mateus Silva, 2026
// Reprodutor do EditClau (11/12/2026, pedido do editor): o mesmo em toda tela que toca vídeo, no lugar do controle do
// navegador. Barra: tocar/pausar, linha do tempo (com a forma de onda do som quando o vídeo tem áudio; sem som, a linha
// simples), tempo, som (mudo), velocidade e tela cheia. Todo <video controls> que entra na página vira este reprodutor
// sozinho (MutationObserver); data-nativo deixa um vídeo com o controle do navegador. Os Meus assets chamam
// maReprodutor direto. A onda vem de GET /api/onda?u=<url do vídeo> (server.js: a waveform() de sempre, com cache),
// pedida só quando o reprodutor aparece na tela. Em tela cheia: espaço toca/pausa, setas andam 5 s, M tira o som.
// Na Decupagem (cards das cenas e material aberto, 18/12/2026) as setas ← → andam 1 quadro e com Shift 1 s, também em tela cheia.
const MA_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.6v12.8a1 1 0 0 0 1.52.85l10.4-6.4a1 1 0 0 0 0-1.7L9.52 4.75A1 1 0 0 0 8 5.6z"/></svg>';
const MA_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.3"/><rect x="13.5" y="5" width="4" height="14" rx="1.3"/></svg>';
const MA_SOM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"/></svg>';
const MA_MUDO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
// vídeo sem áudio (11/12/2026): o alto-falante cortado por uma linha, e a dica "Este vídeo não tem áudio"
const MA_SEMSOM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" opacity=".55"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11" opacity=".55"/><path d="M3 3l18 18"/></svg>';
const MA_TELA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>';
const MA_SAIR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>';
const MA_VEL = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
const maBarra = '<div class="ma-barra"><button type="button" class="ma-play" title="Tocar ou pausar (espaço)"></button>'
  + '<div class="ma-linha"><canvas></canvas><i></i></div><span class="ma-tempo">0:00 / 0:00</span>'
  + '<button type="button" class="ma-btn ma-som" title="Tirar ou pôr o som (M)"></button>'
  + '<button type="button" class="ma-btn ma-vel" title="Velocidade de reprodução">1×</button>'
  + '<button type="button" class="ma-btn ma-tela" title="Tela cheia (duplo clique no vídeo)"></button></div>';
const maVelTxt = (r) => String(r).replace(".", ",") + "×";

// anda um quadro (ou 1 s) a partir do quadro em que o vídeo está; para no meio do quadro, para o navegador não mostrar o vizinho
function maPasso(v, sentido, segundo) {
  v.pause();
  const fps = v.maFps || 30, ultimo = Math.max(0, Math.ceil((v.duration || 0) * fps - 0.01) - 1);
  const q = Math.floor(v.currentTime * fps + 0.01) + sentido * (segundo ? Math.round(fps) : 1);
  v.currentTime = v.maPassoT = (Math.max(0, Math.min(ultimo, q)) + 0.5) / fps;
}

// ---- Onda estilosa, a mesma em toda tela (11/12/2026, pedido do editor): barras de pontas redondas, degradê de cor na largura,
// brilho suave no que está ativo, esmaecida no alto e embaixo e um fio no meio. g já vem com a escala do dpr; w e h em px do CSS.
// o = { cores: [c1,c2,c3] (padrão: --onda1/2/3 do tema), passo: 3, larg: 2, folga: 3, alfa: 1, brilho: 7, dpr: 1,
//       ativo: [x0, x1] (fora disso fica apagado) | null (tudo aceso), apagado: true (só a camada apagada, para cache) }
const maCores = () => { const cs = getComputedStyle(document.documentElement), c = (n, f) => cs.getPropertyValue(n).trim() || f; return [c("--onda1", "#1b6cf2"), c("--onda2", "#12b9f2"), c("--onda3", "#00dcc8")]; };
function maOnda(g, picos, w, h, o = {}) {
  if (!picos?.length || !w || !h) return;
  const passo = o.passo || 3, larg = o.larg || 2, nb = Math.max(1, Math.floor(w / passo)), mid = h / 2, folga = o.folga ?? 3;
  const dpr = o.dpr || 1, alfa = o.alfa ?? 1, brilho = o.brilho ?? 7, ativo = o.ativo, [c1, c2, c3] = o.cores || maCores();
  const claro = new Path2D(), apagado = new Path2D();
  for (let i = 0; i < nb; i++) {
    const a = Math.floor((i / nb) * picos.length), b = Math.max(a + 1, Math.floor(((i + 1) / nb) * picos.length));
    let p = 0; for (let k = a; k < b && k < picos.length; k++) if (picos[k] > p) p = picos[k];
    const bh = Math.max(larg, Math.pow(Math.min(1, p), 0.85) * (h - folga * 2)), x = i * passo;
    const alvo = o.apagado || (ativo && (x + larg < ativo[0] || x > ativo[1])) ? apagado : claro;
    if (alvo.roundRect) alvo.roundRect(x, mid - bh / 2, larg, bh, larg / 2); else alvo.rect(x, mid - bh / 2, larg, bh);
  }
  const grad = g.createLinearGradient(0, 0, w, 0); grad.addColorStop(0, c1); grad.addColorStop(0.6, c2); grad.addColorStop(1, c3);
  g.save(); g.fillStyle = grad;
  g.globalAlpha = alfa * 0.38; g.fill(apagado);
  g.globalAlpha = alfa; if (brilho && !o.apagado) { g.shadowColor = c2; g.shadowBlur = brilho * dpr; }
  g.fill(claro); g.shadowBlur = 0; g.shadowColor = "transparent";
  g.globalCompositeOperation = "destination-out"; g.globalAlpha = 1;
  const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, "rgba(0,0,0,.55)"); f.addColorStop(0.3, "rgba(0,0,0,0)"); f.addColorStop(0.7, "rgba(0,0,0,0)"); f.addColorStop(1, "rgba(0,0,0,.55)");
  g.fillStyle = f; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "source-over"; g.fillStyle = grad; g.globalAlpha = alfa * 0.3; g.fillRect(0, mid - 0.5, w, 1);
  g.restore();
}

// liga a barra (já no HTML de m) ao vídeo v; alvo = o que vai para a tela cheia (vídeo + barra)
function maReprodutor(m, v, alvo) {
  const q = (s) => m.querySelector(s);
  const botao = q(".ma-play"), linha = q(".ma-linha"), feito = linha.querySelector("i"), cv = linha.querySelector("canvas");
  const tempo = q(".ma-tempo"), som = q(".ma-som"), vel = q(".ma-vel"), tela = q(".ma-tela");
  alvo ||= v.closest(".ma-rep") || m;
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const duracao = () => (isFinite(v.duration) ? v.duration : 0);
  let picos = null, srcOnda = "", visivel = false, laco = 0, semAudio = false;
  // ---- forma de onda (maOnda, acima): duas camadas prontas em cache (acesa e apagada); a cada quadro só se cola a acesa até onde o vídeo está
  let camadas = null;
  const desenhar = () => {
    if (!picos || !cv) return;
    const r = linha.getBoundingClientRect(), dpr = window.devicePixelRatio || 1; if (!r.width || !r.height) return;
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const chave = w + "x" + h + "|" + document.documentElement.dataset.tema;
    if (!camadas || camadas.chave !== chave || camadas.picos !== picos) {
      const mk = (opt) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const gg = c.getContext("2d"); gg.scale(dpr, dpr); maOnda(gg, picos, r.width, r.height, { dpr, ...opt }); return c; };
      camadas = { chave, picos, claro: mk({}), apagado: mk({ apagado: true }) };
    }
    const g = cv.getContext("2d"); g.clearRect(0, 0, w, h);
    const d = duracao(), x0 = d ? ((arrasto ?? v.currentTime) / d) * w : 0;
    g.drawImage(camadas.apagado, 0, 0);
    if (x0 > 0) { g.save(); g.beginPath(); g.rect(0, 0, x0, h); g.clip(); g.drawImage(camadas.claro, 0, 0); g.restore(); }
  };
  const carregarOnda = () => {
    const s = v.currentSrc || v.getAttribute("src") || ""; if (!visivel || !s || s === srcOnda) return;
    srcOnda = s; picos = null; v.maFps = 0; linha.classList.remove("com-onda"); semAudio = false; pintar();
    let url; try { url = new URL(s, location.href); } catch { return; }
    if (url.origin !== location.origin) return;
    fetch(`/api/onda?n=480&u=${encodeURIComponent(url.pathname + url.search)}`).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (srcOnda !== s || !j) return;
      v.maFps = j.fps;
      // sem faixa de som ou só silêncio: fica a linha simples e o botão de som vira "sem áudio"
      if (!j.peaks?.some((p) => p > 0.02)) { semAudio = true; return pintar(); }
      picos = j.peaks; linha.classList.add("com-onda"); desenhar();
    }).catch(() => {});
  };
  // ---- marcas na linha/onda (11/12/2026): quem usa o reprodutor põe v.maMarcas = [{ t, texto }] e avisa com v.dispatchEvent(new Event("ma-marcas")).
  // Cada marca é um traço clicável na posição do ponto (como as notas da Revisão): o clique leva o vídeo até lá e solta o evento "ma-marca" (detail = a marca)
  const mc = document.createElement("div"); mc.className = "ma-marcas"; linha.appendChild(mc);
  const marcar = () => {
    mc.textContent = ""; const d = duracao(); if (!d) return;
    (v.maMarcas || []).forEach((x, i) => {
      if (x.t == null) return;
      // x.fixo: marca que não se arrasta; x.tipo pinta ("sai", "entra", "antigo"), x.rot troca o número, x.fim desenha a faixa do trecho
      if (x.fim > x.t) { const fx = document.createElement("div"); fx.className = "ma-faixa"; fx.style.left = (x.t / d) * 100 + "%"; fx.style.width = (Math.min(d, x.fim) - x.t) / d * 100 + "%"; mc.appendChild(fx); }
      const b = document.createElement("button"); b.type = "button"; b.className = "ma-marca" + (x.tipo ? " " + x.tipo : "") + (x.aprox ? " aprox" : ""); b.dataset.i = i; b.innerHTML = `<span>${x.rot ?? i + 1}</span>`;
      b.style.left = Math.max(0, Math.min(1, x.t / d)) * 100 + "%"; b.title = `${mmss(x.t)}${x.texto ? " · " + x.texto : ""}`;
      if (x.cor) { b.style.setProperty("--marca", x.cor); b.style.setProperty("--marca-ink", "#17121f"); }
      if (x.fixo) {
        if (x.aprox) b.title += "\n(posição aproximada)";
        b.onpointerdown = (e) => e.stopPropagation();
        // o clique só leva ao ponto; o foco vai para o vídeo, senão o espaço clicava a marca de novo (18/12/2026)
        b.onmousedown = (e) => e.preventDefault();
        b.onclick = (e) => { e.stopPropagation(); v.currentTime = x.t; v.tabIndex = -1; v.focus({ preventScroll: true }); pintar(); v.dispatchEvent(new CustomEvent("ma-marca", { detail: x, bubbles: true })); };
        mc.appendChild(b); return;
      }
      b.title += "\n(arraste para mudar o ponto)";
      // clique: vai ao ponto; arrastar (mais de 3 px): a marca anda com o mouse, o vídeo mostra o quadro e, ao soltar, avisa com "ma-marca-mover" (detail = { marca, t })
      b.onpointerdown = (e) => {
        e.stopPropagation(); e.preventDefault(); v.pause(); b.setPointerCapture(e.pointerId);
        const x0 = e.clientX; let moveu = false, t = x.t;
        const tempoDe = (cx) => { const r = linha.getBoundingClientRect(); return Math.max(0, Math.min(1, (cx - r.left) / r.width)) * duracao(); };
        b.onpointermove = (ev) => {
          if (!moveu && Math.abs(ev.clientX - x0) < 3) return;
          moveu = true; b.classList.add("arrastando"); t = tempoDe(ev.clientX);
          b.style.left = (t / duracao()) * 100 + "%"; irPara(t); somArrasto(t);
        };
        const fim = (ev) => {
          b.onpointermove = b.onpointerup = b.onpointercancel = null; b.classList.remove("arrastando");
          try { b.releasePointerCapture(e.pointerId); } catch {}
          soltar(); v.tabIndex = -1; v.focus({ preventScroll: true });
          if (moveu && ev.type === "pointerup") v.dispatchEvent(new CustomEvent("ma-marca-mover", { detail: { marca: x, t: +t.toFixed(2) }, bubbles: true }));
          else if (moveu) { marcar(); }
          else { v.currentTime = x.t; pintar(); v.dispatchEvent(new CustomEvent("ma-marca", { detail: x, bubbles: true })); }
        };
        b.onpointerup = fim; b.onpointercancel = fim;
      };
      mc.appendChild(b);
    });
  };
  // agulha de reprodução (11/12/2026): o traço que mostra onde o vídeo está, sobre a onda
  const agulha = document.createElement("div"); agulha.className = "ma-agulha"; linha.appendChild(agulha);
  // guia de tempo: um fio claro com o tempo, seguindo o mouse na linha (mostra para onde um clique levaria)
  const guia = document.createElement("div"); guia.className = "ma-guia"; guia.innerHTML = "<b></b>"; linha.appendChild(guia);
  linha.addEventListener("pointermove", (e) => { const d = duracao(); if (!d) return; const r = linha.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); guia.style.left = f * 100 + "%"; guia.firstChild.textContent = mmss(f * d); guia.classList.add("on"); });
  linha.addEventListener("pointerleave", () => guia.classList.remove("on"));
  v.addEventListener("ma-marcas", marcar); v.addEventListener("durationchange", marcar); v.addEventListener("loadedmetadata", marcar);
  // arrastando na onda: a agulha segue o mouse na hora e o vídeo busca um ponto de cada vez
  // (pedir outro antes de o quadro chegar cancelava a busca, e a imagem e a agulha andavam aos trancos) (18/12/2026)
  let pedido = null, arrasto = null;
  const buscar = () => { if (pedido == null || v.seeking) return; const t = pedido; pedido = null; v.currentTime = t; };
  v.addEventListener("seeked", buscar);
  const irPara = (t) => { arrasto = pedido = t; buscar(); pintar(); };
  const soltar = () => { if (arrasto == null) return; arrasto = null; if (pedido != null) { v.currentTime = pedido; pedido = null; } pintar(); };
  // o áudio acompanha o arrasto (vídeos da Decupagem): carrega quando o mouse chega na onda
  let som1 = null, somSrc = "", somEm = 0;
  const prepararSom = () => {
    const src = v.currentSrc; if (!v.dataset.maQuadro || !src || src === somSrc || !(duracao() <= 600)) return;
    somSrc = src; som1 = null; maSom(src).then((b) => { if (somSrc === src) som1 = b; });
  };
  const somArrasto = (t) => {
    if (!som1 || v.muted || !v.volume || performance.now() - somEm < 60) return;
    somEm = performance.now(); maCtx.resume();
    const c = maCtx.currentTime, dur = 0.09, g = maCtx.createGain(), f = maCtx.createBufferSource();
    g.gain.setValueAtTime(0, c); g.gain.linearRampToValueAtTime(v.volume, c + 0.01); g.gain.setValueAtTime(v.volume, c + dur - 0.02); g.gain.linearRampToValueAtTime(0, c + dur);
    f.buffer = som1; f.connect(g).connect(maCtx.destination); f.start(c, Math.max(0, Math.min(t, som1.duration - dur)), dur);
  };
  // ---- estado
  const pintar = () => {
    const d = duracao(), est = v.paused ? "0" : "1";
    if (botao.dataset.t !== est) { botao.dataset.t = est; botao.innerHTML = v.paused ? MA_PLAY : MA_PAUSE; }
    const agora = arrasto ?? v.currentTime;
    feito.style.width = d ? (agora / d) * 100 + "%" : "0"; agulha.style.left = d ? Math.min(100, (agora / d) * 100) + "%" : "0";
    // andando pelas setas, o tempo mostra também o quadro dentro do segundo (na onda, um quadro quase não se vê)
    const noQuadro = v.paused && Math.abs(v.currentTime - v.maPassoT) < 0.002;
    tempo.textContent = `${mmss(agora)}${noQuadro ? ` +${Math.floor((v.currentTime % 1) * (v.maFps || 30))}q` : ""} / ${mmss(d)}`;
    if (som) {
      const mu = semAudio ? "x" : v.muted || v.volume === 0 ? "1" : "0";
      if (som.dataset.m !== mu) {
        som.dataset.m = mu; som.innerHTML = mu === "x" ? MA_SEMSOM : mu === "1" ? MA_MUDO : MA_SOM;
        som.title = mu === "x" ? "Este vídeo não tem áudio" : "Tirar ou pôr o som (M)"; som.classList.toggle("sem-audio", mu === "x"); som.setAttribute("aria-disabled", mu === "x" ? "true" : "false");
      }
    }
    if (vel) vel.textContent = maVelTxt(v.playbackRate || 1);
    if (tela) { const fs = document.fullscreenElement === alvo || alvo.classList.contains("ma-cheia") ? "1" : "0"; if (tela.dataset.f !== fs) { tela.dataset.f = fs; tela.innerHTML = fs === "1" ? MA_SAIR : MA_TELA; } }
    desenhar();
  };
  // tocando: repinta a cada quadro (o timeupdate só vem ~4×/s e a onda andaria aos pulos)
  const rodar = () => { cancelAnimationFrame(laco); if (v.paused || !v.isConnected) return; pintar(); laco = requestAnimationFrame(rodar); };
  const alternar = () => { if (v.paused) v.play().catch(() => {}); else v.pause(); };
  const ir = (e) => { const r = linha.getBoundingClientRect(); if (duracao()) irPara(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * duracao()); };
  // tela cheia do sistema; se ele recusar (permissão negada, navegador embutido) ou não responder, o reprodutor cobre a
  // janela inteira (classe ma-cheia, Esc sai)
  const escFalsa = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); sairFalsa(); } };
  // a tela da página pode estar numa camada própria (a barra lateral ficava por cima): na reserva o reprodutor vai para
  // o <body> e volta para o lugar dele (marcador) ao sair
  let marcador = null;
  const sairFalsa = () => {
    alvo.classList.remove("ma-cheia"); document.removeEventListener("keydown", escFalsa, true);
    if (marcador) { const tocava = !v.paused; marcador.replaceWith(alvo); marcador = null; if (tocava && v.paused) v.play().catch(() => {}); }
    pintar();
  };
  const telaCheia = () => {
    if (alvo.classList.contains("ma-cheia")) return sairFalsa();
    if (document.fullscreenElement) return void document.exitFullscreen().catch(() => {});
    let resolveu = false;
    const falsa = () => { if (resolveu || document.fullscreenElement) return; resolveu = true; const tocava = !v.paused; marcador = document.createComment("reprodutor"); alvo.replaceWith(marcador); document.body.appendChild(alvo); if (tocava && v.paused) v.play().catch(() => {}); alvo.classList.add("ma-cheia"); document.addEventListener("keydown", escFalsa, true); pintar(); };
    const p = alvo.requestFullscreen ? alvo.requestFullscreen() : null;
    if (!p) return falsa();
    p.then(() => { resolveu = true; }, falsa); setTimeout(falsa, 700);
  };
  v.onpause = v.ontimeupdate = v.onvolumechange = v.onratechange = pintar;
  v.onplay = () => { pintar(); rodar(); };
  v.onloadedmetadata = () => { pintar(); carregarOnda(); };
  v.onclick = botao.onclick = alternar;
  v.ondblclick = (e) => { e.preventDefault(); telaCheia(); };
  v.oncontextmenu = (e) => e.preventDefault();
  // arrastar a agulha não seleciona os textos em volta; o foco vai para o vídeo, para o espaço tocar em vez de escrever numa caixa (18/12/2026)
  linha.onpointerdown = (e) => { e.preventDefault(); window.getSelection()?.removeAllRanges(); v.tabIndex = -1; v.focus({ preventScroll: true }); linha.setPointerCapture(e.pointerId); if (v.dataset.maQuadro) v.pause(); prepararSom(); maCtx?.resume(); ir(e); };
  linha.onpointermove = (e) => { if (!linha.hasPointerCapture(e.pointerId)) return; ir(e); if (arrasto != null) somArrasto(arrasto); };
  linha.addEventListener("pointerenter", prepararSom);
  linha.addEventListener("lostpointercapture", soltar);
  if (som) som.onclick = () => { if (semAudio) return; v.muted = !(v.muted || v.volume === 0); if (!v.muted && v.volume === 0) v.volume = 1; };
  if (tela) tela.onclick = telaCheia;
  if (vel) vel.onclick = (e) => {
    e.stopPropagation();
    const velho = m.querySelector(".ma-vel-menu"); if (velho) return velho.remove();
    const menu = document.createElement("div"); menu.className = "ma-vel-menu";
    menu.innerHTML = MA_VEL.map((r) => `<button type="button" data-r="${r}" class="${r === (v.playbackRate || 1) ? "on" : ""}">${maVelTxt(r)}</button>`).join("");
    vel.parentElement.appendChild(menu);
    menu.onclick = (ev) => { const b = ev.target.closest("[data-r]"); if (!b) return; v.playbackRate = v.defaultPlaybackRate = +b.dataset.r; menu.remove(); };
    setTimeout(() => document.addEventListener("pointerdown", function fora(ev) { if (!menu.contains(ev.target)) { menu.remove(); document.removeEventListener("pointerdown", fora, true); } }, true));
  };
  alvo.addEventListener("fullscreenchange", pintar); // o evento nasce no elemento que entra/sai da tela cheia
  // a onda só é pedida quando o reprodutor aparece (listas com muitos vídeos não disparam vários ffmpeg de uma vez)
  new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { visivel = true; carregarOnda(); } }).observe(linha);
  // reprodutor estreito (cards da Decupagem, banco): a linha/onda vai para uma fileira própria, em cima dos botões
  const barra = m.querySelector(".ma-barra");
  if (window.ResizeObserver && barra) new ResizeObserver(() => { const w = barra.clientWidth; if (w) barra.classList.toggle("estreita", w < 380); desenhar(); }).observe(barra);
  pintar(); marcar();
  return alternar;
}

// som no arrasto (18/12/2026): o áudio do vídeo aberto na memória, para tocar um pedacinho por onde a agulha passa,
// sem mexer na busca da imagem. Guarda os 4 últimos; arquivo muito grande fica sem som no arrasto
let maCtx = null;
const maSons = new Map();
function maSom(src) {
  if (!maSons.has(src)) {
    maSons.set(src, fetch(src).then((r) => { if (!r.ok || +r.headers.get("content-length") > 2e8) throw new Error("sem som"); return r.arrayBuffer(); })
      .then((b) => (maCtx ||= new AudioContext()).decodeAudioData(b)).catch(() => null));
    if (maSons.size > 4) maSons.delete(maSons.keys().next().value);
  }
  return maSons.get(src);
}

// o mesmo reprodutor num <video> que já está na página: tira os controles do navegador, põe a barra embaixo e, ao
// tocar um, pausa os outros reprodutores da tela
function maTocadorEm(v) {
  if (!v || v.dataset.maRep) return null;
  v.dataset.maRep = "1"; v.removeAttribute("controls");
  if (v.closest(".cn-card, #chat-vis")) v.dataset.maQuadro = "1"; // setas andam quadro a quadro (marcado aqui: na tela cheia reserva ele sai do card)
  const caixa = document.createElement("div"); caixa.className = "ma-rep";
  v.replaceWith(caixa); caixa.appendChild(v); caixa.insertAdjacentHTML("beforeend", maBarra);
  v.addEventListener("play", () => document.querySelectorAll("video[data-ma-rep]").forEach((o) => { if (o !== v && !o.paused) o.pause(); }));
  return maReprodutor(caixa, v, caixa);
}

(() => {
  const SEL = "video[controls]:not([data-nativo])";
  const trocar = (n) => { if (n.nodeType !== 1) return; if (n.matches(SEL)) maTocadorEm(n); else n.querySelectorAll?.(SEL).forEach(maTocadorEm); };
  new MutationObserver((ms) => ms.forEach((m) => {
    if (m.type === "attributes") return trocar(m.target);
    m.addedNodes.forEach(trocar);
  })).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["controls"] });
  // espaço toca/pausa o vídeo (11/12/2026, pedido do editor): o que está sob o mouse; senão o que está tocando; senão o último usado se ainda aparece na tela.
  // Não vale digitando (caixa de texto, lista, campo) nem num botão ou link em foco (o espaço dele é o clique), nem onde outra tecla de espaço já agiu (Revisão).
  let ultimo = null;
  const rep = (el) => el?.closest?.(".ma-rep");
  document.addEventListener("pointerover", (e) => { const r = rep(e.target); if (r) ultimo = r.querySelector("video[data-ma-rep]"); }, true);
  document.addEventListener("play", (e) => { if (e.target?.matches?.("video[data-ma-rep]")) ultimo = e.target; }, true);
  // o vídeo que a tecla atinge: o que está em foco; senão sob o mouse; senão tocando; senão o último usado, se aparece na tela
  const escolher = (a, sel) => {
    const sobre = rep(document.querySelector(".ma-rep:hover"))?.querySelector("video[data-ma-rep]");
    let v = a?.matches?.(sel) ? a : sobre?.matches(sel) ? sobre : [...document.querySelectorAll(sel)].find((x) => !x.paused);
    if (!v && ultimo?.isConnected && ultimo.matches(sel)) { const r = ultimo.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) v = ultimo; }
    return v;
  };
  document.addEventListener("keydown", (e) => {
    if (e.code !== "Space" || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.repeat) return;
    const a = e.target; if (a?.closest?.("input, textarea, select, button, a, summary, [contenteditable], [role=button], [role=textbox]")) return;
    const v = escolher(a, "video[data-ma-rep]");
    if (!v) return;
    e.preventDefault(); if (v.paused) v.play().catch(() => {}); else v.pause();
  });
  // ← → na Decupagem: 1 quadro (Shift: 1 s). Digitando, as setas seguem andando no texto
  document.addEventListener("keydown", (e) => {
    if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
    const a = e.target; if (a?.closest?.("input:not([type=checkbox]), textarea, select, [contenteditable], [role=textbox]")) return;
    const v = escolher(a, document.querySelector("#chat-vis") ? "#chat-vis video[data-ma-quadro]" : "video[data-ma-quadro]"); // material aberto: só ele
    if (!v) return;
    e.preventDefault(); maPasso(v, e.key === "ArrowRight" ? 1 : -1, e.shiftKey);
  });
  // teclas na tela cheia de um reprodutor
  document.addEventListener("keydown", (e) => {
    const fe = document.fullscreenElement || document.querySelector(".ma-rep.ma-cheia"), v = fe?.classList.contains("ma-rep") ? fe.querySelector("video") : null;
    if (!v || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === "Space") { e.preventDefault(); e.stopPropagation(); if (v.paused) v.play().catch(() => {}); else v.pause(); }
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); if (v.dataset.maQuadro) maPasso(v, e.key === "ArrowRight" ? 1 : -1, e.shiftKey); else v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + (e.key === "ArrowRight" ? 5 : -5))); }
    else if (e.key === "m" || e.key === "M") { e.stopPropagation(); v.muted = !v.muted; }
  }, true);
})();
