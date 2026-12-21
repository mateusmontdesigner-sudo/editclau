// EditClau - Criado por Mateus Silva, 2026
// Notificações do Windows (21/12/2026, pedido do editor, opção B): os avisos que o EditClau já dá (cartões do canto em
// cartaoAviso, avisos do chat, fim de render e exportação vindos do servidor) também saem como notificação do Windows
// quando o EditClau não está na frente. Na janela própria vai pelo Electron (janela/main.js); no navegador, só se a
// permissão de notificação já estiver dada. Erro avisa mesmo com o EditClau na frente.
// Avisos que chegam juntos (a nota, a rodada e o "Claude terminou" do mesmo pedido) viram uma notificação só.
// Carregado antes do andamento.js, do chat.js e do app.js.
(function () {
  const J = window.editclauJanela;
  const PADRAO = { on: true, render: true, claude: true, erros: true };
  const pref = () => { try { return { ...PADRAO, ...JSON.parse(localStorage.getItem("ed-notif") || "{}") }; } catch { return { ...PADRAO }; } };
  const gravarPref = (o) => { try { localStorage.setItem("ed-notif", JSON.stringify({ ...pref(), ...o })); } catch {} };
  const naFrente = () => !document.hidden && document.hasFocus();
  const pode = () => !!J?.notificar || ("Notification" in window && Notification.permission === "granted");

  // o clique da notificação faz o que o cartão faria (abrir o projeto, ir à nota, abrir a pasta, abrir a conversa)
  const acoes = new Map(); let seq = 0;
  function clicou(id) { const f = acoes.get(id); acoes.delete(id); try { f?.(); } catch {} }
  function mostrar(n) {
    const id = "n" + (++seq);
    if (n.clique) { acoes.set(id, n.clique); if (acoes.size > 30) acoes.delete(acoes.keys().next().value); }
    if (J?.notificar) return J.notificar({ id, titulo: n.titulo, corpo: n.corpo || "" });
    try { const x = new Notification(n.titulo, { body: n.corpo || "", icon: "/static/app-512.png" }); x.onclick = () => { window.focus(); x.close(); clicou(id); }; } catch {}
  }

  // fila curta: espera 4 s sem aviso novo (no máximo 10 s) e solta tudo numa notificação, a mais importante no título
  const PESO = { erro: 3, voce: 2, ok: 1, nota: 0 };
  let fila = [], ultimo = 0, tQuieto = 0, tMax = 0;
  function soltar() {
    clearTimeout(tQuieto); clearTimeout(tMax); tQuieto = tMax = 0;
    const itens = naFrente() ? fila.filter((x) => x.tipo === "erro") : fila; // voltou para o EditClau na espera: o cartão já basta
    fila = [];
    if (!itens.length) return;
    const notas = itens.filter((x) => x.tipo === "nota"), outros = itens.filter((x) => x.tipo !== "nota");
    if (!outros.length) {
      const u = notas[notas.length - 1];
      return mostrar(notas.length === 1 ? { titulo: u.titulo, corpo: [u.sobre, u.corpo].filter(Boolean).join("\n"), clique: u.clique }
        : { titulo: notas.length + " notas aplicadas", corpo: [u.sobre, "Última: " + (u.corpo || u.titulo)].filter(Boolean).join("\n"), clique: u.clique });
    }
    outros.sort((a, b) => (PESO[b.tipo] ?? 1) - (PESO[a.tipo] ?? 1));
    const top = outros[0], mais = outros.slice(1).filter((x) => x.titulo !== top.titulo).length;
    const extra = [notas.length ? notas.length + (notas.length > 1 ? " notas aplicadas" : " nota aplicada") : "", mais ? "mais " + mais + (mais > 1 ? " avisos" : " aviso") + " no EditClau" : ""].filter(Boolean).join(" · ");
    mostrar({ titulo: top.titulo, corpo: [top.sobre, top.corpo, extra].filter(Boolean).join("\n"), clique: top.clique });
  }
  // o = { tipo: "erro" | "voce" | "ok" | "nota", grupo: "render" | "claude", titulo, corpo, sobre (projeto), clique }
  function aviso(o) {
    if (!o || !o.titulo || !pode()) return;
    const p = pref(); if (!p.on) return;
    if (o.tipo === "erro" ? !p.erros : o.grupo && p[o.grupo] === false) return;
    if (o.tipo !== "erro" && naFrente()) return;
    fila.push(o); ultimo = Date.now();
    clearTimeout(tQuieto); tQuieto = setTimeout(soltar, 4000);
    if (!tMax) tMax = setTimeout(soltar, 10000);
  }

  // tique da janela própria (a cada 8 s com ela minimizada ou atrás de outro programa): quem precisa consultar algo
  // mesmo escondido se inscreve aqui (andamento.js, chat.js); a fila também sai pelo tique, que não é segurado
  const tiques = [];
  const tique = (fn) => { tiques.push(fn); };
  J?.aoTique?.(() => { for (const f of tiques) try { f(); } catch {} if (fila.length && Date.now() - ultimo >= 4000) soltar(); });
  J?.aoClicarNotificacao?.((id) => clicou(id));

  // fim de render, exportação e MP4 final, de qualquer projeto, direto do servidor (/api/eventos)
  const ROT = { render: ["Prévia pronta", "A prévia não renderizou"], exportar: ["Faixas exportadas", "A exportação das faixas falhou"], mp4: ["MP4 final pronto", "O MP4 final falhou"], preparar: ["Timeline pronta", "O preparo da timeline falhou"] };
  const jobAvisado = {}; // id do projeto → quando o servidor avisou o fim (o vigia não repete o "Pronto: …")
  // uma ligação aberta só na janela principal (cada uma ocupa uma das 6 conexões do navegador com o servidor)
  function ouvirServidor() {
    if (!window.EventSource || window.opener) return;
    const es = new EventSource("/api/eventos");
    // servidor sem a rota (ainda não religado) ou desligado: o navegador desiste; tenta de novo em 1 min
    es.onerror = () => { if (es.readyState === EventSource.CLOSED) setTimeout(ouvirServidor, 60000); };
    es.onmessage = (e) => {
      let ev; try { ev = JSON.parse(e.data); } catch { return; }
      if (ev.tipo !== "job" || !ROT[ev.kind] || ev.estado === "cancelado") return;
      jobAvisado[ev.id] = Date.now();
      const ok = ev.estado === "ok";
      aviso({ tipo: ok ? "ok" : "erro", grupo: "render", titulo: ROT[ev.kind][ok ? 0 : 1], sobre: ev.nome || "",
        corpo: ok && ev.seg ? "Levou " + (ev.seg >= 90 ? Math.round(ev.seg / 60) + " min" : ev.seg + " s")
          : ev.motivo === "antivirus" ? "O antivírus barrou o HyperFrames. Peça ao Claude para reinstalar." : "",
        clique: () => { if (ev.id) location.hash = "#/p/" + ev.id; } });
    };
  }
  ouvirServidor();

  window.Notificar = { aviso, tique, pref, gravarPref, pode, jobRecente: (id) => Date.now() - (jobAvisado[id] || 0) < 60000 };
})();
