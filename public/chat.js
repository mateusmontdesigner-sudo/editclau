// EditClau - Criado por Mateus Silva, 2026
// Chat do Claude dentro do projeto (15/12/2026): aba na borda direita da Revisão e da Montagem que abre o painel de
// conversa. O Claude roda no servidor (chat.js da raiz); aqui só se mostra a conversa, se manda mensagem e se responde
// às autorizações. Ctrl+J abre e fecha.
"use strict";
(() => {
  const MODELOS = { opus: "Opus", sonnet: "Sonnet", haiku: "Haiku" };
  const MODOS = { default: "Perguntar antes de mexer", acceptEdits: "Aceitar edições", plan: "Só planejar" };
  const S = { aberto: false, pid: null, conv: null, desde: 0, itens: [], parcial: "", pensando: false, estado: "parado", timer: null, tick: 0, pend: new Map(), uso: null, limite: null, modelo: "opus", modo: "default", sessoes: null, erro: "" };
  const guardado = () => { try { return JSON.parse(sessionStorage.getItem("chat.convs") || "{}"); } catch { return {}; } };
  const guardar = (pid, id) => { const g = guardado(); if (id) g[pid] = id; else delete g[pid]; try { sessionStorage.setItem("chat.convs", JSON.stringify(g)); } catch {} };
  try { Object.assign(S, JSON.parse(localStorage.getItem("chat.prefs") || "{}")); } catch {}
  const prefs = () => { try { localStorage.setItem("chat.prefs", JSON.stringify({ modelo: S.modelo, modo: S.modo })); } catch {} };

  const projetoDaRota = () => { const m = location.hash.match(/^#\/(?:p|montagem)\/([A-Za-z0-9_-]+)/); return m ? m[1] : null; };
  // fora de um projeto a conversa é a geral (Claude aberto na pasta do EditClau)
  const contexto = () => projetoDaRota() || "geral";
  const nomeDo = (pid) => { if (pid === "geral") return "Geral"; try { const p = decodeURIComponent(escape(atob(pid.replace(/-/g, "+").replace(/_/g, "/")))); return p.split(/[\\/]/).filter(Boolean).pop() || "Projeto"; } catch { return "Projeto"; } };
  const $c = (s) => document.querySelector("#chat-painel " + s);

  // ---------- texto: markdown leve, sempre escapado ----------
  const md = (t) => {
    const blocos = []; let s = esc(String(t || ""));
    s = s.replace(/```[a-z0-9]*\n?([\s\S]*?)```/gi, (_, c) => { blocos.push(`<pre><code>${c.replace(/\n$/, "")}</code></pre>`); return `\u0000${blocos.length - 1}\u0000`; });
    s = s.replace(/`([^`\n]+)`/g, "<code>$1</code>").replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
      .replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    const out = []; let lista = null;
    for (const l of s.split("\n")) {
      const li = l.match(/^\s*(?:[-*]|\d+[.)])\s+(.*)$/), h = l.match(/^#{1,4}\s+(.*)$/);
      if (li) { const tipo = /^\s*\d/.test(l) ? "ol" : "ul"; if (lista !== tipo) { if (lista) out.push(`</${lista}>`); out.push(`<${tipo}>`); lista = tipo; } out.push(`<li>${li[1]}</li>`); continue; }
      if (lista) { out.push(`</${lista}>`); lista = null; }
      if (h) out.push(`<p class="ch-h">${h[1]}</p>`); else if (l.trim()) out.push(`<p>${l}</p>`);
    }
    if (lista) out.push(`</${lista}>`);
    return out.join("").replace(/\u0000(\d+)\u0000/g, (_, i) => blocos[i]).replace(/<p>(<pre>[\s\S]*?<\/pre>)<\/p>/g, "$1");
  };
  const tempo = (ms) => ms < 1500 ? "" : ms < 60000 ? Math.round(ms / 1000) + " s" : Math.floor(ms / 60000) + " min " + String(Math.round(ms % 60000 / 1000)).padStart(2, "0") + " s";
  const mil = (n) => n >= 1e6 ? (n / 1e6).toFixed(1).replace(".", ",") + " mi" : n >= 1000 ? Math.round(n / 1000) + " mil" : String(n);
  const ROT = { Read: "Lendo", Write: "Criando", Edit: "Editando", NotebookEdit: "Editando", Grep: "Procurando", Glob: "Procurando arquivos", WebFetch: "Abrindo página", WebSearch: "Pesquisando", Task: "Sub-agente", Agent: "Sub-agente", Skill: "Skill", TodoWrite: "Lista de tarefas", AskUserQuestion: "Pergunta" };
  const rotFerr = (n) => ROT[n] || (/^(bash|power.?shell)$/i.test(n) ? "Comando" : n.startsWith("mcp__") ? "Conector" : n);

  // ---------- desenho ----------
  function montar() {
    if (document.getElementById("chat-painel")) return;
    const p = document.createElement("aside"); p.id = "chat-painel"; p.hidden = true; p.setAttribute("aria-label", "Chat com o Claude");
    p.innerHTML = `
      <header class="ch-cab">
        <b class="ch-tit">Claude</b><span class="ch-proj"></span>
        <button class="ch-i" data-a="sessoes" title="Conversas anteriores">${ic("historico")}</button>
        <button class="ch-i" data-a="nova" title="Nova conversa">${ic("mais")}</button>
        <button class="ch-i" data-a="fechar" title="Fechar (Ctrl+J)">${ic("x")}</button>
      </header>
      <div class="ch-cfg">
        <select data-cfg="modelo" title="Modelo">${Object.entries(MODELOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
        <select data-cfg="modo" title="O que o Claude pode fazer sem perguntar">${Object.entries(MODOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
      </div>
      <div class="ch-lista" hidden></div>
      <div class="ch-msgs" role="log" aria-live="polite"></div>
      <footer class="ch-rod">
        <div class="ch-caixa"><textarea rows="2" placeholder="Escreva para o Claude… (Enter envia, Shift+Enter quebra a linha)" data-fixa></textarea>
          <button class="ch-env" data-a="enviar" title="Enviar">${ic("enviar")}</button></div>
        <div class="ch-uso"></div>
      </footer>`;
    document.body.appendChild(p);
    const bt = document.getElementById("lat-chat"); if (bt) bt.onclick = () => alternar();
    // o painel abre ao lado da barra lateral, como se ela se estendesse
    const lat = document.getElementById("lateral");
    if (lat) new ResizeObserver(posicionar).observe(lat);
    window.addEventListener("resize", posicionar);
    p.addEventListener("click", aoClicar);
    p.addEventListener("change", (e) => { const k = e.target.dataset?.cfg; if (k) mudarCfg(k, e.target.value); });
    const ta = p.querySelector("textarea");
    ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); enviar(); } });
    ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 180) + "px"; });
  }
  const posicionar = () => { const p = document.getElementById("chat-painel"), lat = document.getElementById("lateral"); if (p && lat) p.style.left = Math.round(lat.getBoundingClientRect().right + 8) + "px"; };
  const tela = () => {
    const p = document.getElementById("chat-painel"); if (!p) return;
    p.querySelector(".ch-proj").textContent = S.pid ? "· " + nomeDo(S.pid) : "";
    const trab = S.estado !== "parado";
    for (const s of p.querySelectorAll("[data-cfg]")) { s.value = s.dataset.cfg === "modelo" ? S.modelo : S.modo; s.disabled = trab; }
    const env = p.querySelector(".ch-env"); env.innerHTML = ic(trab ? "pause" : "enviar"); env.title = trab ? "Parar" : "Enviar"; env.dataset.a = trab ? "parar" : "enviar"; env.classList.toggle("parar", trab);
    const m = p.querySelector(".ch-msgs"), noFim = m.scrollHeight - m.scrollTop - m.clientHeight < 80;
    const html = S.itens.map(itemHtml).join("")
      + (S.parcial ? `<div class="ch-b ia">${md(S.parcial)}</div>` : "")
      + (trab && !S.pend.size && !S.parcial ? `<div class="ch-pens"><i></i><i></i><i></i> ${S.pensando ? "Pensando" : "Trabalhando"}…</div>` : "")
      + (S.erro ? `<div class="ch-err">${esc(S.erro)}</div>` : "")
      + (!S.itens.length && !trab ? (S.pid === "geral" ? `<div class="ch-vazio"><b>Converse com o Claude</b><span>Conversa geral, aberta na pasta do EditClau. Para trabalhar num projeto, abra a Revisão ou a Montagem dele: o chat passa a abrir na pasta do projeto.</span></div>` : `<div class="ch-vazio"><b>Converse com o Claude sobre este projeto</b><span>Ele abre na pasta do projeto, com as regras e skills do EditClau. Peça uma montagem, uma conferência ou aplique notas da revisão.</span></div>`) : "");
    if (m._h !== html) { m.innerHTML = html; m._h = html; if (noFim || S.forcaFim) m.scrollTop = m.scrollHeight; S.forcaFim = false; }
    const u = S.uso, uso = p.querySelector(".ch-uso");
    uso.textContent = u && u.turnos ? `Esta conversa: ${mil(u.entrada + u.cache + u.saida)} tokens · ~US$ ${u.custo.toFixed(2)}` + (S.limite?.cinco != null ? ` · limite de 5 h: ${Math.round(S.limite.cinco * 100)}%` : "") : "";
  };
  function itemHtml(it) {
    switch (it.k) {
      case "eu": return `<div class="ch-b eu">${esc(it.texto).replace(/\n/g, "<br>")}</div>`;
      case "texto": return `<div class="ch-b ia">${md(it.texto)}</div>`;
      case "ferr": { const r = S.res?.[it.id]; return `<details class="ch-f${r?.erro ? " erro" : ""}"><summary><span class="ch-fn">${esc(rotFerr(it.nome))}</span> <span class="ch-fr">${esc(it.resumo || "")}</span>${r ? (r.erro ? " <em>falhou</em>" : "") : '<i class="ch-gira"></i>'}</summary>${r?.texto ? `<pre>${esc(r.texto)}</pre>` : ""}</details>`; }
      case "perm": return permHtml(it);
      case "fim": return it.erro ? `<div class="ch-err">${esc(it.erro)}</div>` : `<div class="ch-fim">Pronto${tempo(it.ms) ? " · " + tempo(it.ms) : ""}</div>`;
      case "erro": return `<div class="ch-err">${esc(it.texto)}</div>`;
      default: return "";
    }
  }
  function permHtml(it) {
    if (!S.pend.has(it.rid)) return "";
    if (it.perguntas) return `<div class="ch-perm" data-rid="${it.rid}"><b>O Claude pergunta</b>${it.perguntas.map((q, i) => `<div class="ch-q"><span>${esc(q.question || q.header || "")}</span>${(q.options || []).map((o) => `<label><input type="${q.multiSelect ? "checkbox" : "radio"}" name="q${i}" value="${esc(o.label)}"/> <span>${esc(o.label)}${o.description ? `<small>${esc(o.description)}</small>` : ""}</span></label>`).join("")}</div>`).join("")}<div class="ch-pb"><button class="primary" data-a="responder">Responder</button><button data-a="negar">Pular</button></div></div>`;
    if (it.plano) return `<div class="ch-perm" data-rid="${it.rid}"><b>Plano do Claude</b><div class="ch-plano">${md(it.plano)}</div><div class="ch-pb"><button class="primary" data-a="permitir">Aprovar e executar</button><button data-a="negar">Ainda não</button></div></div>`;
    return `<div class="ch-perm" data-rid="${it.rid}"><b>O Claude quer usar: ${esc(rotFerr(it.nome))}</b><code>${esc(it.resumo || it.descricao || "")}</code>${it.descricao && it.resumo && it.descricao !== it.resumo ? `<small>${esc(it.descricao)}</small>` : ""}<div class="ch-pb"><button class="primary" data-a="permitir">Permitir</button>${it.pode_sempre ? `<button data-a="sempre" title="Não perguntar de novo para isso nesta conversa">Permitir sempre</button>` : ""}<button data-a="negar">Negar</button></div></div>`;
  }

  // ---------- conversa ----------
  function absorver(r) {
    S.conv = r.id; S.estado = r.estado; S.parcial = r.parcial || ""; S.pensando = !!r.pensando; S.uso = r.uso; S.limite = r.limite; S.modelo = r.modelo; S.modo = r.modo;
    S.res ||= {};
    for (const e of r.eventos || []) {
      if (e.k === "res") { S.res[e.id] = e; continue; }
      if (e.k === "perm") S.pend.set(e.rid, e);
      if (e.k === "perm-fim") { S.pend.delete(e.rid); continue; }
      S.itens.push(e);
    }
    S.desde = r.prox;
    if (r.estado !== "aguardando") S.pend.clear();
    // autorização que a tela ainda não tinha pedida: já vem como evento, então só confere o estado
  }
  async function abrirConversa(sessao) {
    S.erro = ""; S.itens = []; S.res = {}; S.pend.clear(); S.desde = 0; S.parcial = ""; S.uso = null;
    try {
      const r = await api("/api/chat/abrir", { method: "POST", body: { id: S.pid, sessao, modelo: S.modelo, modo: S.modo } });
      absorver(r); guardar(S.pid, r.id); S.forcaFim = true;
    } catch (e) { S.erro = e.message; }
    tela(); agendar();
  }
  async function retomarOuNova() {
    const id = guardado()[S.pid];
    if (id) {
      try { const r = await api(`/api/chat/${id}/eventos?desde=0`); S.itens = []; S.res = {}; S.pend.clear(); absorver(r); S.forcaFim = true; tela(); agendar(); return; }
      catch { guardar(S.pid, null); }
    }
    S.conv = null; S.itens = []; S.res = {}; S.estado = "parado"; S.uso = null; S.erro = ""; tela();
  }
  async function enviar() {
    const ta = $c("textarea"), texto = ta.value.trim();
    if (!texto || S.estado !== "parado") return;
    S.erro = "";
    try {
      if (!S.conv) { await abrirConversa(null); if (!S.conv) return; }
      ta.value = ""; ta.style.height = "auto";
      const r = await api(`/api/chat/${S.conv}/enviar`, { method: "POST", body: { texto, desde: S.desde } });
      S.forcaFim = true; absorver(r); tela(); agendar();
    } catch (e) { S.erro = e.message; tela(); }
  }
  async function buscar() {
    if (!S.aberto || !S.conv) return;
    try { absorver(await api(`/api/chat/${S.conv}/eventos?desde=${S.desde}`)); tela(); }
    catch (e) { if (e.status === 404) { guardar(S.pid, null); S.conv = null; S.estado = "parado"; S.erro = "A conversa foi encerrada. Mande uma mensagem para começar outra (o histórico fica em Conversas)."; tela(); } }
  }
  function agendar() {
    clearTimeout(S.timer);
    if (!S.aberto || !S.conv) return;
    S.timer = setTimeout(async () => { await buscar(); agendar(); }, S.estado === "parado" ? 2500 : 450);
  }
  async function mudarCfg(k, v) {
    if (k === "modelo") S.modelo = v; else S.modo = v; prefs();
    if (S.conv) { try { absorver(await api(`/api/chat/${S.conv}/config`, { method: "POST", body: { [k]: v } })); } catch (e) { S.erro = e.message; } }
    tela();
  }
  async function listarSessoes() {
    const l = $c(".ch-lista");
    if (!l.hidden) { l.hidden = true; return; }
    l.hidden = false; l.innerHTML = '<div class="ch-ls-v">Carregando…</div>';
    try {
      const ss = await api("/api/chat/sessoes?id=" + encodeURIComponent(S.pid));
      l.innerHTML = ss.length ? ss.map((s) => `<button data-a="sessao" data-s="${s.id}"><b>${esc(s.titulo)}</b><small>${new Date(s.em).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}${s.aberta ? " · aberta aqui" : ""}</small></button>`).join("") : '<div class="ch-ls-v">Nenhuma conversa neste projeto ainda.</div>';
    } catch (e) { l.innerHTML = `<div class="ch-ls-v">${esc(e.message)}</div>`; }
  }
  async function aoClicar(e) {
    const b = e.target.closest("[data-a]"); if (!b) return;
    const a = b.dataset.a;
    if (a === "fechar") return alternar(false);
    if (a === "enviar") return enviar();
    if (a === "parar") { try { await api(`/api/chat/${S.conv}/parar`, { method: "POST", body: {} }); } catch {} return; }
    if (a === "sessoes") return listarSessoes();
    if (a === "sessao") { $c(".ch-lista").hidden = true; return abrirConversa(b.dataset.s); }
    if (a === "nova") { $c(".ch-lista").hidden = true; if (S.conv) api(`/api/chat/${S.conv}/fechar`, { method: "POST", body: {} }).catch(() => {}); guardar(S.pid, null); S.conv = null; S.itens = []; S.res = {}; S.pend.clear(); S.estado = "parado"; S.uso = null; S.erro = ""; clearTimeout(S.timer); tela(); $c("textarea").focus(); return; }
    const card = b.closest(".ch-perm"); if (!card) return;
    const rid = card.dataset.rid, corpo = { rid, permitir: a !== "negar", sempre: a === "sempre" };
    if (a === "responder") {
      const resp = {}; card.querySelectorAll(".ch-q").forEach((q) => { const marcados = [...q.querySelectorAll("input:checked")].map((i) => i.value); resp[q.firstElementChild.textContent] = marcados.join(", "); });
      corpo.respostas = resp; corpo.permitir = true;
    }
    S.pend.delete(rid); tela();
    try { await api(`/api/chat/${S.conv}/permissao`, { method: "POST", body: corpo }); buscar(); } catch (er) { S.erro = er.message; tela(); }
  }

  // ---------- abrir, fechar, seguir a rota ----------
  function alternar(abrir) {
    const p = document.getElementById("chat-painel"); if (!p) return;
    S.aberto = abrir ?? !S.aberto;
    p.hidden = !S.aberto; document.body.classList.toggle("chat-aberto", S.aberto); document.getElementById("lat-chat")?.classList.toggle("on", S.aberto); posicionar(); setTimeout(() => window.dispatchEvent(new Event("resize")), 220);
    if (!S.aberto) { clearTimeout(S.timer); return; }
    S.pid = contexto();
    tela(); retomarOuNova().then(() => $c("textarea").focus());
  }
  function aoMudarRota() {
    montar();
    const pid = contexto();
    if (S.aberto && pid !== S.pid) { clearTimeout(S.timer); S.pid = pid; S.conv = null; S.itens = []; S.res = {}; S.pend.clear(); S.estado = "parado"; tela(); retomarOuNova(); }
  }
  document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "j" && !/^(INPUT|SELECT)$/.test(document.activeElement?.tagName)) { e.preventDefault(); alternar(); } });
  window.addEventListener("hashchange", aoMudarRota);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) buscar(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", aoMudarRota); else aoMudarRota();
})();
