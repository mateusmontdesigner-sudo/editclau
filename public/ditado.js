// EditClau - Criado por Mateus Silva, 2026
// Ditado por voz nas notas da revisão (05/12/2026): botão #b-ditar grava o microfone e põe o texto em #ntext.
"use strict";
(() => {
  let rec = null, ocupado = false;
  // o miolo do botão só é refeito quando o estado muda: refazer a cada tique engolia o clique de parar
  const pintar = (b, estado, seg = 0) => {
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
      m.innerHTML = `<div class="in"><h3>${pronto ? "Ditado pronto" : "Preparar o ditado"}</h3>` +
        (pronto ? `<p>Clique em <b>Ditar</b> e fale.</p>`
          : !est.python ? `<p>Este PC ainda não tem o Python, que o ditado usa. O assistente de boas-vindas instala.</p>`
          : rodando ? `<p>${esc(i.etapa)}… ${i.pct}%</p><div class="gh-barra"><i style="width:${Math.max(2, i.pct)}%"></i></div><p class="hint">Pode fechar: o download continua.</p>`
          : `<p>Falta baixar neste PC (só uma vez; depois funciona sem internet):</p><ul class="dt-lista">${est.falta.map((x) => `<li><span>${esc(x.nome)}</span><b>${tam(x.mb)}</b></li>`).join("")}</ul><p class="hint">Total: cerca de ${tam(total)}.</p>${i?.estado === "erro" ? `<p class="cfg-alerta">${esc(i.erro)}</p>` : ""}`) +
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
    return comecar(b);
  }
  async function comecar(b) {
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
        if (j.texto) inserir(j.texto); else toast("Não ouvi fala nenhuma: confira o microfone");
      } catch (er) { toast("Ditado: " + er.message); }
      finally { ocupado = false; pintar(b, "parado"); }
    };
    mr.start(); pintar(b, "gravando", 0);
  }
  function parar(cancelar) { if (!rec) return; rec.cancelado = !!cancelar; if (rec.mr.state !== "inactive") rec.mr.stop(); }
  document.addEventListener("click", (e) => { const b = e.target.closest("#b-ditar"); if (!b || ocupado) return; if (rec) parar(); else aoClicar(b); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && rec) { e.preventDefault(); e.stopImmediatePropagation(); parar(true); } }, true);
  window.addEventListener("hashchange", () => parar(true));
})();
