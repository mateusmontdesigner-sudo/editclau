// EditClau - Criado por Mateus Silva, 2026
// pontos.js — comentar direto na tela da revisão (14/12/2026): clique no quadro parado abre a caixinha no ponto; arrastar
// marca uma área ou uma seta. Cada comentário é uma nota comum do REVISAO.json com "ponto" {num, x, y, forma?, x2?, y2?}
// (0 a 1 do quadro). Aqui fica só a tela (gesto, caixinha, alfinetes); quem grava é a revisão (app.js).
"use strict";

// cada comentário tem a sua cor (n.cor = posição nesta paleta), a mesma no marcador, no balão, na área ou seta e no cartão.
// Tons médios e claros, pouco saturados (aparecem sem gritar), sem rosa forte, vermelho ou amarelo vivo (vermelho é o Rabiscar); o texto por cima é sempre escuro
const NOTA_CORES = ["#6e9fdc", "#8cbd74", "#b48ac9", "#4bb8ae", "#d0a671", "#9396e0", "#98a9c2"], NOTA_TINTA = "#141416";
const corNota = (n) => NOTA_CORES[(n?.cor || 0) % NOTA_CORES.length];
// dá cor a quem não tem (notas antigas: na ordem em que foram criadas) e devolve a posição da próxima
function indiceCor(notas) {
  let prox = 1 + Math.max(-1, ...(notas || []).map((n) => n.cor ?? -1));
  for (const n of (notas || []).filter((x) => x.cor == null).sort((a, b) => String(a.criada || "").localeCompare(String(b.criada || "")))) n.cor = prox++;
  return prox;
}
// marcador com vários comentários: fundo repartido nas cores de cada um (até 4)
function fundoNotas(cores) {
  const c = cores.slice(0, 4);
  return c.length < 2 ? c[0] : `linear-gradient(90deg, ${c.map((x, i) => `${x} ${(i * 100) / c.length}% ${((i + 1) * 100) / c.length}%`).join(", ")})`;
}
// fino: fração da grossura do traço do Rabiscar
const pontoTracos = (p) => (p.forma ? [{ f: p.forma === "area" ? "retangulo" : "seta", cor: p.cor || NOTA_CORES[0], fino: 0.5, p: [[p.x, p.y], [p.x2, p.y2]] }] : []);

// o alfinete é um balão de comentário: o canto vivo é o ponto exato. Na seta o balão fica do lado contrário à ponta, e perto
// da borda vira para dentro do quadro. d = diâmetro; devolve para que lado o balão sai do ponto: [1|-1 (direita|esquerda), -1|1 (cima|baixo)]
function ladoDoBalao(p, w, h, d) {
  let dx = p.forma === "seta" && p.x2 >= p.x ? -1 : 1, dy = p.forma === "seta" && p.y2 < p.y ? 1 : -1;
  if (dx > 0 ? p.x * w + d > w : p.x * w - d < 0) dx = -dx;
  if (dy < 0 ? p.y * h - d < 0 : p.y * h + d > h) dy = -dy;
  return [dx, dy];
}
// alfinetes numerados desenhados sobre o quadro (miniatura do histórico e imagem que vai para o Claude)
function desenharPinos(g, pontos, w, h, desenharTracos) {
  const r = Math.max(8, Math.min(w, h) * 0.032);
  const formas = pontos.flatMap(pontoTracos);
  if (formas.length) desenharTracos(g, formas, w, h);
  g.save(); g.textAlign = "center"; g.textBaseline = "middle"; g.font = `800 ${Math.round(r * 1.15)}px Inter, system-ui, sans-serif`;
  for (const p of pontos) {
    const x = p.x * w, y = p.y * h, [dx, dy] = ladoDoBalao(p, w, h, 2 * r), cx = x + dx * r, cy = y + dy * r;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, cy); g.arc(cx, cy, r, dx > 0 ? Math.PI : 0, dy < 0 ? Math.PI / 2 : -Math.PI / 2, dx * dy > 0); g.closePath(); g.fillStyle = p.cor || NOTA_CORES[0]; g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = r * 0.5; g.fill();
    g.shadowBlur = 0; g.lineWidth = Math.max(1.5, r * 0.16); g.strokeStyle = "#fff"; g.stroke();
    g.fillStyle = NOTA_TINTA; g.fillText(String(p.num), cx, cy + r * 0.06);
  }
  g.restore();
}

// o: player, video(), notas(), fps(), frameNow(), tc(f), pode(), zoom(), desenharTracos, proxNum(), editavel(n),
//    selecionar(n), anexos(nota) → html, anexar(nota, repintar), anexoClique(e, nota, repintar), proxCor(), gravar({ frame, ponto, nota, texto })
function criarPontos(o) {
  const { player } = o;
  let movida = null, ultimo = "", camada = null, cv = null, caixa = null, est = null, rascunho = null, forma = "area";
  const q = (v) => Math.round(Math.min(1, Math.max(0, v)) * 10000) / 10000;
  // onde a imagem do vídeo está de fato dentro do player (em tela cheia ela fica com faixas pretas)
  const imagem = () => {
    const v = o.video(), vw = v?.videoWidth, vh = v?.videoHeight, el = v?.el || v;
    let r = el?.getBoundingClientRect?.(); if (!r?.width) r = player.getBoundingClientRect(); // o monitor da edição não ocupa o player todo
    if (!vw || !vh || !r.width) return r;
    const k = Math.min(r.width / vw, r.height / vh), w = vw * k, h = vh * k;
    return { left: r.left + (r.width - w) / 2, top: r.top + (r.height - h) / 2, width: w, height: h };
  };
  const pos = (e) => { const a = imagem(); return [q((e.clientX - a.left) / a.width), q((e.clientY - a.top) / a.height)]; };
  const montarPonto = ([x0, y0], [x1, y1]) => (forma === "area"
    ? { x: Math.min(x0, x1), y: Math.min(y0, y1), forma, x2: Math.max(x0, x1), y2: Math.max(y0, y1) }
    : { x: x0, y: y0, forma, x2: x1, y2: y1 });

  function visiveis() {
    const v = o.video(); if (!v || !v.paused) return [];
    const f = o.frameNow(), tol = Math.round(o.fps() * 0.4);
    return (o.notas() || []).filter((n) => n.ponto && Math.abs(n.frame - f) <= tol);
  }
  function desenhar() {
    if (!camada?.isConnected) return;
    const r = player.getBoundingClientRect(), a = imagem();
    if (r.width) Object.assign(camada.style, { left: ((a.left - r.left) / r.width) * 100 + "%", top: ((a.top - r.top) / r.height) * 100 + "%", width: (a.width / r.width) * 100 + "%", height: (a.height / r.height) * 100 + "%" });
    const v = o.video(), w = v?.videoWidth || 1920, h = v?.videoHeight || 1080;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = cv.getContext("2d"); g.clearRect(0, 0, w, h);
    const vis = visiveis().filter((n) => n.id !== est?.nota?.id), aberto = est && v?.paused && o.frameNow() === est.frame ? est : null;
    indiceCor(o.notas());
    const pintar = (p, cor) => p && { ...p, cor }, corAberto = aberto?.nota ? corNota(aberto.nota) : o.proxCor();
    const formas = [...vis.map((n) => pintar(n.ponto, corNota(n))), pintar(aberto?.ponto, corAberto), pintar(rascunho, o.proxCor())].filter(Boolean).flatMap(pontoTracos);
    if (formas.length) o.desenharTracos(g, formas, w, h);
    camada.querySelectorAll(".pt-pin").forEach((x) => x.remove());
    const pino = (p, num, cls, cor) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "pt-pin " + cls; b.textContent = num; b.style.setProperty("--nc", cor);
      const [dx, dy] = ladoDoBalao(p, camada.clientWidth, camada.clientHeight, 28); // 28 = o .pt-pin no app.css
      b.classList.toggle("vx", dx < 0); b.classList.toggle("vy", dy > 0);
      b.style.left = p.x * 100 + "%"; b.style.top = p.y * 100 + "%"; camada.appendChild(b); return b;
    };
    for (const n of vis) {
      const b = pino(n.ponto, n.ponto.num, n.status === "feito" ? "feito" : "", corNota(n));
      b.title = n.texto;
      b.onclick = () => { o.selecionar(n); if (o.editavel(n)) abrir({ frame: n.frame, ponto: { ...n.ponto }, nota: n }); };
    }
    if (aberto) pino(aberto.ponto, aberto.nota ? aberto.nota.ponto.num : o.proxNum(), "novo", corAberto);
  }

  function fechar() { caixa?.remove(); caixa = null; est = null; movida = null; desenhar(); }
  // a caixinha é solta na janela e fica onde for arrastada pela alça. Nasce sem tampar a marcação: ao lado da área; na seta,
  // junto do número e do lado contrário à ponta (colada na ponta, parecia que a seta apontava para a caixinha)
  function posicionar() {
    const w = caixa.offsetWidth, h = caixa.offsetHeight;
    let x, y;
    if (movida) [x, y] = movida;
    else {
      const a = imagem(), p = est.ponto, px = (v) => a.left + v * a.width;
      const esq = px(Math.min(p.x, p.x2 ?? p.x)), dir = px(Math.max(p.x, p.x2 ?? p.x));
      const naDireita = Math.max(dir + 22, px(p.x) + 36), naEsquerda = Math.min(esq - 22, px(p.x) - 36) - w;
      x = naDireita + w <= innerWidth - 8 ? naDireita : naEsquerda >= 8 ? naEsquerda : px(p.x) - w / 2;
      y = a.top + p.y * a.height - 24;
      if (p.forma === "seta") {
        const nx = px(p.x), ny = a.top + p.y * a.height;
        x = p.x2 >= p.x ? nx - 36 - w : nx + 36;
        if (x < 8 || x + w > innerWidth - 8) { x = nx - w / 2; y = p.y2 >= p.y ? ny - 36 - h : ny + 36; } // sem lugar desse lado: acima ou abaixo
      }
    }
    caixa.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + "px";
    caixa.style.top = Math.max(8, Math.min(innerHeight - h - 8, y)) + "px";
  }
  function arrastar(e) {
    if (e.button !== 0 || e.target.closest("button")) return;
    e.preventDefault(); // o texto continua com o cursor
    const cab = e.currentTarget, r = caixa.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const mover = (m) => { movida = [m.clientX - dx, m.clientY - dy]; posicionar(); };
    cab.setPointerCapture(e.pointerId);
    cab.addEventListener("pointermove", mover);
    cab.addEventListener("lostpointercapture", () => cab.removeEventListener("pointermove", mover), { once: true });
  }
  function pintarCaixa() {
    const n = est.nota;
    caixa.querySelector(".pt-num").textContent = n ? n.ponto.num : o.proxNum();
    caixa.style.setProperty("--nc", n ? corNota(n) : o.proxCor());
    caixa.setAttribute("aria-label", n ? "Editar comentário" : "Comentário");
    caixa.querySelector(".pt-tc").textContent = o.tc(est.frame);
    const seg = caixa.querySelector(".pt-forma"); seg.hidden = !est.ponto.forma;
    seg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.ptF === est.ponto.forma));
    const anexos = caixa.querySelector(".pt-anexos"), html = o.anexos(n); anexos.innerHTML = html; anexos.hidden = !html;
    caixa.querySelector("[data-pt-ok]").textContent = n ? "Salvar" : "Marcar";
  }
  async function confirmar() {
    const ta = caixa.querySelector("textarea"), ok = caixa.querySelector("[data-pt-ok]");
    const texto = ta.value.trim() || (est.ponto.forma ? "Ver a marcação no quadro." : "");
    if (!texto) return ta.focus();
    if (ok.disabled) return;
    // fechar no meio do ditado jogaria a fala fora
    if (caixa.querySelector('.pt-mic[data-estado="gravando"], .pt-mic[data-estado="escrevendo"]')) return toast("Pare o ditado antes de marcar");
    ok.disabled = true;
    const dados = { frame: est.frame, ponto: est.ponto, nota: est.nota, texto };
    fechar();
    await o.gravar(dados);
  }
  function abrir(dados) {
    const trocouDeNota = dados.nota?.id !== est?.nota?.id, d = dados.ponto;
    // gesto = de onde até onde a mão foi: a área guarda só os cantos, e sem ele a troca para Seta invertia a direção
    est = { ...dados, gesto: dados.gesto || (d.forma ? [[d.x, d.y], [d.x2, d.y2]] : null) };
    const pai = document.fullscreenElement === player ? player : document.body;
    if (!caixa || caixa.parentElement !== pai) {
      const texto = caixa?.querySelector("textarea").value || "";
      caixa?.remove();
      caixa = document.createElement("div"); caixa.className = "pt-caixa";
      // balão que nasce do número (18/12/2026): o microfone é um botão da fileira (ditado.js), nunca por cima do texto
      caixa.innerHTML = `<div class="pt-h" title="Arraste para mover"><i class="pt-num"></i><span class="pt-tc"></span><div class="seg pt-forma"><button type="button" data-pt-f="area">Área</button><button type="button" data-pt-f="seta">Seta</button></div><button type="button" class="ghost mini ico" data-pt-x title="Fechar (Esc)">✕</button></div>
        <textarea rows="3" data-fixa data-sem-ditado placeholder="O que mudar aqui…"></textarea>
        <div class="pt-anexos"></div>
        <div class="pt-b"><button type="button" class="ghost mini ico pt-mic" data-ditar-caixa title="Ditar o comentário" aria-label="Ditar o comentário">${ic("mic")}</button><button type="button" class="ghost mini ico" data-pt-md title="Anexar imagem, vídeo ou som" aria-label="Anexar mídia">${ic("midia")}</button><button type="button" class="primary" data-pt-ok>Marcar</button></div>`;
      caixa.querySelector(".pt-h").addEventListener("pointerdown", arrastar);
      pai.appendChild(caixa);
      // atalhos de texto dentro da caixinha (quando a revisão pede): o raio abre e fecha, e a escolha fica
      const at = document.createElement("div"); at.className = "nf-atalhos pt-atalhos";
      if (o.atalhos?.(at, caixa.querySelector("textarea"))) {
        let aberto_ = false; try { aberto_ = localStorage.getItem("rv-pt-atalhos") === "1"; } catch {}
        at.hidden = !aberto_;
        caixa.querySelector(".pt-b").before(at);
        caixa.querySelector("[data-pt-md]").insertAdjacentHTML("afterend",`<button type="button" class="ghost mini ico pt-raio${aberto_ ? " on" : ""}" data-pt-at title="Atalhos de texto" aria-label="Atalhos de texto">${ic("raio")}</button>`);
      }
      // a caixinha não arrasta a prévia com zoom nem passa o clique para o vídeo
      for (const ev of ["pointerdown", "wheel"]) caixa.addEventListener(ev, (e) => e.stopPropagation());
      const ta = caixa.querySelector("textarea"); ta.value = texto;
      ta.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) confirmar(); }
        else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fechar(); }
      });
      caixa.addEventListener("click", (e) => {
        const r = e.target.closest("[data-pt-at]");
        if (r) {
          at.hidden = !at.hidden; r.classList.toggle("on", !at.hidden);
          try { localStorage.setItem("rv-pt-atalhos", at.hidden ? "0" : "1"); } catch {}
          posicionar(); ta.focus(); return;
        }
        const repintar = () => { if (caixa) { pintarCaixa(); posicionar(); } };
        if (e.target.closest("[data-pt-md]")) return o.anexar(est.nota, repintar);
        if (o.anexoClique(e, est.nota, repintar)) return;
        const f = e.target.closest("[data-pt-f]");
        if (f) {
          forma = f.dataset.ptF;
          est.ponto = { ...est.ponto, ...montarPonto(...est.gesto) };
          pintarCaixa(); desenhar(); posicionar(); ta.focus();
        } else if (e.target.closest("[data-pt-ok]")) confirmar();
        else if (e.target.closest("[data-pt-x]")) fechar();
      });
      if (dados.nota) ta.value = dados.nota.texto;
    } else if (trocouDeNota) caixa.querySelector("textarea").value = dados.nota?.texto || "";
    pintarCaixa(); desenhar(); posicionar();
    const ta = caixa.querySelector("textarea"); ta.focus({ preventScroll: true }); setTimeout(() => ta.focus({ preventScroll: true }), 0);
  }

  // clique = ponto; arrastar = área ou seta; com o vídeo tocando, o clique só pausa
  player.addEventListener("pointerdown", (e) => {
    const v = o.video();
    if (e.button !== 0 || e.defaultPrevented || !v || !o.pode() || e.target.closest(".pt-pin, .pt-caixa, button, select, input, textarea")) return;
    e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY, p0 = pos(e), tocando = !v.paused;
    let andou = false, p1 = p0;
    const mover = (m) => {
      if (Math.hypot(m.clientX - x0, m.clientY - y0) > 6) andou = true;
      if (andou && !tocando && !o.zoom()) { p1 = pos(m); rascunho = montarPonto(p0, p1); desenhar(); }
    };
    const tirar = () => { removeEventListener("pointermove", mover); removeEventListener("pointerup", soltar); removeEventListener("pointercancel", cancelar); rascunho = null; };
    const cancelar = () => { tirar(); desenhar(); };
    const soltar = () => {
      tirar();
      if (tocando) return andou && o.zoom() ? undefined : v.pause();
      if (andou && o.zoom()) return; // com zoom, arrastar desliza a prévia
      const ponto = andou ? montarPonto(p0, p1) : { x: p0[0], y: p0[1] };
      // caixinha de um comentário novo aberta: o clique só leva o ponto para o lugar certo, o texto continua
      o.atualizar();
      abrir({ frame: o.frameNow(), ponto, nota: null, gesto: andou ? [p0, p1] : null });
    };
    addEventListener("pointermove", mover); addEventListener("pointerup", soltar); addEventListener("pointercancel", cancelar);
  });

  return {
    montar() { // o player é refeito a cada mountVideo
      camada?.remove();
      player.classList.add("pt-on");
      camada = document.createElement("div"); camada.className = "pt-camada";
      cv = document.createElement("canvas"); camada.appendChild(cv); player.appendChild(camada);
      desenhar();
    },
    desenhar,
    tique() { const v = o.video(); if (!v) return; const k = o.frameNow() + "|" + v.paused; if (k === ultimo) return; ultimo = k; this.mudou(); },
    mudou() { // agulha andou ou o vídeo tocou: caixinha vazia some; com texto, fica esperando
      if (est && caixa && o.frameNow() !== est.frame && !caixa.querySelector("textarea").value.trim()) return fechar();
      desenhar();
    },
    fechar,
    pendente: () => !!caixa?.querySelector("textarea").value.trim() && !est?.nota,
    aberta: () => !!caixa,
  };
}
