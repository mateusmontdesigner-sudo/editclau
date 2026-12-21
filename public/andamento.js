// EditClau - Criado por Mateus Silva, 2026
// Projetos em andamento (17/11/2026): vigia global de "de quem é a vez" (GET /api/vez a cada 8 s com a janela à vista; escondida, pelo tique da janela própria, para as notificações do Windows).
// 1) Pílula fixa no topo ("Em andamento"): troca de projeto sem voltar à lista; abre na revisão ou na montagem, conforme a etapa.
// 2) Aviso no topo quando o Claude (ou o render) termina algo em OUTRO projeto, para o editor saber que a vez voltou para ele.
// Carregado antes do app.js; usa esc em tempo de chamada.
(function () {
  let prev = null, lista = [], aberto = false;
  // cancelar um pedido não é o Claude terminar (10/12/2026): a próxima leitura só atualiza a base, sem aviso
  let cancelos = 0, vistos = 0;
  window.vigiaCancelou = () => { cancelos++; };
  const POR = { voce: 0, externo: 1, claude: 2, app: 2, nenhum: 3 };
  const rot = { voce: "Sua vez", claude: "Claude", app: "EditClau", externo: "Aguardando" };
  const idAtual = () => { const h = location.hash.replace(/^#\/?/, ""); const m = /^(?:p|montagem|ed|sb|d)\/([^/?]+)/.exec(h); return m ? decodeURIComponent(m[1]) : null; };
  const destino = (p) => (p.lado === "design" ? "#/d/" : p.vez && p.vez.ir === "rev" ? "#/p/" : "#/montagem/") + p.id;
  const emAndamento = () => lista.filter((p) => p.vez && p.vez.quem !== "nenhum").sort((a, b) => (POR[a.vez.quem] - POR[b.vez.quem]) || (b.vez.desde || 0) - (a.vez.desde || 0));
  function aviso(titulo, detalhe, p, grupo) {
    const vezSua = p.vez && p.vez.quem === "voce";
    const el = cartaoAviso({
      tom: titulo.startsWith("Sua vez") ? "vez" : "ok", icone: titulo.startsWith("Sua vez") ? "info" : "ok",
      sobre: p.nome, cor: p.cor || "#5b9cf5", titulo, detalhe, grupo,
      so: !(grupo === "render" && window.Notificar?.jobRecente(p.id)), // o servidor já avisou o fim do render no Windows
      acao: vezSua && p.vez.ir === "rev" ? "Revisar" : "Abrir o projeto", ms: 12000,
    });
    el.title = "Abrir o projeto"; el.style.cursor = "pointer";
    el.onclick = () => { location.hash = destino(p); el.remove(); };
  }
  function pinta() {
    // Pílula fixa no topo removida a pedido do editor (17/11/2026); ficam só os avisos de "Sua vez" / "O Claude terminou".
    const velho = document.getElementById("andamento"); if (velho) velho.remove();
    return;
    let el = document.getElementById("andamento");
    const atual = idAtual(), todos = emAndamento();
    if (!el) {
      el = document.createElement("div"); el.id = "andamento"; document.body.appendChild(el);
      el.onclick = (e) => {
        if (e.target.closest("[data-and-pill]")) { aberto = !aberto; pinta(); return; }
        const r = e.target.closest("[data-and-id]"); if (r) { const p = lista.find((x) => x.id === r.dataset.andId); aberto = false; if (p) location.hash = destino(p); pinta(); }
      };
      document.addEventListener("pointerdown", (e) => { if (aberto && !e.target.closest("#andamento")) { aberto = false; pinta(); } });
    }
    // some quando não há nada em andamento, para não ocupar espaço à toa
    el.hidden = !todos.length;
    if (el.hidden) return;
    const nVoce = todos.filter((p) => p.vez.quem === "voce").length, nCl = todos.filter((p) => p.vez.quem === "claude" || p.vez.quem === "app").length;
    el.innerHTML = `<button class="and-pill ${nVoce ? "voce" : nCl ? "claude" : ""}" data-and-pill title="Projetos em andamento: clique para trocar de projeto">
        <span class="and-pts">${todos.slice(0, 5).map((p) => `<i class="and-dot ${p.vez.quem}" style="background:${esc(p.cor || "#5b9cf5")}"></i>`).join("")}</span>
        <b>Em andamento</b><span class="and-n">${nVoce ? nVoce + " sua vez" : ""}${nVoce && nCl ? " · " : ""}${nCl ? nCl + " com o Claude" : ""}${!nVoce && !nCl ? todos.length : ""}</span></button>
      ${aberto ? `<div class="and-menu">${todos.map((p) => `<button class="and-row ${p.id === atual ? "atual" : ""}" data-and-id="${esc(p.id)}" title="${esc(p.nome)}">
          <i class="and-dot ${p.vez.quem}" style="background:${esc(p.cor || "#5b9cf5")}"></i>
          <span class="and-t"><b>${esc(p.nome)}</b><small>${p.lado === "design" ? "Board · " : ""}${esc(p.vez.motivo || "")}</small></span>
          <span class="and-q ${p.vez.quem}">${rot[p.vez.quem] || ""}</span></button>`).join("")}</div>` : ""}`;
  }
  // escondida, só consulta pelo tique da janela própria (notificacoes.js), para as notificações do Windows
  async function vigia(escondida) {
    if (document.hidden && !escondida) return;
    const g = cancelos; let r; try { r = await fetch("/api/vez").then((x) => x.json()); } catch { return; }
    if (!Array.isArray(r) || g !== cancelos) return; // leitura anterior ao cancelamento: descarta
    const mudo = g !== vistos; vistos = g;
    const trab = (v) => v && (v.quem === "claude" || v.quem === "app");
    if (prev && !mudo) for (const p of r) {
      // o projeto aberto tem os avisos da própria revisão; com a janela escondida eles param, e o vigia avisa por ela
      const a = prev.get(p.id); if (!a || (p.id === idAtual() && !document.hidden)) continue;
      if (trab(a.vez) && !trab(p.vez)) aviso((a.vez.quem === "app" ? "Pronto: " : `O ${nomeMotor()} terminou: `) + a.vez.motivo, p.vez.quem === "voce" ? "Agora é a sua vez: " + p.vez.motivo : "", p, a.vez.quem === "app" ? "render" : "claude");
      else if (a.vez && a.vez.quem !== "voce" && p.vez && p.vez.quem === "voce" && !trab(a.vez)) aviso("Sua vez: " + p.vez.motivo, "", p, "claude");
    }
    prev = new Map(r.map((p) => [p.id, p])); lista = r; pinta();
  }
  window.addEventListener("hashchange", () => { aberto = false; if (lista.length) pinta(); });
  window.Notificar?.tique(() => { if (document.hidden) vigia(true); });
  window.addEventListener("load", () => { vigia(); setInterval(() => vigia(), 8000); document.addEventListener("visibilitychange", () => { if (!document.hidden) vigia(); }); });
})();
