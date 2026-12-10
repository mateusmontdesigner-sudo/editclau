// EditClau no Premiere · aba Projetos (1.4.0, 01/12/2026): os projetos do EditClau (GET /api/premiere/projetos).
// Com faixas do Premiere prontas: "Importar no Premiere" importa o XML da entrega para a pasta "EditClau · <projeto>" e abre
// a sequência (editclauAbrirXml no host.jsx). Sem faixas: "Exportar faixas" roda a mesma exportação do botão Faixas do
// EditClau (POST /api/premiere/exportar), mostra o andamento e, ao terminar, oferece a importação.
// "EditClau" abre o projeto no navegador. Nada aqui aprova nem muda a revisão.
(function () {
  const SRV = "http://localhost:4000";
  const $ = (s) => document.querySelector(s);
  const $pl = $("#pl"), $pq = $("#pq"), $pinfo = $("#pinfo"), $pcont = $("#pcont");
  if (!$pl) return;
  let lista = [], carregou = false;
  const F = ecFiltro($("#pfil"), { tipos: [["", "Em andamento"], ["faixas", "Com faixas"], ["todos", "Todos"]], onchange: () => desenhar() });
  const msgs = {}; // id -> { txt, tipo } (último resultado de importar/exportar, por projeto)
  const doPainel = new Set(); // exportações começadas aqui: ao terminar, o botão de importar vem em destaque
  const sem = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const quando = (ms) => {
    const s = (Date.now() - ms) / 1000;
    if (s < 60) return "agora"; if (s < 3600) return Math.floor(s / 60) + " min"; if (s < 86400) return Math.floor(s / 3600) + " h";
    const d = Math.floor(s / 86400); return d === 1 ? "ontem" : d < 30 ? d + " dias" : new Date(ms).toLocaleDateString("pt-BR");
  };
  const emAndamento = (p) => p.vez && p.vez.quem && p.vez.quem !== "nenhum";

  function filtrados() {
    const q = sem($pq.value).split(/\s+/).filter(Boolean), v = F.tipo;
    let l = lista;
    if (v === "faixas") l = l.filter((p) => p.faixas);
    else if (!v) l = l.filter((p) => emAndamento(p) || p.faixas || (p.job && p.job.state === "rodando") || doPainel.has(p.id));
    if (q.length) l = l.filter((p) => { const t = sem(p.nome + " " + p.grupo); return q.every((w) => t.includes(w)); });
    // em andamento primeiro, depois os mais recentes
    return l.slice().sort((a, b) => (emAndamento(b) ? 1 : 0) - (emAndamento(a) ? 1 : 0) || b.updated - a.updated);
  }

  function botao(txt, cls, titulo, acao, desligado) {
    const b = document.createElement("button"); b.className = "bt " + (cls || ""); b.textContent = txt; b.title = titulo || "";
    if (desligado) b.disabled = true; else b.onclick = (e) => { e.stopPropagation(); acao(b); };
    return b;
  }

  // miniatura: a mesma capa do card no EditClau (6 quadros); com o mouse em cima do projeto, os quadros passam
  function miniatura(p, li) {
    const t = document.createElement("div"); t.className = "thumb"; t.title = "Tocar o vídeo";
    t.onclick = () => window.ecVisor(p.nome, ecUrl(`${SRV}/api/premiere/video?id=${p.id}`), "video", "Este projeto ainda não tem um vídeo pronto para tocar.");
    const tocar = document.createElement("span"); tocar.className = "tocar"; tocar.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.6v12.8a1 1 0 0 0 1.52.85l10.4-6.4a1 1 0 0 0 0-1.7L9.52 4.75A1 1 0 0 0 8 5.6z"/></svg>'; t.appendChild(tocar);
    const ini = document.createElement("span"); ini.className = "ini"; ini.textContent = String(p.nome || "?").trim().slice(0, 2).toUpperCase(); t.appendChild(ini);
    if (!p.capa) return t;
    const url = (i) => `${SRV}/api/projects/${p.id}/capa?i=${i}&v=${encodeURIComponent(p.capa.v)}`;
    const img = document.createElement("img"), fio = document.createElement("i"); img.alt = ""; img.draggable = false; fio.className = "fio";
    let tentativas = 0, relogio = 0, i = 1;
    img.onload = () => { if (!img.parentNode) t.insertBefore(img, fio); ini.style.display = "none"; };
    img.onerror = () => { if (++tentativas < 4) setTimeout(() => { img.src = url(1) + "&t=" + tentativas; }, 5000); }; // os quadros ainda estão sendo feitos
    t.appendChild(fio); img.src = url(1);
    const parar = () => { clearInterval(relogio); relogio = 0; i = 1; fio.style.width = "0"; if (img.parentNode) img.src = url(1); };
    li.addEventListener("mouseenter", () => {
      if (relogio || !img.parentNode) return;
      for (let n = 2; n <= 6; n++) new Image().src = url(n); // adianta os quadros
      relogio = setInterval(() => {
        if (!t.isConnected) return parar();
        const n = (i % 6) + 1, q = new Image();
        q.onload = () => { if (relogio) { i = n; img.src = q.src; fio.style.width = (n / 6) * 100 + "%"; } };
        q.onerror = () => { i = n; };
        q.src = url(n);
      }, 450);
    });
    li.addEventListener("mouseleave", parar);
    return t;
  }

  function desenhar() {
    const l = filtrados();
    $pcont.textContent = lista.length ? `(${lista.filter((p) => p.faixas).length}/${lista.length})` : "";
    $pinfo.textContent = !carregou ? "Carregando…" : `${l.length} projeto(s) · ${lista.filter((p) => p.faixas).length} com faixas do Premiere prontas`;
    $pl.innerHTML = "";
    if (carregou && !l.length) { const li = document.createElement("li"); li.className = "vazio"; li.textContent = F.tipo === "todos" ? "Nenhum projeto no EditClau." : "Nada aqui. Escolha \"Todos\" para ver os outros projetos."; $pl.appendChild(li); return; }
    for (const p of l) {
      const rodando = p.job && p.job.state === "rodando" && p.job.kind === "exportar";
      const outroJob = p.job && p.job.state === "rodando" && p.job.kind !== "exportar";
      const li = document.createElement("li");
      li.className = "proj" + (p.faixas ? " pronto" : "") + (rodando ? " rodando" : "");
      li.innerHTML = `<div class="corpo"><div class="l1"><b></b><time></time></div><div class="l2"></div><div class="acoes"></div></div>`;
      const corpo = li.querySelector(".corpo"); li.insertBefore(miniatura(p, li), corpo);
      li.querySelector("b").textContent = p.nome; li.querySelector("b").title = p.grupo + " › " + p.nome;
      li.querySelector("time").textContent = quando(p.updated);
      const l2 = li.querySelector(".l2");
      const selo = (txt, cls) => { const s = document.createElement("span"); s.className = "selo " + (cls || ""); s.textContent = txt; l2.appendChild(s); };
      if (p.faixas) selo(p.faixas.parcial ? (p.faixas.itens && p.faixas.itens.length ? `Faixas do Premiere (parcial: ${p.faixas.itens.length})` : "Faixas do Premiere (parcial)") : "Faixas do Premiere prontas", "ok");
      if (emAndamento(p) && p.vez.motivo) selo(p.vez.motivo, "vez");
      l2.appendChild(document.createTextNode(p.grupo));
      l2.title = p.grupo + (p.faixas ? "\n" + p.faixas.pasta : "");

      if (rodando) {
        const pct = p.job.pct == null ? 5 : Math.max(3, Math.min(100, p.job.pct));
        const bar = document.createElement("div"); bar.className = "barra"; bar.innerHTML = `<i style="width:${pct}%"></i>`; corpo.insertBefore(bar, corpo.querySelector(".acoes"));
        const m = document.createElement("div"); m.className = "msg"; m.textContent = `Exportando faixas… ${p.job.pct == null ? "" : pct + "%"}`; corpo.insertBefore(m, corpo.querySelector(".acoes"));
      } else if (p.job && p.job.kind === "exportar" && p.job.state === "erro") {
        msgs[p.id] = { txt: "Erro na exportação: " + (p.job.erro || "veja no EditClau"), tipo: "erro" };
      } else if (p.job && p.job.kind === "exportar" && p.job.state === "ok" && doPainel.has(p.id) && p.faixas) {
        msgs[p.id] = msgs[p.id] && msgs[p.id].fixo ? msgs[p.id] : { txt: "Faixas exportadas. Clique em Importar no Premiere.", tipo: "ok" };
      }

      const acoes = li.querySelector(".acoes");
      if (p.faixas) {
        acoes.appendChild(botao("Importar no Premiere", doPainel.has(p.id) || !emAndamento(p) ? "pri" : "pri", p.faixas.xml ? "Importa o XML das faixas para o projeto aberto e abre a sequência" : "A pasta das faixas não tem XML", (b) => importar(p, b), !p.faixas.xml || rodando));
      }
      if (p.tipo === "hyperframes") {
        const titulo = p.previaDesatualizada ? "A prévia está desatualizada: renderize e confira no EditClau antes de exportar" : outroJob ? "Tem um render rodando neste projeto" : p.faixas ? "Exporta todas as faixas de novo (a entrega é atualizada)" : "Exporta as faixas para o Premiere (vídeo por camada, áudio e o XML da sequência)";
        acoes.appendChild(botao(p.faixas ? "Exportar de novo" : "Exportar faixas", p.faixas ? "" : "pri", titulo, (b) => exportar(p, b), rodando || outroJob || p.previaDesatualizada));
      } else if (!p.faixas) {
        const m = document.createElement("span"); m.className = "msg"; m.textContent = p.tipo === "montagem" ? "Ainda em montagem: sem faixas para exportar" : "Este tipo de projeto não exporta faixas"; acoes.appendChild(m);
      }
      acoes.appendChild(botao("EditClau", "", "Abre o projeto no app do EditClau", () => abrirEditClau(p)));
      if (p.previaDesatualizada && !p.faixas && p.tipo === "hyperframes" && !msgs[p.id]) msgs[p.id] = { txt: "Prévia desatualizada: renderize e confira no EditClau para exportar", tipo: "" };
      if (msgs[p.id]) { const m = document.createElement("div"); m.className = "msg " + (msgs[p.id].tipo || ""); m.textContent = msgs[p.id].txt; corpo.appendChild(m); }
      $pl.appendChild(li);
    }
  }

  async function importar(p, b) {
    if (!p.faixas || !p.faixas.xml) return;
    b.disabled = true; b.textContent = "Importando…";
    let r;
    try {
      if (typeof evalScript !== "function" || !window.__adobe_cep__) throw new Error("abra este painel dentro do Premiere");
      r = String(await evalScript(`editclauAbrirXml(${literal(p.faixas.xml)}, ${literal(p.nome)})`) || "erro|sem resposta do Premiere");
    } catch (e) { r = "erro|" + e.message; }
    const i = r.indexOf("|"), tipo = i < 0 ? "erro" : r.slice(0, i), txt = i < 0 ? r : r.slice(i + 1);
    msgs[p.id] = { txt, tipo: tipo === "ok" ? "ok" : tipo === "erro" ? "erro" : "", fixo: true };
    desenhar();
  }

  async function exportar(p, b) {
    b.disabled = true; b.textContent = "Começando…";
    try {
      const r = await fetch(ecUrl(`${SRV}/api/premiere/exportar`), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ id: p.id }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.erro || "o EditClau recusou a exportação");
      doPainel.add(p.id); delete msgs[p.id];
    } catch (e) { msgs[p.id] = { txt: e.message, tipo: "erro" }; }
    await carregar();
  }

  function abrirEditClau(p) {
    fetch(ecUrl(`${SRV}/api/premiere/abrir-editclau`), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ id: p.id }) }).catch(() => {});
  }

  let assinatura = "";
  async function carregar(forcar) {
    try {
      const l = await fetch(ecUrl(`${SRV}/api/premiere/projetos${forcar ? "?atualizar=1" : ""}`), { cache: "no-store" }).then((r) => r.json());
      if (!Array.isArray(l)) throw new Error();
      lista = l; carregou = true;
      const s = JSON.stringify(l) + JSON.stringify(msgs);
      if (s !== assinatura || forcar) { assinatura = s; desenhar(); }
    } catch { $pinfo.textContent = "Não consegui ler os projetos (o EditClau está ligado?)"; }
  }
  $pq.oninput = desenhar;
  $("#patu").onclick = () => carregar(true);
  // com a aba aberta ou exportação rodando: a cada 2 s; fechada: a cada 15 s (só a contagem da aba)
  let ultimo = 0;
  setInterval(() => {
    if (document.hidden) return;
    const ativo = document.body.dataset.aba === "proj" || lista.some((p) => p.job && p.job.state === "rodando");
    if (Date.now() - ultimo >= (ativo ? 2000 : 15000)) { ultimo = Date.now(); carregar(false); }
  }, 1000);
  document.addEventListener("ec-aba", (e) => { if (e.detail === "proj") { ultimo = Date.now(); carregar(false); } });
  carregar(false);
})();
