// EditClau no Premiere · aba Meus assets e o visor de vídeo (1.6.0, 10/12/2026). A lista é a mesma dos Meus assets do
// EditClau (GET /api/premiere/assets): arraste o cartão para a timeline ou o painel Projeto; clique para ver grande.
// O visor também toca o vídeo dos projetos (miniatura da aba Projetos). Só leitura.
(function () {
  const SRV = "http://localhost:4000";
  const $ = (s) => document.querySelector(s);

  // ---- visor: um vídeo (ou imagem) por cima do painel
  const visor = $("#visor"), vc = $("#vcaixa"), vn = $("#vnome"), vm = $("#vmsg");
  const vq = $("#vquadro"), vb = $("#vbarra"), vp = $("#vplay"), vl = $("#vlinha"), vf = vl.firstElementChild, vt = $("#vtempo");
  // controles próprios: o menu nativo do <video> (baixar, velocidade) abre quebrado no painel do Premiere
  const IC_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.6v12.8a1 1 0 0 0 1.52.85l10.4-6.4a1 1 0 0 0 0-1.7L9.52 4.75A1 1 0 0 0 8 5.6z"/></svg>';
  const IC_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.3"/><rect x="13.5" y="5" width="4" height="14" rx="1.3"/></svg>';
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const video = () => vc.querySelector("video");
  const alternar = () => { const v = video(); if (!v) return; if (v.paused) v.play().catch(() => {}); else v.pause(); };
  function barra() {
    const v = video(); if (!v) return;
    const d = isFinite(v.duration) ? v.duration : 0, p = v.paused ? "0" : "1";
    if (vp.dataset.t !== p) { vp.dataset.t = p; vp.innerHTML = p === "1" ? IC_PAUSE : IC_PLAY; }
    vf.style.width = d ? (v.currentTime / d) * 100 + "%" : "0";
    vt.textContent = `${mmss(v.currentTime)} / ${mmss(d)}`;
  }
  // o quadro abre no tamanho do vídeo (nunca maior que a aba nem que a altura disponível)
  function ajustar(w, h) {
    if (!w || !h) return;
    const maxW = innerWidth - 22, maxH = innerHeight - 22 - 70; // 70 = nome em cima + barra embaixo
    vq.style.width = Math.max(220, Math.min(w, maxW, maxH * (w / h))) + "px";
  }
  window.addEventListener("resize", () => { const v = video(), i = vc.querySelector("img"); if (v && v.videoWidth) ajustar(v.videoWidth, v.videoHeight); else if (i && i.naturalWidth) ajustar(i.naturalWidth, i.naturalHeight); });
  let buscando = false;
  function buscar(e) { const v = video(); if (!v || !isFinite(v.duration)) return; const r = vl.getBoundingClientRect(); v.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * v.duration; }
  vp.onclick = alternar;
  vl.addEventListener("mousedown", (e) => { buscando = true; buscar(e); e.preventDefault(); });
  window.addEventListener("mousemove", (e) => { if (buscando) buscar(e); });
  window.addEventListener("mouseup", () => { buscando = false; });
  window.addEventListener("keydown", (e) => { if (e.code === "Space" && !visor.hidden && video()) { e.preventDefault(); alternar(); } });
  visor.addEventListener("contextmenu", (e) => e.preventDefault());
  function fechar() { const v = vc.querySelector("video"); if (v) { v.pause(); v.removeAttribute("src"); v.load(); } vc.innerHTML = ""; visor.hidden = true; vb.hidden = true; vq.style.width = ""; }
  window.ecVisor = function (nome, url, tipo, semVideo) {
    fechar(); visor.hidden = false; vn.textContent = nome; vm.textContent = "";
    document.dispatchEvent(new Event("ec-visor"));
    if (tipo === "imagem") { const i = new Image(); i.onload = () => ajustar(i.naturalWidth, i.naturalHeight); i.src = url; vc.appendChild(i); return; }
    const v = document.createElement("video"); v.autoplay = true;
    v.onclick = alternar; v.onplay = v.onpause = v.ontimeupdate = barra; v.onloadedmetadata = () => { ajustar(v.videoWidth, v.videoHeight); barra(); }; vb.hidden = false; vf.style.width = "0"; vt.textContent = "0:00 / 0:00"; vp.dataset.t = ""; vp.innerHTML = IC_PLAY;
    // há Premiere cujo navegador não toca MP4: aí o EditClau faz uma cópia leve em WebM
    let leve = !v.canPlayType('video/mp4; codecs="avc1.42E01E"');
    const abrir = () => { vm.textContent = leve ? "Preparando o vídeo…" : "Carregando…"; v.src = url + (leve ? "&webm=1" : ""); v.play().catch(() => {}); };
    v.oncanplay = () => { vm.textContent = ""; };
    v.onerror = () => { if (!v.getAttribute("src")) return; if (!leve) { leve = true; abrir(); } else vm.textContent = semVideo || "Não consegui tocar este vídeo."; };
    vc.appendChild(v); abrir();
  };
  $("#vfechar").onclick = fechar;
  visor.addEventListener("click", (e) => { if (e.target === visor || e.target === vc) fechar(); });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(); });

  // ---- aba Meus assets
  const $al = $("#al"), $q = $("#aq"), $info = $("#ainfo");
  if (!$al) return;
  let itens = [], assinatura = "";
  const F = ecFiltro($("#afil"), { tipos: [["", "Tudo"], ["video", "Vídeos"], ["imagem", "Imagens"], ["fav", "★"]], onchange: () => desenhar() });
  const sem = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const url = (acao, x) => `${SRV}/api/assets/${acao}?f=${encodeURIComponent(x.f)}&v=${Math.round(x.mtime)}`;
  const caminho = (x) => x.pasta.join(" › ");

  function filtrados() {
    const q = sem($q.value).split(/\s+/).filter(Boolean), v = F.tipo;
    let l = itens;
    if (v === "fav") l = l.filter((x) => x.fav);
    else if (v === "video" || v === "imagem") l = l.filter((x) => x.tipo === v);
    if (F.pasta) { const p = F.pasta.slice(2); l = l.filter((x) => caminho(x) === p || caminho(x).startsWith(p + " › ")); }
    if (q.length) l = l.filter((x) => { const t = sem(x.nome + " " + caminho(x)); return q.every((w) => t.includes(w)); });
    return l;
  }
  function opcoes() { F.arvore([{ titulo: "Pastas", nos: ecFiltro.pastas(itens.map((x) => x.pasta)) }], itens.length); }
  function cartao(x) {
    const li = document.createElement("li"); li.className = "as"; li.draggable = true; li.title = x.nome + "\n" + caminho(x) + "\nArraste para a timeline · clique para ver";
    li.innerHTML = `<div class="q"><img loading="lazy" alt="" draggable="false"></div><b></b>`;
    const q = li.firstChild, img = q.firstChild; img.src = url("miniatura", x); img.onerror = () => img.remove();
    li.lastChild.textContent = (x.fav ? "★ " : "") + x.nome.replace(/\.[^.]+$/, "");
    if (x.tipo === "video") {
      const s = document.createElement("span"); s.className = "ev"; s.textContent = "vídeo"; q.appendChild(s);
      // com o mouse em cima os quadros andam (a mesma prévia leve do EditClau)
      let v = null;
      li.addEventListener("mouseenter", () => {
        if (v) return; v = document.createElement("video"); v.muted = true; v.loop = true; v.autoplay = true;
        if (!v.canPlayType('video/mp4; codecs="avc1.42E01E"')) v.src = ecUrl(`${SRV}/api/premiere/asset-video?webm=1&f=${encodeURIComponent(x.f)}`);
        else v.src = url("previa", x);
        v.onplaying = () => v && q.appendChild(v);
        v.play().catch(() => {});
      });
      li.addEventListener("mouseleave", () => { if (!v) return; v.pause(); v.removeAttribute("src"); v.load(); v.remove(); v = null; });
    }
    li.addEventListener("dragstart", (e) => {
      e.dataTransfer.effectAllowed = "copy";
      e.dataTransfer.setData("com.adobe.cep.dnd.file.0", x.f);
      e.dataTransfer.setData("text/plain", x.f);
      li.classList.add("arr");
    });
    li.addEventListener("dragend", () => li.classList.remove("arr"));
    li.onclick = () => window.ecVisor(x.nome, x.tipo === "video" ? ecUrl(`${SRV}/api/premiere/asset-video?f=${encodeURIComponent(x.f)}`) : url("arquivo", x), x.tipo);
    return li;
  }
  function desenhar() {
    const l = filtrados(), max = 200;
    $info.textContent = !itens.length ? "Nenhum asset. Adicione pastas no EditClau, em Banco visual › Meus assets." : l.length ? `${l.length} asset(s)${l.length > max ? ` · mostrando ${max}, refine a busca` : ""} · arraste para a timeline` : "Nada encontrado";
    $al.innerHTML = ""; l.slice(0, max).forEach((x) => $al.appendChild(cartao(x)));
  }
  async function carregar(forcar) {
    try {
      const d = await fetch(ecUrl(`${SRV}/api/premiere/assets${forcar ? "?atualizar=1" : ""}`), { cache: "no-store" }).then((r) => r.json());
      if (!Array.isArray(d.itens)) throw new Error();
      const s = JSON.stringify(d.itens); if (s === assinatura && !forcar) return;
      assinatura = s; itens = d.itens; opcoes(); desenhar();
    } catch (e) { $info.textContent = "Não consegui ler os Meus assets (o EditClau está ligado?)"; }
  }
  let marca = null;
  document.addEventListener("ec-sinal", (e) => { const m = e.detail.assets, antes = marca; marca = m; if (antes !== null && m !== antes && document.body.dataset.aba === "assets") carregar(false); });
  $q.oninput = desenhar; $("#aatu").onclick = () => carregar(true);
  document.addEventListener("ec-aba", (e) => { if (e.detail === "assets") carregar(false); });
  if (document.body.dataset.aba === "assets") carregar(false);
  setInterval(() => { if (!document.hidden && document.body.dataset.aba === "assets") carregar(false); }, 15000);
})();
