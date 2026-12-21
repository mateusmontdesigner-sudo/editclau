// EditClau - Criado por Mateus Silva, 2026
// Qualquer vídeo, áudio ou imagem abre na tela (17/12/2026, pedido do editor). Vale em todas as telas, sem cada uma saber:
// quando um <video>, <audio> ou <img> deste servidor não abre (ou o vídeo abre sem imagem), este script pede ao servidor uma
// cópia que o navegador toca (GET /api/tocavel?u=<url>, ver tocavel.js da raiz), mostra o andamento em cima e troca o src.
// Vídeo de miniatura (sem controles) ganha só um quadro como poster: não converte o vídeo inteiro por aparecer numa lista.
// Se não der para converter, o erro é devolvido para a tela, que mostra o aviso dela de sempre.
(() => {
  const IMG_FORA = /\.(tiff?|heic|heif|psd|psb|tga|exr|dpx|jxl|jp2|ai|eps)(?:$|[?&#])/i;
  const SO_AUDIO = /\.(mp3|wav|m4a|aac|ogg|oga|flac|aiff?|aifc|opus|wma|amr|ac3|caf|mka)(?:$|[?&#])/i;
  const srcDe = (el) => el.currentSrc || el.getAttribute("src") || "";
  const daqui = (s) => {
    try { const u = new URL(s, location.href); return u.origin === location.origin && !u.pathname.startsWith("/api/tocavel") && !u.pathname.startsWith("/static/") ? u.pathname + u.search : null; } catch { return null; }
  };
  const decod = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
  const ehPlayer = (el) => el.tagName === "AUDIO" || el.controls || !!el.dataset.maRep || !!el.closest?.("#chat-vis");
  const emCurso = new WeakMap(); // elemento -> src que está sendo tratado

  function aviso(el) {
    const d = document.createElement("div");
    d.setAttribute("role", "status");
    d.style.cssText = "position:fixed;z-index:100002;pointer-events:none;transform:translate(-50%,-50%);padding:8px 14px;border-radius:var(--rg);background:rgba(12,16,24,.88);color:#fff;font:500 12.5px/1.35 system-ui,sans-serif;text-align:center;max-width:280px;white-space:pre-line;display:none";
    document.body.appendChild(d);
    return {
      mostrar(txt) {
        const r = el.getBoundingClientRect();
        if (!el.isConnected || !r.width) { d.style.display = "none"; return; }
        d.textContent = txt; d.style.display = "block";
        d.style.left = r.left + r.width / 2 + "px"; d.style.top = r.top + r.height / 2 + "px";
      },
      tirar() { d.remove(); },
    };
  }
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  async function resolver(el, src, u, modo) {
    let av = null, detached = !el.isConnected;
    try {
      for (;;) {
        if (srcDe(el) !== src || (!detached && !el.isConnected)) return "saiu";
        const r = await fetch(`/api/tocavel?modo=${modo}&u=${encodeURIComponent(u)}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
        if (srcDe(el) !== src) return "saiu";
        if (!r || r.estado === "nao" || r.estado === "erro") return "nao";
        if (r.estado === "pronto") return r.url;
        if (modo === "tocar" && !detached) {
          av ||= aviso(el);
          av.mostrar(SO_AUDIO.test(decod(u)) ? "Preparando o áudio para tocar…" : "Preparando para tocar aqui… " + (r.pct ? r.pct + "%" : "") + "\nArquivo pesado leva um pouco.");
        }
        await espera(700);
      }
    } finally { av?.tirar(); }
  }
  function devolverErro(el, src) { el.__tocavelNao = src; el.dispatchEvent(new Event("error")); }

  // devolve true se assumiu o caso (quem chamou segura o evento de erro)
  function tratar(el, semImagem) {
    const src = srcDe(el), u = src && daqui(src);
    if (!u || el.__tocavelNao === src) return false;
    if (emCurso.get(el) === src) return true;
    const img = el instanceof HTMLImageElement;
    let modo;
    if (img) { if (!IMG_FORA.test(decod(u)) && !u.startsWith("/api/chat/midia/")) return false; modo = "imagem"; }
    else {
      if (semImagem && SO_AUDIO.test(decod(u))) return false;
      if (!semImagem && el.error && el.error.code < 3) return false; // cancelado ou rede: não é formato
      modo = ehPlayer(el) ? "tocar" : "quadro";
    }
    emCurso.set(el, src);
    const tocava = !img && (el.autoplay || !el.paused);
    resolver(el, src, u, modo).then((r) => {
      if (emCurso.get(el) === src) emCurso.delete(el);
      if (r === "saiu") return;
      if (r === "nao") { if (semImagem) { el.__tocavelNao = src; return; } return devolverErro(el, src); }
      if (modo === "quadro") { el.poster = r; return; }
      el.src = r;
      if (!img) { el.load(); if (tocava) el.play().catch(() => {}); }
    });
    return true;
  }

  document.addEventListener("error", (e) => {
    const el = e.target;
    if (!(el instanceof HTMLMediaElement || el instanceof HTMLImageElement)) return;
    if (tratar(el, false)) e.stopImmediatePropagation();
  }, true);
  // ProRes e parecidos às vezes "abrem" só com o som
  document.addEventListener("loadedmetadata", (e) => {
    const el = e.target;
    if (el instanceof HTMLVideoElement && !el.videoWidth) tratar(el, true);
  }, true);
  // new Audio() fora da página (Banco de áudio): o erro dele não passa pelo document
  const play0 = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!this.isConnected) {
      if (!this.__tocavelOuve) { this.__tocavelOuve = true; this.addEventListener("error", () => tratar(this, false)); }
      if (this.error) tratar(this, false);
    }
    return play0.apply(this, arguments);
  };
})();
