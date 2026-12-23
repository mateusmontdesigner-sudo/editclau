// EditClau - Criado por Mateus Silva, 2026
// Tela de avaliação do Banco visual (11/12/2026): ocupa a área de trabalho (a barra lateral fica), parecida com a Revisão.
// Palco à esquerda (resultado, referência, lado a lado) e painel de informações à direita. Em vídeo e motion (23/12/2026,
// opção A do editor: igual à Revisão) o painel tem os cartões de nota da Revisão e, no pé, a caixa "Nota em" (Enter marca);
// clicar no quadro parado abre a caixinha presa ao ponto (a do pontos.js) e vira o alfinete-balão na cor do comentário; a
// linha do tempo tem a régua e os marcadores em gota da Revisão. Na arte, clicar no ponto abre a caixinha e vira um alfinete numerado. Rabiscar usa a barra vertical móvel. Cada comentário
// guarda o tempo, o texto, o rabisco e o quadro; "Pedir ajuste ao Claude" entrega todos juntos. O módulo só cuida da tela: o que
// fazer com aprovar, recusar e enviar é do app.js (openRecad), por cfg.onAcao e cfg.onEnviar.
// Rascunho dos comentários fica no navegador (localStorage).
// Em vídeo (13/12/2026): linha do tempo com miniaturas e os marcadores dos comentários, trecho com I e O e, quando há dois
// vídeos, atraso ajustável entre eles e o palco "Sobrepostos" (referência por cima do resultado).
(() => {
  const E = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const tempo = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0").replace(".", ",")}`;
  const icone = (n) => (typeof ic === "function" ? ic(n) : "");
  const atrasoTxt = (s) => `${s > 0 ? "+" : ""}${s.toFixed(2).replace(".", ",")} s`;
  const FPS = 30;
  const aviso = (t) => { if (typeof toast === "function") toast(t); };
  const CORES = [["#ff2d2d", "Vermelho"], ["#ffd400", "Amarelo"], ["#22d3ee", "Ciano"]];
  const FERRAMENTAS = [["caneta", "Caneta"], ["seta", "Seta"], ["circulo", "Elipse"], ["retangulo", "Retângulo"]];
  const JANELA_PIN = 0.4; // no vídeo, o alfinete aparece a até 0,4 s do ponto em que foi marcado

  // traços em coordenadas 0–1 (mesmo formato da Revisão e do visor do Design)
  function desenharTracos(g, lista, w, h) {
    const lw = Math.max(2, Math.min(w, h) * 0.008), k = lw * 4;
    g.save(); g.lineCap = g.lineJoin = "round"; g.lineWidth = lw; g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = lw;
    for (const t of lista) {
      const P = (t.p || []).map(([x, y]) => [x * w, y * h]); if (!P.length) continue;
      const [x0, y0] = P[0], [x1, y1] = P[P.length - 1];
      g.strokeStyle = g.fillStyle = t.cor || "#ff2d2d"; g.beginPath();
      if (t.f === "caneta") { P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (P.length === 1) g.lineTo(x0 + 0.5, y0); g.stroke(); }
      else if (t.f === "retangulo") g.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
      else if (t.f === "circulo") { g.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2 || 1, Math.abs(y1 - y0) / 2 || 1, 0, 0, Math.PI * 2); g.stroke(); }
      else {
        const a = Math.atan2(y1 - y0, x1 - x0), cx = x1 - Math.cos(a) * k * 0.6, cy = y1 - Math.sin(a) * k * 0.6;
        g.moveTo(x0, y0); g.lineTo(cx, cy); g.stroke();
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - k * Math.cos(a - 0.45), y1 - k * Math.sin(a - 0.45)); g.lineTo(x1 - k * Math.cos(a + 0.45), y1 - k * Math.sin(a + 0.45)); g.closePath(); g.fill();
      }
    }
    g.restore();
  }
  // alfinete numerado, igual ao da tela, queimado no quadro que vai para o Claude
  function desenharPin(g, x, y, num, h) {
    const r = Math.max(13, h * 0.024);
    g.save(); g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = r * 0.4;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = "#12b9f2"; g.fill();
    g.shadowBlur = 0; g.lineWidth = Math.max(2, r * 0.16); g.strokeStyle = "#fff"; g.stroke();
    g.fillStyle = "#04101c"; g.font = `800 ${Math.round(r * 1.05)}px Inter, Segoe UI, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(String(num), x, y + r * 0.04); g.restore();
  }

  /* cfg: { id, voltar, tags, titulo, palcos: [{ id, rotulo, itens: [{ tipo: "video"|"imagem", url, leg }] }],
            paineis: [{ id, rotulo, html }], aviso (html no alto dos comentários), acoes: [{ id, rotulo, cls, titulo }],
            enviarRotulo, dicaEnvio, onAcao(id, ctx), onEnviar(notas) → false cancela }
     lateral: true (vídeo e motion) → o comentário é escrito no painel ao lado, como na Revisão; sem isso (arte), a caixinha abre no ponto
     nota: { id, palco, rotulo, t (vídeo) | null, t2 (fim do trecho) | null, x, y (0–1) | null (geral), texto, tracos: [], img (JPEG) | null }  */
  window.abrirAvaliacao = function (cfg) {
    document.querySelector(".av-tela")?.remove();
    const chave = "editclau.aval." + cfg.id, lateral = !!cfg.lateral;
    let notas = []; try { notas = JSON.parse(localStorage.getItem(chave) || "[]"); } catch {}
    notas = notas.filter((n) => n && typeof n === "object").map((n) => ({ ...n, tracos: Array.isArray(n.tracos) ? n.tracos : [], x: typeof n.x === "number" ? n.x : null, y: typeof n.y === "number" ? n.y : null }));
    // cada comentário tem a sua cor, a mesma da Revisão (pontos.js): no alfinete, no marcador da linha do tempo e no cartão
    const temCores = typeof corNota === "function" && typeof indiceCor === "function";
    const corDe = (n) => (temCores ? corNota(n) : "#6e9fdc");
    const proxCor = () => (temCores ? indiceCor(notas) : 0); // dá cor a quem não tem e devolve a posição da próxima
    proxCor();
    const guardar = () => {
      try { localStorage.setItem(chave, JSON.stringify(notas)); }
      catch { try { localStorage.setItem(chave, JSON.stringify(notas.map((n) => ({ ...n, img: null })))); } catch {} }
    };
    const el = document.createElement("div"); el.className = "av-tela" + (lateral ? " av-lateral" : "");
    el.innerHTML = `
      <header class="av-topo">
        <button type="button" class="av-voltar" data-x title="Voltar (Esc)">${icone("voltar")}<span>${E(cfg.voltar || "Voltar")}</span></button>
        <div class="av-tit"><div class="av-tit-l">${cfg.codigo ? `<button type="button" class="av-codigo" data-copiar="${E(cfg.codigo)}" title="Copiar o código">${E(cfg.codigo)}</button>` : ""}<h2 title="${E(cfg.titulo)}">${E(cfg.titulo)}</h2></div><div class="av-tags">${cfg.tags || ""}</div></div>
        <div class="av-acoes">${(cfg.acoes || []).map((a) => `<button type="button" class="${E(a.cls || "")}" data-ac="${E(a.id)}" title="${E(a.titulo || "")}">${a.rotulo}</button>`).join("")}</div>
      </header>
      <div class="av-corpo">
        <section class="av-palco" id="av-palco">
          <div class="av-palco-topo"><span class="seg peq" id="av-pabas"></span><span class="av-dica av-dica-duo" id="av-duo" hidden></span>
            <span class="av-grupo" id="av-sinc" hidden><span class="av-dica">Atraso da referência</span><button type="button" id="av-at-m" title="Referência um quadro antes">−1 q</button><button type="button" id="av-at-z" title="Zerar o atraso">0,00 s</button><button type="button" id="av-at-p" title="Referência um quadro depois">+1 q</button></span>
            <span class="av-grupo" id="av-sobre" hidden><span class="av-dica">Referência por cima</span><input type="range" id="av-op" min="0" max="100" value="50" /><button type="button" id="av-dif" title="Mostra só o que difere: preto é igual">Diferença</button></span></div>
          <div class="av-view" id="av-view"></div>
          <div class="rb-barra av-ferr" id="av-ferr" hidden>
            <div class="rb-grip" id="av-grip" title="Arraste para mover o painel (duplo clique volta ao canto)">⠿</div>
            ${FERRAMENTAS.map(([k, n]) => `<button type="button" class="ico" data-rbf="${k}" title="${n}">${icone(k)}</button>`).join("")}
            <span class="rb-sep"></span>${CORES.map(([c, n]) => `<button type="button" class="rb-cor" data-rbc="${c}" title="${n}"><i style="background:${c}"></i></button>`).join("")}
            <span class="rb-sep"></span><button type="button" class="ico" id="av-desf" title="Desfazer (Ctrl+Z; refazer: Ctrl+Shift+Z)">${icone("desfazer")}</button><button type="button" class="ico" id="av-limp" title="Apagar o rabisco">${icone("lixo")}</button><button type="button" class="ico" id="av-rbx" title="Parar de rabiscar (D ou Esc)">${icone("x")}</button>
          </div>
          <div class="av-lt" id="av-lt" hidden>
            <div class="av-lt-faixa" id="av-lt-faixa" title="Clique ou arraste para ir ao quadro; a roda anda um quadro"><div class="ruler" id="av-lt-regua"></div><canvas id="av-lt-mini"></canvas><div class="av-lt-trecho" id="av-lt-trecho" hidden></div><div id="av-lt-marcas"></div><div class="av-lt-cab" id="av-lt-cab"></div></div>
          </div>
          <div class="av-rodape"><div class="av-pill" id="av-barra">
              <span class="av-grupo" id="av-ctl"><button type="button" class="ico" id="av-play" title="Tocar / pausar (Espaço)">${icone("play")}</button>
                <button type="button" class="ico" id="av-fp" title="Um quadro para trás (←)">${icone("fprev")}</button><button type="button" class="ico" id="av-fn" title="Um quadro para frente (→)">${icone("fnext")}</button>
                <span class="av-tempo" id="av-tempo">0:00,0</span>
                <select id="av-vel" title="Velocidade"><option value="0.25">0,25×</option><option value="0.5">0,5×</option><option value="1" selected>1×</option></select>
                <span class="av-sep"></span><button type="button" class="av-io" id="av-in" title="Começo do trecho (I)">I</button><button type="button" class="av-io" id="av-out" title="Fim do trecho (O)">O</button>
                <span class="av-dica" id="av-tr-txt"></span><button type="button" class="ghost av-io" id="av-tr-x" title="Limpar o trecho" hidden>${ic("fechar")}</button></span>
              <span class="av-flex"></span>
              <button type="button" id="av-rabisco" title="Rabiscar sobre o quadro (D)">${icone("rabisco")}<span>Rabiscar</span></button>
              <span class="av-grupo av-zoom"><button type="button" class="ico" id="av-zm" title="Menos zoom">${icone("zoommenos")}</button><button type="button" id="av-zr" title="Ajustar à tela">100%</button><button type="button" class="ico" id="av-zp" title="Mais zoom (Ctrl + roda do mouse)">${icone("zoommais")}</button></span>
          </div></div>
        </section>
        <aside class="av-painel"><div class="av-painel-topo"><span class="abas larga peq" id="av-tabs"></span></div><div class="av-pcorpo" id="av-pcorpo"></div></aside>
      </div>`;
    document.body.appendChild(el);
    document.documentElement.classList.add("av-aberta"); // a tela de trás não aparece
    const $ = (s) => el.querySelector(s);
    const view = $("#av-view"), palco = $("#av-palco");

    // a tela ocupa a área de trabalho (ao lado da barra lateral); sem ela na página, a janela toda
    function posicionar() {
      const app = document.getElementById("app");
      if (!app) { el.classList.remove("av-embutida"); el.style.left = el.style.width = ""; return; }
      const b = app.getBoundingClientRect();
      el.classList.add("av-embutida"); el.style.left = Math.round(b.left) + "px"; el.style.width = Math.max(360, Math.round(b.width) - 12) + "px";
    }
    const medida = () => { const w = el.offsetWidth; el.classList.toggle("av-estreita", w < 980); el.classList.toggle("av-minima", w < 660); };
    const posicionarEMedir = () => { posicionar(); medida(); };
    posicionarEMedir();
    const obs = typeof ResizeObserver === "function" && document.getElementById("app") ? new ResizeObserver(posicionarEMedir) : null; obs?.observe(document.getElementById("app"));
    const sair = () => fechar();
    window.addEventListener("hashchange", sair);

    // dois vídeos no mesmo palco ganham também o palco "Sobrepostos"
    const palcos = cfg.palcos.flatMap((p) => p.itens.length === 2 && p.itens.every((i) => i.tipo === "video") ? [p, { id: "sobre", rotulo: "Sobrepostos", itens: p.itens, sobre: true }] : [p]);
    let atraso = 0, tr = { a: null, b: null }; // atraso: segundos somados ao tempo do segundo vídeo; tr: trecho marcado
    try { atraso = +localStorage.getItem(chave + ".atraso") || 0; } catch {}

    /* ---------- estado do palco ---------- */
    const rb = { modo: "comentar", ferr: "caneta", cor: CORES[0][0], tracos: [], atual: null, t: null }; // tracos = ainda sem comentário; t = instante do vídeo em que foram feitos
    const noInstante = () => { const m = mestre(); return !m || rb.t == null || Math.abs(m.currentTime - rb.t) < 0.05; };
    let pal = palcos[0], cenas = [], zoom = 1, raf = 0, aberto = true, caixa = null, sel = null, assin = "";
    let pc = null; // caixinha presa ao ponto do quadro (vídeo e motion), como a da Revisão: { el, alvo: { x, y, t }, movida }
    let extra = null; // o vídeo de cima, no palco Sobrepostos
    const videos = () => [...cenas.map((c) => c.m), ...(extra ? [extra] : [])].filter((m) => m.tagName === "VIDEO");
    const mestre = () => videos()[0] || null;
    const unico = () => cenas.length === 1;
    const visivel = (n) => { const m = mestre(); return n.palco === pal.id && (n.t == null || !m || (m.currentTime >= n.t - JANELA_PIN && m.currentTime <= (n.t2 ?? n.t) + JANELA_PIN)); };

    function ajustar() {
      const r = view.getBoundingClientRect(), n = cenas.length, gap = 14;
      const aw = (r.width - 28 - gap * (n - 1)) / n, ah = r.height - 28 - 30;
      for (const c of cenas) {
        const m = c.m, nw = m.videoWidth || m.naturalWidth || 16, nh = m.videoHeight || m.naturalHeight || 9;
        const fit = Math.min(aw / nw, ah / nh) * (n === 1 ? zoom : 1);
        c.q.style.width = Math.max(40, Math.round(nw * fit)) + "px"; c.q.style.height = Math.max(40, Math.round(nh * fit)) + "px";
        c.cv.width = c.q.clientWidth; c.cv.height = c.q.clientHeight;
      }
      $("#av-zr").textContent = Math.round(zoom * 100) + "%"; assin = ""; pintar(); posCaixa();
    }
    function pintar() {
      const c = cenas[0];
      for (const x of cenas) x.cv.getContext("2d").clearRect(0, 0, x.cv.width, x.cv.height);
      if (c && unico()) {
        const g = c.cv.getContext("2d"), dos = notas.filter(visivel).flatMap((n) => n.tracos);
        desenharTracos(g, [...dos, ...(noInstante() ? rb.tracos : []), ...(rb.atual ? [rb.atual] : [])], c.cv.width, c.cv.height);
      }
      for (const x of cenas) { x.cv.style.pointerEvents = unico() ? "auto" : "none"; x.cv.dataset.modo = rb.modo; }
      $("#av-rabisco").classList.toggle("on", rb.modo === "rabiscar");
      $("#av-ferr").hidden = rb.modo !== "rabiscar" || !unico();
      el.querySelectorAll("[data-rbf]").forEach((b) => b.classList.toggle("on", b.dataset.rbf === rb.ferr));
      el.querySelectorAll("[data-rbc]").forEach((b) => b.classList.toggle("on", b.dataset.rbc === rb.cor));
      $("#av-desf").disabled = !feito.length; $("#av-limp").disabled = !rb.tracos.length;
      $("#av-duo").hidden = unico() || rb.modo !== "rabiscar"; $("#av-duo").textContent = "Para rabiscar, abra Resultado ou Referência";
    }
    // alfinetes: um por comentário com ponto, no palco e (no vídeo) no instante dele
    // o alfinete é o balão da Revisão (pontos.js): canto vivo no ponto exato, número e cor do comentário
    function montarPins() {
      view.querySelectorAll(".pt-camada").forEach((p) => p.remove());
      const c = cenas[0]; if (!c || !unico()) return;
      const cam = document.createElement("div"); cam.className = "pt-camada"; c.q.appendChild(cam);
      const pino = (x, y, num, cor, cls) => {
        const b = document.createElement("button"); b.type = "button"; b.className = "pt-pin " + cls; b.textContent = num; b.style.setProperty("--nc", cor);
        if (typeof ladoDoBalao === "function") { const [dx, dy] = ladoDoBalao({ x, y }, c.q.clientWidth, c.q.clientHeight, 28); b.classList.toggle("vx", dx < 0); b.classList.toggle("vy", dy > 0); }
        b.style.left = x * 100 + "%"; b.style.top = y * 100 + "%"; cam.appendChild(b); return b;
      };
      notas.forEach((n, i) => {
        if (n.x == null || n.palco !== pal.id) return;
        const b = pino(n.x, n.y, i + 1, corDe(n), sel === n.id ? "sel" : ""); b.dataset.id = n.id; b.title = n.texto || "Comentário " + (i + 1); b.hidden = !visivel(n);
      });
      const novo = pc ? pc.alvo : caixa?.alvo.novo && caixa.alvo.x != null ? caixa.alvo : null;
      if (novo) pino(novo.x, novo.y, notas.length + 1, corDe({ cor: proxCor() }), "novo");
    }
    const atualizarVisibilidade = () => {
      const a = notas.map((n) => (visivel(n) ? 1 : 0)).join("") + pal.id + noInstante();
      if (a === assin) return; assin = a;
      view.querySelectorAll(".pt-pin[data-id]").forEach((b) => { const n = notas.find((x) => x.id === b.dataset.id); b.hidden = !n || !visivel(n); });
      pintar();
    };
    const limparTracos = () => { rb.tracos = []; rb.atual = null; rb.t = null; pintar(); };
    /* ---------- desfazer e refazer: comentários (salvar, editar, apagar) e traços ---------- */
    const feito = [], refeito = [];
    const retrato = () => { const c = caixa?.alvo.novo ? caixa : null; return { notas: notas.map((n) => ({ ...n })), tracos: rb.tracos.slice(), rt: rb.t, txt: c?.el.querySelector("textarea").value || "", t: c?.alvo.t ?? null, t2: c?.alvo.t2 ?? null }; };
    const marco = (antes = retrato()) => { feito.push(antes); if (feito.length > 40) feito.shift(); refeito.length = 0; };
    function voltarPara(s) {
      if (caixa && !caixa.alvo.novo) fecharCaixa(true);
      notas = s.notas.map((n) => ({ ...n })); rb.tracos = s.tracos.slice(); rb.t = s.rt; rb.atual = null; guardar();
      compositorParado();
      if (lateral && caixa?.alvo.novo) { caixa.el.querySelector("textarea").value = s.txt; Object.assign(caixa.alvo, { t: s.t, t2: s.t2 }); horaDaCaixa(); }
      assin = ""; montarPins(); pintar(); listarNotas();
    }
    const desfazer = () => { if (!feito.length) return; refeito.push(retrato()); voltarPara(feito.pop()); };
    const refazer = () => { if (!refeito.length) return; feito.push(retrato()); voltarPara(refeito.pop()); };

    function montarPalco(p) {
      if (!lateral) fecharCaixa(true);
      fecharPonto();
      pal = p; zoom = 1; cancelAnimationFrame(raf); sel = null; assin = "";
      cenas.forEach((c) => { if (c.m.pause) c.m.pause(); });
      view.innerHTML = ""; cenas = []; extra = null; limparTracos();
      for (const it of p.sobre ? p.itens.slice(0, 1) : p.itens) {
        const fig = document.createElement("figure"); fig.className = "av-cena";
        const media = it.tipo === "video"
          ? `<video src="${E(it.url)}" muted loop playsinline preload="auto"></video>` : `<img src="${E(it.url)}" alt="" draggable="false" />`;
        fig.innerHTML = `<div class="av-quadro">${media}<canvas class="av-rb"></canvas></div>${it.leg && !p.sobre ? `<figcaption>${E(it.leg)}</figcaption>` : ""}`;
        view.appendChild(fig);
        const m = fig.querySelector("video, img"), cv = fig.querySelector("canvas"), q = fig.querySelector(".av-quadro");
        cenas.push({ m, cv, q });
        m.addEventListener(it.tipo === "video" ? "loadedmetadata" : "load", ajustar);
        if (it.tipo === "video") m.addEventListener("loadeddata", () => { try { m.currentTime = 0.04; } catch {} }, { once: true });
        ligarCanvas(cv);
      }
      if (p.sobre) {
        extra = document.createElement("video"); extra.className = "av-cima"; extra.muted = extra.loop = extra.playsInline = true; extra.preload = "auto"; extra.src = p.itens[1].url;
        cenas[0].q.insertBefore(extra, cenas[0].cv); sobreposicao();
      }
      $("#av-sinc").hidden = videos().length < 2; $("#av-sobre").hidden = !p.sobre; pintarAtraso();
      const temVideo = videos().length > 0;
      $("#av-ctl").hidden = !temVideo; $("#av-vel").value = "1";
      el.querySelectorAll("#av-pabas [data-pal]").forEach((b) => b.classList.toggle("on", b.dataset.pal === p.id));
      $("#av-lt").hidden = !temVideo;
      ajustar(); montarPins(); pintarTrecho(); marcarLinha(); miniaturas(); laco();
      if (temVideo) videos().forEach((v) => v.play().catch(() => {}));
    }

    // vídeos do mesmo palco andam juntos: o primeiro manda e os outros seguem se se afastarem
    function laco() {
      cancelAnimationFrame(raf);
      const passo = () => {
        if (!aberto) return;
        const vs = videos(), m = vs[0];
        if (m) {
          const d = m.duration || 0;
          $("#av-lt-cab").style.left = (d ? (m.currentTime / d) * 100 : 0) + "%";
          $("#av-tempo").textContent = `${tempo(m.currentTime)} / ${tempo(d)} · q ${Math.round(m.currentTime * FPS)}`;
          $("#av-play").innerHTML = icone(m.paused ? "play" : "pause");
          // o segundo vídeo anda junto, deslocado pelo atraso
          for (const v of vs.slice(1)) {
            const fim = (v.duration || 1e9) - 0.001, alvo = m.currentTime + atraso, t = Math.max(0, Math.min(fim, alvo)), fora = alvo < 0 || alvo > fim;
            if (!v.seeking && Math.abs(v.currentTime - t) > (m.paused || fora ? 0.012 : 0.1)) { try { v.currentTime = t; } catch {} }
            if (m.paused || fora) { if (!v.paused) v.pause(); } else if (v.paused) v.play().catch(() => {});
          }
          atualizarVisibilidade(); horaDaCaixa();
          // a agulha andou: a caixinha do ponto vazia some; com texto, fica esperando (como na Revisão)
          if (pc && pc.alvo.t != null && Math.abs(m.currentTime - pc.alvo.t) > 0.05 && !pc.el.querySelector("textarea").value.trim()) fecharPonto();
        }
        raf = requestAnimationFrame(passo);
      };
      raf = requestAnimationFrame(passo);
    }
    const ir = (t) => { videos().forEach((v, i) => { try { v.currentTime = Math.max(0, Math.min((v.duration || 1e9) - 0.001, t + (i ? atraso : 0))); } catch {} }); };
    const pausar = () => videos().forEach((v) => v.pause());
    const tocarPausar = () => { const vs = videos(); if (!vs.length) return; if (vs[0].paused) { soltarCaixa(); vs.forEach((v) => v.play().catch(() => {})); } else vs.forEach((v) => v.pause()); };
    const passo = (n) => { const m = mestre(); if (!m) return; pausar(); ir(m.currentTime + n / 30); };

    /* ---------- linha do tempo: miniaturas, marcadores, trecho ---------- */
    const dur = () => mestre()?.duration || 0;
    const agora = () => mestre()?.currentTime ?? null;
    const pct = (t) => Math.min(100, Math.max(0, (t / (dur() || 1)) * 100)) + "%";
    let miniVez = 0, miniAssin = "";
    // um vídeo escondido percorre o do palco e desenha um quadro por casa
    async function miniaturas() {
      const m = mestre(), cv = $("#av-lt-mini"); if (!m) return;
      if (!(m.videoWidth && dur())) return void m.addEventListener("loadeddata", () => { if (mestre() === m) { miniaturas(); marcarLinha(); pintarTrecho(); } }, { once: true });
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
      const n = Math.max(1, Math.ceil(w / Math.max(24, h * (m.videoWidth / m.videoHeight))));
      const a = m.src + "|" + w + "|" + n; if (a === miniAssin) return; miniAssin = a;
      const vez = ++miniVez, g = cv.getContext("2d"), v = document.createElement("video");
      cv.width = w; cv.height = h; v.muted = true; v.preload = "auto"; v.src = m.src;
      const esperar = (ev) => new Promise((ok) => { v.addEventListener(ev, ok, { once: true }); setTimeout(ok, 4000); });
      await esperar("loadeddata");
      for (let i = 0; i < n && aberto && vez === miniVez; i++) {
        const p = esperar("seeked"); v.currentTime = ((i + 0.5) / n) * v.duration || 0; await p;
        if (vez === miniVez) g.drawImage(v, (i * w) / n, 0, w / n + 1, h);
      }
      v.removeAttribute("src"); v.load();
    }
    // régua com os segundos, como a da Revisão: risco grande com o tempo escrito, riscos pequenos entre eles
    function regua() {
      const r = $("#av-lt-regua"), d = dur(), w = r.clientWidth; if (!d || !w) { r.innerHTML = ""; return; }
      const passo = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300].find((s) => (s / d) * w >= 56) || 600, sub = passo / (passo === 2 || passo === 120 ? 4 : 5);
      const lab = (s) => (passo >= 1 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : tempo(s));
      let h = "";
      for (let i = 0, s = 0; s <= d + 1e-6 && i < 2000; i++, s = i * sub) {
        const big = Math.abs(s / passo - Math.round(s / passo)) < 1e-6, p = (s / d) * 100;
        h += `<i class="${big ? "s" : ""}" style="left:${p}%"></i>${big && p < 95 ? `<b style="left:${p}%">${lab(s)}</b>` : ""}`;
      }
      r.innerHTML = h;
    }
    // marcadores em gota, na cor de cada comentário (os de outro palco ficam apagados); vários no mesmo quadro viram "+n";
    // comentário de um trecho ganha também a faixa da cor dele por cima das miniaturas
    function marcarLinha() {
      regua();
      const box = $("#av-lt-marcas"); if (!mestre() || !dur()) { box.innerHTML = ""; return; }
      const grupos = new Map();
      notas.forEach((n, i) => { if (n.t == null) return; const k = Math.round(n.t * FPS); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push([n, i]); });
      box.innerHTML = [...grupos.values()].map((ns) => {
        const [n0, i0] = ns[0], varios = ns.length > 1, com = ns.some(([n]) => n.x != null), outro = ns.every(([n]) => n.palco !== pal.id);
        const dica = ns.map(([n, i]) => `${i + 1}. ${tempo(n.t)}${n.t2 != null ? "–" + tempo(n.t2) : ""} · ${n.texto || "(rabisco)"}`).join("\n");
        return `<span class="mk${com ? " com" : ""}${varios ? " varios" : ""}${outro ? " outro" : ""}${ns.some(([n]) => n.id === sel) ? " ativo" : ""}" data-id="${E(n0.id)}" style="left:${pct(n0.t)};--nc:${corDe(n0)}" title="${E(dica)}">${varios ? "+" + ns.length : com ? i0 + 1 : ""}</span>`;
      }).join("") + notas.filter((n) => n.t != null && n.t2 != null).map((n) => `<span class="av-lt-tr" style="left:${pct(n.t)};width:${pct(n.t2 - n.t)};--nc:${corDe(n)}"></span>`).join("");
    }
    function pintarTrecho() {
      const { a, b } = tr, s = $("#av-lt-trecho"), tem = a != null || b != null;
      s.hidden = !tem || !dur();
      if (tem) { s.style.left = pct(a ?? b); s.style.width = a != null && b != null ? pct(b - a) : "2px"; }
      $("#av-tr-txt").textContent = tem ? `${a != null ? tempo(a) : "…"} – ${b != null ? tempo(b) : "…"}` : "";
      $("#av-tr-x").hidden = !tem; horaDaCaixa();
    }
    function marcar(lado) {
      const t = agora(); if (t == null) return;
      tr[lado] = Math.round(t * 1000) / 1000;
      if (tr.a != null && tr.b != null && tr.b <= tr.a) tr[lado === "a" ? "b" : "a"] = null;
      pintarTrecho();
    }
    // comentário novo: com trecho marcado e o quadro dentro dele, vale o trecho inteiro
    function novoAlvo(x, y) {
      const t = agora(), dentro = t != null && tr.a != null && tr.b != null && t >= tr.a - 0.02 && t <= tr.b + 0.02;
      return { novo: true, x, y, t: dentro ? tr.a : t, t2: dentro ? tr.b : null };
    }
    function ligarLinha() {
      const f = $("#av-lt-faixa");
      let arrastando = false;
      const irX = (e) => { const r = f.getBoundingClientRect(); ir(Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * dur() * FPS) / FPS); };
      f.onpointerdown = (e) => { if (e.button !== 0 || e.target.closest(".mk")) return; arrastando = true; f.setPointerCapture(e.pointerId); soltarCaixa(); pausar(); irX(e); };
      f.onpointermove = (e) => { if (arrastando) irX(e); };
      f.onpointerup = f.onpointercancel = () => { arrastando = false; };
      f.onclick = (e) => { const b = e.target.closest(".mk"), n = b && notas.find((x) => x.id === b.dataset.id); if (n) irPara(n); };
      f.addEventListener("wheel", (e) => { e.preventDefault(); if (e.deltaY || e.deltaX) passo((e.deltaY || e.deltaX) > 0 ? 1 : -1); }, { passive: false });
      $("#av-in").onclick = () => marcar("a"); $("#av-out").onclick = () => marcar("b");
      $("#av-tr-x").onclick = () => { tr = { a: null, b: null }; pintarTrecho(); };
    }

    /* ---------- atraso e sobreposição ---------- */
    function pintarAtraso() { $("#av-at-z").textContent = atrasoTxt(atraso); }
    function mudaAtraso(s) {
      atraso = Math.round(s * FPS) / FPS; pintarAtraso();
      try { localStorage.setItem(chave + ".atraso", atraso); } catch {}
      const t = agora(); if (t != null) { pausar(); ir(t); }
    }
    function sobreposicao() {
      const dif = $("#av-dif").classList.contains("on");
      $("#av-op").disabled = dif;
      if (extra) { extra.style.opacity = dif ? 1 : $("#av-op").value / 100; extra.style.mixBlendMode = dif ? "difference" : "normal"; }
    }

    /* ---------- clique, rabisco e arrastar (pan) no quadro ---------- */
    function ligarCanvas(cv) {
      const pos = (e) => { const r = cv.getBoundingClientRect(), q = (x) => Math.round(Math.min(1, Math.max(0, x)) * 1e4) / 1e4; return [q((e.clientX - r.left) / r.width), q((e.clientY - r.top) / r.height)]; };
      let g = null; // gesto em andamento: { tipo: "pan"|"clique"|"traco", x0, y0, sl, st, moveu }
      cv.onpointerdown = (e) => {
        if (!unico()) return;
        cv.setPointerCapture(e.pointerId);
        if (e.button === 1) { e.preventDefault(); g = { tipo: "pan", x0: e.clientX, y0: e.clientY, sl: view.scrollLeft, st: view.scrollTop }; cv.style.cursor = "grabbing"; return; }
        if (e.button !== 0) return;
        if (rb.modo === "rabiscar") { pausar(); rb.antes = retrato(); if (rb.tracos.length && !noInstante()) limparTracos(); rb.t = agora(); rb.atual = { f: rb.ferr, cor: rb.cor, p: [pos(e)] }; g = { tipo: "traco" }; pintar(); return; }
        g = { tipo: "clique", x0: e.clientX, y0: e.clientY, sl: view.scrollLeft, st: view.scrollTop, moveu: false, p: pos(e), tocando: !!mestre() && !mestre().paused };
      };
      cv.onpointermove = (e) => {
        if (!g) return;
        if (g.tipo === "traco") { if (rb.atual.f === "caneta") rb.atual.p.push(pos(e)); else rb.atual.p[1] = pos(e); pintar(); return; }
        const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
        if (g.tipo === "clique" && Math.hypot(dx, dy) > 5) { g.moveu = true; cv.style.cursor = "grabbing"; }
        if (g.tipo === "pan" || g.moveu) { view.scrollLeft = g.sl - dx; view.scrollTop = g.st - dy; }
      };
      cv.onpointerup = () => {
        if (!g) return; const o = g; g = null; cv.style.cursor = "";
        if (o.tipo === "traco") {
          const t = rb.atual; rb.atual = null;
          if (t && (t.p.length > 1 || t.f === "caneta")) { marco(rb.antes); rb.tracos.push(t); const f = t.p[t.p.length - 1]; pintar(); if (lateral) horaDaCaixa(); else abrirCaixa(novoAlvo(f[0], f[1])); } else pintar();
          return;
        }
        if (o.tipo === "clique" && !o.moveu) {
          pausar();
          if (!lateral) abrirCaixa(novoAlvo(o.p[0], o.p[1]));
          else if (!o.tocando) abrirPonto(o.p[0], o.p[1]); // como na Revisão: com o vídeo tocando, o clique só pausa
        }
      };
      cv.onauxclick = (e) => e.preventDefault();
    }

    /* ---------- caixinha de comentário, presa ao ponto ---------- */
    function posCaixa() {
      posPonto();
      if (!caixa || lateral) return;
      const b = caixa.el, pr = palco.getBoundingClientRect(), bw = b.offsetWidth || 400, bh = b.offsetHeight || 250, a = caixa.alvo, c = cenas[0];
      let ax, ay;
      if (a.x != null && c) { const r = c.q.getBoundingClientRect(); ax = r.left + a.x * r.width - pr.left; ay = r.top + a.y * r.height - pr.top; }
      else { ax = pr.width / 2 - bw / 2 - 18; ay = 90; }
      let l = ax + 22, t = ay - 28;
      if (l + bw > pr.width - 10) l = ax - 22 - bw;
      if (l < 10 && a.x != null) { // não cabe ao lado do ponto: vai para baixo ou para cima dele, sem cobri-lo
        l = ax - bw / 2; t = ay + 26 + bh <= pr.height - 10 ? ay + 26 : ay - 26 - bh;
      }
      b.style.left = Math.max(10, Math.min(pr.width - bw - 10, l)) + "px"; b.style.top = Math.max(52, Math.min(pr.height - bh - 10, t)) + "px";
    }
    // vídeo e motion: a caixa fica sempre no painel, com os atalhos da Revisão; arte: abre no ponto clicado
    function abrirCaixa(alvo, focar = true) {
      fecharCaixa(true);
      const ex = !alvo.novo; sel = ex ? alvo.id : null;
      if (lateral && tabAtual !== "notas") verTab("notas");
      if (lateral && caixa) fecharCaixa(true); // a troca de aba já pôs a caixa parada
      const box = document.createElement("div"); box.className = "av-caixa" + (lateral ? " lateral" : "");
      if (lateral) {
        // a caixa "Nota em" da Revisão: o tempo em destaque, a escrita e, no rodapé, ditar e Marcar (Enter marca)
        const num = ex ? notas.indexOf(alvo) + 1 : 0;
        box.style.setProperty("--nc", ex ? corDe(alvo) : "var(--c1)");
        box.innerHTML = `<h3 class="av-nota-h">${ex ? `<i class="pt-num${alvo.x == null ? " escrita" : ""}">${alvo.x == null ? "" : num}</i>Editando a nota ${num}` : "Nota em"} <span class="tcsmall av-hora"></span></h3>
          <div class="nt-caixa"><textarea data-fixa data-sem-ditado rows="4" placeholder="O que mudar neste quadro…">${ex ? E(alvo.texto) : ""}</textarea></div>
          <div class="av-caixa-b pt-b"><button type="button" class="ghost mini ico pt-mic" data-ditar-caixa title="Ditar o comentário" aria-label="Ditar o comentário">${icone("mic")}</button>${ex ? `<button type="button" class="ghost mini ico" data-cx="apagar" title="Apagar este comentário">${icone("lixo")}</button><span class="av-flex"></span><button type="button" class="ghost" data-cx="cancelar">Fechar</button>` : `<span class="av-flex"></span>`}<button type="button" class="primary" data-cx="salvar" title="Enter marca · Shift+Enter quebra a linha">${ex ? "Salvar" : rot("marcar", "Marcar")}</button></div>
          <div class="av-dica">Clique no quadro para comentar num ponto · botão direito na caixa: atalhos de texto</div>`;
      } else {
        const titulo = ex ? "Editando o comentário" : alvo.x != null ? "Comentário" : "Comentário geral";
        box.innerHTML = `<div class="av-caixa-h"><b>${titulo}</b><span class="av-dica av-hora"></span></div>
          <textarea data-fixa rows="6" placeholder="${alvo.x != null ? "O que ajustar neste ponto?" : "O que ajustar, de modo geral?"}">${ex ? E(alvo.texto) : ""}</textarea>
          <div class="av-dica">Botão direito na caixa: atalhos de texto</div>
          <div class="av-caixa-b">${ex ? `<button type="button" class="ghost ico" data-cx="apagar" title="Apagar este comentário">${icone("lixo")}</button>` : ""}<span class="av-flex"></span><button type="button" class="ghost" data-cx="cancelar">${ex ? "Fechar" : "Cancelar"}</button><button type="button" class="primary" data-cx="salvar" title="Ctrl+Enter">Salvar</button></div>`;
      }
      if (lateral) $("#av-comp").replaceChildren(box); else palco.appendChild(box);
      caixa = { el: box, alvo };
      const ta = box.querySelector("textarea");
      box.onclick = (e) => { const b = e.target.closest("[data-cx]"); if (!b) return; const a = b.dataset.cx; if (a === "salvar") salvar(); else if (a === "cancelar") fecharCaixa(); else if (a === "apagar") { marco(); notas = notas.filter((x) => x !== alvo); guardar(); fecharCaixa(); listarNotas(); pintar(); } };
      // vídeo e motion: Enter marca, como na Revisão (Shift+Enter quebra a linha); arte: Ctrl+Enter
      ta.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing && (lateral ? !e.shiftKey : e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!e.repeat) salvar(); } };
      if (lateral) {
        ta.onfocus = () => pausar();
        // o instante fica preso no primeiro toque de texto, para dar play sem perder o momento comentado
        ta.oninput = () => {
          const a = caixa?.alvo; if (!a?.novo) return;
          if (!ta.value.trim()) a.t = a.t2 = null; else if (a.t == null) { pausar(); const n = novoAlvo(null, null); a.t = n.t; a.t2 = n.t2; }
          horaDaCaixa();
        };
      }
      ta.oncontextmenu = (e) => { if (!e.shiftKey && typeof menuAtalhosNota === "function") menuAtalhosNota(e, ta, rb.cor); }; // Shift: o menu do navegador
      montarPins(); posCaixa(); horaDaCaixa();
      if (focar) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
    }
    // instante que o comentário vai guardar: o do rabisco, o preso no texto ou o de agora
    function quandoDe(a) {
      if (!a.novo) return a;
      if (rb.tracos.length && rb.t != null) return { t: rb.t, t2: null };
      return a.t != null ? a : novoAlvo(a.x, a.y);
    }
    function horaDaCaixa() {
      const h = caixa?.el.querySelector(".av-hora"); if (!h) return;
      const q = quandoDe(caixa.alvo), txt = q.t == null ? "" : tempo(q.t) + (q.t2 != null ? "–" + tempo(q.t2) : "");
      if (h.textContent !== txt) h.textContent = txt;
    }
    // há algo em andamento na caixa? (a do painel fica sempre ali, mesmo vazia)
    const ocupada = () => !!caixa && (!lateral || !caixa.alvo.novo || rb.tracos.length > 0 || !!caixa.el.querySelector("textarea").value.trim());
    function fecharCaixa(mudando) {
      if (!caixa) return;
      caixa.el.remove(); caixa = null; sel = null;
      if (!mudando) { if (lateral) limparTracos(); montarPins(); pintar(); compositorParado(); }
    }
    function compositorParado() {
      if (lateral && !caixa && $("#av-comp")) abrirCaixa({ novo: true, x: null, y: null, t: null, t2: null }, false);
    }
    /* ---------- vídeo e motion: caixinha presa ao ponto clicado, a mesma da Revisão (pontos.js) ---------- */
    // a caixa "Nota em" do painel continua lá, com o que já foi escrito; esta é só para o ponto
    function abrirPonto(x, y) {
      fecharPonto();
      const t = agora();
      const b = document.createElement("div"); b.className = "pt-caixa"; b.style.setProperty("--nc", corDe({ cor: proxCor() }));
      b.innerHTML = `<div class="pt-h" title="Arraste para mover"><i class="pt-num">${notas.length + 1}</i><span class="pt-tc">${t != null ? tempo(t) : ""}</span><button type="button" class="ghost mini ico" data-pt-x title="Fechar (Esc)">${icone("fechar")}</button></div>
        <textarea rows="3" data-fixa data-sem-ditado placeholder="O que mudar aqui…"></textarea>
        <div class="pt-b"><button type="button" class="ghost mini ico pt-mic" data-ditar-caixa title="Ditar o comentário" aria-label="Ditar o comentário">${icone("mic")}</button><button type="button" class="primary" data-pt-ok title="Enter marca · Shift+Enter quebra a linha">Marcar</button></div>`;
      el.appendChild(b); pc = { el: b, alvo: { x, y, t }, movida: null };
      for (const ev of ["pointerdown", "wheel"]) b.addEventListener(ev, (e) => e.stopPropagation()); // não passa para o quadro
      const ta = b.querySelector("textarea");
      ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!e.repeat) salvarPonto(); } });
      ta.oncontextmenu = (e) => { if (!e.shiftKey && typeof menuAtalhosNota === "function") menuAtalhosNota(e, ta, rb.cor); };
      b.onclick = (e) => { if (e.target.closest("[data-pt-ok]")) salvarPonto(); else if (e.target.closest("[data-pt-x]")) fecharPonto(); };
      // a caixinha anda pela alça (o cabeçalho), como na Revisão
      b.querySelector(".pt-h").addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || e.target.closest("button")) return;
        e.preventDefault();
        const h = e.currentTarget, r = b.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
        const mover = (m) => { if (pc) { pc.movida = [m.clientX - dx, m.clientY - dy]; posPonto(); } };
        h.setPointerCapture(e.pointerId); h.addEventListener("pointermove", mover);
        h.addEventListener("lostpointercapture", () => h.removeEventListener("pointermove", mover), { once: true });
      });
      montarPins(); posPonto(); ta.focus({ preventScroll: true });
    }
    // nasce ao lado do ponto, sem tampá-lo, e nunca sai da tela de avaliação
    function posPonto() {
      if (!pc) return;
      const b = pc.el, w = b.offsetWidth, h = b.offsetHeight, lim = el.getBoundingClientRect();
      let x, y;
      if (pc.movida) [x, y] = pc.movida;
      else {
        const c = cenas[0]; if (!c) return;
        const r = c.q.getBoundingClientRect(), px = r.left + pc.alvo.x * r.width, py = r.top + pc.alvo.y * r.height;
        x = px + 36 + w <= lim.right - 8 ? px + 36 : px - 36 - w; y = py - 24;
      }
      b.style.left = Math.max(lim.left + 8, Math.min(lim.right - w - 8, x)) + "px";
      b.style.top = Math.max(lim.top + 8, Math.min(lim.bottom - h - 8, y)) + "px";
    }
    function fecharPonto() { if (!pc) return; pc.el.remove(); pc = null; montarPins(); }
    async function salvarPonto() {
      if (!pc) return;
      const p = pc, ta = p.el.querySelector("textarea"), txt = ta.value.trim();
      if (!txt) return ta.focus();
      if (p.el.querySelector('.pt-mic[data-estado="gravando"], .pt-mic[data-estado="escrevendo"]')) return aviso("Pare o ditado antes de marcar");
      // o quadro guardado é o do momento clicado, mesmo que o vídeo tenha andado
      const m0 = mestre();
      if (m0 && p.alvo.t != null && Math.abs(m0.currentTime - p.alvo.t) > 0.02) {
        pausar(); const ok = new Promise((r) => { m0.addEventListener("seeked", r, { once: true }); setTimeout(r, 1500); }); ir(p.alvo.t); await ok;
        if (pc !== p) return;
      }
      marco();
      const comRabisco = rb.tracos.length > 0 && noInstante(); // rabisco feito neste quadro vai junto com o ponto
      const n = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), palco: pal.id, rotulo: pal.rotulo + (atraso && videos().length > 1 ? ` · referência com atraso de ${atrasoTxt(atraso)}` : ""), t: m0 ? Math.round((p.alvo.t ?? m0.currentTime) * 1000) / 1000 : null, t2: null, x: p.alvo.x, y: p.alvo.y, texto: txt, tracos: comRabisco ? JSON.parse(JSON.stringify(rb.tracos)) : [], img: null, cor: proxCor() };
      n.img = capturar(n);
      notas.push(n); if (comRabisco) { rb.tracos = []; rb.t = null; }
      guardar(); p.el.remove(); pc = null; assin = ""; montarPins(); pintar(); listarNotas(); horaDaCaixa();
    }
    // ao tocar ou navegar: o que já foi escrito no painel não se perde; um comentário aberto para edição fecha
    function soltarCaixa() { if (caixa && (!lateral || !caixa.alvo.novo)) fecharCaixa(); }
    async function salvar() {
      if (!caixa) return; const a = caixa.alvo, txt = caixa.el.querySelector("textarea").value.trim(), q = quandoDe(a);
      if (a.novo && !txt && !rb.tracos.length) return aviso("Escreva o comentário");
      // o quadro guardado é o do momento comentado, mesmo que o vídeo tenha andado
      const m0 = mestre();
      if (a.novo && m0 && q.t != null && Math.abs(m0.currentTime - q.t) > 0.02) {
        pausar(); const ok = new Promise((r) => { m0.addEventListener("seeked", r, { once: true }); setTimeout(r, 1500); }); ir(q.t); await ok;
        if (caixa?.alvo !== a) return;
      }
      marco();
      if (a.novo) {
        const m = mestre(), n = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), palco: pal.id, rotulo: pal.rotulo + (atraso && videos().length > 1 ? ` · referência com atraso de ${atrasoTxt(atraso)}` : ""), t: m ? Math.round((q.t ?? m.currentTime) * 1000) / 1000 : null, t2: q.t2 ?? null, x: a.x, y: a.y, texto: txt, tracos: JSON.parse(JSON.stringify(rb.tracos)), img: null, cor: proxCor() };
        n.img = m || n.x != null || n.tracos.length ? capturar(n) : null;
        notas.push(n); rb.tracos = []; rb.t = null;
      } else a.texto = txt;
      guardar(); caixa.el.remove(); caixa = null; sel = null; assin = ""; montarPins(); pintar(); compositorParado(); listarNotas();
    }

    // quadro atual em JPEG, com o alfinete e o rabisco do comentário queimados: é o que o Claude abre
    function capturar(n) {
      try {
        const ms = cenas.map((c) => c.m), nat = (m) => [m.videoWidth || m.naturalWidth || 0, m.videoHeight || m.naturalHeight || 0];
        if (ms.some((m) => !nat(m)[0])) return null;
        const H = ms.length === 1 ? nat(ms[0])[1] : Math.min(720, Math.max(...ms.map((m) => nat(m)[1])));
        const ws = ms.map((m) => Math.round(nat(m)[0] * (H / nat(m)[1]))), gap = ms.length > 1 ? 8 : 0;
        const W = ws.reduce((a, b) => a + b, 0) + gap * (ms.length - 1), k = Math.min(1, 1500 / W, 1500 / H);
        const cv = document.createElement("canvas"); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
        const g = cv.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, cv.width, cv.height);
        let x = 0; ms.forEach((m, i) => { g.drawImage(m, Math.round(x * k), 0, Math.round(ws[i] * k), cv.height); x += ws[i] + gap; });
        if (extra && extra.videoWidth) { g.save(); const dif = extra.style.mixBlendMode === "difference"; g.globalAlpha = +extra.style.opacity; if (dif) g.globalCompositeOperation = "difference"; const k2 = Math.min(cv.width / extra.videoWidth, cv.height / extra.videoHeight), w2 = extra.videoWidth * k2, h2 = extra.videoHeight * k2; g.drawImage(extra, (cv.width - w2) / 2, (cv.height - h2) / 2, w2, h2); g.restore(); }
        if (ms.length === 1 && n) {
          if (n.tracos?.length) desenharTracos(g, n.tracos, cv.width, cv.height);
          const num = (notas.indexOf(n) + 1) || notas.length + 1;
          // o mesmo alfinete-balão da Revisão, na cor do comentário (sem o pontos.js, o círculo antigo)
          if (n.x != null) typeof desenharPinos === "function" ? desenharPinos(g, [{ x: n.x, y: n.y, num, cor: corDe(n) }], cv.width, cv.height, desenharTracos) : desenharPin(g, n.x * cv.width, n.y * cv.height, num, cv.height);
        }
        return cv.toDataURL("image/jpeg", 0.86);
      } catch { return null; }
    }

    /* ---------- abas do palco ---------- */
    $("#av-pabas").innerHTML = palcos.map((p) => `<button type="button" data-pal="${E(p.id)}">${E(p.rotulo)}</button>`).join("");
    $("#av-pabas").onclick = (e) => { const b = e.target.closest("[data-pal]"); if (b) montarPalco(palcos.find((p) => p.id === b.dataset.pal)); };
    if (palcos.length < 2) $("#av-pabas").hidden = true;

    /* ---------- painel: comentários + abas de informação ---------- */
    const tabs = [{ id: "notas", rotulo: "Comentários" }, ...(cfg.paineis || [])];
    let tabAtual = "notas";
    function montarTabs() {
      $("#av-tabs").innerHTML = tabs.map((t) => `<button type="button" data-tab="${E(t.id)}" class="${t.id === tabAtual ? "on" : ""}">${E(t.rotulo)}${t.id === "notas" && notas.length ? ` <span class="av-n">${notas.length}</span>` : ""}</button>`).join("");
    }
    function verTab(id) {
      tabAtual = id; montarTabs(); const c = $("#av-pcorpo");
      if (id === "notas") return montarNotas();
      c.innerHTML = `<div class="av-info">${cfg.paineis.find((t) => t.id === id)?.html || ""}</div>`;
    }
    $("#av-tabs").onclick = (e) => { const b = e.target.closest("[data-tab]"); if (b) verTab(b.dataset.tab); };

    function montarNotas() {
      // vídeo e motion: escrever à esquerda, o histórico dos salvos à direita
      const aviso_ = cfg.aviso ? avisoUi("info", "", cfg.aviso) : "";
      const lista = `<div class="av-lista" id="av-lista"></div>
        <div class="av-envio"><button type="button" ${lateral ? "hidden " : ""}class="av-geral" id="av-geral" title="Um comentário que não aponta para um ponto (G)">${icone("novo")}<span>Comentário geral</span></button>
          <button type="button" class="primary" id="av-env"></button><span class="av-dica">${cfg.dicaEnvio || ""}</span></div>`;
      // vídeo e motion, como a Revisão: as notas em cima, "Pedir ajuste" logo abaixo e a caixa "Nota em" no pé do painel
      $("#av-pcorpo").innerHTML = aviso_ + (lateral ? `<div class="av-col">${lista}<div class="av-nota" id="av-comp"></div></div>` : lista);
      if (lateral) { if (caixa) { $("#av-comp").appendChild(caixa.el); horaDaCaixa(); } else compositorParado(); }
      listarNotas();
      $("#av-geral").onclick = () => { pausar(); abrirCaixa(novoAlvo(null, null)); };
      $("#av-env").onclick = enviar;
    }
    function listarNotas() {
      montarTabs(); montarPins(); marcarLinha();
      if (!$("#av-env")) return;
      $("#av-env").disabled = !notas.length;
      $("#av-env").textContent = notas.length ? `${cfg.enviarRotulo || "Enviar ao Claude"} (${notas.length})` : (cfg.enviarRotulo || "Enviar ao Claude");
      const l = $("#av-lista"); if (!l) return;
      // o cartão de nota da Revisão (.note): quadro, número na cor do comentário, tempo, texto e as ações embaixo
      const variosPalcos = palcos.length > 1;
      l.innerHTML = notas.length ? notas.map((n, i) => `<div class="note${sel === n.id ? " sel" : ""}" data-id="${E(n.id)}" style="--nc:${corDe(n)}">
          ${n.img ? `<img src="${n.img}" data-ver alt="" title="Ampliar o quadro" />` : `<div></div>`}
          <div>
            <div class="t">${n.x != null ? `<i class="pt-num">${i + 1}</i>` : `<i class="pt-num escrita" title="Nota escrita (sem ponto no quadro)"></i>`}${n.t != null ? `<a class="tcsmall" data-go title="Ir a este quadro">${tempo(n.t)}${n.t2 != null ? "–" + tempo(n.t2) : ""}</a>` : n.x == null && !lateral ? `<span class="av-dica">geral</span>` : ""}${variosPalcos ? `<span class="chip">${E(n.rotulo)}</span>` : ""}</div>
            <div class="txt">${n.texto ? E(n.texto) : "<i>(vale o rabisco)</i>"}</div>
            ${n.tracos.length ? `<div class="nf-chips"><span class="chip mc">${icone("rabisco")} rabisco</span></div>` : ""}
          </div>
          <div class="na"><button type="button" class="ico" data-edit title="Editar o texto">${icone("editar")}</button><button type="button" class="ico" data-del title="Apagar (Ctrl+Z desfaz)">${icone("lixo")}</button></div></div>`).join("")
        : lateral ? vazioUi("chat", "Nenhuma nota ainda", "Pare o vídeo e clique no ponto que quer mudar, ou escreva a nota abaixo.", "", "solto") : vazioUi("chat", "Comente direto na arte", `Clique no ponto que quer mudar e escreva na caixinha. Para circular ou apontar, use <b>Rabiscar</b>: ao soltar o traço a caixinha abre ali mesmo. No vídeo, pause no quadro certo antes.`, "", "solto");
    }
    $("#av-pcorpo").addEventListener("click", (e) => {
      const nt = e.target.closest(".note"); if (!nt) return;
      const n = notas.find((x) => x.id === nt.dataset.id); if (!n) return;
      if (e.target.closest("[data-del]")) { marco(); notas = notas.filter((x) => x !== n); guardar(); if (caixa?.alvo === n) fecharCaixa(); assin = ""; listarNotas(); pintar(); return; }
      if (e.target.closest("[data-ver]")) return ampliar(n.img);
      irPara(n);
    });
    function irPara(n) {
      const p = palcos.find((x) => x.id === n.palco); if (p && p !== pal) montarPalco(p);
      const go = () => { pausar(); if (n.t != null) ir(n.t); setTimeout(() => { assin = ""; abrirCaixa(n); listarNotas(); }, 120); };
      videos().length && videos()[0].readyState > 0 ? go() : setTimeout(go, 500);
    }
    async function enviar() {
      const b = $("#av-env"); if (!notas.length) return; b.disabled = true;
      try {
        const r = await cfg.onEnviar(notas.map((n) => ({ ...n })));
        if (r === false) { b.disabled = false; return; }
        notas = []; guardar(); fechar();
      } catch (er) { b.disabled = false; aviso(er.message || String(er)); }
    }
    function ampliar(src) {
      const o = document.createElement("div"); o.className = "av-amplia"; o.innerHTML = `<img src="${src}" alt="" />`;
      o.onclick = () => o.remove(); el.appendChild(o);
    }

    /* ---------- controles, atalhos, fechar ---------- */
    const modo = (m) => { rb.modo = m; if (m === "rabiscar") { pausar(); if (!lateral) fecharCaixa(); } pintar(); montarPins(); };
    const alternar = () => modo(rb.modo === "rabiscar" ? "comentar" : "rabiscar");
    $("#av-rabisco").onclick = (e) => { e.currentTarget.blur(); alternar(); };
    $("#av-rbx").onclick = () => modo("comentar");
    $("#av-ferr").addEventListener("click", (e) => {
      const f = e.target.closest("[data-rbf]"); if (f) { rb.ferr = f.dataset.rbf; pintar(); return; }
      const c = e.target.closest("[data-rbc]"); if (c) { rb.cor = c.dataset.rbc; pintar(); }
    });
    // barra de rabisco vertical, móvel dentro do palco (alça ⠿; duplo clique volta ao canto); a posição fica guardada
    (() => {
      const b = $("#av-ferr"), g = $("#av-grip"), K = "editclau.avalbarra";
      try { const s = JSON.parse(localStorage.getItem(K) || "null"); if (s) { b.style.left = s.l + "px"; b.style.top = s.t + "px"; } } catch {}
      g.addEventListener("pointerdown", (e) => {
        e.preventDefault(); g.setPointerCapture(e.pointerId);
        const p = palco.getBoundingClientRect(), r = b.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
        g.onpointermove = (m) => {
          b.style.left = Math.max(0, Math.min(p.width - r.width, m.clientX - p.left - ox)) + "px";
          b.style.top = Math.max(0, Math.min(p.height - r.height, m.clientY - p.top - oy)) + "px";
        };
        g.onpointerup = () => { g.onpointermove = g.onpointerup = null; try { localStorage.setItem(K, JSON.stringify({ l: parseFloat(b.style.left), t: parseFloat(b.style.top) })); } catch {} };
      });
      g.addEventListener("dblclick", () => { b.style.left = b.style.top = ""; try { localStorage.removeItem(K); } catch {} });
    })();
    $("#av-desf").onclick = desfazer;
    $("#av-limp").onclick = () => { marco(); limparTracos(); horaDaCaixa(); };
    const mudaZoom = (z) => { zoom = Math.min(8, Math.max(0.5, z)); ajustar(); };
    $("#av-zm").onclick = () => mudaZoom(zoom / 1.25); $("#av-zp").onclick = () => mudaZoom(zoom * 1.25); $("#av-zr").onclick = () => mudaZoom(1);
    // Ctrl + roda (ou pinça do touchpad): zoom no ponto sob o mouse
    view.addEventListener("wheel", (e) => {
      if (!(e.ctrlKey || e.metaKey) || !unico()) return;
      e.preventDefault();
      const q = cenas[0].q, r = q.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
      mudaZoom(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
      const r2 = q.getBoundingClientRect();
      view.scrollLeft += r2.left + fx * r2.width - e.clientX; view.scrollTop += r2.top + fy * r2.height - e.clientY; posCaixa();
    }, { passive: false });
    view.addEventListener("scroll", posCaixa);
    // a roda não passa para a tela de trás: só rola o que ainda tem para onde rolar aqui dentro
    el.addEventListener("wheel", (e) => {
      const lado = Math.abs(e.deltaX) > Math.abs(e.deltaY), d = lado ? e.deltaX : e.deltaY;
      for (let n = e.target; n && n !== el; n = n.parentElement) {
        const sobra = lado ? n.scrollWidth - n.clientWidth : n.scrollHeight - n.clientHeight, pos = lado ? n.scrollLeft : n.scrollTop;
        if (sobra > 1 && (d > 0 ? pos < sobra - 1 : pos > 0) && /auto|scroll/.test(getComputedStyle(n)[lado ? "overflowX" : "overflowY"])) return;
        if (n.tagName === "TEXTAREA" && sobra > 1 && (d > 0 ? pos < sobra - 1 : pos > 0)) return;
      }
      e.preventDefault();
    }, { passive: false });
    view.addEventListener("click", (e) => { const p = e.target.closest(".pt-pin[data-id]"); if (!p) return; e.stopPropagation(); const n = notas.find((x) => x.id === p.dataset.id); if (n) { pausar(); if (n.t != null) ir(n.t); abrirCaixa(n); listarNotas(); } });
    $("#av-play").onclick = tocarPausar; $("#av-fp").onclick = () => passo(-1); $("#av-fn").onclick = () => passo(1);
    ligarLinha();
    $("#av-at-m").onclick = () => mudaAtraso(atraso - 1 / FPS); $("#av-at-p").onclick = () => mudaAtraso(atraso + 1 / FPS); $("#av-at-z").onclick = () => mudaAtraso(0);
    $("#av-op").oninput = sobreposicao; $("#av-dif").onclick = () => { $("#av-dif").classList.toggle("on"); sobreposicao(); };
    $("#av-vel").onchange = (e) => videos().forEach((v) => (v.playbackRate = +e.target.value));
    let miniTimer = 0;
    const vro = typeof ResizeObserver === "function" ? new ResizeObserver(() => { ajustar(); regua(); clearTimeout(miniTimer); miniTimer = setTimeout(miniaturas, 300); }) : null; vro?.observe(view);

    const tecla = (e) => {
      // o que se digita no chat do Claude, ao lado, é dele: nem o Esc nem os atalhos da avaliação pegam
      if (e.target.closest?.("#chat-painel, #chat-hist, #chat-vis, .ch-menu")) return;
      const campo = e.target.closest?.("textarea, input[type=text], input:not([type]), select");
      if (e.key === "Escape") {
        if (document.querySelector("#chat-hist:not([hidden])")) return; // histórico do chat aberto: o Esc fecha só ele
        e.stopPropagation();
        const a = el.querySelector(".av-amplia"); if (a) a.remove(); else if (document.querySelector(".modal")) return; else if (pc) fecharPonto(); else if (rb.modo === "rabiscar") modo("comentar"); else if (ocupada()) fecharCaixa(); else fechar();
        return;
      }
      if (document.querySelector(".modal")) return;
      const z = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase(), volta = z === "z" && !e.shiftKey, vai = (z === "z" && e.shiftKey) || z === "y";
      // com texto escrito, o Ctrl+Z é o da própria caixa; vazia (ou fora dela), desfaz a última ação
      if ((volta || vai) && (!campo || (campo.tagName === "TEXTAREA" && !campo.value && (volta ? feito : refeito).length))) { e.preventDefault(); e.stopPropagation(); (volta ? desfazer : refazer)(); return; }
      if (campo) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase(); let usou = true;
      if (k === " ") { if (document.activeElement?.tagName === "BUTTON") document.activeElement.blur(); tocarPausar(); }
      else if (k === "arrowleft") e.shiftKey ? (pausar(), ir((mestre()?.currentTime || 0) - 1)) : passo(-1);
      else if (k === "arrowright") e.shiftKey ? (pausar(), ir((mestre()?.currentTime || 0) + 1)) : passo(1);
      else if ((k === "i" || k === "o") && mestre()) marcar(k === "i" ? "a" : "b");
      else if (k === "d") alternar();
      else if (k === "g") { verTab("notas"); if (lateral) el.querySelector("#av-comp textarea")?.focus(); else $("#av-geral")?.click(); }
      else usou = false;
      if (usou) { e.preventDefault(); e.stopPropagation(); }
    };
    document.addEventListener("keydown", tecla, true);

    function fechar() {
      if (!aberto) return; aberto = false; obs?.disconnect(); vro?.disconnect(); window.removeEventListener("hashchange", sair);
      cancelAnimationFrame(raf); document.removeEventListener("keydown", tecla, true); videos().forEach((v) => v.pause()); el.remove(); document.documentElement.classList.remove("av-aberta");
    }
    el.addEventListener("click", async (e) => {
      if (e.target.closest("[data-x]")) return fechar();
      const cp = e.target.closest("[data-copiar]"); if (cp) return void navigator.clipboard?.writeText(cp.dataset.copiar).then(() => aviso(`${cp.dataset.copiar} copiado`));
      const ir2 = e.target.closest("[data-ir]"); if (ir2) return verTab(ir2.dataset.ir);
      const a = e.target.closest("[data-ac]"); if (!a) return;
      a.disabled = true;
      try { await cfg.onAcao(a.dataset.ac, { fechar, notas: () => notas, limparRascunho: () => { notas = []; guardar(); } }); } finally { if (el.isConnected) a.disabled = false; }
    });

    montarTabs(); montarPalco(palcos[0]); verTab("notas");
    return { fechar, pendente: () => notas.length > 0 || rb.tracos.length > 0 || [...el.querySelectorAll(".av-caixa textarea, .pt-caixa textarea")].some((t) => t.value.trim()) };
  };
})();
