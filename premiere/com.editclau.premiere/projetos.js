// EditClau no Premiere · aba Projetos (1.4.0, 01/12/2026): os projetos do EditClau (GET /api/premiere/projetos).
// Com faixas do Premiere prontas: "Importar no Premiere" importa o XML da entrega para a pasta "EditClau · <projeto>" e abre
// a sequência (editclauAbrirXml no host.jsx). Sem faixas: "Exportar faixas" roda a mesma exportação do botão Faixas do
// EditClau (POST /api/premiere/exportar), mostra o andamento e, ao terminar, oferece a importação.
// "EditClau" abre o projeto no navegador. Nada aqui aprova nem muda a revisão.
(function () {
  const SRV = "http://localhost:4000";
  const $ = (s) => document.querySelector(s);
  const $pl = $("#pl"), $pq = $("#pq"), $pf = $("#pf"), $pinfo = $("#pinfo"), $pcont = $("#pcont");
  if (!$pl) return;
  let lista = [], carregou = false;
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
    const q = sem($pq.value).split(/\s+/).filter(Boolean), v = $pf.value;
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

  function desenhar() {
    const l = filtrados();
    $pcont.textContent = lista.length ? `(${lista.filter((p) => p.faixas).length}/${lista.length})` : "";
    $pinfo.textContent = !carregou ? "Carregando…" : `${l.length} projeto(s) · ${lista.filter((p) => p.faixas).length} com faixas do Premiere prontas`;
    $pl.innerHTML = "";
    if (carregou && !l.length) { const li = document.createElement("li"); li.className = "vazio"; li.textContent = $pf.value === "todos" ? "Nenhum projeto no EditClau." : "Nada aqui. Escolha \"Todos\" para ver os outros projetos."; $pl.appendChild(li); return; }
    for (const p of l) {
      const rodando = p.job && p.job.state === "rodando" && p.job.kind === "exportar";
      const outroJob = p.job && p.job.state === "rodando" && p.job.kind !== "exportar";
      const li = document.createElement("li");
      li.className = "proj" + (p.faixas ? " pronto" : "") + (rodando ? " rodando" : "");
      li.innerHTML = `<div class="l1"><b></b><time></time></div><div class="l2"></div><div class="acoes"></div>`;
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
        const bar = document.createElement("div"); bar.className = "barra"; bar.innerHTML = `<i style="width:${pct}%"></i>`; li.appendChild(bar);
        const m = document.createElement("div"); m.className = "msg"; m.textContent = `Exportando faixas… ${p.job.pct == null ? "" : pct + "%"}`; li.appendChild(m);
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
      acoes.appendChild(botao("EditClau", "", "Abre o projeto no EditClau (navegador)", () => abrirEditClau(p)));
      if (p.previaDesatualizada && !p.faixas && p.tipo === "hyperframes" && !msgs[p.id]) msgs[p.id] = { txt: "Prévia desatualizada: renderize e confira no EditClau para exportar", tipo: "" };
      if (msgs[p.id]) { const m = document.createElement("div"); m.className = "msg " + (msgs[p.id].tipo || ""); m.textContent = msgs[p.id].txt; li.appendChild(m); }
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
      const r = await fetch(`${SRV}/api/premiere/exportar`, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ id: p.id }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.erro || "o EditClau recusou a exportação");
      doPainel.add(p.id); delete msgs[p.id];
    } catch (e) { msgs[p.id] = { txt: e.message, tipo: "erro" }; }
    await carregar();
  }

  function abrirEditClau(p) {
    fetch(`${SRV}/api/premiere/abrir-editclau`, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ id: p.id }) }).catch(() => {});
  }

  let assinatura = "";
  async function carregar(forcar) {
    try {
      const l = await fetch(`${SRV}/api/premiere/projetos${forcar ? "?atualizar=1" : ""}`, { cache: "no-store" }).then((r) => r.json());
      if (!Array.isArray(l)) throw new Error();
      lista = l; carregou = true;
      const s = JSON.stringify(l) + JSON.stringify(msgs);
      if (s !== assinatura || forcar) { assinatura = s; desenhar(); }
    } catch { $pinfo.textContent = "Não consegui ler os projetos (o EditClau está ligado?)"; }
  }
  $pq.oninput = desenhar; $pf.onchange = desenhar;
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
