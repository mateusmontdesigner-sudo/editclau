// EditClau - Criado por Mateus Silva, 2026
// Ditado por voz (05/12/2026): botão #b-ditar nas notas da revisão; nas outras caixas de texto longo e nos nós de
// texto do Board, um microfone discreto aparece no canto da caixa em foco (14/12/2026).
"use strict";
(() => {
  let rec = null, ocupado = false, mic = null, alvo = null, trecho = null, quadro = 0;
  // o miolo do botão só é refeito quando o estado muda: refazer a cada tique engolia o clique de parar
  const pintar = (b, estado, seg = 0) => {
    if (b === mic) return pintarMic(estado, seg);
    if (b.hasAttribute("data-ditar-caixa")) return pintarDaCaixa(b, estado, seg);
    const caixa = b.closest(".nt-caixa"), sinal = caixa?.querySelector("#nt-sinal"), t = Math.floor(seg / 60) + ":" + String(seg % 60).padStart(2, "0");
    if (b.dataset.estado !== estado) {
      b.dataset.estado = estado;
      b.classList.toggle("gravando", estado === "gravando");
      b.disabled = estado === "escrevendo";
      b.innerHTML = rot(estado === "gravando" ? "pause" : "mic", estado === "gravando" ? "Parar" : estado === "escrevendo" ? "Aguarde" : "Ditar");
      if (caixa) caixa.dataset.ditado = estado;
      if (sinal) sinal.hidden = estado === "parado";
    }
    if (sinal && estado !== "parado") sinal.lastElementChild.textContent = estado === "gravando" ? "Ouvindo… " + t : "Escrevendo o que você disse…";
  };
  // microfone que é um botão da própria caixa (balão de comentário): o tempo aparece nele
  function pintarDaCaixa(b, estado, seg) {
    if (b.dataset.estado !== estado) {
      b.dataset.estado = estado;
      b.disabled = estado === "escrevendo";
      b.innerHTML = ic(estado === "gravando" ? "pause" : "mic") + "<span></span>";
      b.title = estado === "gravando" ? "Parar e escrever (Esc cancela)" : estado === "escrevendo" ? "Escrevendo o que você disse…" : "Ditar o comentário";
      b.setAttribute("aria-label", b.title);
    }
    b.lastElementChild.textContent = estado === "gravando" ? Math.floor(seg / 60) + ":" + String(seg % 60).padStart(2, "0") : estado === "escrevendo" ? "Escrevendo…" : "";
  }
  const inserir = (texto) => {
    const t = document.querySelector("#ntext"); if (!t) return;
    const a = t.selectionStart ?? t.value.length, z = t.selectionEnd ?? a, antes = t.value.slice(0, a), depois = t.value.slice(z);
    const junta = (antes && !/\s$/.test(antes) ? " " : "") + texto;
    t.value = antes + junta + depois;
    t.focus(); t.selectionStart = t.selectionEnd = antes.length + junta.length;
    t.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const tam = (mb) => (mb >= 1000 ? (mb / 1000).toFixed(1).replace(".", ",") + " GB" : mb + " MB");
  // janela "Preparar o ditado": aparece enquanto falta algo neste PC
  function preparar(est) {
    if (document.querySelector(".modal.dt-prep")) return;
    const m = document.createElement("div"); m.className = "modal dt-prep"; document.body.appendChild(m);
    let timer = null;
    const fechar = () => { clearInterval(timer); m.remove(); };
    const desenhar = () => {
      const i = est.instalacao, rodando = i?.estado === "rodando", pronto = !est.falta.length;
      const total = est.falta.reduce((s, x) => s + x.mb, 0);
      m.innerHTML = `<div class="in"><h3 data-ico="mic">${pronto ? "Ditado pronto" : "Preparar o ditado"}</h3>` +
        (pronto ? `<p>Clique em <b>Ditar</b> e fale.</p>`
          : !est.python ? `<p>Este PC ainda não tem o Python, que o ditado usa. O assistente de boas-vindas instala.</p>`
          : rodando ? `<p>${esc(i.etapa)}… ${i.pct}%</p><div class="gh-barra"><i style="width:${Math.max(2, i.pct)}%"></i></div><p class="hint">Pode fechar: o download continua.</p>`
          : `<p>Falta baixar neste PC (só uma vez; depois funciona sem internet):</p><ul class="dt-lista">${est.falta.map((x) => `<li><span>${esc(x.nome)}</span><b>${tam(x.mb)}</b></li>`).join("")}</ul><p class="hint">Total: cerca de ${tam(total)}.</p>${i?.estado === "erro" ? avisoUi("erro", "Não deu para baixar", esc(i.erro)) : ""}`) +
        `<div class="dt-acoes"><button class="ghost" data-dt="fechar">${pronto || rodando ? "Fechar" : "Agora não"}</button>` +
        (pronto || rodando ? "" : !est.python ? `<a class="btn primary" href="#/bem-vindo" data-dt="fechar">Abrir o assistente</a>` : `<button class="primary" data-dt="instalar">Instalar</button>`) + `</div></div>`;
    };
    const acompanhar = () => { clearInterval(timer); timer = setInterval(async () => {
      try { est = await api("/api/ditado"); } catch { return; }
      if (est.instalacao?.estado !== "rodando") clearInterval(timer);
      desenhar();
    }, 1000); };
    m.addEventListener("click", async (e) => {
      const a = e.target.closest("[data-dt]")?.dataset.dt;
      if (a === "fechar" || e.target === m) return fechar();
      if (a !== "instalar") return;
      try { est = await api("/api/ditado/instalar", { method: "POST" }); } catch (er) { return toast("Ditado: " + er.message); }
      desenhar(); acompanhar();
    });
    desenhar(); if (est.instalacao?.estado === "rodando") acompanhar();
  }
  async function aoClicar(b) {
    ocupado = true;
    let est = null;
    try { est = await api("/api/ditado"); } catch {}
    ocupado = false;
    if (est && (!est.python || est.falta.length)) return preparar(est);
    const daCaixa = b.hasAttribute("data-ditar-caixa") && b.closest(".pt-caixa, .av-caixa")?.querySelector("textarea");
    return comecar(b, b === mic ? porNaCaixa : daCaixa ? (texto) => porNaCaixa(texto, daCaixa) : inserir);
  }
  async function comecar(b, por) {
    if (!navigator.mediaDevices?.getUserMedia) return toast("Este navegador não libera o microfone aqui: abra o EditClau por http://localhost:4000");
    let som;
    try { som = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch { return toast("Não consegui usar o microfone: libere a permissão no navegador e confira se há um microfone ligado"); }
    fetch("/api/ditado/preparar", { method: "POST" }).catch(() => {}); // o modelo carrega enquanto se fala
    document.querySelector("video")?.pause();
    const partes = [], mr = new MediaRecorder(som), ini = Date.now();
    const relogio = setInterval(() => { if (!b.isConnected) return parar(true); const s = Math.floor((Date.now() - ini) / 1000); pintar(b, "gravando", s); if (s >= 180) parar(); }, 250);
    rec = { mr, cancelado: false };
    mr.ondataavailable = (e) => e.data.size && partes.push(e.data);
    mr.onstop = async () => {
      clearInterval(relogio); som.getTracks().forEach((t) => t.stop());
      const cancelado = rec?.cancelado; rec = null;
      if (cancelado) return pintar(b, "parado");
      ocupado = true; pintar(b, "escrevendo");
      try {
        const r = await fetch("/api/ditado", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: new Blob(partes) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.erro || "falhou");
        if (!b.isConnected) return;
        if (j.texto) por(j.texto); else toast("Não ouvi fala nenhuma: confira o microfone");
      } catch (er) { toast("Ditado: " + er.message); }
      finally { ocupado = false; pintar(b, "parado"); }
    };
    mr.start(); pintar(b, "gravando", 0);
  }
  // ---------- microfone das caixas de texto longo ----------
  // Um botão só, que acompanha a caixa em foco: toda <textarea> (menos a da nota, que tem o Ditar dela) e os nós de texto do Board.
  const CAIXAS = "textarea:not(#ntext):not([readonly]):not([disabled]):not([data-sem-ditado]), .dn-rico";
  function pintarMic(estado, seg) {
    const t = Math.floor(seg / 60) + ":" + String(seg % 60).padStart(2, "0");
    if (mic.dataset.estado !== estado) {
      mic.dataset.estado = estado;
      mic.disabled = estado === "escrevendo";
      mic.innerHTML = ic(estado === "gravando" ? "pause" : "mic") + "<span></span>";
      mic.title = estado === "gravando" ? "Parar e escrever (Esc cancela)" : estado === "escrevendo" ? "Escrevendo o que você disse…" : "Ditar neste campo";
      mic.setAttribute("aria-label", mic.title);
      if (alvo) { if (estado === "parado") alvo.removeAttribute("data-ditando"); else alvo.setAttribute("data-ditando", estado); alvo.dispatchEvent(new Event("ditado")); }
      if (estado === "parado" && !alvo?.contains(document.activeElement)) requestAnimationFrame(sumir);
    }
    mic.lastElementChild.textContent = estado === "gravando" ? t : estado === "escrevendo" ? "Escrevendo…" : "";
  }
  // o botão tem a maior camada da tela: com um menu (atalhos de texto, botão direito, janela) aberto em cima dele, ele some
  const POR_CIMA = ".ctx-menu, .cl-menu, .cl-sub, .nf-atalhos, .modal";
  function coberto() {
    const m = mic.getBoundingClientRect();
    return [[m.left + 2, m.top + 2], [m.right - 2, m.top + 2], [m.left + 2, m.bottom - 2], [m.right - 2, m.bottom - 2], [m.left + m.width / 2, m.top + m.height / 2]].some(([x, y]) => {
      const menu = document.elementsFromPoint(x, y).find((e) => e !== mic && !mic.contains(e))?.closest(POR_CIMA);
      return menu && !menu.contains(alvo);
    });
  }
  // segue a caixa (rolagem, arrasto do board, caixa que cresce) enquanto o botão está na tela
  function seguir() {
    if (!alvo) return;
    if (!alvo.isConnected && !rec && !ocupado) return sumir();
    const r = alvo.getBoundingClientRect(), fora = !alvo.isConnected || r.width < 80 || r.bottom < 0 || r.top > innerHeight;
    // caixa com barra de rolagem: o botão fica antes da barra, dentro da faixa reservada no apple.css
    const barra = "value" in alvo && alvo.offsetWidth ? Math.max(0, alvo.offsetWidth - alvo.clientWidth - 2 * alvo.clientLeft) * (r.width / alvo.offsetWidth) : 0;
    // a caixa pode indicar outro lugar para o botão (micAncora visível), como a linha de baixo da caixa alta do chat
    const vaga = alvo.micAncora?.offsetWidth ? alvo.micAncora.getBoundingClientRect() : null;
    mic.style.left = Math.max(4, Math.min(innerWidth - 4, vaga ? vaga.right : r.right - 5 - barra) - mic.offsetWidth) + "px";
    mic.style.top = Math.max(4, vaga ? vaga.top + (vaga.height - mic.offsetHeight) / 2 : Math.min(innerHeight - 4, r.bottom - 5) - mic.offsetHeight) + "px";
    mic.style.visibility = !rec && !ocupado && (fora || coberto()) ? "hidden" : "visible";
    quadro = requestAnimationFrame(seguir);
  }
  function sumir() { if (rec || ocupado) return; cancelAnimationFrame(quadro); mic?.remove(); alvo = null; trecho = null; }
  function mostrar(el) {
    if (rec || ocupado) return; // gravando: o botão fica na caixa onde começou
    cancelAnimationFrame(quadro);
    if (!mic) {
      mic = document.createElement("button"); mic.type = "button"; mic.id = "dt-mic";
      mic.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); if (ocupado) return; if (rec) parar(); else { guardarTrecho(); aoClicar(mic); } });
    }
    alvo = el; trecho = null;
    // dentro de um <dialog> aberto o botão precisa ser filho dele para ficar por cima
    (el.closest("dialog") || document.body).appendChild(mic);
    pintarMic("parado", 0); seguir();
  }
  // nos nós de texto o cursor é uma seleção da página: guarda para escrever no mesmo lugar depois da transcrição
  function guardarTrecho() {
    const sel = getSelection();
    trecho = alvo && !("value" in alvo) && sel.rangeCount && alvo.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null;
  }
  function porNaCaixa(texto, t = alvo) {
    if (!t?.isConnected) { navigator.clipboard?.writeText(texto).catch(() => {}); return toast("A caixa saiu da tela: o ditado foi copiado, cole com Ctrl+V"); }
    const focada = document.activeElement === t;
    t.focus();
    if ("value" in t) {
      const a = t.selectionStart ?? t.value.length, z = t.selectionEnd ?? a, antes = t.value.slice(0, a);
      const junta = (antes && !/\s$/.test(antes) ? " " : "") + texto;
      t.value = antes + junta + t.value.slice(z);
      t.selectionStart = t.selectionEnd = antes.length + junta.length;
      t.dispatchEvent(new Event("input", { bubbles: true }));
      // texto posto por código não dispara "change" sozinho: várias telas salvam nele
      if (focada) t.addEventListener("blur", () => t.dispatchEvent(new Event("change", { bubbles: true })), { once: true });
      else t.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }
    const sel = getSelection(), r = trecho && t.contains(trecho.startContainer) ? trecho : document.createRange();
    if (r !== trecho) { r.selectNodeContents(t); r.collapse(false); }
    sel.removeAllRanges(); sel.addRange(r);
    const antes = document.createRange(); antes.selectNodeContents(t); antes.setEnd(r.startContainer, r.startOffset);
    const junto = antes.toString(); // execCommand: entra no desfazer (Ctrl+Z) e dispara o "input" que salva o nó
    document.execCommand("insertText", false, (junto && !/\s$/.test(junto) ? " " : "") + texto);
  }
  // no window e na captura: antes de tudo, para o cursor continuar na caixa e os menus que fecham com clique fora não fecharem
  for (const ev of ["pointerdown", "mousedown"]) window.addEventListener(ev, (e) => { if (e.target.closest?.("#dt-mic")) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener("mousedown", (e) => { if (e.target.closest?.("[data-ditar-caixa]")) e.preventDefault(); }, true); // o cursor continua no texto
  document.addEventListener("focusin", (e) => { const el = e.target.closest?.(CAIXAS); if (el) mostrar(el); });
  document.addEventListener("focusout", () => setTimeout(() => { if (alvo && !alvo.contains(document.activeElement) && document.activeElement !== mic) sumir(); }, 150));
  function parar(cancelar) { if (!rec) return; rec.cancelado = !!cancelar; if (rec.mr.state !== "inactive") rec.mr.stop(); }
  document.addEventListener("click", (e) => { const b = e.target.closest("#b-ditar, [data-ditar-caixa]"); if (!b || ocupado) return; if (rec) parar(); else aoClicar(b); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && rec) { e.preventDefault(); e.stopImmediatePropagation(); parar(true); } }, true);
  window.addEventListener("hashchange", () => parar(true));
})();
