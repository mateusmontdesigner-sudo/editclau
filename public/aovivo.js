// EditClau - Criado por Mateus Silva, 2026
// Revisão ao vivo: o <hyperframes-player> (vendor/hyperframes, servido pelo EditClau em /hf/player.js) toca o HTML do projeto
// direto, sem render. criarTocadorVivo() devolve um objeto que se comporta como o <video> da revisão (currentTime, duration,
// paused, play/pause, playbackRate, muted, eventos play/pause/seeking/seeked/timeupdate/loadedmetadata/ended), para a revisão
// inteira (notas, timeline, mixer, rabisco) funcionar igual sobre o ao vivo. O elemento de verdade fica em .el.
"use strict";

let __hfTocador = null;
function carregarTocadorHF() {
  if (customElements.get("hyperframes-player")) return Promise.resolve();
  if (!__hfTocador) __hfTocador = new Promise((ok, erro) => {
    const s = document.createElement("script"); s.src = "/hf/player.js?v=0.8.206";
    s.onload = ok; s.onerror = () => { __hfTocador = null; erro(new Error("não carreguei o tocador do HyperFrames")); };
    document.head.appendChild(s);
  });
  return __hfTocador;
}
// tamanho, duração e fps da composição principal (atributos do root do index.html)
async function infoComposicao(id) {
  const html = await (await fetch(`/aovivo/${id}/composition/index.html`, { cache: "no-store" })).text();
  const root = (html.match(/<[a-z]+\b[^>]*data-composition-id="main"[^>]*>/) || html.match(/<[a-z]+\b[^>]*id="root"[^>]*>/) || [""])[0];
  const at = (n, d) => { const m = root.match(new RegExp(`\\s${n}="([^"]*)"`)); return m && !isNaN(+m[1]) ? +m[1] : d; };
  return { w: at("data-width", 1080), h: at("data-height", 1920), dur: at("data-duration", 0), fps: at("data-fps", 30) };
}
function criarTocadorVivo(id, info) {
  const el = document.createElement("hyperframes-player");
  el.className = "pv-vivo";
  el.setAttribute("disable-click-to-play", ""); // o clique na prévia é da revisão (comentar na tela); o tocador não dá play sozinho
  el.setAttribute("src", `/aovivo/${id}/composition/index.html?v=${Date.now()}`);
  const ev = new EventTarget(), disp = (n) => ev.dispatchEvent(new Event(n));
  let pronto = false, parado = true, taxa = 1, acabou = false, pendente = null; // pendente: tempo pedido antes de o tocador ficar pronto
  // olho da linha do tempo: esconde camadas só aqui na tela (opacidade, que não mexe no tempo de nada da composição); a regra
  // de "o que é de qual faixa" é a mesma da timeline e do exportar (faixas-core.js)
  let ocultas = new Set(), recortes = [], olheiro = null, docOlhado = null, marcarEm = 0;
  function marcarOcultas() {
    marcarEm = 0;
    let doc = null; try { doc = el.shadowRoot?.querySelector("iframe")?.contentDocument; } catch {}
    const F = window.faixasCore; if (!doc?.body || !F) return;
    if (!doc.getElementById("ec-oculto-css")) { const st = doc.createElement("style"); st.id = "ec-oculto-css"; st.textContent = ".ec-oculto{opacity:0!important}"; (doc.head || doc.body).appendChild(st); }
    const memo = new Map();
    const no = (e) => {
      if (!e || e === doc.body || e === doc.documentElement) return null;
      let n = memo.get(e); if (n) return n;
      const tag = "<" + e.localName + [...e.attributes].map((a) => ` ${a.name}="${a.value.replace(/"/g, "&quot;")}"`).join("") + ">";
      const texto = [...e.childNodes].filter((x) => x.nodeType === 3).map((x) => x.textContent).join(" ").trim();
      n = { tag, nome: e.localName, texto, pai: no(e.parentElement) }; memo.set(e, n); return n;
    };
    const esconde = (e) => {
      if (/^(script|style|link|meta|audio|br|template)$/.test(e.localName) || e.getAttribute("data-composition-id") === "main" || e.id === "root") return false;
      const marca = F.normFaixa(e.getAttribute("data-faixa"));
      if (marca) return ocultas.has(marca); // elemento com a marca: some com tudo dentro
      const n = no(e); if (!n) return false;
      if (ocultas.has("legendas") && F.tagLegenda(n.tag)) return true;
      if (e.localName === "video") { const src = e.getAttribute("src") || e.querySelector("source")?.getAttribute("src") || ""; return ocultas.has(recortes.includes(src) ? "recortes" : "cortes"); }
      return (!!n.texto || !e.children.length) && ocultas.has(F.faixaEfetiva(n)); // texto ou efeito solto, sem marca
    };
    for (const e of doc.body.querySelectorAll("*")) e.classList.toggle("ec-oculto", ocultas.size > 0 && esconde(e));
    if (docOlhado !== doc) { // a composição cria elementos depois (cenas em outros arquivos, legendas geradas): marca de novo
      olheiro?.disconnect(); docOlhado = doc;
      olheiro = new doc.defaultView.MutationObserver(() => { if (ocultas.size && !marcarEm) marcarEm = setTimeout(marcarOcultas, 120); });
      olheiro.observe(doc.body, { childList: true, subtree: true });
    }
  }
  const vp = {
    __vivo: true,
    esconder(faixas, videosDeRecorte = []) {
      const havia = ocultas.size; ocultas = new Set(faixas); recortes = videosDeRecorte;
      if (ocultas.size || havia) marcarOcultas();
    }, el, videoWidth: info.w, videoHeight: info.h, readyState: 0, seeking: false, preload: "auto", playsInline: true, src: "",
    get currentTime() { return +el.currentTime || 0; },
    set currentTime(t) { acabou = false; if (!pronto) pendente = t; vp.seeking = true; disp("seeking"); try { el.currentTime = t; } catch {} vp.__reviver?.(); requestAnimationFrame(() => requestAnimationFrame(() => { vp.seeking = false; disp("seeked"); })); },
    get duration() { return +el.duration || info.dur || 0; },
    get paused() { return parado; },
    // trecho tocando no lugar (aba Vídeo inteiro): a revisão esconde/mostra o tocador e olha se ele chegou ao fim
    get hidden() { return el.hidden; },
    set hidden(h) { el.hidden = !!h; },
    get ended() { return acabou; },
    play() { if (!parado) return Promise.resolve(); parado = false; acabou = false; vp.__reviver?.(); try { el.play(); } catch {} disp("play"); return Promise.resolve(); },
    pause() { if (parado) return; parado = true; try { el.pause(); } catch {} disp("pause"); },
    get playbackRate() { return taxa; },
    set playbackRate(r) { taxa = r; el.setAttribute("playback-rate", String(r)); disp("ratechange"); },
    get muted() { return el.hasAttribute("muted"); },
    set muted(m) { if (m) el.setAttribute("muted", ""); else el.removeAttribute("muted"); },
    get volume() { return +(el.getAttribute("volume") ?? 1); },
    set volume(v) { el.setAttribute("volume", String(v)); },
    addEventListener: (...a) => ev.addEventListener(...a),
    removeEventListener: (...a) => ev.removeEventListener(...a),
    // o Claude mudou o HTML: recarrega a composição e volta ao mesmo instante
    recarregar(versao) {
      const t = vp.currentTime, tocava = !parado; if (tocava) vp.pause();
      el.addEventListener("ready", () => { vp.currentTime = t; }, { once: true });
      el.setAttribute("src", `/aovivo/${id}/composition/index.html?v=${versao || Date.now()}`);
      // a duração do root também pode ter mudado: atualiza a reserva (usada enquanto o tocador não diz a dele)
      infoComposicao(id).then((i) => { if (i.dur && i.dur !== info.dur) { info.dur = i.dur; disp("durationchange"); } }).catch(() => {});
    },
    remove() { try { el.pause(); } catch {} olheiro?.disconnect(); clearTimeout(marcarEm); el.remove(); },
  };
  el.addEventListener("ready", () => { if (ocultas.size) setTimeout(marcarOcultas, 50); });
  // vídeo que deu erro de decodificação (ex.: WebM com alfa gerado no modo realtime, que falha ao pular para dentro de uma
  // transição) morre e fica com o último quadro parado na tela até recarregar a página. Aqui ele recarrega sozinho e a
  // composição volta ao mesmo instante; no máximo 3 vezes a cada 30 s por elemento, para um arquivo estragado não virar laço.
  // Desistiu num ponto estragado: o elemento fica em `mortos` e volta no próximo pulo ou play (em outro ponto o arquivo toca).
  const tentativas = new WeakMap(), mortos = new Set();
  function reviver() {
    for (const m of mortos) if (m.isConnected) { tentativas.delete(m); m.addEventListener("loadedmetadata", () => { try { el.currentTime = +el.currentTime || 0; } catch {} }, { once: true }); try { m.load(); } catch {} }
    mortos.clear();
  }
  vp.__reviver = reviver;
  el.addEventListener("ready", () => {
    let doc = null; try { doc = el.shadowRoot?.querySelector("iframe")?.contentDocument; } catch {}
    if (!doc || doc.__ecReviver) return; doc.__ecReviver = true;
    doc.addEventListener("error", (e) => {
      const m = e.target; if (!/^(VIDEO|AUDIO)$/.test(m?.tagName || "") || !m.error) return;
      const agora = Date.now(), lista = (tentativas.get(m) || []).filter((x) => agora - x < 30000);
      if (lista.length >= 3) { mortos.add(m); return; } lista.push(agora); tentativas.set(m, lista);
      console.warn("tocador ao vivo: refazendo", m.id || m.currentSrc, "-", m.error.message || m.error.code);
      m.addEventListener("loadedmetadata", () => { try { el.currentTime = +el.currentTime || 0; } catch {} }, { once: true });
      try { m.load(); } catch {}
    }, true); // erro de mídia não sobe: só a captura pega
  });
  el.addEventListener("ready", () => { vp.readyState = 4; if (pendente != null) { const p = pendente; pendente = null; try { el.currentTime = p; } catch {} } if (!pronto) { pronto = true; disp("loadedmetadata"); disp("canplay"); } else disp("durationchange"); }); // recarregado: a duração pode ter mudado (ex.: encerramento novo)
  el.addEventListener("durationchange", () => disp("durationchange"));
  el.addEventListener("timeupdate", () => disp("timeupdate"));
  el.addEventListener("ended", () => { acabou = true; if (!parado) { parado = true; disp("pause"); } disp("ended"); });
  el.addEventListener("error", (e) => console.warn("tocador ao vivo:", e.detail || e));
  return vp;
}
