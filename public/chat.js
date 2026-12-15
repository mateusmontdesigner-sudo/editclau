// EditClau - Criado por Mateus Silva, 2026
// Chat do Claude dentro do projeto (15/12/2026): aba na borda direita da Revisão e da Montagem que abre o painel de
// conversa. O Claude roda no servidor (chat.js da raiz); aqui só se mostra a conversa, se manda mensagem e se responde
// às autorizações. Ctrl+J abre e fecha.
"use strict";
(() => {
  const MODELOS = { opus: "Opus", sonnet: "Sonnet", haiku: "Haiku" };
  const MODOS = { default: "Perguntar antes de mexer", acceptEdits: "Aceitar edições", auto: "Automático", plan: "Só planejar" };
  const MODELOS_DESC = { opus: "O mais capaz (recomendado para montar e revisar)", sonnet: "Equilibrado, gasta menos", haiku: "Rápido e o mais barato" };
  const MODOS_CURTO = { default: "Perguntar antes", acceptEdits: "Aceitar edições", auto: "Automático", plan: "Só planejar" };
  const MODOS_DESC = { default: "Pede permissão antes de editar ou rodar", acceptEdits: "Edita arquivos sem perguntar; comandos ainda pedem", auto: "Roda sozinho o que é seguro e só pergunta o que for arriscado (como o app)", plan: "Só mostra o plano, não mexe em nada" };
  const S = { abertos: new Set(), aberto: false, pid: null, rota: null, conv: null, desde: 0, itens: [], parcial: "", pensando: false, estado: "parado", timer: null, tick: 0, pend: new Map(), uso: null, limite: null, contexto: null, titulo: null, sessaoId: null, anexos: [], projetos: null, nomes: {}, ss: null, busca: "", modelo: "opus", modo: "default", sessoes: null, erro: "", cmds: {}, verArq: false, todas: false, agrupar: "pasta", fechadas: new Set(), confirma: null, pastaConv: null, cmdsCarr: null, sug: null, sugFecha: null, sugQ: null };
  // os limites de 5 h e 7 d são da conta, não da conversa: o último valor lido vale até o Claude informar um novo
  try { const l = JSON.parse(localStorage.getItem("chat.limite") || "null"); if (l) S.limite = l; } catch {}
  const guardado = () => { try { return JSON.parse(sessionStorage.getItem("chat.convs") || "{}"); } catch { return {}; } };
  const guardar = (pid, id) => { const g = guardado(); if (id) g[pid] = id; else delete g[pid]; try { sessionStorage.setItem("chat.convs", JSON.stringify(g)); } catch {} };
  try { Object.assign(S, JSON.parse(localStorage.getItem("chat.prefs") || "{}")); } catch {}
  const prefs = () => { try { localStorage.setItem("chat.prefs", JSON.stringify({ modelo: S.modelo, modo: S.modo })); } catch {} };
  // jeito de ver o histórico (agrupar por pasta ou data, pastas recolhidas): lembrado neste navegador
  try { const hp = JSON.parse(localStorage.getItem("chat.hist") || "{}"); if (hp.agrupar === "data" || hp.agrupar === "pasta") S.agrupar = hp.agrupar; if (hp.todas === true) S.todas = true; if (Array.isArray(hp.fechadas)) S.fechadas = new Set(hp.fechadas.slice(0, 200)); } catch {}
  const guardaHist = () => { try { localStorage.setItem("chat.hist", JSON.stringify({ agrupar: S.agrupar, todas: S.todas, fechadas: [...S.fechadas] })); } catch {} };

  const projetoDaRota = () => { const m = location.hash.match(/^#\/(?:p|montagem)\/([A-Za-z0-9_-]+)/); return m ? m[1] : null; };
  // fora de um projeto a conversa é a geral (Claude aberto na pasta do EditClau)
  const contexto = () => projetoDaRota() || "geral";
  const nomeDo = (pid) => { if (pid === "geral") return "Geral"; try { const p = decodeURIComponent(escape(atob(pid.replace(/-/g, "+").replace(/_/g, "/")))); return p.split(/[\\/]/).filter(Boolean).pop() || "Projeto"; } catch { return "Projeto"; } };
  const $c = (s) => document.querySelector("#chat-painel " + s);

  // ---------- texto: markdown como o do app do Claude, sempre escapado ----------
  // Blocos: títulos (# a ######), citação (>), linha (---), listas com níveis e tarefas, tabelas com alinhamento, código com ou sem fecho
  // (o texto chega aos poucos). Em linha: `código`, **negrito**, *itálico*, ~~riscado~~, [link](url) e endereços soltos.
  const md = (t) => {
    const cod = []; // blocos de código guardados; viram uma linha só (\u0000n\u0000) até o fim
    let s = esc(String(t || "")).replace(/\r/g, "");
    s = s.replace(/```([a-z0-9+#-]*)[ \t]*\n?([\s\S]*?)(?:```|$)/gi, (_, lg, c) => { cod.push(`<pre${lg ? ` data-lg="${lg}"` : ""}><code>${c.replace(/\n$/, "")}</code></pre>`); return `\n\u0000${cod.length - 1}\u0000\n`; });
    const inl = (x) => {
      const k = [];
      x = x.replace(/`([^`\n]+)`/g, (_, c) => { k.push(`<code>${c}</code>`); return `\u0001${k.length - 1}\u0001`; });
      x = x.replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
        .replace(/(^|[\s(])(https?:\/\/[^\s<)]*[^\s<).,;:!?])/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>')
        .replace(/\*\*(?=\S)([^\n]+?)(?<=\S)\*\*/g, "<b>$1</b>").replace(/__(?=\S)([^\n]+?)(?<=\S)__/g, "<b>$1</b>")
        .replace(/(^|[^*\w])\*(?=[^\s*])([^*\n]+?)(?<=[^\s*])\*(?![*\w])/g, "$1<i>$2</i>").replace(/(^|[^_\w])_(?=[^\s_])([^_\n]+?)(?<=[^\s_])_(?![_\w])/g, "$1<i>$2</i>")
        .replace(/~~(?=\S)([^\n]+?)(?<=\S)~~/g, "<s>$1</s>");
      return x.replace(/\u0001(\d+)\u0001/g, (_, n) => k[n]);
    };
    const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/, HR = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/, TIT = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/, CIT = /^\s{0,3}&gt;\s?(.*)$/, TAB = /^\s*\|.*\|\s*$/, COD = /^\u0000(\d+)\u0000$/;
    const inicio = (l) => !l.trim() || COD.test(l) || HR.test(l) || TIT.test(l) || CIT.test(l) || ITEM.test(l) || TAB.test(l);
    const blocos = (ls) => {
      const out = []; let i = 0; const n = ls.length;
      while (i < n) {
        const l = ls[i]; let m;
        if (!l.trim()) { i++; continue; }
        if ((m = l.match(COD))) { out.push(cod[+m[1]]); i++; continue; }
        if (HR.test(l)) { out.push("<hr>"); i++; continue; }
        if ((m = l.match(TIT))) { out.push(`<div class="ch-h ch-h${m[1].length}" role="heading" aria-level="${m[1].length}">${inl(m[2])}</div>`); i++; continue; }
        if (CIT.test(l)) { const q = []; while (i < n && CIT.test(ls[i])) { q.push(ls[i].match(CIT)[1]); i++; } out.push(`<blockquote>${blocos(q)}</blockquote>`); continue; }
        if (TAB.test(l)) {
          const rs = []; while (i < n && TAB.test(ls[i])) { rs.push(ls[i].trim().slice(1, -1).split("|").map((x) => x.trim())); i++; }
          const sep = rs.findIndex((r) => r.every((x) => /^:?-{2,}:?$/.test(x))), al = sep > 0 ? rs[sep].map((x) => (/^:.*:$/.test(x) ? "center" : /:$/.test(x) ? "right" : "")) : [];
          const lin = rs.filter((r, k) => k !== sep), cel = (c, k, tag) => `<${tag}${al[k] ? ` style="text-align:${al[k]}"` : ""}>${inl(c)}</${tag}>`;
          out.push(`<div class="ch-tb"><table>${lin.map((r, k) => `<tr>${r.map((c, q) => cel(c, q, k ? "td" : "th")).join("")}</tr>`).join("")}</table></div>`); continue;
        }
        if (ITEM.test(l)) {
          const pilha = []; let h = "";
          while (i < n) {
            const x = ls[i];
            if (!x.trim()) { let j = i + 1; while (j < n && !ls[j].trim()) j++; if (j < n && ITEM.test(ls[j])) { i = j; continue; } break; }
            const it = x.match(ITEM);
            if (!it) { if (/^\s{2,}\S/.test(x) && !COD.test(x.trim()) && pilha.length) { h += "<br>" + inl(x.trim()); i++; continue; } break; }
            const ind = it[1].replace(/\t/g, "  ").length, tipo = /\d/.test(it[2]) ? "ol" : "ul";
            while (pilha.length > 1 && ind < pilha[pilha.length - 1].ind) h += "</li></" + pilha.pop().tipo + ">";
            const topo = pilha[pilha.length - 1];
            if (!topo || ind >= topo.ind + 2) { const ini = tipo === "ol" && parseInt(it[2], 10) !== 1 ? ` start="${parseInt(it[2], 10)}"` : ""; h += `<${tipo}${ini}>`; pilha.push({ tipo, ind }); }
            else { h += "</li>"; if (topo.tipo !== tipo) { h += `</${topo.tipo}><${tipo}>`; topo.tipo = tipo; } }
            const tf = it[3].match(/^\[([ xX])\]\s+(.*)$/);
            h += tf ? `<li class="ch-tf${tf[1] === " " ? "" : " ok"}">${inl(tf[2])}` : `<li>${inl(it[3])}`;
            i++;
          }
          while (pilha.length) h += "</li></" + pilha.pop().tipo + ">";
          out.push(h); continue;
        }
        const par = []; while (i < n && !(par.length && inicio(ls[i]))) { par.push(inl(ls[i].trim())); i++; }
        out.push(`<p>${par.join("<br>")}</p>`);
      }
      return out.join("");
    };
    return blocos(s.split("\n"));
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
        <div class="ch-tb"><b class="ch-tit">Nova conversa</b><span class="ch-proj" hidden>${ic("pasta")}<span></span></span></div>
        <div class="ch-acoes" role="toolbar" aria-label="Conversa">
          <button class="ch-i" data-a="sessoes" title="Conversas anteriores">${ic("historico")}</button>
          <button class="ch-i" data-a="nova" title="Nova conversa">${ic("mais1")}</button>
          <i class="ch-sep" aria-hidden="true"></i>
          <button class="ch-i" data-a="fechar" title="Fechar (Ctrl+J)">${ic("x")}</button>
        </div>
      </header>
      <div class="ch-msgs" role="log" aria-live="polite"></div>
      <footer class="ch-rod">
        <div class="ch-uso"></div>
        <div class="ch-caixa">
          <div class="ch-sug" hidden role="listbox" aria-label="Comandos"></div>
          <div class="ch-anexos" hidden></div>
          <div class="ch-lin">
            <button class="ch-mais" data-a="menu-mais" title="Anexar arquivos e mais opções">${ic("mais1")}</button>
            <textarea rows="1" placeholder="Escreva para o Claude…" title="Enter envia, Shift+Enter quebra a linha. Cole ou arraste imagens aqui para anexar." data-fixa></textarea>
            <button class="ch-env" data-a="enviar" title="Enviar">${ic("enviar")}</button>
          </div>
        </div>
        <div class="ch-pe">
          <button class="ch-chip ch-pasta" data-a="menu-pasta" title="Pasta onde o Claude trabalha (clique para trocar)">${ic("pasta")}<span></span>${ic("baixo", "seta")}</button>
          <button class="ch-chip" data-a="menu-modo" title="O que o Claude pode fazer sem perguntar">${ic("trava")}<span></span>${ic("baixo", "seta")}</button>
          <span class="ch-esp"></span>
          <i class="ch-gira" hidden></i>
          <button class="ch-chip" data-a="menu-modelo" title="Modelo"><span></span>${ic("baixo", "seta")}</button>
        </div>
      </footer>
      <div class="ch-menu" hidden></div>`;
    document.body.appendChild(p);
    const bt = document.getElementById("lat-chat"); if (bt) bt.onclick = () => alternar();
    // o painel abre ao lado da barra lateral, como se ela se estendesse
    const lat = document.getElementById("lateral");
    if (lat) new ResizeObserver(posicionar).observe(lat);
    window.addEventListener("resize", posicionar);
    p.addEventListener("click", aoClicar);
    // grupos de ferramentas abertos pelo editor continuam abertos quando a tela se redesenha
    p.addEventListener("toggle", (e) => { const d = e.target, k = d.dataset?.k; if (k) { if (d.open) S.abertos.add(k); else S.abertos.delete(k); } }, true);
    // histórico de conversas: popup ao lado direito do painel (fica fora dele para não ser cortado)
    const h = document.createElement("aside"); h.id = "chat-hist"; h.hidden = true; h.setAttribute("aria-label", "Conversas anteriores");
    h.innerHTML = `<div class="ch-hc"><b class="ch-hn">Conversas</b><span class="ch-hq"></span><button class="ch-i" data-a="fecha-hist" title="Fechar (Esc)">${ic("x")}</button></div>
      <div class="ch-ht" role="tablist" aria-label="Conversas ativas ou arquivadas"><button role="tab" data-a="aba" data-v="ativas">Ativas</button><button role="tab" data-a="aba" data-v="arq">${ic("arquivar")}Arquivadas</button></div>
      <label class="ch-hb">${ic("busca")}<input type="search" placeholder="Buscar conversas…" autocomplete="off"/></label>
      <div class="ch-hf"><div class="ch-seg" role="group" aria-label="De quais pastas"><button data-a="escopo" data-v="uma">Esta pasta</button><button data-a="escopo" data-v="todas">${ic("pasta")}Todas as pastas</button></div>
        <div class="ch-seg ch-seg-g" role="group" aria-label="Como agrupar"><button data-a="agrupar" data-v="pasta">Por pasta</button><button data-a="agrupar" data-v="data">Por data</button></div></div>
      <div class="ch-hl"></div>`;
    document.body.appendChild(h);
    // confirmação de excluir fica dentro da própria linha: clicar em qualquer outro lugar do popup a desfaz (fase de captura, antes do clique agir)
    h.addEventListener("click", (e) => { if (S.confirma && !e.target.closest(".ch-hi.conf, [data-a=excluir]")) { S.confirma = null; queueMicrotask(desenhaHist); } }, true);
    h.addEventListener("click", aoClicar);
    h.querySelector("input").addEventListener("input", (e) => { S.busca = e.target.value; desenhaHist(); });
    document.addEventListener("click", (e) => {
      // o caminho do clique é lido do evento (não do alvo): clicar num botão da lista a redesenha e o alvo já sai da página quando este código roda
      const via = (sel) => e.composedPath().some((n) => n.matches?.(sel));
      if (!via("#chat-painel .ch-menu, #chat-painel [data-a^=menu-]")) fechaMenu();
      if (!h.hidden && !via("#chat-hist, #chat-painel [data-a=sessoes], #chat-painel .ch-menu")) fechaHist();
    });
    // Esc: primeiro desfaz a pergunta de excluir, se estiver aberta; só depois fecha o histórico
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (S.confirma && !h.hidden) { S.confirma = null; desenhaHist(); return; } fechaMenu(); fechaHist(); } });
    const ta = p.querySelector("textarea");
    ta.addEventListener("keydown", (e) => {
      // com a lista de comandos aberta, as setas escolhem, Enter/Tab aceitam e Esc fecha
      if (S.sug?.itens.length && !e.isComposing) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = S.sug.itens.length; S.sug.sel = (S.sug.sel + (e.key === "ArrowDown" ? 1 : n - 1)) % n; desenhaSug(); return; }
        if (e.key === "Enter" || e.key === "Tab") { if (e.shiftKey && e.key === "Enter") return; e.preventDefault(); return escolheSug(S.sug.sel); }
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); S.sugFecha = ta.value; return atualizaSug(); }
      }
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); enviar(); }
    });
    ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 180) + "px"; S.sugFecha = null; atualizaSug(); });
    p.addEventListener("mousedown", (e) => { if (e.target.closest(".ch-sug")) e.preventDefault(); }); // clicar na lista não tira o foco da caixa
    // colar imagem (Ctrl+V) ou arrastar arquivos para a caixa: viram anexo
    ta.addEventListener("paste", (e) => { const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); subirArquivos(fs); } });
    p.addEventListener("dragover", (e) => { if (e.dataTransfer?.types?.includes("Files")) { e.preventDefault(); p.classList.add("solta"); } });
    p.addEventListener("dragleave", (e) => { if (!p.contains(e.relatedTarget)) p.classList.remove("solta"); });
    p.addEventListener("drop", (e) => { p.classList.remove("solta"); const fs = [...(e.dataTransfer?.files || [])]; if (fs.length) { e.preventDefault(); subirArquivos(fs); } });
  }
  const posicionar = () => { const p = document.getElementById("chat-painel"), lat = document.getElementById("lateral"); if (p && lat) p.style.left = Math.round(lat.getBoundingClientRect().right + 8) + "px"; posicionaHist(); };
  const nomePasta = (pid) => (pid === "geral" ? "Geral" : S.nomes[pid] || nomeDo(pid));
  const tela = () => {
    const p = document.getElementById("chat-painel"); if (!p) return;
    const tit = p.querySelector(".ch-tit"), nome = S.titulo || "Nova conversa"; if (tit.textContent !== nome) { tit.textContent = nome; tit.title = nome; }
    const nomeP = S.pastaConv || (S.pid ? nomePasta(S.pid) : "");
    const proj = p.querySelector(".ch-proj"); proj.hidden = !nomeP; proj.title = nomeP ? "Pasta da conversa: " + nomeP : ""; proj.querySelector("span").textContent = nomeP;
    const trab = S.estado !== "parado";
    p.querySelector(".ch-pasta span").textContent = nomeP;
    desenhaAnexos();
    p.querySelector("[data-a=menu-modo] span").textContent = MODOS_CURTO[S.modo] || S.modo;
    p.querySelector("[data-a=menu-modelo] span").textContent = MODELOS[S.modelo] || S.modelo;
    for (const b of p.querySelectorAll("[data-a=menu-modo], [data-a=menu-modelo]")) b.disabled = trab;
    p.querySelector(".ch-pe .ch-gira").hidden = !trab;
    const env = p.querySelector(".ch-env"); env.innerHTML = ic(trab ? "pause" : "enviar"); env.title = trab ? "Parar" : "Enviar"; env.dataset.a = trab ? "parar" : "enviar"; env.classList.toggle("parar", trab);
    const m = p.querySelector(".ch-msgs"), noFim = m.scrollHeight - m.scrollTop - m.clientHeight < 80;
    // ferramentas em sequência viram uma linha só, recolhida (como no app); o resto sai item a item
    const partes = []; let grupo = [];
    const fechaGrupo = () => { if (grupo.length) { partes.push(grupoHtml(grupo)); grupo = []; } };
    S.itens.forEach((it, i) => { if (it.k === "ferr") { grupo.push(it); return; } const h = itemHtml(it, i); if (h) { fechaGrupo(); partes.push(h); } });
    fechaGrupo();
    const html = partes.join("")
      + (S.parcial ? `<div class="ch-b ia">${md(S.parcial)}</div>` : "")
      + (trab && !S.pend.size && !S.parcial ? `<div class="ch-pens"><i></i><i></i><i></i> ${S.pensando ? "Pensando" : "Trabalhando"}…</div>` : "")
      + (S.erro ? `<div class="ch-err">${esc(S.erro)}</div>` : "")
      + loginHtml()
      + (!S.itens.length && !trab ? (S.pid === "geral" ? `<div class="ch-vazio">${ic("claude")}<b>Converse com o Claude</b><span>Conversa geral, aberta na pasta do EditClau. Para trabalhar num projeto, abra a Revisão ou a Montagem dele: o chat passa a abrir na pasta do projeto.</span></div>` : `<div class="ch-vazio">${ic("claude")}<b>Converse com o Claude sobre este projeto</b><span>Ele abre na pasta do projeto, com as regras e skills do EditClau. Peça uma montagem, uma conferência ou aplique notas da revisão.</span></div>`) : "");
    if (m._h !== html) { m.innerHTML = html; m._h = html; if (noFim || S.forcaFim) m.scrollTop = m.scrollHeight; S.forcaFim = false; }
    // barra de uso em cima da caixa, como no app: contexto da conversa | limites da conta | tokens e custo desta conversa
    const u = S.uso, seg = [], uso = p.querySelector(".ch-uso"), cx = S.contexto, pc = cx ? Math.min(100, Math.round(cx.usado / cx.janela * 100)) : 0;
    seg.push({ t: `Contexto ${pc}%`, dica: cx ? `${mil(cx.usado)} de ${mil(cx.janela)} tokens da janela de contexto desta conversa` : "A conversa ainda não usou contexto", alerta: pc >= 80 });
    if (S.limite?.cinco != null) seg.push({ t: `Limite 5 h ${Math.round(S.limite.cinco * 100)}%`, dica: "Quanto do limite de 5 horas do plano já foi usado", alerta: S.limite.cinco >= .8 });
    if (S.limite?.sete != null) seg.push({ t: `Limite 7 d ${Math.round(S.limite.sete * 100)}%`, dica: "Quanto do limite de 7 dias do plano já foi usado", alerta: S.limite.sete >= .8 });
    if (u && u.turnos) seg.push({ t: `${mil(u.entrada + u.cache + u.saida)} tokens · ~US$ ${u.custo.toFixed(2).replace(".", ",")}`, dica: "Consumo desta conversa desde que o chat foi aberto (o custo é a estimativa da API)", fraco: true });
    const uh = seg.map((s) => `<span${s.alerta ? ' class="alerta"' : s.fraco ? ' class="fraco"' : ""} title="${esc(s.dica)}">${esc(s.t)}</span>`).join(""); if (uso._h !== uh) { uso.innerHTML = uh; uso._h = uh; }
  };
  // o Claude deste PC não está pronto (não achou ou sem conta entrada): explica o que fazer, em vez de só falhar ao enviar
  function loginHtml() {
    const l = S.login; if (!l || (l.achou && l.logado !== false)) return "";
    if (!l.achou) return `<div class="ch-perm"><b>O Claude Code não foi encontrado neste computador</b><small>Instale o app do Claude (ele traz o Claude Code) ou rode <code>npm install -g @anthropic-ai/claude-code</code> num terminal. A conferência completa está no assistente de boas-vindas.</small><div class="ch-pb"><button data-a="rechecar">Conferir de novo</button></div></div>`;
    return `<div class="ch-perm"><b>Falta entrar na conta do Claude</b><small>O chat usa o Claude Code deste PC, que tem um login à parte do app. Clique em Entrar, faça o login no navegador e cole aqui o código que a página mostrar.</small><div class="ch-pb"><button class="primary" data-a="entrar">Entrar na conta do Claude</button><button data-a="rechecar">Já entrei, conferir</button></div></div>`;
  }
  // janela "Entrar na conta do Claude": abre o login no navegador (claude auth login, pelo servidor) e recebe o código que a página mostra
  window.entrarNoClaude = () => new Promise((resolve) => {
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<form class="in ch-ent" style="max-width:460px"><h3 style="margin:0 0 8px">Entrar na conta do Claude</h3>
      <ol><li>Entre na sua conta na página que abrimos no navegador. <a class="ch-ent-url" target="_blank" rel="noopener" hidden>Abrir de novo</a></li>
      <li>A página vai mostrar um código. Copie e cole aqui:</li></ol>
      <input class="ch-ent-cod" placeholder="Cole o código aqui" autocomplete="off" spellcheck="false" style="width:100%" />
      <p class="hint ch-ent-st">Abrindo o navegador…</p>
      <div class="row" style="justify-content:flex-end;margin-top:6px"><button type="button" class="ghost" data-x>Cancelar</button><button class="primary" data-ok>Confirmar</button></div></form>`;
    const st = m.querySelector(".ch-ent-st"), link = m.querySelector(".ch-ent-url"), inp = m.querySelector("input"), btn = m.querySelector("[data-ok]");
    let vivo = true, tm = null;
    const fim = (ok) => { vivo = false; clearTimeout(tm); m.remove(); if (!ok) api("/api/chat/entrar/cancelar", { method: "POST", body: {} }).catch(() => {}); resolve(ok); };
    const mostra = (r) => {
      if (r.url && /^https:\/\/(claude\.(com|ai)|platform\.claude\.com|anthropic\.com)\//.test(r.url)) { link.href = r.url; link.hidden = false; }
      if (r.estado === "ok") { try { toast("Conta do Claude entrada"); } catch {} return fim(true); }
      btn.disabled = r.estado === "confirmando";
      st.textContent = r.estado === "confirmando" ? "Conferindo o código…" : r.erro || (r.estado === "erro" ? "O login não foi concluído." : "Esperando você entrar e colar o código.");
      st.className = "hint ch-ent-st" + (r.erro || r.estado === "erro" ? " err" : "");
      if (r.estado === "erro") btn.textContent = "Tentar de novo";
    };
    const sonda = async () => { if (!vivo) return; try { mostra(await api("/api/chat/entrar")); } catch {} tm = setTimeout(sonda, 1500); };
    m.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      try {
        if (btn.textContent === "Tentar de novo") { btn.textContent = "Confirmar"; mostra(await api("/api/chat/entrar", { method: "POST", body: {} })); return; }
        mostra(await api("/api/chat/entrar/codigo", { method: "POST", body: { codigo: inp.value } })); inp.value = "";
      } catch (er) { st.textContent = er.message; st.className = "hint ch-ent-st err"; }
    };
    m.onclick = (e) => { if (e.target.closest("[data-x]")) fim(false); };
    m.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") fim(false); });
    document.body.appendChild(m); inp.focus();
    api("/api/chat/entrar", { method: "POST", body: {} }).then(mostra).catch((er) => { st.textContent = er.message; st.className = "hint ch-ent-st err"; }).finally(sonda);
  });
  async function conferirLogin() { try { S.login = (await api("/api/chat/estado")).login; } catch {} tela(); }
  // verbo no passado para a linha recolhida das ferramentas
  const PASSADO = { Read: "Leu arquivo", Write: "Criou arquivo", Edit: "Editou arquivo", NotebookEdit: "Editou arquivo", Grep: "Procurou", Glob: "Listou arquivos", WebFetch: "Abriu página", WebSearch: "Pesquisou", Task: "Chamou sub-agente", Agent: "Chamou sub-agente", Skill: "Carregou skill", TodoWrite: "Atualizou a lista", AskUserQuestion: "Perguntou" };
  const passado = (n) => PASSADO[n] || (/^(bash|power.?shell)$/i.test(n) ? "Rodou comando" : n.startsWith("mcp__") ? "Usou conector" : n);
  function grupoHtml(g) {
    const falhas = g.filter((it) => S.res?.[it.id]?.erro).length, rodando = g.some((it) => !S.res?.[it.id]);
    const rotulos = [...new Set(g.map((it) => passado(it.nome)))];
    let t;
    if (g.length === 1) t = passado(g[0].nome) + (g[0].resumo ? " " + g[0].resumo : "");
    else { const mostra = rotulos.slice(0, 2), resto = g.length - mostra.length; t = mostra.join(", ") + (resto > 0 ? ` e mais ${resto} ${resto === 1 ? "ação" : "ações"}` : ""); }
    const k = "g" + g[0].id, aberto = S.abertos.has(k);
    const linhas = g.map((it) => { const r = S.res?.[it.id]; return `<details class="ch-f${r?.erro ? " erro" : ""}" data-k="f${it.id}"${S.abertos.has("f" + it.id) ? " open" : ""}><summary><span class="ch-fn">${esc(rotFerr(it.nome))}</span> <span class="ch-fr">${esc(it.resumo || "")}</span>${r ? (r.erro ? " <em>falhou</em>" : "") : '<i class="ch-gira"></i>'}</summary>${r?.texto ? `<pre>${esc(r.texto)}</pre>` : ""}</details>`; }).join("");
    return `<details class="ch-fg" data-k="${k}"${aberto ? " open" : ""}><summary><span class="ch-fs">${esc(t)}${falhas ? `, <em>${falhas} falhou</em>` : ""}</span>${rodando ? '<i class="ch-gira"></i>' : ""}</summary><div class="ch-fl">${linhas}</div></details>`;
  }
  function itemHtml(it, i) {
    switch (it.k) {
      case "eu": return `<div class="ch-b eu">${esc(it.texto).replace(/\n/g, "<br>")}${it.anexos?.length ? `<div class="ch-bax">${it.anexos.map((n) => `<span class="ch-ax">${ic("clipe")}<span>${esc(n)}</span></span>`).join("")}</div>` : ""}</div>`;
      case "texto": return `<div class="ch-b ia">${md(it.texto)}</div>`;
      case "perm": return permHtml(it);
      case "fim": return it.parou ? `<div class="ch-fim">Interrompido</div>` : it.erro ?`<div class="ch-err">${esc(it.erro)}</div>` : `<div class="ch-fim"><button class="ch-i" data-a="copiar" data-i="${i}" title="Copiar a resposta">${ic("copiar")}</button><span>Pronto${tempo(it.ms) ? " · " + tempo(it.ms) : ""}</span></div>`;
      case "erro": return `<div class="ch-err">${esc(it.texto)}</div>`;
      default: return "";
    }
  }
  // ---------- menus do rodapé (+, modo, modelo) ----------
  const fechaMenu = () => { const m = document.querySelector("#chat-painel .ch-menu"); if (m) { m.hidden = true; m._de = null; } };
  function abreMenu(ancora, html) {
    const p = document.getElementById("chat-painel"), m = p.querySelector(".ch-menu");
    if (!m.hidden && m._de === ancora) return fechaMenu();
    m.innerHTML = html; m._de = ancora; m.hidden = false;
    const r = ancora.getBoundingClientRect(), pr = p.getBoundingClientRect(), direita = r.left + r.width / 2 > pr.left + pr.width / 2;
    m.style.bottom = Math.round(pr.bottom - r.top + 6) + "px"; m.style.top = "auto";
    if (direita) { m.style.right = Math.max(8, Math.round(pr.right - r.right)) + "px"; m.style.left = "auto"; } else { m.style.left = Math.max(8, Math.round(r.left - pr.left)) + "px"; m.style.right = "auto"; }
  }
  const opMenu = (a, k, v, tit, desc, atual) => `<button data-a="${a}" data-k="${k}" data-v="${v}"><span>${esc(tit)}${desc ? `<small>${esc(desc)}</small>` : ""}</span>${atual ? ic("ok", "ck") : ""}</button>`;
  const menuModos = () => `<div class="ch-ms">Modo de permissão</div>` + Object.entries(MODOS).map(([v, t]) => opMenu("cfg", "modo", v, t, MODOS_DESC[v], S.modo === v)).join("");
  const menuModelos = () => `<div class="ch-ms">Modelo</div>` + Object.entries(MODELOS).map(([v, t]) => opMenu("cfg", "modelo", v, t, MODELOS_DESC[v], S.modelo === v)).join("");
  const menuMais = () => `<button data-a="anexar"><span>Adicionar arquivos ou fotos</span>${ic("clipe")}</button><button data-a="barra"><span>Comandos de barra<small>Skills e comandos com /</small></span><b class="ch-k">/</b></button><hr><button data-a="nova"><span>Nova conversa</span>${ic("mais1")}</button><button data-a="sessoes"><span>Conversas anteriores</span>${ic("historico")}</button>` + (S.estado === "parado" ? `<hr>` + menuModos() : "");
  // pasta onde o Claude trabalha: Geral (a do EditClau) ou um projeto; cada pasta guarda a própria conversa aberta
  const menuPastas = (lista) => `<div class="ch-ms">Pasta do Claude</div>` + opMenu("pasta", "pid", "geral", "Geral", "Pasta do EditClau, para conversar fora de um projeto", S.pid === "geral")
    + (lista?.length ? `<hr><div class="ch-ms">Projetos recentes</div>` + lista.map((p) => opMenu("pasta", "pid", p.id, p.nome, p.grupo, S.pid === p.id)).join("") : lista ? "" : `<div class="ch-ls-v">Carregando projetos…</div>`);
  async function abrePastas(b) {
    abreMenu(b, menuPastas(S.projetos?.lista));
    const m = document.querySelector("#chat-painel .ch-menu"); m.classList.add("longo");
    if (S.projetos && Date.now() - S.projetos.t < 20000) return;
    try {
      const lista = await api("/api/chat/projetos"); S.projetos = { t: Date.now(), lista };
      for (const p of lista) S.nomes[p.id] = p.nome;
      if (m._de === b && !m.hidden) m.innerHTML = menuPastas(lista);
      tela();
    } catch (e) { if (m._de === b && !m.hidden) m.innerHTML = `<div class="ch-ls-v">${esc(e.message)}</div>`; }
  }
  function trocaPasta(pid) {
    if (!pid || pid === S.pid) return;
    clearTimeout(S.timer); fechaHist(); S.pid = pid; zeraConversa(); tela(); retomarOuNova().then(() => $c("textarea").focus()); carregaCmds();
  }
  // ---------- comandos com / ----------
  // do chat (resolvidos aqui, na tela) + os que o servidor lista para a pasta (skills, comandos de plugin e os do Claude que funcionam no chat)
  const LOCAIS = [
    { nome: "nova", tipo: "chat", a: "nova", desc: "Começa uma conversa nova" },
    { nome: "clear", tipo: "chat", a: "nova", desc: "Limpa e começa uma conversa nova" },
    { nome: "model", tipo: "chat", a: "menu-modelo", desc: "Escolhe o modelo (Opus, Sonnet, Haiku)" },
    { nome: "modo", tipo: "chat", a: "menu-modo", desc: "O que o Claude pode fazer sem perguntar" },
    { nome: "historico", tipo: "chat", a: "sessoes", desc: "Conversas anteriores desta pasta" },
    { nome: "anexar", tipo: "chat", a: "anexar", desc: "Anexa arquivos ou fotos" },
  ];
  const TAG_CMD = { chat: "EditClau", embutido: "Claude", skill: "skill", plugin: "plugin" };
  async function carregaCmds() {
    const pid = S.pid; if (!pid || S.cmds[pid] || S.cmdsCarr === pid) return;
    S.cmdsCarr = pid;
    try { const l = await api("/api/chat/comandos?id=" + encodeURIComponent(pid)); if (l.length) S.cmds[pid] = l; } catch {}
    S.cmdsCarr = null; if (S.sug) atualizaSug();
  }
  function atualizaSug() {
    const ta = $c("textarea"), box = $c(".ch-sug"); if (!ta || !box) return;
    const m = /^\/([^\s]*)$/.exec(ta.value);
    if (!m || S.sugFecha === ta.value) { S.sug = null; box.hidden = true; return; }
    const q = m[1].toLowerCase();
    const itens = [...LOCAIS, ...(S.cmds[S.pid] || [])].filter((c) => !q || c.nome.toLowerCase().includes(q))
      .sort((a, b) => (b.nome.toLowerCase().startsWith(q) ? 1 : 0) - (a.nome.toLowerCase().startsWith(q) ? 1 : 0));
    S.sug = { itens, sel: Math.min(S.sug?.sel || 0, Math.max(0, itens.length - 1)), q };
    if (S.sug.q !== (S.sugQ ?? q)) S.sug.sel = 0;
    S.sugQ = q; desenhaSug(); if (!S.cmds[S.pid]) carregaCmds();
  }
  function desenhaSug() {
    const box = $c(".ch-sug"), s = S.sug; if (!s) return;
    box.hidden = false;
    const carr = !S.cmds[S.pid] ? `<div class="ch-ls-v">Carregando os comandos do Claude…</div>` : "";
    box.innerHTML = (s.itens.length ? s.itens.map((c, i) => `<button class="${i === s.sel ? "sel" : ""}" data-a="sug" data-i="${i}" role="option"><b>/${esc(c.nome)}</b><span>${esc(c.desc || "")}</span><em>${TAG_CMD[c.tipo] || ""}</em></button>`).join("") : `<div class="ch-ls-v">Nenhum comando com “${esc(s.q)}”.</div>`) + carr;
    box.querySelector(".sel")?.scrollIntoView({ block: "nearest" });
  }
  function executaLocal(l) {
    const ta = $c("textarea"); ta.value = ""; ta.style.height = "auto"; S.sug = null; $c(".ch-sug").hidden = true;
    if (l.a === "anexar") return escolherAnexos();
    $c(`[data-a="${l.a}"]`)?.click();
  }
  function escolheSug(i) {
    const c = S.sug?.itens[i]; if (!c) return;
    const ta = $c("textarea");
    if (c.tipo === "chat") return executaLocal(c);
    ta.value = "/" + c.nome + " "; ta.focus(); ta.dispatchEvent(new Event("input"));
  }
  // ---------- anexos ----------
  const ehImg = (n) => /\.(png|jpe?g|gif|webp)$/i.test(n || "");
  function desenhaAnexos() {
    const box = $c(".ch-anexos"); if (!box) return;
    const h = S.anexos.map((a, i) => `<span class="ch-ax" title="${esc(a.path)}">${a.thumb ? `<img src="${a.thumb}" alt=""/>` : ic(ehImg(a.nome) ? "midia" : "clipe")}<span>${esc(a.nome)}</span><button data-a="tirar-anexo" data-i="${i}" title="Tirar">${ic("x")}</button></span>`).join("");
    box.hidden = !S.anexos.length; if (box._h !== h) { box.innerHTML = h; box._h = h; }
  }
  const addAnexo = (path, nome, thumb) => { if (S.anexos.length >= 12 || S.anexos.some((a) => a.path === path)) return; S.anexos.push({ path, nome: nome || path.split(/[\\/]/).pop(), thumb }); };
  async function escolherAnexos() {
    let ultima = ""; try { ultima = localStorage.getItem("chat.pasta-anexo") || ""; } catch {}
    try {
      const r = await api("/api/escolher-arquivo", { method: "POST", body: { titulo: "Anexar ao chat do Claude", dir: ultima, filtro: [["Todos os arquivos", "*.*"], ["Imagens", "*.png;*.jpg;*.jpeg;*.webp;*.gif"], ["Vídeos", "*.mp4;*.mov;*.webm;*.mkv"], ["Documentos", "*.pdf;*.docx;*.txt;*.md;*.json;*.csv"]], multi: true } });
      const ps = (r.paths && r.paths.length ? r.paths : r.path ? [r.path] : []).map(String);
      for (const p of ps) addAnexo(p);
      if (ps[0]) { try { localStorage.setItem("chat.pasta-anexo", ps[0].replace(/[\\/][^\\/]+$/, "")); } catch {} }
    } catch (e) { S.erro = "Não consegui abrir a janela de arquivos: " + e.message; }
    tela(); $c("textarea").focus();
  }
  async function subirArquivos(fs) {
    for (const f of fs) {
      const nome = f.name || (f.type.startsWith("image/") ? "imagem." + (f.type.split("/")[1] || "png") : "arquivo");
      try {
        const r = await fetch("/api/chat/anexo?nome=" + encodeURIComponent(nome), { method: "POST", body: f });
        const j = await r.json(); if (!r.ok) throw new Error(j.erro || "falhou");
        addAnexo(j.path, j.nome, f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
      } catch (e) { S.erro = "Não consegui anexar " + nome + ": " + e.message; }
    }
    tela();
  }
  // ---------- histórico de conversas: popup ao lado direito do painel ----------
  const fechaHist = () => { clearInterval(S.histRel); S.histRel = null; S.confirma = null; const h = document.getElementById("chat-hist"); if (h) h.hidden = true; document.querySelector("#chat-painel [data-a=sessoes]")?.classList.remove("on"); };
  function posicionaHist() {
    const h = document.getElementById("chat-hist"), p = document.getElementById("chat-painel"); if (!h || h.hidden || !p) return;
    const r = p.getBoundingClientRect(), estreito = innerWidth - r.right < 360;
    h.classList.toggle("dentro", estreito);
    h.style.top = Math.round(r.top) + "px"; h.style.bottom = Math.round(innerHeight - r.bottom) + "px";
    if (estreito) { h.style.left = Math.round(r.left + 8) + "px"; h.style.width = Math.max(240, Math.round(r.width - 16)) + "px"; } else { h.style.left = Math.round(r.right + 8) + "px"; h.style.width = ""; }
  }
  const diaDe = (t) => { const d = new Date(t), h = new Date(); h.setHours(0, 0, 0, 0); const dif = Math.floor((h - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return dif <= 0 ? "Hoje" : dif === 1 ? "Ontem" : dif < 7 ? "Esta semana" : "Mais antigas"; };
  const SIT_TXT = { trabalhando: "Trabalhando agora", pergunta: "Esperando a sua resposta", nova: "Terminou e ainda não foi aberta" };
  // quando a conversa mexeu pela última vez, em palavras curtas (a pasta nunca mostra o dia, por isso Hoje/Ontem entram aqui)
  const quando = (t) => { const d = new Date(t), g = diaDe(t), hm = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); return g === "Hoje" ? "Hoje " + hm : g === "Ontem" ? "Ontem " + hm : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " " + hm; };
  // uma conversa na lista; se for a que o editor pediu para excluir, a própria linha vira a pergunta (confirmação junto da conversa, não no meio da tela)
  function linhaHist(s, comPasta) {
    if (S.confirma === s.id) {
      const t = esc(s.titulo), arq = !S.verArq ? `<button class="ch-bt" data-a="arquivar" data-s="${s.id}">${ic("arquivar")}Arquivar</button>` : "";
      if (s.noApp) return `<div class="ch-hi conf" data-s="${s.id}"><div class="ch-cf" role="alertdialog" aria-label="Excluir conversa"><b>${t}</b><small>Esta conversa também está no app do Claude. Para excluir, use o menu da conversa por lá${S.verArq ? "." : "; aqui dá para arquivar."}</small><div class="ch-cb"><button class="ch-bt" data-a="excluir-nao">${S.verArq ? "Fechar" : "Cancelar"}</button>${arq}</div></div></div>`;
      return `<div class="ch-hi conf" data-s="${s.id}"><div class="ch-cf" role="alertdialog" aria-label="Excluir conversa"><b>Excluir “${t}”?</b><small>Some também do app do Claude e não dá para recuperar.${S.verArq ? "" : " Para só tirar da lista, arquive."}</small><div class="ch-cb"><button class="ch-bt" data-a="excluir-nao">Cancelar</button>${arq}<button class="ch-bt perigo" data-a="excluir-sim" data-s="${s.id}">${ic("lixo")}Excluir</button></div></div></div>`;
    }
    return `<div class="ch-hi ${s.id === S.sessaoId ? "atual" : ""}"><button class="ch-hs" data-a="sessao" data-s="${s.id}">${s.situacao ? `<i class="ch-st ${s.situacao}" title="${SIT_TXT[s.situacao]}"></i>` : ""}<b>${esc(s.titulo)}</b><small>${comPasta && s.pasta ? `${ic("pasta")}${esc(s.pasta)}<i class="ch-pt">·</i>` : ""}${quando(s.em)}${s.aberta ? '<i class="ch-pt">·</i>aberta' : ""}</small></button>
        <span class="ch-ha">${s.noApp ? `<button class="ch-i" data-a="abrir-app" data-s="${s.id}" title="Abrir no app do Claude">${ic("abrir")}</button>` : ""}<button class="ch-i" data-a="${S.verArq ? "desarquivar" : "arquivar"}" data-s="${s.id}" title="${S.verArq ? "Desarquivar" : "Arquivar"}">${ic(S.verArq ? "desfazer" : "arquivar")}</button><button class="ch-i ${s.noApp ? "fraco" : ""}" data-a="excluir" data-s="${s.id}" title="${s.noApp ? "Esta conversa é do app: exclua por lá" : "Excluir"}">${ic("lixo")}</button></span></div>`;
  }
  function desenhaHist() {
    const hh = document.getElementById("chat-hist"), l = hh?.querySelector(".ch-hl"); if (!l) return;
    const marca = (sel, ligado) => hh.querySelectorAll(sel).forEach((b) => { const on = ligado(b.dataset.v); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); if (b.getAttribute("role") === "tab") b.setAttribute("aria-selected", on); });
    marca("[data-a=aba]", (v) => (v === "arq") === !!S.verArq);
    marca("[data-a=escopo]", (v) => (v === "todas") === !!S.todas);
    marca("[data-a=agrupar]", (v) => v === S.agrupar);
    hh.querySelector(".ch-seg-g").hidden = !S.todas;
    const qtd = hh.querySelector(".ch-hq");
    if (!S.ss) { qtd.textContent = ""; l.innerHTML = '<div class="ch-ls-v">Carregando…</div>'; return; }
    const topo = l.scrollTop, q = S.busca.trim().toLowerCase(), ss = S.ss.filter((s) => !q || String(s.titulo).toLowerCase().includes(q) || String(s.pasta || "").toLowerCase().includes(q));
    qtd.textContent = ss.length ? `${ss.length} ${ss.length === 1 ? "conversa" : "conversas"}` : "";
    if (!ss.length) {
      l.innerHTML = `<div class="ch-vz">${ic(S.verArq ? "arquivar" : "historico")}<b>${S.ss.length ? "Nada com esse texto" : S.verArq ? "Nenhuma conversa arquivada" : "Nenhuma conversa ainda"}</b><small>${S.ss.length ? "Tente outra palavra." : S.verArq ? "Arquive uma conversa para guardá-la aqui sem apagar." : S.todas ? "As conversas com o Claude aparecem aqui." : "Nenhuma conversa nesta pasta. Veja “Todas as pastas”."}</small></div>`; return;
    }
    let h = "";
    if (S.todas && S.agrupar === "pasta") {
      // uma seção por pasta (a mais mexida primeiro), que o editor recolhe e abre; com busca, todas ficam abertas
      const mapa = new Map();
      for (const s of ss) { const k = s.cwd || s.pasta || "?"; if (!mapa.has(k)) mapa.set(k, { nome: s.pasta || k, itens: [] }); mapa.get(k).itens.push(s); }
      // duas pastas com o mesmo nome (em lugares diferentes): mostra a pasta de cima ao lado, para o editor distinguir
      const repetidos = new Map(); for (const g of mapa.values()) repetidos.set(g.nome, (repetidos.get(g.nome) || 0) + 1);
      for (const [k, g] of mapa) {
        const fechada = !q && S.fechadas.has(k), pai = repetidos.get(g.nome) > 1 ? String(k).split(/[\\/]/).filter(Boolean).slice(-2, -1)[0] : "";
        h += `<section class="ch-g${fechada ? " fechada" : ""}"><button class="ch-gh" data-a="grupo" data-k="${esc(k)}" aria-expanded="${!fechada}" title="${esc(k)}">${ic("baixo", "seta")}${ic("pasta")}<b>${esc(g.nome)}${pai ? `<em class="ch-gp">em ${esc(pai)}</em>` : ""}</b><span>${g.itens.length}</span></button>${fechada ? "" : g.itens.map((s) => linhaHist(s, false)).join("")}</section>`;
      }
    } else {
      let grupo = "";
      for (const s of ss) { const g = diaDe(s.em); if (g !== grupo) { grupo = g; h += `<div class="ch-ms">${g}</div>`; } h += linhaHist(s, S.todas); }
    }
    l.innerHTML = h; l.scrollTop = topo;
    if (S.confirma) hh.querySelector(".ch-hi.conf [data-a=excluir-nao]")?.focus({ preventScroll: true });
  }
  // com o histórico aberto, os pontos (trabalhando, terminou, esperando) se atualizam sozinhos a cada 4 s, sem piscar a lista
  const urlHist = () => "/api/chat/sessoes?id=" + encodeURIComponent(S.pid) + (S.verArq ? "&arquivadas=1" : "") + (S.todas ? "&todas=1" : "");
  async function atualizaHist() {
    const h = document.getElementById("chat-hist"); if (!h || h.hidden || document.hidden) return;
    try { const l = await api(urlHist()); if (!h.hidden && S.ss) { S.ss = l; if (!S.confirma) desenhaHist(); } } catch {} // com a pergunta de excluir aberta, a lista não é redesenhada (tiraria o foco dos botões)
  }
  async function carregaHist() {
    S.ss = null; desenhaHist();
    try { S.ss = await api(urlHist()); } catch (e) { S.ss = []; document.querySelector("#chat-hist .ch-hl").innerHTML = `<div class="ch-ls-v">${esc(e.message)}</div>`; return; }
    desenhaHist();
  }
  // arquivar, desarquivar e excluir (o servidor mexe nos arquivos do Claude; a confirmação de excluir já foi dada na linha e não tem volta)
  async function mudaConversa(a, id) {
    const s = (S.ss || []).find((x) => x.id === id);
    S.confirma = null;
    if (a === "excluir" && s?.noApp) { desenhaHist(); try { toast("Esta conversa também está no app do Claude. Exclua por lá (menu da conversa); aqui dá para Arquivar.", 5000); } catch {} return; }
    let r; try { r = await api(`/api/chat/sessao/${id}/${a === "excluir" ? "excluir" : "arquivar"}`, { method: "POST", body: { arquivar: a === "arquivar" } }); }
    catch (e) { S.erro = e.message; desenhaHist(); tela(); return; }
    S.ss = (S.ss || []).filter((x) => x.id !== id); desenhaHist();
    // era a conversa que está na tela: arquivada ou excluída, a caixa recomeça em branco
    if (id === S.sessaoId && a !== "desarquivar") { if (S.conv) api(`/api/chat/${S.conv}/fechar`, { method: "POST", body: {} }).catch(() => {}); guardar(S.pid, null); zeraConversa(); clearTimeout(S.timer); tela(); }
    try { toast((a === "excluir" ? "Conversa excluída" : a === "arquivar" ? "Conversa arquivada" : "Conversa desarquivada") + (r?.doApp && a !== "excluir" ? ". O app aberto só reflete depois de reaberto." : ""), r?.doApp ? 5000 : 2200); } catch {}
  }
  async function abreHist() {
    const h = document.getElementById("chat-hist"); if (!h.hidden) return fechaHist();
    fechaMenu(); S.verArq = false; S.confirma = null; S.busca = ""; h.querySelector("input").value = ""; h.hidden = false; posicionaHist();
    document.querySelector("#chat-painel [data-a=sessoes]")?.classList.add("on");
    await carregaHist(); h.querySelector("input").focus();
    clearInterval(S.histRel); S.histRel = setInterval(atualizaHist, 4000);
  }
  function copiarResposta(i) {
    let ini = i; while (ini > 0 && S.itens[ini - 1].k !== "eu") ini--;
    const txt = S.itens.slice(ini, i).filter((it) => it.k === "texto").map((it) => it.texto).join("\n\n");
    navigator.clipboard?.writeText(txt).then(() => { const b = document.querySelector(`#chat-painel [data-a=copiar][data-i="${i}"]`); if (b) { b.innerHTML = ic("ok"); setTimeout(() => { b.innerHTML = ic("copiar"); }, 1200); } }).catch(() => {});
  }
  function permHtml(it) {
    if (!S.pend.has(it.rid)) return "";
    if (it.perguntas) return `<div class="ch-perm" data-rid="${it.rid}"><b>O Claude pergunta</b>${it.perguntas.map((q, i) => `<div class="ch-q"><span>${esc(q.question || q.header || "")}</span>${(q.options || []).map((o) => `<label><input type="${q.multiSelect ? "checkbox" : "radio"}" name="q${i}" value="${esc(o.label)}"/> <span>${esc(o.label)}${o.description ? `<small>${esc(o.description)}</small>` : ""}</span></label>`).join("")}</div>`).join("")}<div class="ch-pb"><button class="primary" data-a="responder">Responder</button><button data-a="negar">Pular</button></div></div>`;
    if (it.plano) return `<div class="ch-perm" data-rid="${it.rid}"><b>Plano do Claude</b><div class="ch-plano">${md(it.plano)}</div><div class="ch-pb"><button class="primary" data-a="permitir">Aprovar e executar</button><button data-a="negar">Ainda não</button></div></div>`;
    return `<div class="ch-perm" data-rid="${it.rid}"><b>O Claude quer usar: ${esc(rotFerr(it.nome))}</b><code>${esc(it.resumo || it.descricao || "")}</code>${it.descricao && it.resumo && it.descricao !== it.resumo ? `<small>${esc(it.descricao)}</small>` : ""}<div class="ch-pb"><button class="primary" data-a="permitir">Permitir</button>${it.pode_sempre ? `<button data-a="sempre" title="Não perguntar de novo para isso nesta conversa">Permitir sempre</button>` : ""}<button data-a="negar">Negar</button></div></div>`;
  }

  // ---------- conversa ----------
  function absorver(r) {
    S.conv = r.id; S.estado = r.estado; S.parcial = r.parcial || ""; S.pensando = !!r.pensando; S.uso = r.uso; S.modelo = r.modelo; S.modo = r.modo;
    S.pastaConv = r.fora ? r.pasta : null; S.titulo = r.titulo || null; S.contexto = r.contexto || null; S.sessaoId = r.sessao || null;
    if (r.limite && (r.limite.cinco != null || r.limite.sete != null)) { S.limite = r.limite; try { localStorage.setItem("chat.limite", JSON.stringify(r.limite)); } catch {} }
    S.res ||= {};
    // o sondeio e o envio podem trazer os mesmos eventos ao mesmo tempo: pula os que a tela já tem (índice do 1º evento = prox - quantidade)
    const evs = r.eventos || [], salto = Math.max(0, Math.min(evs.length, S.desde - (r.prox - evs.length)));
    for (const e of evs.slice(salto)) {
      if (e.k === "res") { S.res[e.id] = e; continue; }
      if (e.k === "perm") S.pend.set(e.rid, e);
      if (e.k === "perm-fim") { S.pend.delete(e.rid); continue; }
      S.itens.push(e);
    }
    S.desde = Math.max(S.desde, r.prox);
    if (r.estado !== "aguardando") S.pend.clear();
    // autorização que a tela ainda não tinha pedida: já vem como evento, então só confere o estado
  }
  // tela de uma conversa que ainda não existe (nova ou ao trocar de pasta)
  function zeraConversa() { S.pastaConv = null; S.conv = null; S.itens = []; S.res = {}; S.pend.clear(); S.estado = "parado"; S.uso = null; S.erro = ""; S.parcial = ""; S.titulo = null; S.contexto = null; S.sessaoId = null; S.anexos = []; }
  async function abrirConversa(sessao, cwd) {
    S.erro = ""; S.itens = []; S.res = {}; S.pend.clear(); S.desde = 0; S.parcial = ""; S.uso = null;
    try {
      const r = await api("/api/chat/abrir", { method: "POST", body: { id: S.pid, sessao, cwd: cwd || undefined, modelo: S.modelo, modo: S.modo } });
      absorver(r); guardar(S.pid, r.id); S.forcaFim = true;
    } catch (e) { S.erro = e.message; }
    tela(); agendar();
  }
  async function retomarOuNova() {
    const id = guardado()[S.pid];
    if (id) {
      try { const r = await api(`/api/chat/${id}/eventos?desde=0`); S.itens = []; S.res = {}; S.pend.clear(); S.desde = 0; absorver(r); S.forcaFim = true; tela(); agendar(); return; }
      catch { guardar(S.pid, null); }
    }
    const anexos = S.anexos; zeraConversa(); S.anexos = anexos; tela();
  }
  async function enviar() {
    const ta = $c("textarea"), texto = ta.value.trim();
    // comando do chat sem argumento (/nova, /model…): resolve na tela, não vai para o Claude
    const mc = /^\/(\S+)\s*$/.exec(texto), loc = mc && LOCAIS.find((x) => x.nome === mc[1].toLowerCase()); if (loc) return executaLocal(loc);
    if ((!texto && !S.anexos.length) || S.estado !== "parado") return;
    S.erro = "";
    try {
      if (!S.conv) { await abrirConversa(null); if (!S.conv) return; }
      const anexos = S.anexos.map((a) => a.path);
      ta.value = ""; ta.style.height = "auto"; S.anexos = [];
      const r = await api(`/api/chat/${S.conv}/enviar`, { method: "POST", body: { texto, desde: S.desde, anexos } });
      S.forcaFim = true; absorver(r); tela(); agendar();
    } catch (e) { S.erro = e.message; tela(); }
  }
  async function buscar() {
    if (!S.aberto || !S.conv) return;
    const conv = S.conv;
    try { const r = await api(`/api/chat/${conv}/eventos?desde=${S.desde}`); if (conv !== S.conv) return; absorver(r); tela(); }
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
  async function aoClicar(e) {
    const b = e.target.closest("[data-a]"); if (!b) return;
    const a = b.dataset.a;
    if (a === "fechar") return alternar(false);
    if (a === "enviar") return enviar();
    if (a === "parar") { try { await api(`/api/chat/${S.conv}/parar`, { method: "POST", body: {} }); } catch {} return; }
    if (a === "rechecar") return conferirLogin();
    if (a === "entrar") { await entrarNoClaude(); return conferirLogin(); }
    if (a === "sug") return escolheSug(+b.dataset.i);
    if (a === "barra") { fechaMenu(); const ta = $c("textarea"); ta.value = "/"; ta.focus(); ta.dispatchEvent(new Event("input")); return; }
    if (a === "menu-mais") return abreMenu(b, menuMais());
    if (a === "menu-pasta") return abrePastas(b);
    if (a === "pasta") { fechaMenu(); return trocaPasta(b.dataset.v); }
    if (a === "anexar") { fechaMenu(); return escolherAnexos(); }
    if (a === "tirar-anexo") { S.anexos.splice(+b.dataset.i, 1); return tela(); }
    if (a === "fecha-hist") return fechaHist();
    if (a === "menu-modo") return abreMenu(b, menuModos());
    if (a === "menu-modelo") return abreMenu(b, menuModelos());
    if (a === "cfg") { fechaMenu(); return mudarCfg(b.dataset.k, b.dataset.v); }
    if (a === "copiar") return copiarResposta(+b.dataset.i);
    if (a === "sessoes") { fechaMenu(); return abreHist(); }
    if (a === "sessao") {
      const x = (S.ss || []).find((q) => q.id === b.dataset.s);
      if (x?.emUso && !(await confirmar("Esta conversa está sendo usada agora (no app do Claude ou no terminal). Abrir aqui ao mesmo tempo pode misturar as duas e deixar a conversa fora de ordem. Abrir mesmo assim?"))) return;
      fechaHist(); return abrirConversa(b.dataset.s, S.todas ? x?.cwd : null);
    }
    if (a === "aba") { S.verArq = b.dataset.v === "arq"; S.confirma = null; return carregaHist(); }
    if (a === "escopo") { S.todas = b.dataset.v === "todas"; S.confirma = null; guardaHist(); return carregaHist(); }
    if (a === "agrupar") { S.agrupar = b.dataset.v; guardaHist(); return desenhaHist(); }
    if (a === "grupo") { const k = b.dataset.k; if (S.fechadas.has(k)) S.fechadas.delete(k); else S.fechadas.add(k); guardaHist(); return desenhaHist(); }
    if (a === "excluir") { S.confirma = b.dataset.s; return desenhaHist(); }
    if (a === "excluir-nao") { S.confirma = null; return desenhaHist(); }
    if (a === "excluir-sim") return mudaConversa("excluir", b.dataset.s);
    if (a === "abrir-app") { try { await api(`/api/chat/sessao/${b.dataset.s}/abrir-app`, { method: "POST", body: {} }); } catch (e) { try { toast(e.message, 4000); } catch {} } return; }
    if (a === "arquivar" || a === "desarquivar") return mudaConversa(a, b.dataset.s);
    if (a === "nova") { fechaMenu(); fechaHist(); if (S.conv && S.estado === "parado") api(`/api/chat/${S.conv}/fechar`, { method: "POST", body: {} }).catch(() => {}); /* trabalhando: segue em segundo plano, como no app */ guardar(S.pid, null); zeraConversa(); clearTimeout(S.timer); tela(); $c("textarea").focus(); return; }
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
  function alternar(abrir, semRetomar) {
    const p = document.getElementById("chat-painel"); if (!p) return;
    S.aberto = abrir ?? !S.aberto;
    p.hidden = !S.aberto; document.body.classList.toggle("chat-aberto", S.aberto); document.getElementById("lat-chat")?.classList.toggle("on", S.aberto); posicionar(); setTimeout(() => window.dispatchEvent(new Event("resize")), 220);
    if (!S.aberto) { clearTimeout(S.timer); fechaHist(); return; }
    // a pasta escolhida no botão fica enquanto a tela do EditClau não mudar de projeto; mudou, o chat volta a seguir a tela
    const nat = contexto(); if (!S.pid || S.rota !== nat) S.pid = nat; S.rota = nat;
    tela(); if (!semRetomar) retomarOuNova().then(() => $c("textarea").focus()); conferirLogin(); carregaCmds();
  }
  // pedido de um botão do EditClau (revisão, montagem…) com a preferência "chat": abre o painel na pasta da tela, abre a conversa e manda o texto
  window.chatPedido = async ({ token }) => {
    if (!document.getElementById("chat-painel")) montar();
    S.pid = contexto(); S.rota = S.pid; fechaHist(); zeraConversa(); clearTimeout(S.timer);
    alternar(true, true);
    try { const r = await api("/api/chat/pedido", { method: "POST", body: { token, pid: S.pid } }); absorver(r); guardar(S.pid, r.id); S.forcaFim = true; }
    catch (e) { S.erro = e.message; }
    tela(); agendar();
  };
  // abrir uma sessão do projeto neste chat (menu ⋯ da revisão, 15/12/2026): sessao = id da sessão; null = conversa nova na pasta da tela.
  // Se a conversa pedida já está aberta, só abre o painel e põe o cursor na caixa.
  window.abrirSessaoNoChat = async (sessao) => {
    if (!document.getElementById("chat-painel")) montar();
    const nat = contexto();
    if (sessao && S.aberto && S.pid === nat && S.sessaoId === sessao) { $c("textarea")?.focus(); return; }
    S.pid = nat; S.rota = nat; fechaHist(); zeraConversa(); clearTimeout(S.timer);
    alternar(true, true);
    await abrirConversa(sessao || null);
    $c("textarea")?.focus();
  };
  function aoMudarRota() {
    montar();
    const nat = contexto(), mudou = S.rota !== nat; S.rota = nat;
    if (S.aberto && mudou && nat !== S.pid) { clearTimeout(S.timer); fechaHist(); S.pid = nat; zeraConversa(); tela(); retomarOuNova(); carregaCmds(); }
  }
  document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "j" && !/^(INPUT|SELECT)$/.test(document.activeElement?.tagName)) { e.preventDefault(); alternar(); } });
  window.addEventListener("hashchange", aoMudarRota);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) buscar(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", aoMudarRota); else aoMudarRota();
})();
