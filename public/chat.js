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
  const S = { dasFichas: {}, proximaFicha: null, enviandoFicha: null, ger: 0, vez: 0, revisar: null, projeto: null, emUso: false, procurando: false, procura: null, abertos: new Set(), aberto: false, pid: null, rota: null, conv: null, desde: 0, itens: [], parcial: "", pensando: false, estado: "parado", timer: null, tick: 0, pend: new Map(), uso: null, limite: null, contexto: null, titulo: null, sessaoId: null, anexos: [], projetos: null, nomes: {}, ss: null, busca: "", modelo: "opus", modo: "auto", sessoes: null, erro: "", cmds: {}, verArq: false, todas: true, agrupar: "pasta", abertas: new Map(), confirma: null, pastaConv: null, cmdsCarr: null, sug: null, sugFecha: null, sugQ: null };
  // os limites de 5 h e 7 d são da conta, não da conversa: o último valor lido vale até o Claude informar um novo
  try { const l = JSON.parse(localStorage.getItem("chat.limite") || "null"); if (l) S.limite = l; } catch {}
  const guardado = () => { try { return JSON.parse(sessionStorage.getItem("chat.convs") || "{}"); } catch { return {}; } };
  const guardar = (pid, id) => { const g = guardado(); if (id) g[pid] = id; else delete g[pid]; try { sessionStorage.setItem("chat.convs", JSON.stringify(g)); } catch {} };
  // v 2 (16/12/2026): o modo Automático passou a ser o padrão; o "Perguntar antes" guardado de antes disso era só o padrão antigo
  try { const p = JSON.parse(localStorage.getItem("chat.prefs") || "{}"); if (MODELOS[p.modelo]) S.modelo = p.modelo; if (p.v >= 2 && MODOS[p.modo]) S.modo = p.modo; } catch {}
  const prefs = () => { try { localStorage.setItem("chat.prefs", JSON.stringify({ modelo: S.modelo, modo: S.modo, v: 2 })); } catch {} };
  // jeito de ver o histórico, como no app do Claude: Pastas (árvore) ou Recentes (lista), e quais pastas o editor abriu ou fechou
  try { const hp = JSON.parse(localStorage.getItem("chat.hist") || "{}"); if (hp.agrupar === "data" || hp.agrupar === "pasta") S.agrupar = hp.agrupar; if (Array.isArray(hp.abertas)) S.abertas = new Map(hp.abertas.slice(-300)); else if (Array.isArray(hp.fechadas)) S.abertas = new Map(hp.fechadas.slice(-200).map((k) => [k, false])); } catch {}
  const guardaHist = () => { try { localStorage.setItem("chat.hist", JSON.stringify({ agrupar: S.agrupar, abertas: [...S.abertas] })); } catch {} };

  // projeto aberto na tela: revisão, montagem ou board de nós (a espiada no board pelo card, ?ver=1, não conta)
  const projetoDaRota = () => { const h = location.hash; if (/^#\/d\//.test(h) && /[?&]ver=1/.test(h)) return null; const m = h.match(/^#\/(?:p|montagem|d)\/([A-Za-z0-9_-]+)/); return m ? m[1] : null; };
  // fora de um projeto a conversa é a geral (Claude aberto na pasta do EditClau)
  const contexto = () => projetoDaRota() || "geral";
  // nome do projeto = o da pasta do vídeo: projeto em subpasta (…/<vídeo>/EditClau) leva o nome da pasta-mãe
  const nomeDo = (pid) => { if (pid === "geral") return "Geral"; try { const s = decodeURIComponent(escape(atob(pid.replace(/-/g, "+").replace(/_/g, "/")))).split(/[\\/]/).filter(Boolean); if (s.length > 1 && ["EditClau", "EditClau Board", "EditClau Vídeo"].includes(s[s.length - 1])) s.pop(); return s.pop() || "Projeto"; } catch { return "Projeto"; } };
  const $c = (s) => document.querySelector("#chat-painel " + s);

  // ---------- texto: markdown como o do app do Claude, sempre escapado ----------
  // Blocos: títulos (# a ######), citação (>), linha (---), listas com níveis e tarefas, tabelas com alinhamento, código com ou sem fecho
  // (o texto chega aos poucos). Em linha: `código`, **negrito**, *itálico*, ~~riscado~~, [link](url) e endereços soltos.
  // midias: os arquivos deste computador que o texto cita ({ caminho como está no texto: { url, tipo, nome } }, vem do servidor)
  const md = (t, midias) => {
    const cod = []; // blocos de código guardados; viram uma linha só (\u0000n\u0000) até o fim
    const arqs = new Map(Object.entries(midias || {}).map(([cru, m]) => [esc(cru), m]));
    let s = esc(String(t || "")).replace(/\r/g, "");
    s = s.replace(/```([a-z0-9+#-]*)[ \t]*\n?([\s\S]*?)(?:```|$)/gi, (_, lg, c) => { cod.push(`<pre${lg ? ` data-lg="${lg}"` : ""}><code>${c.replace(/\n$/, "")}</code></pre>`); return `\n\u0000${cod.length - 1}\u0000\n`; });
    const inl = (x) => {
      const k = [];
      x = x.replace(/`([^`\n]+)`/g, (_, c) => { k.push(`<code>${c}</code>`); return `\u0001${k.length - 1}\u0001`; });
      if (arqs.size) x = x.replace(new RegExp("(!?)\\[([^\\]\\n]*)\\]\\(\\s*(?:&lt;)?(" + [...arqs.keys()].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?:&gt;)?\\s*\\)", "g"), (tudo, img, rot, alvo) => {
        const m = arqs.get(alvo);
        k.push(img ? miniatura(m) : `<a class="ch-arq" href="#"${abreAttrs(m)}>${rot || esc(m.nome)}</a>`); return `\u0001${k.length - 1}\u0001`;
      });
      x = x.replace(/!\[([^\]\n]*)\]\((https?:\/\/[^)\s]+)\)/g, (_, alt, u) => `[${alt || "imagem"}](${u})`); // imagem da internet vira link: o chat não baixa nada sozinho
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
          <button class="ch-i" data-a="nova" title="Nova conversa">${ic("novo")}</button>
          <i class="ch-sep" aria-hidden="true"></i>
          <button class="ch-i" data-a="fechar" title="Fechar (Ctrl+J)">${ic("fechar")}</button>
        </div>
      </header>
      <div class="ch-conta" hidden></div>
      <div class="ch-msgs" role="log" aria-live="polite"></div>
      <footer class="ch-rod">
        <div class="ch-uso"></div>
        <div class="ch-caixa">
          <div class="ch-sug" hidden role="listbox" aria-label="Comandos"></div>
          <div class="ch-anexos" hidden></div>
          <div class="ch-lin">
            <button class="ch-mais" data-a="menu-mais" title="Anexar arquivos e mais opções">${ic("novo")}</button>
            <textarea rows="1" placeholder="Escreva para o Claude…" title="Enter envia, Shift+Enter quebra a linha. Cole ou arraste imagens aqui para anexar." data-fixa></textarea>
            <span class="ch-mic-vaga"></span>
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
    const bt = document.getElementById("lat-chat"); if (bt) bt.onclick = () => cliqueIcone();
    // o painel abre ao lado da barra lateral, como se ela se estendesse
    const lat = document.getElementById("lateral");
    if (lat) new ResizeObserver(posicionar).observe(lat);
    window.addEventListener("resize", largura);
    // largura ajustável: a alça fica no vão à direita do painel (fora dele, para não cobrir o texto nem a rolagem)
    const al = document.createElement("div"); al.id = "chat-larg"; al.title = "Arraste para mudar a largura do chat (duplo clique volta ao padrão)";
    al.setAttribute("role", "separator"); al.setAttribute("aria-orientation", "vertical");
    document.body.appendChild(al);
    const pronto = () => { al.onpointermove = al.onpointerup = al.onpointercancel = null; document.body.classList.remove("chat-largando"); window.dispatchEvent(new Event("resize")); };
    al.addEventListener("pointerdown", (e) => {
      e.preventDefault(); try { al.setPointerCapture(e.pointerId); } catch {}
      const r = p.getBoundingClientRect(), dx = e.clientX - r.right;
      document.body.classList.add("chat-largando");
      al.onpointermove = (m) => { const w = Math.min(larguraMax(), Math.max(LARG_MIN, Math.round(m.clientX - dx - r.left))); try { localStorage.setItem("chat.largura", w); } catch {} largura(); };
      al.onpointerup = al.onpointercancel = pronto;
    });
    al.addEventListener("dblclick", () => { try { localStorage.removeItem("chat.largura"); } catch {} largura(); window.dispatchEvent(new Event("resize")); });
    largura();
    p.addEventListener("click", aoClicar);
    p.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches?.('[data-a=ver][role=button]')) { e.preventDefault(); e.stopPropagation(); e.target.click(); } });
    // grupos de ferramentas abertos pelo editor continuam abertos quando a tela se redesenha
    p.addEventListener("toggle", (e) => { const d = e.target, k = d.dataset?.k; if (k) { if (d.open) S.abertos.add(k); else S.abertos.delete(k); } }, true);
    // histórico de conversas: popup ao lado direito do painel (fica fora dele para não ser cortado)
    const h = document.createElement("aside"); h.id = "chat-hist"; h.hidden = true; h.setAttribute("aria-label", "Conversas anteriores");
    h.innerHTML = `<div class="ch-hc"><b class="ch-hn">Conversas</b><span class="ch-hq"></span><button class="ch-i" data-a="fecha-hist" title="Fechar (Esc)">${ic("fechar")}</button></div>
      <div class="abas larga ch-ht" role="tablist" aria-label="Conversas ativas ou arquivadas"><button role="tab" data-a="aba" data-v="ativas">Ativas</button><button role="tab" data-a="aba" data-v="arq">${ic("arquivar")}Arquivadas</button></div>
      <label class="ch-hb">${ic("busca")}<input type="search" placeholder="Buscar conversas…" autocomplete="off"/></label>
      <div class="ch-hf"><div class="seg larga peq ch-seg" role="group" aria-label="Como ver"><button data-a="agrupar" data-v="pasta">${ic("pasta")}Pastas</button><button data-a="agrupar" data-v="data">${ic("historico")}Recentes</button></div></div>
      <div class="ch-hl"></div>`;
    document.body.appendChild(h);
    // confirmação de excluir fica dentro da própria linha: clicar em qualquer outro lugar do popup a desfaz (fase de captura, antes do clique agir)
    h.addEventListener("click", (e) => { if (S.confirma && !e.target.closest("[data-a=excluir]")) { S.confirma = null; queueMicrotask(desenhaHist); } }, true);
    h.addEventListener("click", aoClicar);
    h.querySelector("input").addEventListener("input", (e) => { S.busca = e.target.value; desenhaHist(); });
    h.querySelector(".ch-hl").addEventListener("scroll", () => { if (S.confirma) desenhaConf(); });
    window.addEventListener("resize", () => { if (S.confirma) desenhaConf(); });
    document.addEventListener("click", (e) => {
      // o caminho do clique é lido do evento (não do alvo): clicar num botão da lista a redesenha e o alvo já sai da página quando este código roda
      const via = (sel) => e.composedPath().some((n) => n.matches?.(sel));
      if (!via("#chat-painel .ch-menu, #chat-painel [data-a^=menu-]")) fechaMenu();
      if (!h.hidden && !via("#chat-hist, #chat-conf, #chat-painel [data-a=sessoes], #chat-painel .ch-menu")) fechaHist();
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
    ta.addEventListener("input", () => { ajustaCaixa(); S.sugFecha = null; atualizaSug(); });
    window.addEventListener("resize", ajustaCaixa); // a largura do chat muda: o texto quebra de novo
    p.addEventListener("mousedown", (e) => { if (e.target.closest(".ch-sug")) e.preventDefault(); }); // clicar na lista não tira o foco da caixa
    ta.addEventListener("ditado", () => { if (ta.value) ajustaCaixa(); }); // o botão do ditado mudou de largura: o texto quebra de novo
    // colar imagem (Ctrl+V) ou arrastar arquivos para a caixa: viram anexo
    ta.addEventListener("paste", (e) => { const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); subirArquivos(fs); } });
    p.addEventListener("dragover", (e) => { if (e.dataTransfer?.types?.includes("Files")) { e.preventDefault(); p.classList.add("solta"); } });
    p.addEventListener("dragleave", (e) => { if (!p.contains(e.relatedTarget)) p.classList.remove("solta"); });
    p.addEventListener("drop", (e) => { p.classList.remove("solta"); const fs = [...(e.dataTransfer?.files || [])]; if (fs.length) { e.preventDefault(); subirArquivos(fs); } });
  }
  // caixa de escrever: com uma linha, "+", texto e enviar lado a lado; com mais, o texto ocupa a largura toda e os botões
  // descem para a linha de baixo (senão ficam dois vãos vazios dos lados). Só volta a uma linha quando a caixa esvazia.
  const ajustaCaixa = () => {
    const ta = document.querySelector("#chat-painel textarea"); if (!ta) return;
    const lin = ta.parentElement; if (!ta.value) lin.classList.remove("multi");
    ta.style.height = "auto";
    if (ta.value && !lin.classList.contains("multi") && ta.scrollHeight > 40) { lin.classList.add("multi"); ta.style.height = "auto"; }
    if (ta.value) ta.style.height = Math.min(ta.scrollHeight, 180) + "px";
    ta.micAncora = lin.querySelector(".ch-mic-vaga"); // ditado.js: na caixa alta, o microfone fica ao lado do enviar
  };
  const semBarraBloqueia = () => document.body.classList.contains("sem-lateral"); // sem barra lateral (assistente, popup do canvas) o chat não abre sozinho
  const posicionar = () => { const p = document.getElementById("chat-painel"), lat = document.getElementById("lateral"); if (p && lat) p.style.left = (document.body.classList.contains("lat-borda") ? 8 : Math.round(lat.getBoundingClientRect().right + 8)) + "px"; /* revisão e board: a barra fica escondida na borda e o chat encosta nela */ const al = document.getElementById("chat-larg"); if (al && p.offsetWidth) al.style.left = parseFloat(p.style.left) + p.offsetWidth + "px"; posicionaHist(); };
  // largura escolhida pelo editor (sem escolha, vale o padrão do chat.css); numa janela menor ela encolhe sem perder a escolha
  const LARG_MIN = 340, larguraMax = () => Math.max(LARG_MIN, Math.min(860, window.innerWidth - 680));
  const largura = () => {
    let w = 0; try { w = Number(localStorage.getItem("chat.largura")) || 0; } catch {}
    const s = document.documentElement.style;
    if (w) s.setProperty("--chat-w", Math.min(larguraMax(), Math.max(LARG_MIN, w)) + "px"); else s.removeProperty("--chat-w");
    posicionar();
  };
  const nomePasta = (pid) => (pid === "geral" ? "Geral" : S.nomes[pid] || nomeDo(pid));
  const tela = () => {
    const p = document.getElementById("chat-painel"); if (!p) return;
    // conversa de um projeto leva o nome do projeto em cima e o assunto embaixo; fora de projeto, o assunto em cima e a pasta embaixo
    const nomeP = S.projeto || S.pastaConv || (S.pid ? nomePasta(S.pid) : ""), ehProj = !!S.projeto || (!S.conv && !!S.pid && S.pid !== "geral");
    const assunto = S.procurando ? "Abrindo a conversa do projeto…" : S.titulo || "Nova conversa";
    const tit = p.querySelector(".ch-tit"), nome = ehProj ? nomeP : assunto; if (tit.textContent !== nome) { tit.textContent = nome; tit.title = nome; }
    const sub = ehProj ? assunto : nomeP, proj = p.querySelector(".ch-proj"), icone = ehProj ? "chat" : "pasta";
    if (proj._ic !== icone) { proj._ic = icone; proj.innerHTML = ic(icone) + "<span></span>"; }
    proj.hidden = !sub; proj.title = sub ? (ehProj ? "Conversa: " : "Pasta da conversa: ") + sub : ""; proj.querySelector("span").textContent = sub;
    const trab = S.estado !== "parado";
    p.querySelector(".ch-pasta span").textContent = nomeP;
    desenhaAnexos();
    p.querySelector("[data-a=menu-modo] span").textContent = MODOS_CURTO[S.modo] || S.modo;
    p.querySelector("[data-a=menu-modelo] span").textContent = MODELOS[S.modelo] || S.modelo;
    for (const b of p.querySelectorAll("[data-a=menu-modo], [data-a=menu-modelo]")) b.disabled = trab;
    p.querySelector(".ch-pe .ch-gira").hidden = !trab;
    const env = p.querySelector(".ch-env"); env.innerHTML = ic(trab ? "parar" : "enviar"); env.title = trab ? "Parar" : "Enviar"; env.dataset.a = trab ? "parar" : "enviar"; env.classList.toggle("parar", trab);
    const m = p.querySelector(".ch-msgs"), noFim = m.scrollHeight - m.scrollTop - m.clientHeight < 80;
    // ferramentas em sequência viram uma linha só, recolhida (como no app); o resto sai item a item
    const partes = []; let grupo = [];
    let marco = -1; S.itens.forEach((it, i) => { if (it.k === "eu" || it.k === "fim" || it.k === "erro") marco = i; });
    let ult = -1;
    const fechaGrupo = () => { if (grupo.length) { partes.push(grupoHtml(grupo, trab && ult > marco)); grupo = []; } };
    S.itens.forEach((it, i) => { if (it.k === "ferr") { grupo.push(it); ult = i; return; } const h = itemHtml(it, i); if (h) { fechaGrupo(); partes.push(h); } });
    fechaGrupo();
    const html = partes.join("")
      + (S.parcial ? `<div class="ch-b ia">${md(S.parcial)}</div>` : "")
      + (trab && !S.pend.size && !S.parcial ? `<div class="ch-pens"><i></i><i></i><i></i> ${S.pensando ? "Pensando" : "Trabalhando"}…</div>` : "")
      + (S.erro ? `<div class="ch-err">${esc(S.erro)}</div>` : "")
      + revisarHtml(trab)
      + loginHtml()
      + (!S.itens.length && !trab ? (S.pid === "geral" ? vazioUi("claude", "Converse com o Claude", `Conversa geral, aberta na pasta do EditClau. Para trabalhar num projeto, abra a Revisão ou a Montagem dele: o chat passa a abrir na pasta do projeto.`, "", "solto") : vazioUi("claude", "Converse com o Claude sobre este projeto", `Ele abre na pasta do projeto, com as regras e skills do EditClau. Peça uma montagem, uma conferência ou aplique notas da revisão.`, "", "solto")) : "");
    if (m._h !== html) { m.innerHTML = html; m._h = html; if (noFim || S.forcaFim) m.scrollTop = m.scrollHeight; S.forcaFim = false; }
    desenhaConta(p);
    desenhaUso(p);
  };
  // o app do Claude está numa conta e o chat em outra: faixa no topo com o botão que entra na conta nova (19/12/2026)
  function desenhaConta(p) {
    const f = p.querySelector(".ch-conta"), c = S.outraConta;
    const h = c?.outra ? avisoUi("", "O chat está em outra conta", `O app do Claude trocou de conta, mas o chat continua em <b>${esc(c.email || "outra conta")}</b>`, `<button type="button" class="bt-m primary" data-a="trocar-conta">Trocar conta do chat</button>`) : "";
    f.hidden = !h; if (f._h !== h) { f.innerHTML = h; f._h = h; }
  }
  async function conferirConta() {
    let c; try { c = await api("/api/chat/conta"); } catch { return; }
    // os limites de 5 h e 7 d são da conta: trocou, o valor guardado não vale mais
    try { const antes = localStorage.getItem("chat.conta"); if (c.id && antes !== c.id) { if (antes) { S.limite = null; localStorage.removeItem("chat.limite"); } localStorage.setItem("chat.conta", c.id); } } catch {}
    S.outraConta = c; tela();
  }
  setInterval(() => { if (S.aberto && !document.hidden) conferirConta(); }, 8000);
  // barra de uso em cima da caixa, cada contador com o seu gráfico: contexto desta sessão | limites da conta | tokens e custo desta conversa
  const anel = (p) => `<svg class="ch-anel" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/>${p > 0 ? `<circle class="v" cx="10" cy="10" r="7.5" pathLength="100" stroke-dasharray="${Math.max(p, 3)} 100"/>` : ""}</svg>`;
  function desenhaUso(p) {
    const u = S.uso, seg = [], uso = p.querySelector(".ch-uso"), cx = S.contexto;
    const pct = (rot, v, dica) => { const n = Math.min(100, Math.round(v)); seg.push(`<span class="${n >= 80 ? "alerta" : n >= 60 ? "atencao" : ""}" title="${esc(dica)}">${anel(n)}${esc(rot)} ${n}%</span>`); };
    pct("Contexto", cx ? cx.usado / cx.janela * 100 : 0, cx ? `Contexto desta sessão: ${mil(cx.usado)} de ${mil(cx.janela)} tokens` : "Esta sessão ainda não usou contexto");
    if (S.limite?.cinco != null) pct("5 h", S.limite.cinco * 100, "Quanto do limite de 5 horas do plano já foi usado (vale para a conta toda)");
    if (S.limite?.sete != null) pct("7 d", S.limite.sete * 100, "Quanto do limite de 7 dias do plano já foi usado (vale para a conta toda)");
    if (u && u.turnos) {
      const tot = u.entrada + u.cache + u.saida, f = (x) => (tot ? x / tot * 100 : 0).toFixed(1);
      seg.push(`<span class="fraco" title="${esc(`Consumo desta conversa desde que o chat foi aberto\nMemória reaproveitada: ${mil(u.cache)}\nLido agora: ${mil(u.entrada)}\nEscrito pelo Claude: ${mil(u.saida)}\nO custo é a estimativa da API`)}"><i class="ch-pilha" aria-hidden="true"><i class="a" style="width:${f(u.cache)}%"></i><i class="b" style="width:${f(u.entrada)}%"></i><i class="c" style="width:${f(u.saida)}%"></i></i>${mil(tot)} tokens · ~US$ ${u.custo.toFixed(2).replace(".", ",")}</span>`);
    }
    const uh = seg.join(""); if (uso._h !== uh) { uso.innerHTML = uh; uso._h = uh; }
  }
  // tarefa terminada numa conversa de projeto: atalho para a etapa em que ele está (some quando a tela já é essa)
  const revisarHtml = (trab) => {
    const r = S.revisar; if (!r || trab || S.pend.size || S.procurando || !S.itens.some((it) => it.k === "texto")) return "";
    const h = location.hash.split("?")[0]; if (h === r.hash || h.startsWith(r.hash + "/")) return "";
    const nome = S.projeto || nomePasta(r.pid);
    return `<button type="button" class="ch-rev" data-a="revisar" title="Abrir ${esc(nome)}">${ic(r.icone || "olho")}<span><b>${esc(r.etapa || "Abrir projeto")}</b><small>${esc(nome)}</small></span>${ic("dir")}</button>`;
  };
  function irRevisar() {
    const r = S.revisar; if (!r) return;
    // a conversa vai junto: ao chegar no projeto, o chat continua nesta e não na última dele
    if (S.conv) guardar(r.pid, S.conv);
    S.pid = r.pid;
    location.hash = r.hash;
  }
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
  // vivo: a sequência é do turno em andamento. Comando sem resultado fora dele foi interrompido (parou, caiu ou o servidor religou): não gira.
  function grupoHtml(g, vivo) {
    const falhas = g.filter((it) => S.res?.[it.id]?.erro).length, rodando = vivo && g.some((it) => !S.res?.[it.id]);
    const rotulos = [...new Set(g.map((it) => passado(it.nome)))];
    let t;
    if (g.length === 1) t = passado(g[0].nome) + (g[0].resumo ? " " + g[0].resumo : "");
    else { const mostra = rotulos.slice(0, 2), resto = g.length - mostra.length; t = mostra.join(", ") + (resto > 0 ? ` e mais ${resto} ${resto === 1 ? "ação" : "ações"}` : ""); }
    const k = "g" + g[0].id, aberto = S.abertos.has(k);
    const linhas = g.map((it) => { const r = S.res?.[it.id]; return `<details class="ch-f${r?.erro ? " erro" : ""}" data-k="f${it.id}"${S.abertos.has("f" + it.id) ? " open" : ""}><summary><span class="ch-fn">${esc(rotFerr(it.nome))}</span> <span class="ch-fr">${esc(it.resumo || "")}</span>${r ? (r.erro ? " <em>falhou</em>" : "") : vivo ? '<i class="ch-gira"></i>' : ' <em class="ch-fx">interrompido</em>'}</summary>${r?.texto ? `<pre>${esc(r.texto)}</pre>` : ""}</details>`; }).join("");
    const prints = g.flatMap((it) => [...(it.imgs || []), ...(S.res?.[it.id]?.imgs || [])]);
    return `<details class="ch-fg" data-k="${k}"${aberto ? " open" : ""}><summary><span class="ch-fs">${esc(t)}${falhas ? `, <em>${falhas} falhou</em>` : ""}</span>${rodando ? '<i class="ch-gira"></i>' : ""}</summary><div class="ch-fl">${linhas}</div></details>${prints.length ? tiraDeMidias(prints) : ""}`;
  }
  // ---------- anexos e prints: miniatura na conversa e janela para ver em tamanho grande ----------
  const abreAttrs = (m) => ` data-a="ver" data-u="${esc(m.url)}" data-t="${esc(m.tipo)}" data-n="${esc(m.nome)}" role="button" tabindex="0" title="${esc((m.tipo === "arquivo" ? "Mostrar na pasta: " : "Abrir ") + m.nome)}"`;
  const ICONE_TIPO = { imagem: "imagem", video: "filme", audio: "audio", pdf: "texto", arquivo: "clipe" };
  function miniatura(m, extra = "") {
    const nome = esc(m.nome);
    if (!m.url) return `<span class="ch-ax"${m.sumiu ? ' title="Este arquivo não está mais neste computador"' : ""}>${ic(ICONE_TIPO[m.tipo] || "clipe")}<span>${nome}</span>${extra}</span>`;
    if (m.tipo === "imagem") return `<span class="ch-mi"${abreAttrs(m)}><img src="${esc(m.url)}" alt="${nome}"/>${extra}</span>`;
    if (m.tipo === "video") return `<span class="ch-mi"${abreAttrs(m)}><video src="${esc(m.url)}#t=0.3" muted preload="metadata" playsinline></video><i class="ch-play">${ic("play")}</i>${extra}</span>`;
    return `<span class="ch-ax abre ${esc(m.tipo)}"${abreAttrs(m)}>${ic(ICONE_TIPO[m.tipo] || "clipe")}<span>${nome}</span>${extra}</span>`;
  }
  const tiraDeMidias = (l) => { const vistos = new Set(); return `<div class="ch-prints">${l.filter((m) => !m.url || (!vistos.has(m.url) && vistos.add(m.url))).map((m) => miniatura(m)).join("")}</div>`; };
  const fechaVer = () => { document.getElementById("chat-vis")?.remove(); document.removeEventListener("keydown", teclaVer, true); window.removeEventListener("resize", ajustaVer); };
  // o visor fecha com Esc (menos quando se está escrevendo) ou clicando no fundo
  function teclaVer(e) {
    if (e.key !== "Escape" || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.querySelector(".modal")) return;
    e.preventDefault(); e.stopPropagation(); fechaVer();
  }
  async function mostraNaPasta(url) { try { await api(url + "/mostrar", { method: "POST", body: {} }); } catch (e) { try { toast(e.message, 4000); } catch {} } }
  // tamanho do visor: a mídia na proporção dela, o maior que couber no centro da janela (imagem e vídeo sem moldura preta)
  function ajustaVer() {
    const d = document.getElementById("chat-vis"); if (!d) return;
    const topo = (parseInt(getComputedStyle(document.documentElement).getPropertyValue("--barra-h")) || 0);
    const maxW = Math.max(240, Math.round(innerWidth * .62)), maxH = Math.max(160, Math.round((innerHeight - topo) * .66));
    let w, h;
    if (d._t === "audio") { w = Math.min(420, maxW); h = 74; }
    else if (d._t === "pdf") { w = Math.min(980, maxW); h = maxH - 48; }
    else { const nw = d._nw || 4, nh = d._nh || 3, k = Math.min(maxW / nw, maxH / nh, d._t === "imagem" ? Math.max(1, 480 / nw) : Infinity); w = Math.max(240, Math.round(nw * k)); h = Math.round(nh * k);
      // zoom: a moldura cresce junto com a imagem até o limite da janela; passou disso, a imagem amplia dentro dela
      const z = d._z || 1, zc = Math.max(1, Math.min(z, (innerWidth - 48) / w, (innerHeight - topo - 48) / h)); d._res = z / zc; w = Math.round(w * zc); h = Math.round(h * zc); }
    const vp = d.querySelector(".ch-vp"); vp.style.width = Math.round(w) + "px";
    // vídeo: a altura medida é a do quadro; a barra do reprodutor (reprodutor.js) entra embaixo, por fora dela
    if (d._t === "video") { vp.style.height = "auto"; vp.style.setProperty("--vh", Math.round(h) + "px"); }
    else vp.style.height = Math.round(h) + "px";
    d._pinta?.();
  }
  function verMidia({ u, t, n }) {
    if (!/^\/api\/chat\/midia\/[a-f0-9]+$/.test(u || "")) return;
    if (t === "arquivo") return mostraNaPasta(u);
    abreMini(u, t, n, () => mostraNaPasta(u));
  }
  // o mesmo miniplayer para o resto do EditClau (material trazido na Decupagem): { url, tipo: imagem|video|audio, nome, mostrar() }
  window.miniplayer = ({ url, tipo, nome, mostrar }) => abreMini(url, tipo, nome, mostrar);
  function abreMini(u, t, n, naPasta) {
    fechaVer();
    const d = document.createElement("div"); d.id = "chat-vis"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", n);
    d._t = t; d.classList.add(t === "imagem" || t === "video" ? "sobre" : "caixa");
    const corpo = t === "imagem" ? `<img src="${esc(u)}" alt="" draggable="false"/>` : t === "video" ? `<video src="${esc(u)}" controls autoplay playsinline></video>` : t === "audio" ? `<audio src="${esc(u)}" controls autoplay></audio>` : `<iframe src="${esc(u)}"></iframe>`;
    d.innerHTML = `<div class="ch-vc"><header><b>${esc(n)}</b><span class="ch-vb"><button type="button" data-v="pasta" title="Mostrar na pasta">${ic("pasta")}</button><button type="button" data-v="x" title="Fechar (Esc)">${ic("fechar")}</button></span></header><div class="ch-vp ${esc(t)}">${corpo}`
      + (t === "imagem" ? `<div class="ch-zoom" title="Roda do mouse dá zoom · arraste para mover"><button type="button" data-v="reset" title="Voltar ao tamanho inicial">100%</button><button type="button" data-v="mais" title="Aumentar">${ic("novo")}</button></div>` : "") + `</div></div>`;
    const zoom = t === "imagem" ? zoomavel(d) : null;
    d.addEventListener("click", (e) => {
      e.stopPropagation();
      const v = e.target.closest("[data-v]")?.dataset.v;
      if (v === "pasta") return naPasta();
      if (zoom && v && v in zoom) return zoom[v]();
      if (v === "x" || e.target === d) fechaVer();
    });
    const mede = (w, h) => { if (w && h) { d._nw = w; d._nh = h; } ajustaVer(); };
    const img = d.querySelector(".ch-vp img"), vid = d.querySelector(".ch-vp video");
    img?.addEventListener("load", () => mede(img.naturalWidth, img.naturalHeight));
    vid?.addEventListener("loadedmetadata", () => mede(vid.videoWidth, vid.videoHeight));
    d.querySelector("video, audio")?.addEventListener("error", () => { d.querySelector(".ch-vp").innerHTML = `<p>Este formato não toca aqui dentro. Use o botão da pasta, em cima, para abrir no computador.</p>`; });
    document.body.appendChild(d); document.addEventListener("keydown", teclaVer, true); window.addEventListener("resize", ajustaVer);
    ajustaVer();
  }
  function zoomavel(d) {
    const vp = d.querySelector(".ch-vp"), img = vp.querySelector("img"), pct = d.querySelector("[data-v=reset]");
    let z = 1, x = 0, y = 0, arr = null;
    const pinta = () => { const res = d._res || 1; if (res === 1) x = y = 0; img.style.transform = `translate(${x}px, ${y}px) scale(${res})`; pct.textContent = Math.round(z * 100) + "%"; };
    d._pinta = pinta;
    // o ponto debaixo do mouse fica no lugar enquanto a imagem cresce (a moldura cresce centrada; só o que passa do limite da janela é ampliado dentro dela)
    const para = (nz, cx, cy) => {
      nz = Math.min(10, Math.max(1, nz));
      const r = vp.getBoundingClientRect(), px = cx == null ? 0 : cx - (r.left + r.width / 2), py = cy == null ? 0 : cy - (r.top + r.height / 2), r0 = d._res || 1;
      z = nz; d._z = z; ajustaVer();
      const k = (d._res || 1) / r0; x = px - (px - x) * k; y = py - (py - y) * k; pinta();
    };
    vp.addEventListener("wheel", (e) => { e.stopPropagation(); e.preventDefault(); para(z * Math.exp(-e.deltaY * 0.0018), e.clientX, e.clientY); }, { passive: false });
    vp.addEventListener("mousedown", (e) => { if (e.button === 1) e.preventDefault(); });
    vp.addEventListener("auxclick", (e) => { if (e.button === 1) e.preventDefault(); });
    vp.addEventListener("pointerdown", (e) => { if (e.target.closest("button") || (e.button !== 1 && !(e.button === 0 && (d._res || 1) > 1))) return; e.preventDefault(); arr = { x: e.clientX - x, y: e.clientY - y }; vp.setPointerCapture(e.pointerId); vp.classList.add("arrastando"); });
    vp.addEventListener("pointermove", (e) => { if (!arr) return; x = e.clientX - arr.x; y = e.clientY - arr.y; pinta(); });
    vp.addEventListener("dblclick", (e) => { if (e.target.closest("button")) return; e.preventDefault(); x = y = 0; para(1); });
    const solta = () => { arr = null; vp.classList.remove("arrastando"); };
    vp.addEventListener("pointerup", solta); vp.addEventListener("pointercancel", solta);
    return { mais: () => para(z * 1.25), reset: () => { x = y = 0; para(1); } };
  }
  function itemHtml(it, i) {
    switch (it.k) {
      case "eu": return `<div class="ch-b eu">${esc(it.texto).replace(/\n/g, "<br>")}${it.anexos?.length ? `<div class="ch-bax">${it.anexos.map((a) => miniatura(typeof a === "string" ? { nome: a } : a)).join("")}</div>` : ""}</div>`;
      case "texto": {
        // imagem ou vídeo citado só como link também ganha a prévia, embaixo da resposta
        const soltas = Object.entries(it.midias || {}).filter(([cru, m]) => (m.tipo === "imagem" || m.tipo === "video") && !new RegExp("!\\[[^\\]\\n]*\\]\\(\\s*<?" + cru.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(it.texto)).map(([, m]) => m);
        return `<div class="ch-b ia">${md(it.texto, it.midias)}${soltas.length ? tiraDeMidias(soltas) : ""}</div>`;
      }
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
  const menuMais = () => `<button data-a="anexar"><span>Adicionar arquivos ou fotos</span>${ic("clipe")}</button><button data-a="barra"><span>Comandos de barra<small>Skills e comandos com /</small></span><b class="ch-k">/</b></button><hr><button data-a="nova"><span>Nova conversa</span>${ic("novo")}</button><button data-a="sessoes"><span>Conversas anteriores</span>${ic("historico")}</button><button data-a="som"><span>Som dos avisos<small>${somLigado() ? "Toca quando o Claude termina, dá erro ou pede autorização" : "Desligado: só o número no ícone do chat"}</small></span>${somLigado() ? ic("ok", "ck") : ""}</button>` + (S.estado === "parado" ? `<hr>` + menuModos() : "");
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
    { nome: "clear", tipo: "chat", a: "limpar", desc: "Arquiva esta conversa e começa uma nova" },
    { nome: "model", tipo: "chat", a: "menu-modelo", desc: "Escolhe o modelo (Opus, Sonnet, Haiku)" },
    { nome: "modo", tipo: "chat", a: "menu-modo", desc: "O que o Claude pode fazer sem perguntar" },
    { nome: "historico", tipo: "chat", a: "sessoes", desc: "Conversas anteriores, por pasta" },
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
    const ta = $c("textarea"); ta.value = ""; ajustaCaixa(); S.sug = null; $c(".ch-sug").hidden = true;
    if (l.a === "anexar") return escolherAnexos();
    if (l.a === "limpar") return limparConversa();
    $c(`[data-a="${l.a}"]`)?.click();
  }
  function escolheSug(i) {
    const c = S.sug?.itens[i]; if (!c) return;
    const ta = $c("textarea");
    if (c.tipo === "chat") return executaLocal(c);
    ta.value = "/" + c.nome + " "; ta.focus(); ta.dispatchEvent(new Event("input"));
  }
  // ---------- anexos ----------
  function desenhaAnexos() {
    const box = $c(".ch-anexos"); if (!box) return;
    const h = S.anexos.map((a, i) => miniatura(a, `<button data-a="tirar-anexo" data-i="${i}" title="Tirar">${ic("fechar")}</button>`)).join("");
    box.hidden = !S.anexos.length; if (box._h !== h) { box.innerHTML = h; box._h = h; }
  }
  const addAnexo = (path, info = {}) => { if (S.anexos.length >= 12 || S.anexos.some((a) => a.path === path)) return; S.anexos.push({ nome: path.split(/[\\/]/).pop(), ...info, path }); };
  async function escolherAnexos() {
    let ultima = ""; try { ultima = localStorage.getItem("chat.pasta-anexo") || ""; } catch {}
    try {
      const r = await api("/api/escolher-arquivo", { method: "POST", body: { titulo: "Anexar ao chat do Claude", dir: ultima, filtro: [["Todos os arquivos", "*.*"], ["Imagens", "*.png;*.jpg;*.jpeg;*.webp;*.gif"], ["Vídeos", "*.mp4;*.mov;*.webm;*.m4v;*.mkv;*.avi;*.mxf;*.mts;*.m2ts;*.wmv;*.flv;*.mpg;*.mpeg;*.3gp;*.ogv"], ["Documentos", "*.pdf;*.docx;*.txt;*.md;*.json;*.csv"]], multi: true } });
      const ps = (r.paths && r.paths.length ? r.paths : r.path ? [r.path] : []).map(String);
      let infos = []; if (ps.length) { try { infos = await api("/api/chat/midias", { method: "POST", body: { paths: ps } }); } catch {} } // endereço para a miniatura; sem ele o anexo vai do mesmo jeito
      for (const p of ps) addAnexo(p, infos.find((x) => x.path === p));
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
        addAnexo(j.path, { nome, url: j.url, tipo: j.tipo });
      } catch (e) { S.erro = "Não consegui anexar " + nome + ": " + e.message; }
    }
    tela();
  }
  // ---------- histórico de conversas: popup ao lado direito do painel ----------
  const fechaHist = () => { clearInterval(S.histRel); S.histRel = null; S.confirma = null; document.getElementById("chat-conf")?.remove(); const h = document.getElementById("chat-hist"); if (h) h.hidden = true; document.querySelector("#chat-painel [data-a=sessoes]")?.classList.remove("on"); };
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
  // "Atualizado há 3 min.", como na biblioteca do app
  const faz = (t) => { const m = Math.floor((Date.now() - t) / 60000), g = diaDe(t); if (m < 1) return "Atualizado agora"; if (m < 60) return `Atualizado há ${m} min.`; if (m < 1440) return `Atualizado há ${Math.floor(m / 60)} h`; return "Atualizado " + new Date(t).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(/\.$/, "") + "."; };
  // uma conversa na lista: dentro da pasta é só o título (barra do app); em Recentes leva embaixo quando mexeu e a pasta (biblioteca do app).
  // A que o editor pediu para excluir fica marcada e a pergunta abre numa caixa à parte (desenhaConf)
  function linhaHist(s, naPasta, filha) {
    const meta = naPasta ? "" : `<small>${faz(s.em)}<i class="ch-pt">·</i>${ic("pasta")}${esc(nomeGrupo(s))}${s.aberta ? '<i class="ch-pt">·</i>aberta' : ""}</small>`;
    return `<div class="ch-hi${naPasta ? " na" : " re"}${filha ? " filha" : ""}${s.id === S.sessaoId ? " atual" : ""}${S.confirma === s.id ? " conf" : ""}" data-s="${s.id}"><button class="ch-hs" data-a="sessao" data-s="${s.id}" title="${esc(s.titulo + "\n" + quando(s.em) + (s.aberta ? " · aberta" : ""))}">${s.situacao ? `<i class="ch-st st-${s.situacao}" title="${SIT_TXT[s.situacao]}"></i>` : ""}<b>${esc(s.titulo)}</b>${meta}</button>
        <span class="ch-ha">${s.noApp ? `<button class="ch-i" data-a="abrir-app" data-s="${s.id}" title="Abrir no app do Claude">${ic("abrir")}</button>` : ""}<button class="ch-i" data-a="${S.verArq ? "desarquivar" : "arquivar"}" data-s="${s.id}" title="${S.verArq ? "Desarquivar" : "Arquivar"}">${ic(S.verArq ? "desfazer" : "arquivar")}</button><button class="ch-i ${s.noApp ? "fraco" : ""}" data-a="excluir" data-s="${s.id}" title="${s.noApp ? "Esta conversa é do app: exclua por lá" : "Excluir"}">${ic("lixo")}</button></span></div>`;
  }
  // conversa aberta sem pasta escolhida no app roda numa pasta scratch-<data>: todas elas viram "Nenhuma pasta", como lá
  const semPasta = (s) => /^scratch-\d{4}-\d{2}-\d{2}/.test(String(s.raiz || s.cwd || "").split(/[\\/]/).filter(Boolean).pop() || "");
  const nomeGrupo = (s) => (!s.noApp ? "Só no EditClau" : semPasta(s) ? "Nenhuma pasta" : s.pasta || s.cwd || "?");
  function caixaExcluir(s) {
    const t = esc(s.titulo), arq = !S.verArq ? `<button class="ch-bt" data-a="arquivar" data-s="${s.id}">${ic("arquivar")}Arquivar</button>` : "";
    if (s.noApp) return `<b>${t}</b><small>Esta conversa também está no app do Claude. Para excluir, use o menu da conversa por lá${S.verArq ? "." : "; aqui dá para arquivar."}</small><div class="ch-cb"><button class="ch-bt" data-a="excluir-nao">${S.verArq ? "Fechar" : "Cancelar"}</button>${arq}</div>`;
    return `<b>Excluir “${t}”?</b><small>Some também do app do Claude e não dá para recuperar.${S.verArq ? "" : " Para só tirar da lista, arquive."}</small><div class="ch-cb"><button class="ch-bt" data-a="excluir-nao">Cancelar</button>${arq}<button class="ch-bt perigo" data-a="excluir-sim" data-s="${s.id}">${ic("lixo")}Excluir</button></div>`;
  }
  // fora do histórico (a lista cortava a pergunta): ao lado dele, na altura da conversa; sem espaço ao lado, logo abaixo ou acima dela
  function desenhaConf() {
    let c = document.getElementById("chat-conf");
    const h = document.getElementById("chat-hist"), s = S.confirma && (S.ss || []).find((x) => x.id === S.confirma);
    const linha = s && h && !h.hidden && h.querySelector(`.ch-hi[data-s="${CSS.escape(s.id)}"]`);
    if (!linha) { S.confirma = null; c?.remove(); return; }
    const nova = !c;
    if (nova) { c = document.createElement("div"); c.id = "chat-conf"; c.setAttribute("role", "alertdialog"); c.setAttribute("aria-label", "Excluir conversa"); c.addEventListener("click", aoClicar); document.body.appendChild(c); }
    const html = caixaExcluir(s), mudou = c._h !== html; if (mudou) { c.innerHTML = html; c._h = html; }
    const r = linha.getBoundingClientRect(), hr = h.getBoundingClientRect(), lr = h.querySelector(".ch-hl").getBoundingClientRect(), w = c.offsetWidth, a = c.offsetHeight;
    const meio = Math.min(lr.bottom, Math.max(lr.top, r.top + r.height / 2));
    let x = hr.right + 10, y = meio - a / 2;
    const lado = x + w <= innerWidth - 8;
    if (!lado) { x = Math.max(8, Math.min(r.left + (r.width - w) / 2, innerWidth - w - 8)); y = r.bottom + 6 + a <= innerHeight - 8 ? r.bottom + 6 : r.top - a - 6; }
    y = Math.max(8, Math.min(y, innerHeight - a - 8));
    c.style.left = Math.round(x) + "px"; c.style.top = Math.round(y) + "px";
    c.classList.toggle("lado", lado); c.style.setProperty("--seta", Math.round(Math.min(a - 16, Math.max(16, meio - y))) + "px");
    if (nova || mudou) c.querySelector("[data-a=excluir-nao]")?.focus({ preventScroll: true });
  }
  function desenhaHist() { desenhaLista(); desenhaConf(); }
  function desenhaLista() {
    const hh = document.getElementById("chat-hist"), l = hh?.querySelector(".ch-hl"); if (!l) return;
    const marca = (sel, ligado) => hh.querySelectorAll(sel).forEach((b) => { const on = ligado(b.dataset.v); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); if (b.getAttribute("role") === "tab") b.setAttribute("aria-selected", on); });
    marca("[data-a=aba]", (v) => (v === "arq") === !!S.verArq);
    marca("[data-a=agrupar]", (v) => v === S.agrupar);
    const qtd = hh.querySelector(".ch-hq");
    if (!S.ss) { qtd.textContent = ""; l.innerHTML = '<div class="ch-ls-v">Carregando…</div>'; return; }
    const topo = l.scrollTop, q = S.busca.trim().toLowerCase(), ss = S.ss.filter((s) => !q || String(s.titulo).toLowerCase().includes(q) || String(s.pasta || "").toLowerCase().includes(q));
    qtd.textContent = ss.length ? `${ss.length} ${ss.length === 1 ? "conversa" : "conversas"}` : "";
    if (!ss.length) {
      l.innerHTML = vazioUi(S.ss.length ? "busca" : S.verArq ? "arquivar" : "historico", S.ss.length ? "Nada com esse texto" : S.verArq ? "Nenhuma conversa arquivada" : "Nenhuma conversa ainda", S.ss.length ? "Tente outra palavra." : S.verArq ? "Arquive uma conversa para guardá-la aqui sem apagar." : "As conversas com o Claude aparecem aqui.", "", "solto"); return;
    }
    let h = "";
    if (S.agrupar === "pasta") {
      // as pastas do app do Claude, com as mesmas conversas; uma sessão aberta a partir de outra fica logo abaixo dela, mais para dentro.
      // O que o app não conhece (conversa começada aqui) fica em "Só no EditClau", por último, depois de "Nenhuma pasta"
      const porLocal = new Map(ss.filter((s) => s.local).map((s) => [s.local, s])), filhas = new Map();
      const chave = (s) => (!s.noApp ? "editclau" : semPasta(s) ? "nenhuma" : String(s.raiz || s.cwd || s.pasta || "?"));
      const mapa = new Map();
      for (const s of ss) {
        const mae = s.pai && porLocal.get(s.pai);
        if (mae && mae !== s && !(mae.pai && porLocal.has(mae.pai))) { if (!filhas.has(mae.id)) filhas.set(mae.id, []); filhas.get(mae.id).push(s); continue; }
        const k = chave(s); if (!mapa.has(k)) mapa.set(k, { nome: nomeGrupo(s), itens: [] }); mapa.get(k).itens.push(s);
      }
      for (const k of ["nenhuma", "editclau"]) if (mapa.has(k)) { const g = mapa.get(k); mapa.delete(k); mapa.set(k, g); }
      // duas pastas com o mesmo nome (em lugares diferentes): mostra a pasta de cima ao lado, para o editor distinguir
      const repetidos = new Map(); for (const g of mapa.values()) repetidos.set(g.nome, (repetidos.get(g.nome) || 0) + 1);
      let i = 0;
      for (const [k, g] of mapa) {
        const todos = g.itens.flatMap((s) => [s, ...(filhas.get(s.id) || [])]);
        // o que o editor abriu ou fechou manda; sem isso, abrem a pasta mais recente e a da conversa atual. Com busca, todas abertas
        const aberta = !!q || (S.abertas.has(k) ? S.abertas.get(k) : (!i && k !== "editclau") || todos.some((s) => s.id === S.sessaoId)), pai = repetidos.get(g.nome) > 1 ? k.split(/[\\/]/).filter(Boolean).slice(-2, -1)[0] : "";
        const sinal = aberta ? "" : (todos.find((s) => s.situacao === "pergunta") || todos.find((s) => s.situacao === "trabalhando") || todos.find((s) => s.situacao === "nova"))?.situacao;
        const dica = k === "nenhuma" ? "Conversas sem pasta escolhida" : k === "editclau" ? "Conversas começadas aqui no EditClau, que o app do Claude não lista" : k;
        h += `<section class="ch-g${aberta ? "" : " fechada"}${k === "editclau" ? " so" : ""}"><button class="ch-gh" data-a="grupo" data-k="${esc(k)}" aria-expanded="${aberta}" title="${esc(dica + "\n" + todos.length + (todos.length === 1 ? " conversa" : " conversas"))}">${ic(aberta ? "pasta-aberta" : "pasta")}<b>${esc(g.nome)}${pai ? `<em class="ch-gp">em ${esc(pai)}</em>` : ""}</b>${sinal ? `<i class="ch-st st-${sinal}" title="${SIT_TXT[sinal]}"></i>` : ""}</button>${aberta ? g.itens.map((s) => linhaHist(s, true) + (filhas.get(s.id) || []).map((f) => linhaHist(f, true, true)).join("")).join("") : ""}</section>`;
        i++;
      }
    } else {
      // Recentes é a lista do app; as conversas só daqui ficam na pasta delas (com busca, aparecem também)
      const app = ss.filter((s) => s.noApp || q || s.id === S.sessaoId);
      h = app.length ? app.map((s) => linhaHist(s, false)).join("") : `<div class="ch-ls-v">As conversas começadas aqui estão em Pastas, em “Só no EditClau”.</div>`;
    }
    l.innerHTML = h; l.scrollTop = topo;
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
    if (id === S.sessaoId && a !== "desarquivar") { if (S.conv) api(`/api/chat/${S.conv}/fechar`, { method: "POST", body: {} }).catch(() => {}); guardar(S.pid, "nova"); zeraConversa(); clearTimeout(S.timer); tela(); }
    try { toast((a === "excluir" ? "Conversa excluída" : a === "arquivar" ? "Conversa arquivada" : "Conversa desarquivada") + (r?.doApp && a !== "excluir" ? ". O app aberto só reflete depois de reaberto." : ""), r?.doApp ? 5000 : 2200); } catch {}
  }
  // /clear: conversa em branco, e a anterior vai para as Arquivadas, aqui e no app (o + e o /nova só abrem outra).
  // Não arquiva o que ainda está em andamento: resposta rodando ou conversa em uso no app ou no terminal.
  async function limparConversa() {
    if (S.procura) await S.procura;
    const conv = S.conv, id = S.sessaoId, parada = S.estado === "parado", emUso = S.emUso;
    const aviso = (t) => { try { toast(t, 5000); } catch {} };
    fechaMenu(); fechaHist(); guardar(S.pid, "nova"); zeraConversa(); clearTimeout(S.timer); tela(); $c("textarea").focus();
    if (!parada) return aviso("O Claude ainda está trabalhando na conversa anterior, então não arquivei. Ela termina em segundo plano.");
    if (conv) api(`/api/chat/${conv}/fechar`, { method: "POST", body: {} }).catch(() => {});
    if (!id) return;
    if (emUso) return aviso("A conversa anterior está em uso no app do Claude ou no terminal, então não arquivei.");
    try {
      const r = await api(`/api/chat/sessao/${id}/arquivar`, { method: "POST", body: { arquivar: true } });
      aviso("Conversa anterior arquivada" + (r?.doApp ? ". No app do Claude ela sai da lista quando você reabrir o app." : ""));
    } catch (e) { aviso("Abri uma conversa nova, mas não consegui arquivar a anterior: " + e.message); }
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
    S.revisar = r.revisar || null; S.cwdFora = r.cwd || null;
    S.pastaConv = r.fora ? r.pasta : null; S.projeto = r.projeto || null; S.titulo = r.titulo || null; S.contexto = r.contexto || null; S.sessaoId = r.sessao || null;
    if (S.dasFichas[r.id] && r.sessao) lembrarFicha(S.dasFichas[r.id], r.sessao);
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
  function zeraConversa() { S.ger++; S.vez++; S.revisar = null; S.pastaConv = null; S.projeto = null; S.emUso = false; S.procurando = false; S.procura = null; S.conv = null; S.itens = []; S.res = {}; S.pend.clear(); S.estado = "parado"; S.uso = null; S.erro = ""; S.parcial = ""; S.titulo = null; S.contexto = null; S.sessaoId = null; S.anexos = []; }
  async function abrirConversa(sessao, cwd) {
    const v = ++S.vez;
    S.erro = ""; S.itens = []; S.res = {}; S.pend.clear(); S.desde = 0; S.parcial = ""; S.uso = null; S.contexto = null; S.revisar = null;
    try {
      const r = await api("/api/chat/abrir", { method: "POST", body: { id: S.pid, sessao, cwd: cwd || undefined, modelo: S.modelo, modo: S.modo } });
      if (v !== S.vez) return;
      absorver(r); guardar(S.pid, r.id); S.forcaFim = true;
    } catch (e) { if (v !== S.vez) return; S.erro = e.message; }
    tela(); agendar();
  }
  // a conversa desta pasta: a que já estava aberta nesta aba; sem ela, a última conversa do projeto ("nova" = o editor pediu uma em branco)
  async function retomarOuNova() {
    const pid = S.pid, id = guardado()[pid];
    if (id && id !== "nova") {
      try { const r = await api(`/api/chat/${id}/eventos?desde=0`); if (pid !== S.pid) return; S.itens = []; S.res = {}; S.pend.clear(); S.desde = 0; absorver(r); S.forcaFim = true; tela(); agendar(); return; }
      catch { guardar(pid, null); }
    }
    const anexos = S.anexos; zeraConversa(); S.anexos = anexos;
    if (id === "nova" || !pid || pid === "geral") return tela();
    const g = S.ger;
    S.procurando = true; tela();
    S.procura = (async () => {
      let u = null; try { u = await api("/api/chat/ultima?id=" + encodeURIComponent(pid)); } catch {}
      if (g !== S.ger || S.conv) return;
      if (u?.id) { const ax = S.anexos; await abrirConversa(u.id); if (g !== S.ger) return; S.anexos = ax; S.emUso = !!u.emUso; }
      S.procurando = false; S.procura = null; tela();
    })();
    await S.procura;
  }
  // o servidor religou ou soltou a conversa parada há horas: a sessão está no disco, então reabre a mesma e segue
  function perdeu() {
    guardar(S.pid, null); S.conv = null; S.sessaoId = null; S.estado = "parado"; S.pend.clear();
    S.erro = S.itens.length ? "Não achei mais esta conversa. Mande uma mensagem para começar outra (o histórico fica em Conversas)." : "";
    tela();
  }
  function reconectar() {
    if (S.religando) return S.religando;
    const sessao = S.sessaoId, cwd = S.cwdFora, v = S.vez, trab = S.estado !== "parado";
    S.religando = (async () => {
      if (!sessao) { perdeu(); return false; }
      let r;
      try { r = await api("/api/chat/abrir", { method: "POST", body: { id: S.pid, sessao, cwd: cwd || undefined, modelo: S.modelo, modo: S.modo } }); }
      catch (e) { if (v === S.vez && (e.status === 400 || e.status === 404)) perdeu(); return false; } // sem resposta: o servidor ainda está subindo, a próxima sondagem tenta de novo
      if (v !== S.vez) return false;
      if (!(r.eventos || []).length) { perdeu(); return false; }
      S.itens = []; S.res = {}; S.pend.clear(); S.desde = 0; absorver(r); guardar(S.pid, r.id);
      S.erro = trab ? "O EditClau religou enquanto o Claude respondia. A conversa continua aqui: mande “continue” para ele terminar." : "";
      tela(); return true;
    })().finally(() => { S.religando = null; });
    return S.religando;
  }
  async function enviar() {
    const ta = $c("textarea"), texto = ta.value.trim();
    // comando do chat sem argumento (/nova, /model…): resolve na tela, não vai para o Claude
    const mc = /^\/(\S+)\s*$/.exec(texto), loc = mc && LOCAIS.find((x) => x.nome === mc[1].toLowerCase()); if (loc) return executaLocal(loc);
    if ((!texto && !S.anexos.length) || S.estado !== "parado") return;
    if (S.procura) { await S.procura; if (S.estado !== "parado") return; } // a conversa do projeto ainda está abrindo: a mensagem vai nela
    if (S.emUso) { if (!(await confirmar("Esta conversa está sendo usada agora (no app do Claude ou no terminal). Escrever aqui ao mesmo tempo pode misturar as duas e deixar a conversa fora de ordem. Mandar mesmo assim?"))) return; S.emUso = false; }
    S.erro = "";
    try {
      if (!S.conv) { await abrirConversa(null); if (!S.conv) return; }
      const guardados = S.anexos, anexos = guardados.map((a) => a.path);
      ta.value = ""; ajustaCaixa(); S.anexos = [];
      const manda = () => api(`/api/chat/${S.conv}/enviar`, { method: "POST", body: { texto, desde: S.desde, anexos } });
      let v = S.vez, r;
      try { r = await manda(); }
      catch (e) {
        let ok = e.status === 404 && (await reconectar());
        if (!ok && e.status === 404 && !S.conv) { await abrirConversa(null); v = S.vez; ok = !!S.conv; }
        if (!ok) { if (!ta.value) { ta.value = texto; ajustaCaixa(); } if (!S.anexos.length) S.anexos = guardados; throw e; }
        r = await manda();
      }
      if (v !== S.vez) return;
      S.forcaFim = true; absorver(r); tela(); agendar();
    } catch (e) { S.erro = e.message; tela(); }
  }
  async function buscar() {
    if (!S.aberto || !S.conv) return;
    const conv = S.conv;
    try { const r = await api(`/api/chat/${conv}/eventos?desde=${S.desde}`); if (conv !== S.conv) return; absorver(r); tela(); }
    catch (e) { if (e.status === 404 && conv === S.conv) await reconectar(); }
  }
  function agendar() {
    clearTimeout(S.timer);
    if (!S.aberto || !S.conv) return;
    S.timer = setTimeout(async () => { await buscar(); agendar(); }, S.estado === "parado" ? 2500 : 450);
  }
  async function mudarCfg(k, v) {
    if (k === "modelo") S.modelo = v; else S.modo = v; prefs();
    if (S.conv) { const vez = S.vez; try { const r = await api(`/api/chat/${S.conv}/config`, { method: "POST", body: { [k]: v } }); if (vez === S.vez) absorver(r); } catch (e) { if (e.status === 404) await reconectar(); else S.erro = e.message; } }
    tela();
  }
  async function aoClicar(e) {
    const b = e.target.closest("[data-a]"); if (!b) return;
    const a = b.dataset.a;
    if (a === "fechar") return alternar(false);
    if (a === "enviar") return enviar();
    if (a === "parar") { try { await api(`/api/chat/${S.conv}/parar`, { method: "POST", body: {} }); } catch {} return; }
    if (a === "rechecar") return conferirLogin();
    if (a === "revisar") return irRevisar();
    if (a === "som") { fechaMenu(); const liga = !somLigado(); try { localStorage.setItem("chat.som", liga ? "1" : "0"); toast(liga ? "Som dos avisos ligado" : "Som dos avisos desligado"); } catch {} if (liga) tocar("pronto"); return; }
    if (a === "entrar") { await entrarNoClaude(); await conferirConta(); return conferirLogin(); }
    if (a === "trocar-conta") { if (await entrarNoClaude()) { S.erro = ""; await conferirConta(); if (S.outraConta?.outra) toast("A conta ainda é diferente da do app. No navegador, entre na conta nova", 6000); } return conferirLogin(); }
    if (a === "sug") return escolheSug(+b.dataset.i);
    if (a === "barra") { fechaMenu(); const ta = $c("textarea"); ta.value = "/"; ta.focus(); ta.dispatchEvent(new Event("input")); return; }
    if (a === "menu-mais") return abreMenu(b, menuMais());
    if (a === "menu-pasta") return abrePastas(b);
    if (a === "pasta") { fechaMenu(); return trocaPasta(b.dataset.v); }
    if (a === "anexar") { fechaMenu(); return escolherAnexos(); }
    if (a === "tirar-anexo") { S.anexos.splice(+b.dataset.i, 1); return tela(); }
    if (a === "ver") { e.preventDefault(); e.stopPropagation(); return verMidia(b.dataset); }
    if (a === "fecha-hist") return fechaHist();
    if (a === "menu-modo") return abreMenu(b, menuModos());
    if (a === "menu-modelo") return abreMenu(b, menuModelos());
    if (a === "cfg") { fechaMenu(); return mudarCfg(b.dataset.k, b.dataset.v); }
    if (a === "copiar") return copiarResposta(+b.dataset.i);
    if (a === "sessoes") { fechaMenu(); return abreHist(); }
    if (a === "sessao") {
      const x = (S.ss || []).find((q) => q.id === b.dataset.s);
      if (x?.emUso && !(await confirmar("Esta conversa está sendo usada agora (no app do Claude ou no terminal). Abrir aqui ao mesmo tempo pode misturar as duas e deixar a conversa fora de ordem. Abrir mesmo assim?"))) return;
      // a lista é de todas as pastas: só vai com a pasta dela a conversa que não é desta (a daqui abre normal, sem ficar "de fora")
      const id = b.dataset.s, daqui = await api("/api/chat/sessoes?id=" + encodeURIComponent(S.pid) + (S.verArq ? "&arquivadas=1" : "")).catch(() => []);
      fechaHist(); return abrirConversa(id, daqui.some((q) => q.id === id) ? null : x?.cwd);
    }
    if (a === "aba") { S.verArq = b.dataset.v === "arq"; S.confirma = null; return carregaHist(); }
    if (a === "agrupar") { S.agrupar = b.dataset.v; guardaHist(); return desenhaHist(); }
    if (a === "grupo") { if (S.busca.trim()) return; S.abertas.set(b.dataset.k, b.getAttribute("aria-expanded") !== "true"); guardaHist(); return desenhaHist(); }
    if (a === "excluir") { S.confirma = b.dataset.s; return desenhaHist(); }
    if (a === "excluir-nao") { S.confirma = null; return desenhaHist(); }
    if (a === "excluir-sim") return mudaConversa("excluir", b.dataset.s);
    if (a === "abrir-app") { try { await api(`/api/chat/sessao/${b.dataset.s}/abrir-app`, { method: "POST", body: {} }); } catch (e) { try { toast(e.message, 4000); } catch {} } return; }
    if (a === "arquivar" || a === "desarquivar") return mudaConversa(a, b.dataset.s);
    if (a === "nova") { fechaMenu(); fechaHist(); if (S.conv && S.estado === "parado") api(`/api/chat/${S.conv}/fechar`, { method: "POST", body: {} }).catch(() => {}); /* trabalhando: segue em segundo plano, como no app */ guardar(S.pid, "nova"); zeraConversa(); clearTimeout(S.timer); tela(); $c("textarea").focus(); return; }
    const card = b.closest(".ch-perm"); if (!card) return;
    const rid = card.dataset.rid, corpo = { rid, permitir: a !== "negar", sempre: a === "sempre" };
    if (a === "responder") {
      const resp = {}; card.querySelectorAll(".ch-q").forEach((q) => { const marcados = [...q.querySelectorAll("input:checked")].map((i) => i.value); resp[q.firstElementChild.textContent] = marcados.join(", "); });
      corpo.respostas = resp; corpo.permitir = true;
    }
    S.pend.delete(rid); tela();
    try { await api(`/api/chat/${S.conv}/permissao`, { method: "POST", body: corpo }); buscar(); } catch (er) { S.erro = er.message; tela(); }
  }

  // ---------- avisos: contador no ícone do chat e som (terminou, deu erro, espera autorização) ----------
  // A lista do que ainda não foi visto fica no localStorage (vale entre abas); sai quando a conversa aparece aberta na tela.
  const lerAv = () => { try { return JSON.parse(localStorage.getItem("chat.avisos") || "null") || { seq: -1, epoca: "", nao: [] }; } catch { return { seq: -1, epoca: "", nao: [] }; } };
  const gravaAv = (o) => { try { localStorage.setItem("chat.avisos", JSON.stringify(o)); } catch {} };
  const somLigado = () => { try { return localStorage.getItem("chat.som") !== "0"; } catch { return true; } };
  let audio = null;
  const NOTAS = { pronto: [[659, 0], [988, .13]], pergunta: [[784, 0], [784, .16], [1047, .32]], erro: [[392, 0], [262, .17]] };
  function tocar(tipo) {
    if (!somLigado()) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
      for (const [hz, em] of NOTAS[tipo] || NOTAS.pronto) {
        const o = audio.createOscillator(), g = audio.createGain(), t0 = audio.currentTime + em;
        o.type = "sine"; o.frequency.value = hz;
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.16, t0 + .02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + .42);
        o.connect(g); g.connect(audio.destination); o.start(t0); o.stop(t0 + .45);
      }
    } catch {}
  }
  const naTela = (a) => S.aberto && !document.hidden && !S.procurando && (S.conv === a.conv || (!!a.sessao && S.sessaoId === a.sessao));
  const mesmaConv = (x, a) => x.conv === a.conv || (!!a.sessao && x.sessao === a.sessao);
  function pintaAvisos() {
    const b = document.getElementById("lat-chat"); if (!b) return;
    const nao = lerAv().nao, n = nao.length;
    let s = b.querySelector(".ch-badge");
    document.body.classList.toggle("chat-avisos", !!n);
    if (!n) { s?.remove(); if (b._dica) { b.title = b._dica; b._dica = null; } return; }
    if (!s) { s = document.createElement("i"); s.className = "ch-badge"; b.appendChild(s); }
    const tipo = nao.some((x) => x.tipo === "erro") ? "erro" : nao.some((x) => x.tipo === "pergunta") ? "pergunta" : "pronto";
    const txt = n > 9 ? "9+" : String(n);
    if (s.textContent !== txt) s.textContent = txt;
    if (s.dataset.t !== tipo) s.dataset.t = tipo;
    if (!b._dica) b._dica = b.title;
    const ROT_AV = { pronto: "Terminou", pergunta: "Espera você", erro: "Deu erro" };
    b.title = nao.slice(-6).reverse().map((x) => ROT_AV[x.tipo] + ": " + (x.projeto || x.titulo || "conversa")).join("\n");
  }
  function limpaVistos() {
    const o = lerAv(), nao = o.nao.filter((x) => !naTela(x));
    if (nao.length !== o.nao.length) gravaAv({ ...o, nao });
  }
  let avOcupado = false;
  async function sondaAvisos() {
    if (avOcupado) return;
    avOcupado = true;
    try {
      const a0 = lerAv();
      const r = await fetch("/api/chat/avisos?desde=" + a0.seq + "&epoca=" + encodeURIComponent(a0.epoca)).then((x) => (x.ok ? x.json() : null));
      if (r) {
        const o = lerAv(); // relê: outra aba pode ter passado por aqui durante a espera
        const novos = r.epoca !== o.epoca ? r.avisos : r.avisos.filter((x) => x.n > o.seq);
        let nao = o.nao;
        for (const av of novos) { nao = nao.filter((x) => !mesmaConv(x, av)); if (!naTela(av)) nao.push(av); if (r.epoca === o.epoca) notificarAviso(av); } // época nova (servidor religado): são avisos velhos
        if (novos.length || r.seq !== o.seq || r.epoca !== o.epoca) gravaAv({ seq: r.seq, epoca: r.epoca, nao: nao.slice(-40) });
        const ult = novos[novos.length - 1];
        if (ult) tocar(ult.tipo);
      }
    } catch {}
    avOcupado = false;
    limpaVistos(); pintaAvisos();
  }
  setInterval(sondaAvisos, 2500);
  window.Notificar?.tique(() => { if (document.hidden) sondaAvisos(); }); // janela escondida: o tique mantém a sonda (notificações do Windows)
  // aviso do chat também como notificação do Windows (notificacoes.js, 21/12/2026); o clique abre a conversa, como o ícone do chat
  function notificarAviso(av) {
    if (!window.Notificar || (naTela(av) && document.hasFocus())) return;
    const m = typeof nomeMotor === "function" ? nomeMotor() : "Claude";
    const TIT = { pronto: `O ${m} terminou`, pergunta: `O ${m} espera você`, erro: `Erro no chat do ${m}` };
    window.Notificar.aviso({ tipo: av.tipo === "erro" ? "erro" : av.tipo === "pergunta" ? "voce" : "ok", grupo: "claude",
      titulo: TIT[av.tipo] || TIT.pronto, sobre: av.projeto || "", corpo: av.projeto && av.titulo !== av.projeto ? av.titulo || "" : "",
      clique: () => {
        gravaAv({ ...lerAv(), nao: lerAv().nao.filter((x) => !mesmaConv(x, av)) }); pintaAvisos();
        if (av.sessao) return window.abrirSessaoNoChat(av.sessao, av.pid);
        alternar(true);
      } });
  }
  document.addEventListener("pointerdown", () => { try { if (audio?.state === "suspended") audio.resume(); } catch {} }, true);
  // com aviso pendente de outra conversa, o ícone leva direto a ela (a mais recente)
  function cliqueIcone() {
    limpaVistos();
    const nao = lerAv().nao, a = nao[nao.length - 1];
    if (!a) return alternar();
    gravaAv({ ...lerAv(), nao: nao.filter((x) => !mesmaConv(x, a)) }); pintaAvisos();
    if (a.sessao) return window.abrirSessaoNoChat(a.sessao, a.pid);
    alternar(true);
  }

  // ---------- abrir, fechar, seguir a rota ----------
  // auto = o chat abriu sozinho porque o editor entrou num projeto: não tira o foco da tela nem sonda os comandos do Claude
  function alternar(abrir, semRetomar, auto) {
    const p = document.getElementById("chat-painel"); if (!p) return;
    S.aberto = abrir ?? !S.aberto;
    // fechado à mão durante uma avaliação: não volta a abrir sozinho nas próximas
    if (!auto && document.querySelector(".av-tela")) try { localStorage.setItem("chat.aval", S.aberto ? "1" : "0"); } catch {}
    p.hidden = !S.aberto; document.body.classList.toggle("chat-aberto", S.aberto); document.getElementById("lat-chat")?.classList.toggle("on", S.aberto); posicionar(); setTimeout(() => window.dispatchEvent(new Event("resize")), 220);
    if (!S.aberto) { clearTimeout(S.timer); fechaHist(); fechaMenu(); return; }
    // a pasta escolhida no botão fica enquanto a tela do EditClau não mudar de projeto; mudou, o chat volta a seguir a tela
    const nat = contexto(); if (!S.pid || S.rota !== nat) S.pid = nat; S.rota = nat;
    tela(); if (!semRetomar) retomarOuNova().then(() => { if (!auto) $c("textarea").focus(); });
    conferirLogin(); conferirConta(); if (!auto) carregaCmds();
  }
  // pedido de um botão do EditClau (revisão, montagem…) com a preferência "chat": abre o painel na pasta da tela, abre a conversa e manda o texto
  window.chatPedido = async ({ token }) => {
    if (!document.getElementById("chat-painel")) montar();
    S.pid = contexto(); S.rota = S.pid; fechaHist(); zeraConversa(); clearTimeout(S.timer);
    alternar(true, true);
    const v = S.vez;
    const refs = S.proximaFicha; S.proximaFicha = null; S.enviandoFicha = refs;
    try { const r = await api("/api/chat/pedido", { method: "POST", body: { token, pid: S.pid } }); if (v !== S.vez) return; if (refs) S.dasFichas[r.id] = refs; absorver(r); guardar(S.pid, r.id); S.forcaFim = true; }
    catch (e) { S.erro = e.message; }
    finally { S.enviandoFicha = null; }
    tela(); agendar();
  };
  // abrir uma sessão do projeto neste chat (menu ⋯ da revisão, 15/12/2026): sessao = id da sessão; null = conversa nova na pasta da tela.
  // Se a conversa pedida já está aberta, só abre o painel e põe o cursor na caixa.
  // pid = projeto da sessão, para abrir também de fora dele (menu ⋯ dos cards); sem pid vale a tela
  window.abrirSessaoNoChat = async (sessao, pid) => {
    if (!document.getElementById("chat-painel")) montar();
    const nat = contexto(), alvo = pid || nat;
    if (sessao && S.aberto && S.pid === alvo && S.sessaoId === sessao) { $c("textarea")?.focus(); return; }
    S.pid = alvo; S.rota = nat; fechaHist(); zeraConversa(); clearTimeout(S.timer);
    alternar(true, true);
    await abrirConversa(sessao || null);
    $c("textarea")?.focus();
  };
  const noBanco = () => /^#\/banco(\/|$)/.test(location.hash);
  // UMA CONVERSA POR FICHA (19/12/2026): todas as versões e ajustes de uma ficha em avaliação seguem na mesma conversa.
  // O chat lembra qual é (perfil deste navegador); sem lembrança, vale a mais recente com o nome da ficha.
  const lerFichas = () => { try { return JSON.parse(localStorage.getItem("chat.fichas") || "{}"); } catch { return {}; } };
  const lembrarFicha = (refs, sessao) => { const m = lerFichas(); if (refs.every((k) => m[k] === sessao)) return; refs.forEach((k) => (m[k] = sessao)); try { localStorage.setItem("chat.fichas", JSON.stringify(m)); } catch {} };
  const mesmaFicha = (refs) => !!S.dasFichas[S.conv]?.some((k) => refs.includes(k));
  window.sessaoDaFicha = async (refs) => {
    let todas = [], pedidos = [];
    try { todas = await api("/api/chat/sessoes?id=geral"); } catch {}
    try { pedidos = (await api("/api/banco/sessions?desde=1")).filter((s) => !s.archived && s.refs?.some((k) => refs.includes(k))); } catch {}
    const m = lerFichas(), nome = new RegExp("(ficha|estilo de arte) (" + refs.join("|") + ")(?![A-Za-z0-9])", "i");
    const achada = refs.map((k) => todas.find((s) => s.id === m[k])).find(Boolean) // "todas" vem sem as arquivadas e da mais nova para a mais antiga
      || todas.find((s) => nome.test(s.titulo) || pedidos.some((p) => p.id === s.id));
    if (achada) return { id: achada.id, title: achada.titulo, ocupada: ["trabalhando", "pergunta"].includes(achada.situacao) };
    return pedidos.sort((a, b) => b.pedido - a.pedido)[0] || null;
  };
  // o próximo pedido de botão que cair no chat é desta ficha
  window.marcarPedidoDaFicha = (refs) => { S.proximaFicha = refs; };
  window.fichaTrabalhando = async (refs) => (mesmaFicha(refs) && S.estado !== "parado") || !!(await window.sessaoDaFicha(refs))?.ocupada;
  // avaliação de um cadastro no Banco visual (18/12/2026): o chat abre ao lado, na conversa daquela ficha;
  // sem ela, conversa nova com o começo da frase escrito. refs = códigos e ids da ficha; pedir = o editor clicou no botão
  window.chatDaFicha = async ({ refs, rascunho, pedir }) => {
    let fechado = false; try { fechado = localStorage.getItem("chat.aval") === "0"; } catch {}
    if (!pedir && (fechado || innerWidth <= 900 || semBarraBloqueia())) return;
    montar();
    if (S.enviandoFicha?.some((k) => refs.includes(k))) return; // o ajuste está chegando ao chat: não troca de conversa
    if (S.aberto && mesmaFicha(refs)) { if (pedir) $c("textarea")?.focus(); return; }
    const alvo = await window.sessaoDaFicha(refs);
    if (!pedir && !document.querySelector(".av-tela")) return; // saiu da avaliação enquanto perguntava
    await window.abrirSessaoNoChat(alvo?.id || null);
    if (S.conv) { S.dasFichas[S.conv] = refs; if (S.sessaoId) lembrarFicha(refs, S.sessaoId); }
    const ta = $c("textarea");
    if (!alvo && ta && !ta.value) { ta.value = rascunho; ta.dispatchEvent(new Event("input")); }
    if (!pedir) ta?.blur(); // aberto sozinho: Espaço e setas continuam na avaliação
  };
  // o chat é dos projetos (e das avaliações do Banco visual): abre sozinho ao entrar num (vídeo ou board), já na conversa dele, e sai da tela ao voltar para as listas
  function aoMudarRota() {
    montar();
    const proj = projetoDaRota(), antes = S.projRota; S.projRota = proj;
    document.body.classList.toggle("chat-projeto", !!proj);
    // no Banco visual o botão do chat também aparece, e trocar de aba não o fecha
    const banco = noBanco(), eraBanco = S.eraBanco; S.eraBanco = banco;
    document.body.classList.toggle("chat-banco", banco);
    const nat = contexto(), mudou = S.rota !== nat; S.rota = nat;
    if (!proj && S.aberto && !(banco && eraBanco)) alternar(false, false, true); // fechou sozinho
    if (mudou && nat !== S.pid) {
      clearTimeout(S.timer); fechaHist(); S.pid = nat; zeraConversa();
      if (S.aberto) { tela(); retomarOuNova(); }
    }
    // espera a tela se montar: em "quadro inteiro" (sem barra lateral) ou em janela estreita o chat não abre sozinho
    if (S.aberto) tela();
    if (proj && proj !== antes) setTimeout(() => { if (S.projRota === proj && !S.aberto && innerWidth > 900 && !semBarraBloqueia()) alternar(true, false, true); }, 120);
  }
  document.addEventListener("keydown", (e) => { // Ctrl+J vale até digitando; a tecla simples (C, trocável em Atalhos de teclado) só fora de campo e sem janela aberta
    const ctrlJ = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "j" && !/^(INPUT|SELECT)$/.test(document.activeElement?.tagName);
    const simples = !e.repeat && !e.defaultPrevented && window.Teclas?.acao(e) === "chat" && !e.target.closest?.("input, textarea, select, [contenteditable='true'], [contenteditable='']") && !document.querySelector(".modal");
    if (ctrlJ || simples) { if (!S.aberto && !projetoDaRota() && !noBanco()) return; e.preventDefault(); alternar(); } });
  window.addEventListener("hashchange", aoMudarRota);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) buscar(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", aoMudarRota); else aoMudarRota();
})();
