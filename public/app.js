// EditClau - Criado por Mateus Silva, 2026
// EditClau — interface (hub, revisão por frame, banco visual)
// regra de cor enviada ao Claude em todo pedido de edição (montagem, revisão, versão final)
const REGRA_COR = "Cor: não converta nem trate a cor da filmagem em nenhuma etapa (sem HLG→SDR/tone mapping, LUT, grade, correção ou filtro de cor, nem nos vídeos de assets/): corte direto do bruto mantendo o espaço de cor original; cor e upscale ficam com o editor, inclusive nas faixas exportadas.";
// exportações registradas no REVISAO.json (09/11/2026): só tag e aviso, não aprovam nada. Lê o `aprovacao` antigo também.
// inval (01/12/2026): o que o servidor conferiu e não existe mais completo (projectInfo → exportacao.invalidas: pasta esvaziada por
// uma exportação cancelada, MP4 regravado por render que não terminou); some do botão até exportar de novo (o "em" novo não bate)
function expDe(r, inval = []) {
  const e = r?.exportacao || {}, a = r?.aprovacao || {}, t = (x) => Date.parse(x?.em) || 0;
  const caiu = (tipo, x) => (inval || []).some((i) => i.tipo === tipo && (i.em || null) === (x.em || null) && (tipo === "mp4" || i.editor === x.editor));
  const mp4s = [e.mp4, a.exportado].filter(Boolean).sort((x, y) => t(y) - t(x));
  const mp4 = mp4s.find((m) => !caiu("mp4", m)) || null;
  const faixas = [...(a.faixas || []), ...(e.faixas || [])].sort((x, y) => t(x) - t(y)).filter((x, i, arr) => arr.findLastIndex((y) => y.editor === x.editor) === i).filter((x) => !caiu("faixas", x));
  let pedido = mp4 ? null : (e.pedido || (a.em && !a.exportado ? { em: a.em } : null));
  if (pedido && mp4s.some((m) => caiu("mp4", m) && t(m) >= t(pedido))) pedido = null;
  return { mp4, faixas, pedido };
}
// regra de faixas: o vídeo é montado já separado para o "Exportar faixas" (Premiere/CapCut)
const REGRA_FAIXAS = "Faixas: monte pensando na exportação em faixas separadas. Marque com data-faixa cada grupo visual (textos, graficos, fundos, efeitos, recortes; transições e overlays são efeitos) e cada som (voz, trilha, sfx); cada som é um <audio> próprio, nunca um mix pronto; cada corte de filmagem é um <video> próprio, vindo de um arquivo puro em assets/ (desfoque, zoom e escurecimento no HTML).";
const $ = (s, el = document) => el.querySelector(s);
const app = $("#app");
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const api = async (p, o = {}) => {
  const r = await fetch(p, { headers: { "Content-Type": "application/json" }, ...o, body: o.body ? JSON.stringify(o.body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.erro || r.statusText), { dados: j, status: r.status });
  // pedido ao Claude que a preferência do editor manda para o chat do EditClau (Configuração › Geral › Pedidos ao Claude)
  if (j && j.chatPedido) { if (window.chatPedido) window.chatPedido(j.chatPedido); else { try { toast("O chat do EditClau não está disponível nesta tela."); } catch {} } }
  return j;
};
// Importar o perfil (05/12/2026): o arquivo pode ter centenas de MB. Vai cru (sem ler tudo no navegador) por XHR, que
// informa o andamento do envio; depois do envio o servidor não informa quanto falta, então a barra fica correndo com o tempo.
function barraImport(el, titulo) {
  el.innerHTML = `<div class="cfg-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100"><div class="cfg-prog-t"><b></b><span></span></div><div class="cfg-prog-trilho"><i></i></div></div>`;
  const cx = el.firstChild, b = cx.querySelector("b"), n = cx.querySelector("span"), i = cx.querySelector("i");
  let relogio = null;
  const para = () => { clearInterval(relogio); relogio = null; };
  const por = (tit, pct) => { para(); b.textContent = tit; i.classList.remove("indef"); i.style.width = pct + "%"; n.textContent = pct + "%"; cx.setAttribute("aria-valuenow", pct); };
  const correr = (tit) => {
    para(); b.textContent = tit; i.classList.add("indef"); i.style.width = ""; cx.removeAttribute("aria-valuenow");
    const ini = Date.now(), tempo = () => { if (!cx.isConnected) return para(); n.textContent = Math.round((Date.now() - ini) / 1000) + " s"; };
    tempo(); relogio = setInterval(tempo, 1000);
  };
  por(titulo, 0);
  return { por, correr, para };
}
// POST /api/config/importar com o arquivo escolhido dentro de "dados"
async function enviarImport(arq, opcoes, barra, enviando, depois) {
  const bom = new Uint8Array(await arq.slice(0, 3).arrayBuffer());
  const cru = bom[0] === 0xef && bom[1] === 0xbb && bom[2] === 0xbf ? arq.slice(3) : arq;
  const resto = JSON.stringify(opcoes).slice(1, -1);
  const corpo = new Blob(['{"dados":', cru, resto ? "," + resto : "", "}"]);
  return new Promise((ok, erro) => {
    const x = new XMLHttpRequest();
    x.open("POST", "/api/config/importar");
    x.setRequestHeader("Content-Type", "application/json");
    x.upload.onprogress = (e) => { if (e.lengthComputable) barra.por(enviando, Math.min(99, Math.round((e.loaded / e.total) * 100))); };
    x.upload.onload = () => barra.correr(depois);
    x.onload = () => {
      barra.para();
      let j = {}; try { j = JSON.parse(x.responseText); } catch {}
      if (x.status >= 200 && x.status < 300) ok(j); else erro(new Error(j.erro || x.statusText || "erro " + x.status));
    };
    x.onerror = () => { barra.para(); erro(new Error("não consegui ler ou enviar o arquivo; confira se ele ainda está no lugar")); };
    barra.por(enviando, 0);
    x.send(corpo);
  });
}

// Meu perfil: o que levar (05/12/2026). Devolve a escolha já no clique de "Exportar" (a janela "Salvar como" precisa dele);
// a última escolha fica lembrada neste navegador.
const ICONE_ITEM = { estilo: ic("editar"), banco: ic("banco"), marcas: ic("marca"), receitas: ic("receita"), extensoes: ic("link") };
const ITENS_DO_PERFIL = [["estilo", "Estilo e lições", "Sua skill e a seção “Editor deste PC”"], ["banco", "Banco visual", "Fichas, referências e prévias"],
  ["marcas", "Marcas e encerramentos", "Banco de marcas e seus arquivos"], ["receitas", "Receitas", "Receitas de montagem"], ["extensoes", "Extensões pessoais", "Pasta pessoal/"]];
function escolherItensDoPerfil(nuvem, confirmar) {
  let fora = []; try { fora = JSON.parse(localStorage.getItem("cfg-exp-fora") || "[]"); } catch {}
  const x = document.createElement("div"); x.className = "modal"; document.body.appendChild(x);
  x.innerHTML = `<form class="in refform" style="max-width:480px"><h3 style="margin-top:0" data-ico="pessoa">${nuvem ? "Meu perfil na nuvem" : "Meu perfil"}: o que levar?</h3>
    ${ITENS_DO_PERFIL.map(([k, t, d]) => `<label class="chk linha-cx"><input type="checkbox" value="${k}" ${fora.includes(k) ? "" : "checked"} /><span style="flex:1"><b>${t}</b><br><span class="hint">${d}</span></span><span class="hint" data-tam="${k}"></span></label>`).join("")}
    <p class="hint" data-aviso style="margin:8px 0 0"></p>
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button type="button" class="ghost" data-x>Cancelar</button><button class="primary" type="submit">Exportar</button></div></form>`;
  const caixas = [...x.querySelectorAll("input")], ok = x.querySelector("[type=submit]"), aviso = x.querySelector("[data-aviso]");
  let tam = {};
  const pintar = () => {
    const sem = ITENS_DO_PERFIL.filter(([k]) => !caixas.find((c) => c.value === k).checked).map(([, t]) => t);
    const total = caixas.filter((c) => c.checked).reduce((s, c) => s + (tam[c.value] || 0), 0);
    ok.disabled = sem.length === caixas.length;
    aviso.textContent = [sem.length ? "Não vai: " + sem.join(", ") + "." : "Vai tudo.", total ? "Arquivo de cerca de " + fmtBytes(total) + "." : ""].join(" ");
  };
  api("/api/config/tamanhos").then((t) => { tam = t; for (const [k, v] of Object.entries(t)) { const s = x.querySelector(`[data-tam="${k}"]`); if (s) s.textContent = v ? fmtBytes(v) : "vazio"; } pintar(); }).catch(() => {});
  x.onchange = pintar; pintar();
  const sair = () => { x.remove(); document.removeEventListener("keydown", tecla, true); };
  const tecla = (e) => { if (e.key === "Escape") { e.stopPropagation(); sair(); } };
  document.addEventListener("keydown", tecla, true);
  x.onclick = (e) => { if (e.target === x || e.target.closest("[data-x]")) sair(); };
  x.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const itens = caixas.filter((c) => c.checked).map((c) => c.value);
    try { localStorage.setItem("cfg-exp-fora", JSON.stringify(caixas.filter((c) => !c.checked).map((c) => c.value))); } catch {}
    sair(); confirmar(itens);
  };
}

// Gerar instalador (15/11/2026): escolhe as ferramentas portáteis que vão no kit (copiadas deste PC, para os PCs da
// empresa sem administrador e com antivírus), gera em segundo plano com progresso e salva onde o editor escolher.
async function gerarInstaladorModal(job) {
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="in refform" style="max-width:660px"><h3 style="margin:0">Gerar instalador</h3>
    <p class="sub" style="margin:0">O instalador leva sempre o programa limpo, sem nada de nenhum editor. Marque também as <b>ferramentas</b> que vão junto: assim o PC novo já fica pronto para editar, sem precisar baixar nem instalar nada à parte. Elas saem deste PC, nas versões que já funcionam aqui.</p>
    <div class="kit-lista" data-l><p class="hint">Conferindo as ferramentas deste PC…</p></div>
    <div class="hint" data-tot></div>
    <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Cancelar</button><button class="primary" data-g disabled>${rot("exportar", "Gerar e salvar…")}</button></div></div>`;
  document.body.appendChild(m);
  const lista = m.querySelector("[data-l]"), tot = m.querySelector("[data-tot]"), bGerar = m.querySelector("[data-g]");
  let fs_ = [];
  const somar = () => { const sel = fs_.filter((f) => m.querySelector(`[data-f="${f.id}"]`)?.checked), t = sel.reduce((s, f) => s + f.tamanho, 0);
    tot.textContent = sel.length ? `${sel.length} ferramenta(s), ${fmtBytes(t)} sem compactar (o .zip sai com uns 40 a 60% disso).${sel.some((f) => !f.pronto) ? " Na primeira vez a compactação leva alguns minutos; depois fica guardada." : ""}` : "Sem ferramentas: o PC novo precisa ter Node e o resto, ou instalar pelo winget (pede administrador).";
    return sel; };
  try {
    fs_ = await api("/api/config/instalador/ferramentas");
    lista.innerHTML = fs_.map((f) => `<label class="kit-f ${f.disponivel ? "" : "off"}"><input type="checkbox" data-f="${f.id}" ${f.disponivel ? (f.padrao === false ? "" : "checked") : "disabled"} />
      <div><b>${esc(f.nome)}</b><span>${esc(f.para)}</span>${f.disponivel ? `<small>${fmtBytes(f.tamanho)} · de ${esc(f.origem)}${f.pronto ? " · já preparado" : ""}</small>` : `<small class="kit-falta">Não vai: ${esc(f.motivo || "indisponível")}</small>`}</div></label>`).join("");
    somar(); bGerar.disabled = false;
  } catch (er) { lista.innerHTML = avisoUi("", "Não consegui conferir as ferramentas", `Dá para gerar sem elas. ${esc(er.message)}`); bGerar.disabled = false; }
  m.onchange = somar;
  m.onclick = (e) => {
    if (e.target.closest("[data-x]") || e.target === m) return m.remove();
    if (!e.target.closest("[data-g]")) return;
    const ferramentas = somar().map((f) => f.id), dia = new Date().toISOString().slice(0, 10), nome = `EditClau-instalador-${dia}.zip`;
    // a janela de salvar precisa abrir já no clique
    const escolha = window.showSaveFilePicker ? window.showSaveFilePicker({ suggestedName: nome, id: "editclau-instalador", startIn: "downloads", types: [{ description: "Instalador do EditClau", accept: { "application/zip": [".zip"] } }] }) : null;
    m.remove();
    (async () => {
      let arq = null;
      if (escolha) { try { arq = await escolha; } catch (er) { if (er.name !== "AbortError") { job.hidden = false; job.textContent = "Erro: " + er.message; } return; } }
      job.hidden = false; job.textContent = "Montando o instalador…";
      try {
        await api("/api/config/instalador/gerar", { method: "POST", body: { ferramentas } });
        let s, ini = Date.now();
        for (;;) {
          await new Promise((r) => setTimeout(r, 1200));
          s = await api("/api/config/instalador/status");
          if (s.estado !== "rodando") break;
          const pc = s.total ? Math.round((100 * s.feito) / s.total) : 0, min = Math.floor((Date.now() - ini) / 60000);
          job.textContent = `Montando o instalador: ${s.etapa}${s.total ? ` (${pc}%)` : "…"}${min >= 1 ? ` · ${min} min` : ""}. Pode continuar usando o EditClau.`;
        }
        if (s.estado !== "ok") throw new Error(s.erro || "o servidor não gerou o instalador");
        job.textContent = "Salvando o instalador…";
        if (!arq) { const a = document.createElement("a"); a.href = "/api/config/instalador/baixar"; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); job.textContent = `Instalador pronto (${fmtBytes(s.tamanho)}): o navegador está baixando.`; return; }
        const r = await fetch("/api/config/instalador/baixar", { cache: "no-store" }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || "não consegui baixar o instalador (" + r.status + ")");
        const w = await arq.createWritable(); await r.body.pipeTo(w);
        job.textContent = `Instalador salvo: ${arq.name} (${fmtBytes(s.tamanho)}). No PC novo: descompactar e dois cliques em "Instalar EditClau".`;
        toast("Instalador pronto");
      } catch (er) { job.textContent = "Erro ao gerar o instalador: " + er.message; }
    })();
  };
}
// Desinstalar (15/11/2026): mostra o que sai (grupos com tamanho; projetos nunca), salva o perfil antes (marcado),
// exige escrever DESINSTALAR e, no fim, aponta o "Terminar desinstalação do EditClau.cmd" da Área de Trabalho.
async function desinstalarModal() {
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="in refform" style="max-width:660px"><h3 style="margin:0">Desinstalar o EditClau</h3><div data-c><p class="hint">Conferindo o que o EditClau tem neste PC…</p></div></div>`;
  document.body.appendChild(m);
  const c = m.querySelector("[data-c]");
  let p; try { p = await api("/api/config/desinstalar"); } catch (er) { c.innerHTML = avisoUi("erro", "Não consegui conferir", esc(er.message)) + `<div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Fechar</button></div>`; m.onclick = (e) => { if (e.target.closest("[data-x]") || e.target === m) m.remove(); }; return; }
  c.innerHTML = `<p class="sub" style="margin:0">Marque o que sai deste PC. <b>Seus projetos, entregas e pastas de áudio e de encerramentos ficam</b>${p.protegidas.length ? ` (${p.protegidas.length} pasta(s) protegida(s))` : ""}.</p>
    <div class="kit-lista">${p.grupos.map((g) => `<label class="kit-f"><input type="checkbox" data-g="${g.id}" ${g.padrao ? "checked" : ""} />
      <div><b>${esc(g.nome)}${g.tamanho ? ` · ${fmtBytes(g.tamanho)}` : ""}</b><span>${esc(g.detalhe)}</span>${g.aviso ? `<small class="kit-falta">${esc(g.aviso)}</small>` : ""}${g.bloqueados.length ? `<small class="kit-falta">Fica de fora (tem projetos dentro): ${esc(g.bloqueados.join(", "))}</small>` : ""}</div></label>`).join("")}</div>
    <label class="chk" style="margin:4px 0"><input type="checkbox" data-perfil checked /> Salvar meu perfil em Documentos antes (gosto, lições, receitas e o banco visual, para reinstalar depois)</label>
    <label>Para confirmar, escreva <b>${esc(p.confirma)}</b><input data-conf autocomplete="off" placeholder="${esc(p.confirma)}" /></label>
    <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Cancelar</button><button class="primary perigo-btn" data-ok disabled>${rot("lixo", "Desinstalar")}</button></div>`;
  const conf = c.querySelector("[data-conf]"), ok = c.querySelector("[data-ok]");
  const marcados = () => [...c.querySelectorAll("[data-g]:checked")].map((x) => x.dataset.g);
  const atual = () => { ok.disabled = conf.value.trim().toUpperCase() !== p.confirma || !marcados().length; };
  conf.oninput = atual; c.onchange = atual; conf.focus();
  m.onclick = async (e) => {
    if (e.target.closest("[data-x]") || e.target === m) return m.remove();
    if (!e.target.closest("[data-ok]") || ok.disabled) return;
    const grupos = marcados(), salvarPerfil = c.querySelector("[data-perfil]").checked;
    if (grupos.includes("pessoal") && !salvarPerfil && !await confirmar("O banco visual e o seu perfil vão ser apagados SEM cópia. Continuar mesmo assim?")) return;
    c.innerHTML = `<p class="hint">Desinstalando… ${salvarPerfil ? "(salvando o perfil primeiro; pode levar um minuto)" : ""}</p>`;
    try {
      const r = await api("/api/config/desinstalar", { method: "POST", body: { grupos, salvarPerfil, confirmacao: conf.value } });
      c.innerHTML = `<div class="bv-lista">${r.feitos.map((t) => bvLinha("ok", esc(t), "")).join("")}${r.falhas.map((x) => bvLinha("erro", esc(x.t), esc(x.erro))).join("")}</div>
        ${r.final ? `<div class="bv-resolver"><div><b>Terminando sozinho</b><span>Em instantes abre uma janela preta, <b>Terminar desinstalação do EditClau</b>: ela desliga o EditClau (esta página para de responder) e apaga ${r.finais.includes("programa") ? "a pasta do programa" : ""}${r.finais.length > 1 ? " e " : ""}${r.finais.includes("ferramentas") ? "as ferramentas portáteis (e tira elas do PATH)" : ""}. Se a janela não abrir, dê dois cliques no arquivo, que ficou na Área de Trabalho.</span><small>${esc(r.final)}</small></div></div>` : `<p class="hint">Pronto.</p>`}
        ${r.perfil ? `<p class="hint">Perfil salvo em <code>${esc(r.perfil)}</code>. Para reinstalar: o instalador, passo “Já tenho perfil em outro PC”.</p>` : ""}
        <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Fechar</button></div>`;
    } catch (er) { c.innerHTML = avisoUi("erro", "Não deu para remover", esc(er.message)) + `<div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Fechar</button></div>`; }
  };
}
// "Abrir/Iniciar no Claude" num PC sem o app do Claude para desktop: explica, leva ao download e deixa copiar o
// pedido e a pasta (para usar no Claude Code pelo terminal enquanto isso). Devolve true se o erro era esse.
function avisoSemClaude(er) {
  const d = er?.dados; if (!d?.semApp) return false;
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="in refform">
    <h3 style="margin:0">App do Claude não encontrado</h3>
    <p class="sub" style="margin:0">Para o EditClau abrir o Claude <b>já na pasta do projeto</b>${d.prompt ? " e com o pedido escrito" : ""}, este computador precisa do <b>app do Claude para desktop</b> (com a aba Code e acesso ao Claude Code na conta).</p>
    <ol class="aviso-passos"><li>Baixe e instale o app: <a href="https://claude.ai/download" target="_blank" rel="noopener">claude.ai/download</a>.</li><li>Abra o app e entre na sua conta.</li><li>Volte aqui e clique de novo.</li></ol>
    <p class="hint" style="margin:0">Enquanto isso, dá para usar o Claude Code pelo terminal: abra-o na pasta do projeto e cole o pedido.</p>
    ${d.dir ? `<label>Pasta do projeto<input readonly value="${esc(d.dir)}" /></label>` : ""}
    <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Fechar</button>${d.dir ? `<button data-cp="dir">Copiar pasta</button>` : ""}${d.prompt ? `<button data-cp="prompt">Copiar pedido</button>` : ""}<a class="btn primary" href="https://claude.ai/download" target="_blank" rel="noopener">Baixar o app do Claude</a></div>
  </div>`;
  document.body.appendChild(m);
  const tecla = (e) => { if (e.key === "Escape") fechar(); };
  const fechar = () => { m.remove(); document.removeEventListener("keydown", tecla); };
  document.addEventListener("keydown", tecla);
  m.onclick = (e) => {
    if (e.target.closest("[data-x]") || e.target === m) return fechar();
    const cp = e.target.closest("[data-cp]"); if (cp) copyText(cp.dataset.cp === "dir" ? d.dir : d.prompt, cp.dataset.cp === "dir" ? "Pasta copiada" : "Pedido copiado");
  };
  return true;
}
// o agente é sempre o Claude (o motor OpenCode saiu em 15/12/2026)
const nomeMotor = () => "Claude";
// Notificações em cartão no canto inferior direito (18/12/2026): ícone, projeto, título, botões e a barrinha do tempo que falta.
// Uma caixa só para todos os cartões, para nunca ficarem um por cima do outro.
function caixaAvisos() {
  let box = document.getElementById("ed-toasts");
  if (!box) { box = document.createElement("div"); box.id = "ed-toasts"; document.body.appendChild(box); }
  return box;
}
// some sozinho em `ms`; com o mouse em cima, o tempo (e a barrinha) param
function contarAviso(el, ms) {
  const barra = document.createElement("i"); barra.className = "et-tempo"; barra.style.animationDuration = ms + "ms"; el.appendChild(barra);
  let resta = ms, desde, t;
  const liga = () => { desde = Date.now(); t = setTimeout(() => { el.classList.add("sai"); setTimeout(() => el.remove(), 300); }, resta); };
  el.addEventListener("mouseenter", () => { clearTimeout(t); resta = Math.max(1500, resta - (Date.now() - desde)); });
  el.addEventListener("mouseleave", liga);
  liga();
}
// o clique no cartão (ou no botão principal) é de quem chama, em el.onclick; "Depois" e o X só fecham
// so/grupo (21/12/2026): fora da frente, o mesmo aviso sai também como notificação do Windows (notificacoes.js), e o clique nela
// faz o que o clique no cartão faria; grupo ("render" ou "claude") é o tipo que o editor pode desligar; so: false só no cartão
function cartaoAviso({ tom = "ok", icone = "ok", sobre = "", cor = "", titulo, detalhe = "", acao = "", ms = 9000, grupo = "", so = true }) {
  const el = document.createElement("div"); el.className = "ed-toast " + tom;
  el.innerHTML = `<span class="et-ic">${ic(icone)}</span><div class="et-tx">`
    + (sobre ? `<span class="et-sobre">${cor ? `<i style="background:${esc(cor)}"></i>` : ""}<span>${esc(sobre)}</span></span>` : "")
    + `<b>${esc(titulo)}</b>${detalhe ? `<small>${esc(detalhe)}</small>` : ""}`
    + (acao ? `<span class="et-acoes"><button type="button" class="et-bt">${esc(acao)}</button><button type="button" class="et-depois">Depois</button></span>` : "")
    + `</div><button type="button" class="et-x" title="Fechar este aviso" aria-label="Fechar aviso">${ic("fechar")}</button>`;
  el.querySelectorAll(".et-x, .et-depois").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); el.remove(); }));
  const box = caixaAvisos(); box.appendChild(el);
  const todos = box.querySelectorAll(".ed-toast"); if (todos.length > 5) todos[0].remove();
  contarAviso(el, ms);
  if (so) window.Notificar?.aviso({ tipo: tom === "erro" ? "erro" : tom === "vez" ? "voce" : tom === "nota" ? "nota" : "ok", grupo, titulo, corpo: detalhe, sobre, clique: () => el.onclick?.() });
  return el;
}
// aviso com um botão de ação (ex.: "Desfazer"), some sozinho depois de alguns segundos
function toastAcao(texto, rotulo, fn) {
  document.querySelector(".toast-acao:not(.aviso-mod)")?.remove();
  const el = document.createElement("div"); el.className = "toast-acao";
  el.innerHTML = `<span class="et-ic">${ic("desfazer")}</span><span class="et-msg">${esc(texto)}</span><button>${esc(rotulo)}</button>`;
  el.querySelector("button").onclick = () => { el.remove(); fn(); };
  caixaAvisos().appendChild(el); contarAviso(el, 7000);
}
// ms: quanto tempo o aviso fica na tela (padrão 2,2 s; aviso longo de ler pede mais)
const toast = (t, ms = 2200) => { const el = $("#toast"); el.innerHTML = simb(esc(t)); el.classList.add("on"); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("on"), ms); };
// aparência (Configuração): paleta e cantos ficam no navegador; o index.html aplica antes de pintar a página
const TEMAS = [["original", "Original"], ["escuro", "Escuro"], ["grafite", "Grafite"], ["misto", "Misto"], ["vidro", "Vidro"], ["prata", "Prata"]]; // os 2 últimos são do apple.css (04/12/2026; Claro e Areia saíram no mesmo dia)
const temaAtual = () => { let t = {}; try { t = JSON.parse(localStorage.getItem("editclau.tema") || "{}"); } catch {} return { tema: t.tema || "original" }; };
const aplicarTema = (novo) => {
  const t = { ...temaAtual(), ...novo }, r = document.documentElement;
  r.dataset.tema = t.tema; delete r.dataset.cantos; // cantos suaves fixos em todos os temas
  try { localStorage.setItem("editclau.tema", JSON.stringify(t)); } catch {}
  medirTopo(); window.dispatchEvent(new Event("resize")); window.corDaJanela?.();
};
// cor de um token do tema (para o que é desenhado em canvas, como a forma de onda)
const corTema = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const fmtDate = (ms) => ms ? new Date(ms).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
const pad = (n) => String(n).padStart(2, "0");
// segundos → "m:ss.d" (trecho isolado)
const fmtSeg = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}.${Math.floor((s % 1) * 10 + 1e-6)}`;
const tcOf = (frame, fps) => { const f = Math.max(0, Math.round(frame)); const fr = Math.round(fps); const s = Math.floor(f / fr); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f % fr)}`; };
const mediaUrl = (id, rel) => `/api/projects/${id}/media?f=${encodeURIComponent(rel)}`;
const STATUS = { aberta: "Em revisão", finalizada: "Pronta para o Claude", aplicada: "Aplicada pelo Claude" };
const STATUS_IC = { aberta: "editar", finalizada: "enviar", aplicada: "faisca" };

// trabalhos em andamento (render de prévia, exportação de faixas): card no canto do cabeçalho, em qualquer tela.
// A exportação ganha um card maior, com o andamento de cada faixa. Clique leva ao projeto.
const ITEM_EST = { fila: ["·", "na fila"], rodando: ["", ""], feito: [ic("ok"), "pronta"], reaproveitado: [ic("historico"), "sem mudança, reaproveitada"], erro: [ic("x"), "erro"] };
const itemHTML = (it) => {
  const pct = it.pct == null ? null : Math.max(0, Math.min(100, Math.round(it.pct)));
  const lado = it.estado === "rodando" ? (it.total ? `${it.n}/${it.total}` : pct == null ? "…" : pct + "%") : it.total && it.estado !== "fila" ? `${it.total}` : "";
  return `<li class="ti ${it.estado}" title="${esc(it.nome)}: ${esc(ITEM_EST[it.estado]?.[1] || "renderizando")}"><span class="ti-ic">${ITEM_EST[it.estado]?.[0] || ""}</span><span class="ti-n">${esc(it.nome)}</span><span class="ti-p">${lado}</span>
    <span class="ti-trilho"><i style="width:${it.estado === "rodando" ? pct ?? 4 : it.estado === "fila" ? 0 : 100}%"></i></span></li>`;
};
// deixa uma janelinha arrastável por uma alça, com a posição guardada no navegador (duplo clique na alça volta ao lugar)
function arrastavelFixo(box, grip, key) {
  // 08/12/2026: no modo aplicativo a faixa #barra-janela (z 9000) cobre o topo da janela; a janelinha nunca sobe para baixo dela
  const topoLivre = () => { const b = document.getElementById("barra-janela"); const h = b && getComputedStyle(b).display !== "none" ? b.getBoundingClientRect().bottom : 0; return Math.max(0, h) + 6; };
  const aplicar = (x, y) => {
    const r = box.getBoundingClientRect(), t0 = topoLivre();
    box.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, x)) + "px";
    box.style.top = Math.max(t0, Math.min(innerHeight - r.height - 6, y)) + "px";
    box.style.right = "auto"; box.style.margin = "0"; box.classList.add("solto");
  };
  try { const s = JSON.parse(localStorage.getItem(key) || "null"); if (s) requestAnimationFrame(() => aplicar(s.l, s.t)); } catch {}
  grip.addEventListener("pointerdown", (e) => {
    e.preventDefault(); try { grip.setPointerCapture(e.pointerId); } catch {}
    const r = box.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
    grip.onpointermove = (m) => aplicar(m.clientX - ox, m.clientY - oy);
    grip.onpointerup = () => { grip.onpointermove = grip.onpointerup = null; try { localStorage.setItem(key, JSON.stringify({ l: parseFloat(box.style.left), t: parseFloat(box.style.top) })); } catch {} };
  });
  grip.addEventListener("dblclick", () => { box.classList.remove("solto"); box.style.left = box.style.top = box.style.right = box.style.margin = ""; try { localStorage.removeItem(key); } catch {} });
  // reencaixa quando a janela muda de tamanho e quando o conteúdo muda (a posição guardada é aplicada com a janelinha ainda escondida, sem tamanho)
  const reencaixar = () => { if (box.classList.contains("solto") && !box.hidden) aplicar(parseFloat(box.style.left) || 0, parseFloat(box.style.top) || 0); };
  addEventListener("resize", reencaixar);
  try { navigator.windowControlsOverlay?.addEventListener("geometrychange", reencaixar); } catch {}
  try { new ResizeObserver(reencaixar).observe(box); } catch {}
}
(function barraTrabalhos() {
  // o cabeçalho antigo (header.top) não existe mais (virou a barra lateral): a janela flutua fixa no canto,
  // igual a qualquer outra tela, em vez de morar dentro de uma barra que já não há.
  const box = document.createElement("div"); box.id = "trabalhos"; box.hidden = true; document.body.appendChild(box);
  const grip = document.createElement("div"); grip.className = "tb-grip"; grip.title = "Arraste para mover a janela (duplo clique volta ao lugar)"; grip.textContent = "⠿"; box.appendChild(grip);
  const inner = document.createElement("div"); inner.className = "tb-in"; box.appendChild(inner);
  arrastavelFixo(box, grip, "trabalhos-pos");
  // aviso de trabalho terminado fechado no × do canto (21/12/2026): não volta até o servidor parar de listá-lo
  const fechados = new Set(), chaveTb = (j) => j.id + ":" + j.kind + ":" + (j.fim || j.started || "");
  const tick = async () => {
    if (document.hidden) return;
    let lista;
    try { lista = await (await fetch("/api/jobs")).json(); } catch { return; }
    if (!Array.isArray(lista)) return;
    progressoNosCards(lista);
    lista = lista.filter((j) => !(j.kind === "mp4" && location.hash.split("?")[0] === "#/p/" + j.id)); // na revisão dele o andamento já está no botão (a janelinha cobria o ✕)
    lista = lista.filter((j) => j.state === "rodando" || !fechados.has(chaveTb(j)));
    if (!lista.length) { box.hidden = true; return; }
    box.hidden = false;
    // o erro fica só no texto e na cor: o ✖ no título parecia o botão de fechar (21/12/2026)
    inner.innerHTML = lista.map((j) => {
      const exp = j.kind === "exportar" || j.kind === "preparar", prep = j.kind === "preparar", acabou = j.state !== "rodando";
      const txt = j.kind === "mp4" ? (acabou ? (j.state === "ok" ? "MP4 final pronto ✔" : j.state === "cancelado" ? "Exportação cancelada" : "Erro na exportação") : "Exportando o MP4 final")
        : prep ? (acabou ? (j.state === "ok" ? "Timeline pronta ✔" : j.state === "cancelado" ? "Preparo cancelado" : "Erro no preparo") : "Preparando timeline")
        : acabou ? (j.state === "ok" ? (exp ? "Faixas exportadas ✔" : "Prévia pronta ✔") : j.state === "cancelado" ? (exp ? "Exportação cancelada" : "Render cancelado") : exp ? "Erro na exportação" : "Erro no render")
        : exp ? "Exportando faixas" : "Renderizando prévia" + (j.etapa ? ` · ${j.etapa}` : "");
      const pct = j.pct == null ? null : Math.max(2, Math.min(100, Math.round(j.pct)));
      const itens = exp && j.itens?.length ? `<ul class="tb-itens">${j.itens.map(itemHTML).join("")}</ul>` : "";
      const legenda = j.erro ? `${esc(j.nome)} · ${esc(j.erro)}` : esc(j.nome);
      return `<a class="tb ${acabou ? j.state : "rodando"} ${itens ? "exp" : ""}" href="#/p/${j.id}" title="${j.erro ? esc(j.erro) : esc(j.nome) + " — abrir o projeto"}"><span class="tb-t"><b>${simb(esc(txt))}</b><small>${legenda}</small></span><span class="tb-p">${acabou ? "" : pct == null ? "…" : pct + "%"}</span>${acabou ? `<button type="button" class="tb-fechar" data-fechar-tb="${esc(chaveTb(j))}" title="Fechar este aviso" aria-label="Fechar aviso">${ic("fechar")}</button>` : `<button type="button" class="tb-cancelar" data-cancelar="${j.id}" title="Cancelar ${exp || j.kind === "mp4" ? "a exportação" : "o render"}" aria-label="Cancelar">${ic("fechar")}</button>`}<span class="tb-trilho"><i class="${pct == null && !acabou ? "indef" : ""}" style="width:${acabou ? 100 : pct == null ? 35 : pct}%"></i></span>${itens}</a>`;
    }).join("");
  };
  tick(); setInterval(tick, 1500);
  // × de um trabalho terminado: só fecha o aviso (captura antes do link por baixo abrir o projeto)
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fechar-tb]"); if (!b) return;
    e.preventDefault(); e.stopPropagation(); fechados.add(b.dataset.fecharTb); b.closest(".tb")?.remove();
    if (!inner.querySelector(".tb")) box.hidden = true;
  }, true);
  // botão Cancelar (janela de trabalhos e cards): captura antes do link/card por baixo abrir o projeto
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-cancelar]"); if (!b) return;
    e.preventDefault(); e.stopPropagation(); b.disabled = true; b.textContent = "…";
    try { await api(`/api/projects/${b.dataset.cancelar}/cancelar-job`, { method: "POST" }); toast("Cancelando…"); } catch (err) { toast("Erro: " + err.message); }
    tick();
  }, true);
})();

// os mesmos trabalhos dentro do card do projeto (tela Projetos): barra + porcentagem. Vale para render iniciado
// pelo card, pela revisão ou pelo Claude (previa.js). Quando a prévia fica pronta, a lista recarrega uma vez.
const jobsVistos = {};

// Notificação de novidade (vídeo e design, nos cards e no Início): guarda a última "assinatura" de estado que o editor
// já viu de cada projeto. O servidor manda `sig` em cada projeto — muda quando chega prévia/arte nova, rodada de
// revisão mudada (ex. aplicada pelo Claude), montagem ou pedido mudado. Enquanto a sig atual for
// diferente da vista, o card e o Início avisam; abrir a tela do projeto marca como visto e o aviso some.
const VISTOS_KEY = "editclau.vistos"; // v2 (com assinatura sig); a chave antiga "rodadasVistas" é abandonada, reseeda limpo
const vistosPrimeiraVez = localStorage.getItem(VISTOS_KEY) === null;
const vistos = (() => { try { return JSON.parse(localStorage.getItem(VISTOS_KEY) || "{}"); } catch { return {}; } })();
let vistosSemeado = !vistosPrimeiraVez; // 1ª execução: adota o estado atual como "visto" (sem avisar o que é antigo)
const salvarVistos = () => { try { localStorage.setItem(VISTOS_KEY, JSON.stringify(vistos)); } catch {} };
// rodada da revisão = id + status
const estadoRev = (p) => (p.review ? p.review.id + ":" + p.review.status : null);
// marca visto: sig geral e, quando houver, a rodada da revisão
const marcarVisto = (projId, campos) => { const v = (vistos[projId] = vistos[projId] || {}); let mudou = false; for (const k in campos) { if (campos[k] && v[k] !== campos[k]) { v[k] = campos[k]; mudou = true; } } if (mudou) salvarVistos(); };
const marcarVista = (projId, lado, chave) => marcarVisto(projId, { [lado]: chave }); // compat (sb/rev)

// ---- Projetos recentes (vai e vem entre projetos): últimas telas abertas (Montagem ou Revisão), guardadas neste navegador.
// A etapa da Montagem em que o editor parou vem de "mg-etapa:<id>" (gravada pela própria Montagem).
const lerRecentes = () => { try { const l = JSON.parse(localStorage.getItem("ec-recentes")); return Array.isArray(l) ? l.filter((r) => r?.id) : []; } catch { return []; } };
function lembrarRecente(id, nome, tela) { try { const l = lerRecentes().filter((r) => r.id !== id); l.unshift({ id, nome, tela, ts: Date.now() }); localStorage.setItem("ec-recentes", JSON.stringify(l.slice(0, 12))); } catch {} }
const etapaSalva = (id) => { try { const k = localStorage.getItem("mg-etapa:" + id), s = typeof MG_ETAPAS !== "undefined" && [...MG_ETAPAS, ...(typeof MG_ETAPAS_ANIM !== "undefined" ? MG_ETAPAS_ANIM : [])].find((e) => e.key === k); return s ? s.label.replace(/ \(à mão\)$/, "") : ""; } catch { return ""; } };
const rotuloRecente = (r) => r.tela === "p" ? "Revisão" : etapaSalva(r.id) ? "Montagem · " + etapaSalva(r.id) : "Montagem";
const hashRecente = (r) => "#/" + (r.tela === "p" ? "p/" : "montagem/") + r.id;
// menu "Recentes" das telas de trabalho: pula para outro projeto, já na tela e etapa em que estava
// já exportado (MP4 final ou faixas) e sem rodada nova: fora de "em andamento", dos recentes e do "parei aqui"; volta sozinho quando abre uma rodada nova
const exportadoP = (p) => p?.vez?.quem === "nenhum" && /^Exportado/.test(p.vez.motivo || "");
async function menuRecentes(btn, atualId) {
  let ex = new Set(); try { (await api("/api/projects")).forEach((p) => { if (exportadoP(p)) ex.add(p.id); }); } catch {}
  const l = lerRecentes().filter((r) => r.id !== atualId && !ex.has(r.id)).slice(0, 8);
  if (!l.length) { toast("Os outros projetos que você abrir aparecem aqui"); return; }
  menuEm(btn, l.map((r) => [hashRecente(r), r.nome || "Projeto", rotuloRecente(r), false, null, r.tela === "p" ? "olho" : "montagem"]), (v) => { location.hash = v; });
}
// há novidade não vista? compara a assinatura do servidor com a última vista
const temNovidade = (p) => !!(p.sig && p.sig !== (vistos[p.id] || {}).sig);
// 1ª vez: adota o estado atual de tudo como visto (não enche de aviso o que é antigo)
function semearVistos(lista) {
  if (vistosSemeado) return;
  for (const p of lista) { const v = (vistos[p.id] = vistos[p.id] || {}); if (p.sig) v.sig = p.sig; if (estadoRev(p)) v.rev = estadoRev(p); }
  vistosSemeado = true; salvarVistos();
}
// balãozinho de novidade no card (vídeo, design e Início): diz o lado quando dá, senão genérico
function balaoNova(p) {
  if (!temNovidade(p)) return "";
  let txt = "Novidade";
  if (p.review) {
    const v = vistos[p.id] || {};
    txt = estadoRev(p) !== v.rev ? "Novo · revisão" : "Nova prévia";
    if (p.previaDesatualizada) return ""; // o projeto mudou depois do render: a capa já diz "Prévia desatualizada" (nova prévia ou nova revisão, a etiqueta da capa basta)
    if (txt === "Novo · revisão" && p.vez?.quem === "voce") return ""; // o card já diz "Sua vez · Revisar a rodada"
  }
  return `<span class="card-nova" title="Algo novo que você ainda não abriu">● ${txt}</span>`;
}
function progressoNosCards(lista) {
  const porId = new Map(lista.map((j) => [j.id, j]));
  // cards de Vídeo (#grupos .card) e os mesmos projetos no Início (#h-lista .h-card) — classes diferentes, mesma barra
  document.querySelectorAll("#grupos .card[data-id], #h-lista .card[data-id]").forEach((c) => {
    const j = porId.get(c.dataset.id); let el = c.querySelector(".card-prog");
    if (!j) { if (el && !el.classList.contains("iniciando")) el.remove(); return; }
    if (!el) { el = document.createElement("div"); el.className = "card-prog"; el.innerHTML = `<span class="cp-t"></span><span class="cp-trilho"><i></i></span>`; (c.querySelector(".info") || c.querySelector(".h-info") || c).appendChild(el); }
    const exp = j.kind === "exportar", prep = j.kind === "preparar", acabou = j.state !== "rodando", pct = j.pct == null ? null : Math.max(2, Math.min(100, Math.round(j.pct)));
    el.className = "card-prog " + (acabou ? j.state : "rodando");
    const rotulo = j.kind === "mp4" ? (acabou ? (j.state === "ok" ? "MP4 final pronto ✔" : j.state === "cancelado" ? "Cancelado" : "Erro na exportação ✖") : `Exportando o MP4 · ${pct == null ? "…" : pct + "%"}`)
      : prep ? (acabou ? (j.state === "ok" ? "Timeline pronta ✔" : j.state === "cancelado" ? "Cancelado" : "Erro no preparo ✖") : `Preparando timeline · ${pct == null ? "…" : pct + "%"}`) : acabou ? (j.state === "ok" ? (exp ? "Faixas exportadas ✔" : "Prévia pronta ✔") : j.state === "cancelado" ? "Cancelado" : exp ? "Erro na exportação ✖" : "Erro no render ✖")
      : `${exp ? "Exportando faixas" : "Renderizando prévia"}${j.etapa ? " · " + j.etapa : ""} · ${pct == null ? "…" : pct + "%"}`;
    let bx = el.querySelector(".cp-x");
    if (!bx) { el.insertAdjacentHTML("beforeend", `<button type="button" class="cp-x" data-cancelar="${j.id}" title="Cancelar" aria-label="Cancelar">${ic("fechar")}</button>`); bx = el.querySelector(".cp-x"); }
    bx.hidden = acabou;
    $(".cp-t", el).innerHTML = simb(esc(j.erro ? `${rotulo} · ${j.erro}` : rotulo));
    if (j.erro) $(".cp-t", el).title = j.erro;
    const i = $(".cp-trilho i", el); i.className = pct == null && !acabou ? "indef" : ""; i.style.width = (acabou ? 100 : pct == null ? 35 : pct) + "%";
  });
  for (const j of lista) {
    const antes = jobsVistos[j.id]; jobsVistos[j.id] = j.state;
    if (antes === "rodando" && j.state === "ok" && j.kind !== "exportar") {
      if ($("#grupos")) setTimeout(() => $("#grupos") && renderHub(true), 1200);
      if ($("#h-lista")) setTimeout(() => $("#h-lista") && renderInicio(), 1200); // Início: recarrega pra trocar a miniatura
    }
  }
}
// render pedido pelo card: a barra aparece na hora; o andamento vem do progressoNosCards
async function renderNoCard(id, card, btn) {
  try { await api(`/api/projects/${id}/render`, { method: "POST" }); }
  catch (e) { toast(e.message); return; }
  btn.disabled = true; jobsVistos[id] = "rodando";
  if (!card.querySelector(".card-prog")) { const el = document.createElement("div"); el.className = "card-prog rodando iniciando"; el.innerHTML = `<span class="cp-t">Renderizando prévia · iniciando…</span><span class="cp-trilho"><i class="indef" style="width:35%"></i></span>`; (card.querySelector(".info") || card).appendChild(el); }
}

let cleanup = () => {};
window.addEventListener("hashchange", route);

// Barra lateral: recolher/expandir (fica guardado no navegador; Ctrl+B também alterna)
function alternarLateral(fechar) {
  if (document.body.classList.contains("lat-borda")) return fixarLateral(); // revisão e board: Ctrl+B deixa a barra fixa à mostra
  if (document.body.classList.contains("lat-trabalho")) return;
  const f = fechar ?? !document.body.classList.contains("lat-fechada");
  document.body.classList.toggle("lat-fechada", f);
  try { localStorage.setItem("editclau.lateral", f ? "fechada" : "aberta"); } catch {}
  window.dispatchEvent(new Event("resize"));
}
document.addEventListener("click", (e) => { if (e.target.closest("#lat-toggle")) alternarLateral(); });
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b" && !e.target.isContentEditable && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { e.preventDefault(); alternarLateral(); }
});

// Revisão e Board (opção A do editor, 20/12/2026): a barra lateral fica escondida e aparece por cima, sem empurrar nada,
// quando o mouse encosta na borda esquerda (#lat-zona); some quando o mouse sai. Ctrl+B a deixa fixa à mostra (ou esconde de novo).
let latTimer = 0;
function mostrarLateral(on) { clearTimeout(latTimer); document.body.classList.toggle("lat-mostra", on); }
function fixarLateral() { const f = !document.body.classList.contains("lat-fixa"); document.body.classList.toggle("lat-fixa", f); mostrarLateral(f); }
(function bordaLateral() {
  const lat = $("#lateral"); if (!lat) return;
  const zona = document.createElement("div"); zona.id = "lat-zona"; zona.setAttribute("aria-hidden", "true"); document.body.appendChild(zona);
  const b = document.body;
  // some 0,4 s depois que o mouse sai; espera enquanto o mouse volta para ela ou um menu/janela aberto por ela continua na tela
  const esconder = () => { clearTimeout(latTimer); latTimer = setTimeout(function tenta() {
    if (b.classList.contains("lat-fixa") || !b.classList.contains("lat-mostra")) return;
    if (lat.matches(":hover") || zona.matches(":hover") || document.querySelector(".cl-menu, .modal")) { latTimer = setTimeout(tenta, 400); return; }
    b.classList.remove("lat-mostra");
  }, 400); };
  zona.addEventListener("mouseenter", () => { clearTimeout(latTimer); latTimer = setTimeout(() => mostrarLateral(true), 200); }); // 0,2 s parado na borda: não pisca ao passar
  zona.addEventListener("mouseleave", () => { if (b.classList.contains("lat-mostra")) esconder(); else clearTimeout(latTimer); });
  lat.addEventListener("mouseenter", () => { if (b.classList.contains("lat-mostra")) clearTimeout(latTimer); });
  lat.addEventListener("mouseleave", () => { if (b.classList.contains("lat-borda")) esconder(); });
})();
// modo foco da revisão: esconde a barra do EditClau e o cabeçalho do projeto (fica guardado no navegador)
const focoLigado = () => { try { return localStorage.getItem("rv-foco") === "1"; } catch { return false; } };
// A barra do topo saiu de cena (virou a lateral): se não existir ou estiver escondida, a altura é 0.
const medirTopo = () => document.documentElement.style.setProperty("--toph", (document.body.classList.contains("foco") ? 0 : ($(".top")?.offsetHeight || 0)) + "px");
// no foco a página vai para tela cheia e a Prévia perde a barra (o timecode fica por cima do vídeo); sair da tela
// cheia (Esc) também sai do foco
let focoTelaCheia = false;
function toggleFoco() {
  const on = !document.body.classList.contains("foco");
  document.body.classList.toggle("foco", on);
  try { localStorage.setItem("rv-foco", on ? "1" : "0"); } catch {}
  if (on && !document.fullscreenElement) document.documentElement.requestFullscreen?.().then(() => { focoTelaCheia = true; }).catch(() => {});
  if (!on && focoTelaCheia && document.fullscreenElement === document.documentElement) document.exitFullscreen();
  medirTopo(); window.dispatchEvent(new Event("resize"));
  toast(on ? `Modo foco · ${Teclas.nome("foco") ? Teclas.nome("foco") + " ou " : ""}Esc para sair` : "Barras de volta");
}
document.addEventListener("fullscreenchange", () => {
  if (document.fullscreenElement || !focoTelaCheia) return;
  focoTelaCheia = false;
  if (document.body.classList.contains("foco")) toggleFoco();
});

// ao voltar para a revisão, a nota que estava sendo escrita continua lá (pontoRev)
const lateralFechada = () => { try { return localStorage.getItem("editclau.lateral") === "fechada"; } catch { return false; } };
let pontoRev = null;
function route() {
  cleanup(); cleanup = () => {};
  const h = location.hash.replace(/^#\/?/, "");
  const aba = h.startsWith("banco") || h.startsWith("marcas") || h.startsWith("encerramentos") ? "banco" : h.startsWith("audio") ? "audio" : (h.startsWith("guia") || h.startsWith("ajuda")) ? "ajuda"
    : (h.startsWith("design") || h.startsWith("d/")) ? "design" : (h.startsWith("videos") || h.startsWith("p/") || h.startsWith("ed/") || h.startsWith("montagem/") || h.startsWith("sb/")) ? "hub" : "home";
  document.querySelectorAll(".lateral nav a, .lateral .lat-ic[data-nav]").forEach((a) => a.classList.toggle("on", aba === a.dataset.nav));
  const board = h.startsWith("d/"), boardVer = board && /[?&]ver=1/.test(h);
  // a barra lateral aparece em tudo menos no assistente, no popup do canvas (?ver=1) e no board em "quadro inteiro"
  document.body.classList.toggle("sem-lateral", !["home", "hub", "design", "banco", "audio", "ajuda"].includes(aba) || h.startsWith("bem-vindo") || boardVer || h.startsWith("ed/") || h.startsWith("sb/"));
  // revisão, montagem (10/12/2026) e board (16/12/2026): a barra aparece sempre recolhida, sem mexer na preferência das outras telas
  const trabalho = h.startsWith("p/") || h.startsWith("montagem/") || board;
  const borda = (h.startsWith("p/") || board) && !boardVer, bordaAntes = document.body.classList.contains("lat-borda"); // barra que aparece na borda
  document.body.classList.toggle("lat-borda", borda);
  if (!borda) document.body.classList.remove("lat-fixa");
  if (!document.body.classList.contains("lat-fixa")) mostrarLateral(false);
  if (borda !== bordaAntes) setTimeout(() => window.dispatchEvent(new Event("resize")), 0); // o chat e o board se reposicionam
  document.body.classList.toggle("lat-trabalho", trabalho);
  document.body.classList.toggle("lat-fechada", trabalho || lateralFechada());
  document.body.classList.toggle("fit", h.startsWith("p/") || h.startsWith("ed/")); // revisão e edição: tudo numa tela, sem rolar
  document.body.classList.toggle("foco", h.startsWith("p/") && focoLigado()); // modo foco (H) só vale na revisão
  document.body.classList.toggle("dfull", h.startsWith("d/")); // design: canvas ocupa toda a tela, sem bordas
  document.body.classList.toggle("d-ver", h.startsWith("d/") && /[?&]ver=1/.test(h)); // ?ver=1: só o desenho (popup dos cards)
  document.body.classList.toggle("bg-onda", !trabalho && !document.body.classList.contains("sem-lateral") && ["home", "hub", "design"].includes(aba)); fundoAnimado.atualizar(); // fundo animado só nas listagens
  medirTopo();
  if (h.startsWith("p/")) { const [pid, q] = h.slice(2).split("?"); return renderReview(pid, new URLSearchParams(q || "")); } // ?ctx=<trecho>: abre no modo "No contexto"
  if (h.startsWith("banco/marcas")) return renderMarcas(decodeURIComponent(h.slice(13).split("?")[0] || "")); // Marcas virou um botão do Banco visual (20/12/2026)
  if (h.startsWith("banco")) return renderBanco(decodeURIComponent(h.slice(6) || ""));
  if (h.startsWith("audio/estilos")) return renderEstilosSom();
  if (h.startsWith("audio")) return renderAudio();
  if (h.startsWith("marcas")) { location.replace("#/banco/" + h); return; } // links antigos de Marcas (antes de 20/12/2026)
  if (h.startsWith("encerramentos")) { location.replace("#/banco/marcas"); return; } // o banco de encerramentos virou parte das Marcas (01/12/2026)
  if (h.startsWith("guia") || h.startsWith("ajuda")) return renderAjuda(); // "#/ajuda" continua valendo (links antigos)
  if (h === "vitrine") { app.innerHTML = `<div style="max-width:880px;margin:0 auto;padding:20px"><h2>Vitrine de interface <small class="hint">(sem botão: só pelo endereço #/vitrine)</small></h2><div id="vt-raiz"></div></div>`; window.montarVitrine && window.montarVitrine($("#vt-raiz", app), { TEMAS, temaAtual, aplicarTema }); return; } // peças do padrão visual, só para conferir (regras/interface.md)
  if (h.startsWith("bem-vindo")) return renderBemVindo();                              // assistente da primeira abertura (bemvindo.js)
  if (h.startsWith("montagem/") && h.length > 9) return renderMontagem(h.slice(9)); // a Montagem é uma tela do projeto (entra pelo card)
  if (h.startsWith("ed/") && h.length > 3) { location.replace("#/p/" + h.slice(3)); return; } // a edição fica na revisão (link antigo da tela à parte)
  if (h.startsWith("sb/") && h.length > 3) { location.replace("#/p/" + h.slice(3)); return; } // o storyboard foi removido (09/11/2026): link antigo vai para a revisão
  if (h.startsWith("design")) return renderDesignHub();                                // EditClau Design: listagem de projetos
  if (h.startsWith("d/") && h.length > 2) return renderDesignProjeto(h.slice(2));      // EditClau Design: canvas (board) do projeto
  if (h.startsWith("videos")) return renderHub();                                      // listagem de vídeo
  renderInicio();                                                                      // "#/" é o Início: recentes dos dois lados
}

// ================================================================ HUB
// visualização e filtros da tela de projetos (guardados no navegador)
const hub = { view: "grade", q: "", f: {}, open: {} }; // f: { tipo: [...], rev: [...], previa: [...], pasta: [...] }; open: grupos expandidos
try { Object.assign(hub, JSON.parse(localStorage.getItem("hub") || "{}")); hub.q = ""; } catch {}
const saveHub = () => { try { localStorage.setItem("hub", JSON.stringify({ view: hub.view, f: hub.f, open: hub.open })); } catch {} };
// em andamento = a ação é sua, do Claude, do EditClau ou de outro programa; o resto (entregue, pausado, sem pendência) vai para baixo da divisória
const emAndamentoP = (p) => !!(p.vez && p.vez.quem !== "nenhum");
const ORDEM_VEZ = { voce: 0, externo: 1, claude: 2, app: 2, nenhum: 3 };
const ordenaAndamento = (a, b, campo) => (ORDEM_VEZ[a.vez?.quem] - ORDEM_VEZ[b.vez?.quem]) || ((b[campo] || 0) - (a[campo] || 0));
// Etapas (05/12/2026): cada uma tem ícone e cor fixos, iguais na janela "Mudar etapa", nos cards e no Board de Nós
const ETAPA_VIS = {
  ativo: ["play", "#3b9dff"], pausado: ["pause", "#f0a83a"], entregue: ["ok", "#2fbf71"],
  rascunho: ["editar", "#9aa4b2"], enviada: ["enviar", "#9b87f5"], montada: ["montagem", "#22c3d6"],
  aberta: ["marcar", "#3b9dff"], finalizada: ["faisca", "#9b87f5"], aplicada: ["ok", "#22c3d6"],
  marcar: ["ok", "#2fbf71"], desmarcar: ["desfazer", "#9aa4b2"], manter: ["menos", "#9aa4b2"],
  auto: ["atualizar", "#9aa4b2"], monte: ["no", "#3b9dff"], gerar: ["faisca", "#22c3d6"], gerando: ["relogio", "#9b87f5"],
  escolher: ["olho", "#f06ab0"], conferir: ["marcar", "#e8c547"], pronto: ["imagem", "#7bd88f"],
};
const etapaIco = (k) => { const [i, c] = ETAPA_VIS[k] || ETAPA_VIS.manter; return `<span class="et-ico" style="--et:${c}">${ic(i)}</span>`; };
const etapaTag = (k, attr, rotulo, on, off) => `<button type="button" class="et-tag ${on ? "on" : ""}" style="--et:${(ETAPA_VIS[k] || ETAPA_VIS.manter)[1]}" aria-pressed="${!!on}" ${attr} ${off ? "disabled" : ""}>${etapaIco(k)}<b>${rotulo}</b><span class="et-ck">${ic("ok")}</span></button>`;
// estados parados do card (pausado, entregue, arte pronta) ganham ícone e cor próprios no lugar da bolinha
const vezMarca = (v) => { const m = v?.motivo || "", k = /^Pausado/.test(m) ? "pausado" : /^(Exportado|Entregue)/.test(m) ? "entregue" : /^Arte pronta/.test(m) ? "pronto" : ""; return k ? { cls: " vez-et vez-" + k, ico: etapaIco(k), texto: m.replace(" ✓", "").replace("Exportado", "Entregue") } : { cls: "", ico: v?.quem === "externo" ? `<i class="vez-ext">${ic("importar")}</i>` : '<i class="vez-ic"></i>', texto: v?.quem === "externo" ? "Esperando o material voltar de outro programa de edição (Premiere, CapCut, DaVinci ou outro)" : m }; };
const VEZ_ROT = { voce: "Sua vez", claude: "Claude trabalhando", app: "EditClau trabalhando", externo: "Esperando outro programa", nenhum: "Sem pendência" };
const FILTROS = [
  { key: "vez", label: "De quem é a vez", of: (p) => p.vez?.quem || "nenhum", opts: [["voce", "Sua vez"], ["claude", "Claude trabalhando"], ["app", "EditClau trabalhando"], ["externo", "Esperando outro programa"], ["nenhum", "Sem pendência"]] },
  { key: "tipo", label: "Tipo", of: (p) => p.type, opts: [["hyperframes", "HyperFrames"], ["video", "Vídeo importado"], ["montagem", "Em montagem"]] },
  { key: "rev", label: "Revisão", of: (p) => p.review?.status || "sem", opts: [["sem", "Sem revisão"], ["aberta", "Em revisão"], ["finalizada", "Pronta para o Claude"], ["aplicada", "Aplicada"]] },
  { key: "previa", label: "Prévia", of: (p) => (p.videos.some((v) => v.playable) ? "com" : "sem"), opts: [["com", "Com prévia"], ["sem", "Sem prévia"]] },
  { key: "pasta", label: "Pasta", of: (p) => p.grupo, opts: null }, // opções vêm dos projetos achados
];

let esperaHub = 0; // consulta da tela Projetos enquanto algum card aguarda o Claude
// ---------------------------------------------------------------- exportar projeto (.zip): vídeo e design
// Compacta o projeto (o servidor faz, com progresso). Salva ao lado da pasta do projeto ou onde o editor escolher.
const fmtBytes = (n) => n >= 1073741824 ? (n / 1073741824).toFixed(2).replace(".", ",") + " GB" : n >= 1048576 ? Math.round(n / 1048576) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
function exportarProjetoModal({ lado, id, nome }) {
  const base = lado === "design" ? `/api/design/projects/${id}/exportar-zip` : `/api/projects/${id}/exportar-zip`, video = lado !== "design";
  const m = document.createElement("div"); m.className = "modal";
  const opcao = (k, icone, t, d) => `<button type="button" class="ex-modo${k === "leve" ? " on" : ""}" data-modo="${k}" aria-pressed="${k === "leve"}"><span class="ex-mi">${ic(icone)}</span><b>${t}</b><em data-tam="${k}">…</em><small>${d}</small><i class="ex-ck">${ic("ok")}</i></button>`;
  m.innerHTML = `<form class="in refform ex-form">
    <header class="ex-cab"><span class="ex-ic">${ic("exportar")}</span><div><h3>Exportar projeto</h3><p title="${esc(nome)}">${esc(nome)}</p></div></header>
    ${video ? `<div class="ex-modos" role="group" aria-label="O que levar">${opcao("leve", "raio", "Leve", "Para enviar ou continuar em outro PC. Sem o que o EditClau refaz sozinho.")}${opcao("completo", "banco", "Completo", "Para guardar tudo: a pasta inteira, com renders antigos e entregas.")}</div>
    <label class="ex-brutos"><span class="ex-bi">${ic("filme")}</span><span class="ex-bt"><b>Incluir os brutos</b><small id="ex-brutos-tam">as gravações da pasta Bruto</small></span><input type="checkbox" name="brutos" checked /><i class="ex-sw" aria-hidden="true"></i></label>` : ""}
    <section class="ex-res">
      <div class="ex-tot"><span>O .zip vai ocupar</span><b id="ex-total">calculando…</b><small id="ex-arqs"></small></div>
      <div class="ex-barra" id="ex-barra"></div>
      <ul class="ex-leg" id="ex-leg"></ul>
    </section>
    <div class="ex-dest"><span class="ex-di">${ic("pasta")}</span><div><b id="ex-arq">…</b><small id="ex-onde"></small><small id="ex-livre"></small></div>
      <span class="ex-db"><button type="button" class="ghost" id="ex-escolher">Trocar pasta</button><button type="button" class="ghost" id="ex-padrao" hidden>Ao lado do projeto</button></span></div>
    <div class="ex-prog card-prog" hidden><span class="cp-t"></span><span class="cp-trilho"><i></i></span></div>
    <div class="job" hidden></div>
    <div class="row ex-acoes"><button type="button" class="ghost" data-x>Cancelar</button><button type="button" class="ghost" id="ex-nuvem" title="Compacta e abre a pasta do zip e o Google Drive, para você arrastar o arquivo até lá">${ic("nuvem")} Enviar para a nuvem…</button><button class="primary" type="submit" id="ex-ir">Exportar</button></div>
  </form>`;
  document.body.appendChild(m);
  const f = $("form", m);
  let modo = "leve", destino = "", pollT = 0, rodando = false, viaNuvem = false, est = null, pedido = 0;
  const PARTES = { brutos: ["Brutos", "#3b9dff"], soltos: ["Vídeos soltos na pasta", "#3b6cff"], midias: ["Mídias do projeto", "#22c3d6"], renders: ["Prévia e renders", "#9b87f5"], entregas: ["Entregas", "#2fbf71"], copias: ["Cópias leves", "#f0a83a"], referencias: ["Referências", "#22c3d6"], artes: ["Artes", "#f06ab0"], projeto: ["Projeto e notas", "#9aa4b2"] };
  const soma = (md) => { const comBrutos = !f.brutos || f.brutos.checked, l = Object.entries(est.modos[md] || {}).filter(([k]) => comBrutos || k !== "brutos"); return { partes: l, bytes: l.reduce((s, [, p]) => s + p.bytes, 0) + 22, arquivos: l.reduce((s, [, p]) => s + p.arquivos, 0) }; };
  const pintar = () => {
    if (!est) return;
    for (const e of m.querySelectorAll("[data-tam]")) e.textContent = fmtBytes(soma(e.dataset.tam).bytes);
    const t = soma(modo), ps = t.partes.sort((a, b) => b[1].bytes - a[1].bytes);
    $("#ex-total", m).textContent = fmtBytes(t.bytes);
    $("#ex-arqs", m).textContent = `${t.arquivos} arquivo${t.arquivos === 1 ? "" : "s"}`;
    $("#ex-barra", m).innerHTML = ps.map(([k, p]) => `<i style="flex:${Math.max(p.bytes, t.bytes * 0.012)};background:${PARTES[k][1]}" title="${PARTES[k][0]}: ${fmtBytes(p.bytes)}"></i>`).join("");
    $("#ex-leg", m).innerHTML = ps.map(([k, p]) => `<li><i style="background:${PARTES[k][1]}"></i><span>${PARTES[k][0]}</span><b>${fmtBytes(p.bytes)}</b></li>`).join("");
    const br = $("#ex-brutos-tam", m);
    if (br) { const b = est.modos[modo].brutos; br.textContent = b ? `${fmtBytes(b.bytes)} · ${b.arquivos} arquivo${b.arquivos === 1 ? "" : "s"}` : "este projeto não tem a pasta Bruto"; f.brutos.disabled = !b; }
    const corte = Math.max(est.saida.lastIndexOf("\\"), est.saida.lastIndexOf("/"));
    $("#ex-arq", m).textContent = est.saida.slice(corte + 1);
    const onde = $("#ex-onde", m); onde.textContent = destino ? est.saida.slice(0, corte) : "Ao lado da pasta do projeto"; onde.title = est.saida;
    const lv = $("#ex-livre", m), falta = est.livre != null && est.livre < t.bytes;
    lv.textContent = est.livre == null ? "" : falta ? `Não cabe: esse disco só tem ${fmtBytes(est.livre)} livres` : `${fmtBytes(est.livre)} livres nesse disco`;
    lv.className = falta ? "falta" : "";
    $("#ex-padrao", m).hidden = !destino;
  };
  const estimar = async () => {
    const meu = ++pedido;
    try { const r = await api(`${base}/estimativa?destino=${encodeURIComponent(destino)}`); if (meu !== pedido) return; est = r; pintar(); }
    catch (e) { if (meu === pedido) $("#ex-total", m).textContent = e.message; }
  };
  const mostrarOnde = () => estimar();
  const abrirPastaENuvem = (pasta) => {
    api("/api/abrir-explorer", { method: "POST", body: { dir: pasta } }).catch(() => {});
    api("/api/abrir-nuvem", { method: "POST" }).catch((er) => toast(er.message));
  };
  const fim = (j) => { // terminou (com o diálogo aberto ou não)
    clearInterval(pollT); rodando = false;
    if (j.estado === "ok") {
      const pasta = j.saida.replace(/[\\/][^\\/]+$/, "");
      if (viaNuvem) { toast(`Zip pronto (${fmtBytes(j.tamanho)}) — abrindo a pasta e o Google Drive`); abrirPastaENuvem(pasta); }
      else toast(`Zip pronto: ${j.saida.split(/[\\/]/).pop()} (${fmtBytes(j.tamanho)})`);
      if (!m.isConnected) return;
      const tr = $(".ex-prog", m); tr.hidden = false; $(".cp-t", tr).innerHTML = simb("Pronto ✔ ") + fmtBytes(j.tamanho); $(".cp-trilho i", tr).style.width = "100%"; tr.className = "ex-prog card-prog ok";
      $("#ex-total", m).textContent = fmtBytes(j.tamanho); $(".ex-tot span", m).textContent = "O .zip ocupou";
      $("#ex-arq", m).textContent = j.saida.split(/[\\/]/).pop(); $("#ex-onde", m).textContent = "Salvo em " + pasta; $("#ex-livre", m).textContent = "";
      $("#ex-ir", m).textContent = "Mostrar no Explorer"; $("#ex-ir", m).disabled = false; $("#ex-ir", m).dataset.mostrar = pasta;
      $("#ex-nuvem", m).disabled = false;
      $("[data-x]", m).textContent = "Fechar";
    } else if (j.estado === "erro") {
      toast("Não exportou: " + j.erro);
      if (!m.isConnected) return;
      const job = $(".job", m); job.hidden = false; job.textContent = "Erro: " + j.erro; $("#ex-ir", m).disabled = false; $("#ex-nuvem", m).disabled = false;
    }
  };
  const acompanhar = () => {
    rodando = true; clearInterval(pollT);
    pollT = setInterval(async () => {
      let j; try { j = await api(`${base}/status`); } catch { return; }
      if (j.estado === "rodando") {
        if (!m.isConnected) return;
        const tr = $(".ex-prog", m), pct = j.total ? Math.min(100, Math.round((j.feito / j.total) * 100)) : 0;
        tr.hidden = false; $(".cp-t", tr).textContent = `Compactando · ${pct}% · ${fmtBytes(j.feito)} de ${fmtBytes(j.total)}${j.arquivo ? " · " + j.arquivo.split("/").pop() : ""}`; $(".cp-trilho i", tr).style.width = Math.max(2, pct) + "%";
      } else fim(j);
    }, 600);
  };
  m.onclick = async (e) => {
    if (e.target === m || e.target.closest("[data-x]")) { clearInterval(pollT); if (rodando) toast("A exportação continua em segundo plano; avisamos quando terminar"); if (rodando) acompanharEmFundo(); m.remove(); return; }
    const md = e.target.closest("[data-modo]");
    if (md) { modo = md.dataset.modo; m.querySelectorAll("[data-modo]").forEach((b) => { b.classList.toggle("on", b === md); b.setAttribute("aria-pressed", b === md); }); pintar(); return; }
    if (e.target.closest("#ex-escolher")) { const p = await escolherCaminho("pasta", "Escolher onde salvar o .zip"); if (p) { destino = p; mostrarOnde(); } return; }
    if (e.target.closest("#ex-padrao")) { destino = ""; mostrarOnde(); return; }
    if (e.target.closest("#ex-nuvem")) { if ($("#ex-ir", m).dataset.mostrar) return abrirPastaENuvem($("#ex-ir", m).dataset.mostrar); viaNuvem = true; iniciar(); return; }
    const ir = e.target.closest("#ex-ir");
    if (ir?.dataset.mostrar) { e.preventDefault(); api("/api/abrir-explorer", { method: "POST", body: { dir: ir.dataset.mostrar } }).catch((er) => toast(er.message)); }
  };
  // se o editor fecha o diálogo no meio, o aviso de pronto/erro ainda aparece
  const acompanharEmFundo = () => {
    const t = setInterval(async () => {
      let j; try { j = await api(`${base}/status`); } catch { return; }
      if (j.estado === "ok") { clearInterval(t); if (viaNuvem) { toast(`Zip pronto (${fmtBytes(j.tamanho)}) — abrindo a pasta e o Google Drive`); abrirPastaENuvem(j.saida.replace(/[\\/][^\\/]+$/, "")); } else toast(`Zip pronto: ${j.saida.split(/[\\/]/).pop()} (${fmtBytes(j.tamanho)})`); }
      else if (j.estado === "erro") { clearInterval(t); toast("Não exportou: " + j.erro); }
    }, 1500);
  };
  f.onchange = (e) => { if (e.target.name === "brutos") pintar(); };
  const iniciar = async () => {
    $("#ex-ir", m).disabled = true; $("#ex-nuvem", m).disabled = true; $(".job", m).hidden = true;
    try { await api(base, { method: "POST", body: { modo, brutos: !(f.brutos && !f.brutos.checked), destino } }); acompanhar(); }
    catch (er) { $("#ex-ir", m).disabled = false; $("#ex-nuvem", m).disabled = false; const job = $(".job", m); job.hidden = false; job.textContent = "Erro: " + er.message; }
  };
  f.onsubmit = (e) => { e.preventDefault(); if ($("#ex-ir", m).dataset.mostrar) return; viaNuvem = false; iniciar(); };
  estimar();
  api(`${base}/status`).then((j) => { if (j.estado === "rodando") { $("#ex-ir", m).disabled = true; $("#ex-nuvem", m).disabled = true; acompanhar(); } }).catch(() => {});
}

// ================================================================ cards de Vídeo (compartilhados: aba Vídeo e Início)
// Card sem prévia (04/12/2026): o olhinho no canto de cima à direita do card esconde a miniatura (vídeo, capa ou arte) e deixa
// o espaço dela vazio; o resto do card fica igual. Vale para os cards de Vídeo, Montagem e Board de Nós (Início e abas); a
// escolha é deste PC (localStorage) e vale para o mesmo projeto em todas as telas. O clique é pego antes do card (captura)
const CHAVE_SEM_PREVIA = "cards-sem-previa";
const semPreviaIds = () => { try { return new Set(JSON.parse(localStorage.getItem(CHAVE_SEM_PREVIA) || "[]")); } catch { return new Set(); } };
const cardSemPrevia = (id) => semPreviaIds().has(id);
const dicaOlho = (s) => s ? "Mostrar a prévia deste card" : "Esconder a prévia deste card";
const olhoCard = (id, cls = "") => { const s = cardSemPrevia(id); return `<button class="card-olho ${cls}${s ? " off" : ""}" data-olho-card="${esc(id)}" title="${dicaOlho(s)}">${ic(s ? "olhooff" : "olho")}</button>`; };
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-olho-card]"); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const id = b.dataset.olhoCard, ids = semPreviaIds(), s = !ids.has(id);
  if (s) ids.add(id); else ids.delete(id);
  try { localStorage.setItem(CHAVE_SEM_PREVIA, JSON.stringify([...ids])); } catch {}
  document.querySelectorAll(`[data-olho-card="${CSS.escape(id)}"]`).forEach((x) => {
    const card = x.closest(".card, .d-card"); card?.classList.toggle("sem-previa", s);
    if (s) card?.querySelectorAll("video").forEach((v) => v.pause());
    x.classList.toggle("off", s); x.innerHTML = ic(s ? "olhooff" : "olho"); x.title = dicaOlho(s);
  });
}, true);
function criarCardsVideo() {
  // pasta que só tem MONTAGEM.json (ainda sem projeto): card próprio, que leva de volta à Montagem
  const cardMontagem = (p) => `<article class="card emm${cardSemPrevia(p.id) ? " sem-previa" : ""}${p.cor ? " tem-cor" : ""}${p.vez?.quem === "claude" ? " claude-on" : ""}"${corAttr(p)} data-id="${p.id}" data-vezq="${p.vez?.quem || ""}">
      ${olhoCard(p.id)}
      ${p.capa && !esperandoClaude(p) ? thumbCapa(p) : thumbSemPrevia(p)}
      <div class="body"><div class="info">
        ${marcadorCor(p, corTitulo(p))}<div class="name">${esc(p.name)}</div>
        <div class="meta">${vezSelo(p) || `${p.pausado ? `<span class="chip pausado">${ic("pause")} Pausado</span> ` : ""}<span class="chip mgc">Em montagem</span>`}</div>
        ${linhaInfo(p.formato, [tipoTrilho(p), vezSelo(p) ? "Em montagem" : "", p.montagem?.codigos?.length ? `<span title="${esc(p.montagem.codigos.join(" · "))}">${p.montagem.codigos.length} escolha(s)</span>` : ""], p.updated || Date.parse(p.montagem?.atualizado))}</div>
        <div class="acts">${botoesDe(p)}</div>
      </div></article>`;
  // card enxuto: à mostra só a ação principal (e a segunda mais provável); o resto fica no "⋯"
  const temPrevia = (p) => p.videos.some((x) => x.playable);
  const principais = (p) => {
    // ainda esperando o Claude montar: a ação principal é entrar na Montagem (dá pra acompanhar/mexer); revisar continua travado
    if (esperandoClaude(p)) return [["montar", "Montagem"], ["trava", "Revisar"]];
    if (aguardandoClaude(p)) return [["montar", p.montagem?.codigos?.length ? "Montagem" : "Montar"]]; // o envio ao Claude fica só dentro de cada etapa (evita clicar por engano)
    if (p.type === "video") return [["rev", "Revisar"], ["versao", "Nova versão"]];
    // HyperFrames sem prévia: a revisão já abre ao vivo (o projeto toca do código); o render fica para aprovar e exportar
    if (!temPrevia(p) && p.type === "hyperframes") return p.montagem?.status === "montada" ? [["rev", "Revisar"], ["render", "Renderizar prévia"]] : [["rev", "Revisar"], ["montar", p.montagem ? "Continuar montagem" : "Montar"], ["render", "Renderizar prévia"]];
    if (!temPrevia(p)) return p.montagem?.status === "montada" ? [["render", "Renderizar prévia"]] : [["montar", p.montagem ? "Continuar montagem" : "Montar"], ["render", "Renderizar prévia"]];
    return p.previaDesatualizada ? [["rev", "Revisar"], ["render", "Renderizar"]] : [["rev", "Revisar"]];
  };
  const menuDe = (p) => {
    const ja = principais(p).map((x) => x[0]), itens = [];
    if (p.type === "hyperframes") {
      itens.push(["studio", "Abrir timeline (Studio)", "Editar à mão; depois renderize a prévia"]);
      if (aguardandoClaude(p)) itens.push(["render", "Renderizar prévia", "Disponível depois que o Claude montar o vídeo", true]);
      else if (!ja.includes("render")) itens.push(["render", "Renderizar prévia", "Gera a prévia de novo a partir do projeto"]);
      if (!ja.includes("montar")) itens.push(["montar", p.montagem ? "Montagem" : "Montar", "Ritmo, legendas, transições, efeitos, cores, áudio e fechamento"]);
      if (!ja.includes("rev") && temPrevia(p)) itens.push(["rev", "Revisar", ""]);
    }
    if (esperandoClaude(p)) itens.push(["iniciar", "Abrir o pedido de novo", "Se a mensagem não foi enviada ou a sessão foi fechada"], ["cancelar", "Cancelar a espera", "A montagem volta a rascunho; nada é apagado"]);
    itens.push(["claude", "Sessão do Claude", "Abre a conversa atual do projeto neste chat"]);
    if (!ja.includes("folder")) itens.push(["folder", "Abrir pasta", ""]);
    itens.push(["cor", "Trocar a cor…", "A cor do marcador deste projeto"]);
    itens.push(["exportarzip", "Exportar projeto (.zip)…", "Compacta o projeto para guardar ou enviar"]);
    if (p.type !== "montagem") itens.push(["etapa", "Mudar etapa", "Ajustar à mão: montagem, revisão, entrega ou pausar", false, subEtapa(p)]);
    else itens.push(["pausa", p.pausado ? "Retomar (tirar de pausado)" : "Pausar · continuar depois", "Marca o projeto como pausado para continuar outro dia"]);
    itens.push(
      ["ocultar", "Ocultar da lista", "Nada muda no disco"], ["lixeira", "Mover para a lixeira…", "Dá para restaurar pelo botão Lixeira"]);
    return itens;
  };
  // miniatura sem prévia: escura e sem abrir a revisão; clicar explica o que falta (iniciar no Claude ou renderizar)
  const thumbSemPrevia = (p) => esperandoClaude(p)
    ? `<div class="thumb indisp espera" data-a="semprevia" title="O pedido foi aberto no ${nomeMotor()}"><div class="none"><span class="esp-ic"></span><b>Aguardando o ${nomeMotor()}</b>a revisão libera quando a prévia for publicada</div></div>`
    : `<div class="thumb indisp" data-a="semprevia" title="Sem prévia ainda">
      <div class="none"><b>Sem prévia ainda</b><br/>${aguardandoClaude(p) ? (p.montagem?.status === "enviada" ? `Pedido aberto no ${nomeMotor()} — aguardando a montagem` : "Monte e inicie a sessão para gerar a prévia") : "Renderize para gerar a primeira prévia"}</div></div>`;
  // capa que acompanha a etapa (17/11/2026): quadro mais recente do vídeo (bruto → material → decupagem → ao vivo → prévia → MP4 final).
  // Passando o mouse, o cursor percorre 6 quadros dessa fonte. Sem os quadros ainda, fica a cor do projeto (e a tela tenta de novo).
  const capaPedida = new Set();
  const thumbCapa = (p) => {
    const c = p.capa, abre = temPrevia(p) || (p.type === "hyperframes" && (p.montagem?.status === "montada" || p.review)) ? "rev" : "montar";
    const dica = abre === "rev" ? "Abrir para revisar" : "Abrir a montagem";
    return `<div class="thumb capa" data-a="${abre}" data-capa="${esc(p.id)}" data-v="${esc(c.v)}" title="${dica} · mostrando: ${esc(c.rotulo)}">
      <img class="capa-img" src="/api/projects/${esc(p.id)}/capa?i=1&v=${encodeURIComponent(c.v)}" alt="" data-i="1" draggable="false" />
      <div class="scrub"><i></i></div>
      <span class="th-tags">${p.previaDesatualizada ? `<span class="desat" title="Algum arquivo do projeto mudou depois da prévia">Prévia desatualizada</span>` : ""}</span></div>`;
  };
  // faixa de "de quem é a vez" entre a capa e os dados: o editor vê de relance o que precisa dele e o que o Claude está fazendo
  const vezSelo = (p) => {
    const v = p.vez; if (!v || (v.quem === "nenhum" && !v.motivo)) return "";
    const rot = { voce: "Sua vez", claude: "Claude", app: "EditClau", externo: "Aguardando retorno", nenhum: "" }[v.quem] || "";
    const desde = v.desde && v.quem !== "nenhum" ? ` · desde ${fmtDate(v.desde)}` : "";
    const mk = vezMarca(v);
    // "Aguardando" (21/12/2026): só o rótulo curto no card; a frase do motivo vai no title, ao passar o mouse
    const curto = v.quem === "externo" && !mk.cls && mk.texto;
    return `<div class="vez vez-${v.quem}${mk.cls}" title="${esc(curto ? mk.texto : VEZ_ROT[v.quem] || "")}${esc(desde)}">${mk.ico}${rot ? `<b>${rot}</b>` : ""}${curto ? "" : `<span>${esc(mk.texto)}</span>`}</div>`;
  };
  // tipo de vídeo (07/12/2026): Motion ou gravação, vindo do servidor (p.trilho)
  const tipoTrilho = (p) => (p.trilho ? (p.trilho === "animacao" ? "Motion" : "Gravação") : "");
  const corAttr = (p) => (p.cor ? ` style="--pc:${esc(p.cor)}"` : "");
  const corTitulo = (p) => (p.marca ? `Cor da marca ${p.marca}` : "Cor do projeto");
  const ICA = { rev: "olho", trava: "trava", montar: "montagem", iniciar: "claude", versao: "versao", render: "render", folder: "pasta" };
  const botoesDe = (p) => {
    const acs = principais(p);
    const base = acs.map(([a, t], i) => a === "trava"
      ? `<button class="trava" data-a="trava" aria-disabled="true" title="A revisão libera quando o Claude publicar a prévia">${rot("trava", t)}</button>`
      : i === 0 ? `<button class="primary" data-a="${a}" title="${t}">${rot(ICA[a], t)}</button>`
      : `<button class="ico sec" data-a="${a}" title="${t}">${ic(ICA[a])}</button>`).join("");
    return base + `<button class="ghost mais ico" data-a="mais" title="Mais ações">${ic("mais")}</button>`;
  };
  // uma etiqueta só por card: a etapa mais avançada (exportado → revisão → montagem); o resto vai na dica do mouse
  const etiqueta = (p, temVez) => {
    const a = p.exportacao, r = p.review, mg = p.montagem;
    const entregas = a ? [a.mp4 && (a.mp4.manual ? "entregue" : "MP4 final"), ...(a.faixas || []).map((x) => "faixas " + (x.editor === "capcut" ? "numeradas" : "com XML"))].filter(Boolean) : [];
    const dica = [a && (entregas.length ? "Exportado: " + entregas.map((x) => x === "entregue" ? "entregue fora do EditClau" : x).join(", ") : "MP4 final pedido ao Claude, aguardando a exportação"),
      r && `Revisão: ${STATUS[r.status] || r.status} · ${r.notas} nota(s)${r.pendentes ? `, ${r.pendentes} pendente(s)` : ""}`,
      mg && `Montagem${mg.status === "montada" ? " ✓" : mg.status === "enviada" ? " enviada ao Claude" : " (rascunho)"}${mg.codigos.length ? ": " + mg.codigos.join(" · ") : ""}`,
      ...[a?.mp4?.manual && a.mp4.em, r?.manual, mg?.manual].filter(Boolean).slice(0, 1).map((d) => `Etapa alterada à mão em ${fmtDate(Date.parse(d))}`)].filter(Boolean).join("\n");
    let cls, txt;
    if (a && !r?.pendentes) [cls, txt] = entregas.length ? ["aplicada", `Exportado · ${entregas.join(" + ")} ✓`] : ["finalizada", "Exportando o MP4 final…"];
    else if (r && r.status === "aplicada" && r.pendentes) [cls, txt] = ["pendente", `Aplicada · ${r.pendentes} pendente(s)`];
    else if (r) [cls, txt] = [r.status, `${STATUS[r.status] || r.status} · ${r.notas} nota(s)`];
    else if (mg) [cls, txt] = ["mgc", mg.status === "montada" ? "Montagem ✓" : mg.status === "enviada" ? (temPrevia(p) ? "Montagem enviada ao Claude" : `Aguardando o ${nomeMotor()}`) : "Montagem: rascunho"];
    else [cls, txt] = ["", "Sem revisão"];
    const pausa = p.pausado ? `<span class="chip pausado" title="Projeto pausado: você marcou para continuar outro dia. É só uma marca; nada no disco muda.">${ic("pause")} Pausado</span> ` : "";
    if (!temVez) return { chip: pausa + `<span class="chip ${cls}" title="${esc(dica || txt)}">${simb(txt)}</span>`, texto: "" };
    if (a && !r?.pendentes && entregas.length && /^(Exportado|Entregue)/.test(p.vez.motivo || "")) txt = entregas.filter((x) => x.startsWith("faixas ")).join(" + ").replace(/^f/, "F");
    else if (!r && !mg && !a) txt = "";
    return { chip: /^Pausado/.test(p.vez.motivo || "") ? "" : pausa, texto: txt ? `<span title="${esc(dica || txt)}">${txt}</span>` : "" };
  };
  // "↩ Montagem · Decupagem": onde o editor parou neste projeto; um clique abre direto lá
  const parouEm = (p) => { const r = exportadoP(p) ? null : lerRecentes().find((x) => x.id === p.id); return r ? ` <button class="ghost mini rec-parou" data-a="${r.tela === "p" ? "rev" : "montar"}" title="Continuar de onde você parou">${ic("voltar")} ${esc(rotuloRecente(r))}</button>` : ""; };
  const card = (p) => {
    if (p.type === "montagem") return cardMontagem(p);
    const v = p.videos.find((x) => x.playable);
    const acoes = botoesDe(p);
    const selo = vezSelo(p), etapa = etiqueta(p, !!selo);
    const tipo = p.type === "video" ? "Importado" : tipoTrilho(p);
    // prévia pronta e é a fonte mais recente: o vídeo de sempre; fonte mais nova (ao vivo, MP4 final) ou ainda sem prévia: a capa
    const usaCapa = p.capa && !esperandoClaude(p) && (!v || (p.capa.fonte !== "previa" && p.capa.pronta));
    if (p.capa && !usaCapa && v && !p.capa.pronta && p.capa.fonte !== "previa" && !capaPedida.has(p.id + p.capa.v)) { capaPedida.add(p.id + p.capa.v); fetch(`/api/projects/${p.id}/capa?i=1&v=${encodeURIComponent(p.capa.v)}`).catch(() => {}); } // pede os quadros em segundo plano
    return `<article class="card${cardSemPrevia(p.id) ? " sem-previa" : ""}${p.cor ? " tem-cor" : ""} vez-${p.vez?.quem || "nenhum"}${p.vez?.quem === "claude" ? " claude-on" : ""}"${corAttr(p)} data-id="${p.id}" data-vezq="${p.vez?.quem || ""}">
      ${olhoCard(p.id)}${balaoNova(p)}
      ${usaCapa ? thumbCapa(p) : p.capa && !v && !esperandoClaude(p) ? thumbCapa(p) : v ? `<div class="thumb" data-a="rev" title="Abrir para revisar"><video src="${mediaUrl(p.id, v.rel)}&v=${Math.round(v.mtime)}#t=1.2" muted preload="metadata"></video><div class="scrub"><i></i></div><span class="scrub-t"></span><span class="th-tags">${p.previaDesatualizada ? `<span class="desat" title="Algum arquivo do projeto (HTML, composições ou mídia que ele usa) mudou depois desta prévia">Prévia desatualizada</span>` : ""}</span></div>`
        : thumbSemPrevia(p)}
      <div class="body">
        <div class="info">
          ${marcadorCor(p, corTitulo(p))}<div class="name">${esc(p.name)}</div>
          <div class="meta">${selo}${etapa.chip}${parouEm(p)}</div>
          ${linhaInfo(p.formato, [tipo, p.grupo.startsWith("Avulsos") ? `<span title="${esc(p.dir)}">avulso</span>` : "", etapa.texto], p.updated)}
          <div class="job" hidden></div>
        </div>
        <div class="acts">${acoes}</div>
      </div></article>`;
  };
  return { card, menuDe };
}
const CV = criarCardsVideo();
// botões, menus, prévia ao passar o mouse: ligados a um container de cards (a lista e o recarregar vêm de quem chama)
// prévia do card "no contexto": passando o mouse por um pedaço que foi refeito (trecho com prévia), o trecho aparece no lugar
// do vídeo inteiro, no ponto correspondente; fora do pedaço volta o vídeo inteiro
function trechoNoCard(th, p, tm) {
  const ts = (p?.trechos || []).filter((t) => t.previa);
  if (!ts.length) return;
  const dentro = ts.find((t) => tm >= t.ini - 0.005 && tm < t.fim);
  for (const t of ts) {
    let c = th.querySelector(`video.ctx-t[data-t="${t.id}"]`);
    if (!c) {
      if (t !== dentro) continue; // só cria quando precisa
      c = document.createElement("video"); c.className = "ctx-t"; c.dataset.t = t.id; c.muted = true; c.playsInline = true; c.preload = "auto"; c.hidden = true;
      c.src = mediaUrl(t.id, t.previa.rel) + "&v=" + Math.round(t.previa.mtime);
      c.addEventListener("seeked", () => { if (c._want != null && Math.abs(c.currentTime - c._want) > 0.05) c.currentTime = c._want; });
      th.insertBefore(c, th.querySelector(".scrub"));
    }
    c.hidden = t !== dentro;
    if (t === dentro && c.duration) { c._want = Math.min(c.duration - 0.05, Math.max(0, tm - t.ini)); if (!c.seeking) c.currentTime = c._want; }
  }
}
function ligarCardsVideo(grid, getLista, recarregar) {
  const acao = async (a, b, card, id) => {
    const p = getLista().find((x) => x.id === id);
    if (a === "rev") location.hash = "#/p/" + id;
    if (a === "studio") await openStudio(id, b);
    if (a === "claude") irParaSessao(id, "chat");
    if (a === "claudeapp") irParaSessao(id, "app");
    if (a === "montar") location.hash = "#/montagem/" + id;
    if (a === "versao") novaVersao(id, b, () => recarregar());
    if (a === "folder") api(`/api/projects/${id}/folder`, { method: "POST" });
    if (a === "cor") paletaCor(id, card.querySelector(".cor-mk") || card);
    if (a === "exportarzip") exportarProjetoModal({ lado: "video", id, nome: p?.name || "projeto" });
    if (a === "render") renderNoCard(id, card, card.querySelector('[data-a="render"]') || b);
    if (a === "ocultar") { try { await api(`/api/projects/${id}/ocultar`, { method: "POST" }); toast("Projeto ocultado (volta pelo botão Ocultos)"); recarregar(); setTimeout(() => window.__atuOcultos && window.__atuOcultos(), 300); } catch (er) { toast("Erro: " + er.message); } }
    if (a === "lixeira") {
      if (!await confirmar(`Mover "${p.name}" para a lixeira do EditClau?\n\n${p.dir}\n\nNada é apagado: a pasta vai para ".lixeira-editclau" dentro da pasta de projetos e dá para restaurar pelo botão Lixeira.`, await alertaLixeira([{ lado: "video", id, nome: p.name }]))) return;
      try { await api(`/api/projects/${id}/lixeira`, { method: "POST" }); toast("Movido para a lixeira (restaure pelo botão Lixeira)"); recarregar(); window.__atuLixeira && window.__atuLixeira(); } catch (er) { toast("Erro: " + er.message); }
    }
    if (a === "iniciar") { await iniciarNoClaude(p); recarregar(); }
    if (a === "trava") toast("A revisão libera quando o Claude publicar a prévia");
    if (a === "cancelar") { try { await cancelarEspera(p); toast("Espera cancelada: a montagem voltou a rascunho"); recarregar(); } catch (er) { toast("Erro: " + er.message); } }
    if (a === "etapa") mudarEtapa(p, () => recarregar());
    if (a.startsWith("etapa|")) aplicarEtapa(p, a.slice(6), () => recarregar());
    if (a === "pausa") { try { await api(`/api/projects/${id}/pausa`, { method: "POST", body: { pausado: !p.pausado } }); toast(p.pausado ? "Projeto retomado" : "Projeto pausado (continuar depois)"); recarregar(); } catch (er) { toast("Erro: " + er.message); } }
    if (a === "semprevia") avisoSemPrevia(p, () => acao("render", b, card, id));
    if (a === "mais") subSessoes(menuEm(b, menuSecoes(travarEtapa(CV.menuDe(p).filter((x) => x[0] !== "iniciar" || !card?.querySelector(".claude-ed")), card), [ // com o Claude editando, sem "Abrir o pedido de novo"
     
      ["", { claude: ["claude", "", { destaque: true, mini: ["claudeapp", "No app", "abrir", "Abrir a mesma sessão no app do Claude"] }] }],
      ["Editar", { iniciar: ["enviar"], cancelar: ["x"], rev: ["olho", "Ver o vídeo e marcar notas por frame"], montar: ["montagem"], studio: ["timeline"], render: ["render"] }],
      ["Projeto", { etapa: ["marcar"], pausa: [p.pausado ? "play" : "pause"], folder: ["pasta", "No Explorador"], cor: ["gota"], exportarzip: ["exportar"] }],
      ["Lista", { ocultar: ["olhooff"], lixeira: ["lixo"] }],
    ]), (v) => acao(v, b, card, id)), id);
  };
  grid.onclick = (e) => { const b = e.target.closest("[data-a]"); if (!b) return; const card = b.closest(".card"); acao(b.dataset.a, b, card, card.dataset.id); };
  // prévia ao passar o mouse: a posição do cursor na miniatura (esquerda → direita) vira o ponto do vídeo
  const seek = (v, t) => { v._want = t; if (!v.seeking) v.currentTime = t; };
  grid.onpointermove = (e) => {
    const th = e.target.closest(".thumb");
    if (th?.classList.contains("capa")) { // capa por etapa: o cursor escolhe um dos 6 quadros
      const img = th.querySelector(".capa-img"), r = th.getBoundingClientRect(), x = Math.min(0.999, Math.max(0, (e.clientX - r.left) / r.width)), i = Math.floor(x * 6);
      if (img && img.dataset.i !== String(i)) { img.dataset.i = String(i); img.src = `/api/projects/${th.dataset.capa}/capa?i=${i}&v=${encodeURIComponent(th.dataset.v)}`; }
      th.classList.add("scrubbing"); const bar = th.querySelector(".scrub i"); if (bar) bar.style.width = (i + 1) / 6 * 100 + "%";
      return;
    }
    const v = th?.querySelector("video");
    if (!v || !v.duration) return;
    const r = th.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    if (!v._scrub) { v._scrub = true; v.addEventListener("seeked", () => { if (v._want != null && Math.abs(v.currentTime - v._want) > 0.05) v.currentTime = v._want; }); }
    seek(v, x * v.duration);
    trechoNoCard(th, getLista().find((q) => q.id === th.closest(".card")?.dataset.id), x * v.duration);
    th.classList.add("scrubbing");
    $(".scrub i", th).style.width = x * 100 + "%";
    $(".scrub-t", th).textContent = `${Math.floor((x * v.duration) / 60)}:${pad(Math.floor((x * v.duration) % 60))} / ${Math.floor(v.duration / 60)}:${pad(Math.floor(v.duration % 60))}`;
  };
  // capa: aparece quando o quadro chega; enquanto não está pronto (503) tenta de novo a cada 5 s
  grid.addEventListener("load", (e) => { if (e.target.classList?.contains("capa-img")) e.target.classList.add("ok"); }, true);
  grid.addEventListener("error", (e) => {
    const img = e.target; if (!img.classList?.contains("capa-img")) return;
    const n = (+img.dataset.t || 0) + 1; if (n > 60) return; img.dataset.t = n;
    setTimeout(() => { if (img.isConnected) { const u = new URL(img.src, location.href); u.searchParams.set("t", n); img.src = u.pathname + u.search; } }, 5000);
  }, true);
  grid.addEventListener("pointerout", (e) => {
    const th = e.target.closest(".thumb"); if (!th || th.contains(e.relatedTarget)) return;
    if (th.classList.contains("capa")) { th.classList.remove("scrubbing"); const img = th.querySelector(".capa-img"); if (img && img.dataset.i !== "1") { img.dataset.i = "1"; img.src = `/api/projects/${th.dataset.capa}/capa?i=1&v=${encodeURIComponent(th.dataset.v)}`; } return; }
    th.classList.remove("scrubbing");
    th.querySelectorAll("video.ctx-t").forEach((c) => { c.hidden = true; });
    const v = th.querySelector("video:not(.ctx-t)"); if (v && v.duration) seek(v, Math.min(1.2, v.duration / 2));
  });
}

async function renderHub(force) {
  clearInterval(esperaHub);
  app.innerHTML = `
    <div class="topo-fixo"><div class="hero"><h1>Vídeo</h1></div>
    <div class="toolbar">
      <input id="q" type="search" placeholder="Buscar projeto…" />
      <div class="seg" role="group" aria-label="Visualização">
        <button data-view="grade" class="ico" title="Grade">${ic("grade")}</button><button data-view="lista" class="ico" title="Lista">${ic("lista")}</button>
      </div>
      <button id="b-atualizar" class="ico" title="Atualizar lista">${ic("atualizar")}</button>
      <span class="hint" id="count" style="margin:0"></span>
      <span class="vez-rap" id="vez-rap"></span>
      <span style="flex:1"></span>
      <button class="ghost" id="b-ocultos" hidden></button>
      <button class="ghost" id="b-lixeira" hidden></button>
      <button class="ghost ico" id="b-pastas" title="Pastas de projetos (onde o EditClau procura)">${ic("pasta")}</button>
      <button class="primary" id="b-importar" title="Escolher uma pasta que já tem o material do vídeo">${rot("novo", "Começar projeto")}</button>
      <button class="ghost ico" id="b-mais-novo" title="Mais formas de criar: projeto do zero, vídeo para revisar ou projeto .zip">${ic("mais")}</button>
    </div></div>
    <div class="area-rola">
    <div id="novas"></div>
    <div class="hub-wrap">
      <div id="grupos"><div class="empty">Procurando projetos…</div></div>
      <aside class="fside" id="filtros"></aside>
    </div></div>`;
  const vista = vistaCards("video", $("#grupos"), app.querySelector(".toolbar .seg"));
  vista(hub.view);
  $("#b-importar").onclick = async () => {
    const p = await escolherCaminho("pasta", "Escolher pasta do projeto");
    if (p) comecarProjetoDireto(p);
  };
  $("#b-mais-novo").onclick = (e) => menuEm(e.currentTarget, menuIcones([
    ["novo", "Projeto do zero", "Cria a pasta e abre a Montagem (HyperFrames)"],
    ["video", "Importar vídeo para revisar", "Export de qualquer programa de edição ou do cliente: revisão por frame, e o Claude põe animações, legendas e textos por cima"],
    ["zip", "Importar projeto compactado (.zip)", "Ex.: projeto enviado por um colega ou por outro computador"],
  ], { novo: "novo", video: "filme", zip: "importar" }), (tipo) => tipo === "novo" ? novoProjetoModal() : importarModal(tipo));
  $("#b-pastas").onclick = () => pastasModal(() => renderHub(true));
  ligarOcultos($("#b-ocultos"), () => ["video"], () => renderHub(true));
  ligarLixeira($("#b-lixeira"), "video", () => renderHub(true));
  mostrarPastasNovas(force);
  let list = [];
  try { list = await api("/api/projects" + (force ? "?atualizar=1" : "")); } catch (e) { $("#grupos").innerHTML = avisoUi("erro", "Não deu para listar os projetos", esc(e.message)); return; }
  if (!list.length) { $("#grupos").innerHTML = vazioUi("filme", "Nenhum projeto ainda", "Comece um projeto ou aponte a pasta onde os seus vídeos ficam.", `<button class="primary bt-m" onclick="document.getElementById('b-importar').click()">Começar projeto</button><button class="bt-m" onclick="document.getElementById('b-pastas').click()">Pastas de projetos</button>`); return; }
  semearVistos(list);
  FILTROS.find((f) => f.key === "pasta").opts = [...new Set(list.map((p) => p.grupo))].map((g) => [g, g.split(" · ").slice(-1)[0]]);
  for (const f of FILTROS) hub.f[f.key] = (hub.f[f.key] || []).filter((v) => f.opts.some((o) => o[0] === v));

  const card = CV.card; // o card de Vídeo é compartilhado com o Início (ver criarCardsVideo)
  const visible = () => {
    const q = hub.q;
    return list.filter((p) => (!q || (p.name + " " + p.rel + " " + p.grupo).toLowerCase().includes(q))
      && FILTROS.every((f) => !hub.f[f.key]?.length || hub.f[f.key].includes(f.of(p))));
  };
  // filtros na lateral: um grupo por categoria, recolhido por padrão (a seta expande); abre sozinho se tiver filtro ativo
  const drawFiltros = () => {
    const any = FILTROS.some((f) => hub.f[f.key]?.length);
    $("#filtros").innerHTML = `<div class="fside-h"><span>Filtros</span>${any ? `<button class="ghost fclear" data-fclear>Limpar</button>` : ""}</div>`
      + FILTROS.map((f) => {
        const sel = hub.f[f.key] || [], open = hub.open?.[f.key] ?? sel.length > 0;
        return `<section class="fgrp ${open ? "open" : ""}">
          <button class="fgrp-h" data-fopen="${f.key}" aria-expanded="${open}"><span class="arw">▸</span>${f.label}${sel.length ? `<span class="fsel">${sel.length}</span>` : ""}</button>
          <div class="fgrp-b">${f.opts.map(([v, l]) => {
            const n = list.filter((p) => f.of(p) === v).length;
            return `<label class="fopt ${n ? "" : "off"}"><input type="checkbox" data-f="${f.key}" data-v="${esc(v)}" ${sel.includes(v) ? "checked" : ""} ${n ? "" : "disabled"}/><span>${esc(l)}</span><span class="n">${n}</span></label>`;
          }).join("")}</div></section>`;
      }).join("");
  };
  const draw = () => {
    const vis = visible(), grupos = {};
    vis.forEach((p) => (grupos[p.grupo] = grupos[p.grupo] || []).push(p));
    document.querySelectorAll(".seg [data-view]").forEach((b) => b.classList.toggle("on", b.dataset.view === hub.view));
    vista(hub.view);
    { // primeiro os que estão em andamento (sua vez antes do Claude), uma divisória e depois os entregues/pausados por pasta
      const and = vis.filter(emAndamentoP).sort((a, b) => ordenaAndamento(a, b, "updated")), ent = vis.filter((p) => !emAndamentoP(p)), gEnt = {};
      ent.forEach((p) => (gEnt[p.grupo] = gEnt[p.grupo] || []).push(p));
      const gcls = `grid ${hub.view === "lista" ? "list" : ""}`;
      $("#grupos").innerHTML = vis.length
        ? (and.length ? `<section class="grp grp-and"><div class="grp-title grp-and-t">Em andamento · ${and.length}</div><div class="${gcls}">${and.map(card).join("")}</div></section>` : "")
          + (and.length && ent.length ? `<div class="divisoria"><span>Entregues e pausados · ${ent.length}</span></div>` : "")
          + Object.entries(gEnt).map(([g, ps]) => `<section class="grp"><div class="grp-title">${esc(g)} · ${ps.length}</div><div class="${gcls}">${ps.map(card).join("")}</div></section>`).join("")
        : vazioBusca("Nenhum projeto com esses filtros", "#q,[data-fclear]", "Tente outro nome ou limpe os filtros.");
    }
    { // atalhos: só o que é meu / o que o Claude está fazendo
      const n = (q) => list.filter((p) => (Array.isArray(q) ? q : [q]).includes(p.vez?.quem)).length, on = (k) => (hub.f.vez || []).join() === k;
      $("#vez-rap").innerHTML = `<button class="vez-btn ${on("voce") ? "on" : ""}" data-vez="voce" title="Só os projetos em que a ação é sua">Sua vez <b>${n("voce")}</b></button><button class="vez-btn ${on("claude,app") ? "on" : ""}" data-vez="claude,app" title="Só os projetos em que o Claude ou o EditClau estão trabalhando">Claude <b>${n(["claude", "app"])}</b></button>`;
    }
    $("#count").textContent = vis.length === list.length ? `${list.length} projeto(s)` : `${vis.length} de ${list.length} projeto(s)`;
  };
  drawFiltros(); draw();
  // card que acabou de ir para o Claude (Montagem → "Abrir no Claude"): rola até ele e pisca
  let destaque = null; try { destaque = sessionStorage.getItem("card-destaque"); sessionStorage.removeItem("card-destaque"); } catch {}
  const cd = destaque && document.querySelector(`#grupos .card[data-id="${CSS.escape(destaque)}"]`);
  if (cd) { cd.scrollIntoView({ block: "center", behavior: "smooth" }); cd.classList.add("destaque"); setTimeout(() => cd.classList.remove("destaque"), 4200); }
  // enquanto algum card aguarda o Claude, confere a lista a cada 8 s: quando a prévia aparece, o card destrava sozinho
  // (o render pelo previa.js também avisa pela barra de trabalhos; isto cobre a prévia gravada por outro caminho)
  const esperando = new Set(list.filter(esperandoClaude).map((p) => p.id));
  if (esperando.size) {
    esperaHub = setInterval(async () => {
      if (document.hidden || !$("#grupos")) return;
      let nova; try { nova = await api("/api/projects"); } catch { return; }
      if (nova.some((p) => esperando.has(p.id) && !esperandoClaude(p))) renderHub(true); // refaz a busca: a pasta pode ter virado projeto
    }, 8000);
    const antes = cleanup; cleanup = () => { clearInterval(esperaHub); antes(); };
  }

  // card do projeto em que o Claude está trabalhando agora: borda pulsando e etiqueta "Claude editando" (uma consulta
  // para todos os cards, a cada 6 s)
  const verClaude = async () => {
    if (document.hidden || !$("#grupos")) return;
    let ativos; try { ativos = await api("/api/claude-ativos", { method: "POST", body: { ids: list.map((p) => p.id) } }); } catch { return; }
    marcarClaudeCards($("#grupos"), ativos);
  };
  verClaude(); const tCl = setInterval(verClaude, 6000);
  { const antes = cleanup; cleanup = () => { clearInterval(tCl); antes(); }; }

  $("#q").oninput = (e) => { hub.q = e.target.value.trim().toLowerCase(); draw(); };
  $("#vez-rap").onclick = (e) => { const b = e.target.closest("[data-vez]"); if (!b) return; const v = b.dataset.vez.split(","); hub.f.vez = (hub.f.vez || []).join() === v.join() ? [] : v; saveHub(); drawFiltros(); draw(); };
  $("#b-atualizar").onclick = () => renderHub(true);
  document.querySelector(".toolbar .seg").onclick = (e) => { const b = e.target.closest("[data-view]"); if (!b) return; hub.view = b.dataset.view; saveHub(); draw(); };
  $("#filtros").onclick = (e) => {
    if (e.target.closest("[data-fclear]")) { hub.f = {}; saveHub(); drawFiltros(); draw(); return; }
    const h = e.target.closest("[data-fopen]"); if (!h) return;
    const sec = h.parentElement, open = !sec.classList.contains("open");
    sec.classList.toggle("open", open); h.setAttribute("aria-expanded", open);
    hub.open = { ...hub.open, [h.dataset.fopen]: open }; saveHub();
  };
  $("#filtros").onchange = (e) => {
    const b = e.target.closest("[data-f]"); if (!b) return;
    const k = b.dataset.f, v = b.dataset.v, cur = hub.f[k] || [];
    hub.f[k] = b.checked ? [...cur, v] : cur.filter((x) => x !== v);
    hub.open = { ...hub.open, [k]: true };
    saveHub(); drawFiltros(); draw();
  };
  ligarCardsVideo($("#grupos"), () => list, () => renderHub(true));
  selecaoLote({ lado: "video", grid: $("#grupos"), antesDe: $("#b-ocultos"), getLista: () => list, recarregar: () => renderHub(true) }); // ações em lote (lote.js)
}

async function openStudio(id, btn) {
  const old = btn.innerHTML; btn.disabled = true; btn.textContent = "Abrindo…";
  try { const r = await api(`/api/projects/${id}/studio`, { method: "POST" }); if (r.url) window.open(r.url, "_blank"); else toast("Não achei o endereço do Studio"); }
  catch (e) { toast("Erro: " + e.message); }
  btn.disabled = false; btn.innerHTML = old;
}

// abre o projeto no app do Claude: a sessão onde ele foi feito (se houver mais de uma, escolhe num menu) ou uma sessão nova na pasta
async function openClaude(id, btn) {
  document.querySelectorAll(".cl-menu").forEach((m) => m.remove());
  const go = async (session) => {
    try { const rc = await api(`/api/projects/${id}/claude`, { method: "POST", body: session ? { session } : {} }); toast(noChat(rc) ? "Conversa do projeto aberta no chat do EditClau" : session ? `Abrindo a sessão no ${nomeMotor()}…` : `Abrindo sessão nova no ${nomeMotor()}…`); }
    catch (e) { if (!avisoSemClaude(e)) toast("Erro: " + e.message); }
  };
  const old = btn.innerHTML; btn.disabled = true; btn.textContent = "Procurando sessões…";
  let list = [];
  try { list = (await api(`/api/projects/${id}/sessions`)).filter((x) => !x.archived); } catch (e) { toast("Erro: " + e.message); }
  btn.disabled = false; btn.innerHTML = old;
  if (list.length === 1) return go(list[0].id);
  const m = document.createElement("div"); m.className = "cl-menu";
  m.innerHTML = (list.length ? `<div class="cl-h">Sessões deste projeto</div>` + list.slice(0, 8).map((s) => `<button data-s="${s.id}"><b>${esc(s.title)}</b><span>${fmtDate(s.updated)}</span></button>`).join("")
    : `<div class="cl-h">Nenhuma sessão do Claude achada para este projeto</div>`) + `<button data-s=""><b>+ Sessão nova nesta pasta</b></button>`;
  document.body.appendChild(m);
  const r = btn.getBoundingClientRect();
  m.style.top = Math.min(r.bottom + 6, window.innerHeight - m.offsetHeight - 8) + "px";
  m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - m.offsetWidth - 8)) + "px";
  const close = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener("pointerdown", close, true); } };
  setTimeout(() => document.addEventListener("pointerdown", close, true));
  m.onclick = (e) => { const b = e.target.closest("[data-s]"); if (!b) return; m.remove(); document.removeEventListener("pointerdown", close, true); go(b.dataset.s); };
}

// sessão do Claude do projeto (15/12/2026): onde = "chat" (chat do EditClau, ao lado da tela) ou "app" (app do Claude);
// sessao = uma sessão da lista; sem ela vale a mais recente do projeto; nova = conversa nova na pasta do projeto
async function irParaSessao(id, onde, sessao = null, nova = false) {
  try {
    if (!nova && !sessao) sessao = (await api(`/api/projects/${id}/sessions`).catch(() => [])).find((x) => !x.archived)?.id || null;
    if (onde === "chat") {
      if (!window.abrirSessaoNoChat) return toast("O chat do EditClau não está disponível nesta tela.");
      await window.abrirSessaoNoChat(sessao, id);
      return toast(sessao ? "Sessão aberta no chat do EditClau" : "Conversa nova aberta no chat do EditClau");
    }
    if (sessao) { try { await api(`/api/chat/sessao/${sessao}/abrir-app`, { method: "POST", body: {} }); return toast("Abrindo a sessão no app do Claude…"); } catch (e) { if (!/não conhece/i.test(e.message)) throw e; return toast("Não consegui abrir esta conversa no app do Claude."); } } // nunca troca a conversa do chat (21/12/2026)
    const rc = await api(`/api/projects/${id}/claude`, { method: "POST", body: { ...(sessao ? { session: sessao } : {}), forcarApp: true } });
    if (!noChat(rc)) toast(sessao ? `Abrindo a sessão no ${nomeMotor()}…` : `Abrindo sessão nova no ${nomeMotor()}…`);
  } catch (e) { if (!avisoSemClaude(e)) toast("Erro: " + e.message); }
}
// janelinha com as sessões do projeto ao passar o mouse no cartão do Claude do menu ⋯: clicar na sessão abre no chat; o ícone abre no app
function subSessoes(menu, id) {
  const dest = menu.querySelector(".cl-dest"); if (!dest) return;
  const dica = dest.querySelector(".cl-tx span"); let lista = null, sub = null;
  const resumo = () => {
    const n = lista.length, t = lista[0]?.title || "";
    dica.textContent = !n ? "Nenhuma sessão ainda: abre uma conversa nova neste chat" : n === 1 ? `Abre “${t}”` : `Abre “${t}” · mais ${n - 1} (passe o mouse)`;
  };
  const pinta = () => {
    if (!sub) return;
    sub.innerHTML = `<div class="cl-h">Sessões deste projeto</div>` + (lista === null ? `<div class="ls-vazio">Procurando sessões…</div>` : lista.length
      ? lista.slice(0, 8).map((x, i) => `<div class="ss-l" data-s="${esc(x.id)}"><button class="ss-ap" data-onde="chat" title="Abrir no chat do EditClau"><b>${esc(x.title || "Sessão sem título")}</b><span>${i === 0 ? "mais recente · " : ""}${fmtDate(x.updated)}</span></button><button class="ss-i" data-onde="app" title="Abrir no app do Claude" aria-label="Abrir no app do Claude">${ic("abrir")}</button></div>`).join("")
      : `<div class="ls-vazio">Nenhuma sessão do Claude achada para este projeto.</div>`)
      + `<div class="ss-novas"><button data-nova="chat">${ic("novo")}<span>Nova no chat</span></button><button data-nova="app">${ic("abrir")}<span>Nova no app</span></button></div>`;
    const r = menu.getBoundingClientRect(), w = sub.offsetWidth + 8;
    sub.style.top = Math.max(0, dest.offsetTop - 6) + "px";
    sub.style.left = (r.left >= w + 8 ? -w : menu.offsetWidth + 8) + "px";
  };
  api(`/api/projects/${id}/sessions`).then((l) => { lista = (l || []).filter((x) => !x.archived); resumo(); pinta(); }).catch(() => { lista = []; resumo(); pinta(); });
  dest.addEventListener("mouseenter", () => {
    if (sub?.isConnected) return;
    menu.querySelector(".cl-sub")?.remove();
    sub = document.createElement("div"); sub.className = "cl-sub cl-sessoes"; menu.appendChild(sub); pinta();
    sub.addEventListener("click", (e) => {
      e.stopPropagation();
      const b = e.target.closest("button"); if (!b) return;
      const sess = b.closest("[data-s]")?.dataset.s;
      menu._fechar?.();
      if (b.dataset.nova) irParaSessao(id, b.dataset.nova, null, true); else if (sess) irParaSessao(id, b.dataset.onde || "chat", sess);
    });
  });
  menu.querySelectorAll("button[data-v]").forEach((b) => { if (!b.closest(".cl-dest")) b.addEventListener("mouseenter", () => { if (sub) { sub.remove(); sub = null; } }); });
}

// linhas do log de um render para mostrar na tela, sem as mensagens técnicas de progresso do HyperFrames (@hf-progress {…}); rodando, elas viram só a porcentagem (22/12/2026)
function linhasDoJob(log) { return (log || "").trim().split(/\r?\n/).filter((l) => l && !/@hf-progress/.test(l)); }
function andamentoDoJob(log) {
  const m = [...(log || "").matchAll(/@hf-progress\s.*?"pct"\s*:\s*(\d+(?:\.\d+)?)/g)].pop();
  return m ? Math.min(100, Math.round(+m[1])) + "%" : (linhasDoJob(log).pop() || "").slice(0, 120);
}
async function startRender(id, jobEl, btn, done) {
  try { await api(`/api/projects/${id}/render`, { method: "POST" }); }
  catch (e) { toast(e.message); return; }
  btn.disabled = true; jobEl.hidden = false; jobEl.textContent = "Renderizando prévia…";
  const t = setInterval(async () => {
    if (document.hidden) return;
    const j = await api(`/api/projects/${id}/job`).catch(() => null); if (!j) return;
    const lines = linhasDoJob(j.log);
    jobEl.innerHTML = j.state === "cancelado" ? "Render cancelado" : simb(j.state === "rodando" ? "Renderizando… " : j.state === "ok" ? "Prévia pronta ✔ " : "Erro no render ✖ ") + esc(j.state === "rodando" ? andamentoDoJob(j.log) : (lines.slice(-1)[0] || "").slice(0, 120));
    if (j.state !== "rodando") { clearInterval(t); btn.disabled = false; if (j.state === "ok") { toast("Prévia renderizada"); done && done(); } }
  }, 2000);
  const prev = cleanup; cleanup = () => { clearInterval(t); prev(); };
}

// ================================================================ REVISÃO
// ---------------------------------------------------------------- fichas do banco na revisão
// Alcance de cada categoria: transição, efeito e layout valem "neste momento" (o frame da nota);
// gancho só na abertura; legenda e paleta valem para o vídeo inteiro.
const ALCANCE = { transicoes: "momento", efeitos: "momento", layouts: "momento", ganchos: "abertura", legendas: "video", paletas: "video" };
const ALCANCE_LBL = { momento: "neste momento", abertura: "abertura", video: "vídeo inteiro" };
let bancoClips = null, bancoReais = {}; // { código: versão } dos clipes em previews/clips (referência) e previews/real (resultado)
const loadFichas = async () => {
  const [B, idx] = await Promise.all([loadCatalogo(), bancoClips ? null : api("/api/banco")]);
  if (idx) { bancoClips = idx.clips || {}; bancoReais = idx.reais || {}; }
  return { B, BY: Object.fromEntries(B.ITEMS.filter((i) => ALCANCE[i.cat]).map((i) => [i.code, i])) };
};
// aviso quando a rodada pede mais do que as regras de combinação do banco
function avisoFichas(codes, BY) {
  const por = (cat) => new Set(codes.filter((c) => BY[c]?.cat === cat)).size;
  const T = por("transicoes"), L = por("legendas"), G = por("ganchos"), P = por("paletas"), w = [];
  if (T > 3) w.push(`${T} transições diferentes (o banco recomenda 2–3 por vídeo)`);
  if (L > 1) w.push(`${L} estilos de legenda (o vídeo usa um só)`);
  if (G > 1) w.push(`${G} ganchos (o vídeo abre com um só)`);
  if (P > 1) w.push(`${P} paletas (uma cor de destaque por vídeo)`);
  return w.length ? "Esta rodada pede " + w.join(" · ") + "." : "";
}
// seletor de fichas: busca, filtro por alcance/categoria, prévia no hover; usadas no projeto aparecem primeiro
async function openFichaPicker(selecionadas, usadas, onOk) {
  let F; try { F = await loadFichas(); } catch (e) { return toast("Banco visual indisponível: " + e.message); }
  const { B, BY } = F, sel = new Set(selecionadas);
  const st = { q: "", cat: "tudo" };
  const cats = B.CATS.filter((c) => ALCANCE[c.key]);
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="in bp">
    <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:10px"><h3 style="margin:0">Inserir do banco visual</h3><button class="ghost" data-x>Fechar</button></div>
    <div class="row bp-bar"><input id="bp-q" type="search" placeholder="Buscar: whip, lower third, karaokê, T50…" />
      <div class="abas bp-tabs"><button data-cat="tudo" class="on">Tudo</button>${cats.map((c) => `<button data-cat="${c.key}">${esc(c.label)}</button>`).join("")}</div></div>
    <div class="bp-list" id="bp-list"></div>
    <div class="row bp-foot"><div class="nf-chips" id="bp-sel"></div><span style="flex:1"></span><button class="primary" data-ok>Inserir na nota</button></div></div>`;
  document.body.appendChild(m);
  const hay = (i) => [i.code, i.name, i.tom, i.cores, i.fontes, (i.bullets || []).join(" ")].join(" ").toLowerCase();
  // mesma ordem do banco: amostras de cor, folha de contato (clipe no hover), quadro do clipe
  const clip = (c) => bancoReais[c] ? `/api/banco/previews/real/${c}.mp4?v=${bancoReais[c]}` : bancoClips[c] ? `/api/banco/previews/clips/${c}.mp4?v=${bancoClips[c]}` : null; // a real (resultado) antes da referência
  const thumb = (i) => i.colors ? `<div class="bv-thumb"><div class="bv-sw">${i.colors.map((c) => `<span style="background:${esc(c)}"></span>`).join("")}</div></div>`
    : i.refs?.[0] ? `<div class="bv-thumb"${clip(i.code) ? ` data-clip="${clip(i.code)}"` : ""}><img src="${prevUrl(i.refs[0])}" loading="lazy" alt=""/></div>`
    : clip(i.code) ? `<div class="bv-thumb" data-clip="${clip(i.code)}"><video src="${clip(i.code)}#t=1.5" muted preload="metadata" loading="lazy"></video></div>`
    : `<div class="bv-thumb"><div class="none">sem prévia</div></div>`;
  const card = (i) => `<button class="bp-card ${sel.has(i.code) ? "on" : ""}" data-code="${i.code}" title="${esc((i.bullets || [])[0] || i.tom || "")}">${thumb(i)}
    <span class="bp-tx"><span class="bp-top"><b>${i.code}</b><span class="chip bp-alc ${ALCANCE[i.cat]}">${ALCANCE_LBL[ALCANCE[i.cat]]}</span>${kitBadge(i.kit)}</span><span class="bp-nm">${esc(i.name)}</span><span class="bp-tom">${esc(i.tom || i.fontes || "")}</span></span></button>`;
  const drawSel = () => {
    $("#bp-sel", m).innerHTML = sel.size ? [...sel].map((c) => `<span class="chip nf ${ALCANCE[BY[c]?.cat] || ""}">${c} · ${esc(BY[c]?.name || "")}<button data-rm="${c}" title="Tirar">${ic("fechar")}</button></span>`).join("") : `<span class="hint" style="margin:0">Clique nas fichas para escolher (pode mais de uma).</span>`;
    $("[data-ok]", m).disabled = !sel.size && !selecionadas.length;
  };
  const draw = () => {
    const ok = (i) => (st.cat === "tudo" || i.cat === st.cat) && (!st.q || st.q.split(/\s+/).every((w) => hay(i).includes(w)));
    const itens = Object.values(BY).filter(ok);
    const ja = usadas.filter((c) => BY[c] && ok(BY[c]));
    let h = ja.length && !st.q ? `<div class="bp-sec">Já usadas neste projeto</div><div class="bp-grid">${[...new Set(ja)].map((c) => card(BY[c])).join("")}</div>` : "";
    for (const a of ["momento", "abertura", "video"]) {
      const g = itens.filter((i) => ALCANCE[i.cat] === a);
      if (g.length) h += `<div class="bp-sec">${a === "momento" ? "Neste momento (frame da nota)" : a === "abertura" ? "Abertura do vídeo" : "Vídeo inteiro"}</div><div class="bp-grid">${g.map(card).join("")}</div>`;
    }
    $("#bp-list", m).innerHTML = h || vazioBusca("Nada encontrado");
  };
  // hover: um vídeo por vez, como no banco
  const stopClip = (th) => { th.classList.remove("playing"); th.querySelector("video.hov")?.remove(); };
  m.addEventListener("pointerover", (e) => {
    const th = e.target.closest(".bv-thumb[data-clip]"); if (!th || th.contains(e.relatedTarget)) return;
    m.querySelectorAll(".bv-thumb.playing").forEach((t) => t !== th && stopClip(t));
    if (th.querySelector("video.hov")) return;
    const v = document.createElement("video"); v.className = "hov"; v.src = th.dataset.clip; v.muted = true; v.loop = true; v.playsInline = true;
    th.appendChild(v); th.classList.add("playing"); v.play().catch(() => {});
  });
  m.addEventListener("pointerout", (e) => { const th = e.target.closest(".bv-thumb[data-clip]"); if (th && !th.contains(e.relatedTarget)) stopClip(th); });
  const fechar = () => { m.remove(); document.removeEventListener("keydown", onEsc, true); };
  const onEsc = (e) => { if (e.key === "Escape") { e.stopPropagation(); fechar(); } };
  document.addEventListener("keydown", onEsc, true);
  m.onclick = (e) => {
    const c = e.target.closest("[data-code]"), rm = e.target.closest("[data-rm]"), tb = e.target.closest("[data-cat]");
    if (c) { sel.has(c.dataset.code) ? sel.delete(c.dataset.code) : sel.add(c.dataset.code); c.classList.toggle("on"); drawSel(); }
    if (rm) { sel.delete(rm.dataset.rm); draw(); drawSel(); }
    if (tb) { st.cat = tb.dataset.cat; m.querySelectorAll("[data-cat]").forEach((b) => b.classList.toggle("on", b === tb)); draw(); }
    if (e.target.closest("[data-ok]")) { onOk([...sel], BY); fechar(); }
    if (e.target.closest("[data-x]") || e.target === m) fechar();
  };
  let qt; $("#bp-q", m).oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { st.q = e.target.value.trim().toLowerCase(); draw(); }, 120); };
  draw(); drawSel(); $("#bp-q", m).focus();
}
const fichaChips = (codes, BY, rm) => (codes || []).map((c) => { const i = BY?.[c], a = ALCANCE[i?.cat]; return `<span class="chip nf ${a || ""}" title="${a ? ALCANCE_LBL[a] : ""}">${c}${i ? " · " + esc(i.name) : ""}${a === "video" ? " (vídeo inteiro)" : a === "abertura" ? " (abertura)" : ""}${rm ? `<button data-${rm}="${c}" title="Tirar">${ic("fechar")}</button>` : ""}</span>`; }).join("");

// ---------------------------------------------------------------- mídias na revisão (b-roll, imagem, som)
// banco de áudio: guarda o caminho original; arquivo do PC: copiado para <projeto>/revisao-midia/
const tipoMidia = (nome) => /\.(mp3|wav|m4a|aac|ogg|flac|aiff?|aifc|opus|wma|amr|ac3|caf|mka)$/i.test(nome) ? "audio" : /\.(jpe?g|png|webp|gif|avif|bmp|tiff?|heic|heif|psd)$/i.test(nome) ? "imagem" : "video";
const ICONE_MIDIA = { audio: ic("audio"), video: ic("play"), imagem: ic("imagem") };
const midiaUrl = (id, m) => m.origem === "banco-audio" ? `/api/audio/file?f=${encodeURIComponent(m.arquivo)}` : mediaUrl(id, m.arquivo);
// cada mídia anexada vira uma miniatura: a imagem, um quadro do vídeo ou a onda do som
const ONDA_MD = `<svg viewBox="0 0 44 20" aria-hidden="true">${[5, 9, 14, 8, 18, 12, 20, 10, 16, 7, 11].map((h, i) => `<rect x="${i * 4}" y="${10 - h / 2}" width="2.4" height="${h}" rx="1.2"/>`).join("")}</svg>`;
const midiaChips = (midias, rm, id) => (midias || []).map((m, k) => {
  const url = esc(midiaUrl(id, m)), trecho = m.entrada != null ? fmtTrecho(m) : "";
  const figura = m.tipo === "imagem" ? `<img class="mdt-m" src="${url}" alt="" loading="lazy" />`
    : m.tipo === "video" ? `<video class="mdt-m" src="${url}#t=0.1" muted playsinline preload="metadata"></video><b class="mdt-play">${ic("play")}</b>`
      : `<i class="mdt-m">${ONDA_MD}</i>`;
  return `<span class="mdt mdt-${m.tipo}" data-md="${k}" title="${esc(m.nome)}${trecho ? " · " + trecho : ""}\n${esc(m.arquivo)}${m.origem === "banco-audio" ? " (banco de áudio)" : ""}${m.fonte ? " · fonte: " + esc(m.fonte) : ""}\nclique para ${m.tipo === "audio" ? "ouvir" : "abrir"}">${figura}<small>${esc(trecho || m.nome)}</small>${rm ? `<button type="button" data-mdrm="${k}" title="Tirar" aria-label="Tirar">${ic("fechar")}</button>` : ""}</span>`;
}).join("");
// trecho marcado de um som (entrada/saída em segundos do arquivo original), ex.: "0:12.4–0:20.0"
function fmtTrecho(m) { const f = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`; return `${f(m.entrada)}–${f(m.saida)}`; }
let somRev = null; // um áudio por vez para ouvir as mídias da revisão
function tocarMidia(id, m, el) {
  if (m.tipo !== "audio") return window.open(midiaUrl(id, m), "_blank");
  const url = midiaUrl(id, m);
  const mesmo = somRev && somRev.dataset.u === url && !somRev.paused;
  somRev?.pause(); document.querySelectorAll(".tocando").forEach((x) => x.classList.remove("tocando"));
  if (mesmo) return;
  somRev = new Audio(url); somRev.dataset.u = url; el?.classList.add("tocando");
  const parar = () => { somRev.pause(); el?.classList.remove("tocando"); };
  if (m.entrada != null) { // som com trecho marcado: toca só da entrada até a saída
    const s = somRev; s.addEventListener("loadedmetadata", () => { s.currentTime = m.entrada; s.play().catch(() => {}); }, { once: true });
    s.addEventListener("timeupdate", () => { if (m.saida != null && s.currentTime >= m.saida) parar(); });
  } else somRev.play().catch(() => {});
  somRev.onended = () => el?.classList.remove("tocando");
}
async function enviarMidia(id, file) {
  const r = await fetch(`/api/projects/${id}/midia?nome=${encodeURIComponent(file.name)}`, { method: "POST", body: file });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || "não consegui copiar o arquivo");
  return { tipo: tipoMidia(file.name), arquivo: j.arquivo, nome: file.name.replace(/\.[^.]+$/, ""), origem: "pc" };
}
// bancos online gratuitos: abrem no navegador já com a busca; o arquivo baixado é arrastado de volta para a nota.
// Mixkit e Freesound buscam melhor em inglês; Pexels e Pixabay aceitam português.
const slug = (q) => q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const BANCOS_ONLINE = [
  { grupo: "Imagem e vídeo", itens: [
    { nome: "Pexels · vídeos", url: (q) => `https://www.pexels.com/search/videos/${encodeURIComponent(q)}/` },
    { nome: "Pexels · fotos", url: (q) => `https://www.pexels.com/search/${encodeURIComponent(q)}/` },
    { nome: "Pixabay · vídeos", url: (q) => `https://pixabay.com/videos/search/${encodeURIComponent(q)}/` },
    { nome: "Pixabay · imagens", url: (q) => `https://pixabay.com/images/search/${encodeURIComponent(q)}/` },
    { nome: "Unsplash · fotos", url: (q) => `https://unsplash.com/s/photos/${slug(q)}` },
    { nome: "Mixkit · vídeos", url: (q) => `https://mixkit.co/free-stock-video/${slug(q)}/`, dica: "busca em inglês" },
  ] },
  { grupo: "Áudio", itens: [
    { nome: "Pixabay · efeitos", url: (q) => `https://pixabay.com/sound-effects/search/${encodeURIComponent(q)}/` },
    { nome: "Pixabay · música", url: (q) => `https://pixabay.com/music/search/${encodeURIComponent(q)}/` },
    { nome: "Freesound · efeitos", url: (q) => `https://freesound.org/search/?q=${encodeURIComponent(q)}`, dica: "licença varia por arquivo" },
    { nome: "Mixkit · efeitos", url: (q) => `https://mixkit.co/free-sound-effects/${slug(q)}/`, dica: "busca em inglês" },
    { nome: "Mixkit · música", url: (q) => `https://mixkit.co/free-stock-music/tag/${slug(q)}/`, dica: "busca em inglês" },
    { nome: "YouTube · Biblioteca de áudio", url: () => "https://www.youtube.com/audiolibrary", dica: "abre sem busca; precisa entrar na conta" },
  ] },
];
// seletor: aba Banco de áudio (busca, favoritos primeiro, ouvir) e aba Arquivo do PC (escolher ou arrastar)
function openMidiaPicker(id, onAdd) {
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="in bp mp">
    <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:10px"><h3 style="margin:0">Inserir mídia na nota</h3><button class="primary" data-x>Pronto</button></div>
    <div class="abas bp-tabs" style="margin-bottom:10px"><button data-aba="audio" class="on">Banco de áudio</button><button data-aba="pc">Arquivo do PC</button><button data-aba="online">Bancos online</button></div>
    <div data-p="audio" class="mp-pane"><div class="row bp-bar"><input id="mp-q" type="search" placeholder="Buscar: whoosh, impacto, trilha, riser…" /><label class="vscale">Ordenar <select id="mp-sort"><option value="nome">Nome</option><option value="dur">Duração</option><option value="rec">Mais recentes</option><option value="pasta">Pasta</option></select></label><span class="hint" id="mp-count" style="margin:0"></span></div>
      <div class="mp-aud"><div class="bp-list" id="mp-list"><div class="empty">Carregando o banco de áudio…</div></div><aside class="fside mp-fside" id="mp-filtros"></aside></div>
      <div class="mp-player" id="mp-player" hidden>
        <button class="primary ico" id="mpp-play" title="Play / pause">${ic("play")}</button>
        <div class="mpp-info"><b id="mpp-nm"></b><span id="mpp-t">0:00 / 0:00</span></div>
        <div class="mpp-wave" id="mpp-wave" title="Clique ou arraste para pôr a agulha naquele ponto"><canvas></canvas><i class="mpp-sel" id="mpp-sel"></i><i class="mpp-prog" id="mpp-prog"></i></div>
        <div class="mpp-marcas">
          <button id="mpp-in" title="Marcar a entrada no ponto em que o áudio está (tecla I)">Entrada <b id="mpp-in-t">—</b></button>
          <button id="mpp-out" title="Marcar a saída no ponto em que o áudio está (tecla O)">Saída <b id="mpp-out-t">—</b></button>
          <button class="ghost ico" id="mpp-limpar" title="Limpar entrada e saída" hidden>${ic("fechar")}</button>
          <span class="hint" id="mpp-dica" style="margin:0">Marque entrada e saída para o Claude usar só esse trecho.</span>
          <span style="flex:1"></span>
          <button class="ghost" id="mpp-cancelar" title="Parar o áudio e fechar esta janela">Cancelar</button>
          <button class="primary" id="mpp-usar">Usar inteiro</button>
        </div>
      </div></div>
    <div data-p="pc" class="mp-pane" hidden><label class="mp-drop" id="mp-drop"><input type="file" id="mp-file" multiple accept="video/*,image/*,audio/*" hidden/>
      <b>Arraste os arquivos aqui ou clique para escolher</b><span>b-roll, imagem ou efeito sonoro · o EditClau copia para a pasta <code>revisao-midia/</code> do projeto</span></label><div class="mp-status" id="mp-st"></div><div class="mp-thumbs" id="mp-thumbs"></div></div>
    <div data-p="online" class="mp-pane" hidden>
      <div class="row bp-bar"><input id="mo-q" type="search" placeholder="O que procurar: pôr do sol, cidade à noite, whoosh, piano calmo…" /></div>
      ${BANCOS_ONLINE.map((g, gi) => `<div class="bp-sec">${g.grupo}</div><div class="mo-grid">${g.itens.map((b, bi) => `<button class="mo-b" data-ob="${gi}.${bi}"><b>${esc(b.nome)}</b>${b.dica ? `<span>${esc(b.dica)}</span>` : ""}</button>`).join("")}</div>`).join("")}
      <label class="mp-drop mo-drop" id="mo-drop"><input type="file" id="mo-file" multiple accept="video/*,image/*,audio/*" hidden/>
        <b id="mo-dt">Baixou? Arraste o arquivo aqui</b><span>vai para <code>revisao-midia/</code> do projeto, com o site de origem anotado na nota (confira a licença lá)</span></label>
      <div class="mp-status" id="mo-st"></div><div class="mp-thumbs" id="mo-thumbs"></div></div>
    <div class="row bp-foot"><span class="hint" style="margin:0" id="mp-n">Nada adicionado ainda. Escreva na nota onde e por quanto tempo usar.</span></div></div>`;
  document.body.appendChild(m);
  let n = 0;
  const add = (md) => { onAdd(md); n++; $("#mp-n", m).textContent = `${n} mídia(s) adicionada(s) à nota.`; };
  let lista = [], pls = [];
  // mesmos filtros do Banco de áudio da página inicial: favoritos, playlists, origem, pastas (árvore) e formato
  const st = { q: "", fav: false, sort: "nome", pl: null, f: { origem: [], ext: [] }, pasta: [], open: {}, tOpen: {} };
  const FA = [{ key: "origem", label: "Origem", of: (a) => a.root }, { key: "ext", label: "Formato", of: (a) => a.ext, lab: (v) => v.toUpperCase() }];
  let nos = new Map(), topo = [];
  const montarArvore = () => {
    nos = new Map();
    for (const a of lista) {
      const partes = a.pasta.split(" › ");
      partes.forEach((p, i) => {
        const key = partes.slice(0, i + 1).join(" › ");
        if (!nos.has(key)) { nos.set(key, { key, label: p, n: 0, filhos: new Set() }); if (i) nos.get(partes.slice(0, i).join(" › ")).filhos.add(key); }
        nos.get(key).n++;
      });
    }
    topo = [...nos.values()].filter((n) => !n.key.includes(" › "));
    FA.forEach((f) => { f.opts = [...new Set(lista.map(f.of))].sort((a, b) => a.localeCompare(b, "pt")); });
  };
  const drawFiltros = () => {
    const box = $("#mp-filtros", m), sc = box.scrollTop;
    const any = st.fav || st.pl || st.pasta.length || FA.some((f) => st.f[f.key].length);
    const grupo = (f) => {
      const sel = st.f[f.key], open = st.open[f.key] ?? sel.length > 0;
      return `<section class="fgrp ${open ? "open" : ""}"><button class="fgrp-h" data-fopen="${f.key}"><span class="arw">▸</span>${f.label}${sel.length ? `<span class="fsel">${sel.length}</span>` : ""}</button>
        <div class="fgrp-b">${f.opts.map((v) => `<label class="fopt" title="${esc(v)}"><input type="checkbox" data-f="${f.key}" data-v="${esc(v)}" ${sel.includes(v) ? "checked" : ""}/><span>${esc(f.lab ? f.lab(v) : v)}</span><span class="n">${lista.filter((a) => f.of(a) === v).length}</span></label>`).join("")}</div></section>`;
    };
    const openP = st.open.pasta ?? true;
    const raizes = (topo.length === 1 ? [...topo[0].filhos].map((k) => nos.get(k)) : topo).filter((n) => !st.f.origem.length || st.f.origem.includes(n.key.split(" › ")[0]));
    const no = (n, d) => {
      const filhos = [...n.filhos].map((k) => nos.get(k)).sort((a, b) => a.label.localeCompare(b.label, "pt", { numeric: true })), aberto = !!st.tOpen[n.key];
      const marcado = st.pasta.includes(n.key), herdado = !marcado && st.pasta.some((s) => naPasta(n.key, s));
      return `<div class="tno" style="--d:${d}">${filhos.length ? `<button class="tarw ${aberto ? "on" : ""}" data-topen="${esc(n.key)}">▸</button>` : `<span class="tarw"></span>`}<label class="fopt" title="${esc(n.key)}"><input type="checkbox" data-pasta="${esc(n.key)}" ${marcado || herdado ? "checked" : ""} ${herdado ? "disabled" : ""}/><span>${esc(n.label)}</span><span class="n">${n.n}</span></label></div>`
        + (aberto ? filhos.map((x) => no(x, d + 1)).join("") : "");
    };
    box.innerHTML = `<div class="fside-h"><span>Filtros</span>${any ? `<button class="ghost fclear" data-fclear>Limpar</button>` : ""}</div>
      <label class="fopt fav"><input type="checkbox" id="mp-afav" ${st.fav ? "checked" : ""}/><span>${ic("estrelacheia")} Só favoritos</span><span class="n">${lista.filter((a) => a.fav).length}</span></label>
      ${pls.length ? `<section class="fgrp ${st.open.pl ?? true ? "open" : ""}"><button class="fgrp-h" data-fopen="pl"><span class="arw">▸</span>Playlists${st.pl ? `<span class="fsel">1</span>` : ""}</button><div class="fgrp-b">
        <label class="fopt"><input type="radio" name="mpl" data-plf="" ${!st.pl ? "checked" : ""}/><span>Todas as faixas</span></label>${pls.map((p) => `<label class="fopt" title="${esc(p.nome)}"><input type="radio" name="mpl" data-plf="${p.id}" ${st.pl === p.id ? "checked" : ""}/><span>${esc(p.nome)}</span><span class="n">${p.itens.length}</span></label>`).join("")}</div></section>` : ""}
      ${topo.length > 1 ? grupo(FA[0]) : ""}
      <section class="fgrp ${openP ? "open" : ""}"><button class="fgrp-h" data-fopen="pasta"><span class="arw">▸</span>Pastas${st.pasta.length ? `<span class="fsel">${st.pasta.length}</span>` : ""}</button>
        <div class="fgrp-b tree">${raizes.sort((a, b) => a.label.localeCompare(b.label, "pt", { numeric: true })).map((n) => no(n, 0)).join("")}</div></section>
      ${grupo(FA[1])}`;
    box.scrollTop = sc;
  };
  const drawAudio = () => {
    const plItens = st.pl ? new Set(pls.find((p) => p.id === st.pl)?.itens || []) : null;
    const words = st.q.split(/\s+/).filter(Boolean);
    const ok = (a) => (!st.fav || a.fav) && (!plItens || plItens.has(a.f)) && FA.every((f) => !st.f[f.key].length || st.f[f.key].includes(f.of(a)))
      && (!st.pasta.length || st.pasta.some((s) => naPasta(a.pasta, s))) && words.every((w) => (a.name + " " + a.cat + " " + a.sub + " " + a.root).toLowerCase().includes(w));
    const cmp = { nome: (a, b) => (b.fav - a.fav) || a.name.localeCompare(b.name, "pt"), dur: (a, b) => (a.dur ?? 1e9) - (b.dur ?? 1e9), rec: (a, b) => b.mtime - a.mtime, pasta: (a, b) => (a.root + a.cat + a.sub + a.name).localeCompare(b.root + b.cat + b.sub + b.name, "pt") }[st.sort];
    const todos = lista.filter(ok), itens = todos.sort(cmp).slice(0, 200);
    $("#mp-count", m).textContent = todos.length === lista.length ? `${lista.length} áudio(s)` : `${todos.length} de ${lista.length} áudio(s)`;
    $("#mp-list", m).innerHTML = itens.length ? itens.map((a) => `<div class="mp-row ${atual?.f === a.f ? "tocando" : ""}" data-f="${esc(a.f)}"><button class="mp-play ico" data-ouvir title="Ouvir">${ic(atual?.f === a.f && !pa.paused ? "pause" : "play")}</button>
      <span class="mp-nm">${a.fav ? ic("estrelacheia") + " " : ""}${esc(a.name)}</span><span class="mp-cat">${esc([a.cat, a.sub].filter((x) => x && x !== "(raiz)").join(" / ") || a.root)}</span><span class="mp-dur">${a.dur ? fmtDur(a.dur) : ""}</span>
      <button data-usar>Usar</button></div>`).join("") + (todos.length > 200 ? `<div class="hint">Mostrando 200 de ${todos.length}; refine a busca.</div>` : "") : vazioBusca("Nada encontrado");
  };
  // ---- reprodutor único embaixo da lista (play da linha ou clique na onda), com entrada e saída do trecho a usar
  const pa = new Audio(); let atual = null, picosAtual = null, ent = null, sai = null;
  const fmtS = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
  const trechoTxt = (md) => md.entrada != null ? ` · ${fmtS(md.entrada)}–${fmtS(md.saida)}` : "";
  const durAtual = () => pa.duration || atual?.dur || 0;
  const pintarOnda = () => {
    const cv = $("#mpp-wave canvas", m); if (!cv) return;
    const dpr = (window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
    cv.width = w * dpr; cv.height = h * dpr; const g = cv.getContext("2d"); g.scale(dpr, dpr);
    if (!picosAtual?.length) { g.fillStyle = "rgba(142,154,198,.35)"; g.fillRect(0, h / 2, w, 1); return; }
    const d = durAtual(), a = d && ent != null ? ent / d : null, b = d && sai != null ? sai / d : null;
    maOnda(g, picosAtual, w, h, { dpr, ativo: a != null || b != null ? [(a ?? 0) * w, (b ?? 1) * w] : null }); // o trecho marcado fica aceso, o resto apagado
  };
  const marcas = () => {
    const d = durAtual(), sel = $("#mpp-sel", m), tem = ent != null || sai != null;
    $("#mpp-in-t", m).textContent = ent != null ? fmtS(ent) : "—"; $("#mpp-out-t", m).textContent = sai != null ? fmtS(sai) : "—";
    $("#mpp-in", m).classList.toggle("on", ent != null); $("#mpp-out", m).classList.toggle("on", sai != null);
    $("#mpp-limpar", m).hidden = !tem; $("#mpp-dica", m).hidden = tem;
    $("#mpp-usar", m).textContent = tem ? `Usar trecho (${fmtS(ent ?? 0)}–${fmtS(sai ?? d)})` : "Usar inteiro";
    if (tem && d) { const a = (ent ?? 0) / d, b = (sai ?? d) / d; sel.style.left = a * 100 + "%"; sel.style.width = Math.max(0, b - a) * 100 + "%"; sel.hidden = false; } else sel.hidden = true;
    pintarOnda();
  };
  const sincronizar = () => {
    m.querySelectorAll(".mp-row").forEach((r) => {
      const on = atual && r.dataset.f === atual.f; r.classList.toggle("tocando", !!on);
      const b = $(".mp-play", r); if (b) b.innerHTML = ic(on && !pa.paused ? "pause" : "play");
    });
    $("#mpp-play", m).innerHTML = ic(pa.paused ? "play" : "pause");
  };
  const tique = () => {
    const d = durAtual(); $("#mpp-t", m).textContent = `${fmtDur(pa.currentTime)} / ${fmtDur(d)}`;
    $("#mpp-prog", m).style.width = d ? (pa.currentTime / d) * 100 + "%" : "0";
  };
  const tocar = (a, at) => {
    if (atual?.f !== a.f) {
      atual = a; ent = sai = null; picosAtual = null; pa.src = audioUrl(a.f);
      $("#mp-player", m).hidden = false; $("#mpp-nm", m).textContent = a.name; $("#mpp-nm", m).title = a.f; marcas();
      api(`/api/audio/info?f=${encodeURIComponent(a.f)}`).then((i) => { if (atual?.f !== a.f) return; picosAtual = i.peaks || []; if (i.dur) a.dur = i.dur; marcas(); }).catch(() => {});
    }
    if (at != null) { const ir = () => { pa.currentTime = at * (pa.duration || 0); tique(); }; pa.readyState >= 1 ? ir() : pa.addEventListener("loadedmetadata", ir, { once: true }); }
    pa.play().catch(() => {}); sincronizar();
  };
  pa.addEventListener("timeupdate", tique); pa.addEventListener("loadedmetadata", () => { tique(); marcas(); });
  ["play", "pause", "ended"].forEach((ev) => pa.addEventListener(ev, sincronizar));
  $("#mpp-play", m).onclick = () => atual && (pa.paused ? pa.play().catch(() => {}) : pa.pause());
  const posX = (el, e) => { const r = el.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); };
  $("#mpp-wave", m).addEventListener("pointerdown", (e) => {
    if (!atual || e.button !== 0) return; const w = e.currentTarget;
    e.preventDefault(); w.setPointerCapture(e.pointerId);
    // clique só posiciona a agulha; arrastar faz "scrub": o som sai na velocidade do deslize (como num editor)
    const tocava = !pa.paused; let ultX = null, ultT = 0, parado = null, arrastou = false;
    const ir = (ev) => { if (pa.duration) { pa.currentTime = posX(w, ev) * pa.duration; tique(); } };
    ir(e); ultX = posX(w, e); ultT = performance.now();
    const mover = (ev) => {
      if (!pa.duration) return;
      const x = posX(w, ev), t = performance.now();
      if (!arrastou && Math.abs(ev.clientX - e.clientX) < 4) return; // tremidinha do clique não é arrasto: não toca
      if (x === ultX) return;
      arrastou = true; ultX = x; ultT = t;
      ir(ev);
      // sem mudar velocidade nem tom (20/11/2026): toca pedacinhos em 1× a partir de onde a agulha está
      if (pa.playbackRate !== 1) pa.playbackRate = 1;
      if (pa.paused) pa.play().catch(() => {});
      clearTimeout(parado); parado = setTimeout(() => { if (!tocava) pa.pause(); }, 90); // parou de mexer: o som para
    };
    const soltar = () => {
      w.removeEventListener("pointermove", mover); clearTimeout(parado);
      if (arrastou && !tocava) pa.pause(); else if (tocava && pa.paused) pa.play().catch(() => {});
    };
    w.addEventListener("pointermove", mover); w.addEventListener("pointerup", soltar, { once: true }); w.addEventListener("pointercancel", soltar, { once: true });
  });
  const arred = (s) => Math.round(s * 10) / 10;
  const marcarEnt = () => { if (!atual) return; ent = arred(pa.currentTime); if (sai != null && sai <= ent) sai = null; marcas(); };
  const marcarSai = () => { if (!atual) return; sai = arred(pa.currentTime); if (ent != null && ent >= sai) ent = null; marcas(); };
  $("#mpp-in", m).onclick = marcarEnt; $("#mpp-out", m).onclick = marcarSai;
  $("#mpp-limpar", m).onclick = () => { ent = sai = null; marcas(); };
  $("#mpp-cancelar", m).onclick = () => { pa.pause(); fechar(); }; // cancela: para o áudio e fecha a janela (o que já foi para a nota fica)
  // o áudio vai para a nota com o trecho marcado (entrada/saída em segundos do arquivo original), se houver
  const mdAudio = (a) => {
    const md = { tipo: "audio", arquivo: a.f, nome: a.name, origem: "banco-audio" };
    if (atual?.f === a.f && (ent != null || sai != null)) { md.entrada = ent ?? 0; md.saida = sai ?? arred(durAtual()); }
    return md;
  };
  $("#mpp-usar", m).onclick = (e) => { if (!atual) return; const md = mdAudio(atual); add(md); e.currentTarget.innerHTML = simb("✓ Adicionado") + trechoTxt(md); };
  // Espaço toca/pausa o reprodutor (não o vídeo da revisão por trás); I e O marcam entrada e saída. Fora dos campos de texto.
  // Escuta no window, fase de captura: chega antes dos atalhos da revisão e os segura enquanto a janela está aberta.
  const onTecla = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input, textarea, select")) return;
    const k = e.key.toLowerCase();
    if (k === " " || e.code === "Space") { e.preventDefault(); e.stopPropagation(); if (atual) pa.paused ? pa.play().catch(() => {}) : pa.pause(); }
    else if (k === "i" && atual) { e.preventDefault(); e.stopPropagation(); marcarEnt(); }
    else if (k === "o" && atual) { e.preventDefault(); e.stopPropagation(); marcarSai(); }
  };
  window.addEventListener("keydown", onTecla, true);
  new ResizeObserver(() => pintarOnda()).observe($("#mpp-wave", m));
  api("/api/audio").then((j) => { lista = j.list || []; pls = j.playlists || []; lista.forEach((a) => (a.pasta = pastaDe(a))); montarArvore(); drawFiltros(); drawAudio(); }).catch((e) => ($("#mp-list", m).innerHTML = avisoUi("erro", "Banco de áudio indisponível", esc(e.message))));
  let qt; $("#mp-q", m).oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { st.q = e.target.value.trim().toLowerCase(); drawAudio(); }, 120); };
  $("#mp-sort", m).onchange = (e) => { st.sort = e.target.value; drawAudio(); };
  const refiltrar = () => { drawFiltros(); drawAudio(); };
  m.addEventListener("change", (e) => {
    const t = e.target; if (!t.closest("#mp-filtros")) return;
    if (t.id === "mp-afav") st.fav = t.checked;
    else if (t.dataset.f) { const a = st.f[t.dataset.f], v = t.dataset.v; st.f[t.dataset.f] = t.checked ? [...a, v] : a.filter((x) => x !== v); }
    else if (t.dataset.pasta) st.pasta = t.checked ? [...st.pasta, t.dataset.pasta] : st.pasta.filter((x) => x !== t.dataset.pasta);
    else if (t.dataset.plf !== undefined) st.pl = t.dataset.plf || null;
    else return;
    refiltrar();
  });
  m.addEventListener("click", (e) => {
    const fo = e.target.closest("[data-fopen]"), to = e.target.closest("[data-topen]");
    if (fo) { const k = fo.dataset.fopen, atual = st.open[k] ?? (k === "pasta" || k === "pl" ? true : st.f[k]?.length > 0); st.open[k] = !atual; drawFiltros(); }
    else if (to) { st.tOpen[to.dataset.topen] = !st.tOpen[to.dataset.topen]; drawFiltros(); }
    else if (e.target.closest("[data-fclear]")) { Object.assign(st, { fav: false, pl: null, pasta: [], f: { origem: [], ext: [] } }); refiltrar(); }
  });
  m.addEventListener("click", (e) => { if (e.target.closest('[data-aba="online"]') && !$("#mo-q", m).value) $("#mo-q", m).value = $("#mp-q", m).value; });
  // Miniatura do que acabou de ser copiado: imagem/vídeo mostram o arquivo real; áudio fica só com o ícone.
  const thumbHtml = (md) => md.tipo === "imagem" ? `<div class="mp-thumb" title="${esc(md.nome)}"><img src="${mediaUrl(id, md.arquivo)}" alt=""/></div>`
    : md.tipo === "video" ? `<div class="mp-thumb" title="${esc(md.nome)}"><video src="${mediaUrl(id, md.arquivo)}" muted preload="metadata"></video></div>`
    : `<div class="mp-thumb mp-thumb-audio" title="${esc(md.nome)}"><span>${ICONE_MIDIA[md.tipo] || "•"}</span></div>`;
  const subir = async (files) => {
    for (const f of files) {
      $("#mp-st", m).textContent = `Copiando ${f.name}…`;
      try { const md = await enviarMidia(id, f); add(md); $("#mp-st", m).innerHTML = simb(esc(`${f.name} copiado ✔`)); $("#mp-thumbs", m).insertAdjacentHTML("beforeend", thumbHtml(md)); }
      catch (e) { $("#mp-st", m).textContent = `${f.name}: ${e.message}`; }
    }
  };
  $("#mp-file", m).onchange = (e) => { subir([...e.target.files]); e.target.value = ""; };
  let fonte = null; // último banco online aberto: vira a "fonte" do que for arrastado na aba
  const subirOnline = async (files) => {
    for (const f of files) {
      $("#mo-st", m).textContent = `Copiando ${f.name}…`;
      try { const md = await enviarMidia(id, f); if (fonte) md.fonte = fonte; add(md); $("#mo-st", m).innerHTML = simb(esc(`${f.name} copiado ✔${fonte ? " · fonte: " + fonte : ""}`)); $("#mo-thumbs", m).insertAdjacentHTML("beforeend", thumbHtml(md)); }
      catch (e) { $("#mo-st", m).textContent = `${f.name}: ${e.message}`; }
    }
  };
  $("#mo-file", m).onchange = (e) => { subirOnline([...e.target.files]); e.target.value = ""; };
  const odrop = $("#mo-drop", m);
  odrop.ondragover = (e) => { e.preventDefault(); odrop.classList.add("on"); };
  odrop.ondragleave = () => odrop.classList.remove("on");
  odrop.ondrop = (e) => { e.preventDefault(); odrop.classList.remove("on"); subirOnline([...e.dataTransfer.files]); };
  const drop = $("#mp-drop", m);
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("on"); };
  drop.ondragleave = () => drop.classList.remove("on");
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("on"); subir([...e.dataTransfer.files]); };
  const fechar = () => { somRev?.pause(); pa.pause(); m.remove(); document.removeEventListener("keydown", onEsc, true); window.removeEventListener("keydown", onTecla, true); };
  const onEsc = (e) => { if (e.key === "Escape") { e.stopPropagation(); fechar(); } };
  document.addEventListener("keydown", onEsc, true);
  m.onclick = (e) => {
    const aba = e.target.closest("[data-aba]");
    if (aba) { m.querySelectorAll("[data-aba]").forEach((b) => b.classList.toggle("on", b === aba)); m.querySelectorAll("[data-p]").forEach((p) => (p.hidden = p.dataset.p !== aba.dataset.aba)); }
    const ob = e.target.closest("[data-ob]");
    if (ob) {
      const [gi, bi] = ob.dataset.ob.split(".").map(Number), b = BANCOS_ONLINE[gi].itens[bi];
      const q = ($("#mo-q", m).value || $("#mp-q", m).value || "").trim();
      window.open(b.url(q), "_blank", "noopener");
      fonte = b.nome.split(" · ")[0]; $("#mo-dt", m).textContent = `Baixou do ${fonte}? Arraste o arquivo aqui`;
    }
    const row = e.target.closest(".mp-row"), a = row && lista.find((x) => x.f === row.dataset.f);
    // play da linha ou clique em qualquer parte da linha (fora do Usar): toca / pausa esse áudio
    if (a && (e.target.closest("[data-ouvir]") || !e.target.closest("button"))) { if (atual?.f === a.f && !pa.paused) pa.pause(); else tocar(a); }
    if (a && e.target.closest("[data-usar]")) { const md = mdAudio(a); add(md); e.target.closest("[data-usar]").innerHTML = simb(md.entrada != null ? "✓ Trecho" : "✓ Adicionado"); }
    if (e.target.closest("[data-x]") || e.target === m) fechar();
  };
  $("#mp-q", m).focus();
}


async function renderReview(id, params = new URLSearchParams()) {
  app.innerHTML = `<div class="empty">Carregando…</div>`;
  let proj, rev;
  try { [proj, rev] = await Promise.all([api(`/api/projects/${id}`), api(`/api/projects/${id}/review`)]); }
  catch (e) { app.innerHTML = avisoUi("erro", "Não deu para abrir esta tela", esc(e.message)); return; }
  rev.rodadas = rev.rodadas || [];
  let rodada = rev.rodadas[rev.rodadas.length - 1] || null;
  // rodada nova? (avisa ao lado do seletor de rodada enquanto esta tela não foi aberta); abrir já conta como vista
  const revChaveUlt = rodada ? rodada.id + ":" + rodada.status : null;
  const revRodadaNova = !!revChaveUlt && revChaveUlt !== (vistos[id] || {}).rev;
  marcarVisto(id, { sig: proj.sig, rev: revChaveUlt });
  lembrarRecente(id, proj.name, "p");
  const temVideo = (rel) => proj.videos.some((v) => v.rel === rel);
  let videoRel = (temVideo(rodada?.video) && rodada.video) || proj.videos.find((v) => v.playable)?.rel || null;
  // "assinatura" das prévias: muda quando um render novo substitui a prévia
  const assinaturaVideos = () => proj.videos.map((v) => v.rel + "@" + Math.round(v.mtime)).join("|");
  let videosVistos = assinaturaVideos();
  let fps = rev.fps || 30, duration = 0, selNote = null;
  // fichas do banco escolhidas para a próxima nota; BY = catálogo por código (carrega em segundo plano)
  let nfichas = [], BY = null;
  let nmidias = []; // mídias da próxima nota (b-roll, imagem, som)
  // trecho isolado (ver "trecho isolado" mais abaixo): marcação I/O, se esta página é de um trecho, modo "No contexto"
  const trechoSel = { ini: null, fim: null };
  const ehTrecho = !!proj.trecho;
  const trechosDe = () => (ehTrecho ? [] : proj.trechos || []);
  let ctx = null; // { t, v: <video> do trecho, tocando }
  let latVivo = (() => { try { const x = +localStorage.getItem("editclau.latVivo"); return x > 0 && x < 3 ? x : 0.5; } catch { return 0.5; } })(); // segundos que o ao vivo leva para arrancar depois de um play (medido a cada troca de trecho)
  let finalizando = false; // Finalizar em andamento: o botão fica travado mesmo que a lista de notas redesenhe
  const drawNm = () => { if ($("#nmidias")) $("#nmidias").innerHTML = midiaChips(nmidias, true, id); };
  loadFichas().then((F) => { BY = F.BY; if ($("#notes")) renderNotes(); }).catch(() => {});
  const usadasNoProjeto = () => rev.rodadas.flatMap((r) => r.notas.flatMap((n) => n.fichas || []));
  function drawNf() {
    if (!$("#nfichas")) return; // saiu da tela antes do catálogo carregar
    $("#nfichas").innerHTML = fichaChips(nfichas, BY, "nfrm");
    const pend = rodada?.status === "aberta" ? rodada.notas.filter((n) => n.status !== "feito").flatMap((n) => n.fichas || []) : [];
    const av = BY ? avisoFichas([...pend, ...nfichas], BY) : "";
    $("#nf-aviso").hidden = !av; $("#nf-aviso").innerHTML = av ? avisoUi("", "", esc(av)) : "";
  }

  // grava o REVISAO.json. Nunca falha em silêncio: avisa por toast e, no conflito (o Claude gravou uma nota enquanto
  // você mexia, HTTP 409), mescla — parte da versão do disco (preserva o que o Claude marcou/respondeu) e traz de
  // volta as rodadas/notas novas que você criou e ainda não tinham sido gravadas — e tenta salvar de novo.
  // base = as rodadas como estão gravadas no disco (última leitura ou última gravação aceita): é com ela que a junção
  // descobre o que o editor mudou aqui (21/12/2026: antes a junção só guardava notas novas, e nota apagada ou movida
  // voltava quando o Claude gravava no meio, ou quando duas gravações se cruzavam)
  let baseRev = JSON.stringify(rev.rodadas || []);
  const gravarRevisao = async () => { const enviado = JSON.stringify(rev.rodadas || []); const r = await api(`/api/projects/${id}/review`, { method: "PUT", body: rev }); if (r?.atualizado) rev.atualizado = r.atualizado; baseRev = enviado; };
  // junção em 3 pontas, campo por campo: o que mudou aqui (contra a base) vale; o resto fica como o Claude gravou
  const juntarRevisao = (atual) => {
    const base = JSON.parse(baseRev), J = (v) => JSON.stringify(v ?? null), porId = (l) => new Map((l || []).map((x) => [x.id, x]));
    const campos = (aqui, antes, disco, pular) => { for (const k of new Set([...Object.keys(aqui), ...Object.keys(antes || {})])) if (k !== pular && J(aqui[k]) !== J(antes?.[k])) { if (k in aqui) disco[k] = aqui[k]; else delete disco[k]; } };
    const bR = porId(base), dR = porId(atual.rodadas);
    for (const rl of rev.rodadas || []) {
      const rb = bR.get(rl.id), rd = dR.get(rl.id);
      if (!rd) { if (!rb) atual.rodadas.push(rl); continue; } // rodada nova sua (a que sumiu do disco fica fora)
      campos(rl, rb, rd, "notas");
      const bN = porId(rb?.notas), lN = porId(rl.notas); rd.notas = rd.notas || [];
      rd.notas = rd.notas.filter((n) => lN.has(n.id) || !bN.has(n.id)); // apagada aqui sai; nova do Claude fica
      const dN = porId(rd.notas);
      for (const n of rl.notas || []) { const d = dN.get(n.id); if (d) campos(n, bN.get(n.id), d); else if (!bN.has(n.id)) rd.notas.push(n); }
    }
    return atual;
  };
  let gravando = 0, fila = Promise.resolve(), naFila = null;
  // uma gravação por vez: a que pede enquanto outra está no ar espera a vez e leva o estado mais novo
  const save = () => {
    if (naFila) return naFila;
    gravando++;
    const p = fila.then(() => { naFila = null; return salvarAgora(); }).finally(() => { gravando--; });
    naFila = p; fila = p.catch(() => {}); return p;
  };
  const salvarAgora = async () => {
    rev.fps = fps;
    try { await gravarRevisao(); return true; }
    catch (e) {
      const atual = e.status === 409 && e.dados?.atual;
      if (!atual) { toast("Não salvei: o servidor respondeu com erro ou está fora do ar. Sua última ação não foi gravada."); return false; }
      atual.rodadas = atual.rodadas || [];
      juntarRevisao(atual);
      const cur = rodada?.id;
      rev = atual; rev.rodadas = rev.rodadas || [];
      rodada = rev.rodadas.find((r) => r.id === cur) || rev.rodadas[rev.rodadas.length - 1] || null;
      renderSelectors(); renderNotes(); renderAprovacao();
      try { await gravarRevisao(); toast("Revisão juntada com o que o Claude gravou ✓"); return true; }
      catch { toast("Não salvei: a revisão mudou de novo. Recarreguei o que está gravado; confira e refaça se faltar algo."); return false; }
    }
  };
  // desfazer / refazer: cada alteração guarda uma cópia das rodadas antes de mudar (até 40 passos)
  const pilhaDesfazer = [], pilhaRefazer = [];
  const foto = () => JSON.stringify(rev.rodadas);
  const marcar = (rotulo) => { pilhaDesfazer.push({ s: foto(), rotulo, rid: rodada?.id }); if (pilhaDesfazer.length > 40) pilhaDesfazer.shift(); pilhaRefazer.length = 0; };
  async function voltar(de, para, verbo) {
    const e = de.pop(); if (!e) return toast(verbo === "Desfeito" ? "Nada para desfazer" : "Nada para refazer");
    para.push({ s: foto(), rotulo: e.rotulo, rid: rodada?.id });
    rev.rodadas = JSON.parse(e.s);
    rodada = rev.rodadas.find((r) => r.id === e.rid) || rev.rodadas[rev.rodadas.length - 1] || null;
    await save(); renderSelectors(); renderNotes(); toast(`${verbo}: ${e.rotulo}`);
  }
  // botões visíveis de desfazer/refazer: mostram o que vai ser desfeito
  const botoesDesfazer = () => {
    const d = $("#b-desf"), r = $("#b-ref"); if (!d) return;
    const ud = pilhaDesfazer[pilhaDesfazer.length - 1], ur = pilhaRefazer[pilhaRefazer.length - 1];
    d.disabled = !ud; d.title = ud ? Teclas.dica("undo", `Desfazer: ${ud.rotulo}`) : "Nada para desfazer";
    r.disabled = !ur; r.title = ur ? Teclas.dica("redo", `Refazer: ${ur.rotulo}`) : "Nada para refazer";
  };
  const desfazer = () => voltar(pilhaDesfazer, pilhaRefazer, "Desfeito");
  const refazer = () => voltar(pilhaRefazer, pilhaDesfazer, "Refeito");
  const ensureRodada = () => {
    if (!rodada || rodada.status !== "aberta") {
      rodada = { id: "r" + (rev.rodadas.length + 1), criada: new Date().toISOString(), status: "aberta", video: videoRel, notas: [] };
      rev.rodadas.push(rodada);
    }
    return rodada;
  };

  app.innerHTML = `

    <div class="row rv-head">
      <div class="rv-tit-wrap"><button class="ghost rv-voltar ico" onclick="location.hash='#/videos'" title="Voltar para Projetos">${ic("voltar")}</button>
        <button class="ghost rv-voltar ico" id="b-recentes" onclick="menuRecentes(this,'${id}')" title="Trocar de projeto: os últimos que você abriu">${ic("lista")}</button>
        <div class="rv-tit"title="${esc(proj.rel)}"><h1>${esc(proj.name)}</h1><div class="sub" style="margin:0">${proj.trecho ? `<span class="chip tr-chip" title="Projeto à parte: só este pedaço do vídeo. O vídeo inteiro não muda e nada daqui é juntado a ele.">Trecho ${fmtSeg(proj.trecho.ini)}–${fmtSeg(proj.trecho.fim)} do vídeo inteiro · separado</span>` : esc(proj.rel)}</div></div></div>
      <div class="row">
        <span id="claude-chip"></span><span id="aprov-chip"></span>
        <button id="b-render" class="ico" title="Renderizar uma prévia nova">${ic("render")}</button>
        <button id="b-aprovar" class="aprovar" title="Exportar o MP4 final deste vídeo (não aprova nem finaliza o vídeo)">${rot("ok", "Exportar MP4")}</button>
        <button id="b-chat-rev" title="Abrir a conversa do Claude deste projeto no chat do EditClau">${rot("claude", "Claude")}</button>
        <button id="b-exportar" title="Exportar faixas por camada (sem tratamento de cor) para o seu programa de edição">${rot("faixas", "Faixas")}</button>
        <button id="b-exportar-zip" class="ghost ico" title="Exportar o projeto em .zip">${ic("exportar")}</button>
        <button id="b-mais" class="ghost mais ico" title="Mais ações: guardar no banco, timeline, pasta, foco">${ic("mais")}</button>
        <!-- ações raras: ficam escondidas e guardam o estado (desativado/oculto); o menu ⋯ usa elas -->
        <span hidden><button id="b-estilo">Guardar no banco</button><button id="b-claude">Abrir a sessão do Claude</button><button id="b-studio" title="Abrir a timeline do projeto (Studio)">Timeline</button>
          <button id="b-pasta">Pasta</button><button id="b-foco">Foco</button></span>
      </div>
    </div>
    <button class="foco-sair" id="b-foco-sair" data-tecla="foco" title="Mostrar as barras de cima de novo (tecla H)">${rot("foco", "H")}</button>
    <div class="job" id="jobline" hidden style="margin-bottom:12px"></div>
    <div class="review">
      <!-- quatro janelas (Prévia, Timeline, Nota, Revisão) que o dock (montarDock) encaixa onde o editor deixou -->
      <section class="stage pn" data-pn="previa">
        <!-- o vídeo fica com a janela toda; prévia, escala e dados do vídeo vão compactos na barra do player -->
        <!-- abas da prévia (Vídeo inteiro · Trecho · No contexto): aparecem quando há trecho. Ela e a barra do player
             têm alça ⠿: arrastar para cima ou para baixo do vídeo (duplo clique volta ao padrão) -->
        <div class="abas peq pv-abas barra-movel" id="pv-abas" data-barra="abas" hidden><span class="barra-grip" title="Arraste para cima ou para baixo do vídeo (duplo clique: posição padrão)">⠿</span><span class="pv-trechos" id="pv-trechos"></span></div>
        <div class="vlayout" id="vlayout">
          <!-- de onde vem a prévia (HyperFrames): Prévia rápida (código) ou Último render (MP4). Botão no canto, com a lista (20/12/2026; antes abas no topo) -->
          <button type="button" class="ghost mini pv-fonte" id="pv-fonte" hidden aria-haspopup="menu"></button>
          <!-- zoom da prévia: lupa, Ctrl + roda ou pinça no touchpad; com zoom, arrastar (ou a roda apertada) desliza o vídeo -->
          <div class="viewport" id="viewport"><div class="player" id="player"></div><span class="tc-sobre" id="tc-sobre"></span>
            <!-- ferramentas do rabisco (D): fora do player, não crescem com o zoom -->
            <div class="rb-barra" id="rb-barra" hidden>
              <div class="rb-grip" id="rb-grip" title="Arraste para mover o painel (duplo clique volta ao canto)">⠿</div>
              <button data-rbf="caneta" class="ico" title="Caneta livre">${ic("caneta")}</button><button data-rbf="seta" class="ico" title="Seta">${ic("seta")}</button><button data-rbf="circulo" class="ico" title="Círculo">${ic("circulo")}</button><button data-rbf="retangulo" class="ico" title="Retângulo">${ic("retangulo")}</button>
              <span class="rb-sep"></span>
              <button data-rbc="#ff2d2d" class="rb-cor" title="Vermelho"><i style="background:#ff2d2d"></i></button><button data-rbc="#ffd400" class="rb-cor" title="Amarelo"><i style="background:#ffd400"></i></button><button data-rbc="#22d3ee" class="rb-cor" title="Ciano"><i style="background:#22d3ee"></i></button>
              <span class="rb-sep"></span>
              <button data-rbx="desf" class="ico" title="${Teclas.dica("undo", "Desfazer o último traço")}">${ic("desfazer")}</button><button data-rbx="limpar" class="ico" title="Apagar o rabisco">${ic("lixo")}</button><button data-rbx="fechar" class="ico" title="Parar de rabiscar (D ou Esc); o rabisco fica até mudar de frame ou marcar a nota">${ic("fechar")}</button>
            </div></div>
        </div>
        <div class="controls barra-movel pv-barra" data-barra="ctl">
          <span class="barra-grip" title="Arraste para cima ou para baixo do vídeo (duplo clique: posição padrão)">⠿</span>
          <span class="pv-tempo"><span class="tc" id="tc">00:00:00:00</span><span class="tc-dur" id="tcdur" title="Duração do vídeo"></span></span>
          <span class="pv-toca"><button id="b-m1f" data-tecla="l1" class="ico" title="-1 frame (←; Shift+← volta 1 s)">${ic("fprev")}</button>
          <button id="b-play" data-tecla="play" class="primary ico" title="Play / pause (Espaço)">${ic("play")}</button>
          <button id="b-p1f" data-tecla="r1" class="ico" title="+1 frame (→; Shift+→ avança 1 s)">${ic("fnext")}</button></span>
          <span class="pv-fim"><span class="pv-ops">
            <label class="pv-sel pv-zoom" title="Zoom da prévia (Ctrl + roda ou pinça no touchpad sobre o vídeo; com zoom, arraste para deslizar)">${ic("busca")}<b id="zval"></b><select id="zsel" aria-label="Zoom da prévia"><option value="1">Caber</option><option value="1.5">150%</option><option value="2">200%</option><option value="3">300%</option><option value="4">400%</option></select></label>
            <button class="pv-modo rb-modo" id="b-rabisco" data-tecla="rab" title="Rabiscar na prévia (D): círculo, seta ou caneta no frame parado. Ao marcar a nota, o quadro com o rabisco vai junto para o Claude." aria-label="Rabiscar na prévia">${ic("rabisco")}</button>
            <button type="button" class="pv-modo gu-modo" id="b-guias" data-tecla="guias" title="Guias de rede social e composição na prévia" aria-label="Guias" aria-haspopup="true">${ic("grade")}</button>
            <span class="pv-info" id="vinfo" role="button" tabindex="0" aria-label="Dados do vídeo" title="Dados do vídeo" hidden>${ic("info")}</span>
            <button type="button" class="ghost mini ico tk-abre" id="b-teclas" title="Atalhos de teclado: ver e trocar as teclas" aria-label="Atalhos de teclado" hidden>${ic("teclado")}</button>
            <button type="button" class="ghost mini ico" id="b-pvmais" title="Mais: dados do vídeo e atalhos de teclado" aria-label="Mais" aria-haspopup="menu">${ic("mais")}</button>
            <span id="audio-chip"></span>
            <select id="vsel" hidden></select>
          </span>
          <span class="pv-ctl-slot" id="pvctl"></span></span>
          <i class="pv-quebra"></i>
        </div>
      </section>
      <section class="stage pn pn-tl" data-pn="timeline">
        <div class="tl-barra">
          <button type="button" class="ghost mini vg-faixas-b" id="b-faixas-ver" data-tecla="faixas"></button>
          <label class="tlz tlf" data-tecla="tlmenos tlmais tlcaber" title="Zoom da timeline (Alt + roda do mouse sobre a timeline). Dois cliques: o vídeo inteiro cabe na timeline">${ic("zoommais")}<input type="range" id="s-zoom" min="0" max="1000" value="0" /><span id="zlbl">1×</span></label>
          <label class="tlz tlf" data-tecla="altmenos altmais" title="Altura das faixas (Shift + roda do mouse sobre a timeline). Dois cliques: todas as faixas cabem na janela">${ic("altura")}<input type="range" id="s-alt" min="0" max="1000" value="0" /></label>
          <button class="ghost mini tl-ed" id="tl-ed" hidden title="Editar a timeline: arraste o bloco para mover, puxe as bordas para aparar, arraste para outra faixa para trocar; botão direito no bloco para dividir no cursor e mais. Cada mudança vai direto para o projeto e para AJUSTES-TIMELINE.json (o Claude não desfaz). Depois, renderize a prévia.">${ic("editar")} Editar faixas</button>
          <button class="ghost mini" id="tl-desf" hidden title="Desfaz a última mudança feita na timeline">${ic("desfazer")} Desfazer</button>
          <span class="tl-somnota" id="tl-somnota" hidden></span>
          <span class="hint">Espaço play · Clique na tela comentar (arraste: área ou seta) · ← → frame · Shift+← → 1 s · Home/End início/fim · F tela cheia · D rabiscar · N nota · Ctrl+Enter marcar · I/O trecho · H foco · Ctrl+Z desfazer</span>
        </div>
        <!-- como no Premiere: nomes das faixas (olho, M, S) à esquerda; a timeline rola e a coluna de nomes acompanha -->
        <div class="tl-corpo">
          <div class="tl-cab" id="tlcab"><div class="tl-canto">Faixas</div><div class="tl-cab-in" id="tlcabin"></div></div>
          <div class="timeline" id="tl"><div class="tlin" id="tlin"><div class="ruler" id="ruler"></div><div class="lanes" id="lanes"></div><canvas class="wave" id="wave"></canvas><div class="fill" id="tlfill"></div><div id="aud-av" class="aud-av"></div><div id="tr-lay" class="tr-lay"></div><div id="mks"></div><div class="head" id="tlhead"></div></div></div>
          <div class="medidor-grip" id="medidor-grip" title="Arraste para mudar a largura do medidor (duplo clique volta ao padrão)"></div>
          <canvas class="medidor" id="medidor" title="Medidor de picos do som que está tocando (dBFS, canais esquerdo e direito); a bolinha de cima acende acima de −1 dB"></canvas>
        </div>
      </section>
      <aside class="notecol pn" data-pn="nota">
        <div class="box">
          <h3>Nota em <span class="tcsmall" id="tcnote" style="color:var(--c1)">00:00:00:00</span></h3>
          <!-- Banco, Mídia, Ditar e Marcar no rodapé da própria caixa (20/12/2026): a escrita ganha a linha que era dos botões -->
          <div class="nt-caixa"><textarea id="ntext" placeholder="O que mudar neste frame…"></textarea>
            <div class="nt-pe"><button type="button" class="ghost ico" id="b-banco" aria-label="Banco visual" title="Ficha do banco visual (transição, efeito, layout, legenda…) para esta nota">${ic("banco")}</button><button type="button" class="ghost ico" id="b-midia" aria-label="Mídia" title="B-roll, imagem ou efeito sonoro (banco de áudio ou PC). Também dá para arrastar arquivos para esta caixa.">${ic("midia")}</button><span class="nt-sinal" id="nt-sinal" role="status" hidden><i></i><span></span></span><button type="button" id="b-ditar" title="Ditar a nota: clique, fale e clique de novo (Esc cancela). A transcrição é feita neste computador">${rot("mic", "Ditar")}</button><button class="primary" id="b-add" data-tecla="marcar" title="A nota fica presa ao frame da agulha (Enter envia · Shift+Enter quebra a linha)">${rot("marcar", "Marcar")}</button></div></div>
          <div class="nf-atalhos" id="nf-atalhos"></div>
          <div class="nf-row"><div class="nf-chips" id="nfichas"></div><div class="nf-chips" id="nmidias"></div></div>
          <div class="nf-aviso" id="nf-aviso" hidden></div>
        </div>
      </aside>
      <aside class="side pn" data-pn="revisao">
        <div class="box">
          <h3>Revisão <span id="rinfo"></span><span class="rv-acoes"><button id="b-desf" data-tecla="undo" class="mini desf ico" title="Desfazer (Ctrl+Z)" disabled>${ic("desfazer")}</button><button id="b-ref" data-tecla="redo" class="mini desf ico" title="Refazer (Ctrl+Shift+Z)" disabled>${ic("refazer")}</button><select id="rsel"></select></span></h3>
          <div class="notes" id="notes"></div>
          <div class="row" style="margin-top:12px;justify-content:space-between">
            <button id="b-new" class="ghost" title="Nova rodada">${rot("novo", "Rodada")}</button>
            <button id="b-fin" class="primary" title="Finalizar revisão e gerar a mensagem para o Claude">${rot("enviar", "Finalizar")}</button>
          </div>
        </div>
      </aside>
    </div>`;

  const player = $("#player"), tl = $("#tl"), tlin = $("#tlin"), head = $("#tlhead"), fill = $("#tlfill"), viewport = $("#viewport");
  let video = null, rate = 1;
  // comentar direto na tela (pontos.js)
  const pontos = criarPontos({
    player,
    video: () => video, notas: () => rodada?.notas, fps: () => fps, frameNow: () => frameNow(), tc: (f) => tcOf(f, fps),
    pode: () => !rb.on, zoom: () => zoomPv > 1.001,
    desenharTracos: (...a) => desenharTracos(...a),
    proxNum: () => proxNum(rodada?.status === "aberta" ? rodada : null),
    proxCor: () => NOTA_CORES[indiceCor(rodada?.status === "aberta" ? rodada.notas : []) % NOTA_CORES.length],
    editavel: (n) => rodada?.status === "aberta" && rodada.notas.includes(n),
    selecionar: (n) => { selNote = n.id; renderNotes(); mostrarNota(); },
    atualizar: () => { draw.ult = null; draw(); }, // no ao vivo o contador podia ficar uns frames atrás da caixinha
    // anexos da caixinha: num comentário novo são os que vão junto (os mesmos da linha da nota); num já marcado, os dele
    anexos: (nota) => {
      const alvo = nota ? rodada?.notas.find((x) => x.id === nota.id) : null;
      const fichas = (alvo ? alvo.fichas : nfichas) || [], midias = (alvo ? alvo.midias : nmidias) || [];
      return (fichas.length ? `<div class="nf-chips">${fichaChips(fichas, BY)}</div>` : "") + (midias.length ? `<div class="mdts">${midiaChips(midias, true, id)}</div>` : "");
    },
    anexar: (nota, repintar) => {
      video?.pause(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      openMidiaPicker(id, (md) => { if (nota) anexarMidia(nota.id, md); else { nmidias.push(md); drawNm(); } repintar(); });
    },
    anexoClique: (e, nota, repintar) => {
      const rm = e.target.closest(".pt-anexos [data-mdrm]"), m = e.target.closest(".pt-anexos [data-md]");
      if (rm) {
        if (nota) tirarMidia(nota.id, +rm.dataset.mdrm);
        else { const [md] = nmidias.splice(+rm.dataset.mdrm, 1); if (md?.origem === "pc") api(`/api/projects/${id}/midia?f=${encodeURIComponent(md.arquivo)}`, { method: "DELETE" }).catch(() => {}); drawNm(); }
        repintar(); return true;
      }
      if (m) { const lista = nota ? rodada?.notas.find((x) => x.id === nota.id)?.midias : nmidias; if (lista?.[+m.dataset.md]) tocarMidia(id, lista[+m.dataset.md], m); return true; }
      return false;
    },
    gravar: (d) => { focoPlayer(); return gravarPonto(d); },
  });

  // guias de rede social e composição por cima do player (guias.js)
  const guias = Guias.criar({ player, video: () => video, botao: () => $("#b-guias"), aviso: (t) => toast(t) });

  // dimensiona o player na proporção real do vídeo, cabendo na janela Prévia
  const sizePlayer = () => {
    const w = video?.videoWidth, h = video?.videoHeight;
    if (!w || !h) return;
    player.style.aspectRatio = w + " / " + h;
    const fit = document.body.classList.contains("fit") && viewport.clientHeight > 0;
    // coluna estreita: o vídeo encostaria no botão do canto (Rápida / Render), então ele desce. A conta usa a altura
    // toda, sem a folga, para não ficar indo e voltando
    const lay = $("#vlayout"), bt = $("#pv-fonte");
    const cheio = Math.min(w, lay.clientWidth - 4, (fit ? lay.clientHeight - 4 : Math.max(240, window.innerHeight * 0.76)) * (w / h));
    lay.classList.toggle("com-botao", !!bt && !bt.hidden && (lay.clientWidth - cheio) / 2 < bt.offsetWidth + 4);
    const maxW = (viewport.clientWidth || $("#vlayout").clientWidth) - 4;
    const maxH = fit ? viewport.clientHeight - 4 : Math.max(240, window.innerHeight * 0.76);
    player.style.width = Math.min(w, maxW, maxH * (w / h)) + "px";
    aplicarZoomPv();
    guias.desenhar();
  };
  // zoom da prévia (1 = caber): o vídeo cresce por transform, sem barras de rolagem. Lupa, Ctrl + roda ou pinça no
  // touchpad (o ponto sob o mouse fica parado); com zoom, arrastar (botão esquerdo ou roda apertada) ou rolar com dois
  // dedos desliza o vídeo, sem deixar a borda dele entrar na área
  let zoomPv = 1, panX = 0, panY = 0, arrastouPv = false;
  function aplicarZoomPv(suave = false) {
    const mx = Math.max(0, (player.offsetWidth * zoomPv - viewport.clientWidth) / 2), my = Math.max(0, (player.offsetHeight * zoomPv - viewport.clientHeight) / 2);
    panX = Math.max(-mx, Math.min(mx, panX)); panY = Math.max(-my, Math.min(my, panY));
    player.classList.toggle("suave", suave);
    player.style.transform = zoomPv > 1.001 ? `translate(${panX}px, ${panY}px) scale(${zoomPv})` : "";
    viewport.classList.toggle("zoom", zoomPv > 1.001);
    const sel = $("#zsel"), v = String(Math.round(zoomPv * 100) / 100);
    sel.querySelector("option.livre")?.remove();
    if (![...sel.options].some((o) => o.value === v)) sel.insertAdjacentHTML("afterbegin", `<option class="livre" value="${v}">${Math.round(zoomPv * 100)}%</option>`);
    sel.value = v;
    const ampliado = zoomPv > 1.001; // o botão do menu mostra "Caber" ou o zoom atual
    $("#zval").textContent = ""; // o número já aparece no botão do menu (antes repetia: "400% 400%")
    sel.parentElement.classList.toggle("on", ampliado);
    ajustarBarraPv(); // o número do zoom alarga a lupa: confere se ainda cabe numa linha
  }
  // barra da prévia: larga = uma linha (tempo, play no meio, ferramentas); se não couber sem um botão pisar no outro, duas linhas
  function ajustarBarraPv() {
    const b = $(".pv-barra"); if (!b) return;
    b.classList.toggle("curta", b.clientWidth < 310);
    b.classList.toggle("larga", b.clientWidth >= 600);
    if (b.classList.contains("larga") && b.scrollWidth > b.clientWidth + 1) b.classList.remove("larga");
  }
  function zoomPrevia(z, ax = 0, ay = 0, suave = false) {
    z = Math.min(8, Math.max(1, z));
    const k = z / zoomPv; panX = ax - (ax - panX) * k; panY = ay - (ay - panY) * k; zoomPv = z;
    if (z <= 1.001) { zoomPv = 1; panX = panY = 0; }
    aplicarZoomPv(suave);
  }
  const centroPv = (e) => { const r = viewport.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
  viewport.addEventListener("wheel", (e) => {
    if (e.ctrlKey || e.metaKey) { // pinça do touchpad chega como roda com Ctrl
      e.preventDefault(); const d = Math.max(-60, Math.min(60, e.deltaY));
      zoomPrevia(zoomPv * Math.exp(-d * 0.008), ...centroPv(e));
    } else if (zoomPv > 1.001) { e.preventDefault(); panX -= e.deltaX; panY -= e.deltaY; aplicarZoomPv(); }
  }, { passive: false });
  viewport.addEventListener("pointerdown", (e) => {
    if (zoomPv <= 1.001 || (e.button !== 0 && e.button !== 1) || e.target.closest(".pctl, .rb-barra") || (rb.on && e.button === 0)) return;
    e.preventDefault(); // roda apertada: sem o autoscroll do navegador
    const x0 = e.clientX, y0 = e.clientY, p0 = [panX, panY];
    arrastouPv = false; try { viewport.setPointerCapture(e.pointerId); } catch {} viewport.classList.add("arrastando");
    viewport.onpointermove = (m) => {
      if (Math.abs(m.clientX - x0) + Math.abs(m.clientY - y0) > 3) arrastouPv = true;
      panX = p0[0] + m.clientX - x0; panY = p0[1] + m.clientY - y0; aplicarZoomPv();
    };
    viewport.onpointerup = () => { viewport.onpointermove = viewport.onpointerup = null; viewport.classList.remove("arrastando"); };
  });
  viewport.addEventListener("auxclick", (e) => { if (e.button === 1) e.preventDefault(); });
  const onResize = () => { if (!viewport.isConnected) return; sizePlayer(); drawRuler(); drawFaixas(); tl.style.setProperty("--tlv", Math.max(40, tl.clientHeight - 26) + "px"); posicionarPctl(); rbClamp(); };
  // mantém o painel de rabisco dentro do preview quando a janela muda de tamanho
  function rbClamp() {
    const bEl = $("#rb-barra"); if (!bEl || bEl.hidden || !bEl.style.left) return;
    const vp = viewport.getBoundingClientRect(), r = bEl.getBoundingClientRect();
    const l = Math.max(6, Math.min(vp.width - r.width - 6, parseFloat(bEl.style.left)));
    const t = Math.max(6, Math.min(vp.height - r.height - 6, parseFloat(bEl.style.top)));
    bEl.style.left = l + "px"; bEl.style.top = t + "px"; bEl.style.right = "auto";
  }
  window.addEventListener("resize", onResize);

  // janelas encaixáveis (como os painéis do Premiere): Prévia, Timeline, Nota e Revisão ficam numa árvore de divisões,
  // lado a lado ("row") ou uma embaixo da outra ("col"). A barrinha na borda de cima de cada janela leva ela para a borda de outra
  // (esquerda, direita, em cima, embaixo); os divisores mudam largura e altura e o que está dentro se ajusta sozinho.
  // Fica guardado no navegador (um arranjo para a tela deitada, outro em pé); "Restaurar layout" (menu ⋯) volta ao padrão.
  const rv = $(".review");
  let relayout = 0;
  const reflow = () => { cancelAnimationFrame(relayout); relayout = requestAnimationFrame(onResize); };
  const ro = new ResizeObserver(reflow); ro.observe(viewport); ro.observe(tl);
  const drag = (el, onMove, onReset) => {
    el.addEventListener("pointerdown", (ev) => {
      ev.preventDefault(); try { el.setPointerCapture(ev.pointerId); } catch {} el.classList.add("on"); document.body.classList.add("dragging");
      const start = { x: ev.clientX, y: ev.clientY, ...onMove.begin() };
      el.onpointermove = (e) => onMove.move(e.clientX - start.x, e.clientY - start.y, start);
      el.onpointerup = () => { el.onpointermove = null; el.classList.remove("on"); document.body.classList.remove("dragging"); onMove.end?.(); };
    });
    el.addEventListener("dblclick", onReset);
  };
  const px = (v) => Math.round(v) + "px";
  const PAINEIS = Object.fromEntries([...rv.querySelectorAll(".pn")].map((el) => [el.dataset.pn, el]));
  const MIN = { previa: [280, 200], timeline: [320, 90], nota: [220, 150], revisao: [240, 170] }; // largura, altura mínimas
  const JANELAS = "nota,previa,revisao,timeline";
  const GUT = 8;
  const emPe = () => matchMedia("(max-width: 1100px), (max-aspect-ratio: 1/1)").matches;
  const dockLigado = () => matchMedia("(min-width: 600px)").matches;
  const chaveDock = () => "rv-dock-" + (emPe() ? "empe" : "deitado");
  const dockPadrao = () => (emPe()
    ? { d: "col", s: [0.42, 0.2, 0.38], c: ["previa", "timeline", { d: "row", s: [0.5, 0.5], c: ["nota", "revisao"] }] }
    : { d: "row", s: [0.68, 0.32], c: [{ d: "col", s: [0.74, 0.26], c: ["previa", "timeline"] }, { d: "col", s: [0.62, 0.38], c: ["revisao", "nota"] }] }); // prévia grande (20/12/2026)
  const folhas = (n) => (typeof n === "string" ? [n] : n.c.flatMap(folhas));
  // tira divisões com um filho só e junta divisões do mesmo sentido; os tamanhos de cada divisão somam 1
  function normalizar(n) {
    if (typeof n === "string") return n;
    const c = [], s = [];
    n.c.forEach((f, i) => {
      f = normalizar(f); const si = n.s?.[i] ?? 1 / n.c.length;
      if (typeof f !== "string" && f.d === n.d) f.c.forEach((g, j) => { c.push(g); s.push(si * f.s[j]); });
      else { c.push(f); s.push(si); }
    });
    if (c.length === 1) return c[0];
    const t = s.reduce((a, b) => a + b, 0) || 1;
    return { d: n.d, s: s.map((x) => x / t), c };
  }
  // arranjos da época da janela "Controles de efeito" (chave com "-ed", saiu em 14/12/2026): vale o do editor, sem ela
  const semEfeito = (n) => (typeof n === "string" ? (n === "efeito" ? null : n) : normalizar({ ...n, c: n.c.map(semEfeito).filter(Boolean) }));
  function lerDock() {
    try {
      const antigo = JSON.parse(localStorage.getItem(chaveDock() + "-ed"));
      if (antigo) { localStorage.setItem(chaveDock(), JSON.stringify(semEfeito(antigo))); localStorage.removeItem(chaveDock() + "-ed"); }
      const d = JSON.parse(localStorage.getItem(chaveDock()));
      if (d && typeof d === "object" && folhas(d).sort().join() === JANELAS) return normalizar(d);
    } catch {}
    return dockPadrao();
  }
  let dock = lerDock();
  const guardarDock = () => { try { localStorage.setItem(chaveDock(), JSON.stringify(dock)); } catch {} };
  // menor tamanho de uma janela ou divisão no sentido do divisor (para ninguém sumir ao arrastar)
  const minDe = (n, d) => {
    const k = d === "row" ? 0 : 1;
    if (typeof n === "string") return MIN[n][k];
    const m = n.c.map((f) => minDe(f, d));
    return n.d === d ? m.reduce((a, b) => a + b, 0) + GUT * (m.length - 1) : Math.max(...m);
  };
  const dockEl = document.createElement("div"); dockEl.className = "dock";
  function caixaDock(n) {
    if (typeof n === "string") { const w = document.createElement("div"); w.className = "dk-folha"; w.appendChild(PAINEIS[n]); return w; }
    const el = document.createElement("div"); el.className = "dk dk-" + n.d;
    n.c.forEach((f, i) => {
      if (i) el.appendChild(divisor(n, i));
      const filho = caixaDock(f); filho.style.flex = `${n.s[i]} 1 0px`; filho.dataset.s = n.s[i]; el.appendChild(filho);
    });
    return el;
  }
  // cada janela muda de tamanho sozinha (16/12/2026): um divisor que atravessa duas colunas (ou duas linhas) com as divisões
  // alinhadas se separa assim que é puxado. A árvore vira a outra (linhas de colunas <-> colunas de linhas), o desenho não muda,
  // e o arrasto segue só no pedaço debaixo do mouse: subir a Revisão não leva a Prévia e a Timeline junto
  const ALINHADO = 24, IMA = 6;
  const celulas = (el) => [...el.children].filter((x) => !x.classList.contains("dk-gut"));
  function separavel(n, i, g) {
    const a = n.c[i - 1], b = n.c[i], o = n.d === "row" ? "col" : "row";
    if (typeof a === "string" || typeof b === "string" || a.d !== o || b.d !== o || a.c.length !== b.c.length) return null;
    const lado = o === "row" ? "right" : "bottom", ca = celulas(g.previousElementSibling), cb = celulas(g.nextElementSibling);
    if (ca.slice(0, -1).some((c, j) => Math.abs(c.getBoundingClientRect()[lado] - cb[j].getBoundingClientRect()[lado]) > ALINHADO)) return null;
    return { o, ca, cb };
  }
  // troca o par de divisões pela árvore virada e devolve o divisor novo do pedaço k. Quem cresce mantém a própria medida (modelo)
  function separar(n, i, o, k, modelo) {
    const a = n.c[i - 1], b = n.c[i], soma = n.s[i - 1] + n.s[i], pa = n.s[i - 1] / soma;
    const novo = { d: o, s: modelo.s.slice(), c: a.c.map((x, j) => ({ d: n.d, s: [pa, 1 - pa], c: [x, b.c[j]] })) };
    const p1 = folhas(a.c[k]).at(-1), p2 = folhas(b.c[k])[0];
    n.c.splice(i - 1, 2, novo); n.s.splice(i - 1, 2, soma);
    dock = normalizar(dock);
    // as janelas trocam de caixa: a rolagem de cada uma (comentários, timeline) volta para onde estava
    const rol = Object.values(PAINEIS).flatMap((p) => [p, ...p.querySelectorAll("*")]).filter((x) => x.scrollTop || x.scrollLeft).map((x) => [x, x.scrollLeft, x.scrollTop]);
    montarDock();
    for (const [x, l, y] of rol) { x.scrollLeft = l; x.scrollTop = y; }
    return [...dockEl.querySelectorAll(".dk-gut." + (n.d === "row" ? "vgutter" : "rgutter"))].find((x) => x.previousElementSibling.contains(PAINEIS[p1]) && x.nextElementSibling.contains(PAINEIS[p2]));
  }
  // divisor entre dois vizinhos: um ganha o que o outro perde
  function divisor(n, i) {
    const vert = n.d === "row", classe = vert ? "vgutter" : "rgutter";
    const g = document.createElement("div"); g.className = "dk-gut " + classe;
    g.title = `Arraste para mudar a ${vert ? "largura" : "altura"} (duplo clique: divide igual)`;
    g.__no = n; g.__i = i;
    const medir = (el) => {
      const no = el.__no, j = el.__i, lado = vert ? "offsetWidth" : "offsetHeight", borda = vert ? "left" : "top";
      return { no, j, a: el.previousElementSibling[lado], b: el.nextElementSibling[lado], soma: no.s[j - 1] + no.s[j], minA: minDe(no.c[j - 1], no.d), minB: minDe(no.c[j], no.d),
        pos: el.getBoundingClientRect()[borda], imas: [...dockEl.querySelectorAll(".dk-gut." + classe)].filter((x) => x !== el).map((x) => x.getBoundingClientRect()[borda]) };
    };
    g.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      const x0 = ev.clientX, y0 = ev.clientY, sep = separavel(n, i, g);
      let el = g, m = null;
      const prender = () => { el.classList.add("on"); try { el.setPointerCapture(ev.pointerId); } catch {} };
      const mover = (e) => {
        let d = vert ? e.clientX - x0 : e.clientY - y0;
        if (!m) {
          if (Math.abs(d) < 3) return;
          if (sep) {
            const cel = d < 0 ? sep.cb : sep.ca, p = vert ? y0 : x0, lado = vert ? "bottom" : "right";
            let k = cel.findIndex((c) => p < c.getBoundingClientRect()[lado]); if (k < 0) k = cel.length - 1;
            el = separar(n, i, sep.o, k, d < 0 ? n.c[i] : n.c[i - 1]) || el; prender();
          }
          m = medir(el);
        }
        if (!el.isConnected) return;
        // ímã: perto de outro divisor no mesmo sentido, gruda nele (é o jeito de alinhar as janelas de novo)
        const perto = m.imas.find((q) => Math.abs(q - (m.pos + d)) < IMA); if (perto != null) d = perto - m.pos;
        const tot = m.a + m.b, na = Math.max(Math.min(m.minA, tot / 2), Math.min(tot - Math.min(m.minB, tot / 2), m.a + d)), s = m.no.s;
        s[m.j - 1] = (m.soma * na) / tot; s[m.j] = m.soma - s[m.j - 1];
        el.previousElementSibling.style.flex = `${s[m.j - 1]} 1 0px`; el.nextElementSibling.style.flex = `${s[m.j]} 1 0px`;
        el.previousElementSibling.dataset.s = s[m.j - 1]; el.nextElementSibling.dataset.s = s[m.j];
        if (recolhida()) aplicarRecolhida(); // com a timeline recolhida as vizinhas repartem a coluna toda, também durante o arrasto (20/12/2026)
      };
      const soltar = () => {
        removeEventListener("pointermove", mover); removeEventListener("pointerup", soltar); removeEventListener("pointercancel", soltar);
        el.classList.remove("on"); document.body.classList.remove("dragging");
        if (m) { guardarDock(); aplicarRecolhida(); }
      };
      prender(); document.body.classList.add("dragging");
      addEventListener("pointermove", mover); addEventListener("pointerup", soltar); addEventListener("pointercancel", soltar);
    });
    g.addEventListener("dblclick", () => { n.s[i - 1] = n.s[i] = (n.s[i - 1] + n.s[i]) / 2; guardarDock(); montarDock(); });
    return g;
  }
  // timeline recolhida numa faixa só, pelo botão Faixas das janelas encaixáveis (fica no navegador)
  const recPref = () => { try { return localStorage.getItem("rv-faixas-rec") === "1"; } catch { return false; } };
  const recolhida = () => dockLigado() && recPref() && PAINEIS.timeline.classList.contains("com-edicao");
  // nas janelas encaixáveis, a da timeline passa a ter a altura da faixa e as vizinhas de coluna ficam com o resto
  function aplicarRecolhida() {
    const rec = recolhida(); rv.classList.toggle("tl-min", rec);
    const folha = PAINEIS.timeline.parentElement; if (!folha?.classList.contains("dk-folha")) return;
    dockEl.querySelectorAll("[data-s]").forEach((el) => { el.style.flex = `${el.dataset.s} 1 0px`; el.style.alignSelf = ""; });
    dockEl.querySelectorAll(".dk-gut.parado").forEach((g) => g.classList.remove("parado"));
    if (!rec) return;
    const pai = folha.parentElement;
    if (!pai.classList.contains("dk-col")) { folha.style.alignSelf = "flex-start"; return; } // lado a lado: só encurta
    const vizinhas = celulas(pai).filter((x) => x !== folha), t = vizinhas.reduce((a, x) => a + +x.dataset.s, 0) || 1;
    vizinhas.forEach((x) => { x.style.flex = `${x.dataset.s / t} 1 0px`; });
    folha.style.flex = "0 0 auto";
    [folha.previousElementSibling, folha.nextElementSibling].forEach((g) => g?.classList.add("parado"));
  }
  function pintarFaixasB() {
    aplicarRecolhida();
    const f = $("#b-faixas-ver"), rec = recolhida();
    f.innerHTML = rot(rec ? "cima" : "baixo", "Faixas"); f.title = rec ? "Abrir as faixas da timeline" : "Recolher as faixas numa barra só";
    requestAnimationFrame(() => { if (rec) { const a = rv.querySelector(".ed-area"); if (a) a.scrollTop = 0; } linhaTempo?.redesenhar(); });
  }
  $("#b-faixas-ver").onclick = () => { try { localStorage.setItem("rv-faixas-rec", recPref() ? "0" : "1"); } catch {} pintarFaixasB(); reflow(); };

  function montarDock() {
    // as janelas mudam de lugar na mesma tarefa (o vídeo não chega a sair da página, então não pausa)
    Object.values(PAINEIS).forEach((el) => rv.appendChild(el));
    dockEl.innerHTML = "";
    pintarFaixasB();
    if (!dockLigado()) { dockEl.remove(); rv.classList.remove("dock-on"); return reflow(); }
    dockEl.appendChild(caixaDock(dock)); rv.appendChild(dockEl); rv.classList.add("dock-on");
    aplicarRecolhida();
    reflow();
  }

  // mover: tira a janela de onde está e encaixa na borda da outra (o espaço dela é dividido ao meio)
  function remover(n, p) {
    if (typeof n === "string") return n === p ? null : n;
    const c = [], s = [];
    n.c.forEach((f, i) => { const r = remover(f, p); if (r) { c.push(r); s.push(n.s[i]); } });
    return c.length ? { d: n.d, s, c } : null;
  }
  function inserir(n, alvo, p, zona) {
    if (typeof n === "string") {
      if (n !== alvo) return n;
      const antes = zona === "esq" || zona === "cima";
      return { d: zona === "esq" || zona === "dir" ? "row" : "col", s: [0.5, 0.5], c: antes ? [p, n] : [n, p] };
    }
    return { d: n.d, s: n.s.slice(), c: n.c.map((f) => inserir(f, alvo, p, zona)) };
  }
  // alvo "raiz": rente à borda de fora, a janela atravessa a revisão inteira daquele lado (ex.: timeline embaixo de tudo)
  function moverPainel(p, alvo, zona) {
    const sem = remover(dock, p), antes = zona === "esq" || zona === "cima";
    dock = normalizar(alvo === "raiz"
      ? { d: zona === "esq" || zona === "dir" ? "row" : "col", s: antes ? [0.3, 0.7] : [0.7, 0.3], c: antes ? [p, sem] : [sem, p] }
      : inserir(sem, alvo, p, zona));
    guardarDock(); montarDock();
  }
  const BORDA = 26; // px rente à borda de fora que valem como "raiz"
  const zonaDe = (r, x, y) => {
    const d = { esq: (x - r.left) / r.width, dir: (r.right - x) / r.width, cima: (y - r.top) / r.height, baixo: (r.bottom - y) / r.height };
    return Object.keys(d).sort((a, b) => d[a] - d[b])[0];
  };
  const caixaZona = (r, z) => ({ esq: [r.left, r.top, r.width / 2, r.height], dir: [r.left + r.width / 2, r.top, r.width / 2, r.height],
    cima: [r.left, r.top, r.width, r.height / 2], baixo: [r.left, r.top + r.height / 2, r.width, r.height / 2] }[z]);
  const NOMES = { previa: "Prévia", timeline: "Timeline", nota: "Nota", revisao: "Revisão" };
  for (const [p, el] of Object.entries(PAINEIS)) {
    const grip = document.createElement("button"); grip.className = "grip"; grip.type = "button";
    grip.title = `Arraste para mudar a janela ${NOMES[p]} de lugar`;
    el.appendChild(grip);
    grip.addEventListener("pointerdown", (ev) => {
      ev.preventDefault(); try { grip.setPointerCapture(ev.pointerId); } catch {}
      const ind = document.createElement("div"); ind.className = "drop-ind"; ind.hidden = true; document.body.appendChild(ind);
      document.body.classList.add("movendo"); el.classList.add("movendo");
      let alvo = null, zona = null;
      grip.onpointermove = (e) => {
        const rd = dockEl.getBoundingClientRect(), x = e.clientX, y = e.clientY;
        const borda = x >= rd.left && x <= rd.right && y >= rd.top && y <= rd.bottom
          && Math.min(x - rd.left, rd.right - x, y - rd.top, rd.bottom - y) < BORDA;
        alvo = borda ? "raiz" : Object.keys(PAINEIS).find((k) => k !== p && PAINEIS[k].contains(document.elementFromPoint(x, y)));
        if (!alvo) { ind.hidden = true; zona = null; return; }
        const r = alvo === "raiz" ? rd : PAINEIS[alvo].getBoundingClientRect(); zona = zonaDe(r, x, y);
        // na borda de fora, o destaque mostra a faixa da revisão inteira que a janela vai ocupar (30%)
        const [l, t, w, h] = alvo === "raiz"
          ? { esq: [rd.left, rd.top, rd.width * 0.3, rd.height], dir: [rd.right - rd.width * 0.3, rd.top, rd.width * 0.3, rd.height],
              cima: [rd.left, rd.top, rd.width, rd.height * 0.3], baixo: [rd.left, rd.bottom - rd.height * 0.3, rd.width, rd.height * 0.3] }[zona]
          : caixaZona(r, zona); Object.assign(ind.style, { left: px(l), top: px(t), width: px(w), height: px(h) }); ind.hidden = false;
      };
      grip.onpointerup = () => {
        grip.onpointermove = grip.onpointerup = null; ind.remove(); document.body.classList.remove("movendo"); el.classList.remove("movendo");
        if (alvo && zona) moverPainel(p, alvo, zona);
      };
    });
  }
  function restaurarArranjo() { try { localStorage.removeItem(chaveDock()); } catch {} dock = dockPadrao(); montarDock(); toast("Layout padrão da revisão"); }
  // como os espaços de trabalho do Premiere: até 5 layouts de tela com nome (menu ⋯ → Layouts de tela), guardando o arranjo das janelas e a altura das faixas.
  // A lista é uma só (não depende de tela deitada/em pé nem de haver edição de efeitos: isso mudava a chave depois de salvar e o layout "sumia");
  // ao aplicar, o arranjo se ajusta às janelas desta revisão (a de efeitos entra ou sai).
  const MAX_LAYOUTS = 5, CH_LAYOUTS = "rv-layouts-v2";
  const lerPresets = () => {
    try { const l = JSON.parse(localStorage.getItem(CH_LAYOUTS)); if (Array.isArray(l)) return l.filter((p) => p?.dock).slice(0, MAX_LAYOUTS); } catch {}
    const l = []; // migra os salvos das versões anteriores (um por posição da tela, e os três com nome)
    for (const k of ["rv-presets-deitado", "rv-presets-empe", "rv-presets-deitado-ed", "rv-presets-empe-ed"]) { try { (JSON.parse(localStorage.getItem(k)) || []).forEach((p) => { if (p?.dock) l.push({ nome: p.nome, dock: p.dock, alt: p.alt }); }); } catch {} }
    if (!l.length) for (const k of ["rv-dock-salvo-deitado", "rv-dock-salvo-empe"]) { try { const s = JSON.parse(localStorage.getItem(k)); if (s?.dock) l.push({ nome: "Layout " + (l.length + 1), dock: s.dock, alt: s.alt }); } catch {} }
    return l.slice(0, MAX_LAYOUTS);
  };
  const gravarPresets = (l) => { try { localStorage.setItem(CH_LAYOUTS, JSON.stringify(l)); return true; } catch { toast("Não consegui salvar o layout neste navegador"); return false; } };
  // ajusta um arranjo guardado às janelas da revisão (layouts antigos traziam a de efeitos)
  function ajustarDock(d) { const r = semEfeito(normalizar(d)); return r && folhas(r).sort().join() === JANELAS ? r : null; }
  const salvarPreset = (k) => { const l = lerPresets(); if (!l[k]) return; l[k] = { ...l[k], dock: JSON.parse(JSON.stringify(dock)), alt: altFaixas }; if (gravarPresets(l)) toast(`Layout atual salvo em "${l[k].nome}"`); };
  function aplicarPreset(k) {
    const p = lerPresets()[k], d = p && ajustarDock(p.dock);
    if (!d) { toast("Não consegui aplicar esse layout: salve o atual por cima dele"); return false; }
    dock = d; guardarDock();
    montarDock();
    if (p.alt) { altFaixas = p.alt; try { localStorage.setItem("rv-faixa-alt", altFaixas); } catch {} drawFaixas(); }
    toast(`Layout "${p.nome}"`); return true;
  }
  // janelinha ao lado do item "Layouts de tela" do menu ⋯: lista, + adicionar, salvar o atual (ícone), renomear (lápis) e excluir (lixo, com confirmação)
  function subLayouts(menu, itemBtn) {
    menu.querySelector(".cl-sub")?.remove();
    const sub = document.createElement("div"); sub.className = "cl-sub"; menu.appendChild(sub);
    const posiciona = () => {
      sub.style.top = Math.max(0, itemBtn.offsetTop - 6) + "px";
      const r = menu.getBoundingClientRect(), w = sub.offsetWidth + 8;
      if (r.left >= w + 8) { sub.style.left = -w + "px"; } else { sub.style.left = menu.offsetWidth + 8 + "px"; }
    };
    const pinta = (editando = -1) => {
      const l = lerPresets();
      sub.innerHTML = `<div class="cl-h">Layouts de tela</div>${l.map((p, k) => `<div class="ls-l"><span class="ls-nome">${editando === k ? `<input data-nome="${k}" maxlength="30" value="${esc(p.nome)}" aria-label="Novo nome" />` : `<button class="ls-ap" data-ap="${k}" title="Aplicar este layout">${esc(p.nome)}</button>`}</span>
        <button class="ls-i" data-sv="${k}" title="Salvar o layout atual neste"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/></svg></button><button class="ls-i" data-rn="${k}" title="Renomear">${ic("editar")}</button><button class="ls-i" data-rm="${k}" title="Excluir">${ic("lixo")}</button></div>`).join("") || '<div class="ls-vazio">Nenhum layout ainda. Arrume as janelas e clique em adicionar.</div>'}
        <button class="ls-add" data-add ${l.length >= MAX_LAYOUTS ? "disabled" : ""}>+ Adicionar layout <span>${l.length}/${MAX_LAYOUTS}</span></button>`;
      posiciona(); const inp = sub.querySelector("input"); if (inp) { inp.focus(); inp.select(); }
    };
    sub.addEventListener("click", async (e) => {
      e.stopPropagation();
      const t = e.target.closest("button"); if (!t) return; const l = lerPresets(), d = t.dataset;
      if (d.ap !== undefined) { menu.remove(); aplicarPreset(+d.ap); }
      else if (d.sv !== undefined) { salvarPreset(+d.sv); }
      else if (d.rn !== undefined) pinta(+d.rn);
      else if (d.rm !== undefined) { const k = +d.rm; if (await confirmar(`Excluir o layout "${l[k].nome}"?`)) { l.splice(k, 1); gravarPresets(l); pinta(); } }
      else if (d.add !== undefined && l.length < MAX_LAYOUTS) { l.push({ nome: "Layout " + (l.length + 1), dock: JSON.parse(JSON.stringify(dock)), alt: altFaixas }); if (gravarPresets(l)) { toast("Layout atual adicionado: use o lápis para renomear"); pinta(l.length - 1); } }
    });
    const fim = (inp) => { const k = +inp.dataset.nome, l = lerPresets(); if (!l[k]) return; l[k].nome = inp.value.trim().slice(0, 30) || l[k].nome; gravarPresets(l); pinta(); };
    sub.addEventListener("keydown", (e) => { if (e.target.matches("input")) { if (e.key === "Enter") { e.preventDefault(); fim(e.target); } else if (e.key === "Escape") { e.stopPropagation(); e.target.dataset.cancel = "1"; pinta(); } } });
    sub.addEventListener("focusout", (e) => { if (e.target.matches?.("input[data-nome]") && !e.target.dataset.cancel && sub.contains(e.target)) fim(e.target); });
    pinta();
  }
  // girar o monitor (ou estreitar a janela) troca para o arranjo guardado daquela posição
  const mqEmPe = matchMedia("(max-width: 1100px), (max-aspect-ratio: 1/1)"), mqDock = matchMedia("(min-width: 600px)");
  const trocouTela = () => { dock = lerDock(); montarDock(); };
  mqEmPe.addEventListener("change", trocouTela); mqDock.addEventListener("change", trocouTela);
  montarDock();

  // tempo da agulha: com o trecho tocando no lugar (aba Vídeo inteiro) o vídeo principal fica parado, então a agulha segue o trecho
  // Arrastar a timeline (20/11/2026): cada movimento do mouse pedia um pulo novo ao vídeo sem esperar o anterior acabar;
  // os pulos se empilhavam (no MP4 e, pior, no ao vivo, que redesenha a composição a cada pulo) e a revisão travava.
  // Agora só um pulo por vez: enquanto um está em andamento, guarda só o último ponto pedido e vai para ele ao terminar.
  // A agulha e o timecode mostram o ponto pedido na hora (alvoSeek), sem esperar o vídeo.
  let alvoSeek = null, seekOcupado = 0;
  const irVideo = (s) => {
    if (!video) return;
    alvoSeek = s;
    if (seekOcupado) return;
    const v = video, tok = seekOcupado = (seekOcupado % 1e6) + 1, alvo = alvoSeek;
    const fim = () => { if (seekOcupado !== tok) return; seekOcupado = 0; v.removeEventListener("seeked", fim); if (alvoSeek != null && alvoSeek !== alvo && video === v) irVideo(alvoSeek); else alvoSeek = null; draw(); };
    v.addEventListener("seeked", fim); setTimeout(fim, 350); // sem "seeked" (já estava no ponto), libera do mesmo jeito
    v.currentTime = alvo;
  };
  const tAtual = () => (ctx?.tocando && ctx.esperando ? ctx.t.ini + ctx.v.currentTime : alvoSeek != null && video?.paused ? alvoSeek : (video?.currentTime || 0));
  const frameNow = () => (video ? Math.floor(tAtual() * fps + 1e-4) : 0);
  const seekFrame = (f) => { if (!video) return; const max = Math.max(0, Math.floor(duration * fps) - 1); f = Math.min(max, Math.max(0, Math.round(f))); irVideo((f + 0.02) / fps); draw(); };
  const draw = () => {
    const f = frameNow(), tot = Math.max(1, duration * fps);
    seguirContexto();
    pontos.tique(); // alfinetes dos comentários: a agulha da edição anda sem avisar por evento
    // leve (20/11/2026): a tela roda a 60 quadros/s e o vídeo a 30: sem quadro novo, não mexe no texto nem na agulha
    const marca = f + "|" + tot + "|" + zoom + "|" + arrastandoTl; if (marca === draw.ult) return; draw.ult = marca;
    $("#tc").textContent = $("#tc-sobre").textContent = $("#tcnote").textContent = tcOf(f, fps);
    $("#tcdur").textContent = duration ? " / " + tcOf(Math.round(duration * fps), fps).replace(/^00:/, "") : "";
    const pct = (f / tot) * 100; head.style.left = pct + "%"; fill.style.width = pct + "%";
    if (zoom > 1 && !arrastandoTl) { // mantém a agulha dentro da parte visível
      const x = (pct / 100) * tlin.clientWidth, a = tl.scrollLeft, b = a + tl.clientWidth;
      if (x < a + 20 || x > b - 20) tl.scrollLeft = x - tl.clientWidth * (video && !video.paused ? 0.25 : 0.5);
    }
    if (video && !video.paused) seguirMarcador(f); // tocando: segue o marcador na janela de revisão, sem parar
  };
  // durante a reprodução, destaca e rola até a nota do marcador que a agulha acabou de passar (na revisão e na timeline)
  let notaSeguida = null;
  function seguirMarcador(f) {
    const notas = rodada?.notas; if (!notas || !notas.length) return;
    let cand = null; for (const n of notas) if (n.frame <= f + 2 && (!cand || n.frame > cand.frame)) cand = n;
    if (!cand || cand.id === notaSeguida) return;
    notaSeguida = cand.id;
    const box = $("#notes"), el = box && box.querySelector(`.note[data-id="${CSS.escape(cand.id)}"]`);
    if (el) { box.querySelectorAll(".note.seguindo").forEach((x) => x.classList.remove("seguindo")); el.classList.add("seguindo"); el.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
    const mk = $("#mks"); if (mk) { mk.querySelectorAll(".mk.ativo").forEach((x) => x.classList.remove("ativo")); mk.querySelector(`.mk[data-ids~="${CSS.escape(cand.id)}"]`)?.classList.add("ativo"); }
  }
  // zoom horizontal: Alt + roda (centrado no mouse) ou o controle deslizante (escala log de 1× a 16×; dois cliques: 1×);
  // a roda sozinha desliza a timeline para os lados
  let zoom = 1, arrastandoTl = false;
  const setZoom = (z, ancoraX) => {
    z = Math.min(16, Math.max(1, z));
    const t = ancoraX == null ? null : (tl.scrollLeft + ancoraX) / tlin.clientWidth; // ponto do tempo sob o mouse
    zoom = z; tl.style.setProperty("--tlz", z); tl.classList.toggle("zoom", z > 1);
    $("#zlbl").textContent = (Math.round(z * 10) / 10) + "×";
    $("#s-zoom").value = Math.round((Math.log(z) / Math.log(16)) * 1000);
    if (linhaTempo && !setZoom.doEditor) linhaTempo.zoom(z, ancoraX);
    drawRuler(); drawWave();
    if (t != null) tl.scrollLeft = t * tlin.clientWidth - ancoraX; else draw();
  };
  let raf = 0, ultConf = 0; const loop = (t) => { draw(); if (t - ultConf > 1000) { ultConf = t; conferirMixer(); } raf = requestAnimationFrame(loop); };

  // timeline como no Premiere: à esquerda o nome de cada faixa com o olho (imagem: só apaga a faixa na timeline, o vídeo
  // da prévia é um arquivo só) ou M / S (som); à direita os blocos de cada faixa (faixas.js lê o HTML do projeto), a
  // onda do som da prévia numa faixa própria e a régua presa no alto. Clique num bloco leva a agulha ao começo dele.
  let faixas = null;
  const LANE_H = 18, MIX_H = 44, REGUA = 23;
  // altura das faixas: controle deslizante ↕ e Shift + roda mudam (0,8 a 4,5, escala log); as faixas também crescem para
  // encher a janela da timeline; dois cliques no controle voltam ao mínimo, em que todas cabem na janela
  let altFaixas = 1;
  const ALT_MIN = 0.4; // faixas de ~18 px, para telas pequenas
  // "todas as faixas cabem na janela" (dois cliques no ↕ e "ver a timeline toda")
  const alturaCabe = () => linhaTempo?.cabe?.() ?? 0.8;
  try { altFaixas = Math.min(4.5, Math.max(ALT_MIN, +localStorage.getItem("rv-faixa-alt") || 1)); } catch {}
  let escalaFaixas = 1; // a altura em uso (a pedida ou a que enche a janela, a maior)
  // dir: +1/−1 (Shift + roda) ou um fator contínuo; valor: a altura exata (controle deslizante)
  function mudarAltura(dir, fator, valor) {
    altFaixas = Math.min(4.5, Math.max(ALT_MIN, valor ?? (fator ? escalaFaixas * fator : dir > 0 ? escalaFaixas * 1.25 : escalaFaixas / 1.25)));
    try { localStorage.setItem("rv-faixa-alt", altFaixas); } catch {}
    linhaTempo?.altura(altFaixas);
    drawFaixas();
  }
  const chavePistas = "rv-pistas:" + id;
  let pistas = { oculto: {}, mute: {}, solo: {} };
  try { pistas = { ...pistas, ...JSON.parse(localStorage.getItem(chavePistas)) }; } catch {}
  pistas.oculto = {}; // o olho vale só nesta visita: uma camada escondida e esquecida pareceria defeito do vídeo
  let faixaSel = null; // fid da faixa selecionada na timeline (clique no nome ou num bloco): os atalhos "da faixa" (atalhos.js) valem para ela
  const guardarPistas = () => { try { localStorage.setItem(chavePistas, JSON.stringify({ mute: pistas.mute, solo: pistas.solo })); } catch {} };
  // botões da coluna de nomes da linha do tempo (edicao.js): olho nas camadas de imagem, M / S nas de som
  const CAMADAS = { efeitos: "Efeitos", legendas: "Legendas", textos: "Textos", graficos: "Gráficos", recortes: "Recortes", cortes: "Filmagem", fundos: "Fundos" };
  function pistaDaLinha(fid) {
    if (CAMADAS[fid]) return { oculta: !!pistas.oculto[fid], apagada: !!pistas.oculto[fid] };
    if (!["voz", "trilha", "sfx", "mix"].includes(fid)) return null; // "Sem marca" não tem como esconder
    const m = !!pistas.mute[fid], mix = fid === "mix";
    return { m, s: mix ? null : !!pistas.solo[fid], apagada: mix ? m : !tocaPista(fid) };
  }
  function alternarPista(acao, fid) {
    if (acao === "olho") {
      pistas.oculto[fid] = !pistas.oculto[fid]; aplicarOlho();
      if (pistas.oculto[fid] && !video?.__vivo) toast("O olho vale na Prévia rápida: o render é um vídeo pronto.");
      return;
    }
    const alvo = acao === "m" ? pistas.mute : pistas.solo; alvo[fid] = !alvo[fid]; guardarPistas(); aplicarSom();
  }
  function aplicarOlho() {
    somNota();
    if (!video?.__vivo) return;
    const recortes = (faixas?.faixas || []).find((f) => f.id === "recortes")?.blocos.map((b) => String(b.det || "").split(" · ")[0]) || [];
    video.esconder(Object.keys(CAMADAS).filter((c) => pistas.oculto[c]), recortes);
  }
  async function carregarFaixas() {
    drawFaixas();
    const rel = modoVivo() ? "" : videoRel;
    try { faixas = await api(`/api/projects/${id}/faixas?file=${encodeURIComponent(rel || "")}`); } catch (e) { faixas = { erro: e.message }; }
    if (proj.type === "hyperframes") try { ajustesN = (await api(`/api/projects/${id}/timeline-ajustes`)).ajustes.length; } catch {}
    atualizarBotoesTL();
    drawFaixas(); aplicarSom();
  }
  // ---- timeline editável (HyperFrames): mover, aparar, dividir e trocar de faixa gravam no HTML do projeto pelo servidor
  // (timeline.js) e entram em AJUSTES-TIMELINE.json, que o Claude lê como "feito pelo editor". O vídeo da prévia é um MP4
  // pronto: a mudança aparece nele só depois de renderizar (o som já muda na hora, o mixer da revisão toca as faixas).
  var editandoTL = false, ajustesN = 0; // var: drawFaixas pode rodar antes desta linha (redimensionar a janela)
  try { editandoTL = localStorage.getItem("rv-tl-ed") === "1"; } catch {}
  const FX_VIS = ["efeitos", "legendas", "textos", "graficos", "fundos", "textos-graficos"], FX_SOM = ["voz", "trilha", "sfx"];
  const NOMES_FX = { efeitos: "Efeitos", legendas: "Legendas", textos: "Textos", graficos: "Gráficos", fundos: "Fundos", "textos-graficos": "Sem marca", voz: "Voz", trilha: "Trilha", sfx: "Efeitos sonoros" };
  function atualizarBotoesTL() {
    const b = $("#tl-ed"), d = $("#tl-desf"); if (!b) return;
    b.hidden = proj.type !== "hyperframes";
    b.classList.toggle("on", editandoTL); b.innerHTML = simb(editandoTL ? "✎ Editando faixas" : "✎ Editar faixas");
    d.hidden = !ajustesN; d.innerHTML = `${ic("desfazer")} Desfazer (${ajustesN})`;
    $("#lanes")?.classList.toggle("editando", editandoTL);
  }
  const blocoDe = (el) => { const f = (faixas?.faixas || []).find((x) => x.id === el.dataset.f); return f ? { f, b: f.blocos[+el.dataset.i] } : null; };
  async function editarTL(op, f, b, extra) {
    try {
      const r = await api(`/api/projects/${id}/timeline-editar`, { method: "POST", body: { op, ed: b.ed, nome: b.nome, dur: b.dur, faixaAtual: f.id, ...extra } });
      toastAcao(`${r.texto}. Renderize a prévia para ver no vídeo.`, "Desfazer", desfazerTL);
    } catch (e) { toast("Não deu: " + e.message); }
    await carregarFaixas();
  }
  async function desfazerTL() {
    try { const r = await api(`/api/projects/${id}/timeline-desfazer`, { method: "POST", body: {} }); toast("Desfeito: " + r.texto); } catch (e) { toast("Não deu: " + e.message); }
    await carregarFaixas();
  }
  function drawFaixas() {
    const lanes = $("#lanes"), cab = $("#tlcabin"), tot = duration || faixas?.total || 1, tc = (s) => tcOf(Math.round(s * fps), fps);
    const lista = (faixas?.faixas || []).map((f) => {
      // blocos que se sobrepõem descem de linha (até 3), como as trilhas alternadas do Premiere
      const fins = [], linha = f.blocos.map((b) => {
        let i = fins.findIndex((fim) => fim <= b.ini + 0.001);
        if (i < 0) i = fins.length < 3 ? fins.length : fins.indexOf(Math.min(...fins));
        fins[i] = b.ini + b.dur; return i;
      });
      return { ...f, linha, n: Math.max(1, ...linha.map((i) => i + 1)) };
    });
    const avisos = !faixas || faixas.erro || faixas.desatualizado ? 1 : 0;
    // a onda do som da prévia (mix pronto) só aparece se o projeto não tiver faixas de som (vídeo importado)
    const comMix = !lista.some((f) => f.tipo === "audio");
    const base = lista.reduce((t, f) => t + f.n * LANE_H, 0) + (comMix ? MIX_H : 0) || LANE_H, fixo = REGUA + avisos * 18 + 2 * (lista.length + (comMix ? 1 : 0));
    const encher = tl.clientHeight > 0 ? (tl.clientHeight - fixo - 1) / base : 0;
    escalaFaixas = Math.min(4.5, Math.max(altFaixas, encher, ALT_MIN));
    const LH = Math.round(LANE_H * escalaFaixas), MH = Math.round(MIX_H * escalaFaixas);
    const sAlt = $("#s-alt"); if (sAlt && document.activeElement !== sAlt) sAlt.value = Math.round((Math.log(escalaFaixas / ALT_MIN) / Math.log(4.5 / ALT_MIN)) * 1000);
    lanes.style.setProperty("--lh", px(LH)); lanes.style.setProperty("--fs", px(Math.min(12, 9 * Math.sqrt(escalaFaixas))));
    let y = 0, h = "", hc = "";
    const pista = (f, n, extra) => `<div class="pista ${f.tipo} f-${f.id} ${pistas.oculto[f.id] ? "oculta" : ""}" style="top:${REGUA + y}px;height:${n}px">${extra}</div>`;
    const msg = (t, cls = "") => { h += `<div class="lane-msg ${cls}" style="top:${y}px">${esc(t)}</div>`; hc += `<div class="pista" style="top:${REGUA + y}px;height:18px"></div>`; y += 18; };
    const linhaDe = (f) => {
      const n = f.n * LH;
      const dicaEd = (b) => !editandoTL ? "" : !b.ed ? "\n(não editável aqui)"
        : b.ed.ops.includes("mover") ? "\nArraste: mover · bordas: aparar · botão direito: dividir e mais"
        : b.ed.ops.includes("fim") ? "\nElemento animado: só apara o fim e troca de faixa (a animação não acompanharia uma mudança de lugar)"
        : "\nSó troca de faixa (o tempo vem do grupo dele)";
      h += `<div class="lane ${f.tipo} f-${f.id} ${pistas.oculto[f.id] ? "oculta" : ""}" style="top:${y}px;height:${n}px">${f.blocos.map((b, i) =>
        `<i class="blk${editandoTL && b.ed ? " ed" : ""}" data-t="${b.ini}" data-f="${f.id}" data-i="${i}" style="left:${(b.ini / tot) * 100}%;width:${(b.dur / tot) * 100}%;top:${f.linha[i] * LH + 2}px" title="${esc(`${f.nome}: ${b.nome}\n${tc(b.ini)} → ${tc(b.ini + b.dur)} (${b.dur.toFixed(2)} s)\n${b.det}${dicaEd(b)}`)}">${editandoTL && b.ed?.ops.includes("inicio") ? `<s class="h h-i"></s>` : ""}<b>${esc(b.nome)}</b>${editandoTL && b.ed?.ops.includes("fim") ? `<s class="h h-f"></s>` : ""}</i>`).join("")}</div>`;
      hc += pista(f, n, f.tipo === "video"
        ? `<button class="pb olho ${pistas.oculto[f.id] ? "" : "on"}" data-olho="${f.id}" title="Mostrar / esconder esta faixa na timeline (encolhe a faixa; o vídeo da prévia é um arquivo só e não muda)">${ic(pistas.oculto[f.id] ? "olhooff" : "olho")}</button><span class="pn-nome">${esc(f.nome)}</span>`
        : `<span class="pn-nome">${esc(f.nome)}</span><button class="pb m ${pistas.mute[f.id] ? "on" : ""}" data-m="${f.id}" title="Mute: cala esta faixa">M</button><button class="pb s ${pistas.solo[f.id] ? "on" : ""}" data-s="${f.id}" title="Solo: toca só as faixas em solo">S</button>`);
      y += n + 2;
    };
    if (!faixas) msg("Lendo as faixas do projeto…");
    else if (faixas.erro) msg(faixas.erro);
    else if (faixas.desatualizado && ajustesN) msg(`Você mexeu na timeline (${ajustesN} ajuste${ajustesN > 1 ? "s" : ""}): as faixas já mostram a mudança; renderize a prévia para ver no vídeo.`, "aviso");
    else if (faixas.desatualizado) msg("O projeto mudou depois desta prévia: as faixas podem não bater com o vídeo.", "aviso");
    lista.filter((f) => f.tipo === "video").forEach(linhaDe);
    const mixY = y;
    if (comMix) h += `<div class="lane audio mix" style="top:${y}px;height:${MH}px"></div>`;
    if (comMix) hc += pista({ tipo: "audio", id: "mix" }, MH, `<span class="pn-nome" title="O som do vídeo da prévia, já mixado">Prévia (mix)</span><button class="pb m ${pistas.mute.mix ? "on" : ""}" data-m="mix" title="Mute: cala o som da prévia">M</button>`);
    if (comMix) y += MH + 2;
    lista.filter((f) => f.tipo === "audio").forEach(linhaDe);
    lanes.innerHTML = h; cab.innerHTML = hc;
    tlin.style.height = REGUA + y + "px";
    Object.assign($("#wave").style, { top: px(REGUA + mixY + 2), height: px(MH - 4), display: comMix ? "" : "none" });
    $("#aud-av").style.top = px(comMix ? REGUA + mixY + MH - 6 : REGUA); // avisos da checagem de áudio: sob a régua
    tl.style.setProperty("--tlv", px(Math.max(40, tl.clientHeight - 26)));
    drawWave();
  }
  tl.addEventListener("scroll", () => { $("#tlcabin").style.transform = `translateY(${-tl.scrollTop}px)`; });
  // pinça do touchpad: chega como roda com Ctrl e valores quebrados (a roda do mouse com Ctrl vem em passos inteiros)
  const ehPinca = (e) => (e.ctrlKey || e.metaKey) && !Number.isInteger(e.deltaY);
  // na coluna de nomes a roda (com ou sem Ctrl) sobe e desce nas faixas; Shift + roda muda a altura
  $("#tlcab").addEventListener("wheel", (e) => {
    e.preventDefault();
    if (e.shiftKey) { const d = e.deltaY || e.deltaX; if (d) mudarAltura(d < 0 ? 1 : -1); }
    else tl.scrollTop += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
  }, { passive: false });
  $("#lanes").addEventListener("pointerdown", (ev) => {
    const el = ev.target.closest(".blk"); if (!el) return;
    ev.stopPropagation();
    const alvo = blocoDe(el), irPara = () => { video?.pause(); seekFrame(+el.dataset.t * fps); };
    if (!editandoTL || !alvo?.b?.ed || ev.button !== 0) { if (ev.button === 0) irPara(); return; }
    ev.preventDefault();
    const { f, b } = alvo, ops = b.ed.ops, tot = duration || faixas?.total || 1;
    const pps = $("#lanes").getBoundingClientRect().width / tot; // pixels por segundo (muda com o zoom)
    const modo = ev.target.classList.contains("h-i") ? "inicio" : ev.target.classList.contains("h-f") ? "fim" : ops.includes("mover") ? "mover" : "faixa";
    // encaixe (como no Premiere): começo/fim do vídeo, cursor e as bordas dos outros blocos, a até 8 px
    const pontos = [0, tot, video ? video.currentTime : 0, ...faixas.faixas.flatMap((x) => x.blocos.filter((o) => o !== b).flatMap((o) => [o.ini, o.ini + o.dur]))];
    const encaixa = (t) => { let melhor = t, dist = 8 / pps; for (const p of pontos) if (Math.abs(p - t) < dist) { dist = Math.abs(p - t); melhor = p; } return melhor; };
    const x0 = ev.clientX; let mexeu = false, nIni = b.ini, nFim = b.ini + b.dur, laneAlvo = null;
    try { el.setPointerCapture(ev.pointerId); } catch {} el.classList.add("arrastando");
    const pct = (s) => (s / tot) * 100 + "%";
    const mover = (e) => {
      const dt = (e.clientX - x0) / pps;
      if (Math.abs(e.clientX - x0) > 3) mexeu = true;
      if (modo === "mover") {
        let ini = Math.max(0, b.ini + dt); const a = encaixa(ini), z = encaixa(ini + b.dur) - b.dur;
        nIni = Math.max(0, Math.abs(a - ini) <= Math.abs(z - ini) ? a : z); el.style.left = pct(nIni);
      } else if (modo === "inicio") {
        nIni = Math.min(b.ini + b.dur - 0.05, Math.max(0, encaixa(b.ini + dt))); el.style.left = pct(nIni); el.style.width = pct(b.ini + b.dur - nIni);
      } else if (modo === "fim") {
        nFim = Math.max(b.ini + 0.05, encaixa(b.ini + b.dur + dt)); el.style.width = pct(nFim - b.ini);
      }
      if (ops.includes("faixa") && (modo === "mover" || modo === "faixa")) { // levar para outra faixa do mesmo tipo
        const l = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.classList?.contains("lane"));
        const lid = l && [...l.classList].find((c) => c.startsWith("f-"))?.slice(2);
        const ok = !!lid && lid !== f.id && (f.tipo === "audio" ? FX_SOM : FX_VIS).includes(lid);
        document.querySelectorAll(".lane.solta").forEach((x) => x.classList.remove("solta"));
        laneAlvo = ok ? lid : null;
        if (ok) { l.classList.add("solta"); mexeu = true; }
      }
    };
    el.addEventListener("pointermove", mover);
    el.addEventListener("pointerup", () => {
      el.removeEventListener("pointermove", mover); el.classList.remove("arrastando");
      document.querySelectorAll(".lane.solta").forEach((x) => x.classList.remove("solta"));
      if (!mexeu) return irPara();
      if (laneAlvo) return editarTL("faixa", f, b, { faixa: laneAlvo });
      if (modo === "mover" && Math.abs(nIni - b.ini) > 0.0005) return editarTL("mover", f, b, { ini: nIni });
      if (modo === "inicio" && Math.abs(nIni - b.ini) > 0.0005) return editarTL("inicio", f, b, { ini: nIni });
      if (modo === "fim" && Math.abs(nFim - b.ini - b.dur) > 0.0005) return editarTL("fim", f, b, { fim: nFim });
      drawFaixas();
    }, { once: true });
  });
  // botão direito no bloco (editando): dividir no cursor, levar começo/fim até o cursor, trocar de faixa
  $("#lanes").addEventListener("contextmenu", (ev) => {
    const el = ev.target.closest(".blk"); if (!el || !editandoTL) return;
    const alvo = blocoDe(el); if (!alvo?.b?.ed) return;
    ev.preventDefault();
    const { f, b } = alvo, ops = b.ed.ops, t = video ? video.currentTime : 0, tc = (s) => tcOf(Math.round(s * fps), fps);
    const dentro = t > b.ini + 0.04 && t < b.ini + b.dur - 0.04, itens = [];
    if (ops.includes("cortar")) itens.push(["cortar", `✂ Dividir no cursor (${tc(t)})`, !dentro, { t }]);
    if (ops.includes("inicio")) itens.push(["inicio", "Começo até o cursor", !(t < b.ini + b.dur - 0.05), { ini: t }]);
    if (ops.includes("fim")) itens.push(["fim", "Fim até o cursor", !(t > b.ini + 0.05), { fim: t }]);
    if (ops.includes("mover")) itens.push(["mover", "Mover o começo para o cursor", false, { ini: t }]);
    if (ops.includes("faixa")) for (const x of (f.tipo === "audio" ? FX_SOM : FX_VIS)) if (x !== f.id) itens.push(["faixa", `Levar para ${NOMES_FX[x]}`, false, { faixa: x }]);
    document.querySelectorAll(".cl-menu").forEach((x) => x.remove());
    const m = document.createElement("div"); m.className = "cl-menu tl-menu";
    m.innerHTML = `<div class="cl-h">${esc(b.nome)}</div>` + itens.map(([op, rot, off], i) => `<button data-i="${i}" ${off ? "disabled" : ""}><b>${simb(esc(rot))}</b></button>`).join("");
    document.body.appendChild(m);
    m.style.top = Math.min(ev.clientY, window.innerHeight - m.offsetHeight - 8) + "px";
    m.style.left = Math.min(ev.clientX, window.innerWidth - m.offsetWidth - 8) + "px";
    const fecha = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener("pointerdown", fecha, true); } };
    setTimeout(() => document.addEventListener("pointerdown", fecha, true));
    m.onclick = (e) => {
      const bt = e.target.closest("[data-i]"); if (!bt || bt.disabled) return;
      m.remove(); document.removeEventListener("pointerdown", fecha, true);
      const [op, , , extra] = itens[+bt.dataset.i];
      editarTL(op, f, b, extra);
    };
  });
  $("#tl-ed").onclick = (e) => {
    e.currentTarget.blur();
    editandoTL = !editandoTL; try { localStorage.setItem("rv-tl-ed", editandoTL ? "1" : "0"); } catch {}
    atualizarBotoesTL(); drawFaixas();
    if (editandoTL) toast("Editando: arraste, apare pelas bordas, botão direito para dividir. Vai direto para o projeto.");
  };
  $("#tl-desf").onclick = (e) => { e.currentTarget.blur(); desfazerTL(); };
  $("#tlcab").addEventListener("click", (ev) => {
    const b = ev.target.closest(".pb"); if (!b) return;
    b.blur();
    if (b.dataset.olho) pistas.oculto[b.dataset.olho] = !pistas.oculto[b.dataset.olho];
    else if (b.dataset.m) pistas.mute[b.dataset.m] = !pistas.mute[b.dataset.m];
    else if (b.dataset.s) pistas.solo[b.dataset.s] = !pistas.solo[b.dataset.s];
    guardarPistas(); drawFaixas(); if (!b.dataset.olho) aplicarSom();
  });

  // mixer: com M ou S numa faixa de som, o som da prévia (já mixado) cala e o EditClau toca cada faixa a partir dos
  // arquivos originais (mp3 leve feito pelo servidor), cada trecho no seu tempo, com volume, fades e velocidade do HTML
  const mixer = { ctx: null, buf: new Map(), fontes: [], t0: 0, c0: 0, carregando: false };
  const pistasSom = () => (faixas?.faixas || []).filter((f) => f.tipo === "audio");
  const mixerAtivo = () => pistasSom().some((f) => pistas.mute[f.id] || pistas.solo[f.id]);
  const tocaPista = (fid) => !pistas.mute[fid] && (!pistasSom().some((f) => pistas.solo[f.id]) || pistas.solo[fid]);
  function somNota() {
    const el = $("#tl-somnota"), ativo = mixerAtivo();
    const escondidas = Object.keys(CAMADAS).filter((c) => pistas.oculto[c]).map((c) => CAMADAS[c]);
    const som = mixer.carregando ? "Carregando o som das faixas…" : ativo ? "Som: faixas separadas (M/S)" : pistas.mute.mix ? "Som da prévia calado" : "";
    el.hidden = !som && !escondidas.length;
    el.textContent = [som, escondidas.length ? "Escondido na Prévia rápida: " + escondidas.join(", ") : ""].filter(Boolean).join(" · ");
  }
  function aplicarSom() {
    aplicarOlho(); if (!video) return;
    const ativo = mixerAtivo();
    video.muted = ativo || (!pistasSom().length && !!pistas.mute.mix);
    if (!ativo) return pararMixer();
    prepararMixer().then(() => { if (video && !video.paused && mixerAtivo()) tocarMixer(); });
  }
  async function prepararMixer() {
    grafoSom();
    const srcs = [...new Set(pistasSom().flatMap((f) => f.blocos.map((b) => b.som?.src).filter(Boolean)))].filter((s) => !mixer.buf.has(s));
    if (!srcs.length) return;
    mixer.carregando = true; somNota();
    await Promise.all(srcs.map(async (s) => {
      try {
        const r = await fetch(`/api/projects/${id}/som-faixa?file=${encodeURIComponent(s)}`);
        if (!r.ok) throw new Error();
        mixer.buf.set(s, await mixer.ctx.decodeAudioData(await r.arrayBuffer()));
      } catch { mixer.buf.set(s, null); }
    }));
    mixer.carregando = false; somNota();
  }
  function pararMixer() { mixer.fontes.forEach((n) => { try { n.stop(); } catch {} }); mixer.fontes = []; }
  function tocarMixer() {
    pararMixer();
    if (!video || video.paused || !mixer.ctx || !mixerAtivo()) return;
    const ctx = mixer.ctx; if (ctx.state === "suspended") ctx.resume();
    const t = video.currentTime, vel = video.playbackRate || 1, agora = ctx.currentTime + 0.03;
    mixer.t0 = t; mixer.c0 = agora;
    for (const f of pistasSom()) {
      if (!tocaPista(f.id)) continue;
      for (const b of f.blocos) {
        const s = b.som, buf = s && mixer.buf.get(s.src);
        if (!buf || b.ini + b.dur <= t) continue;
        const dentro = Math.max(0, t - b.ini), off = s.media + dentro * s.rate;
        if (off >= buf.duration) continue;
        const ini = agora + Math.max(0, b.ini - t) / vel, resta = b.dur - dentro, fim = ini + resta / vel;
        const src = ctx.createBufferSource(), g = ctx.createGain();
        src.buffer = buf; src.playbackRate.value = s.rate * vel; src.connect(g).connect(mixer.saida);
        // volume e fades no tempo do vídeo
        const vIni = s.fi && dentro < s.fi ? (s.vol * dentro) / s.fi : s.vol;
        g.gain.setValueAtTime(vIni, ini);
        if (s.fi && dentro < s.fi) g.gain.linearRampToValueAtTime(s.vol, ini + (s.fi - dentro) / vel);
        if (s.fo) { const fo = Math.min(s.fo, resta); g.gain.setValueAtTime(fo < s.fo ? (s.vol * fo) / s.fo : s.vol, fim - fo / vel); g.gain.linearRampToValueAtTime(0, fim); }
        src.start(ini, off, resta * s.rate);
        mixer.fontes.push(src);
      }
    }
  }
  // medidor de picos (como o do Premiere): todo o som que sai (prévia e faixas soltas) passa por um ponto só, medido
  // em dois canais; o vídeo entra no grafo só com o áudio do navegador já liberado, senão ele ficaria mudo
  function grafoSom() {
    mixer.ctx ||= new AudioContext();
    if (!mixer.saida) {
      const ctx = mixer.ctx, sp = ctx.createChannelSplitter(2);
      mixer.saida = ctx.createGain(); Object.assign(mixer.saida, { channelCount: 2, channelCountMode: "explicit", channelInterpretation: "speakers" });
      mixer.medir = [ctx.createAnalyser(), ctx.createAnalyser()];
      mixer.medir.forEach((an, i) => { an.fftSize = 1024; sp.connect(an, i); });
      mixer.saida.connect(sp); mixer.saida.connect(ctx.destination);
    }
    return mixer.ctx;
  }
  async function videoNoMedidor() {
    if (!video || video.__medidor) return;
    const ctx = grafoSom();
    if (ctx.state !== "running") { try { await ctx.resume(); } catch {} }
    if (ctx.state !== "running" || !video || video.__medidor) return;
    try { ctx.createMediaElementSource(video).connect(mixer.saida); video.__medidor = true; } catch {}
  }
  const medidor = { nivel: [-90, -90], pico: [-90, -90], picoT: [0, 0], t: 0, raf: 0, buf: new Float32Array(1024) };
  function desenharMedidor(t) {
    medidor.raf = requestAnimationFrame(desenharMedidor);
    const cv = $("#medidor"); if (!cv || !cv.clientHeight) return;
    const dt = Math.min(0.1, (t - (medidor.t || t)) / 1000); medidor.t = t;
    for (let c = 0; c < 2; c++) {
      let db = -90;
      if (mixer.medir && video && !video.paused) { mixer.medir[c].getFloatTimeDomainData(medidor.buf); let m = 0; for (const v of medidor.buf) m = Math.max(m, Math.abs(v)); db = m > 0 ? 20 * Math.log10(m) : -90; }
      medidor.nivel[c] = Math.max(db, medidor.nivel[c] - 24 * dt); // cai 24 dB/s
      if (db >= medidor.pico[c] || t - medidor.picoT[c] > 1500) { medidor.pico[c] = Math.max(db, medidor.nivel[c]); medidor.picoT[c] = t; }
    }
    const dpr = (window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    // leve (20/11/2026): parado e sem mudança, não redesenha (antes repintava o canvas 60×/s mesmo com o vídeo pausado)
    const a0 = audioCheck, assin = [Math.round(medidor.nivel[0] * 2), Math.round(medidor.nivel[1] * 2), Math.round(medidor.pico[0] * 2), Math.round(medidor.pico[1] * 2), w, h, dpr, a0?.lufs, a0?.pico, a0?.analisando, a0?.semAudio, a0?.avisos?.length, document.documentElement.dataset.tema].join("|");
    if (assin === medidor.assin) return; medidor.assin = assin;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const compacto = h < 150, topo = compacto ? 8 : 44, base = h - 6, alt = Math.max(4, base - topo), yDe = (db) => topo + (Math.min(60, Math.max(0, -db)) / 60) * alt; // escala de 0 a −60 dB
    // as barras e a escala preenchem a largura da coluna (acompanham o redimensionamento do medidor)
    const padR = 5, gutter = Math.max(15, Math.min(26, w * 0.32)), x0 = gutter, larg = Math.max(6, w - gutter - padR);
    const gap = Math.max(2, Math.min(10, larg * 0.08)), barW = (larg - gap) / 2, cxBars = x0 + larg / 2;
    // cabeçalho: volume (LUFS) e pico medidos pelo servidor a cada prévia; o botão "Áudio ✓" virou esta leitura (clique abre os avisos).
    // avisos aparecem pela cor laranja do número; clipping ao vivo continua na marca de pico vermelha das barras
    const a = audioCheck;
    g.textAlign = "center";
    if (compacto) {} // pouca altura: só as barras (o LUFS volta quando a timeline crescer)
    else if (a && a.analisando) { g.fillStyle = corTema("--mute"); g.font = "600 8px " + corTema("--fonte"); g.fillText("medindo…", cxBars, 22); }
    else if (a && a.semAudio) { g.fillStyle = corTema("--mute"); g.font = "600 8px " + corTema("--fonte"); g.fillText("sem áudio", cxBars, 22); }
    else if (a && a.lufs != null) {
      const warn = a.avisos && a.avisos.length;
      g.fillStyle = warn ? corTema("--warn") : corTema("--ink"); g.font = "700 11px " + corTema("--fonte"); g.fillText(a.lufs.toFixed(1), cxBars, 17);
      g.fillStyle = corTema("--mute"); g.font = "600 7px " + corTema("--fonte"); g.fillText("LUFS", cxBars, 25);
      if (a.pico != null) { g.fillStyle = a.pico > -1 ? "#ef4444" : corTema("--mute"); g.font = "600 8px " + corTema("--fonte"); g.fillText("pk " + a.pico.toFixed(1), cxBars, 36); }
    }
    g.font = "600 8px " + corTema("--fonte"); g.fillStyle = corTema("--mute"); g.textAlign = "right";
    let yUlt = -99; // rótulos que não cabem (timeline baixa) ficam só como traço
    for (const d of [0, -6, -12, -18, -24, -36, -48]) { const y = yDe(d); if (y - yUlt >= 10) { g.fillText(String(-d), x0 - 5, y + 3); yUlt = y; } g.fillRect(x0 - 3, y, 3, 1); }
    const grad = g.createLinearGradient(0, base, 0, topo);
    grad.addColorStop(0, "#22c55e"); grad.addColorStop(0.75, "#22c55e"); grad.addColorStop(0.85, "#eab308"); grad.addColorStop(0.95, "#ef4444");
    for (let c = 0; c < 2; c++) {
      const x = x0 + c * (barW + gap), n = Math.max(-60, medidor.nivel[c]);
      g.fillStyle = "rgba(142,154,198,.12)"; g.fillRect(x, topo, barW, alt);
      g.fillStyle = grad; g.fillRect(x, yDe(n), barW, base - yDe(n));
      if (medidor.pico[c] > -60) { g.fillStyle = medidor.pico[c] > -1 ? "#ef4444" : corTema("--ink"); g.fillRect(x, yDe(medidor.pico[c]) - 1, barW, 2); }
    }
  }
  medidor.raf = requestAnimationFrame(desenharMedidor);
  // o medidor virou o selo de áudio: clicar abre os avisos da checagem (LUFS/pico/silêncios/trilha × voz)
  { const cv = $("#medidor"); if (cv) { cv.style.cursor = "pointer"; cv.onclick = () => { if (audioCheck && !audioCheck.semAudio && !audioCheck.analisando) abrirAudioModal(audioCheck); }; } }
  // largura do medidor ajustável (alça à esquerda dele; duplo clique volta ao padrão); fica guardada no navegador
  (() => {
    const grip = $("#medidor-grip"), corpo = $("#medidor")?.closest(".tl-corpo"); if (!grip || !corpo) return;
    const MINW = 36, MAXW = 180, set = (w) => corpo.style.setProperty("--medidor-w", Math.max(MINW, Math.min(MAXW, Math.round(w))) + "px");
    try { const s = parseFloat(localStorage.getItem("medidor-w")); if (s) set(s); } catch {}
    grip.addEventListener("pointerdown", (e) => {
      e.preventDefault(); try { grip.setPointerCapture(e.pointerId); } catch {} grip.classList.add("on");
      const w0 = $("#medidor").getBoundingClientRect().width, x0 = e.clientX;
      grip.onpointermove = (m) => set(w0 + (x0 - m.clientX)); // arrastar para a esquerda alarga o medidor
      grip.onpointerup = () => { grip.onpointermove = grip.onpointerup = null; grip.classList.remove("on"); try { localStorage.setItem("medidor-w", parseFloat(getComputedStyle(corpo).getPropertyValue("--medidor-w")) || 46); } catch {} };
    });
    grip.addEventListener("dblclick", () => { corpo.style.removeProperty("--medidor-w"); try { localStorage.removeItem("medidor-w"); } catch {} });
  })();

  // o vídeo manda no tempo: se o som das faixas escorregar mais de 0,12 s, recomeça no ponto certo
  const conferirMixer = () => {
    if (!mixer.fontes.length || !video || video.paused) return;
    const esperado = mixer.t0 + (mixer.ctx.currentTime - mixer.c0) * (video.playbackRate || 1);
    if (Math.abs(esperado - video.currentTime) > 0.12) tocarMixer();
  };

  // revisão ao vivo (padrão em HyperFrames): o tocador do HyperFrames toca o HTML do projeto, sem esperar render (aovivo.js). O MP4
  // continua valendo para aprovar e exportar (botão Ao vivo/MP4).
  function modoVivo() {
    if (proj.type !== "hyperframes") return false;
    try { return localStorage.getItem("rv-modo") !== "mp4"; } catch { return true; }
  }
  // linha do tempo só de ver (edicao.js), na janela da timeline: os blocos das faixas, as notas, os trechos e a agulha
  var linhaTempo = null; // var: a limpeza da revisão pode rodar antes desta linha
  function tirarLinha() {
    linhaTempo?.destruir(); linhaTempo = null;
    document.querySelector(".pn-tl")?.classList.remove("com-edicao"); document.querySelector(".ed-raiz-rev")?.remove();
  }
  function montarLinha() {
    tirarLinha();
    if (proj.type !== "hyperframes" && proj.type !== "video") return;
    const tl = document.querySelector(".pn-tl"); tl.classList.add("com-edicao");
    pintarFaixasB(); // a escolha de recolher vale a partir daqui
    const raiz = document.createElement("div"); raiz.className = "ed-raiz-rev";
    // faixa do trecho na régua e ações da seleção I/O: não deixam o clique virar "arrastar a agulha" e abrem/ligam o trecho
    raiz.addEventListener("pointerdown", (e) => { if (e.target.closest("[data-trecho],[data-trv]")) e.stopPropagation(); }, true);
    raiz.addEventListener("click", (e) => { const s = e.target.closest("[data-trecho]"); if (s) { e.stopPropagation(); location.hash = "#/p/" + s.dataset.trecho; return; } if (e.target.closest("[data-trv]")) { e.stopPropagation(); acaoTrecho(e); } });
    tl.querySelector(".tl-corpo").insertBefore(raiz, $("#medidor-grip"));
    // estilo dos marcadores de nota na régua: "c" (traços finos) é o padrão; a escolha fica neste PC
    // marcadores de nota na régua: um estilo só, o "p" (bolinha para nota escrita, pino pequeno para comentário, traço pela timeline inteira), padrão desde 21/12/2026. Os outros (a, b, c, d, r, l, g) ficam guardados no edicao.js/css, sem seletor
    const estiloNotas = () => "p";
    linhaTempo = montarLinhaDoTempo(id, { raiz, estiloNotas, grande: () => rv.classList.contains("tl-min"), pista: pistaDaLinha, alternar: alternarPista, faixaSel: () => faixaSel, selecionarFaixa: (f) => { faixaSel = f; },
      tempo: () => tAtual(), arquivo: () => videoRel, duracao: () => duration, tocando: () => !!video && (!video.paused || !!ctx?.tocando),
      trechos: () => trechosDe().map((x) => ({ id: x.id, nome: x.nome, ini: x.ini, fim: x.fim, ctx: ctx?.t.id === x.id, previa: !!x.previa })),
      trechoSel: () => ({ ini: trechoSel.ini, fim: trechoSel.fim, ok: trechoSel.ini != null && trechoSel.fim != null, rotulo: (trechoSel.ini != null ? fmtSeg(trechoSel.ini) : "…") + "–" + (trechoSel.fim != null ? fmtSeg(trechoSel.fim) : "…") }),
      seek: (s) => { if (!video) return; if (!video.paused) video.pause(); irVideo(s); draw(); },
      aoCarregar: () => { drawRuler(); drawMarks(); linhaTempo?.altura(altFaixas); if (zoom > 1) linhaTempo?.zoom(zoom); },
      aoZoom: (f, rx) => setZoom(zoom * f, rx),
      aoAltura: (dir) => mudarAltura(dir),
      zoomMudou: (z) => { setZoom.doEditor = true; try { setZoom(z); } finally { setZoom.doEditor = false; } },
      notas: () => (indiceCor(rodada?.notas), rodada?.notas || []).map((n) => ({ cor: corNota(n), id: n.id, t: n.frame / fps, tc: tcOf(n.frame, fps), texto: n.texto, feito: n.status === "feito", num: n.ponto?.num })),
      moverNota: (nid, s, copia) => { const n = rodada?.notas.find((x) => x.id === nid); if (!n) return; video?.pause(); const maxF = Math.max(0, Math.floor(duration * fps) - 1); moverNotaPara(n, Math.min(maxF, Math.max(0, Math.round(s * fps))), copia, rodada.notas.filter((x) => x !== n && x.frame === n.frame)); },
      clicarNota: (nid) => { const n = rodada?.notas.find((x) => x.id === nid); if (!n) return; selNote = n.id; seekFrame(n.frame); renderNotes(); mostrarNota(); } });
  }
  function mountVideo(voltarAoFrame = 0) {
    player.innerHTML = "";
    pararMixer(); faixas = null; carregarFaixas();
    pintarModo();
    montarLinha();
    if (modoVivo()) { montarVivo(voltarAoFrame); return; }
    if (!videoRel) {
      player.innerHTML = aguardandoClaude(proj)
        ? vazioUi("filme", "Ainda sem prévia", "O Claude ainda não montou este vídeo. Inicie a sessão com o pedido: quando ela terminar, a prévia aparece aqui sozinha.", `<button class="primary bt-m" id="b-iniciar" hidden>${ic("claude")} Iniciar a sessão do Claude</button><button class="bt-m" id="b-irmont">Abrir a Montagem</button>`, "solto")
        : vazioUi("filme", "Nenhuma prévia renderizada", "Renderize para ver o vídeo aqui.", `<button class="primary bt-m" onclick="document.getElementById('b-render').click()">Renderizar prévia</button>`, "solto");
      $("#b-iniciar") && ($("#b-iniciar").onclick = () => iniciarNoClaude(proj));
      const bIni = $("#b-iniciar"), txIni = bIni?.closest(".vz")?.querySelector("p");
      if (bIni) { // decupagem, material ou roteiro em andamento: o envio da montagem espera (travaMontagem, montagem.js)
        const livre = txIni?.textContent || "", titIni = txIni?.previousElementSibling; // o título leva o motivo: no player pequeno o texto some
        const olhar = async () => {
          if (!bIni.isConnected) return clearInterval(t);
          const mg = await lerMontagem(proj.dir); if (!mg) return;
          const tr = await travaProjeto(proj.id, mg), rasc = mg.status !== "enviada"; bIni.hidden = !!tr || rasc; $("#b-irmont")?.classList.toggle("primary", !tr && rasc); // rascunho: o envio fica só na Montagem
          if (titIni) titIni.textContent = tr ? tr.titulo : "Ainda sem prévia"; if (txIni) txIni.textContent = tr ? tr.texto || "O envio da montagem libera sozinho quando ele terminar." : rasc ? "A montagem ainda é um rascunho: continue de onde parou e envie pelo Resumo." : livre;
        };
        const t = setInterval(olhar, 3000); olhar();
      }
      $("#b-irmont") && ($("#b-irmont").onclick = () => (location.hash = "#/montagem/" + id));
      return;
    }
    video = document.createElement("video");
    // ?v= muda a cada render: a prévia tem sempre o mesmo nome e o navegador não pode usar a antiga
    const ver = Math.round(proj.videos.find((v) => v.rel === videoRel)?.mtime || 0);
    video.src = mediaUrl(id, videoRel) + "&v=" + ver; video.preload = "auto"; video.playsInline = true; video.playbackRate = rate;
    ligarVideo(voltarAoFrame);
  }
  async function montarVivo(voltarAoFrame) {
    player.innerHTML = `<div class="empty">Carregando o projeto ao vivo…</div>`;
    let info;
    try { await carregarTocadorHF(); info = await infoComposicao(id); }
    catch (e) {
      player.innerHTML = vazioUi("aviso", "Não consegui tocar ao vivo", esc(e.message), `<button class="bt-m" id="b-ir-mp4">Ver o último render</button>`, "solto");
      $("#b-ir-mp4").onclick = () => { try { localStorage.setItem("rv-modo", "mp4"); } catch {} mountVideo(voltarAoFrame); };
      return;
    }
    player.innerHTML = "";
    video = criarTocadorVivo(id, info); fps = Math.round(info.fps) || 30; if (info.dur) duration = info.dur;
    video.playbackRate = rate;
    ligarVideo(voltarAoFrame);
    vigiarHtml();
  }
  // o Claude mudou o HTML (ou a timeline gravou um ajuste): o ao vivo recarrega sozinho, no mesmo instante
  let htmlVisto = 0, tHtml = null;
  function vigiarHtml() {
    clearInterval(tHtml);
    tHtml = setInterval(async () => {
      if (!video?.__vivo || !document.contains(video.el)) return clearInterval(tHtml);
      let m; try { m = (await api(`/api/projects/${id}/html-mtime`)).mtime; } catch { return; }
      if (!htmlVisto) { htmlVisto = m; return; }
      if (m > htmlVisto + 500) { htmlVisto = m; video.recarregar(Math.round(m)); carregarFaixas(); linhaTempo?.recarregar(); toast("Projeto atualizado: o ao vivo já mostra a mudança"); }
      if (ctx?.v?.__vivo) { // trecho tocando ao vivo no Vídeo inteiro: mudou o código do trecho, recarrega só ele
        let mt; try { mt = (await api(`/api/projects/${ctx.t.id}/html-mtime`)).mtime; } catch { return; }
        if (!ctx?.v?.__vivo) return;
        if (!ctx.v.htmlVisto) ctx.v.htmlVisto = mt;
        else if (mt > ctx.v.htmlVisto + 500) { ctx.v.htmlVisto = mt; ctx.v.recarregar(Math.round(mt)); toast(`Trecho “${ctx.t.nome}” atualizado: o Vídeo inteiro já mostra a mudança`); }
      }
    }, 2500);
  }
  // de onde vem a prévia: um botão no canto mostra a fonte ativa e abre a lista (20/12/2026, para o vídeo ganhar altura)
  function fonteDaPrevia() {
    const v = proj.videos?.find((x) => x.rel === videoRel) || proj.videos?.find((x) => x.playable);
    const quando = v?.mtime ? new Date(v.mtime).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "") : "";
    return { v, quando, desat: !!(v && proj.previaDesatualizada), vivo: modoVivo() };
  }
  function pintarModo() {
    const b = $("#pv-fonte"); if (!b) return;
    if (proj.type !== "hyperframes") { b.hidden = true; return; }
    const { desat, vivo } = fonteDaPrevia();
    b.innerHTML = `<span>${vivo ? "Rápida" : "Render"}</span>${desat ? '<span class="pv-desat" aria-label="desatualizado"></span>' : ""}${ic("baixo")}`;
    b.title = vivo ? "Prévia rápida: toca o projeto direto do código. Clique para trocar." : "Último render: o MP4, que vale para aprovar e exportar. Clique para trocar.";
    const apareceu = b.hidden; b.hidden = false;
    if (apareceu && video) sizePlayer();
  }
  $("#pv-fonte").onclick = (e) => {
    const b = e.currentTarget; b.blur();
    const { v, quando, desat, vivo } = fonteDaPrevia();
    const item = (modo, on, nome, dica, parado) => `<button type="button" role="menuitemradio" aria-checked="${on}" data-modo="${modo}" title="${esc(dica)}" ${parado ? "disabled" : ""}>${ic(on ? "ok" : modo === "vivo" ? "play" : "tela")}<span>${esc(nome)}</span></button>`;
    const menu = document.createElement("div"); menu.className = "ctx-menu ctx-acoes"; menu.setAttribute("role", "menu");
    menu.innerHTML = "<div>" + item("vivo", vivo, "Prévia rápida", "Toca o projeto direto do código, sem esperar render: o que o Claude mudar aparece na hora.")
      + item("mp4", !vivo, v ? "Último render" + (quando ? " · " + quando : "") + (desat ? " (desatualizado)" : "") : "Nenhum render ainda",
        v ? "O MP4 renderizado: é ele que vale para aprovar e exportar." + (desat ? " O projeto mudou depois deste render." : "") : "Ainda não há nenhum MP4 renderizado deste projeto.", !v) + "</div>";
    const r = b.getBoundingClientRect(), fechar = Teclas.flutuar(r.left, r.bottom + 6, menu);
    menu.onclick = (ev) => {
      const it = ev.target.closest("[data-modo]"); if (!it || it.disabled) return;
      fechar();
      const querVivo = it.dataset.modo === "vivo"; if (querVivo === modoVivo()) return;
      const f = frameNow();
      try { localStorage.setItem("rv-modo", querVivo ? "vivo" : "mp4"); } catch {}
      video?.pause?.();
      mountVideo(f);
    };
  };
  function ligarVideo(voltarAoFrame) {
    player.appendChild(video.el || video);
    if (ctx) { const tc = ctx.t; desligarContexto(true); ligarContexto(tc, true); } // o trecho no lugar continua, no modo novo (ao vivo ou MP4)
    // ao vivo: pausou ou mexeu a agulha parado → já pede o quadro (miniatura/rabisco da nota prontos mais rápido)
    video.addEventListener("pause", () => { try { preQuadro(); } catch {} }); video.addEventListener("seeked", () => { try { if (video.paused) preQuadro(); } catch {} });
    video.addEventListener("seeking", () => {
      if (!ctx) return;
      if (ctx.tocando || ctx.armado) { if (ctx.taxa != null && ctx.tocando) video.playbackRate = ctx.taxa; ctx.tocando = false; ctx.armado = false; ctx.esperando = false; ctx.v.pause(); }
      if (ctx.saiu && performance.now() - ctx.saiuEm > 400) ctx.saiu = false;
      if (ctx.preSom) { ctx.preSom = false; video.volume = 1; }
    });
    montarRabisco();
    pontos.montar();
    guias.montar();
    for (const ev of ["seeked", "play", "pause", "loadedmetadata"]) video.addEventListener(ev, () => pontos.mudou());
    // o rabisco vale para um frame: tocar ou ir para outro apaga
    const rbMudou = () => { if (rb.tracos.length && frameNow() !== rb.frame) { limparRb(); toast("Rabisco apagado: mudou de frame"); } if (!rb.tracos.length) rb.frame = rb.on ? frameNow() : null; };
    video.addEventListener("seeked", rbMudou); video.addEventListener("play", rbMudou);
    // velocidade e tela cheia: vão na faixa de controles (acompanham o resize). posicionarPctl() os joga sobre o
    // vídeo (flutuando) só quando a faixa some — tela cheia ou modo foco —, e os traz de volta ao sair.
    const pc = document.createElement("div"); pc.className = "pctl";
    pc.innerHTML = `<select id="rsel-speed" title="Velocidade da reprodução">${[0.25, 0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => `<option value="${r}" ${r === rate ? "selected" : ""}>${r}×</option>`).join("")}</select>
      <button id="b-fs" data-tecla="full" class="ico" title="${Teclas.dica("full", "Tela cheia")}">${ic("tela")}</button>`;
    document.querySelector(".pctl")?.remove(); ($("#pvctl") || viewport).appendChild(pc); posicionarPctl();
    $("#rsel-speed").onchange = (e) => { rate = +e.target.value; video.playbackRate = rate; e.target.blur(); };
    $("#b-fs").onclick = (e) => { e.currentTarget.blur(); toggleFs(); };
    const abrirDados = (b) => dadosDoVideo(b, { id, proj, rev, audio: audioCheck });
    $("#vinfo").onclick = (e) => { e.currentTarget.blur(); abrirDados(e.currentTarget); };
    $("#vinfo").onkeydown = (e) => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); e.stopPropagation(); abrirDados(e.currentTarget); };
    video.addEventListener("ratechange", () => { rate = video.playbackRate; tocarMixer(); });
    video.addEventListener("loadedmetadata", () => { duration = video.duration; sizePlayer(); drawRuler(); drawMarks(); drawFaixas(); aplicarSom(); seekFrame(voltarAoFrame); redesenharRb(); });
    // ao vivo recarregado com outra duração (o Claude gravou o HTML: encerramento novo, trecho cortado): régua, notas e faixas
    // passam a usar a duração nova; antes ficavam na de quando a tela abriu e a agulha parava antes do fim
    video.addEventListener("durationchange", () => { const d = video.duration; if (!(d > 0) || Math.abs(d - (duration || 0)) < 1e-3) return; duration = d; drawRuler(); drawMarks(); if (faixas) drawFaixas(); draw(); if (video.__vivo) $("#vinfo").title = `Ao vivo: ${video.videoWidth}×${video.videoHeight} · ${fps} fps · ${d.toFixed(2)} s`; });
    peaks = null; drawWave();
    const rel = videoRel;
    if (!video.__vivo && rel) api(`/api/projects/${id}/waveform?file=${encodeURIComponent(rel)}&n=1600`).then((w) => { if (rel !== videoRel) return; peaks = w.peaks || []; drawWave(); }).catch(() => {});
    video.addEventListener("play", () => { $("#b-play").innerHTML = ic("pause"); cancelAnimationFrame(raf); loop(); videoNoMedidor(); tocarMixer(); });
    video.addEventListener("pause", () => { $("#b-play").innerHTML = ic("play"); cancelAnimationFrame(raf); draw(); pararMixer(); });
    video.addEventListener("seeked", () => { draw(); if (!video.paused) tocarMixer(); });
    if (video.__vivo) { $("#vinfo").title = `Ao vivo: ${video.videoWidth}×${video.videoHeight} · ${fps} fps · ${(duration || 0).toFixed(2)} s`; drawRuler(); drawMarks(); return; }
    api(`/api/projects/${id}/videoinfo?file=${encodeURIComponent(videoRel)}`).then((i) => {
      fps = Math.round(i.fps || 30) || 30; if (i.duration) duration = i.duration;
      $("#vinfo").title = `Vídeo: ${i.width || "?"}×${i.height || "?"} · ${fps} fps · ${(duration || 0).toFixed(2)} s`;
      drawRuler(); drawMarks(); if (faixas) drawFaixas(); draw();
    });
  }
  // régua de tempo: o passo se ajusta à largura (um rótulo a cada ~80 px), com traços menores entre os rótulos
  function drawRuler() {
    if (!duration) return;
    const w = tlin.clientWidth || tl.clientWidth || 800;
    const step = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find((s) => (w / duration) * s >= 80) || 600;
    const minor = step / (step === 0.5 || step === 15 ? 5 : step <= 2 ? 4 : 5);
    const lab = (s) => step < 1 ? s.toFixed(1) + "s" : `${Math.floor(s / 60)}:${pad(Math.round(s % 60))}`;
    let h = "";
    for (let i = 0, s = 0; s <= duration + 1e-6; i++, s = i * minor) {
      const pct = (s / duration) * 100, big = Math.abs(s / step - Math.round(s / step)) < 1e-6;
      h += `<i class="${big ? "s" : ""}" style="left:${pct}%"></i>${big && pct < 97 ? `<b style="left:${pct}%">${lab(s)}</b>` : ""}`;
    }
    $("#ruler").innerHTML = h;
  }
  // forma de onda do áudio (picos vindos do servidor), espelhada no centro da faixa
  let peaks = null; // null = carregando; [] = vídeo sem áudio
  function drawWave() {
    const cv = $("#wave"); if (!cv) return;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 16000 / Math.max(1, w));
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext("2d"); g.scale(dpr, dpr); g.clearRect(0, 0, w, h);
    if (!peaks?.length) {
      g.fillStyle = "rgba(142,154,198,.35)"; g.fillRect(0, h / 2, w, 1);
      if (peaks) { g.font = "600 11px " + corTema("--fonte"); g.fillStyle = "rgba(142,154,198,.8)"; g.fillText("prévia sem áudio", 8, h / 2 - 6); }
      return;
    }
    maOnda(g, peaks, w, h, { dpr, passo: 2, larg: 1.4, brilho: 0, folga: 2 }); // timeline da revisão: larga, sem brilho para desenhar leve
  }
  function drawMarks() {
    const tot = Math.max(1, duration * fps);
    const movel = rodada?.status === "aberta";
    indiceCor(rodada?.notas);
    const porFrame = new Map();
    for (const n of rodada?.notas || []) porFrame.set(n.frame, [...(porFrame.get(n.frame) || []), n]);
    $("#mks").innerHTML = [...porFrame].map(([frame, ns]) => `<span class="mk ${ns.every((n) => n.status === "feito") ? "feito" : ""} ${ns.some((n) => n.ponto) ? "com" : ""} ${movel ? "movel" : ""} ${ns.length > 1 ? "varios" : ""}" data-id="${ns[0].id}" data-ids="${ns.map((n) => n.id).join(" ")}" style="left:${(frame / tot) * 100}%;--nc:${corNota(ns[0])};--nf:${fundoNotas(ns.map(corNota))}" title="${esc(ns.map((n) => `${tcOf(frame, fps)} — ${n.ponto ? n.ponto.num + ". " : ""}${n.texto.slice(0, 80)}`).join("\n"))}${movel ? "\n(arraste para mudar o tempo)" : ""}">${ns.length > 1 ? `+${ns.length}` : ns[0].ponto?.num || ""}${ns.every((n) => n.status === "feito") ? `<b class="nt-ok"></b>` : ""}</span>`).join("");
    drawTrechos();
    linhaTempo?.redesenhar(); // as notas também aparecem na régua da timeline da edição
  }
  function renderSelectors() {
    $("#vsel").innerHTML = proj.videos.length ? proj.videos.map((v) => `<option value="${esc(v.rel)}" title="${esc(v.rel)} · ${fmtDate(v.mtime)}" ${v.rel === videoRel ? "selected" : ""}>${esc(v.rel.split("/").pop())}${v.playable ? "" : " (não toca no navegador)"}</option>`).join("") : `<option>Sem prévias</option>`;
    $("#rsel").innerHTML = rev.rodadas.map((r) => `<option value="${r.id}" ${r === rodada ? "selected" : ""}>${r.id.toUpperCase()} · ${fmtDate(Date.parse(r.criada))}</option>`).join("") || `<option>R1 (nova)</option>`;
  }
  function renderNotes() {
    botoesDesfazer();
    indiceCor(rodada?.notas);
    const notas = (rodada?.notas || []).slice().sort((a, b) => a.frame - b.frame);
    $("#rinfo").innerHTML = (rodada ? `<span class="chip ${rodada.status}">${ic(STATUS_IC[rodada.status])}${STATUS[rodada.status]}</span>` : `<span class="chip">${ic("chat")}sem notas</span>`)
      + (revRodadaNova ? `<span class="rev-nova" title="Rodada nova do Claude nesta revisão">● nova rodada</span>` : "");
    const cartao = (n) => `
      <div class="note ${selNote === n.id ? "sel" : ""}" data-id="${n.id}" style="--nc:${corNota(n)}">
        ${n.thumb ? `<img src="${n.thumb}" data-go="${n.frame}" alt="" ${n.ponto ? 'class="pt-th"' : ""} />` : `<div></div>`}
        <div>
          <div class="t">${n.ponto ? `<i class="pt-num${n.status === "feito" ? " feito" : ""}">${n.ponto.num}</i>` : `<i class="pt-num escrita${n.status === "feito" ? " feito" : ""}" title="Nota escrita"></i>`}<a data-go="${n.frame}" class="tcsmall">${tcOf(n.frame, fps)}</a><span class="chip st ${n.status === "feito" ? "feito" : "pendente"}" role="img" aria-label="${n.status === "feito" ? "feito" : "pendente"}" title="${n.status === "feito" ? "Feito" : "Pendente: ainda não aplicado"}">${ic(n.status === "feito" ? "visto" : "relogio")}</span></div>
          <div class="txt">${esc(n.texto)}</div>
          ${n.fichas?.length ? `<div class="nf-chips">${fichaChips(n.fichas, BY)}</div>` : ""}
          ${n.midias?.length ? `<div class="nf-chips" data-nmd="${n.id}">${midiaChips(n.midias, rodada.status === "aberta" && n.status !== "feito", id)}</div>` : ""}
          ${n.marcacao ? `<div class="nf-chips"><span class="chip mc" data-mc="${n.id}" title="Abrir o quadro marcado (vai junto para o Claude)">${ic("rabisco")} ${n.marcacao.pontos ? "quadro" : "marcação"}</span></div>` : ""}
        </div>
          ${n.resposta ? balaoIA(n.resposta, { cls: "resp" }) : ""}
          <div class="na">
            ${n.status === "feito"
              ? `<button data-st="${n.id}" class="ico" title="Reabrir: o resultado não ficou bom, a nota volta a pendente para o Claude refazer">${ic("reabrir")}</button>`
              : `<button data-edit="${n.id}" class="ico" title="Editar o texto" ${rodada.status !== "aberta" ? "disabled" : ""}>${ic("editar")}</button>`}
            ${n.status !== "feito" && rodada.status === "aberta" ? `<button data-anexar="${n.id}" class="ico" title="Anexar imagem, vídeo ou som">${ic("midia")}</button>` : ""}
            <button data-dup="${n.id}" class="ico" title="Duplicar no frame da agulha (se a agulha estiver nela, 1 s adiante). Na timeline: Alt + arrastar o marcador.">${ic("copiar")}</button>
            ${n.status === "feito" ? "" : `<button data-del="${n.id}" class="ico" title="Apagar (Ctrl+Z desfaz)" ${rodada.status !== "aberta" ? "disabled" : ""}>${ic("lixo")}</button>`}
          </div>
      </div>`;
    // comentários no mesmo marcador (mesmo quadro) ficam juntos num bloco, com o cabeçalho dizendo quantos são
    const grupos = [];
    for (const n of notas) { const g = grupos.at(-1); if (g && g[0].frame === n.frame) g.push(n); else grupos.push([n]); }
    $("#notes").innerHTML = notas.length ? grupos.map((g) => (g.length < 2 ? cartao(g[0]) : `
      <div class="ngrupo"><a class="ngrupo-h" data-go="${g[0].frame}" data-nota="${g[0].id}" title="${g.length} ${g.some((n) => n.ponto) ? "comentários" : "notas"} no mesmo marcador. Clique para ir a este quadro."><span class="ngrupo-n">${g.some((n) => n.ponto) ? `<i class="ngrupo-ic" style="--a:${corNota(g[0])};--b:${corNota(g[1])}"></i>` : ic("editar")}<b>${g.length}</b></span><span class="tcsmall">${tcOf(g[0].frame, fps)}</span></a>${g.map(cartao).join("")}</div>`)).join("") : `<div class="empty">Nenhuma alteração marcada.<br/>Pare o vídeo e clique no ponto que quer mudar, ou escreva a nota acima.</div>`;
    $("#b-fin").disabled = finalizando || !rodada || rodada.status !== "aberta" || !rodada.notas.length;
    $("#b-new").disabled = !rodada || rodada.status === "aberta";
    pontos.desenhar();
    drawMarks(); drawNf();
  }
  // rabisco na prévia (D): caneta, seta, círculo e retângulo sobre o frame parado. Os traços ficam em coordenadas do
  // vídeo (0 a 1), então acompanham zoom, tela cheia e tamanho da janela; mudar de frame apaga. Ao marcar a nota, o
  // frame em resolução cheia + o rabisco viram um JPG em revisao-midia/ (campo "marcacao" da nota), que o Claude abre.
  const rb = { on: false, ferr: "caneta", cor: "#ff2d2d", tracos: [], frame: null, atual: null, cv: null };
  function desenharTracos(g, tracos, w, h) {
    const lw = Math.max(2, Math.min(w, h) * 0.011), k = lw * 4;
    g.save(); g.lineCap = g.lineJoin = "round"; g.shadowColor = "rgba(0,0,0,.6)";
    for (const t of tracos) {
      const P = t.p.map(([x, y]) => [x * w, y * h]), [x0, y0] = P[0], [x1, y1] = P[P.length - 1];
      g.lineWidth = g.shadowBlur = lw * (t.fino || 1); // fino: os comentários na tela usam traço mais leve que o rabisco
      g.strokeStyle = g.fillStyle = t.cor; g.beginPath();
      if (t.f === "caneta") { P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (P.length === 1) g.lineTo(x0 + 0.5, y0); g.stroke(); }
      else if (t.f === "retangulo") g.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
      else if (t.f === "circulo") { g.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2 || 1, Math.abs(y1 - y0) / 2 || 1, 0, 0, Math.PI * 2); g.stroke(); }
      else { // seta: a ponta fica onde o traço termina
        const a = Math.atan2(y1 - y0, x1 - x0), cx = x1 - Math.cos(a) * k * 0.6, cy = y1 - Math.sin(a) * k * 0.6;
        g.moveTo(x0, y0); g.lineTo(cx, cy); g.stroke();
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - k * Math.cos(a - 0.45), y1 - k * Math.sin(a - 0.45)); g.lineTo(x1 - k * Math.cos(a + 0.45), y1 - k * Math.sin(a + 0.45)); g.closePath(); g.fill();
      }
    }
    g.restore();
  }
  function redesenharRb() {
    const cv = rb.cv; if (!cv) return;
    const w = video?.videoWidth || 1080, h = video?.videoHeight || 1920;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = cv.getContext("2d"); g.clearRect(0, 0, w, h);
    desenharTracos(g, rb.atual ? [...rb.tracos, rb.atual] : rb.tracos, w, h);
    barraRb();
  }
  function barraRb() {
    const b = $("#rb-barra"); if (!b) return;
    b.hidden = !rb.on;
    b.querySelectorAll("[data-rbf]").forEach((x) => x.classList.toggle("on", x.dataset.rbf === rb.ferr));
    b.querySelectorAll("[data-rbc]").forEach((x) => x.classList.toggle("on", x.dataset.rbc === rb.cor));
    b.querySelector('[data-rbx="desf"]').disabled = b.querySelector('[data-rbx="limpar"]').disabled = !rb.tracos.length;
    $("#b-rabisco").classList.toggle("on", rb.on); $("#b-rabisco").classList.toggle("tem", !!rb.tracos.length);
    player.classList.toggle("rabiscando", rb.on);
    if (rb.on) { rbClamp(); requestAnimationFrame(rbClamp); } // a posição guardada pode cair fora de uma janela menor (outro layout): traz de volta para dentro
  }
  const limparRb = () => { rb.tracos = []; rb.atual = null; rb.frame = null; redesenharRb(); };
  function ligarRabisco(on = !rb.on) {
    if (on && !video) return toast("Renderize uma prévia primeiro");
    rb.on = on;
    if (on) { video.pause(); if (rb.frame == null) rb.frame = frameNow(); if (document.activeElement?.blur) document.activeElement.blur(); }
    barraRb();
  }
  // a camada do rabisco nasce com cada vídeo (o player é refeito no mountVideo)
  function montarRabisco() {
    rb.tracos = []; rb.atual = null; rb.frame = null;
    const cv = rb.cv = document.createElement("canvas"); cv.className = "rabisco"; player.appendChild(cv);
    const pos = (e) => { const r = cv.getBoundingClientRect(), q = (v) => Math.round(Math.min(1, Math.max(0, v)) * 10000) / 10000; return [q((e.clientX - r.left) / r.width), q((e.clientY - r.top) / r.height)]; };
    cv.addEventListener("pointerdown", (e) => {
      if (!rb.on || e.button !== 0) return;
      e.preventDefault(); e.stopPropagation(); try { cv.setPointerCapture(e.pointerId); } catch {}
      video?.pause(); if (rb.frame == null) rb.frame = frameNow();
      rb.atual = { f: rb.ferr, cor: rb.cor, p: [pos(e)] };
      cv.onpointermove = (m) => { const p = pos(m); if (rb.ferr === "caneta") rb.atual.p.push(p); else rb.atual.p[1] = p; redesenharRb(); };
      cv.onpointerup = () => {
        cv.onpointermove = cv.onpointerup = null; const t = rb.atual; rb.atual = null;
        const [a, b] = [t.p[0], t.p[t.p.length - 1]];
        if (t.f === "caneta" || Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.01) rb.tracos.push(t); // clique solto de forma não vale
        redesenharRb();
      };
      redesenharRb();
    });
    redesenharRb();
  }
  // frame do vídeo + rabisco num canvas (w: largura; sem w, resolução cheia do vídeo)
  const comporFrame = (tracos, w, fonte) => {
    const src = fonte || video, sw = src.naturalWidth || src.videoWidth, sh = src.naturalHeight || src.videoHeight;
    const W = w || sw, H = Math.round((sh / sw) * W) || Math.round(W * 16 / 9);
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"); g.drawImage(src.capturar ? src.capturar(W) : src, 0, 0, W, H); if (tracos?.length) desenharTracos(g, tracos, W, H);
    return c;
  };
  const thumbOf = (tracos, fonte) => { if (!fonte && ctx && !ctx.v.__vivo && !ctx.v.hidden) fonte = ctx.v; if (!fonte && video?.__vivo) return null; try { return comporFrame(tracos, 150, fonte).toDataURL("image/jpeg", 0.72); } catch { return null; } };
  // ao vivo: o quadro exato daquele instante (hyperframes snapshot, alguns segundos) chega depois; a nota já fica salva e ganha a
  // miniatura e a imagem do rabisco quando ele chegar
  // no Vídeo inteiro com trecho no lugar, o quadro desse intervalo é o do TRECHO (tempo dentro dele), não o do vídeo original
  const trechoNoPonto = (s) => (ctx && s >= ctx.t.ini - 0.005 && s < ctx.t.fim ? ctx.t : null);
  const urlQuadro = (s) => { const tr = trechoNoPonto(s), pid = tr ? tr.id : id, ts = tr ? Math.max(0, s - tr.ini) : s; return `/api/projects/${pid}/quadro?t=${+ts.toFixed(3)}`; };
  // um quadro por vez (08/12/2026): cada foto leva dezenas de segundos e segura uma das 6 conexões do navegador com o
  // servidor; várias juntas deixavam a gravação da nota esperando na fila (o marcador demorava a aparecer)
  let filaQuadro = Promise.resolve();
  const naFilaQuadro = (fn) => { const p = filaQuadro.then(fn); filaQuadro = p.catch(() => {}); return p; };
  // o mesmo instante já pedido não entra de novo na fila; pedido que não volta em 150 s solta a fila
  const quadrosPedidos = new Map();
  const quadroVivo = (s) => {
    const u = urlQuadro(s);
    if (!quadrosPedidos.has(u)) quadrosPedidos.set(u, naFilaQuadro(() => new Promise((ok, erro) => {
      const img = new Image(), t = setTimeout(() => { img.onload = img.onerror = null; img.src = ""; erro(new Error("o quadro demorou demais")); }, 150000);
      img.onload = () => { clearTimeout(t); ok(img); }; img.onerror = () => { clearTimeout(t); erro(new Error("não consegui o quadro")); };
      img.src = u + `&_=${Date.now()}`;
    })).finally(() => quadrosPedidos.delete(u)));
    return quadrosPedidos.get(u);
  };
  // pausou no ao vivo: já pede o quadro desse instante (o servidor guarda), para a miniatura e o rabisco da nota saírem na hora
  let preQuadroT = 0, preQuadroOcupado = false;
  const preQuadro = () => { clearTimeout(preQuadroT); preQuadroT = setTimeout(() => {
    if (!video?.__vivo || !video.paused) return;
    if (preQuadroOcupado) return preQuadro(); // já tem um adiantado sendo tirado: depois vale o instante em que a agulha estiver
    preQuadroOcupado = true;
    const u = urlQuadro(+(frameNow() / fps).toFixed(3));
    // sem limite, um snapshot congelado (antivírus) prendia a fila de quadros e uma das 6 conexões até recarregar (21/12/2026);
    // o servidor desiste em 120 s, e a tela em 130 s caso a resposta nem chegue
    naFilaQuadro(() => { const ac = new AbortController(), lim = setTimeout(() => ac.abort(), 130000); return fetch(u, { signal: ac.signal }).then((r) => r.blob()).finally(() => clearTimeout(lim)); }).catch(() => {}).finally(() => { preQuadroOcupado = false; });
  }, 900); };
  async function completarNotaVivo(nota, tracos) {
    try {
      const img = await quadroVivo(nota.segundos);
      if (nota.ponto) {
        nota.thumb = thumbPino(nota, img) || nota.thumb;
        nota.quadro = nota.quadro || (await salvarMarcacao([], nota.tc, img, "quadro-")).arquivo;
        await save(); renderNotes(); return;
      }
      nota.thumb = thumbOf(tracos, img) || nota.thumb;
      if (tracos?.length) nota.marcacao = await salvarMarcacao(tracos, nota.tc, img);
      await save(); renderNotes(); toast(`Quadro da nota ${nota.tc} pronto`);
    } catch (e) { toast("Quadro da nota: " + e.message); }
  }
  // o quadro marcado vai para revisao-midia/ (mesma rota do "+ Mídia"): é o que o Claude abre para achar o lugar exato
  async function salvarMarcacao(tracos, tc, fonte, prefixo = "marcacao-") {
    if (!fonte && ctx && !ctx.v.__vivo && !ctx.v.hidden) fonte = ctx.v; // MP4 com o trecho no lugar: o quadro é o do trecho
    if (!fonte && video?.__vivo) fonte = await quadroVivo(+(frameNow() / fps).toFixed(3));
    const blob = await new Promise((ok) => comporFrame(tracos, 0, fonte).toBlob(ok, "image/jpeg", 0.92));
    if (!blob) throw new Error("não consegui capturar o quadro");
    const r = await fetch(`/api/projects/${id}/midia?nome=${encodeURIComponent(prefixo + tc.replace(/:/g, "-") + ".jpg")}`, { method: "POST", body: blob });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erro || "não consegui salvar a marcação");
    return { arquivo: j.arquivo, tracos };
  }
  const proxNum = (r) => 1 + Math.max(0, ...(r?.notas || []).map((n) => n.ponto?.num || 0));
  const esperarSeek = () => new Promise((ok) => { if (!video || !video.seeking) return ok(); video.addEventListener("seeked", ok, { once: true }); setTimeout(ok, 1500); });
  function thumbPino(n, fonte) {
    if (!fonte && ctx && !ctx.v.__vivo && !ctx.v.hidden) fonte = ctx.v;
    if (!fonte && video?.__vivo) return null;
    try { const c = comporFrame([], 240, fonte); desenharPinos(c.getContext("2d"), [{ ...n.ponto, cor: corNota(n) }], c.width, c.height, desenharTracos); return c.toDataURL("image/jpeg", 0.75); } catch { return null; }
  }
  // mídia num comentário já marcado. Tirar só solta da nota: o arquivo fica (cópias da nota e o Ctrl+Z usam o mesmo)
  async function anexarMidia(nid, md) {
    const x = rodada?.notas.find((n) => n.id === nid); if (!x) return toast("Este comentário não está mais na revisão");
    marcar("mídia no comentário"); x.midias = [...(x.midias || []), md]; renderNotes(); await save();
  }
  async function tirarMidia(nid, k) {
    const x = rodada?.notas.find((n) => n.id === nid); if (!x?.midias?.[k]) return;
    marcar("tirar mídia"); x.midias = x.midias.filter((_, i) => i !== k); if (!x.midias.length) delete x.midias; renderNotes(); await save();
  }
  async function gravarPonto({ frame, ponto, nota, texto }) {
    if (nota) {
      const viva = rodada?.notas.find((x) => x.id === nota.id);
      if (!viva) return toast("Este comentário não está mais na revisão");
      marcar("editar comentário"); viva.texto = texto; viva.ponto = { ...ponto, num: viva.ponto.num };
      await save(); renderNotes(); return;
    }
    video.pause(); if (frameNow() !== frame) { seekFrame(frame); await esperarSeek(); }
    const aberta = () => (rodada?.status === "aberta" ? rodada : null);
    const n = { id: "n" + Date.now().toString(36), frame, tc: tcOf(frame, fps), segundos: +(frame / fps).toFixed(3), texto, status: "pendente", resposta: "", criada: new Date().toISOString(), ponto: { ...ponto, num: proxNum(aberta()) } };
    if (nfichas.length) n.fichas = nfichas.slice();
    if (nmidias.length) n.midias = nmidias.slice();
    const vivoAgora = !!video.__vivo;
    if (vivoAgora) n.ao_vivo = true;
    n.cor = indiceCor(aberta()?.notas);
    n.thumb = thumbPino(n);
    n.quadro = aberta()?.notas.find((x) => x.frame === frame && x.quadro)?.quadro;
    if (!n.quadro && !vivoAgora) { try { n.quadro = (await salvarMarcacao([], n.tc, null, "quadro-")).arquivo; } catch (e) { toast("Quadro do comentário: " + e.message); } }
    const r = ensureRodada(); r.video = videoRel; n.ponto.num = proxNum(r); // depois das esperas: a rodada pode ter sido relida
    marcar("novo comentário"); r.notas.push(n); selNote = n.id; nfichas = []; nmidias = [];
    renderSelectors(); renderNotes(); drawNf(); drawNm(); mostrarNota();
    if (await save()) toast(`Comentário ${n.ponto.num} marcado em ${n.tc}`);
    if (vivoAgora) completarNotaVivo(n);
  }
  // ao finalizar: uma imagem por instante, com todos os alfinetes numerados daquele quadro (o que o Claude abre)
  async function montarImagensPontos(r) {
    const porFrame = new Map();
    for (const n of r.notas) if (n.ponto) porFrame.set(n.frame, [...(porFrame.get(n.frame) || []), n]);
    let falhas = 0;
    // o envio não espera foto lenta: 15 s somando todas; sem a foto, o Claude tira o quadro e usa o "ponto" da nota
    const limite = Date.now() + 15000;
    const noPrazo = (p) => new Promise((ok, erro) => { const t = setTimeout(() => erro(new Error("sem o quadro a tempo")), Math.max(0, limite - Date.now())); p.then(ok, erro).finally(() => clearTimeout(t)); });
    for (const [frame, ns] of porFrame) {
      try {
        let img = null; const quadro = ns.find((n) => n.quadro)?.quadro;
        if (quadro) img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error("sem o quadro")); i.src = mediaUrl(id, quadro); });
        else if (video.__vivo) img = await noPrazo(quadroVivo(ns[0].segundos));
        else { video.pause(); seekFrame(frame); await esperarSeek(); }
        const c = comporFrame([], 0, img || (ctx && !ctx.v.__vivo && !ctx.v.hidden ? ctx.v : null));
        desenharPinos(c.getContext("2d"), ns.map((n) => ({ ...n.ponto, cor: corNota(n) })), c.width, c.height, desenharTracos);
        const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.92));
        const resp = await fetch(`/api/projects/${id}/midia?nome=${encodeURIComponent("alfinetes-" + ns[0].tc.replace(/:/g, "-") + ".jpg")}`, { method: "POST", body: blob });
        if (!resp.ok) throw new Error("não salvou");
        const { arquivo } = await resp.json();
        for (const n of ns) (rodada?.notas.find((x) => x.id === n.id) || n).marcacao = { arquivo, pontos: true };
      } catch { falhas++; }
    }
    if (falhas) toast(`Não montei a imagem de ${falhas} instante(s): a posição dos comentários vai no texto da nota`);
  }
  $("#b-rabisco").onclick = (e) => { e.currentTarget.blur(); ligarRabisco(); };
  $("#b-guias").onclick = (e) => { e.currentTarget.blur(); guias.menu(); };
  $("#rb-barra").addEventListener("pointerdown", (e) => e.stopPropagation()); // não arrasta a prévia com zoom
  // arrastar o painel de rabisco pelo preview (alça ⠿; duplo clique volta ao canto); a posição fica guardada
  (() => {
    const grip = $("#rb-grip"), bEl = $("#rb-barra"); if (!grip || !bEl) return;
    try { const s = JSON.parse(localStorage.getItem("rb-barra-pos") || "null"); if (s) { bEl.style.left = s.l + "px"; bEl.style.top = s.t + "px"; bEl.style.right = "auto"; } } catch {}
    grip.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation(); try { grip.setPointerCapture(e.pointerId); } catch {}
      const vp = viewport.getBoundingClientRect(), r = bEl.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
      grip.onpointermove = (m) => {
        const l = Math.max(6, Math.min(vp.width - r.width - 6, m.clientX - vp.left - ox));
        const t = Math.max(6, Math.min(vp.height - r.height - 6, m.clientY - vp.top - oy));
        bEl.style.left = l + "px"; bEl.style.top = t + "px"; bEl.style.right = "auto";
      };
      grip.onpointerup = () => { grip.onpointermove = grip.onpointerup = null; try { localStorage.setItem("rb-barra-pos", JSON.stringify({ l: parseFloat(bEl.style.left), t: parseFloat(bEl.style.top) })); } catch {} };
    });
    grip.addEventListener("dblclick", (e) => { e.stopPropagation(); bEl.style.left = bEl.style.top = bEl.style.right = ""; try { localStorage.removeItem("rb-barra-pos"); } catch {} });
  })();
  $("#rb-barra").onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return; b.blur();
    if (b.dataset.rbf) rb.ferr = b.dataset.rbf;
    if (b.dataset.rbc) { rb.cor = b.dataset.rbc; window.__nfAtalhosCor?.(rb.cor); }
    if (b.dataset.rbx === "desf") rb.tracos.pop();
    if (b.dataset.rbx === "limpar") return limparRb();
    if (b.dataset.rbx === "fechar") return ligarRabisco(false);
    redesenharRb();
  };

  // eventos
  $("#b-play").onclick = () => {
    if (ctx?.tocando) { // o trecho está na tela (aba Vídeo inteiro): pausa/continua o trecho e o principal que segue por baixo
      if (ctx.v.paused) { ctx.v.play(); if (!ctx.esperando) video.play(); } else { ctx.v.pause(); video.pause(); }
      return;
    }
    if (ctx?.armado && video && !video.paused) { ctx.v.pause(); ctx.armado = false; }
    video && (video.paused ? video.play() : video.pause());
  };
  $("#zsel").onchange = (e) => { zoomPrevia(+e.target.value || 1, 0, 0, true); e.target.blur(); };
  function toggleFs() { if (document.fullscreenElement) document.exitFullscreen(); else viewport.requestFullscreen?.(); }
  // velocidade/tela cheia na faixa de controles; sobre o vídeo só quando a faixa some (tela cheia ou foco)
  function posicionarPctl() {
    const pc = document.querySelector(".pctl"), slot = $("#pvctl"); if (!pc || !slot) return;
    const flut = !!(document.fullscreenElement || document.body.classList.contains("foco"));
    if (flut) { if (pc.parentElement !== viewport) viewport.appendChild(pc); pc.classList.add("flut"); }
    else { if (pc.parentElement !== slot) slot.appendChild(pc); pc.classList.remove("flut"); }
  }
  const onFs = () => { const b = $("#b-fs"); if (b) b.innerHTML = ic(document.fullscreenElement ? "telasair" : "tela"); posicionarPctl(); setTimeout(sizePlayer, 50); };
  document.addEventListener("fullscreenchange", onFs);
  $("#b-m1f").onclick = () => { video?.pause(); seekFrame(frameNow() - 1); };
  $("#b-p1f").onclick = () => { video?.pause(); seekFrame(frameNow() + 1); };
  // controles deslizantes (como um fader): zoom no meio do que se vê; dois cliques encaixam tudo na timeline
  const sZoom = $("#s-zoom"), sAlt = $("#s-alt");
  sZoom.oninput = () => setZoom(Math.pow(16, sZoom.value / 1000), tl.clientWidth / 2);
  sAlt.oninput = () => mudarAltura(0, 0, ALT_MIN * Math.pow(4.5 / ALT_MIN, sAlt.value / 1000));
  sZoom.ondblclick = () => setZoom(1);
  sAlt.ondblclick = () => { mudarAltura(0, 0, alturaCabe()); tl.scrollTop = 0; };
  [sZoom, sAlt].forEach((s) => { s.onchange = () => s.blur(); s.onkeydown = (e) => e.stopPropagation(); });
  // roda sobre a timeline, como no Premiere: sozinha desliza para os lados (sem zoom, sobe e desce nas faixas que
  // passam da janela); Alt + roda: zoom centrado no mouse; Shift + roda: altura das faixas; pinça do touchpad: zoom.
  // Ctrl + roda: sobe e desce nas faixas, mesmo com zoom (e não dá zoom na página)
  let altRoda = 0;
  tl.addEventListener("wheel", (e) => {
    e.preventDefault();
    const px1 = e.deltaMode === 1 ? 16 : 1, r = tl.getBoundingClientRect();
    if (ehPinca(e)) setZoom(zoom * Math.exp(-Math.max(-30, Math.min(30, e.deltaY)) * 0.01), e.clientX - r.left);
    else if (e.ctrlKey || e.metaKey) tl.scrollTop += e.deltaY * px1; // Ctrl + roda: sobe e desce nas faixas (mesmo com zoom)
    else if (e.altKey) { altRoda = Date.now(); const d = e.deltaY || e.deltaX; if (d) setZoom(zoom * (d < 0 ? 1.25 : 0.8), e.clientX - r.left); }
    // o Windows manda a roda com Shift como deltaX
    else if (e.shiftKey) { const d = e.deltaY || e.deltaX; if (d) mudarAltura(d < 0 ? 1 : -1); }
    else if (zoom > 1) tl.scrollLeft += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * px1;
    else tl.scrollTop += e.deltaY * px1;
  }, { passive: false });
  // soltar o Alt depois de Alt + roda não deve abrir o menu do navegador
  addEventListener("keyup", (e) => { if (e.key === "Alt" && Date.now() - altRoda < 3000) e.preventDefault(); });
  const scrub = (ev) => { const r = tlin.getBoundingClientRect(); seekFrame(((ev.clientX - r.left) / r.width) * duration * fps); };
  tl.addEventListener("pointerdown", (ev) => {
    if (ev.target === tl && (ev.offsetY > tl.clientHeight || ev.offsetX > tl.clientWidth)) return; // clique numa barra de rolagem
    if (ev.target.closest(".tr-acoes, [data-tr]")) return; // botões do trecho em cima da timeline
    video?.pause(); arrastandoTl = true; tl.setPointerCapture(ev.pointerId); scrub(ev); tl.onpointermove = scrub;
  });
  tl.addEventListener("pointerup", () => { tl.onpointermove = null; arrastandoTl = false; });

  // clique no marcador: o histórico rola até a nota e ela pisca de leve
  const mostrarNota = () => { const el = $("#notes .note.sel"); if (!el) return; el.scrollIntoView({ block: "nearest", behavior: "smooth" }); el.classList.remove("pisca"); void el.offsetWidth; el.classList.add("pisca"); };
  // duplicar: a cópia vai para a rodada aberta (a última; se ela já foi finalizada, abre uma nova), com miniatura do frame novo
  async function duplicarNota(n, f) {
    if (!video) return;
    const maxF = Math.max(0, Math.floor(duration * fps) - 1);
    f = Math.min(maxF, Math.max(0, Math.round(f)));
    const ult = rev.rodadas[rev.rodadas.length - 1];
    if (ult?.status !== "aberta") rodada = ult;
    const r = ult?.status === "aberta" ? ult : ensureRodada();
    if (!r.video) r.video = videoRel;
    video.pause(); seekFrame(f);
    await new Promise((ok) => { if (!video.seeking) return ok(); video.addEventListener("seeked", ok, { once: true }); setTimeout(ok, 1500); });
    const c = { id: "n" + Date.now().toString(36), frame: f, tc: tcOf(f, fps), segundos: +(f / fps).toFixed(3), texto: n.texto, status: "pendente", resposta: "", criada: new Date().toISOString(), thumb: thumbOf() || n.thumb, duplicadaDe: n.id };
    if (n.fichas?.length) c.fichas = n.fichas.slice();
    if (n.midias?.length) c.midias = n.midias.map((m) => ({ ...m }));
    if (n.ponto) {
      c.cor = indiceCor(r.notas); c.ponto = { ...n.ponto, num: proxNum(r) }; c.thumb = thumbPino(c) || n.thumb;
      c.quadro = r.notas.find((x) => x.frame === f && x.quadro)?.quadro;
      if (!c.quadro && !video.__vivo) { try { c.quadro = (await salvarMarcacao([], c.tc, null, "quadro-")).arquivo; } catch {} }
    }
    marcar("duplicar nota"); c.cor ??= indiceCor(r.notas); r.notas.push(c); rodada = r; selNote = c.id;
    await save(); renderSelectors(); renderNotes(); mostrarNota(); toast(`Nota duplicada em ${c.tc}`);
  }
  // marcadores: clique leva ao frame da nota; arrastar (rodada aberta) muda o tempo da nota e refaz a miniatura;
  // Alt + arrastar deixa a nota onde está e cria uma cópia onde soltar (funciona também em rodada finalizada)
  $("#mks").addEventListener("pointerdown", (ev) => {
    const mk = ev.target.closest(".mk"); if (!mk) return;
    ev.stopPropagation(); ev.preventDefault();
    const n = rodada?.notas.find((x) => x.id === mk.dataset.id); if (!n) return;
    video?.pause();
    const copia = ev.altKey, movel = copia || rodada.status === "aberta";
    const r = tlin.getBoundingClientRect(), x0 = ev.clientX, tot = Math.max(1, duration * fps);
    const maxF = Math.max(0, Math.floor(duration * fps) - 1);
    let alvo = n.frame, moveu = false;
    try { mk.setPointerCapture(ev.pointerId); } catch {}
    mk.classList.add("on");
    mk.onpointermove = (e) => {
      if (!movel || (!moveu && Math.abs(e.clientX - x0) < 4)) return;
      moveu = true;
      alvo = Math.min(maxF, Math.max(0, Math.round(((e.clientX - r.left) / r.width) * tot)));
      mk.style.left = (alvo / tot) * 100 + "%";
      mk.title = (copia ? "Cópia em " : "") + tcOf(alvo, fps);
      mk.classList.toggle("copiando", copia);
      seekFrame(alvo);
    };
    mk.onpointerup = async () => {
      mk.onpointermove = mk.onpointerup = null; mk.classList.remove("on");
      selNote = n.id;
      if (!moveu) { seekFrame(n.frame); renderNotes(); mostrarNota(); if (!movel) toast("Esta rodada já foi finalizada: as notas não mudam de lugar (Alt + arrastar duplica)"); return; }
      if (copia) mk.classList.remove("copiando");
      return moverNotaPara(n, alvo, copia, rodada.notas.filter((x) => x !== n && x.frame === n.frame)); // marcador com vários leva todos
    };
  });
  // mover (ou, com Alt, duplicar) uma nota para outro frame: timeline antiga e régua da timeline nova
  // apagar a nota: sai da lista e da régua na hora; a gravação vai em seguida (botão da lixeira e tecla Delete)
  function apagarNota(n) {
    if (!n || !rodada?.notas.includes(n)) return;
    if (rodada.status !== "aberta") return toast("Esta rodada já foi finalizada: as notas não podem ser apagadas");
    if (n.status === "feito") return toast("Nota já feita pelo Claude: não dá para apagar");
    marcar("apagar nota"); rodada.notas = rodada.notas.filter((x) => x !== n);
    if (selNote === n.id) selNote = null;
    renderNotes(); mostrarNota();
    toastAcao(`Nota de ${n.tc} apagada`, Teclas.dica("undo", "Desfazer"), desfazer);
    save();
  }
  async function moverNotaPara(n, alvo, copia, juntas = []) {
      selNote = n.id;
      if (!copia && rodada?.status !== "aberta") { toast("Esta rodada já foi finalizada: as notas não mudam de lugar (Alt + arrastar duplica)"); renderNotes(); return; }
      if (copia) { if (alvo === n.frame) { renderNotes(); return; } for (const x of [...juntas, n]) await duplicarNota(x, alvo); return; }
      if (alvo === n.frame) { renderNotes(); return; }
      marcar("mover nota"); for (const x of [n, ...juntas]) { x.frame = alvo; x.tc = tcOf(alvo, fps); x.segundos = +(alvo / fps).toFixed(3); }
      renderNotes(); mostrarNota(); save(); // o lugar novo aparece e é gravado já; a miniatura do quadro novo vem a seguir
      // miniatura nova depois que o vídeo chega no frame
      await new Promise((ok) => { if (!video || !video.seeking) return ok(); video.addEventListener("seeked", ok, { once: true }); setTimeout(ok, 1500); });
      let quadro = null; // comentários na tela: o quadro limpo do frame novo serve para todos eles
      for (const x of [n, ...juntas]) {
        if (x.ponto) {
          x.thumb = thumbPino(x) || x.thumb; delete x.marcacao; delete x.quadro;
          if (!video.__vivo) { try { quadro = quadro || (await salvarMarcacao([], x.tc, null, "quadro-")).arquivo; x.quadro = quadro; } catch {} }
          continue;
        }
        x.thumb = thumbOf(x.marcacao?.tracos) || x.thumb;
        // o rabisco acompanha a nota: o quadro marcado é refeito no frame novo
        if (x.marcacao) { const velho = x.marcacao.arquivo; try { x.marcacao = await salvarMarcacao(x.marcacao.tracos, x.tc); if (velho) api(`/api/projects/${id}/midia?f=${encodeURIComponent(velho)}`, { method: "DELETE" }).catch(() => {}); } catch {} }
      }
      await save(); renderNotes(); mostrarNota(); toast(`Nota movida para ${n.tc}`);
  }
  $("#vsel").onchange = (e) => { videoRel = e.target.value; if (rodada && rodada.status === "aberta") { rodada.video = videoRel; save(); } mountVideo(); };
  $("#rsel").onchange = (e) => { rodada = rev.rodadas.find((r) => r.id === e.target.value); if (rodada?.video && rodada.video !== videoRel) { videoRel = rodada.video; mountVideo(); } renderSelectors(); renderNotes(); };

  $("#b-add").onclick = async () => {
    // só com ficha e sem texto: a nota diz o que usar; o "como" continua sendo melhor escrito por ele
    const usos = [...nfichas.map((c) => c + (BY?.[c] ? " · " + BY[c].name : "")), ...nmidias.map((m) => m.nome)];
    const tracos = rb.tracos.slice();
    const texto = $("#ntext").value.trim() || (usos.length ? "Usar aqui: " + usos.join(", ") + "." : "") || (tracos.length ? "Ver a marcação no quadro." : "");
    if (!texto) return $("#ntext").focus();
    if (!video) return toast("Renderize uma prévia primeiro");
    video.pause();
    const r = ensureRodada(); r.video = videoRel;
    const f = frameNow();
    const nota = { id: "n" + Date.now().toString(36), frame: f, tc: tcOf(f, fps), segundos: +(f / fps).toFixed(3), texto, status: "pendente", resposta: "", criada: new Date().toISOString(), thumb: thumbOf(tracos) };
    if (nfichas.length) nota.fichas = nfichas.slice();
    if (nmidias.length) nota.midias = nmidias.slice();
    const vivoAgora = !!video.__vivo;
    if (tracos.length && !vivoAgora) { try { nota.marcacao = await salvarMarcacao(tracos, nota.tc); } catch (e) { toast("Marcação: " + e.message); } }
    if (vivoAgora) { nota.ao_vivo = true; if (tracos.length) nota.marcacao = { arquivo: "", tracos, pendente: true }; }
    marcar("nova nota"); nota.cor = indiceCor(r.notas); r.notas.push(nota);
    $("#ntext").value = ""; nfichas = []; nmidias = [];
    if (tracos.length) { limparRb(); ligarRabisco(false); }
    // o marcador aparece na hora; a gravação vem em seguida (se falhar, o save avisa)
    renderSelectors(); renderNotes(); drawNf(); drawNm();
    focoPlayer(); // nota enviada: o foco sai do texto e vai para o player (espaço, setas e atalhos voltam a valer)
    if (await save()) toast(`Nota marcada em ${tcOf(f, fps)}${nota.marcacao ? " com o rabisco" : ""}`);
    if (vivoAgora) completarNotaVivo(nota, tracos.slice());
  };
  $("#b-banco").onclick = (e) => { e.currentTarget.blur(); video?.pause(); openFichaPicker(nfichas, usadasNoProjeto(), (codes, by) => { BY = BY || by; nfichas = codes; drawNf(); $("#ntext").focus(); }); };
  // foco na timeline (20/11/2026): depois de adicionar uma nota e ao clicar em qualquer ponto dela, o teclado passa a
  // valer para a timeline (antes o foco ficava no campo da nota). Captura: os arrastos da timeline cancelam o foco padrão.
  const enviaComentario = (e) => e.key === "Enter" && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey;
  function focoPlayer() { player.tabIndex = -1; player.style.outline = "none"; player.focus({ preventScroll: true }); }
  const focoTimeline = () => { const c = $(".tl-corpo"); if (!c) return; c.tabIndex = -1; if (document.activeElement !== c) c.focus({ preventScroll: true }); };
  { const c = $(".tl-corpo"); if (c) { c.tabIndex = -1; c.addEventListener("pointerdown", (e) => { if (!e.target.closest("input, textarea, select, [contenteditable]")) focoTimeline(); }, true); } }
  $("#b-midia").onclick = (e) => { e.currentTarget.blur(); video?.pause(); openMidiaPicker(id, (md) => { nmidias.push(md); drawNm(); }); };
  $("#nmidias").onclick = (e) => {
    const rm = e.target.closest("[data-mdrm]");
    if (rm) { const [md] = nmidias.splice(+rm.dataset.mdrm, 1); if (md?.origem === "pc") api(`/api/projects/${id}/midia?f=${encodeURIComponent(md.arquivo)}`, { method: "DELETE" }).catch(() => {}); drawNm(); return; }
    const c = e.target.closest("[data-md]"); if (c) tocarMidia(id, nmidias[+c.dataset.md], c);
  };
  const caixa = $(".notecol .box");
  caixa.addEventListener("dragover", (e) => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); caixa.classList.add("soltar"); } });
  caixa.addEventListener("dragleave", (e) => { if (!caixa.contains(e.relatedTarget)) caixa.classList.remove("soltar"); });
  caixa.addEventListener("drop", async (e) => {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault(); caixa.classList.remove("soltar");
    for (const f of e.dataTransfer.files) { try { toast(`Copiando ${f.name}…`); nmidias.push(await enviarMidia(id, f)); drawNm(); toast(`${f.name} na nota ✔`); } catch (er) { toast(`${f.name}: ${er.message}`); } }
  });
  $("#nfichas").onclick = (e) => { const b = e.target.closest("[data-nfrm]"); if (b) { nfichas = nfichas.filter((c) => c !== b.dataset.nfrm); drawNf(); } };
  // Enter envia a nota (e o atalho "marcar" também); Shift+Enter quebra a linha. O stopPropagation é o que segura o foco no
  // player: sem ele o mesmo Ctrl+Enter chegava aos atalhos da tela já fora do campo, "marcava" de novo e devolvia o cursor ao texto
  $("#ntext").addEventListener("keydown", (e) => {
    if (e.isComposing || !(enviaComentario(e) || Teclas.acao(e) === "marcar")) return;
    e.preventDefault(); e.stopPropagation();
    if (!e.repeat) $("#b-add").click();
  });

  window.__nfAtalhosCor = montarAtalhosNota($("#nf-atalhos"), $("#ntext"), rb.cor);

  // clicar na miniatura da nota abre a captura no mesmo visor das imagens do chat (window.miniplayer): o quadro marcado, o
  // quadro do comentário (com o alfinete) ou o snapshot daquele instante. Nota feita abre com a miniatura (o quadro de agora já
  // é o "depois") e um botão. ← e → passam para a captura das outras notas.
  function verCaptura(nid) {
    if (!window.miniplayer) return;
    const notas = (rodada?.notas || []).filter((n) => n.thumb).sort((a, b) => a.frame - b.frame);
    let i = notas.findIndex((n) => n.id === nid); if (i < 0) return;
    let m = null;
    const carregar = (src) => new Promise((ok, erro) => { const x = new Image(); x.onload = () => ok(x); x.onerror = () => erro(new Error("sem imagem")); x.src = src; });
    const compor = (n, x) => {
      const c = document.createElement("canvas"); c.width = x.naturalWidth; c.height = x.naturalHeight;
      const g = c.getContext("2d"); g.drawImage(x, 0, 0);
      if (n.ponto) desenharPinos(g, [{ ...n.ponto, cor: corNota(n) }], c.width, c.height, desenharTracos);
      else if (n.marcacao?.tracos?.length) desenharTracos(g, n.marcacao.tracos, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.92);
    };
    const aviso = (d, texto, acao) => {
      d.querySelector(".ch-nota")?.remove();
      if (!texto) return;
      const el = document.createElement(acao ? "button" : "span"); el.className = "ch-nota"; el.textContent = texto;
      if (acao) { el.type = "button"; el.onclick = (e) => { e.stopPropagation(); acao(); }; }
      d.querySelector(".ch-vc").appendChild(el);
    };
    const snapshot = async (n, d) => {
      aviso(d, "Carregando o quadro em alta…");
      try { const x = await quadroVivo(n.segundos); if (!d.isConnected) return; $(".ch-vp img", d).src = compor(n, x); aviso(d, n.status === "feito" ? "Como está agora" : ""); }
      catch { if (d.isConnected) aviso(d, "Só a miniatura está disponível"); }
    };
    const mostrar = async () => {
      const n = notas[i];
      window.miniplayer({ url: n.thumb, tipo: "imagem", nome: tcOf(n.frame, fps) + " · " + n.texto,
        mostrar: () => api(`/api/projects/${id}/folder`, { method: "POST" }).catch((e) => toast(e.message)) });
      const d = m = document.getElementById("chat-vis");
      $("header b", d).title = n.texto;
      const arq = n.marcacao?.arquivo || (n.ponto && n.quadro);
      if (arq) {
        try { const x = await carregar(mediaUrl(id, arq)); if (d.isConnected) $(".ch-vp img", d).src = n.marcacao?.arquivo ? x.src : compor(n, x); return; } catch { if (!d.isConnected) return; }
      }
      if (n.status === "feito") return aviso(d, "Ver como está agora", () => snapshot(n, d));
      snapshot(n, d);
    };
    const tecla = (e) => {
      if (!m?.isConnected) return window.removeEventListener("keydown", tecla, true);
      if (e.key === "Escape") return; // o visor fecha sozinho
      e.stopPropagation(); // as teclas da revisão não agem com a captura aberta
      if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && notas.length > 1) { e.preventDefault(); i = (i + (e.key === "ArrowLeft" ? -1 : 1) + notas.length) % notas.length; mostrar(); }
    };
    document.activeElement?.blur?.();
    window.addEventListener("keydown", tecla, true);
    window.addEventListener("hashchange", () => m?.remove(), { once: true });
    mostrar();
  }

  $("#notes").addEventListener("click", async (e) => {
    const mdr = e.target.closest("[data-nmd] [data-mdrm]");
    if (mdr) return tirarMidia(mdr.closest("[data-nmd]").dataset.nmd, +mdr.dataset.mdrm);
    const anx = e.target.closest("[data-anexar]");
    if (anx) { video?.pause(); return openMidiaPicker(id, (md) => anexarMidia(anx.dataset.anexar, md)); }
    const mdc = e.target.closest("[data-nmd] [data-md]");
    if (mdc) { const nn = rodada?.notas.find((x) => x.id === mdc.closest("[data-nmd]").dataset.nmd); if (nn) tocarMidia(id, nn.midias[+mdc.dataset.md], mdc); return; }
    const mc = e.target.closest("[data-mc]");
    if (mc) { const nn = rodada?.notas.find((x) => x.id === mc.dataset.mc); if (nn?.marcacao?.arquivo) window.open(mediaUrl(id, nn.marcacao.arquivo), "_blank"); else if (nn?.marcacao) toast("O quadro desta nota ainda está sendo capturado"); return; }
    const go = e.target.closest("[data-go]");
    if (go) { video?.pause(); seekFrame(+go.dataset.go); selNote = go.closest(".note")?.dataset.id || go.dataset.nota; renderNotes(); if (go.tagName === "IMG") verCaptura(selNote); return; }
    const b = e.target.closest("button"); if (!b) return;
    const n = rodada.notas.find((x) => x.id === (b.dataset.edit || b.dataset.st || b.dataset.del || b.dataset.dup));
    if (!n) return;
    if (b.dataset.dup) { const f = frameNow(); return duplicarNota(n, f === n.frame ? n.frame + fps : f); }
    if (b.dataset.del) return apagarNota(n);
    if (b.dataset.st) { marcar(n.status === "feito" ? "reabrir nota" : "marcar feito"); n.status = n.status === "feito" ? "pendente" : "feito"; await save(); renderNotes(); }
    if (b.dataset.edit) {
      const el = b.closest(".note").querySelector(".txt");
      el.contentEditable = "true"; el.focus();
      el.onkeydown = (ev) => {
        if (ev.isComposing || !(enviaComentario(ev) || Teclas.acao(ev) === "marcar")) return;
        ev.preventDefault(); ev.stopPropagation(); focoPlayer();
      };
      el.onblur = async () => { el.contentEditable = "false"; const t = el.innerText.trim() || n.texto; if (t !== n.texto) { marcar("editar texto"); n.texto = t; await save(); } renderNotes(); };
    }
  });

  // mostra no topo da revisão (etiqueta e faixa pulsando) se o Claude está trabalhando no projeto agora
  function acompanharClaude() {
    clearInterval(acompanharClaude.t);
    const ver = async () => {
      const chip = $("#claude-chip"); if (!chip) { clearInterval(acompanharClaude.t); return; }
      if (document.hidden) return;
      let r; try { r = await api(`/api/projects/${id}/claude-ativo`); } catch { return; }
      $(".rv-head")?.classList.toggle("claude-on", !!r.ativo);
      chip.innerHTML = r.ativo ? `<span class="chip mgc esp claude-ed" title="O ${nomeMotor()} está editando este projeto agora${r.titulo ? "\nSessão: " + esc(r.titulo) : ""}">${ic("claude")}<span>${nomeMotor()} editando</span></span>` : "";
    };
    ver(); acompanharClaude.t = setInterval(ver, 5000);
  }
  acompanharClaude();
  const finalizar = async () => {
    if (!rodada?.notas.length) return;
    if (pontos.pendente()) return toast("Há um comentário aberto sobre o vídeo: marque ou feche antes de finalizar");
    pontos.fechar();
    clearTimeout(preQuadroT); // foto adiantada ainda não pedida não entra na frente
    if (rodada.notas.some((n) => n.ponto)) await montarImagensPontos(rodada); // sem aviso: ele ficava 16 s na tela mesmo depois de enviado; o botão mostra "Enviando…"
    rodada.status = "finalizada"; rodada.finalizada = new Date().toISOString();
    await save(); renderNotes();
    const comFicha = rodada.notas.filter((n) => n.fichas?.length).length, comMidia = rodada.notas.filter((n) => n.midias?.length).length, comMarc = rodada.notas.filter((n) => n.marcacao && !n.ponto).length, comPin = rodada.notas.filter((n) => n.ponto).length;
    const semImagem = rodada.notas.filter((n) => n.ponto && !n.marcacao).map((n) => n.ponto.num);
    const prompt = `EditClau: aplicar a revisão ${rodada.id.toUpperCase()} do projeto "${proj.name}" (${rodada.notas.length} alterações)\n${proj.dir}\\REVISAO.json\n`
      + (comFicha ? `${comFicha} nota(s) pedem fichas do banco visual (campo "fichas"): leia cada ficha no banco-visual antes de aplicar, siga os números dela e o padrão de acabamento.\n` : "")
      + (comMidia ? `${comMidia} nota(s) trazem mídias (campo "midias": b-roll, imagem ou som). Copie as do banco de áudio para o projeto antes de usar; as do PC já estão em revisao-midia/. Som com "entrada" e "saida" (segundos do arquivo original): use só esse trecho do áudio.\n` : "")
      + (comMarc ? `${comMarc} nota(s) têm marcação (campo "marcacao.arquivo", em revisao-midia/): o quadro com o rabisco do editor (círculo, seta ou traço) apontando o lugar exato. Abra a imagem de cada uma antes de mexer; o rabisco não faz parte do vídeo.\n` : "")
      + (comPin ? `${comPin} nota(s) são comentários sobre a tela (campo "ponto": num = número do alfinete; x e y de 0 a 1 do quadro, a partir do canto superior esquerdo; forma "area" = retângulo de x,y até x2,y2; "seta" = de x,y para x2,y2). A imagem em "marcacao.arquivo" mostra o quadro com os alfinetes numerados daquele instante: abra antes de mexer (alfinete, área e seta não fazem parte do vídeo) e responda cada nota pelo que está no número dela.\n` : "")
      + (semImagem.length ? `Comentário(s) ${semImagem.join(", ")} sem imagem pronta: ache o lugar pelo campo "ponto" sobre o quadro do quadros.js "antes".\n` : "")
      // ver antes e depois: o Claude enxerga quadros (não assiste vídeo), então confere cada nota no quadro dela
      + `Antes de mexer, veja o quadro de cada nota: node "${proj.previaJs.replace(/previa\.js$/, "quadros.js")}" "${proj.dir}" antes ${rodada.id} (abra as imagens).\n`
      // regra da equipe: a cor da filmagem nunca é mexida (o editor faz cor e upscale depois, também nas faixas)
      + `${REGRA_COR}\n`
      + `${REGRA_FAIXAS}\n`
      // trecho no lugar: o "Vídeo inteiro" que o editor revisa toca a prévia do trecho naquele intervalo, então a nota que cai
      // ali é do projeto do trecho (o index.html do vídeo inteiro não aparece nesse pedaço). Sem isso o Claude mudava o lugar errado.
      + trechosDe().filter((t) => (t.previa || modoVivo()) && t.dir).map((t) => { const ns = rodada.notas.filter((n) => n.segundos >= t.ini && n.segundos < t.fim); return ns.length ? `Trecho no lugar: de ${fmtSeg(t.ini)} a ${fmtSeg(t.fim)} o vídeo que o editor revisa é o trecho "${t.nome}" (${t.dir}). ${ns.length} nota(s) caem nesse intervalo (${ns.map((n) => n.tc || fmtSeg(n.segundos)).join(", ")}): aplique no projeto do trecho (tempo no trecho = tempo da nota − ${fmtSeg(t.ini)}), não no index.html do vídeo inteiro, e confira os quadros com quadros.js na pasta do trecho. Leia regras/trecho.md.\n` : ""; }).join("")
      // ajustes que o editor fez na timeline do EditClau: já estão no HTML e são intocáveis (regras/revisao.md)
      + (ajustesN ? `O editor fez ${ajustesN} ajuste(s) na timeline do EditClau, já aplicados no HTML e listados em ${proj.dir}\\AJUSTES-TIMELINE.json. Leia antes de mexer: não desfaça, não refaça e não "corrija" nada dali; mexa só no que as notas pedem. Se uma nota conflitar com um ajuste, siga a nota só no que ela diz e explique na resposta.\n` : "")
      // comentário da nota curto (pedido do editor, 20/12/2026): o cartão da nota mostra a resposta inteira
      + `Resposta de cada nota (campo "resposta"): uma frase direta, até ~140 caracteres, dizendo o que mudou; medidas, quadros conferidos e explicações vão aqui na conversa, não na resposta.\n`
      + `Não renderize a prévia inteira: o editor revisa ao vivo no EditClau, que recarrega sozinho quando o HTML muda (nem em nota de som: meça os arquivos de áudio com o ffmpeg; só renderize se o editor pedir).\n`
      + `Depois confira: node "${proj.previaJs.replace(/previa\.js$/, "quadros.js")}" "${proj.dir}" depois ${rodada.id} — abra cada imagem antes | depois; nota que não aparece mudada no quadro volta para pendente com a explicação na resposta.`;
    // o pedido sai ao clicar: no Chat do EditClau já vai enviado na conversa do projeto; no app, abre a sessão com a mensagem copiada (lá é Ctrl+V e Enter)
    abrirSessaoDoProjeto(id, prompt, "Revisão finalizada ✔").catch((er) => { if (!avisoSemClaude(er)) toast("Erro: " + er.message); });
    acompanharClaude(true);
  };
  // um envio por vez: clicar de novo durante a espera mandaria o mesmo pedido duas vezes
  $("#b-fin").onclick = async () => {
    if (finalizando) return;
    finalizando = true; $("#b-fin").disabled = true; $("#b-fin").innerHTML = rot("enviar", "Enviando…");
    try { await finalizar(); }
    catch (e) { toast("Não finalizei: " + e.message, 6000); }
    finally { finalizando = false; if ($("#b-fin")) { $("#b-fin").innerHTML = rot("enviar", "Finalizar"); renderNotes(); } }
  };
  // MP4 final: pede ao Claude para exportar a prévia atual (só registra a exportação; não aprova nada)
  const previaAtual = () => proj.videos.find((v) => v.rel === videoRel);
  // MP4 final (17/12/2026): o botão exporta direto pelo EditClau, sem o Claude. O andamento vem da rota render-mp4
  // ({ estado, pct, etapa, erro, direto }), que também mostra uma exportação rodada pelo Claude (mesmo arquivo de status, sem ✕).
  let renderMp4 = null, mp4Visto = false, mp4Ocupado = false;
  let jobRodando = null; // kind do job deste projeto no servidor ("render", "exportar", "mp4"…)
  const emAndamento = () => (renderMp4?.estado === "rodando" || jobRodando === "mp4" ? "a exportação do MP4" : jobRodando === "exportar" ? "a exportação das faixas" : jobRodando ? "o render" : "");
  async function vigiarRenderMp4() {
    if (mp4Visto && !rev?.exportacao?.pedido && !expDe(rev).pedido && renderMp4?.estado !== "rodando") return; // pedido cru: numa reexportação o expDe esconde o pedido (já há MP4)
    mp4Visto = true;
    const s = await api(`/api/projects/${id}/render-mp4`).catch(() => null);
    if (!s || mp4Ocupado) return;
    const antes = renderMp4, est = s.estado || null; renderMp4 = est ? s : null;
    renderAprovacao();
    if (antes?.estado !== "rodando") return;
    if (est === "erro") { if (antes.direto) mp4Falhou(); else toast("A exportação do MP4 falhou: " + (s.erro || "veja a conversa do Claude")); }
    else if (est === "parado") toast("O render do MP4 parou sem terminar");
    else if (est === "cancelado") toast("Exportação cancelada");
    else if (est === "ok") {
      const conferir = [...(s.avisos || []), ...(s.avisoSom ? [s.avisoSom] : [])];
      if (conferir.length) avisar("O MP4 saiu, mas confira:\n\n• " + conferir.join("\n• "));
    }
  }
  const mp4Falha = () => {
    if (renderMp4?.estado !== "erro") return false;
    const t = Date.parse(renderMp4.atualizado || 0) || 0, ex = expDe(rev), ped = rev?.exportacao?.pedido;
    return !(ex.mp4 && Date.parse(ex.mp4.em) >= t) && !(ped && Date.parse(ped.em) >= t); // já exportou depois, ou já foi pedido ao Claude
  };
  function renderAprovacao() {
    const ex = expDe(rev, proj?.exportacao?.invalidas), b = $("#b-aprovar");
    if (!b) return;
    // o próprio botão mostra o que já foi exportado (MP4 final, faixas Premiere/CapCut)
    const faixas = ex.faixas;
    const entregas = [ex.mp4 && (ex.mp4.manual ? "entregue" : "MP4 final"), ...faixas.map((x) => "faixas " + (x.editor === "capcut" ? "numeradas" : "com XML"))].filter(Boolean);
    const rodando = renderMp4?.estado === "rodando", falhou = !rodando && mp4Falha();
    const pctR = Math.max(0, Math.min(100, Math.round(renderMp4?.pct || 0)));
    let html, titulo;
    if (rodando) {
      const et = renderMp4.etapa || "";
      const txt = /^Aplicando cor/.test(et) ? et : et === "Na fila" ? "Na fila…" : et === "Conferindo o som" ? "Conferindo o som…" : `Exportando MP4… ${pctR}%`;
      html = rot("ok", esc(txt)) + (renderMp4.direto ? `<span class="mp4-x" title="Cancelar a exportação">${ic("fechar")}</span>` : "");
      titulo = `Render do MP4 final: ${et || "rodando"} (${pctR}%)\nO arquivo vai para: ${renderMp4.arquivo || proj.entrega}`;
    } else if (falhou) {
      html = rot("ok", "Exportar MP4 · falhou");
      titulo = "A última exportação do MP4 falhou: " + (renderMp4.erro || "") + "\nClique para ver o que fazer";
    } else if (entregas.length) {
      html = rot("ok", `Exportado · ${entregas.join(" + ")}`) + (ex.mp4 && !ex.mp4.manual ? `<span class="mp4-pasta" title="Abrir a pasta com o MP4">${ic("pasta")}</span>` : "");
      titulo = [ex.mp4 && (ex.mp4.manual ? `Entregue (marcado à mão em ${fmtDate(Date.parse(ex.mp4.em))})` : `MP4 final: ${ex.mp4.arquivo || ""} (${fmtDate(Date.parse(ex.mp4.em))})`),
        ...faixas.map((x) => `Faixas ${x.editor === "capcut" ? "numeradas" : "com XML"}: ${x.pasta || ""} (${fmtDate(Date.parse(x.em))})`), "Clique para exportar o MP4 de novo"].filter(Boolean).join("\n");
    } else {
      html = rot("ok", ex.pedido ? "Exportando MP4…" : "Exportar MP4");
      titulo = "Exportar o MP4 final deste vídeo (não aprova nem finaliza o vídeo)";
    }
    if (b._html !== html) { b.innerHTML = html; b._html = html; } // só troca quando muda: o ✕ e a pasta não piscam a cada consulta
    b.title = titulo;
    travarBotoes();
    b.classList.toggle("on", !rodando && !falhou && entregas.length > 0);
    b.classList.toggle("falhou", falhou);
    b.classList.toggle("exportando", rodando);
    const outro = !rodando && emAndamento(); // render ou faixas rodando: espera terminar
    if (outro) b.title = `Espere ${outro} terminar`;
    b.disabled = rodando ? !renderMp4.direto : !!outro || (proj.type !== "hyperframes" && !previaAtual()); // rodando pelo Claude: só mostra o andamento; HyperFrames exporta do código, sem prévia
    b.style.setProperty("--pct", rodando ? pctR + "%" : "0%");
    $("#aprov-chip") && ($("#aprov-chip").innerHTML = "");
  }
  // Guardar no banco (07/12/2026): a mesma janela do cadastro, com o vídeo do projeto; quem escreve a ficha é o Claude (regras/guardar-estilo.md)
  $("#b-chat-rev").onclick = (e) => { e.currentTarget.blur(); irParaSessao(id, "chat"); };
  $("#b-estilo").onclick = () => {
    const arq = expDe(rev, proj?.exportacao?.invalidas).mp4?.arquivo || "", app_ = String(proj.previaJs || "").replace(/[\\/]previa\.js$/i, "");
    const noDir = (p) => (/^([a-z]:|[\\/])/i.test(p) ? p : proj.dir + "\\" + p.replace(/\//g, "\\"));
    const v = previaAtual() || proj.videos[0];
    const mp4 = arq ? noDir(arq) : "";
    addRefModal((item) => {
      const pedido = `EditClau Estilo: cadastrar no banco visual a referência ${item.id}, tirada do projeto "${proj.name}".
${proj.dir}
Leia antes: ${app_}\\regras\\guardar-estilo.md
MP4 entregue: ${mp4 || (expDe(rev, proj?.exportacao?.invalidas).mp4 ? "sem caminho registrado (veja a pasta de entrega: " + proj.entrega + ")" : "ainda não entregue")}
O que guardar, nome, categoria, trecho, marca e prévia estão no item ${item.id} do novos.json do banco visual.`;
      abrirSessaoDoProjeto(id, pedido, "Guardar no banco").catch((er) => { if (!avisoSemClaude(er)) toast(er.message); });
    }, "estilo", {
      projeto: { nome: proj.name, dir: proj.dir, mp4 },
      onde: mp4 || (v ? noDir(v.rel) : proj.dir),
      nome: String(proj.dir).split(/[\\/]/).pop(),
      marca: proj.marca || "",
      video: v ? mediaUrl(id, v.rel) : "",
    });
  };
  // o caminho antigo: pedir ao Claude (projetos que não são HyperFrames e o "Pedir ajuda" de uma exportação que falhou)
  async function pedirMp4AoClaude(falha) {
    const v = previaAtual(), ex0 = expDe(rev);
    const msg = `EditClau: exportar o MP4 final do projeto "${proj.name}".\n${proj.dir}\n${v ? `Prévia: ${v.rel} (${fmtDate(v.mtime)})\n` : ""}Pasta de entrega (grave o MP4 final na raiz dela; as faixas exportadas vão para a mesma pasta): ${proj.entrega}\n${falha ? `A exportação direta pelo botão falhou com: ${falha}\nVeja a causa, resolva e exporte.\n` : ""}${REGRA_COR}`;
    const erro = (er) => { if (!avisoSemClaude(er)) toast("Erro: " + er.message); };
    if (ex0.pedido && !falha) { abrirSessaoDoProjeto(id, msg, "Exportar o MP4 final", { semEnviar: true, estado: "O pedido de exportação já foi enviado: o Claude exporta o arquivo e marca aqui. Use <b>Enviar de novo</b> se ele não começou." }).catch(erro); return; }
    rev.exportacao = { ...(ex0.mp4 ? { mp4: ex0.mp4 } : {}), faixas: ex0.faixas, pedido: { em: new Date().toISOString(), ...(v ? { video: v.rel, mtime: Math.round(v.mtime) } : {}) } };
    await save(); renderAprovacao();
    abrirSessaoDoProjeto(id, msg, "Exportar o MP4 final").catch(erro);
  }
  function mp4Falhou() {
    document.querySelector(".modal.mp4-falha")?.remove();
    const motivo = renderMp4?.erro || "O render parou sem dizer o motivo.";
    const m = document.createElement("div"); m.className = "modal mp4-falha";
    m.innerHTML = `<div class="in" style="max-width:520px"><h3 style="margin-top:0" data-ico="aviso">A exportação do MP4 não saiu</h3><p class="sub" style="overflow-wrap:anywhere">${esc(motivo)}</p>
      <div class="row" style="justify-content:flex-end;gap:8px;flex-wrap:wrap"><button class="ghost" data-x>Fechar</button><button class="ghost" data-c>${rot("enviar", "Pedir ajuda ao Claude")}</button><button class="primary" data-r>${rot("atualizar", "Tentar de novo")}</button></div></div>`;
    m.onclick = (e) => {
      if (e.target.closest("[data-c]")) { m.remove(); pedirMp4AoClaude(motivo); }
      else if (e.target.closest("[data-r]")) { m.remove(); exportarMp4(); }
      else if (e.target === m || e.target.closest("[data-x]")) m.remove();
    };
    document.body.appendChild(m);
  }
  async function exportarMp4() {
    if (proj.type !== "hyperframes") return previaAtual() ? pedirMp4AoClaude() : toast("Renderize uma prévia primeiro");
    const ex0 = expDe(rev);
    if (ex0.pedido && !(await confirmar("Exportar direto pelo EditClau?\n\nEste MP4 já foi pedido ao Claude e ainda não saiu. Se o Claude estiver trabalhando nele agora, espere ele terminar."))) return;
    // já existe MP4 exportado: reexportar é decisão do editor (a entrega anterior pode já ter saído)
    if (ex0.mp4 && !(await confirmar(`Exportar o MP4 de novo?\n\nEste vídeo já tem um MP4 exportado${ex0.mp4.arquivo ? ` (${ex0.mp4.arquivo})` : ""}. O anterior não é apagado.`))) return;
    const pend = (rodada?.notas || []).filter((n) => n.status !== "feito").length;
    if (pend && !(await confirmar(`Exportar com notas pendentes?\n\n${pend} nota(s) desta rodada ainda não ${pend > 1 ? "foram feitas" : "foi feita"}.`))) return;
    if (mp4Ocupado) return;
    mp4Ocupado = true;
    try {
      const rota = `/api/projects/${id}/exportar-mp4`;
      let r = await api(rota, { method: "POST", body: {} });
      if (r.conferir) {
        if (!(await confirmar(`Exportar mesmo assim?\n\nA conferência de gravação limpa achou ${r.total} ${r.total > 1 ? "itens" : "item"} por cima ou dentro da filmagem:\n\n• ${r.conferir.join("\n• ")}`))) return;
        r = await api(rota, { method: "POST", body: { mesmoAssim: true } });
      }
      renderMp4 = { estado: "rodando", direto: true, pct: 0, etapa: "Começando" }; renderAprovacao();
    } catch (er) { toast("Erro: " + er.message); }
    finally { mp4Ocupado = false; }
  }
  $("#b-aprovar").onclick = async (ev) => {
    if (ev.target.closest(".mp4-pasta")) { api(`/api/projects/${id}/abrir-entrega`, { method: "POST", body: { editor: "final" } }).then(() => toast("Abrindo a pasta da entrega…")).catch((er) => toast("Erro: " + er.message)); return; }
    if (renderMp4?.estado === "rodando") {
      if (!ev.target.closest(".mp4-x") || !(await confirmar("Parar a exportação do MP4?\n\nO que já foi desenhado se perde."))) return;
      api(`/api/projects/${id}/cancelar-job`, { method: "POST" }).then(() => toast("Cancelando…")).catch((er) => toast("Erro: " + er.message));
      return;
    }
    if (mp4Falha()) return mp4Falhou();
    exportarMp4();
  };
  $("#b-pasta").onclick = () => api(`/api/projects/${id}/folder`, { method: "POST" }).then(() => toast("Abrindo a pasta do projeto…")).catch((e) => toast("Erro: " + e.message));

  // faixas separadas por camada: escolhe o editor num menu; o servidor renderiza e abre a pasta no fim
  if (proj.type !== "hyperframes") $("#b-exportar").hidden = true;
  $("#b-exportar").onclick = (ev) => {
    const btn = ev.currentTarget;
    document.querySelectorAll(".cl-menu").forEach((x) => x.remove());
    const m = document.createElement("div"); m.className = "cl-menu cl-mais";
    m.innerHTML = `<div class="cl-h cl-sec">Exportar faixas separadas (sem cor)</div>
      <button data-ed="premiere" class="com-ico"><i class="cl-ic">${ic("timeline")}</i><div class="cl-tx"><b>Com XML ${progIcones(["premiere", "davinci"])}</b><span>Faixas + XML que monta a sequência sozinho (Premiere, DaVinci e outros programas que abrem XML)</span></div></button>
      <button data-ed="capcut" class="com-ico"><i class="cl-ic">${ic("faixas")}</i><div class="cl-tx"><b>Só as faixas ${progIcones(["capcut"])}</b><span>Faixas numeradas na ordem das trilhas + guia (CapCut ou qualquer outro programa)</span></div></button>`;
    document.body.appendChild(m);
    const r = btn.getBoundingClientRect();
    m.style.top = Math.min(r.bottom + 6, window.innerHeight - m.offsetHeight - 8) + "px";
    m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - m.offsetWidth - 8)) + "px";
    const fecha = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener("pointerdown", fecha, true); } };
    setTimeout(() => document.addEventListener("pointerdown", fecha, true));
    m.onclick = async (e) => {
      const b = e.target.closest("[data-ed]"); if (!b) return;
      m.remove(); document.removeEventListener("pointerdown", fecha, true);
      escolherFaixas(b.dataset.ed);
    };
  };
  // "o que exportar": tudo, só uma faixa (cortes dos brutos, textos, efeitos, voz…) ou o que marcar. Tudo marcado = a entrega
  // completa de sempre; parcial vai para uma pasta própria ("Faixas Premiere - Efeitos…") e não mexe na entrega completa.
  async function escolherFaixas(editor) {
    const nomeEd = editor === "capcut" ? "só as faixas" : "com XML"; // o tipo de entrega, não o programa (cada editor usa o seu)
    let it; try { it = await api(`/api/projects/${id}/exportar-itens`); } catch (e) { return toast("Erro: " + e.message); }
    const nomesSom = { voz: "Voz", trilha: "Trilha", vinheta: "Som da abertura e do encerramento", sfx: "Efeitos sonoros" };
    const grupos = [
      ["Filmagem", [...(it.cortes ? [["cortes", `Cortes dos brutos (${it.cortes})`]] : []), ["montada", "Filmagem com movimentos (zoom e câmera aplicados; no XML, trilha ligada)"]]],
      ["Camadas com transparência", (it.camadas || []).map((c) => [c.id, c.nome])],
      ["Áudio", Object.keys(nomesSom).filter((k) => it.sons?.[k]).map((k) => [k, `${nomesSom[k]} (${it.sons[k]})`])],
    ].filter(([, l]) => l.length);
    const todos = grupos.flatMap(([, l]) => l.map(([k]) => k));
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<div class="in"><h3 style="margin-top:0" data-ico="exportar">O que exportar (${nomeEd})?</h3>
      <p class="sub">Marque o que quiser levar. Tudo marcado é a entrega completa; menos que isso sai numa pasta separada, sem apagar a completa.</p>
      ${editor === "premiere" ? `<div class="ex-sel-g"><b>Formato da entrega</b>
        <label class="ex-sel-i"><input type="radio" name="ex-fmt" value="unica" checked/><span>Uma faixa por tipo (recomendado): a filmagem em um arquivo por trecho contínuo do bruto, voz, trilha e efeitos sonoros em um arquivo cada</span></label>
        <label class="ex-sel-i"><input type="radio" name="ex-fmt" value="separado"/><span>Cortes e sons separados: um arquivo por corte e por som</span></label></div>` : ""}
      <div class="ex-sel-topo"><button class="ghost mini" data-todas>Marcar tudo</button><button class="ghost mini" data-nenhuma>Desmarcar tudo</button></div>
      ${grupos.map(([g, l]) => `<div class="ex-sel-g"><b>${esc(g)}</b>${l.map(([k, n]) => `<label class="ex-sel-i"><input type="checkbox" data-it="${esc(k)}" checked/><span>${esc(n)}</span><button type="button" class="ghost mini" data-so="${esc(k)}" title="Marcar só este">só este</button></label>`).join("")}</div>`).join("")}
      ${(it.ausentes || []).length ? `<div class="ex-sel-g ex-sel-vazias"><b>Sem conteúdo neste projeto (não saem)</b>${it.ausentes.map((a) => `<div class="ex-sel-i vazia"><span>${esc(a.nome)}</span><em>${esc(a.motivo)}</em></div>`).join("")}</div>` : ""}
      <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Cancelar</button><button class="primary" data-ok>Exportar</button></div></div>`;
    document.body.appendChild(m);
    const caixas = () => [...m.querySelectorAll("[data-it]")], marcadas = () => caixas().filter((c) => c.checked).map((c) => c.dataset.it);
    const atualiza = () => { const n = marcadas().length, b = m.querySelector("[data-ok]"); b.disabled = !n; b.textContent = !n ? "Marque algo" : n === todos.length ? `Exportar tudo (${nomeEd})` : `Exportar ${n} de ${todos.length} (${nomeEd})`; };
    m.onchange = atualiza; atualiza();
    m.onclick = (e) => {
      if (e.target.closest("[data-x]") || e.target === m) return m.remove();
      if (e.target.closest("[data-todas]")) { caixas().forEach((c) => { c.checked = true; }); return atualiza(); }
      if (e.target.closest("[data-nenhuma]")) { caixas().forEach((c) => { c.checked = false; }); return atualiza(); }
      const so = e.target.closest("[data-so]"); if (so) { caixas().forEach((c) => { c.checked = c.dataset.it === so.dataset.so; }); return atualiza(); }
      if (e.target.closest("[data-ok]")) { const sel = marcadas(); if (!sel.length) return; exportarFaixas.separado = m.querySelector('input[name="ex-fmt"]:checked')?.value === "separado"; m.remove(); exportarFaixas(editor, sel.length === todos.length ? null : sel); }
    };
  }
  // exportar faixas: só exporta e registra (tag e aviso); não aprova nada, porque o editor costuma continuar em outro programa.
  // Com a prévia desatualizada não exporta: as faixas sairiam de arquivos que ninguém revisou.
  async function exportarFaixas(editor, faixas) {
    const nomeEd = editor === "capcut" ? "só as faixas" : "com XML", v = previaAtual();
    const dialogo = (html) => { const m = document.createElement("div"); m.className = "modal"; m.innerHTML = `<div class="in">${html}</div>`; document.body.appendChild(m); return m; };
    if (proj.previaDesatualizada) {
      const m = dialogo(`<h3 style="margin-top:0" data-ico="render">Renderize a prévia antes de exportar</h3>
        <p class="sub">Algum arquivo do projeto mudou depois desta prévia. As faixas saem dos arquivos atuais, então você veria uma versão e exportaria outra. Renderize a prévia, confira e exporte em seguida.</p>
        <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Cancelar</button><button class="primary" data-r>Renderizar prévia</button></div>`);
      m.onclick = (e) => { if (e.target.closest("[data-r]")) { m.remove(); $("#b-render").click(); } if (e.target.closest("[data-x]") || e.target === m) m.remove(); };
      return;
    }
    if (!v) return toast("Renderize uma prévia primeiro");
    // esta versão já foi entregue para este editor: avisa e deixa abrir a pasta em vez de exportar de novo sem querer
    const feita = !faixas && expDe(rev).faixas.find((x) => x.editor === editor && v.mtime <= Date.parse(x.em) + 5000);
    if (feita && !exportarFaixas.deNovo) {
      const m = dialogo(`<h3 style="margin-top:0" data-ico="faixas">Faixas já exportadas</h3>
        <p class="sub">As faixas desta versão (${nomeEd}) já foram exportadas em ${fmtDate(Date.parse(feita.em))}.<br/><span style="word-break:break-all">${esc(feita.pasta || "")}</span><br/><br/>Exportar de novo substitui os arquivos dessa pasta (feche o programa de edição antes, se ele estiver com eles abertos).</p>
        <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Cancelar</button><button class="ghost" data-de-novo>Exportar de novo</button><button class="primary" data-abrir>Abrir a pasta</button></div>`);
      m.onclick = async (e) => {
        if (e.target.closest("[data-x]") || e.target === m) return m.remove();
        if (e.target.closest("[data-abrir]")) {
          m.remove();
          return api(`/api/projects/${id}/abrir-entrega`, { method: "POST", body: { editor } }).then(() => toast("Abrindo a pasta das faixas…")).catch((err) => toast("Erro: " + err.message));
        }
        if (e.target.closest("[data-de-novo]")) { m.remove(); exportarFaixas.deNovo = true; try { await exportarFaixas(editor); } finally { exportarFaixas.deNovo = false; } }
      };
      return;
    }
    const enviar = async () => {
      try { await api(`/api/projects/${id}/exportar`, { method: "POST", body: { editor, ...(faixas ? { faixas } : {}), ...(editor === "premiere" && exportarFaixas.separado ? { formato: "separado" } : {}) } }); }
      catch (err) { return toast("Erro: " + err.message); }
      toast(`Exportando ${faixas ? faixas.length + " faixa(s)" : "as faixas"} (${nomeEd})… a pasta abre quando terminar`);
      vigiarJob();
    };
    return enviar();
  }

  $("#b-desf").onclick = () => desfazer();
  $("#b-ref").onclick = () => refazer();
  $("#b-new").onclick = async () => { marcar("nova rodada"); rodada = null; ensureRodada(); await save(); renderSelectors(); renderNotes(); toast("Nova rodada aberta"); };
  $("#b-studio").onclick = (e) => openStudio(id, e.target);
  $("#b-claude").onclick = (e) => openClaude(id, e.currentTarget);
  $("#b-render").onclick = (e) => {
    const btn = e.target;
    // prévia já em dia: confirma antes de gastar minutos de render sem necessidade
    if (!proj.previaDesatualizada && previaAtual()) {
      const m = document.createElement("div"); m.className = "modal";
      m.innerHTML = `<div class="in"><h3 style="margin-top:0" data-ico="ok">A prévia já está atualizada</h3><p class="sub">Nenhum arquivo do projeto mudou depois da última prévia. Renderizar de novo gera a mesma coisa e leva alguns minutos.</p>
        <div class="row" style="justify-content:flex-end"><button class="primary" data-x>Cancelar</button><button class="ghost" data-ok>Renderizar mesmo assim</button></div></div>`;
      document.body.appendChild(m);
      m.onclick = (ev) => {
        if (ev.target.closest("[data-ok]")) { m.remove(); startRender(id, $("#jobline"), btn, () => atualizarPrevia()).then(vigiarJob); }
        else if (ev.target.closest("[data-x]") || ev.target === m) m.remove();
      };
      return;
    }
    startRender(id, $("#jobline"), btn, () => atualizarPrevia()).then(vigiarJob);
  };
  if (aguardandoClaude(proj)) { // nada para renderizar até o Claude montar o vídeo
    const b = $("#b-render"); b.disabled = true; b.title = "Disponível depois que o Claude montar o vídeo (Iniciar a sessão do Claude)";
    $("#b-studio").disabled = true; $("#b-studio").title = b.title;
  }
  if (proj.previaDesatualizada) { // alguém mexeu no projeto (Studio, código) depois da última prévia
    const b = $("#b-render"); b.classList.add("atencao"); b.title = "Algum arquivo do projeto mudou depois desta prévia: renderize para ver a versão atual";
    b.insertAdjacentHTML("beforebegin", `<span class="chip pendente" id="desat-chip" title="${esc(b.title)}">Prévia desatualizada</span>`);
    b.addEventListener("click", () => { b.classList.remove("atencao"); $("#desat-chip")?.remove(); });
  }
  if (proj.type === "video") { // vídeo importado: não tem timeline nem render; a versão nova vem do arquivo
    $("#b-studio").hidden = true;
    $("#b-render").innerHTML = ic("versao"); $("#b-render").title = "Importar nova versão";
    $("#b-render").onclick = (e) => novaVersao(id, e.currentTarget, () => atualizarPrevia());
    // projeto antigo (só revisão): vira HyperFrames para receber animações, legendas e textos (02/12/2026; importar já cria assim)
    const bh = document.createElement("button"); bh.className = "primary"; bh.id = "b-virar-hf"; bh.textContent = "Transformar em HyperFrames";
    bh.title = "Vira um projeto HyperFrames com este vídeo como base, para o Claude pôr animações, legendas e textos por cima. As notas da revisão continuam.";
    $("#b-render").insertAdjacentElement("beforebegin", bh);
    bh.onclick = async () => {
      if (!await confirmar("Transformar em projeto HyperFrames?\n\nO vídeo vai para assets/video/ como base da composição e o som dele sai para assets/audio/. As notas continuam. Depois disso dá para pedir animações, legendas e textos ao Claude.")) return;
      bh.disabled = true; bh.textContent = "Transformando…";
      try { await api(`/api/projects/${id}/virar-hyperframes`, { method: "POST", body: {} }); toast("Agora é um projeto HyperFrames"); route(); }
      catch (e) { toast("Não deu: " + e.message); bh.disabled = false; bh.textContent = "Transformar em HyperFrames"; }
    };
  }

  // troca o vídeo do reprodutor pela prévia nova, no mesmo frame em que a pessoa estava
  let trocando = false;
  async function atualizarPrevia(avisar) {
    if (trocando) return;
    trocando = true;
    try {
      const fresh = await api(`/api/projects/${id}`).catch(() => null);
      if (!fresh) return;
      proj = fresh; seletorTrechos(); drawTrechos();
      const sig = assinaturaVideos();
      if (sig === videosVistos && (temVideo(videoRel) || !proj.videos.some((v) => v.playable))) return; // nada mudou (projeto sem prévia não remonta a cada checagem)
      videosVistos = sig;
      const frame = frameNow();
      if (video) video.pause();
      videoRel = proj.videos.find((v) => v.playable)?.rel || null;
      renderSelectors(); mountVideo(frame); renderAprovacao();
      if (avisar) toast("Prévia atualizada");
    } finally { trocando = false; }
  }

  // Com render ou exportação rodando neste projeto, Render, Exportar MP4 e Faixas ficam apagados (18/12/2026). O estado vem
  // do servidor, então vale depois de recarregar; o ✕ do MP4 e o F5 continuam.
  function travarBotoes() {
    const oque = emAndamento();
    for (const b of [$("#b-render"), $("#b-exportar")]) {
      if (!b) continue;
      if (oque) {
        if (!b.dataset.travado) b.dataset.antes = b.title;
        b.dataset.travado = "1"; b.disabled = true; b.title = `Espere ${oque} terminar`;
      } else if (b.dataset.travado) {
        delete b.dataset.travado; b.title = b.dataset.antes || "";
        b.disabled = b.id === "b-render" && aguardandoClaude(proj);
      }
    }
  }

  // render pedido de fora (pelo Claude): mostra o andamento na linha de status
  let jobVisto = null;
  const vigiarJob = async () => {
    const j = await api(`/api/projects/${id}/job`).catch(() => null);
    if (j) { jobRodando = j.state === "rodando" ? j.kind || "render" : null; travarBotoes(); renderAprovacao(); }
    if (!j || j.state === "nenhum" || j.kind === "mp4") return; // o MP4 final mostra o andamento no próprio botão
    const jl = $("#jobline"); if (!jl) return;
    const lines = linhasDoJob(j.log);
    const exp = j.kind === "exportar";
    if (j.state === "rodando") { jl.hidden = false; jl.textContent = (exp ? "Exportando faixas… " : "Renderizando prévia nova… ") + andamentoDoJob(j.log); jobVisto = j.started; }
    else if (jobVisto === j.started) {
      jl.innerHTML = j.state === "ok" ? simb(exp ? "Faixas exportadas ✔ (pasta aberta no Explorador)" : "Prévia nova pronta ✔") : simb(exp ? "Erro na exportação ✖ " : "Erro no render ✖ ") + esc((lines.slice(-1)[0] || "").slice(0, 120));
      if (exp && j.state === "ok") toast("Faixas exportadas ✔");
      // arquivo da entrega anterior aberto em outro programa: a mensagem do exportador já diz o que fazer
      const emUso = exp && j.state !== "ok" && lines.find((l) => l.startsWith("ARQUIVO EM USO"));
      if (emUso) { jl.textContent = "Não exportei: " + emUso.replace(/^ARQUIVO EM USO: /, "arquivo em uso: "); toast("Não exportei: um arquivo da exportação anterior está aberto. Feche e exporte de novo."); }
      jobVisto = null; setTimeout(() => { if (jl) jl.hidden = true; }, exp ? 8000 : 4000);
    }
  };

  // ---------------------------------------------------------------- trecho isolado
  // I / O marcam entrada e saída; "Refazer só este trecho" cria trechos/<nome>/ como projeto à parte (o vídeo inteiro não
  // muda e nada é juntado a ele). Seletor da prévia: Vídeo inteiro · Trecho (abre a revisão do trecho) · No contexto
  // (o vídeo inteiro tocando com o trecho no lugar: o trecho toca inteiro, mesmo mais longo, e o vídeo volta na saída).
  function drawTrechos() {
    linhaTempo?.redesenhar?.(); // a timeline nova (edição) também mostra o trecho e a seleção I/O
    const lay = $("#tr-lay"); if (!lay || !duration) return;
    const pc = (s) => (Math.min(duration, Math.max(0, s)) / duration) * 100;
    let h = trechosDe().map((t) => `<div class="tr-band ${ctx?.t.id === t.id ? "ctx" : ""}" style="left:${pc(t.ini)}%;width:${Math.max(0.4, pc(t.fim) - pc(t.ini))}%"><span data-tr="${t.id}" title="Trecho ${esc(t.nome)} (${fmtSeg(t.ini)}–${fmtSeg(t.fim)}), separado do vídeo inteiro · clique para abrir">${ic("tesoura")} ${esc(t.nome)}</span></div>`).join("");
    const { ini, fim } = trechoSel;
    // seleção I/O: tracejada, com os botões em cima dela (os tempos, ✂ Refazer só este trecho e ×)
    if (ini != null || fim != null) {
      const a = ini ?? 0, b = fim ?? duration, ok = ini != null && fim != null;
      h += `<div class="tr-sel" style="left:${pc(Math.min(a, b))}%;width:${Math.max(0.2, Math.abs(pc(b) - pc(a)))}%"><span class="tr-acoes ${pc(Math.min(a, b)) > 62 ? "dir" : ""}"><b title="${Teclas.dica("ent", "Entrada")} e ${Teclas.dica("sai", "saída")}">${ini != null ? fmtSeg(ini) : "…"}–${fim != null ? fmtSeg(fim) : "…"}</b>`
        + (ok ? `<button data-trv="criar" title="Refazer só este pedaço do vídeo, como projeto à parte">${ic("tesoura")} Refazer só este trecho</button>` : `<i>${ini == null ? Teclas.dica("ent", "marque a entrada") : Teclas.dica("sai", "marque a saída")}</i>`)
        + `<button data-trv="limpar" class="x" title="Tirar a marcação (Esc)">${ic("fechar")}</button></span></div>`;
    }
    lay.innerHTML = h;
  }
  // abas (Vídeo inteiro · Trecho · No contexto) e barra do player: alça ⠿ arrasta. As abas ficam por padrão na timeline,
  // acima da régua (como as sequências do Premiere), e podem ir para cima ou para baixo do vídeo; a barra do player, para
  // cima ou para baixo do vídeo. A posição fica no navegador; duplo clique na alça volta ao padrão.
  const POS_PADRAO = { abas: "timeline", ctl: "baixo" };
  const posBarra = (k) => { try { return localStorage.getItem("rv-barra-" + k) || POS_PADRAO[k]; } catch { return POS_PADRAO[k]; } };
  const aplicarBarras = () => {
    const st = $('[data-pn="previa"]'), tlp = $('[data-pn="timeline"]'), abas = $("#pv-abas"); if (!st) return;
    for (const k of ["abas", "ctl"]) { st.classList.toggle(`${k}-cima`, posBarra(k) === "cima"); st.classList.toggle(`${k}-baixo`, posBarra(k) === "baixo"); }
    if (posBarra("abas") === "timeline" && tlp) { if (abas.parentElement !== tlp) tlp.insertBefore(abas, tlp.querySelector(".tl-corpo")); }
    else if (abas.parentElement !== st) st.insertBefore(abas, st.firstChild);
  };
  aplicarBarras();
  document.querySelectorAll('.barra-movel > .barra-grip').forEach((grip) => {
    const barra = grip.parentElement, k = barra.dataset.barra;
    grip.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation(); try { grip.setPointerCapture(e.pointerId); } catch {}
      const st = $('[data-pn="previa"]'), tlp = $('[data-pn="timeline"]'), x0 = e.clientX, y0 = e.clientY;
      const dentro = (el, x, y) => { const r = el?.getBoundingClientRect(); return r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
      // onde a barra cai: abas na timeline (qualquer ponto dela) ou na prévia (metade de cima / de baixo do vídeo)
      const alvo = (x, y) => {
        if (k === "abas" && dentro(tlp, x, y)) return "timeline";
        if (dentro(st, x, y)) { const vr = $("#viewport").getBoundingClientRect(); return y < vr.top + vr.height / 2 ? "cima" : "baixo"; }
        return null;
      };
      const marcar = (a) => { st.dataset.alvo = a === "cima" || a === "baixo" ? a : ""; if (tlp) tlp.dataset.alvo = a === "timeline" ? a : ""; };
      barra.classList.add("arrastando");
      grip.onpointermove = (m) => { barra.style.transform = `translate(${k === "abas" ? m.clientX - x0 : 0}px, ${m.clientY - y0}px)`; marcar(alvo(m.clientX, m.clientY)); };
      grip.onpointerup = (m) => {
        grip.onpointermove = grip.onpointerup = null; barra.classList.remove("arrastando"); barra.style.transform = ""; marcar(null);
        const a = alvo(m.clientX, m.clientY);
        if (a) try { localStorage.setItem("rv-barra-" + k, a); } catch {}
        aplicarBarras(); sizePlayer();
      };
    });
    grip.addEventListener("dblclick", () => { try { localStorage.removeItem("rv-barra-" + k); } catch {} aplicarBarras(); sizePlayer(); });
  });
  function seletorTrechos() {
    const box = $("#pv-trechos"); if (!box) return;
    let h = "";
    if (ehTrecho) {
      const o = proj.trecho;
      h = o.origemId ? `<button class="pv-modo" data-trv="ctx" title="O vídeo inteiro com este trecho tocando no lugar de ${fmtSeg(o.ini)}–${fmtSeg(o.fim)}">Vídeo inteiro</button><button class="pv-modo on" title="Revisando só o trecho (projeto à parte)">Trecho: ${esc(o.nome)}</button>` : ""; // sem aba "Original" (09/11/2026): o vídeo inteiro é sempre com o trecho no lugar
    } else {
      const ts = trechosDe();
      if (ts.length) h = ts.map((t) => `<button class="pv-modo ${ctx?.t.id === t.id ? "on" : ""}" data-trv="ctx" data-tid="${t.id}" title="O vídeo inteiro com o trecho ${esc(t.nome)} tocando no lugar de ${fmtSeg(t.ini)}–${fmtSeg(t.fim)}${t.previa || modoVivo() ? "" : " (o trecho ainda não tem prévia)"}">Vídeo inteiro${ts.length > 1 ? " · " + esc(t.nome) : ""}</button>`).join("") + ts.map((t) => `<button class="pv-modo" data-trv="abrir" data-tid="${t.id}" title="Abre a revisão só do trecho (${fmtSeg(t.ini)}–${fmtSeg(t.fim)})">Trecho: ${esc(t.nome)}</button></button>`).join("") ;
    }
    const mudou = box.innerHTML !== h || $("#pv-abas").hidden !== !h;
    box.innerHTML = h; $("#pv-abas").hidden = !h;
    if (mudou && video) sizePlayer(); // a barra de abas aparece/some: o vídeo se reacomoda
  }
  const acaoTrecho = (e) => {
    const b = e.target.closest("[data-trv]"); if (!b) return; b.blur();
    const v = b.dataset.trv, t = trechosDe().find((x) => x.id === b.dataset.tid);
    if (v === "inteiro") { if (ehTrecho) location.hash = "#/p/" + proj.trecho.origemId + "?orig=1"; else desligarContexto(); }
    if (v === "abrir" && t) location.hash = "#/p/" + t.id;
    if (v === "ctx") { if (ehTrecho) location.hash = `#/p/${proj.trecho.origemId}?ctx=${id}`; else if (t && ctx?.t.id !== t.id) ligarContexto(t); }
    if (v === "criar") criarTrechoModal();
    if (v === "limpar") { trechoSel.ini = trechoSel.fim = null; seletorTrechos(); drawTrechos(); }
  };
  $("#pv-trechos").onclick = acaoTrecho;
  $("#tr-lay").onclick = (e) => { const s = e.target.closest("[data-tr]"); if (s) { e.stopPropagation(); location.hash = "#/p/" + s.dataset.tr; return; } acaoTrecho(e); };
  function marcarTrecho(qual) {
    if (ehTrecho) return toast("Isto já é um trecho: marque o trecho novo na revisão do vídeo inteiro");
    if (!video) return;
    const t = Math.round(frameNow()) / fps;
    trechoSel[qual] = t;
    if (trechoSel.ini != null && trechoSel.fim != null && trechoSel.fim < trechoSel.ini) [trechoSel.ini, trechoSel.fim] = [trechoSel.fim, trechoSel.ini];
    seletorTrechos(); drawTrechos();
    toast(qual === "ini" ? `Entrada do trecho em ${fmtSeg(t)}` : `Saída do trecho em ${fmtSeg(t)}`);
  }
  // "Vídeo inteiro": o trecho toca no lugar dele. Com a revisão Ao vivo, o trecho também toca ao vivo (o código do trecho, sem
  // render, 09/11/2026: antes era sempre o MP4 da prévia do trecho, que ficava velho a cada mudança); no Último render, o MP4 dele.
  let ctxPedido = 0;
  async function ligarContexto(t, quieto) {
    desligarContexto(true);
    const vivo = modoVivo(), pedido = ++ctxPedido;
    if (!vivo && !t?.previa) return toast("Este trecho ainda não tem prévia: abra o trecho e renderize a prévia dele");
    let v;
    if (vivo) {
      try { await carregarTocadorHF(); const info = await infoComposicao(t.id); if (pedido !== ctxPedido) return; v = criarTocadorVivo(t.id, info); }
      catch (e) { if (pedido === ctxPedido) toast("Não consegui tocar o trecho ao vivo: " + e.message); return; }
      v.el.classList.add("ctx-vid"); v.hidden = true; v.playbackRate = rate;
      v.htmlVisto = 0;
    } else {
      v = document.createElement("video"); v.className = "ctx-vid"; v.hidden = true; v.preload = "auto"; v.playsInline = true;
      v.src = mediaUrl(t.id, t.previa.rel) + "&v=" + Math.round(t.previa.mtime);
    }
    v.addEventListener("ended", () => { if (ctx?.v === v && ctx.tocando && (video.currentTime >= ctx.t.fim - 1 / fps || ctx.esperando || video.paused)) sairDoTrecho(true); });
    player.appendChild(v.el || v);
    ctx = { t, v, tocando: false };
    seletorTrechos(); drawTrechos(); seguirContexto();
    if (!quieto) toast(`Vídeo inteiro com o trecho “${t.nome}” no lugar de ${fmtSeg(t.ini)}–${fmtSeg(t.fim)}${vivo ? " (ao vivo)" : ""}`);
  }
  function desligarContexto(quieto) {
    if (!ctx) { ctxPedido++; return; }
    ctx.v.pause(); ctx.v.remove(); if (video) video.muted = false; ctx = null; ctxPedido++;
    seletorTrechos(); drawTrechos(); if (!quieto) toast("Original, sem o trecho");
  }
  // a cada quadro (09/11/2026, troca contínua): o vídeo principal NUNCA para durante o trecho. Ele segue tocando, mudo e escondido
  // por baixo, e o trecho aparece por cima. Enquanto o trecho toca, ele é quem manda no tempo: a velocidade do principal (invisível)
  // é corrigida para andar junto. Na saída basta esconder o trecho e devolver o som: o principal já está andando no ponto certo,
  // sem seek nem play (que no ao vivo levam ~0,5–1 s para arrancar). O trecho começa a tocar escondido um pouco antes da entrada,
  // adiantado pela demora medida do tocador (latVivo).
  function seguirContexto() {
    if (!ctx || !video) return;
    const { t, v } = ctx, tm = video.currentTime, slot = Math.min(v.duration || 1e9, t.fim - t.ini);
    if (ctx.tocando) {
      // calibra o pré-arranque: no primeiro quadro com o trecho andando, mede quanto ele está atrás (+) ou à frente (−) do vídeo
      // inteiro e corrige a antecedência da próxima entrada (latVivo)
      if (ctx.armEm && !v.paused && v.currentTime > 0.02 && !video.paused) {
        const d = (tm - t.ini) - v.currentTime; ctx.armEm = 0;
        latVivo = Math.min(2, Math.max(0, latVivo + d * 0.6)); try { localStorage.setItem("editclau.latVivo", String(latVivo)); } catch {}
      }
      const fimTrecho = v.ended || (v.duration && v.currentTime >= v.duration - 0.5 / fps);
      if (ctx.esperando) { if (fimTrecho) sairDoTrecho(true); return; } // trecho bem mais longo: o vídeo inteiro esperou parado
      if (video.paused) return; // pausado pelo editor
      // o som do vídeo inteiro liga (em volume 0) um pouco antes da saída: ligar o som do ao vivo na hora da troca dava um tranco
      if (!ctx.preSom && tm >= t.fim - 0.2) { ctx.preSom = true; video.volume = 0; video.muted = false; }
      if (tm >= t.fim - 0.5 / fps) {
        // trecho bem mais longo que o pedaço (> 1,5 s): o vídeo inteiro espera parado o trecho acabar
        if (!fimTrecho && (v.duration || 0) - v.currentTime > 1.5) { video.pause(); ctx.esperando = true; return; }
        return sairDoTrecho(true);
      }
      // deriva grande (depois de pausar e continuar, por exemplo): realinha o trecho uma vez
      if (!v.paused && !fimTrecho && Math.abs((tm - t.ini) - v.currentTime) > 0.25 && performance.now() - (ctx.realinhou || 0) > 1500) {
        ctx.realinhou = performance.now(); v.currentTime = Math.max(0, tm - t.ini);
      }
      return;
    }
    // vários trechos: a agulha entrando em outro (com prévia) passa o contexto para ele
    { const outro = trechosDe().find((x) => (x.previa || modoVivo()) && x.id !== t.id && tm >= x.ini - 0.005 && tm < x.fim); if (outro) return ligarContexto(outro, true); }
    // acabou de sair do trecho: o principal pode estar a um quadro do fim; não religa o trecho até ele passar do fim
    if (ctx.saiu) { if (tm >= t.fim || tm < t.ini - 0.05) ctx.saiu = false; else { v.hidden = true; video.muted = false; return; } }
    const dentro = tm >= t.ini - 0.005 && tm < t.fim;
    if (!video.paused) {
      // pré-arranque: pouco antes da entrada o trecho começa a tocar do 0, escondido e mudo
      if (!dentro && !ctx.armado && tm < t.ini && t.ini - tm <= latVivo) { ctx.armado = true; ctx.armEm = performance.now(); v.muted = true; v.currentTime = 0; v.play(); }
      if (dentro) { // entrou: o trecho aparece por cima e o principal segue tocando, mudo, por baixo
        if (!ctx.armado || v.paused) { v.currentTime = Math.max(0, tm - t.ini); ctx.armEm = performance.now(); v.play(); }
        else if (!ctx.armEm && Math.abs((tm - t.ini) - v.currentTime) > 0.15) v.currentTime = Math.max(0, tm - t.ini);
        ctx.armado = false; ctx.taxa = rate; ctx.tocando = true; ctx.esperando = false;
        v.muted = false; v.hidden = false; video.muted = true;
        return;
      }
      if (!ctx.armado) v.hidden = true;
      video.muted = false;
      return;
    }
    // parado (arrastando a agulha, quadro a quadro): mostra o quadro certo do trecho
    if (ctx.armado) { v.pause(); ctx.armado = false; }
    v.hidden = !dentro; video.muted = dentro; v.muted = false;
    if (dentro) { const alvo = Math.min((v.duration || 1e9) - 0.01, tm - t.ini); if (Math.abs(v.currentTime - alvo) > 0.03) v.currentTime = alvo; }
  }
  function sairDoTrecho(continuar) {
    if (!ctx || !ctx.tocando) return; // já saiu: ignora um segundo "ended"
    const esperava = ctx.esperando;
    ctx.tocando = false; ctx.esperando = false; ctx.armado = false;
    // troca no mesmo quadro: esconde o trecho (corte seco na imagem) e o som cruza rápido (~40 ms, metade já no primeiro passo): o do
    // trecho desce e o do principal sobe (já estava ligado em volume 0). Com 120 ms o começo da parte seguinte soava cortado.
    // O trecho só pausa no fim do cruzamento
    ctx.v.hidden = true; ctx.preSom = false; video.volume = 0.5;
    { const vv = ctx.v, passos = 2; if (video.muted) { video.muted = false; }
      for (let i = 1; i <= passos; i++) setTimeout(() => { video.volume = i / passos; if (ctx?.v === vv && ctx.tocando) return; vv.volume = 1 - i / passos; if (i === passos) { vv.pause(); vv.volume = 1; } }, i * 20); }
    if (ctx.taxa != null && video.playbackRate !== ctx.taxa) video.playbackRate = ctx.taxa;
    ctx.saiu = true; ctx.saiuEm = performance.now();
    // principal parado esperando (trecho bem mais longo): leva ao fim do trecho e só dá play depois que o seek terminar (no ao vivo um
    // play junto com o seek se perdia e o vídeo ficava pausado). Andando, ele já está no ponto: nada de seek
    if (esperava && video.currentTime < ctx.t.fim - 1 / fps) {
      if (continuar) video.addEventListener("seeked", () => {
        if (video.paused) video.play();
        // garantia: se o tocador não arrancou (play perdido), pede de novo
        const t0 = video.currentTime; setTimeout(() => { if (!video.paused && Math.abs(video.currentTime - t0) < 0.01) { video.pause(); video.play(); } }, 600);
      }, { once: true });
      video.currentTime = ctx.t.fim + 1.5 / fps;
      return;
    }
    if (continuar && (esperava || video.paused)) video.play();
  }
  async function criarTrechoModal() {
    if (ehTrecho) return toast("Isto já é um trecho: marque o trecho novo na revisão do vídeo inteiro");
    const { ini, fim } = trechoSel;
    if (ini == null || fim == null || fim - ini < 0.1) return toast(`Marque a ${Teclas.dica("ent", "entrada")} e a ${Teclas.dica("sai", "saída")} do trecho na timeline`);
    video?.pause();
    let ref = null;
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<form class="in refform">
      <h3 style="margin-top:0" data-ico="tesoura">${ic("tesoura")} Refazer só este trecho</h3>
      <p class="sub" style="margin:0"><b>${fmtSeg(ini)} – ${fmtSeg(fim)}</b> (${(fim - ini).toFixed(2)} s). Vira um projeto à parte em <code>trechos/</code>: o vídeo inteiro não muda e nada é juntado a ele. A prévia, a revisão e as faixas saem só deste pedaço, no tempo dele.</p>
      <label>Nome do trecho<input name="nome" required value="trecho ${trechosDe().length + 1}" /></label>
      <label>O que mudar neste trecho<textarea name="pedido" rows="4" placeholder="Ex.: entrou a fala nova “de receituário” (ElevenLabs); complete a animação com uma imagem de receituário e ponha o CONSTANTEMENTE no tempo novo."></textarea></label>
      <div class="row" style="align-items:center"><button type="button" id="tr-ref">${rot("midia", "Referência")}</button><span class="hint" id="tr-ref-nome" style="margin:0">Opcional: vídeo ou áudio com a mudança (ex.: o trecho exportado do seu programa de edição com a fala nova). Vai copiado para o trecho.</span></div>
      <div class="job" hidden></div>
      <div class="row" style="justify-content:flex-end;margin-top:6px"><button type="button" class="ghost" data-x>Cancelar</button><button class="primary" type="submit">${rot("enviar", "Criar e enviar o pedido")}</button></div>
    </form>`;
    document.body.appendChild(m);
    const f = $("form", m); f.pedido.focus();
    m.onclick = (e) => { if (e.target.closest("[data-x]") || e.target === m) m.remove(); };
    $("#tr-ref", m).onclick = async () => { const p = await escolherCaminho("midia", "Escolher a referência do trecho (vídeo ou áudio)"); if (p) { ref = p; $("#tr-ref-nome", m).textContent = p.split(/[\\/]/).pop(); } };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const job = $(".job", f); job.hidden = false; job.textContent = "Criando o trecho…";
      let r;
      try { r = await api(`/api/projects/${id}/trecho`, { method: "POST", body: { ini, fim, nome: f.nome.value, pedido: f.pedido.value, referencia: ref } }); }
      catch (er) { job.textContent = "Erro: " + er.message; return; }
      // prévia do trecho como está hoje (curta, sai rápido): o Claude publica a nova por cima quando terminar
      api(`/api/projects/${r.id}/render`, { method: "POST" }).catch(() => {});
      const previaJs = proj.previaJs, pedido = f.pedido.value.trim();
      const prompt = `EditClau: refazer só um TRECHO do projeto "${proj.name}" — ${fmtSeg(ini)} a ${fmtSeg(fim)} do vídeo inteiro (trecho "${r.info.nome}")\n${r.dir}\\TRECHO.json\n`
        + `O trecho é um projeto HyperFrames à parte (o 0 dele = ${ini} s do vídeo inteiro). O vídeo inteiro NÃO muda e nada é juntado a ele: mexa só nesta pasta. compositions/ são cópias (pode editar); assets/ é a mesma pasta do vídeo inteiro (acrescente arquivos novos, não altere nem apague os que existem). A duração pode mudar (ex.: fala nova mais longa): ajuste o data-duration do root.\n`
        + (pedido ? `Pedido: ${pedido}\n` : "Pedido: ainda não escrito; pergunte ao editor o que mudar.\n")
        + (r.info.referencia ? `Referência do editor: ${r.dir}\\${r.info.referencia.replace(/\//g, "\\")} (abra/transcreva antes de mexer: é o que ele quer no trecho).\n` : "")
        + `${REGRA_COR}\n${REGRA_FAIXAS}\n`
        + `Ao terminar, publique a prévia do trecho: node "${previaJs}" "${r.dir}"`;
      let copiou = false; try { await navigator.clipboard.writeText(prompt); copiou = true; } catch {}
      let st = `Sessão nova aberta no ${nomeMotor()} com o pedido`, chatT = false;
      try { const rt = await api(`/api/projects/${r.id}/claude`, { method: "POST", body: { prompt } }); if (noChat(rt)) { chatT = true; st = "Pedido enviado no chat do EditClau"; } }
      catch (er) { st = null; if (!avisoSemClaude(er)) toast("Erro: " + er.message); }
      m.querySelector(".in").innerHTML = `<h3 style="margin-top:0" data-ico="tesoura">Trecho “${esc(r.info.nome)}” criado ${ic("ok")}</h3>
        <p class="sub">${st ? `<b>${st}.</b>${chatT ? "" : " Confira e envie."}` : copiou ? `Não abri o ${nomeMotor()}: a mensagem está copiada, cole numa sessão (Ctrl+V).` : "Copie a mensagem abaixo e envie ao Claude."} A prévia do trecho está sendo renderizada.</p><pre>${esc(prompt)}</pre>
        <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Ficar aqui</button><button class="primary" data-ir>Abrir o trecho</button></div>`;
      m.querySelector("[data-ir]").onclick = () => { m.remove(); location.hash = "#/p/" + r.id; };
      trechoSel.ini = trechoSel.fim = null;
      const fresh = await api(`/api/projects/${id}`).catch(() => null); if (fresh) proj = fresh;
      seletorTrechos(); drawTrechos();
    };
  }

  // ---- teclas da Revisão: o que cada ação faz (qual tecla é de cada uma vem de atalhos.js, que o editor troca na tela)
  let tras = null, velAntes = null; // tocar de trás para frente (o <video> não toca ao contrário: a agulha anda sozinha, sem som)
  const pararTras = () => { if (tras) clearInterval(tras.t); tras = null; };
  const velocidade = (r) => { if (!video) return; video.playbackRate = r; const sv = $("#rsel-speed"); if (sv && [...sv.options].some((o) => +o.value === r)) sv.value = r; };
  const voltarVel = () => { if (velAntes != null) { velocidade(velAntes); velAntes = null; } };
  function tocarTras() {
    if (!video) return;
    const vel = tras ? Math.min(tras.vel * 2, 4) : 1;
    pararTras(); if (!video.paused) $("#b-play").click();
    const f0 = frameNow(), t0 = performance.now();
    tras = { vel, t: setInterval(() => { if (!document.contains(player)) return pararTras(); const f = f0 - Math.floor(((performance.now() - t0) / 1000) * fps * vel); seekFrame(f); if (f <= 0) pararTras(); }, 1000 / 30) };
  }
  function acelerar() {
    if (!video) return;
    if (video.paused) return $("#b-play").click();
    const prox = [1, 1.5, 2].find((r) => r > video.playbackRate + 0.01);
    if (!prox) return;
    if (velAntes == null) velAntes = video.playbackRate;
    velocidade(prox);
  }
  const andar = (n) => { video?.pause(); seekFrame(frameNow() + n); };
  const salto = () => Teclas.salto().quadros || fps;
  function irMarcador(dir) {
    const marcas = [...new Set((rodada?.notas || []).map((n) => n.frame))].sort((a, b) => a - b), f = frameNow();
    const alvo = dir > 0 ? marcas.find((x) => x > f) : marcas.reverse().find((x) => x < f);
    if (alvo == null) return toast(dir > 0 ? "Não há marcador mais adiante" : "Não há marcador antes daqui");
    video?.pause(); seekFrame(alvo);
  }
  const FAZER = {
    apagar: () => { const n = rodada?.notas.find((x) => x.id === selNote); if (n) apagarNota(n); else toast("Selecione uma nota (clique no marcador ou no cartão) para apagar"); },
    play: () => { $("#b-play").click(); voltarVel(); },
    rev: tocarTras,
    stop: () => { if (video && !video.paused) $("#b-play").click(); voltarVel(); },
    fwd: acelerar,
    l1: () => andar(-1), r1: () => andar(1), l2: () => andar(-salto()), r2: () => andar(salto()),
    // primeiro / último quadro (o seekFrame limita ao fim)
    ini: () => { video?.pause(); seekFrame(0); }, fim: () => { video?.pause(); seekFrame(Infinity); },
    nova: () => { video?.pause(); if (document.fullscreenElement) document.exitFullscreen(); $("#ntext").focus(); },
    marcar: () => $("#b-add").click(),
    rab: () => ligarRabisco(),
    guias: () => guias.alternar(),
    ant: () => irMarcador(-1), prox: () => irMarcador(1),
    undo: () => desfazer(), redo: () => refazer(),
    ent: () => marcarTrecho("ini"), sai: () => marcarTrecho("fim"),
    full: () => toggleFs(), foco: () => toggleFoco(),
    atalhos: () => { video?.pause(); if (document.fullscreenElement) document.exitFullscreen(); Teclas.abrir(); },
    faixas: () => ($("#b-faixas-ver").offsetParent ? $("#b-faixas-ver").click() : toast("As faixas já estão na tela")),
    // linha do tempo (15/12/2026)
    tlcaber: () => { setZoom(1); tl.scrollLeft = 0; linhaTempo?.rolarInicio(); mudarAltura(0, 0, alturaCabe()); toast("Timeline inteira à vista"); },
    tlmais: () => zoomAgulha(1.5), tlmenos: () => zoomAgulha(1 / 1.5),
    altmais: () => mudarAltura(1), altmenos: () => mudarAltura(-1),
    fxtodos: () => { pistas.oculto = {}; aplicarOlho(); linhaTempo?.redesenhar(); toast("Todas as camadas à vista"); },
    // faixa selecionada: clique no nome (ou num bloco) dela na timeline
    fxant: () => andarFaixa(-1), fxprox: () => andarFaixa(1),
    fxolho: () => comFaixa((f) => { if (!CAMADAS[f]) return toast(`${nomeFaixa(f)} não tem olho (só as camadas de imagem)`); alternarPista("olho", f); linhaTempo?.redesenhar(); toast(`${nomeFaixa(f)}: ${pistas.oculto[f] ? "escondida" : "à vista"}`); }),
    fxisolar: () => comFaixa((f) => {
      if (SOM_FX.includes(f)) { alternarPista("s", f); linhaTempo?.redesenhar(); return toast(`${nomeFaixa(f)}: solo ${pistas.solo[f] ? "ligado" : "desligado"}`); }
      if (!CAMADAS[f]) return toast(`${nomeFaixa(f)} não tem olho (só as camadas de imagem)`);
      const outras = Object.keys(CAMADAS).filter((c) => c !== f), jaSo = !pistas.oculto[f] && outras.every((c) => pistas.oculto[c]);
      outras.forEach((c) => { pistas.oculto[c] = !jaSo; }); pistas.oculto[f] = false; aplicarOlho(); linhaTempo?.redesenhar();
      toast(jaSo ? "Todas as camadas à vista" : `Só ${nomeFaixa(f)} à vista (de novo para voltar)`);
    }),
    fxmudo: () => comFaixa((f) => { if (!SOM_FX.includes(f)) return toast(`${nomeFaixa(f)} não tem som (mudo é das faixas de áudio)`); alternarPista("m", f); linhaTempo?.redesenhar(); toast(`${nomeFaixa(f)}: ${pistas.mute[f] ? "muda" : "com som"}`); }),
    fxsolo: () => comFaixa((f) => { if (!SOM_FX.includes(f)) return toast(`${nomeFaixa(f)} não tem som (solo é das faixas de áudio)`); alternarPista("s", f); linhaTempo?.redesenhar(); toast(`${nomeFaixa(f)}: solo ${pistas.solo[f] ? "ligado" : "desligado"}`); }),
  };
  const SOM_FX = ["voz", "trilha", "sfx"], nomeFaixa = (f) => NOMES_FX[f] || CAMADAS[f] || f;
  const comFaixa = (fn) => (faixaSel ? fn(faixaSel) : toast("Clique no nome de uma faixa na timeline para escolher qual"));
  function andarFaixa(d) {
    const l = linhaTempo?.fids() || []; if (!l.length) return;
    const i = l.indexOf(faixaSel); faixaSel = l[i < 0 ? (d > 0 ? 0 : l.length - 1) : Math.min(l.length - 1, Math.max(0, i + d))];
    linhaTempo.redesenhar(); linhaTempo.mostrarFaixa(); toast(nomeFaixa(faixaSel));
  }
  // zoom que segura a agulha no lugar (se ela está à vista; senão, o centro da janela)
  function zoomAgulha(f) { const ax = Math.min(tl.clientWidth, Math.max(0, (tAtual() / Math.max(0.01, duration)) * tlin.clientWidth - tl.scrollLeft)); setZoom(zoom * f, ax); }
  const onKey = (e) => {
    if (["TEXTAREA", "INPUT", "SELECT"].includes(document.activeElement.tagName) || document.activeElement.isContentEditable) return;
    if (e.key === "Escape" && pontos.aberta()) { pontos.fechar(); return; }
    if (e.key === "Escape" && !rb.on && (trechoSel.ini != null || trechoSel.fim != null)) { trechoSel.ini = trechoSel.fim = null; seletorTrechos(); drawTrechos(); return; }
    if (rb.on && e.key === "Escape") { e.preventDefault(); ligarRabisco(false); return; }
    const ac = Teclas.acao(e);
    if (!FAZER[ac]) return;
    e.preventDefault();
    // rabisco ligado: desfazer tira o último traço (não a última nota)
    if (ac === "undo" && rb.on && rb.tracos.length) { rb.tracos.pop(); redesenharRb(); return; }
    if (ac !== "rev") pararTras();
    FAZER[ac]();
  };
  rv.addEventListener("pointerdown", pararTras, true); // qualquer clique para o "de trás para frente"
  // botão direito: textos rápidos na caixa da nota, ações em cima do vídeo (com Shift, o menu normal do navegador)
  // ouve no documento: a caixinha do balão e os alfinetes ficam fora da janela da revisão
  const botaoDireito = (e) => {
    if (e.shiftKey) return;
    const ta = e.target.closest("#ntext, .pt-caixa textarea");
    if (ta) {
      menuAtalhosNota(e, ta, rb.cor);
      return;
    }
    if (!e.target.closest("#viewport, .pt-camada") || e.target.closest("input, textarea, select, .pt-caixa, .rb-barra, .pctl")) return;
    e.preventDefault();
    const menu = document.createElement("div"); menu.className = "ctx-menu ctx-acoes"; menu.setAttribute("role", "menu");
    const item = (id) => { const a = Teclas.info(id); return `<button type="button" role="menuitem" data-fazer="${id}" style="--c:${a.cor}">${ic(a.icone)}<span>${a.nome}</span><kbd>${esc(Teclas.nome(id))}</kbd></button>`; };
    menu.innerHTML = [["nova", "rab"], ehTrecho ? [] : ["ent", "sai"], ["ant", "prox"], ["play", "guias", "full"]].filter((g) => g.length).map((g) => `<div>${g.map(item).join("")}</div>`).join("")
      + `<div><button type="button" role="menuitem" data-copiar>${ic("copiar")}<span>Copiar o tempo (timecode)</span></button><button type="button" role="menuitem" data-teclas>${ic("teclado")}<span>Atalhos de teclado…</span><kbd>${esc(Teclas.nome("atalhos"))}</kbd></button></div>`;
    const fechar = Teclas.flutuar(e.clientX, e.clientY, menu);
    menu.onclick = (ev) => {
      const b = ev.target.closest("button"); if (!b) return;
      fechar(); pararTras();
      if (b.dataset.copiar !== undefined) return copyText($("#tc").textContent, "Tempo copiado");
      if (b.dataset.teclas === undefined) return FAZER[b.dataset.fazer]();
      video?.pause(); if (document.fullscreenElement) document.exitFullscreen(); Teclas.abrir();
    };
  };
  document.addEventListener("contextmenu", botaoDireito);
  function pintarDicas() {
    const dica = (sel, texto) => { const el = $(sel); if (el) el.title = texto; };
    dica("#b-play", Teclas.dica("play", "Tocar e pausar"));
    dica("#b-m1f", Teclas.dica("l1", "Voltar 1 quadro"));
    dica("#b-p1f", Teclas.dica("r1", "Avançar 1 quadro"));
    dica("#b-fs", Teclas.dica("full", "Tela cheia"));
    dica("#b-rabisco", `${Teclas.dica("rab", "Rabiscar na prévia")}: círculo, seta ou caneta no frame parado. Ao marcar a nota, o quadro com o rabisco vai junto para o Claude.`);
    const h = rv.querySelector(".tl-barra .hint");
    if (h) h.textContent = [["play", "play"], ["l1", "quadro atrás"], ["r1", "quadro à frente"], ["full", "tela cheia"], ["rab", "rabiscar"], ["guias", "guias"], ["nova", "nota"], ["marcar", "marcar"], ["ent", "entrada"], ["sai", "saída"], ["foco", "foco"], ["undo", "desfazer"]]
      .filter(([id]) => Teclas.nome(id)).map(([id, t]) => `${Teclas.nome(id)} ${t}`).join(" · ") + " · Clique na tela para comentar (arraste: área ou seta)";
  }
  const tirarOuvinte = Teclas.aoMudar(pintarDicas);
  pintarDicas();
  $("#b-teclas").onclick = (e) => { e.currentTarget.blur(); video?.pause(); Teclas.abrir(); };
  // "⋯" da barra da prévia: o que se usa pouco (dados do vídeo e atalhos) sai da barra e vem para cá
  $("#b-pvmais").onclick = (e) => {
    const b = e.currentTarget; b.blur();
    const menu = document.createElement("div"); menu.className = "ctx-menu ctx-acoes"; menu.setAttribute("role", "menu");
    menu.innerHTML = `<div><button type="button" role="menuitem" data-pv="dados">${ic("info")}<span>Dados do vídeo</span></button><button type="button" role="menuitem" data-pv="teclas">${ic("teclado")}<span>Atalhos de teclado…</span><kbd>${esc(Teclas.nome("atalhos"))}</kbd></button></div>`;
    const r = b.getBoundingClientRect(), fechar = Teclas.flutuar(r.left, r.bottom + 6, menu);
    menu.onclick = (ev) => {
      const item = ev.target.closest("[data-pv]"); if (!item) return;
      fechar();
      if (item.dataset.pv === "teclas") return $("#b-teclas").click();
      // a janela de dados se posiciona e fecha em relação ao "⋯" (o ⓘ fica escondido, mas guarda o resumo do vídeo)
      $("#vinfo").onclick({ currentTarget: { get title() { return $("#vinfo").title; }, getBoundingClientRect: () => b.getBoundingClientRect(), contains: (n) => b.contains(n), classList: b.classList, blur() {} } });
    };
  };
  const barraPv = $(".pv-barra");
  if (barraPv) new ResizeObserver(ajustarBarraPv).observe(barraPv);
  $("#b-foco").onclick = (e) => { e.currentTarget.blur(); toggleFoco(); };
  $("#b-exportar-zip").onclick = (e) => { e.currentTarget.blur(); exportarProjetoModal({ lado: "video", id, nome: proj.name || "projeto" }); };
  $("#b-foco-sair").onclick = (e) => { e.currentTarget.blur(); toggleFoco(); };
  // barra do topo sem botão comido (16/12/2026): com o chat aberto ou a janela estreita, primeiro some o texto dos botões
  // (ficam só os ícones); se ainda não couber, as ações descem para uma segunda linha. Reavalia a cada mudança de largura.
  { const head = $(".rv-head"), row = head?.querySelector(".row"), tit = head?.querySelector(".rv-tit-wrap");
    if (head && row && tit) {
      const estoura = () => { // o último botão visível passou da borda (o .row em si pode encolher e esconder o excesso), ou o título ficou apertado
        const bs = [...row.querySelectorAll(":scope > button")].filter((x) => x.offsetParent), fim = bs.length ? bs[bs.length - 1].getBoundingClientRect().right : 0;
        const hr = head.getBoundingClientRect(), rr = row.getBoundingClientRect(), vis = [...row.children].filter((x) => x.offsetParent && x.getBoundingClientRect().width), ini = vis.length ? vis[0].getBoundingClientRect().left : rr.left; // conteúdo que vaza para a ESQUERDA (por cima do título) não entra no scrollWidth
        return fim > hr.right + 1 || row.scrollWidth > row.clientWidth + 1 || ini < rr.left - 1 || ini < tit.getBoundingClientRect().right - 1 || tit.getBoundingClientRect().width < 200;
      };
      const ajustar = () => { // direto no aviso do observador (sem esperar quadro): a barra nunca é pintada cortada
        head.classList.remove("rv-c1", "rv-c2");
        if (estoura()) { head.classList.add("rv-c1"); if (estoura()) head.classList.add("rv-c2"); }
      };
      const ro = new ResizeObserver(ajustar); ro.observe(head); ro.observe(row); ajustar();
      new MutationObserver(ajustar).observe(row, { childList: true, subtree: true }); // etiqueta que aparece depois (Claude editando, aprovação) também reavalia
    } }
  // menu ⋯: as ações raras, com o mesmo estado dos botões escondidos
  $("#b-mais").onclick = (ev) => {
    const mais = ev.currentTarget, st = $("#b-studio");
    const sep = (t) => ["", t, null, null, null, null, { sep: true }];
    const itens = [["claude", "Sessão do Claude", "Abre a conversa atual do projeto neste chat", false, null, "claude", { destaque: true, mini: ["claudeapp", "No app", "abrir", "Abrir a mesma sessão no app do Claude"] }], sep("Editar")];
    if (!ehTrecho && proj.type !== "video") itens.push(["montar", "Montagem", "Briefing, decupagem, estilo, áudio e receitas deste vídeo", false, null, "montagem"]);
    if (!ehTrecho && proj.type === "hyperframes") itens.push(["trecho", "Refazer só um trecho…", `${Teclas.dica("ent", "Marque entrada")} e ${Teclas.dica("sai", "saída")}: vira um projeto à parte, sem mexer no vídeo inteiro`, false, null, "clipe"]);
    if (!st.hidden) itens.push(["studio", "Abrir timeline (Studio)", st.disabled ? st.title : "Editar à mão; depois renderize a prévia", st.disabled, null, "timeline"]);
    itens.push(["banco", "Guardar no banco…", "O jeito deste vídeo, ou só uma legenda, transição ou efeito", false, null, "banco"],
      sep("Projeto"), ["teclas", "Atalhos de teclado…", "Ver e trocar as teclas da Revisão", false, null, "teclado", { tecla: Teclas.nome("atalhos") }], ["pasta", "Abrir pasta", "No Explorador", false, null, "pasta"],
      ["exportarzip", "Exportar projeto (.zip)…", "Compacta o projeto para guardar ou enviar", false, null, "exportar"],
      sep("Tela"), ["foco", "Modo foco", "Esconde as barras de cima", false, null, "foco", { tecla: Teclas.nome("foco") }],
      ["layouts", "Layouts de tela", "Passe o mouse: até 5 layouts com nome para salvar e trocar", false, null, "grade", { seta: true }]);
    const menu = menuEm(mais, itens, (v) => {
      if (v === "banco") return $("#b-estilo").click();
      if (v === "teclas") return Teclas.abrir();
      if (v === "claude") irParaSessao(id, "chat");
      else if (v === "claudeapp") irParaSessao(id, "app");
      else if (v === "montar") location.hash = "#/montagem/" + id;
      else if (v === "trecho") criarTrechoModal();
      else if (v === "studio") openStudio(id, mais);
      else if (v === "pasta") $("#b-pasta").click();
      else if (v === "exportarzip") $("#b-exportar-zip").click();
      else if (v === "foco") toggleFoco();
    }, undefined, (m) => m.classList.add("cl-mais"));
    subSessoes(menu, id); // passar o mouse no cartão do Claude lista as sessões do projeto
    { // janelinha de layouts ao passar o mouse (ou clicar) no item; o menu não fecha ao clicar nele
      const bL = menu.querySelector('[data-v="layouts"]');
      if (bL) {
        const abrir = () => { menu.querySelector(".cl-sub")?.remove(); subLayouts(menu, bL); };
        bL.addEventListener("mouseenter", abrir);
        bL.addEventListener("click", (e) => { e.stopPropagation(); abrir(); }, true);
        menu.querySelectorAll("button[data-v]").forEach((b) => { if (b !== bL && !b.closest(".cl-dest")) b.addEventListener("mouseenter", () => menu.querySelector(".cl-sub")?.remove()); });
      }
    }
  };
  // clicar na timeline ou no vídeo tira o cursor do campo de nota: senão a barra de espaço (reproduzir) é digitada na nota
  const soltaCampo = (e) => { const ae = document.activeElement; if (ae && ae !== document.body && (/^(TEXTAREA|INPUT|SELECT)$/.test(ae.tagName) || ae.isContentEditable) && !e.target.closest("textarea, input, select, [contenteditable]")) ae.blur(); };
  tl.addEventListener("pointerdown", soltaCampo, true); viewport.addEventListener("pointerdown", soltaCampo, true);
  document.addEventListener("keydown", onKey);
  cleanup = () => { pararTras(); tirarOuvinte(); document.removeEventListener("contextmenu", botaoDireito); pontoRev = { id, nome: proj.name, frame: video ? Math.round(video.currentTime * fps) : 0, texto: $("#ntext")?.value || "" }; try { linhaTempo?.destruir(); } catch {} document.removeEventListener("keydown", onKey); document.removeEventListener("fullscreenchange", onFs); window.removeEventListener("resize", onResize); ro.disconnect(); cancelAnimationFrame(raf); pararMixer(); cancelAnimationFrame(medidor.raf); mixer.ctx?.close(); mqEmPe.removeEventListener("change", trocouTela); mqDock.removeEventListener("change", trocouTela); };

  // checagem de áudio da prévia (medida pelo servidor a cada prévia publicada): selo no topo + marcas na timeline
  let audioCheck = null, audioSig = "";
  async function carregarAudio() {
    const v = proj.videos.find((x) => x.playable), sig = v ? v.rel + "@" + Math.round(v.mtime) : "";
    if (!sig) { $("#audio-chip").innerHTML = ""; $("#aud-av").innerHTML = ""; return; }
    if (sig === audioSig && audioCheck && !audioCheck.analisando) return;
    const a = await api(`/api/projects/${id}/audio`).catch(() => null); if (!a) return;
    audioCheck = a; audioSig = sig; desenharAudio();
  }
  function desenharAudio() {
    const a = audioCheck, chip = $("#audio-chip"); if (!chip || !a) return;
    chip.innerHTML = ""; // o volume (LUFS/pico) e os avisos agora ficam no medidor de picos da timeline; clique nele abre os detalhes
    if (a.analisando || a.semAudio) { $("#aud-av").innerHTML = ""; return; }
    if (!duration) return setTimeout(desenharAudio, 400); // marcas na timeline precisam da duração do vídeo
    const tot = Math.max(0.01, duration);
    $("#aud-av").innerHTML = duration ? a.avisos.filter((x) => x.fim - x.ini < tot * 0.9).map((x) => `<i class="${x.nivel}" style="left:${(x.ini / tot) * 100}%;width:${Math.max(0.6, ((x.fim - x.ini) / tot) * 100)}%" title="${esc(x.texto)}"></i>`).join("") : "";
  }
  function abrirAudioModal(a) {
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<div class="in"><h3 style="margin-top:0" data-ico="som">Checagem de áudio da prévia</h3>
      <p class="sub">Medida automaticamente quando a prévia é publicada (o Claude mede, não “ouve”): volume geral ${a.lufs != null ? `<b>${a.lufs.toFixed(1)} LUFS</b>` : "—"} · pico ${a.pico != null ? `<b>${a.pico.toFixed(1)} dBFS</b>` : "—"}${a.vozTrilha ? ` · voz ${a.vozTrilha.voz?.toFixed(1)} / trilha ${a.vozTrilha.trilha?.toFixed(1)} LUFS` : ""}.</p>
      ${a.avisos.length ? `<ul class="aud-lista">${a.avisos.map((x, i) => `<li class="${x.nivel}"><span>${ic(x.nivel === "atencao" ? "aviso" : "info")}</span><div>${esc(x.texto)}</div><button data-ir="${i}">Ir para ${fmtDur(x.ini)}</button></li>`).join("")}</ul>` : `<p>Nada a apontar: volume, picos, silêncios e trilha × voz dentro do esperado.</p>`}
      <p class="hint">Se algo soar errado, marque uma nota no trecho dizendo o quê (ex.: “trilha alta de 0:05 a 0:09”, “voz baixa no depoimento 2”).</p>
      <div class="row" style="justify-content:flex-end"><button class="primary" data-x>Fechar</button></div></div>`;
    document.body.appendChild(m);
    m.onclick = (e) => {
      const ir = e.target.closest("[data-ir]");
      if (ir) { m.remove(); video?.pause(); seekFrame(a.avisos[+ir.dataset.ir].ini * fps); return; }
      if (e.target.closest("[data-x]") || e.target === m) m.remove();
    };
  }


  renderSelectors(); renderNotes(); mountVideo(); renderAprovacao(); carregarAudio(); seletorTrechos();
  // veio de "No contexto" na revisão de um trecho (#/p/<projeto>?ctx=<trecho>): liga e põe a agulha 2 s antes dele
  // o ao vivo monta o tocador de forma assíncrona (`video` ainda não existe aqui): espera ele aparecer e ficar pronto
  const quandoPronto = (fn) => { let n = 0; const t = setInterval(() => { if (++n > 200 || !document.contains(player)) return clearInterval(t); if (!video) return; clearInterval(t); if (video.readyState >= 1) fn(); else video.addEventListener("loadedmetadata", fn, { once: true }); }, 100); };
  // voltou de uma ferramenta: agulha no mesmo frame e a nota que ficou pela metade
  if (params.has("f")) quandoPronto(() => setTimeout(() => seekFrame(+params.get("f")), 300));
  if (pontoRev?.id === id && pontoRev.texto && $("#ntext") && !$("#ntext").value) $("#ntext").value = pontoRev.texto;
  { const t = trechosDe().find((x) => x.id === params.get("ctx"));
    if (t) quandoPronto(() => { ligarContexto(t); seekFrame(Math.max(0, t.ini - 2) * fps); });
    // padrão: projeto com trecho que já tem prévia abre no "Vídeo inteiro" com o trecho no lugar (a aba Original desliga)
    else if (params.get("orig") !== "1") { const pad = trechosDe().filter((x) => x.previa || modoVivo()).sort((x, y) => x.ini - y.ini)[0]; if (pad) quandoPronto(() => { if (!ctx) ligarContexto(pad, true); }); } }

  // avisos no canto: enquanto o Claude edita (ele grava o REVISAO.json a cada nota), cada nota aplicada vira um toast,
  // para dar para acompanhar o processo pela própria tela do EditClau
  function edToast(titulo, sub, forte, tipo, acao, grupo = "claude") {
    return cartaoAviso({ tom: tipo || (forte ? "ok" : "info"), titulo, detalhe: sub, acao, ms: forte ? 9000 : 7000, grupo });
  }
  function notaToast(n) {
    const el = edToast(`Nota ${tcOf(n.frame, fps)} aplicada`, (n.resposta || n.texto || "").slice(0, 160), false, "nota");
    el.style.cursor = "pointer"; el.onclick = () => { video?.pause(); seekFrame(n.frame); };
  }
  // o Claude terminou o MP4 final e gravou exportacao.mp4: avisa e deixa abrir a pasta
  function exportadoToast(exp) {
    const el = edToast("Exportação concluída", exp.manual ? "Marcada à mão como entregue" : (exp.arquivo || "MP4 final pronto"), true, "", exp.manual ? "" : "Abrir a pasta", "render");
    if (exp.manual) return;
    el.style.cursor = "pointer";
    el.onclick = () => api(`/api/projects/${id}/abrir-entrega`, { method: "POST", body: { editor: "final" } }).then(() => toast("Abrindo a pasta da entrega…")).catch((err) => toast("Erro: " + err.message));
  }
  // atualiza sozinho quando o Claude marca notas como feitas ou publica uma prévia nova
  // janela minimizada ou em outra aba: não consulta nada (volta a consultar ao reaparecer)
  vigiarJob(); vigiarRenderMp4();
  const poll = setInterval(async () => {
    if (document.hidden) return;
    vigiarJob();
    vigiarRenderMp4();
    atualizarPrevia(true);
    carregarAudio();
    // só baixa a revisão inteira (com as miniaturas) quando ela mudou desde a última vez
    if (gravando) return; // gravação sua no ar: a revisão do disco ainda não tem a última ação
    const fresh = await api(`/api/projects/${id}/review?atualizado=${encodeURIComponent(rev.atualizado || "")}`).catch(() => null);
    if (!fresh || fresh.mesmo || fresh.atualizado === rev.atualizado || gravando) return;
    if (document.activeElement && document.activeElement.isContentEditable) return;
    // estado das notas antes da troca, para avisar o que o Claude acabou de aplicar
    const antes = new Map((rodada?.notas || []).map((n) => [n.id, n.status])), rodAntes = rodada?.id, statusAntes = rodada?.status;
    const exportadoAntes = expDe(rev).mp4?.em || null;
    pilhaDesfazer.length = 0; pilhaRefazer.length = 0; botoesDesfazer();
    const cur = rodada?.id; rev = fresh; rev.rodadas = rev.rodadas || []; baseRev = JSON.stringify(rev.rodadas);
    rodada = rev.rodadas.find((r) => r.id === cur) || rev.rodadas[rev.rodadas.length - 1] || null;
    renderSelectors(); renderNotes(); renderAprovacao();
    if (rodada?.id === rodAntes) {
      for (const n of rodada.notas || []) if (n.status === "feito" && antes.has(n.id) && antes.get(n.id) !== "feito") notaToast(n);
      if (statusAntes && statusAntes !== "aplicada" && rodada.status === "aplicada") edToast(`Revisão ${rodada.id.toUpperCase()} aplicada`, `O ${nomeMotor()} terminou esta rodada`, true);
    }
    const exportadoAgora = expDe(rev).mp4;
    if (exportadoAgora && exportadoAgora.em !== exportadoAntes) exportadoToast(exportadoAgora);
  }, 4000);
  const prev = cleanup; cleanup = () => { clearInterval(poll); clearInterval(acompanharClaude.t); pontos.fechar(); prev(); };
}

// ================================================================ BANCO DE ÁUDIO
// Músicas e efeitos das pastas "audioRoots" do config: ouvir com forma de onda, filtrar, favoritar e copiar o caminho.
const aud = { q: "", sort: "nome", f: {}, open: { origem: true, pasta: true }, fav: false, tOpen: {} };
try { Object.assign(aud, JSON.parse(localStorage.getItem("aud") || "{}")); aud.q = ""; } catch {}
if (aud.f.cat?.length) { aud.f.pasta = [...new Set([...(aud.f.pasta || []), ...aud.f.cat])]; delete aud.f.cat; } // filtro antigo "Categoria" virou a árvore "Pastas"
const saveAud = () => { try { localStorage.setItem("aud", JSON.stringify({ sort: aud.sort, f: aud.f, open: aud.open, fav: aud.fav, tOpen: aud.tOpen, pl: aud.pl })); } catch {} };
// menu "Pôr numa playlist" (Banco de áudio e Montagem, 11/11/2026): marca/desmarca o áudio em cada playlist e cria uma nova.
// pls é a lista de quem chamou: é atualizada no lugar, e aoMudar avisa para redesenhar.
function menuPlaylist(f, ancora, pls, aoMudar) {
  document.querySelector(".pl-menu")?.remove();
  const m = document.createElement("div"); m.className = "pl-menu";
  const pinta = () => { m.innerHTML = `<b>Pôr numa playlist</b>${pls.length ? pls.map((p) => `<label><input type="checkbox" data-pl="${p.id}" ${p.itens.includes(f) ? "checked" : ""}/><span>${esc(p.nome)}</span><span class="mute">${p.itens.length}</span></label>`).join("") : `<p class="mute" style="margin:4px 0">Nenhuma playlist ainda.</p>`}<form class="row"><input data-nova placeholder="Nova playlist…" /><button class="primary">Criar</button></form>`; };
  pinta(); document.body.appendChild(m);
  const r = ancora.getBoundingClientRect(), h = m.offsetHeight, w = m.offsetWidth;
  m.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + "px";
  m.style.top = (r.bottom + 6 + h > innerHeight ? Math.max(8, r.top - 6 - h) : r.bottom + 6) + "px";
  const fechar = (e) => { if (!m.contains(e.target) && !ancora.contains(e.target)) { m.remove(); document.removeEventListener("pointerdown", fechar, true); } };
  setTimeout(() => document.addEventListener("pointerdown", fechar, true));
  addEventListener("hashchange", () => m.remove(), { once: true }); // trocou de tela: o menu não fica solto
  const salvar = async (body) => { try { const res = await api("/api/audio/playlists", { method: "POST", body }); pls.splice(0, pls.length, ...res.playlists); pinta(); aoMudar?.(pls); if (body.acao === "criar") toast(`Playlist "${body.nome}" criada`); } catch (e) { toast(e.message); } };
  m.onchange = (e) => { const id = e.target.dataset.pl; if (id) salvar({ acao: e.target.checked ? "add" : "tirar", id, f }); };
  m.onsubmit = (e) => { e.preventDefault(); const nome = m.querySelector("[data-nova]").value.trim(); if (nome) salvar({ acao: "criar", nome, f }); };
  setTimeout(() => m.querySelector("[data-nova]")?.focus(), 30);
}
// Extrair o som dos vídeos de uma pasta para o Banco de áudio (um .mp3 por vídeo; o servidor faz com o ffmpeg, um por vez)
function extrairSonsModal(roots, aoTerminar) {
  const m = document.createElement("div"); m.className = "modal"; document.body.appendChild(m);
  let pasta = "", t = 0;
  const pinta = (job) => {
    const rodando = job?.estado === "rodando";
    m.innerHTML = `<div class="in refform cc-form"><header class="ex-cab"><span class="ex-ic">${ic("audio")}</span><div><h3>Extrair som de vídeos</h3><p>Um .mp3 por vídeo, no Banco de áudio. Os originais não mudam.</p></div></header>
      ${rodando || job?.estado === "pronto" ? `<div class="box" style="margin:0 0 10px">
          <b>${rodando ? "Extraindo…" : "Pronto"}</b> ${job.feitos} de ${job.total} vídeo(s)${job.atual ? ` · <span class="mute">${esc(job.atual)}</span>` : ""}
          <div class="ex-bar"><i style="width:${job.total ? Math.round((job.feitos / job.total) * 100) : 100}%"></i></div>
          <p class="hint" style="margin:6px 0 0">${job.criados} criado(s)${job.pulados ? ` · ${job.pulados} já existiam` : ""}${job.semAudio.length ? ` · ${job.semAudio.length} sem som` : ""}${job.erros.length ? ` · <span class="erro">${job.erros.length} com erro</span>` : ""}<br/>Em <code style="word-break:break-all">${esc(job.dest)}</code></p>
          ${job.erros.length && !rodando ? `<details><summary>Erros</summary><ul>${job.erros.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}</div>` : ""}
      ${rodando ? "" : `${campoCaminho({ rotulo: "Pasta com os vídeos", dica: "Pode ser uma pasta de projetos", valor: pasta, input: "data-pasta" })}
        <label class="bv-check" style="margin:8px 0"><input type="checkbox" data-sub checked /> Procurar também nas subpastas</label>
        ${roots.length > 1 ? `<label>Guardar em<select data-raiz>${roots.map((r, i) => `<option value="${i}">${esc(r.label)} › Extraídos de vídeos</option>`).join("")}</select></label>` : roots.length ? `<p class="hint">Vai para <b>${esc(roots[0].label)} › Extraídos de vídeos › (nome da pasta)</b>.</p>` : `<p class="erro">Acrescente antes uma pasta ao Banco de áudio (botão de pasta, no topo): é lá que os sons vão ficar.</p>`}`}
      <div class="row ex-acoes"><button class="ghost" data-x>${rodando ? "Fechar (continua rodando)" : "Fechar"}</button>${rodando ? "" : `<button class="primary" data-ir ${roots.length ? "" : "disabled"}>Extrair</button>`}</div></div>`;
    pintarCamposCaminho(m);
  };
  const acompanhar = () => { clearInterval(t); t = setInterval(async () => { if (!document.body.contains(m)) return clearInterval(t); const j = await api("/api/audio/extrair").catch(() => null); if (!j) return; pinta(j); if (j.estado !== "rodando") { clearInterval(t); if (j.criados) { toast(`${j.criados} som(ns) extraído(s)`); aoTerminar?.(); } } }, 1000); };
  api("/api/audio/extrair").then((j) => { pinta(j); if (j.estado === "rodando") acompanhar(); }).catch(() => pinta(null));
  m.addEventListener("input", (e) => { if (e.target.matches("[data-pasta]")) pasta = e.target.value; });
  m.addEventListener("click", async (e) => {
    if (e.target.closest("[data-x]") || e.target === m) { clearInterval(t); m.remove(); return; }
    const ir = e.target.closest("[data-ir]"); if (!ir) return;
    pasta = limparCaminho(m.querySelector("[data-pasta]").value); if (!pasta) return toast("Escolha a pasta com os vídeos");
    ir.disabled = true;
    try { await api("/api/audio/extrair", { method: "POST", body: { pasta, raiz: +(m.querySelector("[data-raiz]")?.value || 0), subpastas: m.querySelector("[data-sub]").checked } }); acompanhar(); }
    catch (er) { ir.disabled = false; toast(er.message); }
  });
}

// pasta do áudio como chave da árvore: "Origem › Categoria › Sub › Sub"
const pastaDe = (a) => [a.root, a.cat === "(raiz)" ? "" : a.cat, ...String(a.sub || "").split(" / ")].filter(Boolean).join(" › ");
const naPasta = (k, sel) => k === sel || k.startsWith(sel + " › ");

// pastas do Banco de áudio (audioRoots): acrescentar com o navegador de pastas, tirar da lista (nada é apagado)
// 12/11/2026: o Procurar… deixa marcar várias pastas (Ctrl/Shift + clique) e cada pasta mostra as subpastas
// em árvore, com quantos áudios há em cada uma; clicar numa subpasta filtra o banco por ela.
// no lugar do prompt() do navegador, que a janela própria do EditClau (Electron) não tem
// confirmar() e avisar(): no lugar do await confirmar()/await avisar() do sistema, com o estilo do EditClau (10/12/2026). Quem chama usa await.
function caixaAviso(texto, soOk, alerta = "") {
  return new Promise((ok) => {
    const partes = String(texto).split("\n\n"), titulo = partes.shift(), resto = partes.join("\n\n");
    const verbo = !soOk && /^(Mover|Excluir|Apagar|Remover|Tirar|Descartar|Recusar)\b/.exec(titulo)?.[1];
    const antes = document.activeElement;
    const m = document.createElement("div"); m.className = "modal aviso";
    m.innerHTML = `<div class="in" role="alertdialog" aria-modal="true"><h3>${esc(titulo)}</h3>${alerta}${resto ? `<p>${esc(resto)}</p>` : ""}
      <div class="row">${soOk ? "" : '<button type="button" class="ghost" data-nao>Cancelar</button>'}<button type="button" class="primary${verbo ? " perigo-btn" : ""}" data-sim>${verbo || (soOk ? "OK" : "Confirmar")}</button></div></div>`;
    const fim = (v) => { window.removeEventListener("keydown", tecla, true); m.remove(); antes?.focus?.(); ok(v); };
    // as teclas ficam no aviso: Esc não fecha a janela de baixo nem dispara atalho do programa
    const tecla = (e) => {
      if (m !== [...document.querySelectorAll(".modal.aviso")].pop()) return;
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); fim(false); }
      else if (e.key === "Tab") { e.preventDefault(); const b = [...m.querySelectorAll("button")]; b[(b.indexOf(document.activeElement) + 1) % b.length].focus(); }
    };
    m.onclick = (e) => { e.stopPropagation(); if (e.target === m || e.target.closest("[data-nao]")) fim(false); else if (e.target.closest("[data-sim]")) fim(true); };
    window.addEventListener("keydown", tecla, true);
    document.body.appendChild(m); m.querySelector(alerta ? "[data-nao]" : "[data-sim]").focus(); // com alerta, o Enter cancela
  });
}
const confirmar = (texto, alerta = "") => caixaAviso(texto, false, alerta);
// Aviso vermelho antes de apagar projeto antigo, que mora na mesma pasta dos arquivos do editor (17/12/2026).
// itens: [{ lado: "video" | "design", id, nome }]. Devolve "" quando nada do editor iria junto.
async function alertaLixeira(itens) {
  const achados = (await Promise.all(itens.map(async (x) => {
    try { return { ...x, junto: (await api(`/api/${x.lado === "design" ? "design/" : ""}projects/${x.id}/lixeira`)).junto || [] }; } catch { return { ...x, junto: [] }; }
  }))).filter((x) => x.junto.length);
  if (!achados.length) return "";
  const linha = (j) => `<li>${ic(j.pasta ? "pasta" : "nota")} ${esc(j.nome)}${j.pasta ? ` <small>${j.arquivos} ${j.arquivos === 1 ? "arquivo" : "arquivos"}</small>` : ""}</li>`;
  const lista = (l) => `<ul>${l.slice(0, 8).map(linha).join("")}${l.length > 8 ? `<li>… e mais ${l.length - 8}</li>` : ""}</ul>`;
  const varios = itens.length > 1;
  return `<div class="aviso-perigo" role="alert"><b>${ic("lixo")} Os seus arquivos vão junto para a lixeira</b>
    <p>${varios ? (achados.length === 1 ? "Um destes projetos é antigo e está" : `${achados.length} destes projetos são antigos e estão`) + " na mesma pasta dos seus arquivos:" : "Este projeto é antigo e está na mesma pasta dos seus arquivos. Sai tudo isto:"}</p>
    ${achados.map((x) => (varios ? `<h4>${esc(x.nome)}</h4>` : "") + lista(x.junto)).join("")}</div>`;
}
const avisar = (texto) => caixaAviso(texto, true);
function perguntarTexto(titulo, valor = "") {
  return new Promise((ok) => {
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<form class="in" style="max-width:420px"><p style="margin:0 0 8px">${esc(titulo)}</p><input value="${esc(valor)}" style="width:100%" />
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button type="button" class="ghost" data-x>Cancelar</button><button class="primary">OK</button></div></form>`;
    const fim = (v) => { m.remove(); ok(v); };
    m.querySelector("form").onsubmit = (e) => { e.preventDefault(); fim(m.querySelector("input").value); };
    m.onclick = (e) => { if (e.target === m || e.target.closest("[data-x]")) fim(null); };
    m.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") fim(null); });
    document.body.appendChild(m); m.querySelector("input").select();
  });
}
async function escolherPastas(titulo) {
  let ultima = ""; try { ultima = localStorage.getItem(NAV_ULTIMA + ".pasta") || ""; } catch {}
  let r; try { r = await api("/api/escolher-pasta", { method: "POST", body: { titulo, dir: ultima, multi: true } }); }
  catch (e) { const p = await escolherCaminhoModal("pasta", titulo); return p ? [p] : []; }
  const l = (r.paths || (r.path ? [r.path] : [])).map(limparCaminho).filter(Boolean);
  if (l[0]) { try { localStorage.setItem(NAV_ULTIMA + ".pasta", l[0].replace(/[\\/][^\\/]+$/, "")); } catch {} }
  return l;
}
async function audioPastasModal(done) {
  const m = document.createElement("div"); m.className = "modal"; let mudou = false, fila = [];
  const abertas = new Set(); // nós da árvore abertos (sobrevivem ao redesenho)
  const tecla = (e) => { if (e.key === "Escape") fechar(); };
  const fechar = () => { m.remove(); document.removeEventListener("keydown", tecla); if (mudou) done && done(); };
  document.addEventListener("keydown", tecla);
  document.body.appendChild(m);
  const nomeDe = (p) => p.split(/[\\/]/).filter(Boolean).pop() || p;
  const arvHtml = (nos, chave, nivel) => nos.map((n) => {
    const k = chave + " › " + n.nome, tem = n.filhos.length, ab = abertas.has(k);
    return `<div class="pst-no" style="--nv:${nivel}">
      <div class="pst-lin">${tem ? `<button type="button" class="pst-seta ${ab ? "on" : ""}" data-abre="${esc(k)}" title="${ab ? "Fechar" : "Abrir"} subpastas">▸</button>` : `<i class="pst-seta"></i>`}
        <button type="button" class="pst-nome" data-filtra="${esc(k)}" title="Ver só esta pasta no Banco de áudio">${ic("pasta")}${esc(n.nome)}</button><span class="pst-n">${n.n}</span></div>
      ${tem && ab ? arvHtml(n.filhos, k, nivel + 1) : ""}</div>`;
  }).join("");
  async function draw() {
    let pastas = []; try { pastas = await api("/api/audio/pastas"); } catch (e) { toast(e.message); }
    m.innerHTML = `<div class="in refform" style="max-width:760px">
      <h3 style="margin:0">Pastas de áudio</h3>
      <p class="sub" style="margin:0">O Banco de áudio lista músicas e efeitos destas pastas e das subpastas delas (abaixo de cada uma, em árvore). Clique numa subpasta para ver só ela no banco. Tirar da lista não apaga nada do disco.</p>
      <div class="pst-list pst-scroll">${pastas.length ? pastas.map((p) => `<div class="pst-grupo">
        <div class="pst">${p.arvore?.length ? `<button type="button" class="pst-seta ${abertas.has(p.label) ? "on" : ""}" data-abre="${esc(p.label)}" title="Subpastas">▸</button>` : `<i class="pst-seta"></i>`}
        <div><b>${esc(p.label)}</b><span>${esc(p.path)}</span></div>
        <span class="chip ${p.existe ? "" : "pendente"}">${p.existe ? p.audios + " áudio(s)" + (p.arvore?.length ? " · " + p.arvore.length + " subpasta(s)" : "") : "pasta não encontrada"}</span>
        <button class="ghost" data-del="${p.i}" title="Tirar da lista (não apaga nada do disco)">${ic("fechar")}</button></div>
        ${p.arvore?.length && abertas.has(p.label) ? `<div class="pst-arv">${arvHtml(p.arvore, p.label, 0)}</div>` : ""}</div>`).join("") : `<p class="mute" style="margin:0">Nenhuma pasta ainda.</p>`}</div>
      <h3 style="margin:8px 0 0">Adicionar pastas</h3>
      ${fila.length > 1 ? `<div class="pst-list">${fila.map((f, i) => `<div class="pst pst-fila"><label class="pst-rot">Nome curto<input data-fnome="${i}" value="${esc(f.label)}" /></label><span class="pst-cam">${esc(f.path)}</span><button class="ghost" data-ftira="${i}" title="Não adicionar esta">${ic("fechar")}</button></div>`).join("")}</div>
        <div class="row" style="gap:8px"><button type="button" id="ap-procurar">Procurar mais…</button><button type="button" class="ghost" id="ap-limpar">Limpar seleção</button></div>`
      : `${campoCaminho({ rotulo: "Pasta de músicas e efeitos", vazio: "Escolher pastas", dica: "Várias de uma vez com Ctrl ou Shift + clique · as subpastas entram junto", valor: fila[0]?.path || "", input: 'id="ap-path"', botao: 'id="ap-procurar"' })}
        <label class="cc-campo cc-depois">Nome curto<input id="ap-label" placeholder="ex.: Trilhas" value="${esc(fila[0]?.label || "")}" /></label>`}
      <div class="job" hidden></div>
      <div class="row" style="justify-content:flex-end"><button type="button" class="ghost" data-x>Fechar</button><button class="primary" id="ap-add">${fila.length > 1 ? `Adicionar ${fila.length} pastas` : "Adicionar pasta"}</button></div>
    </div>`;
    pintarCamposCaminho(m);
  }
  // guarda o que foi digitado nos campos antes de redesenhar
  const lerCampos = () => {
    m.querySelectorAll("[data-fnome]").forEach((inp) => { const f = fila[+inp.dataset.fnome]; if (f) f.label = inp.value; });
    if ($("#ap-path", m)) { const p = limparCaminho($("#ap-path", m).value); fila = p ? [{ path: p, label: $("#ap-label", m).value }] : []; }
  };
  await draw();
  m.addEventListener("click", async (e) => {
    const job = $(".job", m);
    if (e.target.closest("[data-x]") || e.target === m) return fechar();
    const ab = e.target.closest("[data-abre]");
    if (ab) { lerCampos(); const k = ab.dataset.abre; abertas.has(k) ? abertas.delete(k) : abertas.add(k); return draw(); }
    const fl = e.target.closest("[data-filtra]");
    if (fl) { aud.f = { ...aud.f, pasta: [fl.dataset.filtra] }; aud.open.pasta = true; mudou = true; return fechar(); }
    const d = e.target.closest("[data-del]");
    if (d && await confirmar("Tirar esta pasta do Banco de áudio? Nada é apagado do disco.")) { lerCampos(); try { await api("/api/audio/pastas/" + d.dataset.del, { method: "DELETE" }); mudou = true; await draw(); } catch (er) { toast(er.message); } return; }
    const ft = e.target.closest("[data-ftira]");
    if (ft) { lerCampos(); fila.splice(+ft.dataset.ftira, 1); return draw(); }
    if (e.target.id === "ap-limpar") { fila = []; return draw(); }
    if (e.target.closest("#ap-procurar")) {
      lerCampos();
      const novas = await escolherPastas("Escolher pastas de músicas e efeitos sonoros (Ctrl ou Shift + clique para marcar várias)");
      if (!novas.length) return;
      // uma pasta marcada dentro de outra também marcada já entra como subpasta dela
      const todas = [...fila.map((f) => f.path), ...novas], low = (p) => p.toLowerCase().replace(/[\\/]+$/, "").replace(/\//g, "\\");
      const dentroDeOutra = (p) => todas.some((q) => q !== p && low(p).startsWith(low(q) + "\\"));
      for (const p of novas) if (!fila.some((f) => low(f.path) === low(p))) fila.push({ path: p, label: nomeDe(p) });
      const antes = fila.length; fila = fila.filter((f) => !dentroDeOutra(f.path));
      if (fila.length < antes) toast("Pasta dentro de outra marcada: ela entra como subpasta");
      return draw();
    }
    if (e.target.id === "ap-add") {
      lerCampos();
      if (!fila.length) { job.hidden = false; job.textContent = "Escolha ou cole uma pasta primeiro"; return; }
      const varias = fila.length > 1, erros = [], absorvidas = [], falhas = []; let ok = 0;
      job.hidden = false; job.textContent = varias ? `Adicionando ${fila.length} pastas…` : "Adicionando…";
      for (const f of fila) {
        try { const r = await api("/api/audio/pastas", { method: "POST", body: { label: f.label, path: f.path, autoNome: varias } }); ok++; absorvidas.push(...(r.absorvidas || [])); }
        catch (er) { erros.push(`${nomeDe(f.path)}: ${er.message}`); falhas.push(f); }
      }
      if (ok) { mudou = true; toast(ok > 1 ? `${ok} pastas adicionadas` : "Pasta adicionada"); }
      fila = falhas; // só as que não entraram ficam para corrigir
      await draw();
      const msg = [absorvidas.length ? `Agora aparecem como subpastas: ${absorvidas.join(", ")}.` : "", erros.length ? "Não entraram: " + erros.join(" · ") : ""].filter(Boolean).join(" ");
      if (msg) { const j = $(".job", m); j.hidden = false; j.textContent = msg; }
    }
  });
}
const fmtDur = (s) => (s == null ? "—" : `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`);
const audioUrl = (f) => `/api/audio/file?f=${encodeURIComponent(f)}`;

// Premiere: manda o áudio para o painel do EditClau dentro do Premiere, que coloca na agulha da sequência aberta
async function inserirNoPremiere(a, btn) {
  let r; try { r = await api("/api/premiere/inserir", { method: "POST", body: { f: a.f, nome: a.name, dur: a.dur } }); } catch (e) { return toast(e.message); }
  if (!r.painel) toast("Abra o painel EditClau no Premiere (Janela → Extensões → EditClau)");
  btn.disabled = true;
  for (let i = 0; i < 44; i++) {
    await new Promise((ok) => setTimeout(ok, 500));
    let e; try { e = await api("/api/premiere/estado?id=" + r.id); } catch { break; }
    if (e.resultado) { btn.disabled = false; return toast(e.resultado.ok ? `No Premiere: ${a.name} · ${e.resultado.msg}` : e.resultado.msg); }
    if (e.sumiu) break;
  }
  btn.disabled = false; toast("O Premiere não respondeu: confira se o painel EditClau está aberto");
}
function premiereModal() {
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="in refform">
    <h3 style="margin:0">Painel do Premiere</h3>
    <p class="hint" style="margin:0">${window.editclauJanela ? "Para levar um som daqui, <b>arraste a linha do áudio</b> para a timeline ou o painel Projeto (não precisa deste painel). O painel do EditClau, dentro do Premiere, tem também os sons e os vídeos feitos aqui, sem sair do programa." : "Com o Premiere conectado, cada áudio ganha o botão <b>Pr</b>, que põe o som na agulha da sequência aberta, numa trilha livre (e na pasta “EditClau · Áudio” do projeto)."}</p>
    <div class="box cfg-box"><h3>Conexão <span class="chip" id="pr-st">verificando…</span></h3>
      <ol class="aviso-passos" style="margin:4px 0 0">
        <li>O EditClau instala e atualiza o painel sozinho quando liga <span class="chip" id="pr-inst">…</span></li>
        <li>Feche e abra o Premiere (só depois de instalar ou atualizar).</li>
        <li><i>Janela → Extensões → EditClau</i>: encaixe o painel onde quiser e deixe aberto.</li>
      </ol>
      <p class="hint" style="margin:6px 0 0">Se o EditClau não aparecer em Extensões, o Premiere desse PC ainda não aceita painéis de fora da loja da Adobe (opção <code>PlayerDebugMode</code> da Adobe). Peça ajuda a quem cuida dos PCs; este PC já aceita.</p></div>
    <div class="job" hidden></div>
    <div class="row" style="justify-content:flex-end"><button type="button" class="ghost" data-x>Fechar</button><button type="button" data-inst title="Copiar o painel de novo para o Premiere">${rot("importar", "Reinstalar")}</button></div>
  </div>`;
  document.body.appendChild(m);
  const job = $(".job", m);
  const ver = () => api("/api/premiere/estado").then((r) => { const c = $("#pr-st", m); if (!c) return; c.className = "chip " + (r.painel ? "aplicada" : "pendente"); c.textContent = r.painel ? "painel aberto" + (r.versao ? " · v" + r.versao : "") : "painel fechado"; const i = $("#pr-inst", m); if (i) { i.className = "chip " + (r.instalado ? "aplicada" : "pendente"); i.textContent = r.instalado ? "instalado" : "não instalado"; } }).catch(() => {});
  ver(); const t = setInterval(ver, 2000);
  const fechar = () => { clearInterval(t); m.remove(); };
  m.onclick = async (e) => {
    if (e.target.closest("[data-x]") || e.target === m) return fechar();
    if (!e.target.closest("[data-inst]")) return;
    try { const r = await api("/api/premiere/instalar", { method: "POST" }); job.hidden = false; job.textContent = "Instalado em " + r.pasta + ". Feche e abra o Premiere."; }
    catch (er) { job.hidden = false; job.textContent = "Erro: " + er.message; }
  };
}
// ================================================================ INÍCIO (home)
// Lista os projetos mais recentes dos dois lados — vídeo e design — juntos, do mais novo para o mais antigo.
async function renderInicio() {
  app.innerHTML = `
    <div class="topo-fixo"><div class="hero"><h1>Início</h1></div>
    <div class="toolbar">
      <input id="hq" type="search" placeholder="Buscar em tudo…" />
      <div class="seg" role="group" aria-label="Lado">
        <button data-lado="" class="on">Tudo</button><button data-lado="video">Vídeo</button><button data-lado="design">Board de Nós</button>
      </div>
      <div class="seg" role="group" aria-label="Visualização">
        <button data-hview="grade" class="ico" title="Grade">${ic("grade")}</button><button data-hview="lista" class="ico" title="Lista">${ic("lista")}</button>
      </div>
      <button id="h-atu" class="ico" title="Atualizar">${ic("atualizar")}</button>
      <span class="hint" id="h-count" style="margin:0"></span>
      <span style="flex:1"></span>
      <button class="ghost" id="h-ocultos" hidden></button>
      <button class="ghost" id="h-lixeira" hidden></button>
    </div></div>
    <div class="area-rola">
    <section class="ini-criar" aria-label="Criar projeto">
      <button type="button" class="ini-big ini-video" id="ini-video" title="Escolha como começar um projeto de vídeo">
        <span class="ini-ic">${ic("filme")}</span><span class="ini-mais">${ic("novo")}</span>
        <b>Criar vídeo</b><span class="ini-d">Montagem, revisão por frame e entrega do vídeo</span>
      </button>
      <button type="button" class="ini-big ini-design" id="ini-design" title="Escolha como começar um projeto no board de nós">
        <span class="ini-ic">${ic("no")}</span><span class="ini-mais">${ic("novo")}</span>
        <b>Criar no Board de Nós</b><span class="ini-d">Carrosséis, posts, capas e vídeos por IA num canvas de referências</span>
      </button>
    </section>
    <div id="h-continuar"></div>
    <div class="ini-sec"><h2>Projetos recentes</h2></div>
    <div id="h-lista"><div class="empty">Procurando…</div></div></div>`;

  let lado = "", termo = "";
  let hview = "grade"; try { hview = localStorage.getItem("editclau.home.view") || "grade"; } catch {}
  const vista = vistaCards("home", $("#h-lista"), app.querySelector("[data-hview]").parentElement);
  const marcarView = () => { app.querySelectorAll("[data-hview]").forEach((b) => b.classList.toggle("on", b.dataset.hview === hview)); vista(hview); };
  marcarView();

  // O Início mostra os MESMOS cards das abas Vídeo e Design (CV.card / cardDesign), com os mesmos botões, menus, prévia e popup.
  let videos = [], designs = [];
  const todos = () => [
    ...videos.map((p) => ({ lado: "video", p, t: p.updated || 0 })),
    ...designs.map((p) => ({ lado: "design", p, t: p.atualizado || 0 })),
  ].sort((a, b) => b.t - a.t).slice(0, 48);
  const pintar = () => {
    const vis = todos().filter((x) => (!lado || x.lado === lado) && (!termo || (String(x.p.name || "") + " " + (x.p.rel || "") + " " + (x.p.grupo || "")).toLowerCase().includes(termo)));
    $("#h-count").textContent = vis.length + (vis.length === 1 ? " projeto" : " projetos");
    { // "Continuar de onde parei": os últimos projetos de vídeo abertos, na tela e etapa em que estavam
      const ids = new Set(videos.filter((v) => !exportadoP(v)).map((v) => v.id)), rec =lerRecentes().filter((r) => ids.has(r.id)).slice(0, 5);
      $("#h-continuar").innerHTML = rec.length ? `<div class="ini-sec"><h2>Continuar de onde parei</h2></div><div class="rec-fila">${rec.map((r) => { const pj = videos.find((v) => v.id === r.id), cp = pj?.capa;
        return `<a class="rec-cont" href="${hashRecente(r)}"><span class="rec-ic">${cp ? `<img src="/api/projects/${esc(r.id)}/capa?i=1&v=${encodeURIComponent(cp.v)}" alt="" draggable="false" />` : ""}${ic("play")}</span><span class="rec-txt"><i class="rec-ctx">Retomar</i><b>${esc(r.nome || "Projeto")}</b><span class="rec-etapa">${ic("voltar")}${esc(rotuloRecente(r))}</span></span><span class="rec-seta">${ic("seta")}</span></a>`; }).join("")}</div>` : "";
    }
    if (!videos.length && !designs.length) { $("#h-lista").innerHTML = vazioUi("filme", "Comece o seu primeiro projeto", "Os projetos de vídeo e de arte aparecem aqui.", `<button class="bt-m" onclick="location.hash='#/videos'">Projetos de vídeo</button><button class="bt-m" onclick="location.hash='#/design'">Projetos do Board de Nós</button>`); return; }
    if (!vis.length) { $("#h-lista").innerHTML = vazioBusca("Nenhum projeto com essa busca", "#hq"); return; }
    $("#h-lista").innerHTML = `<div class="grid d-cards h-cards ${hview === "lista" ? "list lista" : ""}">${vis.map((x) => (x.lado === "video" ? CV.card(x.p) : cardDesign(x.p))).join("")}</div>`;
    marcarView(); marcarClaude();
  };
  // projetos em que o Claude está trabalhando agora: borda roxa pulsando e etiqueta "Claude editando" (igual aos cards de Vídeo e Design)
  let ativosClaude = {};
  const marcarClaude = () => marcarClaudeCards($("#h-lista"), ativosClaude);
  const verClaudeInicio = async () => {
    if (document.hidden || !$("#h-lista")) return;
    const ids = todos().map((x) => x.p.id); if (!ids.length) return;
    try { ativosClaude = await api("/api/claude-ativos", { method: "POST", body: { ids } }); } catch { return; }
    marcarClaude();
  };
  const tClInicio = setInterval(() => { if (!$("#h-lista")) { clearInterval(tClInicio); return; } verClaudeInicio(); }, 6000);
  const carregar = async (force) => {
    try {
      const q = force === true ? "?atualizar=1" : "";
      [videos, designs] = await Promise.all([api("/api/projects" + q), api("/api/design/projects" + q)]);
      semearVistos(videos); semearVistos(designs);
    } catch (e) { toast(e.message); videos = []; designs = []; }
    pintar(); verClaudeInicio();
    if (typeof atuOcultos === "function") atuOcultos(); // ocultar/mostrar muda a contagem
  };
  // botões, menus, prévia ao passar o mouse e popup: os mesmos das abas (o container é novo a cada visita: sem ouvintes acumulados)
  ligarCardsVideo($("#h-lista"), () => videos, () => carregar(true));
  ligarPopupCanvas($("#h-lista"));
  $("#h-lista").addEventListener("click", (e) => { cliqueCardDesign(e, () => designs, () => carregar(true)); });
  selecaoLote({ lado: "misto", grid: $("#h-lista"), getLista: () => [...videos, ...designs], recarregar: () => carregar(true) }); // ações em lote (lote.js)

  $("#hq").oninput = (e) => { termo = e.target.value.trim().toLowerCase(); pintar(); };
  $("#h-atu").onclick = () => carregar(true);
  const atuOcultos = ligarOcultos($("#h-ocultos"), () => (lado ? [lado] : ["video", "design"]), () => carregar(true));
  ligarLixeira($("#h-lixeira"), "", () => carregar(true));
  // botões grandes: cada um abre as formas de começar (as mesmas das abas Vídeo e Design)
  $("#ini-video").onclick = (e) => menuEm(e.currentTarget, menuIcones([
    ["pasta", "Começar de uma pasta", "Escolha a pasta que já tem o material do vídeo"],
    ["novo", "Projeto do zero", "Cria a pasta e abre a Montagem (HyperFrames)"],
    ["video", "Importar vídeo para revisar", "Export de qualquer programa de edição ou do cliente: revisão por frame, com animações, legendas e textos por cima"],
    ["zip", "Importar projeto compactado (.zip)", "Projeto enviado por um colega ou por outro computador"],
  ], { novo: "novo", video: "filme", zip: "importar" }), async (v) => {
    if (v === "pasta") { const p = await escolherCaminho("pasta", "Escolher pasta do projeto"); if (p) comecarProjetoDireto(p); }
    else if (v === "novo") novoProjetoModal();
    else importarModal(v);
  }, "baixo");
  $("#ini-design").onclick = (e) => menuEm(e.currentTarget, menuIcones([
    ["vazio", "Board vazio", "Abre o canvas agora; ao sair você escolhe onde guardar"],
    ["pasta", "Começar de uma pasta", "Escolha a pasta onde o projeto do board vai começar"],
    ["novo", "Projeto novo (pasta nova)", "Cria a pasta onde você escolher e abre o board"],
    ["zip", "Importar projeto compactado (.zip)", "Projeto do board enviado por um colega"],
  ], { vazio: "imagem", novo: "novo", zip: "importar" }), (v) => {
    if (v === "vazio") criarBoardVazio();
    else if (v === "pasta") comecarDesignDePasta();
    else if (v === "novo") novoDesignModal(() => {});
    else importarDesignZip();
  }, "baixo");
  app.addEventListener("click", (e) => {
    const seg = e.target.closest("[data-lado]");
    if (seg) { lado = seg.dataset.lado; app.querySelectorAll("[data-lado]").forEach((b) => b.classList.toggle("on", b === seg)); pintar(); atuOcultos(); return; }
    const vw = e.target.closest("[data-hview]");
    if (vw) { hview = vw.dataset.hview; try { localStorage.setItem("editclau.home.view", hview); } catch {} pintar(); return; }
    const c = e.target.closest("[data-ir]"); if (c) location.hash = c.dataset.ir;
  });
  marcarView();
  mostrarUltimaAtualizacao(); // o botão discreto de "última atualização" agora vive aqui
  avisarMod(); // oferece instalar o mod do Claude se este PC ainda não tem
  await carregar();
}

// ================================================================ EditClau DESIGN
// Listagem dos projetos de design (carrosséis, posts, capas). O canvas (board) vem na próxima etapa.
// filtros e visualização da aba Design (guardados no navegador, como os da aba Vídeo)
const dhub = { view: "grade", f: {}, open: {} };
try { Object.assign(dhub, JSON.parse(localStorage.getItem("dhub") || "{}")); } catch {}
const saveDhub = () => { try { localStorage.setItem("dhub", JSON.stringify(dhub)); } catch {} };
const D_FILTROS = [
  { key: "vez", label: "De quem é a vez", of: (p) => p.vez?.quem || "nenhum", opts: [["voce", "Sua vez"], ["claude", "Claude trabalhando"], ["nenhum", "Sem pendência"]] },
  { key: "formato", label: "Formato", of: (p) => p.formato || "1:1", opts: [["1:1", "1:1 quadrado"], ["4:5", "4:5 feed"], ["9:16", "9:16 stories"], ["16:9", "16:9 capa"], ["3:4", "3:4"]] },
  { key: "estado", label: "Estado", of: (p) => (p.pedido === "aguardando" ? "aguardando" : p.gerados ? "pronto" : "vazio"), opts: [["vazio", "Sem arte"], ["aguardando", `Aguardando o ${nomeMotor()}`], ["pronto", "Com arte"]] },
  { key: "tipo", label: "Saídas", of: (p) => (p.slots > 1 ? "sequencia" : "unica"), opts: [["unica", "Imagem única"], ["sequencia", "Sequência / carrossel"]] },
  { key: "pasta", label: "Pasta", of: (p) => p.grupo || "Avulsos", opts: null },
];
// ================================================================ cards compartilhados (aba Vídeo / aba Design / Início)
// O Início usa exatamente os mesmos cards, botões, menus e previews das abas: qualquer mudança no card de uma aba vale nas duas telas.

// "Claude editando": borda roxa pulsando + etiqueta, nos cards de Vídeo (.card) e de Design (.d-card) de um container
function marcarClaudeCards(raiz, ativos) {
  if (!raiz) return;
  raiz.querySelectorAll(".card[data-id], .d-card[data-id]").forEach((card) => {
    // etiqueta no canto da miniatura, junto da "Prévia desatualizada" (uma embaixo da outra); sem miniatura, nos dados do card
    const t = ativos[card.dataset.id], capa = card.querySelector(".thumb, .d-capa"), info = card.querySelector(".meta, .d-info");
    card.classList.toggle("claude-on", t !== undefined || card.dataset.vezq === "claude"); // sessão do Claude aberta no projeto OU pedido em aberto com ele
    if (t === undefined) { card.querySelectorAll(".claude-ed").forEach((x) => x.remove()); return; }
    if (card.querySelector(".claude-ed")) return;
    const tit = `O ${nomeMotor()} está editando este projeto agora${t ? "\nSessão: " + esc(t) : ""}`;
    if (capa) {
      let tags = capa.querySelector(".th-tags"); if (!tags) { tags = document.createElement("span"); tags.className = "th-tags"; capa.appendChild(tags); }
      tags.insertAdjacentHTML("beforeend", `<span class="claude-ed th-claude" title="${tit}">${ic("claude")}<span>${nomeMotor()} editando</span></span>`);
    } else if (info) info.insertAdjacentHTML("afterbegin", `<span class="chip mgc esp claude-ed" title="${tit}">${ic("claude")}<span>${nomeMotor()} editando</span></span>`);
  });
}

// ---------------------------------------------------------------- popup do canvas ao passar o mouse nos cards de Design
// Mostra o canvas do projeto (o próprio canvas, em modo só-leitura: #/d/<id>?ver=1) sobre o card. Só dá para arrastar e dar zoom
// para olhar; clicar abre o board. Tudo é lido: a página dentro do popup não salva nada e não marca o projeto como visto.
let popCanvas = null; // { id, el, t, espera }
const POP_W = 480, POP_H = 400;
function fecharPopupCanvas() {
  if (!popCanvas) return;
  clearTimeout(popCanvas.t); clearInterval(popCanvas.espera);
  popCanvas.el.remove(); popCanvas = null;
}
function abrirPopupCanvas(card) {
  const id = card.dataset.id; if (!id || popCanvas?.id === id || !card.isConnected) return;
  fecharPopupCanvas();
  const r = card.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
  const w = Math.min(POP_W, W - 24), h = Math.min(POP_H, H - 24);
  const left = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, W - w - 12)), top = Math.max(12, Math.min(r.top + r.height / 2 - h / 2, H - h - 12));
  const nome = card.querySelector(".name")?.textContent || "";
  const el = document.createElement("div"); el.className = "d-pop";
  el.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${h}px`;
  el.innerHTML = `<div class="d-pop-cab"><b>${esc(nome)}</b><span>arraste para ver · clique para abrir</span></div>
    <div class="d-pop-corpo"><div class="d-pop-carregando">Carregando o canvas…</div><iframe tabindex="-1" title="Canvas de ${esc(nome)}"></iframe><div class="d-pop-cobre"></div></div>`;
  document.body.appendChild(el);
  const est = (popCanvas = { id, el, t: 0, espera: 0 });
  const ifr = el.querySelector("iframe"), cobre = el.querySelector(".d-pop-cobre");
  ifr.src = `${location.origin}/#/d/${id}?ver=1`;
  est.espera = setInterval(() => { // o canvas avisa quando está pronto (window.__ecVer)
    try { if (ifr.contentWindow?.__ecVer?.pronto) { ifr.classList.add("pronto"); el.querySelector(".d-pop-carregando")?.remove(); clearInterval(est.espera); } } catch {}
  }, 120);
  setTimeout(() => clearInterval(est.espera), 10000);
  el.onpointerenter = () => clearTimeout(est.t);
  el.onpointerleave = () => { clearTimeout(est.t); est.t = setTimeout(fecharPopupCanvas, 160); };
  // a camada por cima do canvas recebe o mouse: arrastar desliza, a roda dá zoom, um clique sem arrastar abre o board
  let drag = null;
  cobre.onpointerdown = (e) => { cobre.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, mov: 0 }; cobre.classList.add("arrastando"); };
  cobre.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.mov += Math.abs(dx) + Math.abs(dy);
    try { ifr.contentWindow.__ecVer?.pan(dx, dy); } catch {}
  };
  cobre.onpointerup = cobre.onpointercancel = (e) => {
    const d = drag; drag = null; cobre.classList.remove("arrastando");
    if (d && d.mov < 5 && e.type === "pointerup") { fecharPopupCanvas(); location.hash = "#/d/" + id; }
  };
  cobre.onwheel = (e) => {
    e.preventDefault();
    const rc = cobre.getBoundingClientRect();
    try { ifr.contentWindow.__ecVer?.zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - rc.left, e.clientY - rc.top); } catch {}
  };
}
// liga o popup aos cards de Design de um container (a aba Design e o Início)
function ligarPopupCanvas(raiz) {
  if (!raiz) return;
  let esperaT = 0;
  raiz.addEventListener("pointerover", (e) => {
    const capa = e.target.closest?.(".d-card[data-id] .d-capa"), card = capa?.closest(".d-card");
    if (!capa || capa.contains(e.relatedTarget) || e.pointerType === "touch") return; // só a capa (a área da imagem) abre o popup
    clearTimeout(esperaT); clearTimeout(popCanvas?.t);
    esperaT = setTimeout(() => abrirPopupCanvas(card), 450);
  });
  raiz.addEventListener("pointerout", (e) => {
    const capa = e.target.closest?.(".d-card[data-id] .d-capa");
    if (!capa || capa.contains(e.relatedTarget)) return;
    clearTimeout(esperaT);
    if (popCanvas && !popCanvas.el.contains(e.relatedTarget)) { clearTimeout(popCanvas.t); popCanvas.t = setTimeout(fecharPopupCanvas, 220); }
  });
}
window.addEventListener("hashchange", fecharPopupCanvas);
window.addEventListener("scroll", fecharPopupCanvas, true);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") fecharPopupCanvas(); });

// card de Design (compartilhado: aba Design e Início)
// card com etiqueta de etapa, formato, contagem e data — como os da aba Vídeo
// miniatura do canvas (capa do card sem arte final): caixas dos nós nas posições do board, imagens reais e as ligações
const COR_MINI = { ia: "#e0904b", personagem: "#d4679f", referencia: "#8b7fd4", refvideo: "#5ba3c9", video: "#4b8fd4", texto: "#4ba87a", nota: "#d4a04b", titulo: "#9b87f5", corrido: "#4ba8c4" };
function miniCanvas(p) {
  const m = p.mini; if (!m?.nos?.length) return "";
  const xs = m.nos.map((n) => n[0]), ys = m.nos.map((n) => n[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...m.nos.map((n) => n[0] + n[2])), y1 = Math.max(...m.nos.map((n) => n[1] + n[3]));
  const pad = Math.max(x1 - x0, (y1 - y0) * 0.8) * 0.06 + 20, W = x1 - x0 + pad * 2, H = y1 - y0 + pad * 2;
  const bx = (n) => n[0] - x0 + pad, by = (n) => n[1] - y0 + pad;
  const ligs = m.lig.map(([a, b]) => { const A = m.nos[a], B = m.nos[b], ax = bx(A) + A[2], ay = by(A) + A[3] / 2, cx = bx(B), cy = by(B) + B[3] / 2, d = Math.max(40, Math.abs(cx - ax) / 2);
    return `<path d="M${ax} ${ay} C${ax + d} ${ay} ${cx - d} ${cy} ${cx} ${cy}" fill="none" stroke="#8b7fd4" stroke-width="2" stroke-opacity=".7" vector-effect="non-scaling-stroke"/>`; }).join("");
  const caixas = m.nos.map((n, i) => { const cor = COR_MINI[n[4]] || "#8b7fd4", x = bx(n), y = by(n), w = n[2], h = n[3];
    if (n[4] === "titulo") return `<rect x="${x}" y="${y + h / 2 - 7}" width="${w * .6}" height="14" rx="7" fill="#fff" opacity=".75"/>`;
    if (n[4] === "corrido") return [0.15, 0.4, 0.65, 0.85].map((f) => `<rect x="${x}" y="${y + h * f}" width="${w * (f === .85 ? .5 : .95)}" height="8" rx="4" fill="${cor}" opacity=".6"/>`).join("");
    if (n[4] === "nota") return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${cor}" opacity=".28"/>`;
    const base = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="#141a2a" stroke="${cor}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
    if (n[5]) { const iw = w - 24, ih = h - 24; return base + `<clipPath id="mc${p.id}${i}"><rect x="${x + 12}" y="${y + 12}" width="${iw}" height="${ih}" rx="14"/></clipPath><image href="/api/design/projects/${p.id}/media?f=${encodeURIComponent(n[5])}" x="${x + 12}" y="${y + 12}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice" clip-path="url(#mc${p.id}${i})"/>`; }
    const linhas = n[4] === "texto" ? [0.3, 0.5, 0.7].map((f) => `<rect x="${x + 22}" y="${y + h * f}" width="${w * (f === .7 ? .45 : .7)}" height="9" rx="4.5" fill="${cor}" opacity=".55"/>`).join("") : `<rect x="${x + 22}" y="${y + 24}" width="${w * .5}" height="12" rx="6" fill="${cor}" opacity=".7"/><rect x="${x + 22}" y="${y + 52}" width="${w - 44}" height="${Math.max(20, h - 110)}" rx="14" fill="${cor}" opacity=".12"/>`;
    return base + linhas; }).join("");
  return `<svg class="d-mini" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${ligs}${caixas}</svg>`;
}
const cardDesign = (p) => {
  const capa = p.renders[0]
    ? `<img src="/api/design/projects/${p.id}/media?f=${encodeURIComponent(p.renders[0].rel)}" alt="" loading="lazy" />`
    : miniCanvas(p) || `<div class="d-capa-vazia">${ic("imagem")}<span>Ainda sem arte</span></div>`;
  const etapa = p.rascunho ? `<span class="chip pendente">rascunho · não salvo</span>` : p.pedido === "aguardando" ? `<span class="chip pendente">aguardando o ${nomeMotor()}</span>`
    : p.gerados ? `<span class="chip feito">${p.gerados} arte(s)</span>`
    : `<span class="chip pendente">sem arte</span>`;
  // mesmo esquema dos cards de Vídeo: cor no topo, etiqueta da etapa na capa e selo de quem tem a vez
  let vz = p.vez; if (vz?.conferir && !temNovidade(p)) vz = { quem: "nenhum", motivo: "Arte pronta ✓" }; // já viu o que chegou: não cobra de novo
  const mkD = vezMarca(vz), vezSeloD = vz && (vz.quem !== "nenhum" || vz.motivo) ? `<div class="vez vez-${vz.quem}${mkD.cls}" title="${esc(vz.quem === "externo" && !mkD.cls && mkD.texto ? mkD.texto : VEZ_ROT[vz.quem] || "")}">${mkD.ico}${{ voce: "<b>Sua vez</b>", claude: "<b>Claude</b>", app: "<b>EditClau</b>", externo: "<b>Aguardando retorno</b>", nenhum: "" }[vz.quem] || ""}${vz.quem === "externo" && !mkD.cls ? "" : `<span>${esc(mkD.texto)}</span>`}</div>` : "";
  const comp = [p.slots ? `${p.slots} slide(s)` : "", p.saidas > 1 ? `${p.saidas} saídas` : "", p.grupo?.startsWith("Avulsos") ? "avulso" : ""];
  return `<article class="d-card${cardSemPrevia(p.id) ? " sem-previa" : ""}${p.cor ? " tem-cor" : ""} vez-${vz?.quem || "nenhum"}${vz?.quem === "claude" ? " claude-on" : ""}"${p.cor ? ` style="--pc:${esc(p.cor)}"` : ""} data-id="${p.id}" data-vezq="${vz?.quem || ""}" title="${esc(p.dir)}">
    ${olhoCard(p.id)}${balaoNova(p)}
    <div class="d-capa">${capa}</div>
    <div class="d-info">
      ${marcadorCor(p, p.marca ? "Cor da marca " + p.marca : "Cor do projeto")}<div class="name">${esc(p.name)}</div>
      <div class="meta">${vezSeloD || etapa}</div>
      ${linhaInfo(p.formato || "1:1", [...comp, vezSeloD ? etapa.replace(/ class="[^"]*"/, "") : ""], p.atualizado)}
    </div>
    <div class="d-rodape">
      <button class="d-card-ico" data-dfolder="${p.id}" title="Abrir a pasta do projeto no Explorer">${ic("pasta")}</button>
      <button class="d-card-ico" data-dmais="${p.id}" title="Mais ações">${ic("mais")}</button>
    </div>
  </article>`;
};

// cliques do card de Design (pasta, menu "⋯", abrir o board): devolve true se tratou o clique
function cliqueCardDesign(e, getLista, recarregar) {
    const df = e.target.closest("[data-dfolder]");
    if (df) { e.stopPropagation(); api(`/api/design/projects/${df.dataset.dfolder}/folder`, { method: "POST" }).then(() => toast("Abrindo a pasta do projeto…")).catch((err) => toast("Erro: " + err.message)); return true; }
    const dm = e.target.closest("[data-dmais]");
    if (dm) {
      e.stopPropagation();
      const pid = dm.dataset.dmais, proj = getLista().find((x) => x.id === pid);
      menuEm(dm, menuSecoes(travarEtapa([
        ["etapa", "Mudar etapa", "Ajustar à mão de quem é a vez e a etapa mostrada", false, subEtapaBoard(proj)],
        ["folder", "Abrir pasta", "No Explorador"],
        ["marca", "Trocar a marca…", proj?.marcaId ? "Agora: " + (proj.marca || "marca do kit") : "Sem marca: escolha o kit que a arte segue"],
        ["cor", "Trocar a cor…", "A cor do marcador deste projeto"],
        ["exportarzip", "Exportar projeto (.zip)…", "Compacta o projeto para guardar ou enviar"],
        ["copias", "Usar os originais da pasta", "Troca as cópias das referências pelos arquivos iguais da pasta do projeto"],
        ["ocultar", "Ocultar da lista", "Nada muda no disco"],
        ["lixeira", "Mover para a lixeira…", "Dá para restaurar pelo botão Lixeira"],
      ], dm.closest(".d-card")), [
        ["Projeto", { etapa: ["marcar"], folder: ["pasta"], marca: ["marca"], cor: ["gota"], exportarzip: ["exportar"], copias: ["copiar"] }],
        ["Lista", { ocultar: ["olhooff"], lixeira: ["lixo"] }],
      ]), async (v) => {
        try {
          if (v === "copias") {
            toast("Procurando os originais na pasta do projeto…");
            const r = await api(`/api/design/projects/${pid}/trocar-copias`, { method: "POST" });
            toast(r.trocados ? `${r.trocados} cópia${r.trocados > 1 ? "s" : ""} trocada${r.trocados > 1 ? "s" : ""} pelo original (${(r.bytes / 1048576).toFixed(r.bytes < 10485760 ? 1 : 0)} MB liberados)` : "Nenhuma cópia repetida: as referências que vieram de fora da pasta continuam copiadas");
            return;
          }
          if (v === "cor") { const k = dm.closest(".d-card"); paletaCor(pid, k.querySelector(".cor-mk") || k); return; }
          if (v === "marca") {
            const l = await listaMarcas();
            menuMarca(dm, proj?.marcaId, async (id) => {
              if ((proj?.marcaId || "") === id) return;
              try { await api(`/api/design/projects/${pid}/marca`, { method: "POST", body: { marca: id } }); toast(id ? "Marca do projeto: " + (l.find((x) => x.id === id)?.nome || "") : "Projeto sem marca"); recarregar(); }
              catch (er) { toast("Erro: " + er.message); }
            }, l);
            return;
          }
          if (v === "etapa") { mudarEtapaBoard(proj, () => { recarregar(); }); return; }
          if (v.startsWith("etapa|")) { await aplicarEtapaBoard(proj, v.slice(6), () => { recarregar(); }); return; }
          if (v === "exportarzip") { exportarProjetoModal({ lado: "design", id: pid, nome: proj?.name || "projeto" }); return; }
          if (v === "folder") { await api(`/api/design/projects/${pid}/folder`, { method: "POST" }); toast("Abrindo a pasta do projeto…"); return; }
          if (v === "ocultar") { await api(`/api/design/projects/${pid}/ocultar`, { method: "POST" }); toast("Projeto escondido da lista (volta pelo botão Ocultos)"); recarregar(); setTimeout(() => window.__atuOcultos && window.__atuOcultos(), 300); return; }
          if (v === "lixeira") {
            if (!await confirmar(`Mover "${proj?.name || "este projeto"}" para a lixeira?\n\nDá para restaurar pelo botão Lixeira.`, await alertaLixeira([{ lado: "design", id: pid, nome: proj?.name }]))) return;
            await api(`/api/design/projects/${pid}/lixeira`, { method: "POST" }); toast("Projeto movido para a lixeira"); recarregar(); window.__atuLixeira && window.__atuLixeira();
          }
        } catch (err) { toast("Erro: " + err.message); }
      });
      return true;
    }
    const c = e.target.closest(".d-card"); if (c) { location.hash = "#/d/" + c.dataset.id; return true; }
  return false;
}
// formas de começar um projeto de design (a aba Design e o Início usam as mesmas)
async function comecarDesignDePasta() {
  const p = await escolherCaminho("pasta", "Escolher pasta do projeto do board"); if (!p) return;
  try {
    const info = await api("/api/design/importar", { method: "POST", body: { src: p, inspecionar: true } });
    if (info.temBoard) {
      const r = await api("/api/design/importar", { method: "POST", body: { src: p } });
      toast(info.jaMonitorada ? "Projeto do board aberto" : "Projeto do board adicionado"); location.hash = "#/d/" + r.id; return;
    }
    // pasta nova: pergunta formato e começa (fluxo igual ao miniConfirm dos vídeos)
    miniConfirmComecarDesign(p, info.material?.texto || "");
  } catch (e) { toast("Erro: " + e.message); }
}
const importarDesignZip = () => importarModal("zip", null, true); // a mesma janela do .zip de vídeo
async function criarBoardVazio() { try { const r = await api("/api/design/rascunho", { method: "POST", body: { formato: "1:1" } }); location.hash = "#/d/" + r.id; } catch (e) { toast("Erro: " + e.message); } }

async function renderDesignHub(force) {
  app.innerHTML = `
    <div class="topo-fixo"><div class="hero"><h1>Board de Nós</h1><p class="sub" style="margin:4px 0 0">Carrosséis, capas, posts e vídeos por IA. O Claude monta a arte em código (SVG) ou gera imagem e vídeo com IA, direto nos nós do board.</p></div>
    <div class="toolbar">
      <input id="dq" type="search" placeholder="Buscar projeto…" />
      <div class="seg" role="group" aria-label="Visualização">
        <button data-dview="grade" class="ico" title="Grade">${ic("grade")}</button><button data-dview="lista" class="ico" title="Lista">${ic("lista")}</button>
      </div>
      <button id="d-atu" class="ico" title="Atualizar lista">${ic("atualizar")}</button>
      <span class="hint" id="d-count" style="margin:0"></span>
      <span class="vez-rap" id="d-vez-rap"></span>
      <span style="flex:1"></span>
      <button class="ghost" id="d-ocultos" hidden></button>
      <button class="ghost" id="d-lixeira" hidden></button>
      <button class="ghost ico" id="d-pastas" title="Pastas do board (onde os projetos moram)">${ic("pasta")}</button>
      <button class="primary" id="d-importar" title="Escolher pasta onde o projeto do board vai começar">${rot("novo", "Começar projeto")}</button>
      <button class="ghost" id="d-vazio" title="Abrir um board em branco agora, sem escolher pasta; ao sair do canvas o EditClau pergunta onde guardar">${rot("novo", "Board vazio")}</button>
      <button class="ghost ico" id="d-novo" title="Criar pasta nova para um projeto do board">${ic("novo")}</button>
      <button class="ghost ico" id="d-zip" title="Importar um projeto do board compactado (.zip)">${ic("importar")}</button>
    </div></div>
    <div class="area-rola"><div class="hub-wrap">
      <div id="d-grupos"><div class="empty">Procurando projetos do board…</div></div>
      <aside class="fside" id="d-filtros"></aside>
    </div></div>`;

  let lista = [];
  const vista = vistaCards("design", $("#d-grupos"), app.querySelector("[data-dview]").parentElement);
  const marcarView = () => { app.querySelectorAll("[data-dview]").forEach((b) => b.classList.toggle("on", b.dataset.dview === dhub.view)); vista(dhub.view); };
  marcarView();
  const visiveis = () => {
    const q = ($("#dq")?.value || "").trim().toLowerCase();
    return lista.filter((p) => (!q || (p.name + " " + p.rel + " " + (p.grupo || "")).toLowerCase().includes(q))
      && D_FILTROS.every((f) => !dhub.f[f.key]?.length || dhub.f[f.key].includes(f.of(p))));
  };
  const drawFiltros = () => {
    const algum = D_FILTROS.some((f) => dhub.f[f.key]?.length);
    $("#d-filtros").innerHTML = `<div class="fside-h"><span>Filtros</span>${algum ? `<button class="ghost fclear" data-dfclear>Limpar</button>` : ""}</div>`
      + D_FILTROS.map((f) => {
        const opts = f.opts || [...new Set(lista.map(f.of))].sort((a, b) => a.localeCompare(b, "pt")).map((v) => [v, v]);
        const sel = dhub.f[f.key] || [], aberto = dhub.open?.[f.key] ?? sel.length > 0;
        return `<section class="fgrp ${aberto ? "open" : ""}">
          <button class="fgrp-h" data-dfopen="${f.key}" aria-expanded="${aberto}"><span class="arw">▸</span>${f.label}${sel.length ? `<span class="fsel">${sel.length}</span>` : ""}</button>
          <div class="fgrp-b">${opts.map(([v, l]) => {
            const n = lista.filter((p) => f.of(p) === v).length;
            return `<label class="fopt ${n ? "" : "off"}"><input type="checkbox" data-df="${f.key}" data-v="${esc(v)}" ${sel.includes(v) ? "checked" : ""} ${n ? "" : "disabled"}/><span>${esc(l)}</span><span class="n">${n}</span></label>`;
          }).join("")}</div></section>`;
      }).join("");
  };
  const pintar = () => {
    const vis = visiveis();
    $("#d-count").textContent = vis.length + (vis.length === 1 ? " projeto" : " projetos");
    { const n = (q) => lista.filter((p) => (Array.isArray(q) ? q : [q]).includes(p.vez?.quem)).length, on = (k) => (dhub.f.vez || []).join() === k;
      $("#d-vez-rap").innerHTML = `<button class="vez-btn ${on("voce") ? "on" : ""}" data-dvez="voce" title="Só os boards em que a ação é sua">Sua vez <b>${n("voce")}</b></button><button class="vez-btn ${on("claude,app") ? "on" : ""}" data-dvez="claude,app" title="Só os boards em que o ${nomeMotor()} está gerando">Claude <b>${n(["claude", "app"])}</b></button>`; }
    drawFiltros(); marcarView();
    if (!lista.length) {
      $("#d-grupos").innerHTML = vazioUi("no", "Nenhum projeto do board ainda", "Comece um ou aponte a pasta onde as suas artes ficam.", `<button class="primary bt-m" onclick="document.getElementById('d-importar').click()">${rot("novo", "Começar projeto")}</button><button class="bt-m" onclick="document.getElementById('d-pastas').click()">Pastas do board</button>`);
      return;
    }
    if (!vis.length) { $("#d-grupos").innerHTML = vazioBusca("Nenhum projeto com esses filtros", "#dq,[data-dfclear]", "Tente outro nome ou limpe os filtros."); return; }
    const and = vis.filter(emAndamentoP).sort((a, b) => ordenaAndamento(a, b, "atualizado")), ent = vis.filter((p) => !emAndamentoP(p));
    const grupos = {}; for (const p of ent) (grupos[p.grupo || "Avulsos"] ||= []).push(p);
    const dcls = `d-cards ${dhub.view === "lista" ? "lista" : ""}`;
    $("#d-grupos").innerHTML = (and.length ? `<section class="d-grp grp-and"><h3 class="grp-and-t">Em andamento <span class="mute">(${and.length})</span></h3><div class="${dcls}">${and.map(cardDesign).join("")}</div></section>` : "")
      + (and.length && ent.length ? `<div class="divisoria"><span>Entregues e pausados · ${ent.length}</span></div>` : "")
      + Object.entries(grupos).map(([g, ps]) => `
      <section class="d-grp"><h3>${esc(g)} <span class="mute">(${ps.length})</span></h3>
      <div class="${dcls}">${ps.map(cardDesign).join("")}</div></section>`).join("");
  };
  const carregar = async () => {
    try { lista = await api("/api/design/projects" + (force ? "?atualizar=1" : "")); force = false; semearVistos(lista); } catch (e) { toast(e.message); return; }
    pintar();
  };
  $("#d-importar").onclick = comecarDesignDePasta;
  $("#d-vazio").onclick = criarBoardVazio;
  $("#d-zip").onclick = importarDesignZip;
  $("#d-novo").onclick = () => novoDesignModal(carregar);
  $("#d-pastas").onclick = () => pastasDesignModal(carregar);
  ligarOcultos($("#d-ocultos"), () => ["design"], () => { force = true; carregar(); });
  ligarLixeira($("#d-lixeira"), "design", () => { force = true; carregar(); });
  $("#d-atu").onclick = () => { force = true; carregar(); };
  ligarPopupCanvas($("#d-grupos")); // popup do canvas ao passar o mouse no card
  selecaoLote({ lado: "design", grid: $("#d-grupos"), antesDe: $("#d-ocultos"), getLista: () => lista, recarregar: () => { force = true; carregar(); } }); // ações em lote (lote.js)
  $("#dq").oninput = pintar;
  app.addEventListener("click", (e) => {
    const vw = e.target.closest("[data-dview]");
    if (vw) { dhub.view = vw.dataset.dview; saveDhub(); pintar(); return; }
    const dv = e.target.closest("[data-dvez]");
    if (dv) { const v = dv.dataset.dvez.split(","); dhub.f.vez = (dhub.f.vez || []).join() === v.join() ? [] : v; saveDhub(); pintar(); return; }
    const fo = e.target.closest("[data-dfopen]");
    if (fo) { const k = fo.dataset.dfopen; dhub.open[k] = !(dhub.open[k] ?? (dhub.f[k]?.length > 0)); saveDhub(); drawFiltros(); return; }
    if (e.target.closest("[data-dfclear]")) { dhub.f = {}; saveDhub(); pintar(); return; }
    if (cliqueCardDesign(e, () => lista, () => { force = true; carregar(); })) return;
  });
  app.addEventListener("change", (e) => {
    const k = e.target.dataset?.df; if (!k) return;
    const v = e.target.dataset.v, atual = dhub.f[k] || [];
    dhub.f[k] = e.target.checked ? [...atual, v] : atual.filter((x) => x !== v);
    if (!dhub.f[k].length) delete dhub.f[k];
    saveDhub(); pintar();
  });
  await carregar();

  // Cards do Design em que o Claude está trabalhando agora: borda roxa pulsando + chip "Claude editando"
  // (mesmo esquema dos cards de vídeo). Consulta uma única vez para todos os cards, a cada 6 s.
  const verClaudeDesign = async () => {
    if (document.hidden || !$("#d-grupos")) return;
    const ids = lista.map((p) => p.id);
    if (!ids.length) return;
    let ativos; try { ativos = await api("/api/claude-ativos", { method: "POST", body: { ids } }); } catch { return; }
    marcarClaudeCards($("#d-grupos"), ativos);
  };
  verClaudeDesign();
  const tClDesign = setInterval(() => { if (!$("#d-grupos")) { clearInterval(tClDesign); return; } verClaudeDesign(); }, 6000);
}

// Mini-confirm para "Começar projeto de design" quando a pasta ainda não tem BOARD.json.
function miniConfirmComecarDesign(src, materialTexto) {
  let fmtPadrao = "1:1"; try { fmtPadrao = localStorage.getItem("editclau.designFormato") || "1:1"; } catch {}
  const nome = src.split(/[\\/]/).filter(Boolean).pop();
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<form class="in mini-comecar">
    <div class="mc-topo">${ic("imagem")}<b>${esc(nome)}</b></div>
    <div class="mc-caminho" title="${esc(src)}">${esc(src)}</div>
    ${materialTexto ? `<div class="sub mc-material">${esc(materialTexto)}</div>` : ""}
    ${formatoEscolhaHtml(FORMATOS_BOARD)}
    ${campoMarcaHtml()}
    <div class="mc-acoes">
      <div class="mc-bts">
        <button type="button" class="ghost" data-x>Cancelar</button>
        <button class="primary" type="submit">${rot("novo", "Começar")}</button>
      </div>
    </div>
    <div class="job" hidden></div>
  </form>`;
  document.body.appendChild(m);
  const f = $("form", m); f.formato.value = fmtPadrao; ligarCampoMarca(f);
  m.onclick = (e) => { if (e.target.closest("[data-x]") || e.target === m) m.remove(); };
  f.onsubmit = async (e) => {
    e.preventDefault(); const btn = $("button[type=submit]", f), job = $(".job", f);
    btn.disabled = true; job.hidden = false; job.textContent = "Começando…";
    try { try { localStorage.setItem("editclau.designFormato", f.formato.value); } catch {}
      const r = await api("/api/design/importar", { method: "POST", body: { src, formato: f.formato.value, nome } });
      if (f.marca.value) await api(`/api/design/projects/${r.id}/marca`, { method: "POST", body: { marca: f.marca.value } }).catch(() => toast("A marca não foi gravada: troque no menu ⋯ do card"));
      m.remove(); toast("Projeto do board começado"); location.hash = "#/d/" + r.id;
    } catch (er) { job.textContent = "Erro: " + er.message; btn.disabled = false; }
  };
}

// Marca do board (pedido do editor, 20/12/2026): escolhida ao criar o projeto e trocada no menu ⋯ do card.
// Menu com a marcação da escolhida e a bolinha da cor principal de cada marca.
let marcasCache = null, marcasCacheT = 0;
async function listaMarcas() {
  if (!marcasCache || Date.now() - marcasCacheT > 30000) { try { marcasCache = (await api("/api/marcas")).marcas || []; } catch { marcasCache = []; } marcasCacheT = Date.now(); }
  return marcasCache;
}
const marcaPonto = (m) => m?.cores?.[0] ? `<i class="d-marca-cor" style="background:${esc(m.cores[0])}"></i>` : ic("marca");
function menuMarca(btn, atual, onPick, lista) {
  menuEm(btn, [["", "Sem marca", "A arte não segue nenhum kit"], ...lista.map((m) => [m.id, m.nome, ""])], onPick, undefined, (mn) => {
    mn.classList.add("cl-menu-esc");
    mn.querySelectorAll("[data-v]").forEach((b) => { const on = b.dataset.v === (atual || ""); b.classList.toggle("on", on); b.setAttribute("aria-checked", on); b.insertAdjacentHTML("afterbegin", b.dataset.v ? marcaPonto(lista.find((x) => x.id === b.dataset.v)) : ic("menos")); });
  });
}
const campoMarcaHtml = () => `<div class="fmt-escolha cc-marca"><b>Marca</b><button type="button" class="ghost cc-marca-bt" data-marca-bt title="O kit que a arte segue: cores, fontes e logos vão no pedido ao Claude">${ic("menos")}<span>Sem marca</span></button><input type="hidden" name="marca" value="" /></div>`;
function ligarCampoMarca(f) {
  const bt = f.querySelector("[data-marca-bt]"); if (!bt) return;
  bt.onclick = async () => {
    const l = await listaMarcas();
    menuMarca(bt, f.marca.value, (v) => { f.marca.value = v; const m = l.find((x) => x.id === v); bt.innerHTML = m ? `${marcaPonto(m)}<span>${esc(m.nome)}</span>` : `${ic("menos")}<span>Sem marca</span>`; }, l);
  };
}

// Modal "+ Novo projeto de design": o mesmo desenho do Novo projeto de vídeo, com os formatos do board.
async function novoDesignModal(onFim) {
  let pastas = []; try { pastas = await api("/api/design/pastas"); } catch (e) { return toast(e.message); }
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<form class="in refform cc-form">
    <header class="ex-cab"><span class="ex-ic">${ic("novo")}</span><div><h3>Novo projeto do board</h3><p>Cria a pasta e abre o board.</p></div></header>
    <label class="cc-campo">Nome<input name="nome" required placeholder="ex.: Carrossel 3 motivos aula gratuita" /></label>
    ${formatoEscolhaHtml(FORMATOS_BOARD, "Formato")}
    ${campoMarcaHtml()}
    ${campoCaminho({ rotulo: "Salvar em", titulo: "Escolher a pasta onde salvar", input: 'name="pasta"' })}
    <div class="cc-fim" hidden>${ic("pasta")}<span>Vai ficar em</span><b></b></div>
    <div class="job" hidden></div>
    <div class="row ex-acoes"><button type="button" class="ghost" data-x>Cancelar</button><button class="primary" type="submit">Criar</button></div>
  </form>`;
  document.body.appendChild(m); autoFecharNaRota(m);
  const f = $("form", m), job = $(".job", f);
  const onde = () => {
    const p = limparCaminho(f.pasta.value).replace(/[\\/]+$/, ""), n = f.nome.value.trim(), fim = $(".cc-fim", f);
    $("button[type=submit]", f).disabled = !p || !n;
    fim.hidden = !p || !n; fim.title = p + "\\" + n;
    fim.querySelector("b").textContent = p.split(/[\\/]/).pop() + " › " + n;
  };
  f.pasta.value = ultimoDestino(pastas, true); pintarCamposCaminho(m); onde(); f.nome.focus(); ligarCampoMarca(f);
  f.oninput = onde;
  m.onclick = (e) => { if (e.target.closest("[data-x]") || e.target === m) m.remove(); };
  f.onsubmit = async (e) => { e.preventDefault(); job.hidden = false; job.textContent = "Criando…";
    const destino = limparCaminho(f.pasta.value);
    try { const r = await api("/api/design/novo", { method: "POST", body: { nome: f.nome.value, destino, formato: f.formato.value } });
      if (f.marca.value) await api(`/api/design/projects/${r.id}/marca`, { method: "POST", body: { marca: f.marca.value } }).catch(() => toast("O projeto foi criado, mas a marca não foi gravada: troque no menu ⋯ do card"));
      lembrarDestino(destino, true);
      m.remove(); toast("Projeto criado"); location.hash = "#/d/" + r.id; onFim && onFim();
    } catch (er) { job.textContent = "Erro: " + er.message; }
  };
}

// Fecha modais ao trocar de rota (padrão para os modais do Design, que podem ficar presos ao mudar de aba).
function autoFecharNaRota(m, onFim) {
  const h = () => { m.remove(); window.removeEventListener("hashchange", h); onFim && onFim(); };
  window.addEventListener("hashchange", h);
}

// Modal "Pastas de design": listar raízes, adicionar via picker nativo, remover.
async function pastasDesignModal(onFim) {
  const m = document.createElement("div"); m.className = "modal";
  const draw = async () => {
    let pastas = []; try { pastas = await api("/api/design/pastas"); } catch (e) { return toast(e.message); }
    m.innerHTML = `<div class="in refform" style="max-width:720px">
      <h3 style="margin-top:0" data-ico="pasta">Pastas do board</h3>
      <p class="sub" style="margin:0">Onde o EditClau procura por projetos do board (pastas com <code>BOARD.json</code>).</p>
      <div class="pst-list">${pastas.length ? pastas.map((p) => `<div class="pst"><div><b>${esc(p.label)}</b><span>${esc(p.path)}</span></div><span class="chip">${p.projetos} projeto(s)</span><button class="ghost" data-del="${p.i}" title="Tirar da lista (não apaga nada)">${ic("fechar")}</button></div>`).join("") : vazioUi("pasta", "Nenhuma pasta cadastrada ainda", "", "", "mini")}</div>
      <div class="job" hidden></div>
      <div class="row" style="justify-content:flex-end;gap:8px"><button type="button" class="ghost" data-x>Fechar</button><button class="primary" id="dp-add">${rot("novo", "Adicionar pasta")}</button></div>
    </div>`;
  };
  await draw(); document.body.appendChild(m); autoFecharNaRota(m, onFim);
  m.onclick = async (e) => {
    if (e.target.closest("[data-x]") || e.target === m) { m.remove(); onFim && onFim(); return; }
    const dl = e.target.closest("[data-del]");
    if (dl) { try { await api("/api/design/pastas/" + dl.dataset.del, { method: "DELETE" }); draw(); } catch (er) { toast(er.message); } return; }
    if (e.target.closest("#dp-add")) {
      const p = await escolherCaminho("pasta", "Escolher pasta onde ficam os projetos do board"); if (!p) return;
      const label = p.split(/[\\/]/).filter(Boolean).pop() || "Board de Nós";
      try { await api("/api/design/pastas", { method: "POST", body: { label, path: p } }); toast(`Pasta adicionada: ${label}`); draw(); } catch (er) { toast(er.message); }
    }
  };
}

// Canvas (board) do projeto de design, visual flat de board de nós. Nós sem borda, fundo pontilhado,
// controles flutuantes, soquetes de entrada/saída em todos os nós (dá para encadear: saída vira referência),
// histórico de alterações (desfazer/refazer) e barra lateral móvel.
// Board vazio (rascunho): ao sair do canvas, pergunta onde guardar. O ouvinte é global porque o route() limpa os da tela antes de ele rodar.
let rascunhoAberto = null;
window.addEventListener("hashchange", () => {
  const r = rascunhoAberto; if (!r) return;
  const h = location.hash.replace(/^#\/?/, "");
  if (h === "d/" + r.id || h.startsWith("d/" + r.id + "?")) return;
  rascunhoAberto = null;
  salvarRascunhoModal(r);
});
async function salvarRascunhoModal(r) {
  let pastas = []; try { pastas = await api("/api/design/pastas"); } catch {}
  const nomeIni = String(r.nome() || "").trim();
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<form class="in refform cc-form">
    <header class="ex-cab"><span class="ex-ic">${ic("imagem")}</span><div><h3>Onde guardar este board?</h3><p>Ele ainda é um rascunho. O board e as referências vão juntos.</p></div></header>
    <label class="cc-campo">Nome<input name="nome" required value="${esc(nomeIni === "Board sem título" ? "" : nomeIni)}" placeholder="ex.: Carrossel 3 motivos aula gratuita" /></label>
    ${campoMarcaHtml()}
    ${campoCaminho({ rotulo: "Guardar em", titulo: "Escolher onde guardar o board", input: 'name="destino"' })}
    <div class="cc-fim" hidden>${ic("pasta")}<span>Vai ficar em</span><b></b></div>
    <div class="job" hidden></div>
    <div class="row ex-acoes"><button type="button" class="ghost" data-descartar>Descartar board</button><button type="button" class="ghost" data-voltar>Continuar editando</button><button class="primary" type="submit">Salvar</button></div>
  </form>`;
  document.body.appendChild(m);
  const f = $("form", m), job = $(".job", f);
  const onde = () => {
    const p = limparCaminho(f.destino.value).replace(/[\\/]+$/, ""), n = f.nome.value.trim(), fim = $(".cc-fim", f);
    $("button[type=submit]", f).disabled = !p || !n;
    fim.hidden = !p || !n; fim.title = p + "\\" + n;
    fim.querySelector("b").textContent = p.split(/[\\/]/).pop() + " › " + n;
  };
  f.destino.value = ultimoDestino(pastas, true); pintarCamposCaminho(m); onde(); ligarCampoMarca(f);
  f.oninput = onde;
  m.onclick = async (e) => {
    if (e.target.closest("[data-voltar]")) { m.remove(); location.hash = "#/d/" + r.id; return; }
    if (e.target.closest("[data-descartar]")) {
      if (!await confirmar("Descartar este board? Ele vai para a lixeira do EditClau (dá para recuperar de lá).")) return;
      try { await api(`/api/design/projects/${r.id}/descartar`, { method: "POST" }); m.remove(); toast("Board descartado"); if (location.hash.startsWith("#/design")) route(); }
      catch (er) { job.hidden = false; job.textContent = "Erro: " + er.message; }
    }
  };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const destino = limparCaminho(f.destino.value);
    if (!destino) { job.hidden = false; job.textContent = "Escolha a pasta primeiro."; return; }
    job.hidden = false; job.textContent = "Guardando…";
    try {
      await new Promise((ok) => setTimeout(ok, 500)); // deixa terminar a gravação que a saída do canvas acabou de pedir
      const res = await api(`/api/design/projects/${r.id}/salvar`, { method: "POST", body: { nome: f.nome.value, destino } });
      if (f.marca.value && res.id) await api(`/api/design/projects/${res.id}/marca`, { method: "POST", body: { marca: f.marca.value } }).catch(() => toast("A marca não foi gravada: troque no menu ⋯ do card"));
      lembrarDestino(destino, true);
      m.remove(); toast("Board guardado em " + res.dir + (res.trocados ? ` · ${res.trocados} referência${res.trocados > 1 ? "s" : ""} que já estava${res.trocados > 1 ? "m" : ""} na pasta passa${res.trocados > 1 ? "m" : ""} a usar o original` : "")); if (location.hash.startsWith("#/design")) route();
    } catch (er) { job.textContent = "Erro: " + er.message; }
  };
}

async function renderDesignProjeto(id) {
  const somenteVer = /[?&]ver=1/.test(id); id = id.split("?")[0]; // ?ver=1: canvas só-leitura do popup dos cards (não salva, não marca como visto)
  app.innerHTML = `<div class="empty">Carregando…</div>`;
  // Todo listener desta tela passa por aqui: no cleanup, some tudo de uma vez. Sem isso eles se
  // acumulavam a cada visita (um clique na imagem chegava a abrir três visores).
  const ouvintes = [];
  const ouvir = (alvo, evento, fn, opts) => { alvo.addEventListener(evento, fn, opts); ouvintes.push(() => alvo.removeEventListener(evento, fn, opts)); };
  let p, board; try { [p, board] = await Promise.all([api("/api/design/projects/" + id), api("/api/design/projects/" + id + "/board")]); }
  catch (e) { app.innerHTML = avisoUi("erro", "Não deu para abrir o board", esc(e.message), `<button class="bt-p" onclick="location.hash='#/design'">Voltar ao Board de Nós</button>`); return; }
  if (!somenteVer) rascunhoAberto = p.rascunho ? { id, nome: () => board.nome } : null; // board vazio: ao sair, pergunta onde guardar
  if (!somenteVer) marcarVisto(id, { sig: p.sig }); // abrir o projeto conta como visto (limpa o aviso de novidade no card e no Início)

  // ---------------- salvar (com atraso) e histórico de alterações
  let saveT = 0, salvando = false;
  let pendente = false; // tem mudança esperando ir para o disco
  const marcarEstado = (txt, classe) => { const b = $("#b-salvo"); if (!b) return; b.textContent = txt; b.className = "d-pill d-salvo" + (classe ? " " + classe : ""); };
  // Campos que só o Claude mexe: numa colisão, o que veio do disco vence nesses pontos.
  const trazerDoDisco = (meu, disco) => {
    if (!disco) return meu;
    meu.pedido = disco.pedido; meu.pedidoIA = disco.pedidoIA;
    for (const nd of disco.nos || []) {
      const nm = meu.nos.find((x) => x.id === nd.id); if (!nm) continue;
      if (Array.isArray(nd.resultados)) nm.resultados = nd.resultados;
      if (nd.tipo === "saidaUnica" && nd.arquivo) nm.arquivo = nd.arquivo;
      if (nd.tipo === "saida") for (const sd of nd.slots || []) { const sm = (nm.slots || []).find((s) => s.id === sd.id); if (sm && sd.arquivo) sm.arquivo = sd.arquivo; }
    }
    meu.atualizado = disco.atualizado;
    return meu;
  };
  async function gravar() {
    if (somenteVer) return;
    if (salvando) { pendente = true; return; }
    salvando = true; pendente = false; marcarEstado("salvando…", "salvando");
    try {
      const r = await api(`/api/design/projects/${id}/board`, { method: "PUT", body: board });
      board.atualizado = r.atualizado;
      marcarEstado("salvo " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
    } catch (e) {
      // O arquivo mudou no disco (o Claude entregou arte, por exemplo): traz o que é dele e grava de novo.
      if (e.dados?.atual) {
        trazerDoDisco(board, e.dados.atual);
        try {
          const r2 = await api(`/api/design/projects/${id}/board`, { method: "PUT", body: board });
          board.atualizado = r2.atualizado; desenhar();
          marcarEstado("salvo " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
          return;
        } catch {}
      }
      marcarEstado("não salvou · tentar de novo", "falhou");
      pendente = true;
    } finally {
      salvando = false;
      if (pendente) setTimeout(gravar, 600); // ficou mudança para trás: tenta de novo
    }
  }
  const salvar = () => { if (somenteVer) return; pendente = true; marcarEstado("alterado", "alterado"); clearTimeout(saveT); saveT = setTimeout(gravar, 500); };
  // Grava na hora, sem esperar o atraso (ao sair da tela, trocar de aba ou fechar a janela).
  const gravarAgora = (comKeepalive) => {
    if (!pendente) return;
    clearTimeout(saveT);
    if (comKeepalive) {
      // keepalive deixa a requisição terminar mesmo com a página fechando
      try { fetch(`/api/design/projects/${id}/board`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(board), keepalive: true }); pendente = false; } catch {}
    } else gravar();
  };
  const aoSair = () => gravarAgora(true);
  const aoEsconder = () => { if (document.visibilityState === "hidden") gravarAgora(true); };
  ouvir(window, "beforeunload", aoSair);
  ouvir(document, "visibilitychange", aoEsconder);

  // Histórico: guarda cópias do board (nós + ligações). Limite de 60 passos.
  const HIST_MAX = 60;
  let historico = [], histIdx = -1;
  const estadoAtual = () => JSON.stringify({ nos: board.nos, ligacoes: board.ligacoes });
  const marcar = () => { // chame DEPOIS de alterar o board
    const s = estadoAtual();
    if (historico[histIdx] === s) return;
    historico = historico.slice(0, histIdx + 1);
    historico.push(s);
    if (historico.length > HIST_MAX) historico.shift();
    histIdx = historico.length - 1;
    pintarHist();
  };
  const aplicarEstado = (s) => { const d = JSON.parse(s); board.nos = d.nos; board.ligacoes = d.ligacoes; desenhar(); salvar(); pintarHist(); };
  const desfazer = () => { if (histIdx <= 0) return; histIdx--; aplicarEstado(historico[histIdx]); toast("Desfeito"); };
  const refazer = () => { if (histIdx >= historico.length - 1) return; histIdx++; aplicarEstado(historico[histIdx]); toast("Refeito"); };
  const pintarHist = () => {
    const bu = $("#b-undo"), br = $("#b-redo");
    if (bu) bu.disabled = histIdx <= 0;
    if (br) br.disabled = histIdx >= historico.length - 1;
  };

  // A versão (mtime) entra na URL: refazer a arte mantém o nome (1.png…) e, sem isto, o navegador continua mostrando a antiga.
  const verArq = {};
  for (const a of p.renders || []) verArq[a.rel] = a.mtime;
  const midia = (rel) => `/api/design/projects/${id}/media?f=${encodeURIComponent(rel)}${verArq[rel] ? `&v=${Math.round(verArq[rel])}` : ""}`;
  { const nf = (board.nos || []).filter((n) => n._faltaAviso); nf.forEach((n) => delete n._faltaAviso);
    if (nf.length && !somenteVer) setTimeout(() => toast(`${nf.length === 1 ? "1 arquivo de referência não foi encontrado" : `${nf.length} arquivos de referência não foram encontrados`}: clique em Vincular no nó`), 900); }

  // arquivo vinculado que sumiu (renomeado, movido): o nó mostra o último caminho e pede para vincular, como o Premiere
  const corpoFalta = (n, a, video) => `<div class="dn-falta" data-rem="${esc(a.rel)}" data-no="${n.id}" title="Botão direito para remover">
      <b>${ic("aviso")} ${video ? "Vídeo" : "Imagem"} não encontrad${video ? "o" : "a"}</b>
      <span class="dn-falta-nome">${esc(a.nome || a.rel.split("/").pop())}</span>
      <span class="dn-falta-cam" title="${esc(a.caminho || a.rel)}">Último caminho: ${esc(a.caminho || a.rel)}</span>
      <button type="button" class="dn-falta-btn" data-vincular="${n.id}" data-rel="${esc(a.rel)}">Vincular…</button></div>`;
  // ---------------- migração: formatos antigos do BOARD.json
  for (const n of board.nos || []) {
    if (n.tipo === "referencia" && Array.isArray(n.arquivos)) { n.arquivo = n.arquivos[0] || null; delete n.arquivos; }
    if (n.tipo === "referencia" && /^(Referências|Imagem)$/.test(n.titulo || "")) n.titulo = "Referência";
    if ((n.tipo === "referencia" || n.tipo === "refvideo") && n.arquivo?.falta) n._faltaAviso = true;
    if (n.tipo === "prompt") { n.tipo = "texto"; n.titulo = n.titulo === "O que criar" ? "Texto" : n.titulo; if (n.texto && !n.html) { n.html = esc(n.texto).replace(/\n/g, "<br>"); delete n.texto; } }
  }
  // títulos sem número (boards antigos) ganham numeração por tipo: "Texto" → "Texto 1", "Texto 2"…
  {
    const cont = {};
    const rotulo = (t) => t === "referencia" ? "Referência" : t === "texto" ? "Texto" : t === "titulo" ? "Título" : t === "corrido" ? "Texto corrido" : t === "nota" ? "Nota" : t === "ia" ? "Imagem IA" : t === "personagem" ? "Personagem" : t === "video" ? "Vídeo IA" : t === "refvideo" ? "Vídeo" : "Saída";
    for (const n of board.nos || []) {
      const r = rotulo(n.tipo), chave = n.tipo === "saidaUnica" ? "saida" : n.tipo;
      cont[chave] = (cont[chave] || 0) + 1;
      if (!new RegExp("^" + r + "\\s+\\d+$").test(n.titulo || "")) n.titulo = `${r} ${cont[chave]}`;
    }
  }

  app.innerHTML = `
    <div class="d-canvas-wrap" id="d-wrap">
      <div class="d-vazio-dica" id="d-vazio-dica" hidden>${vazioUi("no", "Board vazio", "Arraste imagens do Explorer para cá<br/>ou adicione nós pela barra lateral.", "", "solto")}</div>
      <svg id="d-canvas" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" style="fill: color-mix(in srgb, var(--ink, #fff) 15%, transparent)"/></pattern>
        </defs>
        <rect id="d-bg" x="-10000" y="-10000" width="20000" height="20000" fill="url(#dots)"/>
        <g id="d-quadros"></g>
        <g id="d-lig-hits"></g>
        <g id="d-ligacoes"></g>
        <g id="d-nos"></g>
        <g id="d-ligacoes-slot"></g>
        <g id="d-guias"></g>
        <rect id="d-marquee" fill="var(--c1)" fill-opacity=".12" stroke="var(--c1)" stroke-width="1" stroke-dasharray="4 3" opacity="0" pointer-events="none"/>
        <path id="d-ghost" d="" fill="none" stroke="var(--c1)" stroke-width="2" stroke-dasharray="6 4" opacity="0" pointer-events="none"/>
      </svg>

      <div class="d-topo">
        <button class="d-pill d-pill-ico" onclick="location.hash='#/design'" title="Voltar">${ic("voltar")}</button>
        <button class="d-pill d-titulo" id="d-titulo-btn" title="Esconder/mostrar nome do projeto">
          <span class="d-tit-txt"><b>${esc(p.name)}</b><em>${esc(p.rel)} · ${esc(p.formato)}</em></span>
        </button>
        <button class="d-pill d-salvo" id="b-salvo" title="Estado do salvamento (clique para gravar agora)"></button>
      </div>
      <div class="d-topo-dir">
        <button class="d-pill" id="b-etapa" title="Mudar a etapa do board à mão (de quem é a vez)">Etapa</button>
        <button class="d-pill d-pill-ico" id="b-undo" title="Desfazer (Ctrl+Z)" disabled>${ic("desfazer")}</button>
        <button class="d-pill d-pill-ico" id="b-redo" title="Refazer (Ctrl+Shift+Z)" disabled>${ic("refazer")}</button>
        <span class="d-sep"></span>
        <button class="d-pill d-pill-ico" id="b-exportar" title="Exportar o projeto em .zip">${ic("exportar")}</button>
        <button class="d-pill d-pill-ico" id="b-folder" title="Abrir pasta no Explorer">${ic("pasta")}</button>
        <button class="d-pill d-pill-ico" id="b-reset" title="Centralizar">${ic("centralizar")}</button>
        <span class="bt-dv d-dv" role="group" aria-label="Claude"><button class="d-pill" id="b-chat-proj" title="Abre a conversa deste projeto no chat do EditClau (Ctrl+J abre e fecha o chat)">${rot("claude", "Claude")}</button><button class="d-pill d-pill-ico" id="b-chat-seta" aria-haspopup="menu" aria-label="Escolher onde abrir o Claude" title="Escolher onde abrir: chat do EditClau ou app do Claude">${ic("baixo")}</button></span>
      </div>

      <div class="d-side" id="d-side">
        <div class="d-side-grip" data-side-grip title="Arraste para mover a barra">⠿</div>
        <button class="d-side-btn d-side-modo" data-modo="selecao" title="Seleção: clicar e arrastar nós, um ou vários (V)">${ic("cursor")}<span>Seleção</span></button>
        <button class="d-side-btn d-side-modo" data-modo="deslizar" title="Deslizar o canvas (H) — ou dois dedos no touchpad">${ic("mao")}<span>Deslizar</span></button>
        <div class="d-side-sep"></div>
        <div class="d-side-grupo" data-grupo="texto">
          <div class="d-side-btn" title="Texto, título, texto corrido, nota">${ic("texto")}<span>Texto</span></div>
          <div class="d-side-flyout">
            <button class="d-side-btn" data-add="texto" title="Nó de texto">${ic("texto")}<span>Texto</span></button>
            <button class="d-side-btn" data-add="titulo" title="Título solto no canvas: texto grande, sem box e sem ligações">${ic("titulo")}<span>Título</span></button>
            <button class="d-side-btn" data-add="corrido" title="Texto corrido solto no canvas: parágrafo longo, sem box e sem ligações">${ic("corrido")}<span>Texto corrido</span></button>
            <button class="d-side-btn" data-add="nota" title="Lembrete solto: não liga em nenhum nó">${ic("nota")}<span>Nota</span></button>
          </div>
        </div>
        <div class="d-side-grupo" data-grupo="midia">
          <div class="d-side-btn" title="Imagem, personagem, imagem por IA">${ic("imagem")}<span>Imagem</span></div>
          <div class="d-side-flyout">
            <button class="d-side-btn" data-add="referencia" title="Nó de imagem">${ic("imagem")}<span>Imagem</span></button>
            <button class="d-side-btn" data-add="personagem" title="Personagem por IA: descreva, gere variações e use a escolhida como referência">${ic("pessoa")}<span>Personagem</span></button>
            <button class="d-side-btn" data-add="ia" title="Imagem por IA: prompt e referências ligadas, com variações para escolher">${ic("faisca")}<span>Imagem IA</span></button>
          </div>
        </div>
        <div class="d-side-grupo" data-grupo="saida">
          <div class="d-side-btn" title="Saída única ou carrossel">${ic("saidaN")}<span>Saída</span></div>
          <div class="d-side-flyout">
            <button class="d-side-btn" data-add="saidaUnica" title="Saída de uma imagem só">${ic("saida1")}<span>Saída única</span></button>
            <button class="d-side-btn" data-add="saida" title="Várias imagens em sequência, uma por slide">${ic("saidaN")}<span>Carrossel</span></button>
          </div>
        </div>
        <div class="d-side-grupo" data-grupo="video">
          <div class="d-side-btn" title="Vídeo de referência, vídeo por IA">${ic("filme")}<span>Vídeo</span></div>
          <div class="d-side-flyout">
            <button class="d-side-btn" data-add="refvideo" title="Vídeo de referência: um vídeo do PC para ligar no Vídeo IA (movimento, câmera, ação)">${ic("play")}<span>Vídeo</span></button>
            <button class="d-side-btn" data-add="video" title="Vídeo por IA: prompt e referências ligadas, gera um clipe por vez">${ic("filme")}<span>Vídeo IA</span></button>
          </div>
        </div>
      </div>

      <!-- Barra que aparece ao selecionar um nó ou editar texto: formatação, cor, alinhar nós e ações -->
      <div class="d-selbar" id="d-selbar" hidden>
        <span class="d-selbar-n" id="d-selbar-n"></span>
        <span class="d-selbar-sep"></span>
        <div class="d-selbar-grp d-selbar-fmt">
          <button data-fmt="bold" title="Negrito"><b>B</b></button>
          <button data-fmt="italic" title="Itálico"><i>I</i></button>
          <button data-fmt="underline" title="Sublinhado"><u>U</u></button>
          <button data-fmt="insertUnorderedList" title="Lista com bolinhas">•≡</button>
          <button data-fmt="insertOrderedList" title="Lista numerada">1≡</button>
          <button data-fmt="removeFormat" title="Limpar formatação">⌫</button>
        </div>
        <span class="d-selbar-sep"></span>
        <div class="d-selbar-grp d-selbar-cores" id="d-sb-cores"></div>
        <select class="d-sb-fonte" id="d-sb-fonte" title="Fontes da marca: aplica no texto selecionado" hidden></select>
        <span class="d-selbar-sep" data-multi></span>
        <div class="d-selbar-grp" data-multi>
          <button data-alinhar="esq" title="Alinhar pela borda esquerda">${ic("alinhaEsq")}</button>
          <button data-alinhar="dir" title="Alinhar pela borda direita">${ic("alinhaDir")}</button>
          <button data-alinhar="cima" title="Alinhar pela borda de cima">${ic("alinhaCima")}</button>
          <button data-alinhar="baixo" title="Alinhar pela borda de baixo">${ic("alinhaBaixo")}</button>
          <button data-alinhar="h" title="Centralizar na horizontal (mesma linha)">${ic("alinhaH")}</button>
          <button data-alinhar="v" title="Centralizar na vertical (mesma coluna)">${ic("alinhaV")}</button>
        </div>
        <span class="d-selbar-sep" data-multi></span>
        <div class="d-selbar-grp" data-multi>
          <button data-distribuir="h" title="Espaçar igualmente na horizontal, sem mudar a posição vertical de cada um">${ic("distribH")}</button>
          <button data-distribuir="v" title="Espaçar igualmente na vertical, sem mudar a posição horizontal de cada um">${ic("distribV")}</button>
        </div>
        <span class="d-selbar-sep" data-multi></span>
        <button data-sel="agrupar" data-multi title="Agrupar e alinhar lado a lado (Ctrl+G)">${ic("grade")}<span>Agrupar</span></button>
        <button data-sel="desagrupar" data-grupo title="Desfazer o grupo (os nós continuam)">${ic("grade")}<span>Desagrupar</span></button>
        <button data-sel="quadro" data-multi title="Juntar num quadro com título">${ic("pasta")}<span>Quadro</span></button>
        <button data-sel="apagar" class="perigo" title="Excluir (Delete)">${ic("lixo")}<span>Excluir</span></button>
        <button data-sel="limpar" class="d-selbar-x" title="Limpar seleção (Esc)">${ic("fechar")}</button>
      </div>

      <div class="d-zoom">
        <button class="d-pill d-pill-ico" id="b-zoom-menos" title="Diminuir zoom">${ic("zoommenos")}</button>
        <button class="d-pill d-pill-ico" id="b-zoom-mais" title="Aumentar zoom">${ic("zoommais")}</button>
      </div>

      <input type="file" id="d-file" accept="image/*,.psd,.ai,.pdf" hidden />
      <input type="file" id="d-file-video" accept="video/*,.mov,.mkv,.m4v" hidden />
    </div>`;

  const svg = $("#d-canvas"), gLig = $("#d-ligacoes"), gLigSlot = $("#d-ligacoes-slot"), gLigHits = $("#d-lig-hits"), gNos = $("#d-nos"), gQuadros = $("#d-quadros"), gGuias = $("#d-guias"), ghost = $("#d-ghost"), marquee = $("#d-marquee"), fileInput = $("#d-file"), fileVideo = $("#d-file-video");
  board.grupos ||= []; // { id, tipo: "grupo" | "quadro", nos: [ids], titulo }
  let selecao = new Set(); // ids dos nós selecionados
  let novoDestaque = null; // id do nó recém-criado que deve "acender" por um instante (ver criarNo)
  let ricoAtivo = null; // último campo de texto (.dn-rico / .dn-rico-titulo) com foco, p/ a barra inferior aplicar

  // ---------------- modo da barra lateral: Seleção (V, padrão) ou Deslizar (H, só deslizar o canvas)
  let modo = "selecao";
  let espaco = false; // Espaço segurado: arrastar a tela em vez de selecionar (além do modo Deslizar)
  const atualizarCursor = () => svg.classList.toggle("pan", modo === "deslizar" || espaco);
  const definirModo = (m) => {
    modo = m;
    for (const b of $("#d-side").querySelectorAll(".d-side-modo")) b.classList.toggle("on", b.dataset.modo === m);
    atualizarCursor();
  };
  for (const b of $("#d-side").querySelectorAll(".d-side-modo")) b.onclick = () => definirModo(b.dataset.modo);

  // Caixinhas dos grupos da barra lateral (Texto/Imagem/Saída). Com :hover puro, a caixinha sumia ao cruzar o vão
  // até ela ou ao passar na diagonal pelo grupo de baixo. Aqui: fechar espera 350 ms, e trocar de grupo enquanto
  // o mouse vai para a direita (rumo à caixinha aberta) espera 250 ms — se ele chegar na caixinha, a troca é cancelada.
  (function ligarFlyoutsLaterais() {
    let aberto = null, tFechar = 0, tTrocar = 0, ultX = 0;
    const abrir = (g) => { clearTimeout(tTrocar); if (aberto && aberto !== g) aberto.classList.remove("aberto"); aberto = g; g.classList.add("aberto"); };
    const fechar = () => { clearTimeout(tTrocar); if (aberto) aberto.classList.remove("aberto"); aberto = null; };
    for (const g of $("#d-side").querySelectorAll(".d-side-grupo")) {
      g.addEventListener("pointerenter", (e) => {
        clearTimeout(tFechar);
        if (!aberto || aberto === g) return abrir(g);
        const indoPraCaixinha = e.clientX > ultX;  // andando para a direita: provavelmente a caminho da caixinha aberta
        clearTimeout(tTrocar);
        if (indoPraCaixinha) tTrocar = setTimeout(() => abrir(g), 250); else abrir(g);
      });
      g.addEventListener("pointerleave", () => { clearTimeout(tFechar); tFechar = setTimeout(fechar, 350); });
      g.querySelector(".d-side-flyout").addEventListener("pointerenter", () => { clearTimeout(tTrocar); clearTimeout(tFechar); if (aberto !== g) abrir(g); });
      g.querySelector(".d-side-flyout").addEventListener("click", (e) => { if (e.target.closest("[data-add]")) fechar(); });
    }
    $("#d-side").addEventListener("pointermove", (e) => { ultX = e.clientX; });
  })();
  definirModo("selecao");

  // ---------------- view (pan/zoom), lembrada por projeto
  let view = { x: 0, y: 0, z: 1 };
  try { const v = JSON.parse(localStorage.getItem("editclau.design.view." + id) || "null"); if (v) view = v; } catch {}
  const salvarView = () => { if (somenteVer) return; try { localStorage.setItem("editclau.design.view." + id, JSON.stringify(view)); } catch {} };
  const aplicarView = () => {
    const w = svg.clientWidth, h = svg.clientHeight;
    svg.setAttribute("viewBox", `${-view.x / view.z} ${-view.y / view.z} ${w / view.z} ${h / view.z}`);
    posicionarBarra();
    $("#d-bg").style.opacity = Math.max(0, Math.min(1, (view.z - 0.3) / 0.3)); // afastado, os pontos viram manchas
  };
  const paraBoard = (clientX, clientY) => {
    const rect = svg.getBoundingClientRect();
    return { x: (clientX - rect.left - view.x) / view.z, y: (clientY - rect.top - view.y) / view.z };
  };

  // ---------------- cores e tamanhos por tipo de nó (cor = tipo de DADO, como em boards de nós)
  const corDoNo = (t) => t === "ia" ? "#e0904b" : t === "personagem" ? "#d4679f" : t === "video" ? "#4b8fd4" : t === "refvideo" ? "#5ba3c9" : t === "referencia" ? "#8b7fd4" : t === "texto" ? "#4ba87a" : t === "nota" ? "#d4a04b" : t === "titulo" ? "#9b87f5" : t === "corrido" ? "#4ba8c4" : "#8b7fd4";
  // A nota é um lembrete solto no board: não liga em nada (sem soquetes) e aceita cor no texto.
  // O título é texto grande solto: também sem soquetes, sem box, com cores.
  // O corrido é texto longo solto (parágrafo corrido, não um título): mesma ideia do título, sem box nem soquetes.
  const ehNota = (n) => n.tipo === "nota";
  const ehSolto = (n) => n.tipo === "nota" || n.tipo === "titulo" || n.tipo === "corrido";
  const CORES_TEXTO = ["#ffffff", "#4ba87a", "#5b9cf5", "#d4a04b", "#e06c75", "#b48ead"];
  // preenche as cores da barra inferior (estáticas): pintam o texto selecionado ou, sem seleção, a cor do nó
  { const cc = $("#d-sb-cores"); if (cc) cc.innerHTML =
      `<button class="dn-cor dn-cor-reset" data-cor-reset title="Voltar o nó à cor original"></button>`
      + CORES_TEXTO.map((c) => `<button class="dn-cor" data-cor="${c}" style="background:${c}" title="Com texto selecionado: pinta o texto. Sem seleção: muda a cor do nó"></button>`).join(""); }

  // ---------------- Marca do board (Marcas, 13/11/2026): board.marca = id do kit. A paleta entra na barra de cores, as fontes num seletor
  // (aplicam no texto selecionado) e o servidor manda a identidade da marca nos pedidos ao Claude (cores, fontes, logos).
  let marcaKit = null;
  const pintaMarca = () => {
    const cc = $("#d-sb-cores"), sf = $("#d-sb-fonte"); if (!cc || !sf) return;
    cc.querySelectorAll(".dn-cor-marca, .dn-cor-sep").forEach((x) => x.remove());
    document.querySelectorAll(".d-marca-css").forEach((x) => x.remove());
    if (marcaKit?.cores?.length) cc.insertAdjacentHTML("beforeend", `<span class="dn-cor-sep" title="Cores da marca ${esc(marcaKit.nome)}"></span>` + marcaKit.cores.map((c) => `<button class="dn-cor dn-cor-marca" data-cor="${esc(c.hex)}" style="background:${esc(c.hex)}" title="${esc((c.nome || c.hex.toUpperCase()) + (c.uso ? " · " + c.uso : ""))} (marca ${esc(marcaKit.nome)})"></button>`).join(""));
    const fs = marcaKit?.fontes || [];
    sf.hidden = !fs.length; sf.innerHTML = `<option value="">Fonte da marca</option>` + fs.map((f) => `<option value="${esc(f.familia)}">${esc(f.familia)}${f.peso ? " · " + esc(f.peso) : ""}${f.uso ? " (" + esc(f.uso) + ")" : ""}</option>`).join("");
    const css = fs.filter((f) => f.url).map((f) => `@font-face{font-family:'${f.familia.replace(/'/g, "")}';src:url('${f.url}')}`).join("");
    if (css) { const st = document.createElement("style"); st.className = "d-marca-css"; st.textContent = css; document.head.appendChild(st); }
  };
  const carregarMarca = async () => {
    if (!board.marca) { marcaKit = null; return pintaMarca(); }
    try { marcaKit = await api("/api/marcas/" + board.marca); } catch { marcaKit = null; }
    pintaMarca();
  };
  // a marca é escolhida ao criar o projeto e trocada no menu ⋯ do card (20/12/2026); aqui o board só aplica a paleta e as fontes dela
  carregarMarca();
  let rangeFonte = null;
  $("#d-sb-fonte").addEventListener("pointerdown", () => { const sel = window.getSelection(); rangeFonte = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null; });
  $("#d-sb-fonte").onchange = (e) => {
    const fam = e.target.value; e.target.value = ""; if (!fam) return;
    const corpo = ricoAlvo(); if (!corpo) return toast("Clique no texto de um nó e selecione o trecho para trocar a fonte");
    corpo.focus();
    if (rangeFonte && corpo.contains(rangeFonte.commonAncestorContainer)) { const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rangeFonte); } // o seletor tirou o foco: devolve a seleção
    document.execCommand("fontName", false, fam);
    const n = board.nos.find((x) => x.id === corpo.dataset.texto); if (n) { n.html = corpo.innerHTML; salvar(); marcar(); }
    ajustarAlturaTexto(corpo);
  };

  // Saída: proporção, formato e qualidade por nó (o projeto só define o padrão inicial).
  const PROPORCOES = { "1:1": [1, 1], "4:5": [4, 5], "9:16": [9, 16], "16:9": [16, 9], "3:4": [3, 4], "2:3": [2, 3], "3:2": [3, 2] };
  const FORMATOS_SAIDA = ["png", "jpg", "webp", "svg", "gif", "tiff"];
  const QUALIDADES = { "1k": 1080, "2k": 2048, "4k": 4096 };
  const cfgDe = (n) => ({ proporcao: n.cfg?.proporcao || board.formato || "1:1", formato: n.cfg?.formato || "png", qualidade: n.cfg?.qualidade || "1k" });
  // Converte proporção + qualidade em largura × altura (o lado maior recebe a medida da qualidade).
  function dimensoesDe(cfg) {
    const [pa, pb] = PROPORCOES[cfg.proporcao] || [1, 1], base = QUALIDADES[cfg.qualidade] || 1080;
    return pa >= pb ? [base, Math.round(base * pb / pa)] : [Math.round(base * pa / pb), base];
  }
  const resumoCfg = (n) => { const c = cfgDe(n), [w, h] = dimensoesDe(c); return `${c.proporcao} · ${w}×${h} · ${c.formato.toUpperCase()}`; };
  const TITULO_H = 30; // faixa acima do box onde fica o título (fora do box, estilo board de nós)
  const noLarg = (n) => (n.tipo === "ia" || n.tipo === "personagem" || n.tipo === "video") ? 340 : n.tipo === "saida" ? 320 : n.tipo === "saidaUnica" ? 280 : n.tipo === "titulo" ? (n.w || 480) : (n.tipo === "texto" || n.tipo === "nota" || n.tipo === "corrido") ? (n.w || 320) : 280;
  // O nó de referência acompanha a proporção real da imagem (largura fixa, altura pela razão w/h).
  // O nó de texto cresce com o conteúdo (n.altTexto, medido depois de desenhar) e nunca rola.
  const ALT_REF_VAZIO = 200, PAD_BOX = 24, PAD_MIDIA = 8; // PAD_MIDIA: soma das bordas do cartão de imagem/vídeo (4 px de cada lado; ver .dn-referencia no app.css)
  const SLOT_GAP = 8, SLOTS_TOPO = 30, SAIDA_RODAPE = 56;
  // A prévia do slot usa a largura inteira do box e a altura vem da proporção — o nó cresce junto,
  // então a sequência fica do tamanho real das imagens (sem sobra nas laterais).
  const slotTam = (n) => {
    const [pa, pb] = PROPORCOES[cfgDe(n).proporcao] || [1, 1];
    const l = noLarg(n) - PAD_BOX - 28;
    return { a: Math.round(Math.max(56, l * (pb / pa))), l: Math.round(l) };
  };
  const slotAltura = (n) => slotTam(n).a;
  const noAltBox = (n) => {
    if (n.tipo === "ia" || n.tipo === "personagem") return alturaIA(n);
    if (n.tipo === "video") return alturaVideo(n);
    const cfgH = 34 + (n.cfgAberta ? 66 : 0); // barra de ajustes (recolhida ou aberta)
    if (n.tipo === "saida") return PAD_BOX + cfgH + SLOTS_TOPO + (n.slots?.length || 1) * (slotAltura(n) + SLOT_GAP) + SAIDA_RODAPE;
    if (n.tipo === "saidaUnica") {
      const [pa, pb] = PROPORCOES[cfgDe(n).proporcao] || [1, 1];
      const larg = noLarg(n) - PAD_BOX;
      return Math.round(Math.max(140, larg * (pb / pa))) + cfgH + SAIDA_RODAPE + PAD_BOX;
    }
    // texto/nota/corrido: enquanto não arrastam, a altura segue o conteúdo; ao arrastar a alça, trava em hMin
    // (o box de escrita preenche e rola se precisar). Sem mais barra interna de formatação, o respiro é pequeno.
    if (n.tipo === "texto" || n.tipo === "nota" || n.tipo === "corrido") {
      if (n.hMin && n.tipo !== "corrido") return Math.max(90, n.hMin);
      if (n.tipo === "corrido") return Math.max(48, (n.altTexto || 40) + 8); // sem box: sem sobra embaixo
      return Math.max(120, (n.altTexto || 90) + 24);
    }
    // título: só o texto grande (sem título de topo nem rolagem)
    if (n.tipo === "titulo") return Math.max(60, n.hMin || 0, (n.altTexto || 48) + 14);
    const a = n.arquivo;
    if (!a || !a.w || !a.h) return ALT_REF_VAZIO;
    const pad = PAD_MIDIA; // imagem/vídeo de referência: borda fina (o cartão quase só emoldura a mídia)
    const livre = noLarg(n) - pad;
    return Math.round(Math.max(90, Math.min(600, livre * (a.h / a.w)))) + pad;
  };
  const noAlt = (n) => noAltBox(n) + TITULO_H;
  // Alvo de ligação: "no" (o nó inteiro) ou "no#slot" (um slot do nó de saída N).
  const parteAlvo = (alvo) => { const [nid, sid] = String(alvo).split("#"); return { nid, sid }; };
  const noDe = (alvo) => board.nos.find((n) => n.id === parteAlvo(alvo).nid);
  // Y do soquete: meio do box; num slot, o meio daquela linha de slot.
  const alturaAlvo = (alvo) => {
    const { nid, sid } = parteAlvo(alvo), n = board.nos.find((x) => x.id === nid);
    if (!n) return 0;
    // Saída N sem slot: é o soquete do nó INTEIRO (vale para a sequência toda) — fica na linha do cabeçalho.
    if (!sid && n.tipo === "saida") return n.y + TITULO_H + PAD_BOX / 2 + 34 + (n.cfgAberta ? 66 : 0) + SLOTS_TOPO / 2;
    if (!sid) return n.y + TITULO_H + noAltBox(n) / 2;
    const i = (n.slots || []).findIndex((s) => s.id === sid);
    if (i < 0) return n.y + TITULO_H + noAltBox(n) / 2;
    const sh = slotAltura(n);
    return n.y + TITULO_H + PAD_BOX / 2 + 34 + (n.cfgAberta ? 66 : 0) + SLOTS_TOPO + i * (sh + SLOT_GAP) + sh / 2;
  };
  // Soquetes de slot ficam DENTRO do box (nas bordas internas); os do nó inteiro, fora.
  const ehSlot = (alvo) => !!parteAlvo(alvo).sid;
  // Soquete de slot acompanha a borda da miniatura (que encolhe conforme a proporção); o do nó fica fora do box.
  const recuoSlot = (n) => Math.round((noLarg(n) - slotTam(n).l) / 2) - 2;
  const pontoSaida = (alvo) => { const n = noDe(alvo); return { x: n.x + noLarg(n) - (ehSlot(alvo) ? recuoSlot(n) : -22), y: alturaAlvo(alvo) }; };
  const pontoEntrada = (alvo) => { const n = noDe(alvo); return { x: n.x + (ehSlot(alvo) ? recuoSlot(n) : -22), y: alturaAlvo(alvo) }; };

  // nós com imagem sem w/h guardado (board antigo): medidos depois de desenhar e redesenhados
  let medirDepois = [];
  // true se algo está ligado na entrada desse nó (ou de qualquer slot dele) — habilita o botão Gerar
  const temEntrada = (nid) => (board.ligacoes || []).some((l) => String(l.para).split("#")[0] === nid);

  // ---------------- soquetes (bolinha lisa, só com a cor do tipo de dado — sem ícone dentro)
  // Rótulos "entrada"/"saída" ficam ACIMA das bolinhas, escondidos até passar o mouse no nó ou nelas
  // (CSS: .d-no:hover .d-soq-rot / .d-soq-par:hover .d-soq-rot). No nó de saída N, cada slot tem o seu par.
  // 18/12/2026 (cartão liso): a porta do nó inteiro é um círculo maior com o ícone do tipo dentro; a do slot (r=5) segue bolinha lisa.
  const iconeDoTipo = (t) => t === "ia" ? "faisca" : t === "personagem" ? "pessoa" : t === "video" ? "filme" : t === "texto" ? "texto" : t === "nota" ? "nota" : t === "titulo" ? "titulo" : t === "corrido" ? "corrido" : t === "referencia" ? "imagem" : t === "refvideo" ? "play" : t === "saidaUnica" ? "saida1" : "saidaN";
  const parSoquete = (alvo, tipo, r = 11, rot = true) => {
    const cor = corDoNo(tipo), pe = pontoEntrada(alvo), ps = pontoSaida(alvo), grande = r >= 9;
    const miolo = (p) => circ(p) + (grande ? icoPorta(p) : "");
    const circ = (p) => `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="var(--no-card, var(--panel3, #1a1a22))" stroke="${cor}" stroke-width="${grande ? 2 : 1.8}"/>`;
    const tam = Math.round(r * 1.1);
    const icoPorta = (p) => ic(iconeDoTipo(tipo)).replace("<svg ", `<svg x="${p.x - tam / 2}" y="${p.y - tam / 2}" width="${tam}" height="${tam}" style="color:${cor};width:${tam}px;height:${tam}px;pointer-events:none" `).replace('class="ic "', 'class="ic d-soq-ic"');
    return `<g class="d-soq-par${grande ? " big" : ""}" style="--soq:${cor}">
      ${rot ? `<text class="d-soq-rot" x="${pe.x}" y="${pe.y - r - 5}" text-anchor="middle">entrada</text>` : ""}
      <g class="d-soq d-soq-in" data-soq-in="${alvo}">
        ${miolo(pe)}
      </g>
      <g class="d-soq d-soq-out" data-soq-out="${alvo}">
        ${miolo(ps)}
      </g>
      ${rot ? `<text class="d-soq-rot" x="${ps.x}" y="${ps.y - r - 5}" text-anchor="middle">saída</text>` : ""}
    </g>`;
  };

  // Barra de ajustes da saída: proporção, qualidade e formato. Recolhida mostra só o resumo.
  const painelCfg = (n) => {
    const c = cfgDe(n), aberto = !!n.cfgAberta;
    return `<div class="dn-cfg ${aberto ? "on" : ""}">
      <button class="dn-cfg-tit" data-cfg-abrir="${n.id}" title="Proporção, qualidade e formato da imagem">
        ${ic("config")}<span>${esc(resumoCfg(n))}</span><i>${aberto ? "▴" : "▾"}</i>
      </button>
      ${aberto ? `<div class="dn-cfg-campos">
        <label>Proporção<select data-cfg="proporcao" data-no="${n.id}">${Object.keys(PROPORCOES).map((p) => `<option ${c.proporcao === p ? "selected" : ""}>${p}</option>`).join("")}</select></label>
        <label>Qualidade<select data-cfg="qualidade" data-no="${n.id}">${Object.keys(QUALIDADES).map((q) => `<option value="${q}" ${c.qualidade === q ? "selected" : ""}>${q.toUpperCase()} · ${QUALIDADES[q]}px</option>`).join("")}</select></label>
        <label>Formato<select data-cfg="formato" data-no="${n.id}">${FORMATOS_SAIDA.map((f) => `<option value="${f}" ${c.formato === f ? "selected" : ""}>${f.toUpperCase()}</option>`).join("")}</select></label>
      </div>` : ""}
    </div>`;
  };

  // ---------------- nós de IA (Personagem e Imagem IA): prompt, ajustes, galeria de variações e Gerar
  // O Claude gera pelo gerador de IA ligado no PC (regras/ia.md) e grava as variações em n.resultados; o editor escolhe uma (n.escolhida),
  // que sai pelo soquete do nó como referência para os próximos nós.
  const ehIA = (n) => n.tipo === "ia" || n.tipo === "personagem";
  const cfgIA = (n) => ({
    proporcao: n.cfg?.proporcao || (n.tipo === "personagem" ? "1:1" : board.formato || "1:1"), quantidade: n.cfg?.quantidade || 4,
    modelo: "auto", qualidade: n.cfg?.qualidade || "padrao",
    perguntarCusto: n.cfg?.perguntarCusto !== false, folha: n.tipo === "personagem" ? n.cfg?.folha !== false : false,
  });
  const IA_PROMPT_H = 92, IA_CFG_H = 116, IA_CHK_H = 26, IA_TH = 98, IA_GAL_TOPO = 24, IA_BTN_H = 52;
  const IA_MODELOS = [["auto", "Automático"]]; // o gerador de cada editor escolhe o modelo pelo pedido (regras/ia.md)
  const IA_QUALIDADES = [["rascunho", "Rascunho (barato)"], ["padrao", "Padrão"], ["alta", "Alta (mais caro)"]];
  const alturaIA = (n) => {
    const linhas = Math.ceil((n.resultados?.length || 0) / 3);
    return PAD_BOX + IA_PROMPT_H + 8 + IA_CFG_H + IA_CHK_H * (n.tipo === "personagem" ? 2 : 1) + (linhas ? IA_GAL_TOPO + linhas * (IA_TH + 8) : 0) + IA_BTN_H;
  };
  const corpoIA = (n) => {
    const pers = n.tipo === "personagem", c = cfgIA(n), res = n.resultados || [];
    const espera = board.pedidoIA?.status === "aguardando" && board.pedidoIA.no === n.id;
    const opc = (lista, atual) => lista.map((v) => `<option value="${v}" ${String(atual) === String(v) ? "selected" : ""}>${v}</option>`).join("");
    const opcPar = (lista, atual) => lista.map(([v, nome]) => `<option value="${v}" ${atual === v ? "selected" : ""}>${nome}</option>`).join("");
    const pode = temEntrada(n.id) || (n.prompt || "").trim();
    return `<textarea class="dn-ia-prompt" data-ia-prompt="${n.id}" rows="4" placeholder="${pers ? "Descreva o personagem: idade, rosto, cabelo, roupa, estilo…" : "Descreva a imagem. As imagens e textos ligados na entrada entram como referência."}">${esc(n.prompt || "")}</textarea>
      <div class="dn-ia-cfg">
        <label>Proporção<select data-ia-cfg="proporcao" data-no="${n.id}">${opc(Object.keys(PROPORCOES), c.proporcao)}</select></label>
        <label>Variações<select data-ia-cfg="quantidade" data-no="${n.id}">${opc([1, 2, 3, 4, 6, 8], c.quantidade)}</select></label>
        <label>Modelo<select data-ia-cfg="modelo" data-no="${n.id}" title="Automático: o Claude escolhe o modelo pelo pedido">${opcPar(IA_MODELOS, c.modelo)}</select></label>
        <label>Qualidade<select data-ia-cfg="qualidade" data-no="${n.id}" title="Rascunho para testar o prompt; Alta para a versão final">${opcPar(IA_QUALIDADES, c.qualidade)}</select></label>
      </div>
      <label class="dn-ia-chk"><input type="checkbox" data-ia-cfg="perguntarCusto" data-no="${n.id}" ${c.perguntarCusto ? "checked" : ""}/> O Claude pergunta o custo antes de gerar</label>
      ${pers ? `<label class="dn-ia-chk"><input type="checkbox" data-ia-cfg="folha" data-no="${n.id}" ${c.folha ? "checked" : ""}/> Folha de personagem (frente, perfil e costas)</label>` : ""}
      ${res.length ? `<div class="dn-ia-gal-t">${res.length} variaç${res.length > 1 ? "ões" : "ão"} · clique para usar</div>
        <div class="dn-ia-gal">${res.map((r) => `<div class="dn-ia-th${n.escolhida === r.rel ? " on" : ""}" data-ia-pick="${n.id}" data-rel="${esc(r.rel)}" title="${esc((r.modelo ? r.modelo + " · " : "") + (r.custo ? r.custo + " créditos" : ""))}">
          <img src="${midia(r.rel)}" alt="" loading="lazy" /><button type="button" class="dn-ia-ver" data-ver="${esc(r.rel)}" title="Abrir em tamanho grande">⤢</button>${n.escolhida === r.rel ? `<span class="dn-ia-usada">usada</span>` : ""}</div>`).join("")}</div>` : ""}
      ${espera ? `<button type="button" class="dn-gerar" data-ia-cancelar="${n.id}" title="Parar de esperar (o Claude pode já estar gerando)">Aguardando o ${nomeMotor()}… · cancelar</button>`
        : `<button type="button" class="dn-gerar" data-ia-gerar="${n.id}" ${pode ? "" : "disabled title='Escreva o prompt ou ligue um nó de texto ou de imagem'"}>${rot("claude", res.length ? "Gerar mais" : "Gerar")}</button>`}`;
  };

  // ---------------- nó Vídeo IA: prompt, ajustes, galeria de clipes e Gerar (o gerador de IA ligado escolhe o modelo — regras/ia-video.md)
  // Um clipe por pedido (o modelo de vídeo não aceita "count" como o de imagem): o editor clica "Gerar mais" para outra variação.
  const cfgVideo = (n) => ({
    proporcao: n.cfg?.proporcao || board.formato || "16:9", duracao: n.cfg?.duracao || 6,
    duracaoRef: n.cfg?.duracaoRef || null, duracaoLivre: !!n.cfg?.duracaoLivre,
    modelo: "auto", qualidade: n.cfg?.qualidade || "padrao",
    comSom: n.cfg?.comSom !== false, perguntarCusto: n.cfg?.perguntarCusto !== false,
  });
  // vídeos ligados na entrada do Vídeo IA (nó Vídeo ou clipe escolhido de outro Vídeo IA), com a duração de cada um:
  // viram opções "Igual ao Vídeo 1 (0:06)" no seletor de duração
  const videosNaEntrada = (n) => (board.ligacoes || []).filter((l) => String(l.para).split("#")[0] === n.id).map((l) => {
    const o = board.nos.find((q) => q.id === String(l.de).split("#")[0]);
    if (o?.tipo === "refvideo" && o.arquivo?.duracao) return { id: o.id, titulo: o.titulo, dur: o.arquivo.duracao };
    if (o?.tipo === "video" && o.escolhida) { const r = (o.resultados || []).find((x) => x.rel === o.escolhida); if (r?.duracao) return { id: o.id, titulo: o.titulo, dur: r.duracao }; }
    return null;
  }).filter(Boolean);
  const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, "0")}`;
  // duração que vale: a da referência escolhida (se ainda ligada) ou o número guardado
  const duracaoVideo = (n) => { const c = cfgVideo(n), r = c.duracaoRef && videosNaEntrada(n).find((v) => v.id === c.duracaoRef); return r ? Math.max(1, Math.round(r.dur)) : c.duracao; };
  const VID_PROMPT_H = 92, VID_CFG_H = 116, VID_CHK_H = 26, VID_TH = 98, VID_GAL_TOPO = 24, VID_BTN_H = 52;
  const VIDEO_MODELOS = [["auto", "Automático"]]; // modelo escolhido pelo gerador de IA do editor (regras/ia-video.md)
  const VIDEO_DURACOES = [4, 5, 6, 8, 10, 12, 15];
  // O clipe aparece grande no nó, na largura do box e com a proporção real (o que está sendo visto: o escolhido na
  // lista de baixo, senão o usado, senão o último). Com mais de um clipe, a fileira de miniaturas embaixo troca o que se vê.
  const clipeVisto = (n) => { const res = n.resultados || []; return res.find((r) => r.rel === n.vendo) || res.find((r) => r.rel === n.escolhida) || res[res.length - 1] || null; };
  const altClipe = (n) => {
    const r = clipeVisto(n); if (!r) return 0;
    const [pa, pb] = r.w && r.h ? [r.w, r.h] : (PROPORCOES[cfgVideo(n).proporcao] || [16, 9]);
    return Math.round(Math.max(120, Math.min(640, (noLarg(n) - PAD_BOX) * pb / pa)));
  };
  // A caixa de texto do Vídeo IA pode ser esticada pela alça de baixo (só ela, os outros nós mantêm a altura fixa).
  const PROMPT_H_MIN = 60, PROMPT_H_MAX = 600;
  const promptAltVideo = (n) => Math.round(Math.max(PROMPT_H_MIN, Math.min(PROMPT_H_MAX, n.promptH || VID_PROMPT_H)));
  const alturaVideo = (n) => {
    const res = n.resultados || [], linhas = res.length > 1 ? Math.ceil(res.length / 3) : 0;
    return PAD_BOX + promptAltVideo(n) + 10 + 8 + VID_CFG_H + VID_CHK_H * 2 + (res.length ? altClipe(n) + 8 : 0) + (linhas ? VID_GAL_TOPO + linhas * (VID_TH + 8) : 0) + VID_BTN_H;
  };
  const corpoVideo = (n) => {
    const c = cfgVideo(n), res = n.resultados || [];
    const espera = board.pedidoVideo?.status === "aguardando" && board.pedidoVideo.no === n.id;
    const opc = (lista, atual) => lista.map((v) => `<option value="${v}" ${String(atual) === String(v) ? "selected" : ""}>${v}</option>`).join("");
    const opcPar = (lista, atual) => lista.map(([v, nome]) => `<option value="${v}" ${atual === v ? "selected" : ""}>${nome}</option>`).join("");
    const pode = temEntrada(n.id) || (n.prompt || "").trim();
    return `<textarea class="dn-ia-prompt dn-vid-prompt" data-ia-prompt="${n.id}" rows="4" style="height:${promptAltVideo(n)}px" placeholder="Descreva o vídeo: ação, cena, câmera… As imagens, vídeos e textos ligados na entrada entram como referência.">${esc(n.prompt || "")}</textarea>
      <div class="dn-prompt-alca" data-prompt-alt="${n.id}" title="Arraste para aumentar ou diminuir a caixa de texto"><i></i></div>
      <div class="dn-ia-cfg">
        <label>Proporção<select data-ia-cfg="proporcao" data-no="${n.id}">${opc(Object.keys(PROPORCOES), c.proporcao)}</select></label>
        <label>Duração${c.duracaoLivre
          ? `<span class="dn-dur-livre"><input type="number" min="1" max="60" step="1" value="${c.duracao}" data-ia-cfg="duracao" data-no="${n.id}" title="Duração em segundos (o Claude ajusta ao que o modelo aceitar e avisa)"/><span>s</span><button type="button" data-dur-lista="${n.id}" title="Voltar às opções">▾</button></span>`
          : `<select data-ia-cfg="duracao" data-no="${n.id}">${(() => {
            const refs = videosNaEntrada(n), ref = c.duracaoRef && refs.find((v) => v.id === c.duracaoRef);
            const lista = [...new Set([...VIDEO_DURACOES, ...(ref ? [] : [c.duracao])])].sort((a, b) => a - b);
            return lista.map((v) => `<option value="${v}" ${!ref && +c.duracao === v ? "selected" : ""}>${v} s</option>`).join("")
              + `<option value="outro">Outro valor…</option>`
              + (refs.length ? `<optgroup label="Igual a uma referência">${refs.map((v) => `<option value="ref:${v.id}" ${ref?.id === v.id ? "selected" : ""}>${esc(v.titulo)} (${mmss(v.dur)})</option>`).join("")}</optgroup>` : "");
          })()}</select>`}</label>
        <label>Modelo<select data-ia-cfg="modelo" data-no="${n.id}" title="Automático: o Claude escolhe o modelo pelo pedido">${opcPar(VIDEO_MODELOS, c.modelo)}</select></label>
        <label>Qualidade<select data-ia-cfg="qualidade" data-no="${n.id}" title="Rascunho para testar o prompt; Alta para a versão final">${opcPar(IA_QUALIDADES, c.qualidade)}</select></label>
      </div>
      <label class="dn-ia-chk"><input type="checkbox" data-ia-cfg="comSom" data-no="${n.id}" ${c.comSom ? "checked" : ""}/> Com áudio/som do próprio modelo</label>
      <label class="dn-ia-chk"><input type="checkbox" data-ia-cfg="perguntarCusto" data-no="${n.id}" ${c.perguntarCusto ? "checked" : ""}/> O Claude pergunta o custo antes de gerar</label>
      ${(() => { const r = clipeVisto(n); if (!r) return ""; const usado = n.escolhida === r.rel;
        return `<div class="dn-uma dn-vid dn-vid-ia${usado ? " on" : ""}" style="height:${altClipe(n)}px" data-ver-video="${esc(r.rel)}" title="Clique para abrir em tamanho grande">
          <video src="${midia(r.rel)}#t=0.1" muted playsinline preload="metadata"></video><div class="scrub"><i></i></div><span class="scrub-t"></span>
          <span class="dn-vid-info">${ic("play")}${r.duracao ? mmss(r.duracao) : ""}${r.w ? ` · ${r.w}×${r.h}` : ""}</span>
          <button type="button" class="dn-vid-usar${usado ? " on" : ""}" data-ia-pick="${n.id}" data-rel="${esc(r.rel)}" title="${usado ? "Este clipe sai pelo soquete como referência. Clique para deixar de usar" : "Usar este clipe como referência dos próximos nós"}">${usado ? ic("ok") + " Usado" : "Usar"}</button></div>`; })()}
      ${res.length > 1 ? `<div class="dn-ia-gal-t">${res.length} clipes · clique para ver</div>
        <div class="dn-ia-gal">${res.map((r) => `<div class="dn-ia-th${n.escolhida === r.rel ? " on" : ""}${clipeVisto(n)?.rel === r.rel ? " vendo" : ""}" data-video-ver-no="${n.id}" data-rel="${esc(r.rel)}" title="${esc((r.modelo ? r.modelo + " · " : "") + (r.duracao ? r.duracao + "s · " : "") + (r.custo ? r.custo + " créditos" : ""))}">
          <video src="${midia(r.rel)}#t=0.1" muted preload="metadata"></video><div class="scrub"><i></i></div><button type="button" class="dn-ia-ver" data-ver-video="${esc(r.rel)}" title="Abrir em tamanho grande">⤢</button>${n.escolhida === r.rel ? `<span class="dn-ia-usada">usado</span>` : ""}</div>`).join("")}</div>` : ""}
      ${espera ? `<button type="button" class="dn-gerar" data-video-cancelar="${n.id}" title="Parar de esperar (o Claude pode já estar gerando)">Aguardando o ${nomeMotor()}… · cancelar</button>`
        : `<button type="button" class="dn-gerar" data-video-gerar="${n.id}" ${pode ? "" : "disabled title='Escreva o prompt ou ligue um nó de texto, imagem ou vídeo'"}>${rot("claude", res.length ? "Gerar mais" : "Gerar")}</button>`}`;
  };

  // ---------------- HTML de cada nó (título FORA do box, box só com conteúdo — estilo board de nós)
  const noHtml = (n) => {
    const corTipo = corDoNo(n.tipo);     // cor do TIPO do nó (fica no ícone, nunca muda)
    const cor = n.cor || corTipo;        // cor do BOX (o editor pode trocar pela barra inferior)
    const icone = n.tipo === "ia" ? "faisca" : n.tipo === "personagem" ? "pessoa" : n.tipo === "video" ? "filme" : n.tipo === "texto" ? "texto" : n.tipo === "nota" ? "nota" : n.tipo === "titulo" ? "titulo" : n.tipo === "corrido" ? "corrido" : n.tipo === "referencia" ? "imagem" : n.tipo === "refvideo" ? "play" : n.tipo === "saidaUnica" ? "saida1" : "saidaN";
    const titulo = `<div class="dn-titulo" data-head>
      <span class="dn-tico">${ic(icone)}</span><span class="dn-tnome">${esc(n.titulo || "")}</span>
    </div>`;
    // Nó de saída em que o Claude está trabalhando agora (pedido aguardando): borda roxa + chip
    const emEdicao = ((n.tipo === "saida" || n.tipo === "saidaUnica") && board.pedido?.status === "aguardando" && board.pedido.no === n.id)
      || (ehIA(n) && board.pedidoIA?.status === "aguardando" && board.pedidoIA.no === n.id)
      || (n.tipo === "video" && board.pedidoVideo?.status === "aguardando" && board.pedidoVideo.no === n.id);
    const chipClaude = emEdicao ? `<div class="dn-claude-chip">${ic("claude")}<span>${nomeMotor()} editando</span></div>` : "";
    let corpo = "";
    if (ehIA(n)) corpo = corpoIA(n);
    else if (n.tipo === "video") corpo = corpoVideo(n);
    else if (n.tipo === "referencia" && n.arquivo?.falta) corpo = corpoFalta(n, n.arquivo, false);
    else if (n.tipo === "refvideo" && n.arquivo?.falta) corpo = corpoFalta(n, n.arquivo, true);
    else if (n.tipo === "referencia") {
      corpo = n.arquivo
        ? `<div class="dn-uma" data-ver="${esc(n.arquivo.rel)}" data-rem="${esc(n.arquivo.rel)}" data-no="${n.id}" title="Clique para abrir · botão direito para remover"><img src="${midia(n.arquivo.rel)}" alt="" />${svgRabiscoMini(n.rabisco)}</div>`
        : `<div class="dn-vazio" data-abrir="${n.id}">${ic("imagem")}<span>Clique para escolher<br/>uma imagem</span></div>`;
      // o servidor guarda w/h junto do arquivo; se faltar (board antigo), mede ao carregar e redesenha
      if (n.arquivo && !n.arquivo.w) medirDepois.push(n);
    } else if (n.tipo === "refvideo") {
      // Vídeo de referência: toca mudo ao passar o mouse; clique abre grande; botão direito remove
      const a = n.arquivo;
      corpo = a
        ? `<div class="dn-uma dn-vid" data-ver-video="${esc(a.previa || a.rel)}" data-rem="${esc(a.rel)}" data-no="${n.id}" title="Clique para abrir · botão direito para remover"><video src="${midia(a.previa || a.rel)}#t=0.1" muted playsinline preload="metadata"></video><div class="scrub"><i></i></div><span class="scrub-t"></span><span class="dn-vid-info">${ic("play")}${a.duracao ? `${Math.floor(a.duracao / 60)}:${String(Math.round(a.duracao % 60)).padStart(2, "0")}` : ""}${a.w ? ` · ${a.w}×${a.h}` : ""}</span></div>`
        : `<div class="dn-vazio" data-abrir-video="${n.id}">${ic("play")}<span>Clique para escolher<br/>um vídeo</span></div>`;
    } else if (n.tipo === "titulo") {
      // Só o texto (formatação e cor ficam na barra inferior). Visível sempre; arrasta pelo corpo, redimensiona no canto.
      corpo = `<div class="dn-rico dn-rico-titulo" contenteditable="true" data-texto="${n.id}" data-vazio="Título…" style="font-size:${Math.round((n.w || 480) / 480 * 32)}px">${n.html || ""}</div>
        <div class="dn-resize" data-resize="${n.id}" title="Arraste para mudar o tamanho"></div>`;
    } else if (n.tipo === "corrido") {
      // Texto corrido: mesmo editor do texto/nota, mas sem box (fica como o título — ver classes dn-corridoNo).
      corpo = `<div class="dn-rico" contenteditable="true" data-texto="${n.id}" data-vazio="Texto corrido…">${n.html || ""}</div>
        <div class="dn-resize" data-resize="${n.id}" title="Arraste para mudar a largura"></div>`;
    } else if (n.tipo === "texto" || n.tipo === "nota") {
      // Formatação e cor ficam na barra inferior (aparece ao selecionar o nó ou ao editar o texto).
      corpo = `<div class="dn-rico" contenteditable="true" data-texto="${n.id}" data-vazio="Escreva aqui: tema, mensagem, estilo, chamadas…">${n.html || ""}</div>
        <div class="dn-resize" data-resize="${n.id}" title="Arraste para mudar a largura"></div>`;
    } else if (n.tipo === "saidaUnica") {
      corpo = `${painelCfg(n)}
        <div class="dn-saida1-img" style="aspect-ratio:${(PROPORCOES[cfgDe(n).proporcao] || [1, 1]).join("/")}"${n.arquivo ? ` data-ver="${esc(n.arquivo)}" title="Clique para abrir"` : ""}>${n.arquivo
          ? `<img src="${midia(n.arquivo)}" alt="" />${svgRabiscoMini(n.rabisco)}`
          : `<div class="dn-slot-vazio">aguardando o ${nomeMotor()}</div>`}</div>
        <button class="dn-gerar" data-gerar="${n.id}" ${temEntrada(n.id) ? "" : "disabled title='Ligue pelo menos um nó de texto ou imagem'"}>${rot("claude", "Gerar")}</button>`;
    } else if (n.tipo === "saida") {
      const slots = n.slots || [];
      // Cada slot é uma saída individual: tem entrada e saída próprias (soquetes desenhados no SVG).
      corpo = `${painelCfg(n)}
        <div class="dn-slots-top"><span class="mute">${slots.length} slide(s) · sequência</span><span style="flex:1"></span>
          <button class="dn-mini" data-slot-mais="${n.id}" title="Adicionar slide">+</button>
          <button class="dn-mini" data-slot-menos="${n.id}" title="Remover último slide" ${slots.length <= 1 ? "disabled" : ""}>−</button></div>
        <div class="dn-slots">${slots.map((s, i) => { const t = slotTam(n);
          return `<div class="dn-slot" style="height:${t.a}px;width:${t.l}px"${s.arquivo ? ` data-ver="${esc(s.arquivo)}" title="Clique para abrir"` : ""}>
            <span class="dn-slot-i">${i + 1}</span>
            <div class="dn-slot-area">${s.arquivo ? `<img src="${midia(s.arquivo)}" alt="" />${svgRabiscoMini(s.rabisco)}` : `<span class="dn-slot-vazio">aguardando</span>`}</div>
          </div>`; }).join("")}</div>
        <button class="dn-gerar" data-gerar="${n.id}" ${temEntrada(n.id) ? "" : "disabled title='Ligue pelo menos um nó de texto ou imagem'"}>${rot("claude", "Gerar sequência")}</button>`;
    }
    const classes = ["dn-wrap"];
    if (n.tipo === "titulo") classes.push("dn-tituloNo");
    if (n.tipo === "corrido") classes.push("dn-corridoNo");
    if (emEdicao) classes.push("claude-ed-no");
    if (n.cor) classes.push("dn-colorido"); // box tingido com a cor escolhida (ícone mantém a cor do tipo)
    if ((n.tipo === "texto" || n.tipo === "nota") && n.hMin) classes.push("dn-fixo"); // altura travada pelo arraste
    // o box do título NÃO pode se chamar "dn-titulo": colide com a classe do cabeçalho e some junto
    const boxClasse = "dn dn-" + (n.tipo === "titulo" ? "tbox" : n.tipo);
    return `<div class="${classes.join(" ")}" style="--dn-cor:${cor};--dn-ico:${corTipo}">${chipClaude}${titulo}<div class="${boxClasse}">${corpo}</div></div>`;
  };

  // ---------------- desenho do board
  // Repinta só as ligações (usado quando o box de texto cresce, para não recriar os nós)
  // O traço visível fica ATRÁS dos nós (d-ligacoes, antes de d-nos): o fio passa por baixo da caixa de qualquer nó, novo ou
  // arrastado, e só aparece até a bolinha, que fica no <g> do nó. A área de clique (bem mais larga, pra facilitar o
  // "clique para desligar") também fica atrás dos nós (d-lig-hits): senão, nos trechos onde um fio passa sobre uma caixa ou bolinha, ela "roubaria" o clique
  // que deveria arrastar o nó ou começar uma ligação nova.
  const desenharLigacoesESoquetes = () => {
    const vis = [], visSlot = [], hits = [];
    (board.ligacoes || []).forEach((l, i) => {
      const a = noDe(l.de), b = noDe(l.para);
      if (!a || !b) return;
      const p1 = pontoSaida(l.de), p2 = pontoEntrada(l.para);
      const cx = Math.max(70, Math.abs(p2.x - p1.x) / 2);
      const d = `M ${p1.x},${p1.y} C ${p1.x + cx},${p1.y} ${p2.x - cx},${p2.y} ${p2.x},${p2.y}`;
      // exceção: fio ligado a um SLOT (id "no#slot") passa pela frente do nó, até a bolinha do slot, que fica dentro da caixa
      ((String(l.de).includes("#") || String(l.para).includes("#")) ? visSlot : vis).push(`<g class="d-lig" data-lig="${i}"><path d="${d}" fill="none" stroke="${corDoNo(a.tipo)}" stroke-width="2" stroke-linecap="round" opacity=".9"/></g>`);
      hits.push(`<g class="d-lig-hitg" data-lig="${i}"><path d="${d}" fill="none" stroke="transparent" stroke-width="16" class="d-lig-hit" style="cursor:pointer"><title>Clique para desligar</title></path></g>`);
    });
    gLig.innerHTML = vis.join(""); gLigSlot.innerHTML = visSlot.join(""); gLigHits.innerHTML = hits.join("");
  };
  // Soquetes de um nó: ficam no mesmo <g> do box, para a ordem de empilhamento ser por NÓ.
  // Assim o nó de cima cobre também as bolinhas dos de baixo, durante e depois do arraste.
  const soqDoNo = (n) => {
    if (ehSolto(n)) return ""; // nota e título são soltos: não ligam em nada
    // Saída N: par do nó INTEIRO (fora, vale para a sequência toda) + um par por slot (dentro do box).
    if (n.tipo === "saida") return parSoquete(n.id, n.tipo) + (n.slots || []).map((s) => parSoquete(`${n.id}#${s.id}`, n.tipo, 5, false)).join("");
    return parSoquete(n.id, n.tipo);
  };

  // ---------------- grupos e quadros
  const grupoDe = (nid) => (board.grupos || []).find((g) => g.nos.includes(nid));
  // Ao mover um nó agrupado, todos do grupo vão junto.
  const parceirosDe = (nid) => { const g = grupoDe(nid); return g ? g.nos.filter((x) => board.nos.some((n) => n.id === x)) : [nid]; };
  const caixaDe = (ids, folga = 0) => {
    const ns = board.nos.filter((n) => ids.includes(n.id)); if (!ns.length) return null;
    return {
      x: Math.min(...ns.map((n) => n.x)) - folga, y: Math.min(...ns.map((n) => n.y)) - folga,
      x2: Math.max(...ns.map((n) => n.x + noLarg(n))) + folga, y2: Math.max(...ns.map((n) => n.y + noAlt(n))) + folga,
    };
  };
  const QUADRO_TOPO = 34; // faixa do título do quadro
  const desenharQuadros = () => {
    gQuadros.innerHTML = (board.grupos || []).filter((g) => g.tipo === "quadro").map((g) => {
      const c = caixaDe(g.nos, 26); if (!c) return "";
      return `<g class="d-quadro" data-quadro="${g.id}">
        <rect x="${c.x}" y="${c.y - QUADRO_TOPO}" width="${c.x2 - c.x}" height="${c.y2 - c.y + QUADRO_TOPO}" rx="18"/>
        <foreignObject x="${c.x + 10}" y="${c.y - QUADRO_TOPO + 4}" width="${Math.max(80, c.x2 - c.x - 50)}" height="26">
          <div class="dq-tit" contenteditable="true" data-quadro-tit="${g.id}" data-vazio="Sem título">${esc(g.titulo || "")}</div>
        </foreignObject>
        <foreignObject x="${c.x2 - 34}" y="${c.y - QUADRO_TOPO + 4}" width="28" height="26">
          <button class="dq-x" data-quadro-x="${g.id}" title="Desfazer o quadro (os nós ficam)">${ic("fechar")}</button>
        </foreignObject>
      </g>`;
    }).join("");
  };

  let remedindo = 0; // trava contra laço entre medir o texto e redesenhar
  const desenhar = () => {
    medirDepois = [];
    { const dica = $("#d-vazio-dica"); if (dica) dica.hidden = board.nos.length > 0; } // dica do board vazio
    desenharQuadros();
    // Cada nó é um <g> com o box E os soquetes dele. Como o SVG empilha na ordem do documento,
    // o nó que vem depois cobre tudo do anterior — inclusive as bolinhas. O nó arrastado vai
    // para o fim da lista, então fica por cima durante e depois do arraste.
    // Os <video> dos nós são guardados e postos de volta no lugar dos novos (mesmo nó, mesmo arquivo): recriar a tag
    // a cada redesenho (arrastar chama isto a cada movimento) recarregava o vídeo e a prévia piscava em preto.
    const chaveVideos = (vs) => { const k = {}; return [...vs].map((v) => { const c = v.closest("foreignObject").dataset.id + "|" + v.getAttribute("src"); k[c] = (k[c] || 0) + 1; return [c + "|" + k[c], v]; }); };
    const videosAntes = new Map(chaveVideos(gNos.querySelectorAll("foreignObject[data-id] video")));
    // a rolagem da caixa de texto do Vídeo IA continua onde estava depois de redesenhar
    const rolagemAntes = new Map([...gNos.querySelectorAll(".dn-vid-prompt")].filter((t) => t.scrollTop).map((t) => [t.dataset.iaPrompt, t.scrollTop]));
    gNos.innerHTML = (board.nos || []).map((n) =>
      `<g class="d-no${selecao.has(n.id) ? " sel" : ""}${n.id === novoDestaque ? " novo" : ""}">
        ${selecao.has(n.id) ? `<rect class="d-sel-halo" x="${n.x - 5}" y="${n.y - 5}" width="${noLarg(n) + 10}" height="${noAlt(n) + 10}" rx="19"/>` : ""}
        <foreignObject x="${n.x}" y="${n.y}" width="${noLarg(n)}" height="${noAlt(n)}" data-id="${n.id}">${noHtml(n)}</foreignObject>
        ${soqDoNo(n)}
      </g>`).join("");
    for (const [id, top] of rolagemAntes) { const t = gNos.querySelector(`.dn-vid-prompt[data-ia-prompt="${id}"]`); if (t) t.scrollTop = top; }
    if (videosAntes.size) for (const [c, v] of chaveVideos(gNos.querySelectorAll("foreignObject[data-id] video"))) {
      const velho = videosAntes.get(c);
      if (velho && velho !== v) v.replaceWith(velho);
    }
    desenharLigacoesESoquetes();
    pintarHist(); pintarSelecao();
    // nós de texto: mede o conteúdo e cresce o box para nunca precisar de rolagem.
    // Nós com altura travada pelo arraste (hMin) não entram: lá o box de escrita preenche e rola sozinho.
    let mudouTexto = false;
    for (const el of svg.querySelectorAll(".dn-rico")) {
      const n = board.nos.find((x) => x.id === el.dataset.texto); if (!n || (n.hMin && n.tipo !== "corrido")) continue;
      const h = Math.max(44, el.scrollHeight);
      if (Math.abs((n.altTexto || 0) - h) > 3) { n.altTexto = h; mudouTexto = true; }
    }
    if (mudouTexto && remedindo < 3) { remedindo++; const r = desenhar(); remedindo = 0; return r; }
    remedindo = 0;
    // boards antigos: mede a imagem e redesenha uma vez com a proporção certa
    if (medirDepois.length) {
      const pendentes = medirDepois.slice(); medirDepois = [];
      let mudou = 0;
      Promise.all(pendentes.map((n) => new Promise((r) => {
        const im = new Image();
        im.onload = () => { n.arquivo.w = im.naturalWidth; n.arquivo.h = im.naturalHeight; mudou++; r(); };
        im.onerror = () => r();
        im.src = midia(n.arquivo.rel);
      }))).then(() => { if (mudou) { desenhar(); salvar(); } });
    }
  };

  // ---------------- alinhamento automático (como no Figma): ao arrastar perto de outro nó, encaixa e mostra a guia
  const TOLERANCIA = 9; // em pixels do board
  let guias = [];
  function encaixar(n) {
    guias = [];
    const larg = noLarg(n), alt = noAlt(n);
    // pontos de referência do nó arrastado: início, centro e fim, nos dois eixos
    const meusX = [["x", n.x], ["cx", n.x + larg / 2], ["x2", n.x + larg]];
    const meusY = [["y", n.y], ["cy", n.y + alt / 2], ["y2", n.y + alt]];
    let melhorX = null, melhorY = null;
    for (const o of board.nos) {
      if (o.id === n.id) continue;
      const ol = noLarg(o), oa = noAlt(o);
      const delesX = [o.x, o.x + ol / 2, o.x + ol], delesY = [o.y, o.y + oa / 2, o.y + oa];
      for (const [tipo, meu] of meusX) for (const dele of delesX) {
        const d = Math.abs(meu - dele);
        if (d <= TOLERANCIA && (!melhorX || d < melhorX.d)) melhorX = { d, tipo, pos: dele, o };
      }
      for (const [tipo, meu] of meusY) for (const dele of delesY) {
        const d = Math.abs(meu - dele);
        if (d <= TOLERANCIA && (!melhorY || d < melhorY.d)) melhorY = { d, tipo, pos: dele, o };
      }
    }
    if (melhorX) {
      n.x = melhorX.tipo === "x" ? melhorX.pos : melhorX.tipo === "cx" ? melhorX.pos - larg / 2 : melhorX.pos - larg;
      const o = melhorX.o;
      guias.push({ vert: true, p: melhorX.pos, a: Math.min(n.y, o.y) - 30, b: Math.max(n.y + alt, o.y + noAlt(o)) + 30 });
    }
    if (melhorY) {
      n.y = melhorY.tipo === "y" ? melhorY.pos : melhorY.tipo === "cy" ? melhorY.pos - alt / 2 : melhorY.pos - alt;
      const o = melhorY.o;
      guias.push({ vert: false, p: melhorY.pos, a: Math.min(n.x, o.x) - 30, b: Math.max(n.x + larg, o.x + noLarg(o)) + 30 });
    }
  }
  const pintarGuias = () => {
    gGuias.innerHTML = guias.map((g) => g.vert
      ? `<line class="d-guia" x1="${g.p}" y1="${g.a}" x2="${g.p}" y2="${g.b}"/>`
      : `<line class="d-guia" x1="${g.a}" y1="${g.p}" x2="${g.b}" y2="${g.p}"/>`).join("");
  };
  const limparGuias = () => { guias = []; gGuias.innerHTML = ""; };

  // ---------------- seleção de vários nós
  const pintarSelecao = () => {
    atualizarBarra();
    gNos.querySelectorAll(".d-no").forEach((g) => {
      const id = g.querySelector("foreignObject")?.dataset.id;
      g.classList.toggle("sel", selecao.has(id));
    });
  };
  const selecionar = (ids, somar) => {
    if (!somar) selecao = new Set();
    for (const id of ids) selecao.has(id) ? selecao.delete(id) : selecao.add(id);
    desenhar();
  };
  const limparSelecao = () => { if (!selecao.size) return; selecao = new Set(); desenhar(); };
  // Agrupar: alinha os nós numa coluna, espaçados por igual, e passa a movê-los juntos.
  const novoGrupoId = (pre) => { let i = 1; while ((board.grupos || []).some((g) => g.id === pre + i)) i++; return pre + i; };
  function agrupar(tipo) {
    const ids = [...selecao]; if (ids.length < 2) return toast("Selecione pelo menos dois nós");
    board.grupos = (board.grupos || []).filter((g) => !g.nos.every((x) => ids.includes(x)));
    const g = { id: novoGrupoId(tipo === "quadro" ? "q" : "g"), tipo, nos: ids, titulo: tipo === "quadro" ? "" : undefined };
    board.grupos.push(g);
    if (tipo === "grupo") alinharNos(ids);
    desenhar(); salvar(); marcar();
    toast(tipo === "quadro" ? "Quadro criado — clique no título para nomear" : `${ids.length} nós agrupados e alinhados`);
  }
  // alinha os nós do grupo lado a lado (mesma linha), na ordem da esquerda p/ a direita, com espaçamento igual
  function alinharNos(ids) {
    const ns = ids.map((id) => board.nos.find((n) => n.id === id)).filter(Boolean).sort((a, b) => a.x - b.x);
    if (!ns.length) return;
    const y = Math.min(...ns.map((n) => n.y));
    let x = ns[0].x;
    for (const n of ns) { n.x = x; n.y = y; x += noLarg(n) + 28; }
  }
  async function apagarSelecionados() {
    const ids = [...selecao]; if (!ids.length) return;
    if (!await confirmar(`Remover ${ids.length} nó(s)? Os arquivos ficam no disco.`)) return;
    board.nos = board.nos.filter((n) => !ids.includes(n.id));
    board.ligacoes = board.ligacoes.filter((l) => !ids.includes(String(l.de).split("#")[0]) && !ids.includes(String(l.para).split("#")[0]));
    board.grupos = (board.grupos || []).map((g) => ({ ...g, nos: g.nos.filter((x) => !ids.includes(x)) })).filter((g) => g.nos.length > 1);
    selecao = new Set(); desenhar(); salvar(); marcar();
  }

  // ---------------- pan, zoom, drag de nós e de ligações
  let drag = null;
  svg.addEventListener("mousedown", (e) => {
    // modo Deslizar: qualquer clique (mesmo sobre um nó) só desliza o canvas — nada de selecionar ou arrastar nó
    if (modo === "deslizar" && e.button === 0) {
      drag = { tipo: "pan", dx: e.clientX - view.x, dy: e.clientY - view.y };
      e.preventDefault(); return;
    }
    // arrastar de qualquer bolinha (entrada ou saída) começa uma ligação
    const sOut = e.target.closest("[data-soq-out]"), sIn = e.target.closest("[data-soq-in]");
    if (sOut || sIn) {
      drag = { tipo: "lig", deId: (sOut || sIn).dataset[sOut ? "soqOut" : "soqIn"], lado: sOut ? "out" : "in" };
      ghost.setAttribute("opacity", "1"); e.preventDefault(); return;
    }
    // nó Título/Texto corrido: sem box visível, então arrasta também pelo espaço em volta do texto
    // clique num botão do cabeçalho (ex.: × de remover) nunca inicia arraste, mesmo estando dentro do [data-head]
    const tno = e.target.closest(".dn-tituloNo, .dn-corridoNo");
    const head = e.target.closest("button, [data-resize]") ? null
      : e.target.closest("[data-head]") || (tno && !e.target.closest(".dn-rico") ? tno.querySelector("[data-head]") : null);
    if (head) {
      const fo = head.closest("foreignObject"), nid = fo.dataset.id, n = board.nos.find((x) => x.id === nid);
      // Ctrl/Shift no cabeçalho: entra ou sai da seleção, sem arrastar
      if (e.ctrlKey || e.metaKey || e.shiftKey) { selecionar([nid], true); e.preventDefault(); return; }
      // clicou num nó fora da seleção: a seleção passa a valer só ele (Delete já funciona, mesmo sem arrastar);
      // clicar num nó já selecionado mantém o grupo inteiro, pra arrastar todos juntos
      if (!selecao.has(nid)) selecao = new Set([nid]);
      // arrasta o nó (e os parceiros de grupo, e os demais selecionados) juntos
      const juntos = [...new Set([...selecao, ...parceirosDe(nid)])].filter((id) => board.nos.some((x) => x.id === id));
      const outros = juntos.filter((id) => id !== nid);
      // o nó arrastado vai para o fim da lista: no SVG, quem vem depois fica por cima
      board.nos = [...board.nos.filter((x) => x.id !== nid), n];
      drag = {
        tipo: "no", id: nid, dx: e.clientX - n.x * view.z - view.x, dy: e.clientY - n.y * view.z - view.y, moveu: false,
        juntos: outros.map((id) => { const o = board.nos.find((x) => x.id === id); return { id, ox: o.x - n.x, oy: o.y - n.y }; }),
      };
      desenhar();
      e.preventDefault(); return;
    }
    const hit = e.target.closest(".d-lig-hit");
    if (hit) { board.ligacoes.splice(+hit.closest(".d-lig-hitg").dataset.lig, 1); desenhar(); salvar(); marcar(); return; }
    // No vazio: botão do meio, Espaço ou Alt = arrastar a tela; botão esquerdo = retângulo de seleção
    if (e.target === svg || e.target.id === "d-bg") {
      if (e.button === 1 || espaco || e.altKey) { drag = { tipo: "pan", dx: e.clientX - view.x, dy: e.clientY - view.y }; e.preventDefault(); return; }
      if (e.button !== 0) return;
      const p = paraBoard(e.clientX, e.clientY);
      drag = { tipo: "marquee", x0: p.x, y0: p.y, somar: e.ctrlKey || e.metaKey || e.shiftKey };
      if (!drag.somar) limparSelecao();
      marquee.setAttribute("opacity", "1");
      e.preventDefault();
    }
  });
  // Clicar em qualquer lugar fora dos nós e das barras do board tira a seleção (antes só valia no vazio do canvas)
  ouvir(window, "mousedown", (e) => {
    if (!selecao.size || e.button !== 0 || drag) return;
    if (e.target.closest?.(".d-no, foreignObject, .d-selbar, .d-side, .d-pill, .d-topo, .d-topo-dir, .d-zoom, .d-menu, .d-visor, .modal, #toast, .cl-menu, .cl-sub, [role=dialog], [role=alertdialog], .d-soq-par, .d-lig-hitg")) return;
    limparSelecao();
  }, true);
  ouvir(window, "mousemove", (e) => {
    if (!drag) return;
    if (drag.tipo === "pan") { view.x = e.clientX - drag.dx; view.y = e.clientY - drag.dy; aplicarView(); }
    else if (drag.tipo === "no") {
      const n = board.nos.find((x) => x.id === drag.id); if (!n) return;
      n.x = (e.clientX - drag.dx - view.x) / view.z; n.y = (e.clientY - drag.dy - view.y) / view.z;
      if (!drag.juntos?.length) encaixar(n); // alinhamento automático só quando move um nó sozinho
      for (const j of drag.juntos || []) { const o = board.nos.find((x) => x.id === j.id); if (o) { o.x = n.x + j.ox; o.y = n.y + j.oy; } }
      drag.moveu = true; desenhar(); pintarGuias();
    } else if (drag.tipo === "marquee") {
      const p = paraBoard(e.clientX, e.clientY);
      const x = Math.min(drag.x0, p.x), y = Math.min(drag.y0, p.y), w = Math.abs(p.x - drag.x0), h = Math.abs(p.y - drag.y0);
      marquee.setAttribute("x", x); marquee.setAttribute("y", y);
      marquee.setAttribute("width", w); marquee.setAttribute("height", h);
      drag.caixa = { x, y, x2: x + w, y2: y + h };
    } else if (drag.tipo === "lig") {
      // drag.deId é o ALVO ("no" ou "no#slot"): as funções de ponto esperam esse identificador, não o objeto do nó
      const no = noDe(drag.deId); if (!no) return;
      const p1 = drag.lado === "out" ? pontoSaida(drag.deId) : pontoEntrada(drag.deId), mouse = paraBoard(e.clientX, e.clientY);
      // ímã: a um raio fixo em pixels de tela (constante em qualquer zoom), gruda no soquete compatível mais perto
      const seletor = drag.lado === "out" ? "[data-soq-in]" : "[data-soq-out]";
      const raio = 34 / view.z;
      let melhorEl = null, melhorAlvo = null, melhorP = null, melhorD = raio;
      gNos.querySelectorAll(seletor).forEach((el) => {
        const alvo = drag.lado === "out" ? el.dataset.soqIn : el.dataset.soqOut;
        if (!alvo || alvo === drag.deId) return;
        const p = drag.lado === "out" ? pontoEntrada(alvo) : pontoSaida(alvo);
        const d = Math.hypot(p.x - mouse.x, p.y - mouse.y);
        if (d < melhorD) { melhorD = d; melhorEl = el; melhorAlvo = alvo; melhorP = p; }
      });
      drag.imaAlvo = melhorAlvo;
      const p2 = melhorP || mouse, cx = Math.max(60, Math.abs(p2.x - p1.x) / 2), s = drag.lado === "out" ? 1 : -1;
      ghost.setAttribute("d", `M ${p1.x},${p1.y} C ${p1.x + cx * s},${p1.y} ${p2.x - cx * s},${p2.y} ${p2.x},${p2.y}`);
      ghost.setAttribute("stroke", corDoNo(no.tipo));
      gNos.querySelectorAll(".d-soq-par.ima").forEach((g) => g.classList.remove("ima"));
      melhorEl?.closest(".d-soq-par")?.classList.add("ima");
    } else if (drag.tipo === "side") {
      // a barra não pode sair do canvas: presa nos quatro lados
      const s = $("#d-side"), w = $("#d-wrap").getBoundingClientRect(), sr = s.getBoundingClientRect();
      const esq = document.body.classList.contains("sem-lateral") ? 8 : ($("#lateral")?.getBoundingClientRect().right || 0) + 14; // não entra embaixo da lateral
      const x = Math.min(Math.max(esq, e.clientX - drag.dx - w.left), w.width - sr.width - 8);
      const y = Math.min(Math.max(8, e.clientY - drag.dy - w.top), w.height - sr.height - 8);
      s.style.left = x + "px"; s.style.top = y + "px"; s.style.transform = "none"; s.style.setProperty("--d-side-x", x + "px");
    } else if (drag.tipo === "promptAlt") {
      const n = board.nos.find((x) => x.id === drag.id); if (!n) return;
      const h = Math.round(Math.max(PROMPT_H_MIN, Math.min(PROMPT_H_MAX, drag.h0 + (e.clientY - drag.y0) / view.z)));
      if (h !== n.promptH) { n.promptH = h; drag.mudou = true; desenhar(); }
    } else if (drag.tipo === "resize") {
      const n = board.nos.find((x) => x.id === drag.id); if (!n) return;
      if (n.tipo === "titulo") {
        // título: a largura do box manda no tamanho da letra (ver noHtml); a altura acompanha o texto
        n.w = Math.max(120, Math.min(1600, Math.round(drag.w0 + (e.clientX - drag.x0) / view.z)));
        n.hMin = 0;
      } else {
        // texto/nota: largura e altura livres; ao arrastar, a altura trava (hMin) e o box de escrita preenche
        n.w = Math.max(180, Math.min(1100, Math.round(drag.w0 + (e.clientX - drag.x0) / view.z)));
        // texto corrido não tem caixa: só a largura muda, a altura acompanha o texto
        n.hMin = n.tipo === "corrido" ? 0 : Math.max(90, Math.min(1600, Math.round(drag.h0 + (e.clientY - drag.y0) / view.z)));
      }
      drag.mudou = true; desenhar();
    }
  });
  ouvir(window, "mouseup", (e) => {
    if (!drag) return;
    if (drag.tipo === "no") { limparGuias(); if (drag.moveu) { salvar(); marcar(); } }
    else if (drag.tipo === "marquee") {
      marquee.setAttribute("opacity", "0");
      const c = drag.caixa;
      if (c && (c.x2 - c.x > 4 || c.y2 - c.y > 4)) {
        // pega todo nó que encosta no retângulo
        const dentro = board.nos.filter((n) => n.x < c.x2 && n.x + noLarg(n) > c.x && n.y < c.y2 && n.y + noAlt(n) > c.y).map((n) => n.id);
        if (dentro.length) selecionar(dentro, drag.somar); else pintarSelecao();
      }
    }
    else if (drag.tipo === "resize" || drag.tipo === "promptAlt") { if (drag.mudou) { salvar(); marcar(); } }
    else if (drag.tipo === "pan") salvarView();
    else if (drag.tipo === "side") { try { const s = $("#d-side"); localStorage.setItem("editclau.design.side", JSON.stringify({ left: s.style.left, top: s.style.top })); } catch {} }
    else if (drag.tipo === "lig") {
      ghost.setAttribute("opacity", "0");
      gNos.querySelectorAll(".d-soq-par.ima").forEach((g) => g.classList.remove("ima"));
      const sob = document.elementFromPoint(e.clientX, e.clientY);
      // arrastou da SAÍDA e soltou numa ENTRADA (ou o contrário): liga os dois — o ímã (drag.imaAlvo) vale mesmo
      // que o soquete esteja pequeno demais pra "acertar" exatamente (zoom afastado, nós pequenos)
      const alvoIn = drag.lado === "out" && drag.imaAlvo ? { dataset: { soqIn: drag.imaAlvo } } : sob?.closest("[data-soq-in]");
      const alvoOut = drag.lado === "in" && drag.imaAlvo ? { dataset: { soqOut: drag.imaAlvo } } : sob?.closest("[data-soq-out]");
      // Se o nó de onde partiu o arraste faz parte da seleção múltipla, os outros nós selecionados (que
      // tenham soquete) ligam junto nesse mesmo alvo — puxar um dos vários já liga todos de uma vez.
      const baseId = String(drag.deId).split("#")[0];
      const comPartner = (id) => { const n = board.nos.find((x) => x.id === id); return n && !ehSolto(n); };
      const grupo = selecao.size > 1 && selecao.has(baseId) ? [...selecao].filter(comPartner) : [baseId];
      if (drag.lado === "out" && alvoIn) {
        const paraId = alvoIn.dataset.soqIn;
        let feitas = 0;
        for (const id of grupo) {
          const deId = id === baseId ? drag.deId : id; // o próprio nó arrastado usa o soquete exato (pode ser slot)
          if (deId === paraId || board.ligacoes.some((l) => l.de === deId && l.para === paraId)) continue;
          board.ligacoes.push({ de: deId, para: paraId }); feitas++;
        }
        if (feitas) { desenhar(); salvar(); marcar(); if (feitas > 1) toast(`${feitas} nós ligados`); }
      } else if (drag.lado === "in" && alvoOut) {
        const deId = alvoOut.dataset.soqOut;
        let feitas = 0;
        for (const id of grupo) {
          const paraId = id === baseId ? drag.deId : id;
          if (deId === paraId || board.ligacoes.some((l) => l.de === deId && l.para === paraId)) continue;
          board.ligacoes.push({ de: deId, para: paraId }); feitas++;
        }
        if (feitas) { desenhar(); salvar(); marcar(); if (feitas > 1) toast(`${feitas} nós ligados`); }
      } else if (!alvoIn && !alvoOut) {
        // soltou no vazio: menu para criar um nó novo já ligado
        menuNovoNo(e.clientX, e.clientY, drag.deId, drag.lado);
      }
    }
    drag = null;
  });
  // destaca o traço visível (que está noutro grupo, na frente dos nós) ao passar o mouse na área de clique
  gLigHits.addEventListener("mouseover", (e) => { const g = e.target.closest(".d-lig-hitg"); if (g) svg.querySelector(`.d-lig[data-lig="${g.dataset.lig}"]`)?.classList.add("ativo"); });
  gLigHits.addEventListener("mouseout", (e) => { const g = e.target.closest(".d-lig-hitg"); if (g) svg.querySelector(`.d-lig[data-lig="${g.dataset.lig}"]`)?.classList.remove("ativo"); });

  // Menu que aparece ao soltar uma ligação no vazio: cria o nó escolhido já ligado.
  let menuAberto = null;
  const fecharMenu = () => { menuAberto?.remove(); menuAberto = null; };
  function menuNovoNo(clientX, clientY, origemId, lado) {
    fecharMenu();
    const pos = paraBoard(clientX, clientY);
    const wrap = $("#d-wrap"), wr = wrap.getBoundingClientRect();
    const m = document.createElement("div"); m.className = "d-menu";
    m.style.left = Math.min(clientX - wr.left, wr.width - 170) + "px";
    m.style.top = Math.min(clientY - wr.top, wr.height - 250) + "px";
    m.innerHTML = `<div class="d-menu-tit">${origemId ? "Criar e ligar" : "Inserir nó"}</div>
      <button data-novo="referencia">${ic("imagem")}<span>Imagem</span></button>
      <button data-novo="texto">${ic("texto")}<span>Texto</span></button>
      <button data-novo="personagem">${ic("pessoa")}<span>Personagem</span></button>
      <button data-novo="ia">${ic("faisca")}<span>Imagem IA</span></button>
      <button data-novo="refvideo">${ic("play")}<span>Vídeo</span></button>
      <button data-novo="video">${ic("filme")}<span>Vídeo IA</span></button>
      <button data-novo="saidaUnica">${ic("saida1")}<span>Saída única</span></button>
      <button data-novo="saida">${ic("saidaN")}<span>Carrossel</span></button>${origemId ? "" : `
      <button data-novo="titulo">${ic("titulo")}<span>Título</span></button>
      <button data-novo="corrido">${ic("corrido")}<span>Texto corrido</span></button>
      <button data-novo="nota">${ic("nota")}<span>Nota</span></button>`}`;
    wrap.appendChild(m); menuAberto = m;
    m.style.top = Math.max(8, Math.min(clientY - wr.top, wr.height - m.offsetHeight - 8)) + "px";
    m.onclick = (ev) => {
      const b = ev.target.closest("[data-novo]"); if (!b) return;
      const tipo = b.dataset.novo;
      // ao puxar da entrada, o nó novo nasce à esquerda; da saída, à direita
      const nid = criarNo(tipo, lado === "in" ? pos.x - 240 : pos.x, origemId ? pos.y - 60 : pos.y);
      if (!origemId) { fecharMenu(); desenhar(); salvar(); marcar(); return; } // inserido pelo botão direito: sem ligação
      if (lado === "out") board.ligacoes.push({ de: origemId, para: nid });
      else board.ligacoes.push({ de: nid, para: origemId });
      fecharMenu(); desenhar(); salvar(); marcar();
    };
    setTimeout(() => document.addEventListener("mousedown", function fora(ev) {
      if (menuAberto && !menuAberto.contains(ev.target)) { fecharMenu(); document.removeEventListener("mousedown", fora); }
    }), 0);
  }
  // botão direito no quadro vazio: inserir um nó ali (sobre nó ou ligação, nada muda)
  svg.addEventListener("contextmenu", (e) => {
    if (e.target.closest(".d-no, .d-lig-hitg, .d-soq-par, foreignObject")) return;
    e.preventDefault();
    menuNovoNo(e.clientX, e.clientY);
  });
  // zoom centrado num ponto da tela (mx, my em pixels do viewport do svg); mult > 1 aproxima, < 1 afasta
  function zoomPara(mult, mx, my) {
    const z0 = view.z, z = Math.max(0.02, Math.min(2, z0 * mult));
    view.x = mx - ((mx - view.x) / z0) * z; view.y = my - ((my - view.y) / z0) * z; view.z = z;
    aplicarView(); salvarView();
  }
  // mesmo centro da tela usado pelos botões de zoom (canto inferior direito)
  const centroTela = () => { const r = svg.getBoundingClientRect(); return [r.width / 2, r.height / 2]; };
  // pinça do touchpad: chega como roda com Ctrl e valores quebrados (a roda do mouse com Ctrl vem em passos inteiros)
  const ehPinca = (e) => (e.ctrlKey || e.metaKey) && !Number.isInteger(e.deltaY);
  svg.addEventListener("wheel", (e) => {
    e.preventDefault();
    const caixa = e.target.closest?.(".dn-vid-prompt");
    if (caixa && !e.ctrlKey && !e.metaKey && caixa.scrollHeight > caixa.clientHeight + 1) {
      caixa.scrollTop += e.deltaMode === 1 ? e.deltaY * 18 : e.deltaMode === 2 ? e.deltaY * caixa.clientHeight : e.deltaY;
      return;
    }
    const rect = svg.getBoundingClientRect(), mx = e.clientX - rect.left, my = e.clientY - rect.top;
    if (ehPinca(e)) {
      // pinça do touchpad: zoom suave e proporcional ao gesto
      zoomPara(Math.exp(-Math.max(-30, Math.min(30, e.deltaY)) * 0.01), mx, my);
    } else if (e.deltaX === 0 && (e.deltaMode !== 0 || Math.abs(e.deltaY) >= 50 || (e.wheelDeltaY && e.wheelDeltaY % 120 === 0))) {
      // roda do mouse (passo grande, sem deltaX; no Windows com escala o deltaY vem fracionado, ex. 133,33):
      // zoom em degraus nos dois modos (Seleção e Deslizar)
      zoomPara(e.deltaY < 0 ? 1.1 : 0.9, mx, my);
    } else {
      // dois dedos no touchpad: desliza o canvas
      view.x -= e.deltaX; view.y -= e.deltaY; aplicarView(); salvarView();
    }
  }, { passive: false });
  $("#b-zoom-mais").onclick = () => zoomPara(1.2, ...centroTela());
  $("#b-zoom-menos").onclick = () => zoomPara(1 / 1.2, ...centroTela());

  // ---------------- cliques
  let noAlvo = null;
  const novoId = (pre) => { let n = 1; while (board.nos.some((x) => x.id === pre + n)) n++; return pre + n; };
  // Nós novos nascem no centro da tela; se já houver um ali, desloca em cascata para não empilhar.
  // Perto do centro da tela, sem nascer em cima de um nó que já existe — usa o tamanho REAL dos nós existentes
  // (noLarg/noAlt, não um raio fixo): caixas grandes como Imagem IA/Vídeo IA/Saída precisam de mais do que 40px.
  const posicaoNovo = (tipo) => {
    const r = svg.getBoundingClientRect();
    const LARG_TIPO = { ia: 340, personagem: 340, video: 340, saida: 320, saidaUnica: 280 };
    const larg = LARG_TIPO[tipo] || 280, alt = 320, marg = 24;
    let p = paraBoard(r.left + r.width / 2 - larg / 2, r.top + r.height / 2 - alt / 2);
    const bate = (x, y) => board.nos.some((n) => x < n.x + noLarg(n) + marg && x + larg + marg > n.x && y < n.y + noAlt(n) + marg && y + alt + marg > n.y);
    for (let i = 0; i < 30 && bate(p.x, p.y); i++) p = { x: p.x + 48, y: p.y + 48 };
    return p;
  };
  // Cria um nó do tipo pedido na posição dada e devolve o id (usado pela barra lateral e pelo menu de ligação).
  // Numera o nó dentro do seu tipo: "Texto 1", "Texto 2", "Referência 1"…
  const proximoNumero = (tipos, rotulo) => {
    const usados = board.nos.filter((n) => tipos.includes(n.tipo))
      .map((n) => { const m = new RegExp("^" + rotulo + "\\s+(\\d+)$").exec(n.titulo || ""); return m ? +m[1] : 0; });
    let i = 1; while (usados.includes(i)) i++;
    return `${rotulo} ${i}`;
  };
  // acende o nó recém-criado por um instante, pra achar fácil onde ele nasceu no canvas (desliga sozinho)
  const marcarNovo = (nid) => {
    novoDestaque = nid;
    setTimeout(() => { if (novoDestaque === nid) { novoDestaque = null; desenhar(); } }, 1600);
    return nid;
  };
  function criarNo(tipo, x, y) {
    if (tipo === "ia" || tipo === "personagem") {
      const pers = tipo === "personagem", nid = novoId(pers ? "pers" : "ia");
      board.nos.push({ id: nid, tipo, x, y, titulo: proximoNumero([tipo], pers ? "Personagem" : "Imagem IA"), prompt: "", cfg: { proporcao: pers ? "1:1" : (board.formato || "1:1"), quantidade: 4, perguntarCusto: true, ...(pers ? { folha: true } : {}) }, resultados: [], escolhida: null });
      return marcarNovo(nid);
    }
    if (tipo === "video") {
      const nid = novoId("video");
      board.nos.push({ id: nid, tipo, x, y, titulo: proximoNumero(["video"], "Vídeo IA"), prompt: "", cfg: { proporcao: board.formato || "16:9", duracao: 6, modelo: "auto", qualidade: "padrao", comSom: true, perguntarCusto: true }, resultados: [], escolhida: null });
      return marcarNovo(nid);
    }
    if (tipo === "refvideo") {
      const nid = novoId("vref");
      board.nos.push({ id: nid, tipo, x, y, titulo: proximoNumero(["refvideo"], "Vídeo"), arquivo: null });
      return marcarNovo(nid);
    }
    const nid = tipo === "referencia" ? novoId("ref") : tipo === "texto" ? novoId("texto") : tipo === "titulo" ? novoId("titulo") : tipo === "corrido" ? novoId("corrido") : tipo === "nota" ? novoId("nota") : tipo === "saidaUnica" ? novoId("saidaU") : novoId("saida");
    if (tipo === "referencia") board.nos.push({ id: nid, tipo, x, y, titulo: proximoNumero(["referencia"], "Referência"), arquivo: null });
    else if (tipo === "texto") board.nos.push({ id: nid, tipo, x, y, titulo: proximoNumero(["texto"], "Texto"), html: "" });
    else if (tipo === "titulo") board.nos.push({ id: nid, tipo, x, y, titulo: proximoNumero(["titulo"], "Título"), html: "Título" });
    else if (tipo === "corrido") board.nos.push({ id: nid, tipo, x, y, titulo: proximoNumero(["corrido"], "Texto corrido"), html: "" });
    else if (tipo === "nota") board.nos.push({ id: nid, tipo, x, y, titulo: proximoNumero(["nota"], "Nota"), html: "" });
    else if (tipo === "saidaUnica") board.nos.push({ id: nid, tipo, x, y, titulo: proximoNumero(["saida", "saidaUnica"], "Saída"), arquivo: null });
    else board.nos.push({ id: nid, tipo: "saida", x, y, titulo: proximoNumero(["saida", "saidaUnica"], "Saída"), slots: [{ id: "s1", arquivo: null }] });
    return marcarNovo(nid);
  }

  // ---------------- barra inferior: formatação, cor e alinhamento
  // Mostra/esconde a barra e as opções de "vários nós". Chamada no desenho e ao entrar/sair de um campo de texto.
  function atualizarBarra() {
    const b = $("#d-selbar"); if (!b) return;
    const editando = !!document.activeElement?.closest?.(".dn-rico, .dn-rico-titulo");
    b.hidden = !(selecao.size >= 1 || editando);
    $("#d-selbar-n").textContent = selecao.size >= 1 ? (selecao.size === 1 ? "1 nó" : selecao.size + " nós") : "Texto";
    const multi = selecao.size >= 2;
    b.querySelectorAll("[data-multi]").forEach((el) => (el.hidden = !multi));
    // Desagrupar só aparece quando a seleção inclui um grupo
    const temGrupo = [...selecao].some((id) => { const g = grupoDe(id); return g && g.tipo === "grupo"; });
    b.querySelectorAll("[data-grupo]").forEach((el) => (el.hidden = !temGrupo));
    posicionarBarra();
  }
  // Um nó só: a barra fica em cima dele (embaixo, se não couber). Vários: no rodapé, como sempre.
  function posicionarBarra() {
    const b = $("#d-selbar"); if (!b || b.hidden) return;
    const fo = selecao.size > 1 ? null : selecao.size === 1 ? gNos.querySelector(`foreignObject[data-id="${[...selecao][0]}"]`) : document.activeElement?.closest?.("foreignObject");
    b.classList.toggle("no-no", !!fo);
    if (!fo) { b.style.left = b.style.top = ""; return; }
    const r = fo.getBoundingClientRect(), p = b.offsetParent.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight;
    const TOPO = 72, FOLGA = 14; // TOPO: abaixo dos botões do alto da tela
    let y = r.top - p.top - h - FOLGA;
    if (y < TOPO) y = r.bottom - p.top + FOLGA;
    // não entra embaixo da barra lateral do app nem do chat aberto (que fica por cima do board)
    const lat = document.body.classList.contains("sem-lateral") ? 0 : $("#lateral")?.getBoundingClientRect().right || 0;
    const chat = document.body.classList.contains("chat-aberto") ? $("#chat-painel")?.getBoundingClientRect().right || 0 : 0;
    const esq = Math.max(8, Math.max(lat, chat) + 14 - p.left);
    b.style.left = Math.max(esq, Math.min(p.width - w - 8, r.left - p.left + r.width / 2 - w / 2)) + "px";
    b.style.top = Math.max(TOPO, Math.min(p.height - h - 8, y)) + "px";
  }
  ouvir(window, "mousemove", () => { if (drag) posicionarBarra(); }); // a barra acompanha o nó arrastado
  // Campo de texto onde a formatação/cor vai cair: o focado agora, senão o último, senão o do único nó selecionado.
  const ricoAlvo = () => {
    const foc = document.activeElement?.closest?.(".dn-rico, .dn-rico-titulo");
    if (foc && svg.contains(foc)) return foc;
    if (ricoAtivo && svg.contains(ricoAtivo)) return ricoAtivo;
    if (selecao.size === 1) { const id = [...selecao][0]; return svg.querySelector(`foreignObject[data-id="${id}"] .dn-rico, foreignObject[data-id="${id}"] .dn-rico-titulo`); }
    return null;
  };
  function aplicarFmt(cmd) {
    const corpo = ricoAlvo(); if (!corpo) return toast("Clique no texto de um nó primeiro");
    corpo.focus();
    if (cmd === "removeFormat") {
      // execCommand("removeFormat") não desfaz listas nem blocos: limpa direto no DOM, virando texto puro.
      const sel = window.getSelection();
      const emLinhas = (txt) => txt.replace(/\n{2,}/g, "\n").split("\n").map((l) => `<div>${esc(l) || "<br>"}</div>`).join("");
      if (!sel.rangeCount || sel.isCollapsed || !corpo.contains(sel.anchorNode)) {
        corpo.innerHTML = emLinhas(corpo.innerText); // nada selecionado: limpa o texto inteiro
      } else {
        const r = sel.getRangeAt(0);
        const tmp = document.createElement("div");
        tmp.style.cssText = "position:fixed;left:-9999px;top:0;white-space:pre-wrap";
        tmp.appendChild(r.cloneContents());
        document.body.appendChild(tmp);
        const txt = tmp.innerText; tmp.remove();
        r.deleteContents();
        const frag = document.createDocumentFragment();
        txt.replace(/\n{2,}/g, "\n").split("\n").forEach((l, i) => { if (i) frag.appendChild(document.createElement("br")); frag.appendChild(document.createTextNode(l)); });
        r.insertNode(frag); sel.removeAllRanges();
      }
    } else document.execCommand(cmd, false, null);
    const n = board.nos.find((x) => x.id === corpo.dataset.texto);
    if (n) { n.html = corpo.innerHTML; salvar(); marcar(); }
    ajustarAlturaTexto(corpo); // cresce o box sem recriar o DOM (mantém o cursor e a seleção)
  }
  function aplicarCor(corVal) {
    const foc = document.activeElement?.closest?.(".dn-rico, .dn-rico-titulo");
    const corpo = (foc && svg.contains(foc)) ? foc : (ricoAtivo && svg.contains(ricoAtivo) ? ricoAtivo : null);
    const sel = window.getSelection();
    if (corpo && sel && sel.rangeCount && !sel.isCollapsed && corpo.contains(sel.anchorNode)) {
      corpo.focus();
      document.execCommand("foreColor", false, corVal);
      const n = board.nos.find((x) => x.id === corpo.dataset.texto);
      if (n) { n.html = corpo.innerHTML; salvar(); marcar(); }
      return;
    }
    if (!selecao.size) return toast("Selecione um texto para colorir, ou um nó para mudar a cor dele");
    for (const id of selecao) { const n = board.nos.find((x) => x.id === id); if (n) n.cor = corVal; }
    desenhar(); salvar(); marcar();
    toast(selecao.size > 1 ? "Cor dos nós trocada" : "Cor do nó trocada");
  }
  // volta o(s) nó(s) selecionado(s) à cor padrão do tipo (tira o n.cor)
  function corOriginal() {
    if (!selecao.size) return toast("Selecione um nó");
    let mudou = 0;
    for (const id of selecao) { const n = board.nos.find((x) => x.id === id); if (n && n.cor) { delete n.cor; mudou++; } }
    if (!mudou) return toast("Já está na cor original");
    desenhar(); salvar(); marcar();
    toast(mudou > 1 ? "Cores originais" : "Cor original");
  }
  // desfaz o grupo dos nós selecionados (os nós continuam no board)
  function desagrupar() {
    const alvo = new Set();
    for (const id of selecao) { const g = grupoDe(id); if (g && g.tipo === "grupo") alvo.add(g.id); }
    if (!alvo.size) return toast("Nenhum grupo selecionado");
    board.grupos = (board.grupos || []).filter((g) => !alvo.has(g.id));
    desenhar(); salvar(); marcar();
    toast(alvo.size > 1 ? "Grupos desfeitos" : "Grupo desfeito");
  }
  function alinharEixo(eixo) {
    const ns = [...selecao].map((id) => board.nos.find((n) => n.id === id)).filter(Boolean);
    if (ns.length < 2) return toast("Selecione pelo menos dois nós");
    if (eixo === "h") { const cy = ns.reduce((s, n) => s + n.y + noAlt(n) / 2, 0) / ns.length; ns.forEach((n) => (n.y = Math.round(cy - noAlt(n) / 2))); }
    else { const cx = ns.reduce((s, n) => s + n.x + noLarg(n) / 2, 0) / ns.length; ns.forEach((n) => (n.x = Math.round(cx - noLarg(n) / 2))); }
    desenhar(); salvar(); marcar();
    toast(eixo === "h" ? "Nós alinhados na horizontal" : "Nós alinhados na vertical");
  }
  // alinha pela borda (esquerda/direita/cima/baixo), em vez de centralizar
  function alinharBorda(lado) {
    const ns = [...selecao].map((id) => board.nos.find((n) => n.id === id)).filter(Boolean);
    if (ns.length < 2) return toast("Selecione pelo menos dois nós");
    if (lado === "esq") { const x = Math.min(...ns.map((n) => n.x)); ns.forEach((n) => (n.x = Math.round(x))); }
    else if (lado === "dir") { const x2 = Math.max(...ns.map((n) => n.x + noLarg(n))); ns.forEach((n) => (n.x = Math.round(x2 - noLarg(n)))); }
    else if (lado === "cima") { const y = Math.min(...ns.map((n) => n.y)); ns.forEach((n) => (n.y = Math.round(y))); }
    else { const y2 = Math.max(...ns.map((n) => n.y + noAlt(n))); ns.forEach((n) => (n.y = Math.round(y2 - noAlt(n)))); }
    desenhar(); salvar(); marcar();
    toast("Nós alinhados");
  }
  // espaça os nós igualmente num eixo, SEM tocar na posição deles no outro eixo (cada um fica na sua "linha"/"coluna")
  function distribuir(eixo) {
    const ns = [...selecao].map((id) => board.nos.find((n) => n.id === id)).filter(Boolean);
    if (ns.length < 3) return toast("Selecione pelo menos três nós");
    if (eixo === "h") {
      ns.sort((a, b) => a.x - b.x);
      const x0 = ns[0].x, x1 = Math.max(...ns.map((n) => n.x + noLarg(n))), somaLarg = ns.reduce((s, n) => s + noLarg(n), 0);
      const gap = (x1 - x0 - somaLarg) / (ns.length - 1);
      let x = x0; for (const n of ns) { n.x = Math.round(x); x += noLarg(n) + gap; }
    } else {
      ns.sort((a, b) => a.y - b.y);
      const y0 = ns[0].y, y1 = Math.max(...ns.map((n) => n.y + noAlt(n))), somaAlt = ns.reduce((s, n) => s + noAlt(n), 0);
      const gap = (y1 - y0 - somaAlt) / (ns.length - 1);
      let y = y0; for (const n of ns) { n.y = Math.round(y); y += noAlt(n) + gap; }
    }
    desenhar(); salvar(); marcar();
    toast(eixo === "h" ? "Espaçamento horizontal igual" : "Espaçamento vertical igual");
  }
  // guarda o campo de texto com foco e reflete isso na barra (a barra fica visível enquanto se edita texto)
  ouvir(app, "focusin", (e) => { const r = e.target.closest?.(".dn-rico, .dn-rico-titulo"); if (r) ricoAtivo = r; atualizarBarra(); });
  ouvir(app, "focusout", () => setTimeout(atualizarBarra, 0));

  ouvir(app, "click", async (e) => {
    const abrir = e.target.closest("[data-abrir]");
    if (abrir) { noAlvo = abrir.dataset.abrir; fileInput.value = ""; fileInput.click(); return; }
    const abrirV = e.target.closest("[data-abrir-video]");
    if (abrirV) { noAlvo = abrirV.dataset.abrirVideo; fileVideo.value = ""; fileVideo.click(); return; }
    const sm = e.target.closest("[data-slot-mais]");
    if (sm) {
      const n = board.nos.find((x) => x.id === sm.dataset.slotMais);
      let i = n.slots.length + 1; while (n.slots.some((s) => s.id === "s" + i)) i++;
      n.slots.push({ id: "s" + i, arquivo: null }); desenhar(); salvar(); marcar(); return;
    }
    const sl = e.target.closest("[data-slot-menos]");
    if (sl) {
      const n = board.nos.find((x) => x.id === sl.dataset.slotMenos);
      if (n.slots.length > 1) {
        const fora = n.id + "#" + n.slots.pop().id;
        board.ligacoes = board.ligacoes.filter((l) => l.de !== fora && l.para !== fora);
        desenhar(); salvar(); marcar();
      }
      return;
    }
    // arquivo que falta: o editor aponta onde ele está agora (janela do Windows abrindo na última pasta conhecida)
    const vinc = e.target.closest("[data-vincular]");
    if (vinc) {
      const n = board.nos.find((x) => x.id === vinc.dataset.vincular), a = n?.arquivo; if (!a) return;
      const video = n.tipo === "refvideo", ult = String(a.caminho || "").replace(/[\\/][^\\/]*$/, "");
      const filtro = video ? [["Vídeos", "*.mp4;*.mov;*.m4v;*.webm;*.mkv;*.avi;*.mxf;*.mts"]] : [["Imagens", "*.png;*.jpg;*.jpeg;*.webp;*.gif;*.svg;*.avif;*.bmp;*.tif;*.tiff"]];
      (async () => {
        let r; try { r = await api("/api/escolher-arquivo", { method: "POST", body: { titulo: `Onde está "${a.nome || a.rel.split("/").pop()}"?`, dir: ult, filtro } }); }
        catch (er) { toast("Não abriu a janela do Windows: " + er.message); return; }
        if (!r?.path) return;
        try {
          toast("Vinculando…");
          const j = await api(`/api/design/projects/${id}/vincular`, { method: "POST", body: { noId: n.id, rel: a.rel, caminho: r.path } });
          for (const d of j.board?.nos || []) { const l = board.nos.find((x) => x.id === d.id); if (l && (d.tipo === "referencia" || d.tipo === "refvideo")) l.arquivo = d.arquivo || null; }
          if (j.board?.atualizado) board.atualizado = j.board.atualizado;
          desenhar(); marcar();
          toast(j.outros ? `Vinculado · mais ${j.outros} arquivo${j.outros > 1 ? "s" : ""} que faltava${j.outros > 1 ? "m" : ""} estava${j.outros > 1 ? "m" : ""} na mesma pasta e ${j.outros > 1 ? "foram vinculados" : "foi vinculado"} junto` : "Arquivo vinculado");
        } catch (er) { toast(er.message); }
      })();
      return;
    }
    // nós de IA: usar uma variação, gerar, cancelar a espera
    const verNo = e.target.closest("[data-video-ver-no]");
    if (verNo && e.target.closest("[data-video-ver-no],[data-ver-video]") === verNo) {
      const n = board.nos.find((x) => x.id === verNo.dataset.videoVerNo);
      if (n) { n.vendo = verNo.dataset.rel; desenhar(); salvar(); }
      return;
    }
    const iaPick = e.target.closest("[data-ia-pick]");
    if (iaPick && e.target.closest("[data-ia-pick],[data-ver],[data-ver-video]") === iaPick) {
      const n = board.nos.find((x) => x.id === iaPick.dataset.iaPick);
      if (n) { n.escolhida = n.escolhida === iaPick.dataset.rel ? null : iaPick.dataset.rel; desenhar(); salvar(); marcar(); }
      return;
    }
    const iaGerar = e.target.closest("[data-ia-gerar]");
    if (iaGerar && !iaGerar.disabled) { gerarIA(iaGerar.dataset.iaGerar, iaGerar); return; }
    const iaCancelar = e.target.closest("[data-ia-cancelar]");
    if (iaCancelar) {
      clearInterval(pollIA); pollIA = 0;
      if (board.pedidoIA?.no === iaCancelar.dataset.iaCancelar) board.pedidoIA = { ...board.pedidoIA, status: "cancelado" }; window.vigiaCancelou?.();
      desenhar(); salvar(); marcar(); toast("Espera cancelada"); return;
    }
    // nó de Vídeo IA: gerar, cancelar a espera, abrir o clipe em tamanho grande
    const videoGerar = e.target.closest("[data-video-gerar]");
    if (videoGerar && !videoGerar.disabled) { gerarVideo(videoGerar.dataset.videoGerar, videoGerar); return; }
    const videoCancelar = e.target.closest("[data-video-cancelar]");
    if (videoCancelar) {
      clearInterval(pollVideo); pollVideo = 0;
      if (board.pedidoVideo?.no === videoCancelar.dataset.videoCancelar) board.pedidoVideo = { ...board.pedidoVideo, status: "cancelado" }; window.vigiaCancelou?.();
      desenhar(); salvar(); marcar(); toast("Espera cancelada"); return;
    }
    const durLista = e.target.closest("[data-dur-lista]");
    if (durLista) { const n = board.nos.find((x) => x.id === durLista.dataset.durLista); if (n) { n.cfg = { ...cfgVideo(n), duracaoLivre: false }; desenhar(); salvar(); marcar(); } return; }
    const verVideo = e.target.closest("[data-ver-video]");
    if (verVideo) { e.stopPropagation(); abrirVideoGerado(verVideo.dataset.verVideo); return; }
    const ger = e.target.closest("[data-gerar]");
    if (ger && !ger.disabled) { gerar(ger.dataset.gerar, ger); return; }
    // abrir/fechar a barra de ajustes da saída
    const ca = e.target.closest("[data-cfg-abrir]");
    if (ca) { const n = board.nos.find((x) => x.id === ca.dataset.cfgAbrir); if (n) { n.cfgAberta = !n.cfgAberta; desenhar(); salvar(); } return; }
    // barra inferior: formatação do texto (vale para o texto focado ou o do nó selecionado)
    const fmt = e.target.closest("[data-fmt]");
    if (fmt) { e.preventDefault(); aplicarFmt(fmt.dataset.fmt); return; }
    // barra inferior: voltar o nó à cor original
    if (e.target.closest("[data-cor-reset]")) { e.preventDefault(); corOriginal(); return; }
    // barra inferior: cor — texto selecionado → cor do texto; sem seleção → cor do(s) nó(s)
    const cor = e.target.closest("[data-cor]");
    if (cor) { e.preventDefault(); aplicarCor(cor.dataset.cor); return; }
    // barra inferior: alinhar os nós selecionados na horizontal ou na vertical
    const al = e.target.closest("[data-alinhar]");
    if (al) { const v = al.dataset.alinhar; v === "h" || v === "v" ? alinharEixo(v) : alinharBorda(v); return; }
    const di = e.target.closest("[data-distribuir]");
    if (di) { distribuir(di.dataset.distribuir); return; }
    // abrir imagem no canvas (referência, saída única, slot) — clique simples na própria imagem
    const ver = e.target.closest("[data-ver]");
    if (ver) { e.stopPropagation(); abrirImagem(ver.dataset.ver, ver.dataset.no || null); return; }
    const add = e.target.closest("[data-add]");
    if (add) { const pos = posicaoNovo(add.dataset.add); criarNo(add.dataset.add, pos.x, pos.y); desenhar(); salvar(); marcar(); return; }
    if (e.target.closest("#d-titulo-btn")) { $(".d-tit-txt").classList.toggle("escondido"); return; }
    // barra da seleção múltipla
    const sb = e.target.closest("[data-sel]");
    if (sb) {
      const a = sb.dataset.sel;
      if (a === "agrupar") agrupar("grupo");
      else if (a === "desagrupar") desagrupar();
      else if (a === "quadro") agrupar("quadro");
      else if (a === "apagar") apagarSelecionados();
      else if (a === "limpar") limparSelecao();
      return;
    }
    // desfazer um quadro (os nós continuam no board)
    const qx = e.target.closest("[data-quadro-x]");
    if (qx) {
      board.grupos = (board.grupos || []).filter((g) => g.id !== qx.dataset.quadroX);
      desenhar(); salvar(); marcar(); toast("Quadro desfeito");
      return;
    }
  });
  // título do quadro
  ouvir(app, "input", (e) => {
    const qid = e.target.dataset?.quadroTit; if (!qid) return;
    const g = (board.grupos || []).find((x) => x.id === qid);
    if (g) { g.titulo = e.target.textContent.slice(0, 80); salvar(); }
  });

  // Visualizador: imagem grande sobre o canvas, com rabisco por cima (mesmo esquema da revisão de vídeo).
  // Os traços ficam em coordenadas 0–1 no BOARD.json, então valem em qualquer tamanho de tela.
  function abrirImagem(rel) {
    const alvo = board.nos.find((n) => n.arquivo?.rel === rel || n.arquivo === rel)
      || board.nos.find((n) => (n.slots || []).some((s) => s.arquivo === rel));
    const slot = alvo?.slots?.find((s) => s.arquivo === rel);
    const guarda = slot || alvo;
    const v = document.createElement("div"); v.className = "d-visor";
    v.innerHTML = `
      <div class="d-visor-view" id="dv-view"><div class="d-visor-palco" id="dv-palco"><img id="dv-img" src="${midia(rel)}" alt="" /><canvas id="dv-rb"></canvas></div></div>
      <div class="d-visor-barra" id="dv-barra">
        <span class="dv-grip" id="dv-grip" title="Arraste para mover a barra (duplo clique: posição padrão)">⠿</span>
        <button class="d-visor-b" data-rbf="caneta" title="Caneta">${ic("caneta")}</button>
        <button class="d-visor-b" data-rbf="seta" title="Seta">${ic("seta")}</button>
        <button class="d-visor-b" data-rbf="circulo" title="Elipse">${ic("circulo")}</button>
        <button class="d-visor-b" data-rbf="retangulo" title="Retângulo">${ic("retangulo")}</button>
        <span class="d-visor-sep"></span>
        <button class="d-visor-c" data-rbc="#ff2d2d" style="--c:#ff2d2d" title="Vermelho"></button>
        <button class="d-visor-c" data-rbc="#ffd21e" style="--c:#ffd21e" title="Amarelo"></button>
        <button class="d-visor-c" data-rbc="#22d3ee" style="--c:#22d3ee" title="Ciano"></button>
        <span class="d-visor-sep"></span>
        <button class="d-visor-b" id="dv-desf" title="Desfazer o último traço (Ctrl+Z)">${ic("desfazer")}</button>
        <button class="d-visor-b" id="dv-ref" title="Refazer o traço desfeito (Ctrl+Shift+Z)">${ic("refazer")}</button>
        <button class="d-visor-b" id="dv-limp" title="Apagar o rabisco">${ic("lixo")}</button>
        <span class="d-visor-sep"></span>
        <span class="d-visor-nome" title="${esc(rel.split("/").pop())}">${esc(rel.split("/").pop())}</span>
      </div>
      <button class="d-visor-x" title="Fechar (Esc)">${ic("fechar")}</button>`;
    $("#d-wrap").appendChild(v);
    const fechar = () => { v.remove(); document.removeEventListener("keydown", tecla); };
    // nó de saída em slots: ← → trocam para a imagem do slot anterior/seguinte (com imagem)
    const irmaos = alvo?.tipo === "saida" ? (alvo.slots || []).filter((s) => s.arquivo) : null;
    const tecla = (ev) => {
      if (ev.key === "Escape") return fechar();
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") { ev.preventDefault(); ev.shiftKey ? refazer() : desfazer(); return; }
      if ((ev.key === "ArrowLeft" || ev.key === "ArrowRight") && irmaos?.length > 1) {
        const i = irmaos.findIndex((s) => s.arquivo === rel);
        if (i !== -1) { ev.preventDefault(); fechar(); abrirImagem(irmaos[(i + (ev.key === "ArrowRight" ? 1 : -1) + irmaos.length) % irmaos.length].arquivo); }
      }
    };
    document.addEventListener("keydown", tecla);
    v.onclick = (ev) => { if (ev.target === v || ev.target.closest(".d-visor-x")) fechar(); };

    const view = $("#dv-view", v), palco = $("#dv-palco", v), img = $("#dv-img", v), cv = $("#dv-rb", v);
    // Mesmas ferramentas da revisão de vídeo: caneta, seta, elipse e retângulo, em três cores.
    const rb = { ferr: "caneta", cor: "#ff2d2d", tracos: guarda?.rabisco ? JSON.parse(JSON.stringify(guarda.rabisco)) : [], refeitos: [], atual: null };
    const medir = () => { const r = img.getBoundingClientRect(); cv.width = r.width; cv.height = r.height; cv.style.width = r.width + "px"; cv.style.height = r.height + "px"; pintar(); };
    // zoom com Ctrl/Cmd + roda, centrado no cursor (1x–6x); sem o modificador, a roda rola normalmente (desliza a imagem)
    let zoom = 1, base = null;
    function aplicarTamanho() {
      if (!base) return;
      const w = Math.round(base.w * zoom), h = Math.round(base.h * zoom);
      img.style.width = palco.style.width = w + "px";
      img.style.height = palco.style.height = h + "px";
      medir();
    }
    img.onload = () => {
      const r = view.getBoundingClientRect(), nw = img.naturalWidth || 1, nh = img.naturalHeight || 1;
      const fit = Math.min(1, (r.width - 24) / nw, (r.height - 24) / nh);
      base = { w: nw * fit, h: nh * fit }; zoom = 1; aplicarTamanho();
    };
    if (img.complete && img.naturalWidth) img.onload();
    window.addEventListener("resize", medir);
    view.addEventListener("wheel", (e) => {
      if (!base) return;
      e.preventDefault(); // a roda sempre dá zoom; para deslizar, arraste com o botão do meio
      const r = view.getBoundingClientRect();
      const mx = e.clientX - r.left + view.scrollLeft, my = e.clientY - r.top + view.scrollTop;
      const novoZoom = Math.min(6, Math.max(1, zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15))), fator = novoZoom / zoom;
      zoom = novoZoom; aplicarTamanho();
      view.scrollLeft = mx * fator - (e.clientX - r.left);
      view.scrollTop = my * fator - (e.clientY - r.top);
    }, { passive: false });
    function pintar() {
      const g = cv.getContext("2d"); g.clearRect(0, 0, cv.width, cv.height);
      desenharTracosDesign(g, rb.atual ? [...rb.tracos, rb.atual] : rb.tracos, cv.width, cv.height);
      $("#dv-desf", v).disabled = !rb.tracos.length; $("#dv-limp", v).disabled = !rb.tracos.length;
      $("#dv-ref", v).disabled = !rb.refeitos.length;
      v.querySelectorAll("[data-rbf]").forEach((x) => x.classList.toggle("on", x.dataset.rbf === rb.ferr));
      v.querySelectorAll("[data-rbc]").forEach((x) => x.classList.toggle("on", x.dataset.rbc === rb.cor));
    }
    const guardarRabisco = () => { if (guarda) { guarda.rabisco = rb.tracos.length ? rb.tracos : undefined; guarda.rabiscoEm = rb.tracos.length ? Date.now() : undefined; desenhar(); salvar(); marcar(); } };
    const desfazer = () => { if (!rb.tracos.length) return; rb.refeitos.push(rb.tracos.pop()); pintar(); guardarRabisco(); };
    const refazer = () => { if (!rb.refeitos.length) return; rb.tracos.push(rb.refeitos.pop()); pintar(); guardarRabisco(); };
    const pos = (e) => { const r = cv.getBoundingClientRect(), q = (x) => Math.round(Math.min(1, Math.max(0, x)) * 1e4) / 1e4; return [q((e.clientX - r.left) / r.width), q((e.clientY - r.top) / r.height)]; };
    // botão do meio (roda) arrasta a imagem (mãozinha), sem rabiscar; só o botão esquerdo desenha
    let pan = null;
    cv.onpointerdown = (e) => {
      if (e.button === 1) { e.preventDefault(); pan = { x: e.clientX, y: e.clientY, sl: view.scrollLeft, st: view.scrollTop }; cv.setPointerCapture(e.pointerId); cv.style.cursor = "grabbing"; return; }
      if (e.button !== 0) return;
      cv.setPointerCapture(e.pointerId); rb.atual = { f: rb.ferr, cor: rb.cor, p: [pos(e)] }; pintar();
    };
    cv.onpointermove = (e) => {
      if (pan) { view.scrollLeft = pan.sl - (e.clientX - pan.x); view.scrollTop = pan.st - (e.clientY - pan.y); return; }
      if (!rb.atual) return; if (rb.atual.f === "caneta") rb.atual.p.push(pos(e)); else rb.atual.p[1] = pos(e); pintar();
    };
    cv.onpointerup = () => {
      if (pan) { pan = null; cv.style.cursor = ""; return; }
      if (!rb.atual) return; if (rb.atual.p.length > 1 || rb.atual.f === "caneta") { rb.tracos.push(rb.atual); rb.refeitos = []; } rb.atual = null; pintar(); guardarRabisco();
    };
    cv.addEventListener("mousedown", (e) => { if (e.button === 1) e.preventDefault(); }); // trava o modo auto-scroll do navegador
    cv.addEventListener("auxclick", (e) => e.preventDefault());
    v.addEventListener("click", (ev) => {
      const f = ev.target.closest("[data-rbf]"); if (f) { rb.ferr = f.dataset.rbf; pintar(); return; }
      const c = ev.target.closest("[data-rbc]"); if (c) { rb.cor = c.dataset.rbc; pintar(); return; }
    });
    $("#dv-desf", v).onclick = desfazer;
    $("#dv-ref", v).onclick = refazer;
    $("#dv-limp", v).onclick = () => { rb.tracos = []; rb.refeitos = []; pintar(); guardarRabisco(); };

    // arrastar a barra de rabisco pela alça ⠿ (duplo clique volta à posição padrão); a posição fica guardada
    (() => {
      const grip = $("#dv-grip", v), bEl = $("#dv-barra", v);
      // por padrão a barra fica encaixada fora da imagem (no fluxo, ao lado); arrastar solta ela (position:absolute) para flutuar livre
      try {
        const s = JSON.parse(localStorage.getItem("ec-design-rb-barra-pos") || "null");
        if (s) { bEl.style.position = "absolute"; bEl.style.left = s.l + "px"; bEl.style.top = s.t + "px"; }
      } catch {}
      grip.addEventListener("pointerdown", (e) => {
        e.preventDefault(); e.stopPropagation(); try { grip.setPointerCapture(e.pointerId); } catch {}
        const vr = v.getBoundingClientRect(), r = bEl.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
        bEl.style.position = "absolute"; bEl.style.left = (r.left - vr.left) + "px"; bEl.style.top = (r.top - vr.top) + "px";
        grip.onpointermove = (m) => {
          const l = Math.max(6, Math.min(vr.width - r.width - 6, m.clientX - vr.left - ox));
          const t = Math.max(6, Math.min(vr.height - r.height - 6, m.clientY - vr.top - oy));
          bEl.style.left = l + "px"; bEl.style.top = t + "px";
        };
        grip.onpointerup = () => { grip.onpointermove = grip.onpointerup = null; try { localStorage.setItem("ec-design-rb-barra-pos", JSON.stringify({ l: parseFloat(bEl.style.left), t: parseFloat(bEl.style.top) })); } catch {} };
      });
      grip.addEventListener("dblclick", (e) => { e.stopPropagation(); bEl.style.position = bEl.style.left = bEl.style.top = ""; try { localStorage.removeItem("ec-design-rb-barra-pos"); } catch {} });
    })();
  }

  // Desenha os traços do rabisco (coordenadas 0–1) num canvas de w×h. Mesmo formato da revisão de vídeo.
  function desenharTracosDesign(g, tracos, w, h) {
    const lw = Math.max(2, Math.min(w, h) * 0.008), k = lw * 4;
    g.save(); g.lineCap = g.lineJoin = "round"; g.lineWidth = lw; g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = lw;
    for (const t of tracos) {
      const P = (t.p || []).map(([x, y]) => [x * w, y * h]); if (!P.length) continue;
      const [x0, y0] = P[0], [x1, y1] = P[P.length - 1];
      g.strokeStyle = g.fillStyle = t.cor || "#ff2d2d"; g.beginPath();
      if (t.f === "caneta") { P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (P.length === 1) g.lineTo(x0 + 0.5, y0); g.stroke(); }
      else if (t.f === "retangulo") g.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
      else if (t.f === "circulo") { g.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2 || 1, Math.abs(y1 - y0) / 2 || 1, 0, 0, Math.PI * 2); g.stroke(); }
      else {
        const a = Math.atan2(y1 - y0, x1 - x0), cx = x1 - Math.cos(a) * k * 0.6, cy = y1 - Math.sin(a) * k * 0.6;
        g.moveTo(x0, y0); g.lineTo(cx, cy); g.stroke();
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - k * Math.cos(a - 0.45), y1 - k * Math.sin(a - 0.45)); g.lineTo(x1 - k * Math.cos(a + 0.45), y1 - k * Math.sin(a + 0.45)); g.closePath(); g.fill();
      }
    }
    g.restore();
  }

  // Mesmos traços (coordenadas 0–1), como SVG por cima da miniatura do nó no board — sem precisar medir pixel.
  function svgRabiscoMini(tracos) {
    if (!tracos?.length) return "";
    const k = 0.045;
    const partes = tracos.map((t) => {
      const P = t.p || []; if (!P.length) return "";
      const cor = t.cor || "#ff2d2d";
      const [x0, y0] = P[0], [x1, y1] = P[P.length - 1];
      if (t.f === "retangulo") {
        const x = Math.min(x0, x1), y = Math.min(y0, y1), w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
        return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${cor}" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`;
      }
      if (t.f === "circulo") {
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.abs(x1 - x0) / 2 || 0.01, ry = Math.abs(y1 - y0) / 2 || 0.01;
        return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${cor}" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`;
      }
      if (t.f === "caneta") {
        const d = P.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
        return `<path d="${d}" fill="none" stroke="${cor}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
      }
      // seta
      const a = Math.atan2(y1 - y0, x1 - x0), cx2 = x1 - Math.cos(a) * k * 0.6, cy2 = y1 - Math.sin(a) * k * 0.6;
      const hx1 = x1 - k * Math.cos(a - 0.45), hy1 = y1 - k * Math.sin(a - 0.45);
      const hx2 = x1 - k * Math.cos(a + 0.45), hy2 = y1 - k * Math.sin(a + 0.45);
      return `<path d="M${x0},${y0} L${cx2},${cy2}" fill="none" stroke="${cor}" stroke-width="2.5" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        <polygon points="${x1},${y1} ${hx1},${hy1} ${hx2},${hy2}" fill="${cor}"/>`;
    }).join("");
    return `<svg class="dn-rb-mini" viewBox="0 0 1 1" preserveAspectRatio="none">${partes}</svg>`;
  }

  // arrastar a barra lateral pelo "grip" e redimensionar o box de texto
  ouvir(app, "mousedown", (e) => {
    // Botões de formatação e de cor: segurar o foco no texto, senão a seleção se perde antes do clique
    // e o execCommand não tem em que aplicar.
    if (e.target.closest("[data-fmt]") || e.target.closest("[data-cor]")) { e.preventDefault(); return; }
    const pa = e.target.closest("[data-prompt-alt]");
    if (pa && e.button === 0) {
      const n = board.nos.find((x) => x.id === pa.dataset.promptAlt);
      if (n) { drag = { tipo: "promptAlt", id: n.id, y0: e.clientY, h0: promptAltVideo(n) }; e.preventDefault(); e.stopPropagation(); return; }
    }
    const rz = e.target.closest("[data-resize]");
    if (rz) {
      const n = board.nos.find((x) => x.id === rz.dataset.resize);
      // começa da altura atual na tela (não de 0), pra alça "pegar" o box sem pulo
      drag = { tipo: "resize", id: n.id, x0: e.clientX, y0: e.clientY, w0: noLarg(n), h0: n.tipo === "titulo" ? 0 : (n.hMin || noAltBox(n)) };
      e.preventDefault(); e.stopPropagation(); return;
    }
    const g = e.target.closest("[data-side-grip]"); if (!g) return;
    const s = $("#d-side"), r = s.getBoundingClientRect();
    drag = { tipo: "side", dx: e.clientX - r.left, dy: e.clientY - r.top };
    e.preventDefault();
  });
  try { const sp = JSON.parse(localStorage.getItem("editclau.design.side") || "null"); if (sp) { const s = $("#d-side"); s.style.left = sp.left; s.style.top = sp.top; s.style.transform = "none"; s.style.setProperty("--d-side-x", sp.left); } } catch {}

  // remover/trocar imagem do nó de referência (botão direito)
  ouvir(app, "contextmenu", async (e) => {
    const rem = e.target.closest("[data-rem]"); if (!rem) return;
    e.preventDefault();
    const nid = rem.dataset.no, ehVid = board.nos.find((x) => x.id === nid)?.tipo === "refvideo";
    if (!await confirmar(ehVid ? "Remover este vídeo do nó?" : "Remover esta imagem do nó?")) return;
    try { await api(`/api/design/projects/${id}/refs?no=${nid}&f=${encodeURIComponent(rem.dataset.rem)}`, { method: "DELETE" });
      const n = board.nos.find((x) => x.id === nid); if (n) n.arquivo = null;
      desenhar(); salvar(); marcar(); toast(ehVid ? "Vídeo removido" : "Imagem removida");
    } catch (er) { toast(er.message); }
  });

  // Cresce o box de texto conforme o conteúdo, sem recriar o DOM (o cursor do contenteditable se perderia).
  // Só muda a altura do <foreignObject> e repinta ligações e soquetes.
  function ajustarAlturaTexto(el) {
    const n = board.nos.find((x) => x.id === el.dataset.texto); if (!n || (n.hMin && n.tipo !== "corrido")) return; // altura travada: não cresce
    const h = Math.max(44, el.scrollHeight);
    if (Math.abs((n.altTexto || 0) - h) < 3) return;
    n.altTexto = h;
    const fo = el.closest("foreignObject");
    if (fo) {
      fo.setAttribute("height", noAlt(n));
      fo.closest(".d-no")?.querySelector(".d-sel-halo")?.setAttribute("height", noAlt(n) + 10); // o contorno da seleção acompanha
      // os soquetes vivem no mesmo <g> do nó: refaz só os dele, para acompanharem a altura nova
      const g = fo.closest(".d-no");
      if (g) { g.querySelectorAll(".d-soq-par").forEach((s) => s.remove()); g.insertAdjacentHTML("beforeend", soqDoNo(n)); }
    }
    desenharLigacoesESoquetes();
  }
  // texto rico: guarda o HTML enquanto digita e acompanha a altura
  ouvir(app, "input", (e) => {
    const el = e.target, nid = el.dataset?.texto; if (!nid) return;
    const n = board.nos.find((x) => x.id === nid); if (!n) return;
    n.html = el.innerHTML; salvar(); ajustarAlturaTexto(el);
  });
  // nós de IA (imagem e vídeo): o prompt é guardado enquanto digita (sem redesenhar, para não perder o foco) e os ajustes ao mudar
  ouvir(app, "input", (e) => {
    const nid = e.target.dataset?.iaPrompt; if (!nid) return;
    const n = board.nos.find((x) => x.id === nid); if (!n) return;
    n.prompt = e.target.value; salvar();
    const b = svg.querySelector(`foreignObject[data-id="${nid}"] [data-ia-gerar], foreignObject[data-id="${nid}"] [data-video-gerar]`); if (b) b.disabled = !(n.prompt.trim() || temEntrada(nid)); // o botão acende ao escrever
  });
  ouvir(app, "change", (e) => {
    const campo = e.target.dataset?.iaCfg; if (!campo) return;
    const n = board.nos.find((x) => x.id === e.target.dataset.no); if (!n) return;
    const base = n.tipo === "video" ? cfgVideo(n) : cfgIA(n);
    if (n.tipo === "video" && campo === "duracao") { // opções fixas, valor livre ou igual a um vídeo ligado
      const val = String(e.target.value);
      if (val === "outro") n.cfg = { ...base, duracaoLivre: true, duracaoRef: null };
      else if (val.startsWith("ref:")) { const r = videosNaEntrada(n).find((v) => v.id === val.slice(4)); n.cfg = { ...base, duracaoRef: val.slice(4), duracao: r ? Math.max(1, Math.round(r.dur)) : base.duracao }; }
      else n.cfg = { ...base, duracao: Math.max(1, Math.min(60, Math.round(+val) || base.duracao)), duracaoRef: null };
      desenhar(); salvar(); marcar();
      if (val === "outro") setTimeout(() => { const i = svg.querySelector(`foreignObject[data-id="${n.id}"] .dn-dur-livre input`); i?.focus(); i?.select(); }, 30);
      return;
    }
    const v = e.target.type === "checkbox" ? e.target.checked : (["quantidade", "duracao"].includes(campo) ? +e.target.value : e.target.value);
    n.cfg = { ...base, [campo]: v };
    desenhar(); salvar(); marcar();
  });
  ouvir(app, "focusout", (e) => { if (e.target.dataset?.iaPrompt) marcar(); }, true);

  // proporção, qualidade e formato da saída
  ouvir(app, "change", (e) => {
    const campo = e.target.dataset?.cfg; if (!campo) return;
    const n = board.nos.find((x) => x.id === e.target.dataset.no); if (!n) return;
    n.cfg = { ...cfgDe(n), [campo]: e.target.value };
    desenhar(); salvar(); marcar();
  });
  // marca no histórico quando o campo de texto perde o foco (um passo por edição, não por tecla)
  ouvir(app, "focusout", (e) => { if (e.target.dataset?.texto) marcar(); }, true);

  // upload: uma imagem por nó de referência
  fileInput.addEventListener("change", async () => {
    if (!noAlvo || !fileInput.files.length) return;
    const f = fileInput.files[0];
    { const nv = board.nos.find((x) => x.id === noAlvo);
      if (nv && await acharNaPasta(nv, f, await medirImagem(f))) { noAlvo = null; desenhar(); salvar(); marcar(); toast("Imagem vinculada (já estava na pasta do projeto)"); return; } }
    if (f.size > 25 * 1024 * 1024) { toast(`"${f.name}" tem mais de 25 MB`); return; }
    const dataUrl = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
    // mede a imagem para o box acompanhar a proporção real
    const dim = await new Promise((r) => { const im = new Image(); im.onload = () => r({ w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => r({}); im.src = dataUrl; });
    try {
      const r = await api(`/api/design/projects/${id}/refs`, { method: "POST", body: { noId: noAlvo, arquivos: [{ nome: f.name, dataUrl }], unico: true } });
      const n = board.nos.find((x) => x.id === noAlvo); if (n && r.salvos[0]) n.arquivo = { ...r.salvos[0], w: dim.w || 0, h: dim.h || 0 };
      desenhar(); salvar(); marcar(); toast("Imagem adicionada");
    } catch (er) { toast(er.message); }
    noAlvo = null;
  });

  // Antes de copiar, pergunta ao servidor se o arquivo solto já existe na pasta do projeto (nome, tamanho, começo e fim):
  // se existe, o nó aponta para ele e nada é copiado. Devolve true quando vinculou.
  const pedacoB64 = (b) => new Promise((r, rej) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(",")[1] || ""); fr.onerror = rej; fr.readAsDataURL(b); });
  async function acharNaPasta(n, f, dim) {
    try {
      const T = 65536, [cabeca, cauda] = await Promise.all([pedacoB64(f.slice(0, T)), pedacoB64(f.slice(Math.max(0, f.size - T)))]);
      const r = await api(`/api/design/projects/${id}/refs-achar`, { method: "POST", body: { noId: n.id, nome: f.name, tamanho: f.size, cabeca, cauda, w: dim?.w || 0, h: dim?.h || 0, mime: f.type || "" } });
      if (!r.achado || !r.arquivo) return false;
      n.arquivo = r.arquivo; if (r.atualizado) board.atualizado = r.atualizado;
      return true;
    } catch { return false; }
  }
  const medirImagem = (f) => new Promise((r) => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { r({ w: im.naturalWidth, h: im.naturalHeight }); URL.revokeObjectURL(u); }; im.onerror = () => { r({}); URL.revokeObjectURL(u); }; im.src = u; });
  // vídeo de referência: o arquivo vai cru (sem base64) para refs-video; o servidor mede (ffprobe) e faz a cópia leve se precisar
  async function enviarVideoRef(n, f) {
    if (await acharNaPasta(n, f)) return "vinculado";
    const r = await fetch(`/api/design/projects/${id}/refs-video?no=${encodeURIComponent(n.id)}&nome=${encodeURIComponent(f.name)}`, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: f });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.arquivo) throw new Error(j.erro || "o servidor não guardou o vídeo");
    n.arquivo = j.arquivo;
  }
  fileVideo.addEventListener("change", async () => {
    if (!noAlvo || !fileVideo.files.length) return;
    const f = fileVideo.files[0], n = board.nos.find((x) => x.id === noAlvo); noAlvo = null;
    if (!n) return;
    toast("Enviando vídeo…");
    try { const v = await enviarVideoRef(n, f); desenhar(); salvar(); marcar(); toast(v === "vinculado" ? "Vídeo vinculado (já estava na pasta do projeto)" : "Vídeo adicionado"); } catch (er) { toast(er.message); }
  });

  // prévia pela passada do mouse nos nós de vídeo (Vídeo e clipes do Vídeo IA): a posição do cursor, da esquerda
  // para a direita, vira o ponto do vídeo — o mesmo comportamento das miniaturas dos cards de vídeo
  const seekNo = (v, t) => { v._want = t; if (!v.seeking) v.currentTime = t; };
  ouvir(app, "pointermove", (e) => {
    const th = e.target.closest?.(".dn-vid, .dn-ia-th"), v = th?.querySelector("video");
    if (!v || !v.duration || drag) return;
    const r = th.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    if (!v._scrub) { v._scrub = true; v.addEventListener("seeked", () => { if (v._want != null && Math.abs(v.currentTime - v._want) > 0.05) v.currentTime = v._want; }); }
    seekNo(v, x * v.duration);
    th.classList.add("scrubbing");
    const bar = th.querySelector(".scrub i"); if (bar) bar.style.width = x * 100 + "%";
    const tt = th.querySelector(".scrub-t"); if (tt) tt.textContent = `${mmss(Math.floor(x * v.duration))} / ${mmss(Math.floor(v.duration))}`;
  });
  ouvir(app, "pointerout", (e) => {
    const th = e.target.closest?.(".dn-vid, .dn-ia-th"); if (!th || th.contains(e.relatedTarget)) return;
    th.classList.remove("scrubbing");
    const v = th.querySelector("video"); if (v && v.duration) seekNo(v, Math.min(0.1, v.duration / 2));
  });

  // ---------------- arrastar imagens do Explorer do Windows para o canvas
  // Cada imagem vira um nó de Referência novo, no ponto onde soltou (em fileira, quebrando a cada 4). Soltar em cima de um nó de Referência troca a imagem dele.
  // Vídeos fazem o mesmo com nós de Vídeo (referência): soltar em cima de um nó de Vídeo troca o vídeo dele.
  const EH_VIDEO = (f) => /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm|mkv|avi|mxf|mts)$/i.test(f.name);
  const EH_IMAGEM = (f) => /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|svg|avif|bmp|tiff?)$/i.test(f.name);
  const temArquivos = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
  const wrapDrop = $("#d-wrap");
  ouvir(wrapDrop, "dragover", (e) => { if (!temArquivos(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; wrapDrop.classList.add("soltar-img"); });
  ouvir(wrapDrop, "dragleave", (e) => { if (!wrapDrop.contains(e.relatedTarget)) wrapDrop.classList.remove("soltar-img"); });
  ouvir(wrapDrop, "drop", async (e) => {
    if (!temArquivos(e)) return;
    e.preventDefault(); wrapDrop.classList.remove("soltar-img");
    const todos = [...e.dataTransfer.files], imgs = todos.filter((f) => EH_IMAGEM(f) || EH_VIDEO(f));   // lê os arquivos já: depois do primeiro await o navegador solta a lista
    if (!imgs.length) return toast("Solte imagens (png, jpg, webp, svg…) ou vídeos (mp4, mov, webm…)");
    if (imgs.length < todos.length) toast(`${todos.length - imgs.length} arquivo(s) que não são imagem nem vídeo foram ignorados`);
    const ponto = paraBoard(e.clientX, e.clientY);
    const dentro = (n) => ponto.x >= n.x && ponto.x <= n.x + noLarg(n) && ponto.y >= n.y && ponto.y <= n.y + noAlt(n);
    const sobImg = board.nos.find((n) => n.tipo === "referencia" && dentro(n)), sobVid = board.nos.find((n) => n.tipo === "refvideo" && dentro(n));
    let x = ponto.x - 140, y = ponto.y - 60, linhaAlt = 0, col = 0, ok = 0, okV = 0, vinc = 0;
    for (let i = 0; i < imgs.length; i++) {
      const f = imgs[i], vid = !EH_IMAGEM(f);
      toast(imgs.length > 1 ? `Enviando ${i + 1}/${imgs.length}…` : vid ? "Enviando vídeo…" : "Enviando imagem…");
      let n = null, criado = false;
      try {
        const sob = i === 0 ? (vid ? sobVid : sobImg) : null;
        if (sob) n = sob;
        else { const nid = criarNo(vid ? "refvideo" : "referencia", x, y); n = board.nos.find((q) => q.id === nid); criado = true; }
        if (vid) { if (await enviarVideoRef(n, f) === "vinculado") vinc++; okV++; }
        else if (await acharNaPasta(n, f, await medirImagem(f))) { vinc++; ok++; }
        else {
          if (f.size > 25 * 1024 * 1024) throw new Error("tem mais de 25 MB");
          const dataUrl = await new Promise((r, rej) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = rej; fr.readAsDataURL(f); });
          const dim = await new Promise((r) => { const im = new Image(); im.onload = () => r({ w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => r({}); im.src = dataUrl; });
          const r = await api(`/api/design/projects/${id}/refs`, { method: "POST", body: { noId: n.id, arquivos: [{ nome: f.name, dataUrl }], unico: true } });
          if (!r.salvos[0]) throw new Error("o servidor não guardou a imagem");
          n.arquivo = { ...r.salvos[0], w: dim.w || 0, h: dim.h || 0 };
          ok++;
        }
        desenhar();
        if (criado) {
          linhaAlt = Math.max(linhaAlt, noAlt(n)); col++;
          if (col >= 4) { col = 0; x = ponto.x - 140; y += linhaAlt + 24; linhaAlt = 0; } else x += noLarg(n) + 24;
        }
      } catch (er) {
        if (criado && n) { board.nos = board.nos.filter((q) => q !== n); desenhar(); } // não deixa um nó vazio de uma imagem que falhou
        toast(`${f.name}: ${er.message}`);
      }
    }
    if (ok || okV) { salvar(); marcar(); toast([ok ? (ok === 1 ? "1 imagem" : `${ok} imagens`) : "", okV ? (okV === 1 ? "1 vídeo" : `${okV} vídeos`) : ""].filter(Boolean).join(" e ") + ((ok + okV) === 1 ? " adicionado" : " adicionados") + (vinc ? ` · ${vinc === ok + okV ? (vinc === 1 ? "já estava" : "todos já estavam") : `${vinc} já estava${vinc > 1 ? "m" : ""}`} na pasta do projeto, sem cópia` : "")); }
  });

  // ---------------- Gerar: queima os rabiscos, monta o pedido, abre o Claude e espera as imagens
  let pollT = 0;
  // Desenha a imagem com o rabisco por cima num canvas e devolve o PNG em base64.
  function queimarRabisco(rel, tracos) {
    return new Promise((resolve) => {
      const im = new Image();
      im.onload = () => {
        const cv = document.createElement("canvas");
        cv.width = im.naturalWidth; cv.height = im.naturalHeight;
        const g = cv.getContext("2d");
        g.drawImage(im, 0, 0);
        desenharTracosDesign(g, tracos, cv.width, cv.height);
        resolve(cv.toDataURL("image/png"));
      };
      im.onerror = () => resolve(null);
      im.src = midia(rel);
    });
  }
  async function gerar(noId, btn) {
    const alvo = board.nos.find((n) => n.id === noId); if (!alvo) return;
    const rotuloAntes = btn.innerHTML;
    btn.disabled = true; btn.textContent = "Preparando…";
    try {
      // 1) imagens com rabisco viram arquivos em referencias/marcacoes/ e entram no pedido: as referências e também as
      // próprias saídas (saída única e cada slot), que é onde o editor marca o que ajustar na arte já gerada
      const marcaveis = [];
      for (const n of board.nos) {
        if (n.tipo === "referencia" && n.arquivo) marcaveis.push({ g: n, rel: n.arquivo.rel, nome: `${n.id}-marcado.png` });
        else if (n.tipo === "saidaUnica" && n.arquivo) marcaveis.push({ g: n, rel: n.arquivo, nome: `${n.id}-marcado.png` });
        else if (n.tipo === "saida") for (const s of n.slots || []) if (s.arquivo) marcaveis.push({ g: s, rel: s.arquivo, nome: `${n.id}-${s.id}-marcado.png` });
      }
      const imagens = [];
      for (const m of marcaveis) {
        if (!m.g.rabisco?.length) { if (m.g.tipo !== "referencia") m.g.marcacao = undefined; continue; }
        const dataUrl = await queimarRabisco(m.rel, m.g.rabisco);
        if (dataUrl) imagens.push({ nome: m.nome, dataUrl, m });
      }
      if (imagens.length) {
        const r = await api(`/api/design/projects/${id}/marcacoes`, { method: "POST", body: { imagens: imagens.map(({ nome, dataUrl }) => ({ nome, dataUrl })) } });
        r.salvos.forEach((rel, i) => { imagens[i].m.g.marcacao = rel; });
      }
      clearTimeout(saveT); pendente = true; await gravar(); // o servidor lê o BOARD.json: rabiscos e marcações precisam estar no disco
      // 2) monta o pedido e abre o Claude
      btn.textContent = `Abrindo o ${nomeMotor()}…`;
      const r = await api(`/api/design/projects/${id}/gerar`, { method: "POST", body: { no: noId } });
      board.pedido = r.pedido;
      desenhar(); // repinta o nó com a borda roxa + chip "Claude editando"
      toast(noChat(r) ? "Pedido enviado no chat do EditClau" : `Pedido aberto no ${nomeMotor()} — é só enviar a mensagem lá`);
      acompanhar(noId);
    } catch (e) {
      if (avisoSemClaude(e)) { /* janela com copiar o pedido e abrir no outro motor */ }
      else toast("Erro: " + e.message);
      btn.disabled = false; btn.innerHTML = rotuloAntes;
    }
  }
  // Fica olhando a pasta do nó até os PNGs aparecerem e preenche os slots.
  // Também checa se a sessão do Claude ainda está ativa no projeto: se o editor cancelou (fechou a
  // sessão sem enviar), tira o estado "aguardando" para o nó parar de piscar e o chip sumir.
  function acompanhar(noId) {
    clearInterval(pollT);
    const alvo = board.nos.find((n) => n.id === noId); if (!alvo) return;
    const quantos = alvo.tipo === "saidaUnica" ? 1 : (alvo.slots || []).length;
    const pintarEspera = () => {
      const b = svg.querySelector(`[data-id="${noId}"] .dn-gerar`);
      if (b) { b.disabled = true; b.textContent = `Aguardando o ${nomeMotor()}… (${prontos}/${quantos})`; }
    };
    let prontos = 0, semClaude = 0; // ticks seguidos com a sessão do pedido abandonada
    pollT = setInterval(async () => {
      let r; try { r = await api(`/api/design/projects/${id}/saida?no=${encodeURIComponent(noId)}`); } catch { return; }
      prontos = r.novos ?? r.arquivos.length; // só os gerados depois deste pedido
      const n = board.nos.find((x) => x.id === noId); if (!n) return clearInterval(pollT);
      sincronizarSaida(n, r.arquivos); redesenharSePreciso();
      if (prontos >= quantos || r.pedido?.status === "pronto") {
        clearInterval(pollT); pollT = 0;
        if (board.pedido?.no === noId && board.pedido.status === "aguardando") { board.pedido = { ...board.pedido, status: "pronto" }; salvar(); }
        toast(`"${alvo.titulo}" pronto: ${prontos} ${prontos > 1 ? "imagens" : "imagem"}`);
        desenhar();
        return;
      }
      // Nenhum arquivo ainda: o servidor diz se a sessão que o pedido abriu foi abandonada (cancelada, parada ou
      // arquivada). Dois ticks seguidos = o editor cancelou — limpa o estado.
      if (!prontos) {
        if (r.abandonado) semClaude++; else semClaude = 0;
        if (semClaude >= 2) {
          clearInterval(pollT); pollT = 0;
          if (board.pedido?.no === noId) board.pedido = { ...board.pedido, status: "cancelado" }; window.vigiaCancelou?.();
          desenhar(); salvar();
          toast(`"${alvo.titulo}": a sessão do ${nomeMotor()} foi fechada — pedido cancelado`);
          return;
        }
      }
      pintarEspera();
    }, 4000);
    pintarEspera();
  }
  // ---------------- Cada nó de saída mostra o que está na pasta dele (renders/editclau/<nó>/), em qualquer projeto:
  // vale para a 1ª geração, para os ajustes depois de "pronto" e para pedidos de vários nós.
  let redesenhar = false, vigiando = false;
  function sincronizarSaida(n, lista) {
    // mesmo número com extensão diferente (1.png antigo e 1.jpg novo): fica o mais recente
    const porBase = new Map();
    for (const a of lista || []) { const b = a.rel.replace(/\.[^.]+$/, ""), x = porBase.get(b); if (!x || a.mtime > x.mtime) porBase.set(b, a); }
    const arq = [...porBase.values()];
    const novos = arq.filter((a) => verArq[a.rel] !== a.mtime);
    for (const a of novos) verArq[a.rel] = a.mtime;
    let mudouNo = false;
    if (n.tipo === "saidaUnica") {
      const recente = arq.reduce((m, a) => (!m || a.mtime > m.mtime ? a : m), null);
      if (recente && n.arquivo !== recente.rel) { n.arquivo = recente.rel; mudouNo = true; }
    } else (n.slots || []).forEach((s, i) => { if (arq[i] && s.arquivo !== arq[i].rel) { s.arquivo = arq[i].rel; mudouNo = true; } });
    // Imagem nova entregue para um pedido deste nó: o rabisco que foi junto já foi atendido e sai da saída (e do slot).
    // Só limpa o rabisco feito antes do pedido; um traço novo, feito enquanto o Claude trabalhava, fica.
    const ped = board.pedido, pedEm = ped?.no === n.id ? Date.parse(ped.em) : NaN;
    if (pedEm) {
      const mt = (rel) => arq.find((a) => a.rel === rel)?.mtime || 0;
      const limpar = (g, rel) => {
        if (!g.rabisco?.length || mt(rel) <= pedEm || (g.rabiscoEm || 0) > pedEm) return;
        g.rabisco = g.rabiscoEm = g.marcacao = undefined; mudouNo = true;
      };
      if (n.tipo === "saidaUnica") limpar(n, n.arquivo); else (n.slots || []).forEach((s) => limpar(s, s.arquivo));
    }
    // troca só a imagem, sem redesenhar o board: não atrapalha quem está digitando ou arrastando
    for (const a of novos) {
      const url = `/media?f=${encodeURIComponent(a.rel)}`;
      document.querySelectorAll("img").forEach((im) => { const src = im.getAttribute("src") || ""; if (src.endsWith(url) || src.includes(url + "&")) im.src = midia(a.rel); });
    }
    if (mudouNo) { redesenhar = true; salvar(); }
  }
  const redesenharSePreciso = () => { if (redesenhar && svg.isConnected && !escrevendo(document.activeElement)) { redesenhar = false; desenhar(); } };
  async function vigiarSaidas() {
    if (somenteVer || vigiando || document.hidden || !svg.isConnected) return;
    vigiando = true;
    try {
      for (const { id: noId, tipo } of board.nos.slice()) {
        if (tipo !== "saida" && tipo !== "saidaUnica") continue;
        let r; try { r = await api(`/api/design/projects/${id}/saida?no=${encodeURIComponent(noId)}`); } catch { continue; }
        const n = board.nos.find((x) => x.id === noId); // o desfazer troca os objetos do board: busca de novo depois do await
        if (n && svg.isConnected) sincronizarSaida(n, r.arquivos);
      }
      redesenharSePreciso();
    } finally { vigiando = false; }
  }
  const pollSaidas = somenteVer ? 0 : setInterval(vigiarSaidas, 4000);
  ouvir(document, "visibilitychange", () => { if (!document.hidden) vigiarSaidas(); });
  // ---------------- Gerar por IA: grava o pedido, abre o Claude e acompanha o BOARD.json até as variações chegarem
  let pollIA = 0;
  async function gerarIA(noId, btn) {
    const n = board.nos.find((x) => x.id === noId); if (!n) return;
    const antes = btn.innerHTML; btn.disabled = true; btn.textContent = `Abrindo o ${nomeMotor()}…`;
    try {
      clearTimeout(saveT); pendente = true; await gravar(); // o servidor lê o BOARD.json: o que foi digitado agora precisa estar no disco
      const r = await api(`/api/design/projects/${id}/gerar-ia`, { method: "POST", body: { no: noId } });
      board.pedidoIA = r.pedidoIA; board.atualizado = r.atualizado;
      desenhar();
      toast(noChat(r) ? "Pedido enviado no chat do EditClau: ele diz o custo antes de gerar" : `Pedido aberto no ${nomeMotor()}: ele diz o custo no chat antes de gerar`);
      acompanharIA(noId);
    } catch (e) {
      if (avisoSemClaude(e)) { /* janela com copiar o pedido e abrir no outro motor */ }
      else toast("Erro: " + e.message);
      btn.disabled = false; btn.innerHTML = antes;
    }
  }
  function acompanharIA(noId) {
    clearInterval(pollIA);
    pollIA = setInterval(async () => {
      if (document.hidden) return;
      let d; try { d = await api(`/api/design/projects/${id}/board`); } catch { return; }
      const n = board.nos.find((x) => x.id === noId), dn = (d.nos || []).find((x) => x.id === noId);
      if (!n || !dn) return clearInterval(pollIA);
      const antes = (n.resultados || []).length, agora = (dn.resultados || []).length;
      const mudou = JSON.stringify(dn.resultados || []) !== JSON.stringify(n.resultados || []) || JSON.stringify(d.pedidoIA || null) !== JSON.stringify(board.pedidoIA || null);
      if (mudou) {
        if (pendente || salvando) return; // gravação em curso: tenta no próximo ciclo, sem perder as variações
        n.resultados = dn.resultados || []; board.pedidoIA = d.pedidoIA; board.atualizado = d.atualizado; desenhar();
      }
      const st = d.pedidoIA?.status;
      if (st && st !== "aguardando") {
        clearInterval(pollIA); pollIA = 0;
        if (st === "pronto") toast(`"${n.titulo}": ${agora - antes > 0 ? agora - antes : agora} variaç${(agora - antes) === 1 ? "ão pronta" : "ões prontas"}`);
        else if (st === "erro") toast(`"${n.titulo}": ${d.pedidoIA.erro || "o ${nomeMotor()} não conseguiu gerar"}`);
      }
    }, 4000);
  }
  // reabriu o projeto com um pedido de IA em andamento: volta a acompanhar
  if (!somenteVer && board.pedidoIA?.status === "aguardando") setTimeout(() => acompanharIA(board.pedidoIA.no), 1200);

  // ---------------- Gerar vídeo por IA (nó Vídeo IA): mesmo esquema do gerarIA, com board.pedidoVideo
  let pollVideo = 0;
  async function gerarVideo(noId, btn) {
    const n = board.nos.find((x) => x.id === noId); if (!n) return;
    const antes = btn.innerHTML; btn.disabled = true; btn.textContent = `Abrindo o ${nomeMotor()}…`;
    try {
      clearTimeout(saveT); pendente = true; await gravar(); // o servidor lê o BOARD.json: o que foi digitado agora precisa estar no disco
      const r = await api(`/api/design/projects/${id}/gerar-video`, { method: "POST", body: { no: noId } });
      board.pedidoVideo = r.pedidoVideo; board.atualizado = r.atualizado;
      desenhar();
      toast(noChat(r) ? "Pedido enviado no chat do EditClau: ele diz o custo antes de gerar" : `Pedido aberto no ${nomeMotor()}: ele diz o custo no chat antes de gerar`);
      acompanharVideo(noId);
    } catch (e) {
      if (avisoSemClaude(e)) { /* janela com copiar o pedido e abrir no outro motor */ }
      else toast("Erro: " + e.message);
      btn.disabled = false; btn.innerHTML = antes;
    }
  }
  function acompanharVideo(noId) {
    clearInterval(pollVideo);
    pollVideo = setInterval(async () => {
      if (document.hidden) return;
      let d; try { d = await api(`/api/design/projects/${id}/board`); } catch { return; }
      const n = board.nos.find((x) => x.id === noId), dn = (d.nos || []).find((x) => x.id === noId);
      if (!n || !dn) return clearInterval(pollVideo);
      const antes = (n.resultados || []).length, agora = (dn.resultados || []).length;
      const mudou = JSON.stringify(dn.resultados || []) !== JSON.stringify(n.resultados || []) || JSON.stringify(d.pedidoVideo || null) !== JSON.stringify(board.pedidoVideo || null);
      if (mudou) {
        if (pendente || salvando) return; // gravação em curso: tenta no próximo ciclo, sem perder o clipe
        n.resultados = dn.resultados || []; board.pedidoVideo = d.pedidoVideo; board.atualizado = d.atualizado; desenhar();
      }
      const st = d.pedidoVideo?.status;
      if (st && st !== "aguardando") {
        clearInterval(pollVideo); pollVideo = 0;
        if (st === "pronto") toast(`"${n.titulo}": ${agora - antes > 0 ? agora - antes : agora} clipe${(agora - antes) === 1 ? " pronto" : "s prontos"}`);
        else if (st === "erro") toast(`"${n.titulo}": ${d.pedidoVideo.erro || "o ${nomeMotor()} não conseguiu gerar"}`);
      }
    }, 4000);
  }
  // reabriu o projeto com um pedido de vídeo em andamento: volta a acompanhar
  if (!somenteVer && board.pedidoVideo?.status === "aguardando") setTimeout(() => acompanharVideo(board.pedidoVideo.no), 1200);
  // visor simples para o clipe gerado (sem rabisco: anotação de vídeo não faz parte deste fluxo)
  function abrirVideoGerado(rel) {
    const v = document.createElement("div"); v.className = "d-visor d-visor-video";
    v.innerHTML = `
      <div class="d-visor-view"><div class="d-visor-palco" style="display:flex;align-items:center;justify-content:center"><video src="${midia(rel)}" controls autoplay style="max-width:100%;max-height:100%"></video></div></div>
      <div class="d-visor-barra"><span class="d-visor-nome">${esc(rel.split("/").pop())}</span></div>
      <button class="d-visor-x" title="Fechar (Esc)">${ic("fechar")}</button>`;
    $("#d-wrap").appendChild(v);
    // o palco não tem tamanho próprio: sem limite em pixels o vídeo abria no tamanho original (vertical 1080×1920 passava da tela)
    const caber = () => { const r = v.getBoundingClientRect(), vd = v.querySelector("video"); if (!vd) return; vd.style.maxWidth = Math.max(200, r.width - 140) + "px"; vd.style.maxHeight = Math.max(150, r.height - 120) + "px"; vd.style.borderRadius = "10px"; };
    caber(); window.addEventListener("resize", caber);
    const fechar = () => { v.remove(); document.removeEventListener("keydown", tecla); window.removeEventListener("resize", caber); };
    const tecla = (ev) => { if (ev.key === "Escape") fechar(); };
    document.addEventListener("keydown", tecla);
    v.onclick = (ev) => { if (ev.target === v || ev.target.closest(".d-visor-x")) fechar(); };
  }

  // Reabriu o projeto com um pedido em andamento: volta a acompanhar
  if (board.pedido?.status === "aguardando") setTimeout(() => acompanhar(board.pedido.no), 1200);

  // ---------------- atalhos
  const escrevendo = (el) => el?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName || "");
  const atalhos = (e) => {
    if (document.querySelector(".d-visor")) return; // visualizador de imagem aberto: atalhos dele mandam (zoom, Ctrl+Z do rabisco)
    if (e.code === "Space" && !escrevendo(e.target)) { espaco = true; atualizarCursor(); }
    if (e.ctrlKey || e.metaKey) {
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); return desfazer(); }
      if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); return refazer(); }
      if (k === "g" && selecao.size > 1) { e.preventDefault(); return agrupar(e.shiftKey ? "quadro" : "grupo"); }
      if (k === "a" && !escrevendo(e.target)) { e.preventDefault(); return selecionar(board.nos.map((n) => n.id), false); }
      return;
    }
    if (escrevendo(e.target)) return;
    const k = e.key.toLowerCase();
    if (k === "v") { e.preventDefault(); return definirModo("selecao"); }
    if (k === "h") { e.preventDefault(); return definirModo("deslizar"); }
    if ((e.key === "Delete" || e.key === "Backspace") && selecao.size) { e.preventDefault(); apagarSelecionados(); }
    else if (e.key === "Escape" && selecao.size) limparSelecao();
  };
  const soltarTecla = (e) => { if (e.code === "Space") { espaco = false; atualizarCursor(); } };
  ouvir(document, "keydown", atalhos);
  ouvir(document, "keyup", soltarTecla);

  // Guarda o campo de texto onde está a seleção, para a barra inferior saber onde aplicar formatação e cor.
  const guardarRico = () => {
    const sel = document.getSelection();
    let el = sel && sel.anchorNode; if (el && el.nodeType === 3) el = el.parentElement;
    const rico = el?.closest?.(".dn-rico, .dn-rico-titulo");
    if (rico && svg.contains(rico)) ricoAtivo = rico;
  };
  ouvir(document, "selectionchange", guardarRico);

  $("#b-undo").onclick = desfazer;
  // Etapa num menu preso ao botão, no canto (20/12/2026): abre ao passar o mouse e fecha ao sair do botão e do menu;
  // o clique continua abrindo (tela de toque)
  let etT = 0, etMenu = null, etAbrindo = false;
  const sairEtapa = () => { clearTimeout(etT); etT = setTimeout(() => { if (!$("#b-etapa")?.matches(":hover") && !etMenu?.matches(":hover")) etMenu?._fechar?.(); }, 300); };
  const abrirEtapa = async (bt, porClique) => {
    if (etMenu?.isConnected || etAbrindo) return;
    etAbrindo = true;
    let pi = p; try { pi = await api(`/api/design/projects/${p.id}`); } catch {}
    etAbrindo = false;
    if (!porClique && !bt.matches(":hover")) return; // o mouse já saiu enquanto lia a etapa
    const atual = pi?.vez?.manual || "auto";
    etMenu = menuEm(bt, ETAPAS_BOARD.map(([v, t, d]) => [v, t, d]), (v) => { if (v !== atual) aplicarEtapaBoard(pi, v); }, undefined, (m) => {
      m.classList.add("cl-menu-esc");
      m.querySelectorAll("[data-v]").forEach((b) => { const on = b.dataset.v === atual; b.classList.toggle("on", on); b.setAttribute("aria-checked", on); const [ico, cor] = ETAPA_VIS[b.dataset.v] || ETAPA_VIS.manter; b.insertAdjacentHTML("afterbegin", ic(ico)); b.firstElementChild.style.color = cor; });
    });
    etMenu.onpointerenter = () => clearTimeout(etT);
    etMenu.onpointerleave = sairEtapa;
  };
  $("#b-etapa").onpointerenter = (e) => { if (e.pointerType === "touch") return; clearTimeout(etT); const bt = e.currentTarget; etT = setTimeout(() => abrirEtapa(bt), 120); };
  $("#b-etapa").onpointerleave = sairEtapa;
  $("#b-etapa").onclick = (e) => { const bt = e.currentTarget; bt.blur(); clearTimeout(etT); abrirEtapa(bt, true); };
  $("#b-redo").onclick = refazer;
  $("#b-salvo").onclick = () => gravarAgora(false); // tentar de novo depois de uma falha
  // Ctrl+S grava na hora
  const salvarAtalho = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); gravarAgora(false); } };
  ouvir(document, "keydown", salvarAtalho);
  $("#b-folder").onclick = () => api(`/api/design/projects/${id}/folder`, { method: "POST" });
  // Claude no Board (21/12/2026): igual ao da Montagem; o clique abre a conversa do projeto no chat, a seta deixa escolher o app
  // o board não é um projeto de vídeo (sem /api/projects/<id>/sessions): o chat retoma sozinho a última conversa dele; o app abre essa mesma sessão
  const claudeDoBoard = async (onde) => {
    if (onde === "chat") { if (document.body.classList.contains("chat-aberto")) document.querySelector("#chat-painel textarea")?.focus(); else document.getElementById("lat-chat")?.click(); return; }
    try {
      const u = await api("/api/chat/ultima?id=" + encodeURIComponent(id)).catch(() => ({}));
      if (!u?.id) return toast("Ainda não há conversa deste board: converse no chat primeiro e depois abra no app");
      await api(`/api/chat/sessao/${u.id}/abrir-app`, { method: "POST", body: {} }); toast("Abrindo a sessão no app do Claude…");
    } catch (e) { if (!avisoSemClaude(e)) toast("Não consegui abrir no app do Claude."); }
  };
  $("#b-chat-proj").onclick = (e) => { e.currentTarget.blur(); claudeDoBoard("chat"); };
  $("#b-chat-seta").onclick = (e) => menuEm(e.currentTarget, [
    ["chat", "No chat do EditClau", "Abre a conversa do board ao lado", false, null, "claude"],
    ["app", "No app do Claude", "Abre a mesma sessão no app", false, null, "abrir"]], (v) => claudeDoBoard(v));
  $("#b-exportar").onclick = () => exportarProjetoModal({ lado: "design", id, nome: p.name });
  // Centralizar: enquadra todos os nós na tela e devolve a barra lateral à posição de origem.
  $("#b-reset").onclick = () => {
    const s = $("#d-side");
    s.style.left = ""; s.style.top = ""; s.style.transform = ""; s.style.removeProperty("--d-side-x"); // sem a medida velha, a barra volta a sair de baixo do chat
    try { localStorage.removeItem("editclau.design.side"); } catch {}
    const ns = board.nos || [];
    if (!ns.length) { view = { x: 40, y: 40, z: 1 }; aplicarView(); salvarView(); return; }
    const x1 = Math.min(...ns.map((n) => n.x)) - 70, y1 = Math.min(...ns.map((n) => n.y)) - 40;
    const x2 = Math.max(...ns.map((n) => n.x + noLarg(n))) + 70, y2 = Math.max(...ns.map((n) => n.y + noAlt(n))) + 40;
    const w = svg.clientWidth, h = svg.clientHeight;
    const z = Math.max(0.02, Math.min(1.4, Math.min(w / (x2 - x1), h / (y2 - y1))));
    view = { z, x: (w - (x2 - x1) * z) / 2 - x1 * z, y: (h - (y2 - y1) * z) / 2 - y1 * z };
    aplicarView(); salvarView();
  };

  cleanup = () => {
    gravarAgora(true); // sair da tela não pode engolir a última mudança
    clearTimeout(saveT); clearInterval(pollT); clearInterval(pollIA); clearInterval(pollSaidas);
    for (const tirar of ouvintes) tirar();
    ouvintes.length = 0;
  };
  // setTimeout em vez de requestAnimationFrame: o rAF não dispara com a aba em segundo plano.
  setTimeout(() => { aplicarView(); desenhar(); marcar(); }, 0);
  ouvir(window, "resize", aplicarView);
  if (somenteVer) {
    // popup dos cards: quem está fora (o pai) arrasta e dá zoom por aqui; o canvas só é mostrado, nada é salvo
    let moveu = false;
    const enquadrar = () => {
      const ns = board.nos || [], w = svg.clientWidth, h = svg.clientHeight; if (!ns.length || !w) return;
      const x1 = Math.min(...ns.map((n) => n.x)) - 40, y1 = Math.min(...ns.map((n) => n.y)) - 40;
      const x2 = Math.max(...ns.map((n) => n.x + noLarg(n))) + 40, y2 = Math.max(...ns.map((n) => n.y + noAlt(n))) + 40;
      const z = Math.max(0.05, Math.min(1.2, Math.min(w / (x2 - x1), h / (y2 - y1))));
      view = { z, x: (w - (x2 - x1) * z) / 2 - x1 * z, y: (h - (y2 - y1) * z) / 2 - y1 * z };
      aplicarView();
    };
    window.__ecVer = {
      pan(dx, dy) { moveu = true; view.x += dx; view.y += dy; aplicarView(); },
      zoom(mult, mx, my) { moveu = true; const z0 = view.z, z = Math.max(0.05, Math.min(2, z0 * mult)); view.x = mx - ((mx - view.x) / z0) * z; view.y = my - ((my - view.y) / z0) * z; view.z = z; aplicarView(); },
      pronto: true,
    };
    setTimeout(enquadrar, 60); setTimeout(() => { if (!moveu) enquadrar(); }, 500); setTimeout(() => { if (!moveu) enquadrar(); }, 1400); // as imagens chegam depois e mudam as alturas
  }
}

// ---------------- Encerramentos prontos das empresas (13/11/2026). Desde 01/12/2026 não há tela própria: ficam na seção
// Encerramentos de cada marca (marcas-ui.js) e a etapa Fechamento/CTA da Montagem escolhe deles (mesmos dados, /api/encerramentos).
const ENC_FMT_ORDEM = ["9:16", "4:5", "1:1", "4:3", "16:9"];
const encDuracao = (t) => (t >= 60 ? `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, "0")}` : `${Math.round((t || 0) * 10) / 10} s`);
const encTamanho = (b) => (b >= 1073741824 ? (b / 1073741824).toFixed(1) + " GB" : (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + " MB");
// janela das pastas do banco (a aba e a Montagem usam esta): cada subpasta vira uma empresa; a pasta pode ter uma empresa só para ela
function bancoEncPastas(dados, aoMudar, aoFechar) {
  const md = document.createElement("div"); md.className = "modal";
  let d = dados || { pastas: [], faltando: [] };
  const pinta = () => {
    md.innerHTML = `<div class="in refform"><h3 style="margin:0">Pastas do banco de encerramentos</h3>
      <p class="sub" style="margin:0">Cadastre a pasta onde estão os encerramentos. Por padrão cada <b>subpasta</b> vira uma marca (<code>Marca A</code>, <code>Marca B</code>…). Se a pasta é de uma marca só, escreva o nome dela no campo <b>Marca</b>. O banco só aponta para os arquivos: nada é copiado, e o que você colocar na pasta depois aparece sozinho.</p>
      ${(d.pastas || []).length ? `<ul class="mg-enc-pastas">${d.pastas.map((p, i) => `<li><code style="word-break:break-all">${esc(p.caminho)}</code>${p.existe ? "" : ` <span class="chip aviso">não encontrada</span>`}
        <div class="row" style="margin-top:6px;gap:8px;align-items:center"><label style="flex:1;margin:0">Marca<input data-pemp="${i}" value="${esc(p.empresa || "")}" placeholder="vazio = cada subpasta é uma marca" /></label><button class="ghost mini" data-pdel="${i}">Tirar</button></div></li>`).join("")}</ul>` : `<p class="mute" style="margin:0">Nenhuma pasta cadastrada.</p>`}
      ${(d.faltando || []).length ? `<p class="hint" style="margin:0">Arquivos avulsos que não foram encontrados: use "Vincular…" na aba Encerramentos ou tire da lista.</p>` : ""}
      <div class="row" style="justify-content:space-between"><button data-padd>${ic("pasta")} Adicionar pasta…</button><button class="ghost" data-x>Fechar</button></div></div>`;
  };
  const muda = (n) => { d = n; aoMudar && aoMudar(n); pinta(); };
  pinta(); document.body.appendChild(md);
  md.onclick = async (ev) => {
    if (ev.target === md || ev.target.closest("[data-x]")) { md.remove(); aoFechar && aoFechar(); return; }
    try {
      if (ev.target.closest("[data-padd]")) { const p = await escolherCaminho("pasta", "Escolher a pasta dos encerramentos"); if (!p) return; muda(await api("/api/encerramentos/pasta", { method: "POST", body: { caminho: p } })); return; }
      const pd = ev.target.closest("[data-pdel]"); if (pd) muda(await api("/api/encerramentos/pasta?i=" + pd.dataset.pdel, { method: "DELETE" }));
    } catch (er) { toast(er.message); }
  };
  md.onchange = async (ev) => {
    const i = ev.target.dataset?.pemp; if (i == null) return;
    try { muda(await api("/api/encerramentos/pasta", { method: "POST", body: { caminho: d.pastas[+i].caminho, empresa: ev.target.value.trim() } })); toast("Marca da pasta salva"); } catch (er) { toast(er.message); }
  };
}
// adiciona arquivos soltos ao banco, todos na mesma empresa
function bancoEncAdicionar(caminhos, dados, aoMudar) {
  const md = document.createElement("div"); md.className = "modal";
  md.innerHTML = `<div class="in refform"><h3 style="margin:0">Adicionar ao banco de encerramentos</h3>
    <ul class="mg-enc-pastas">${caminhos.map((c) => `<li><code style="word-break:break-all">${esc(c)}</code></li>`).join("")}</ul>
    <label>Marca<input data-ep list="enc-emps2" placeholder="ex.: Marca A, Marca B" /><datalist id="enc-emps2">${((dados && dados.empresas) || []).map((x) => `<option value="${esc(x)}">`).join("")}</datalist></label>
    <p class="hint" style="margin:0">O nome de cada encerramento vem do nome do arquivo. Arquivos com o mesmo nome e formatos diferentes (9x16, 16x9…) ficam no mesmo cartão. Depois dá para mudar o nome e a marca.</p>
    <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Cancelar</button><button class="primary" data-ok>Adicionar</button></div></div>`;
  document.body.appendChild(md);
  md.onclick = async (ev) => {
    if (ev.target === md || ev.target.closest("[data-x]")) { md.remove(); return; }
    if (!ev.target.closest("[data-ok]")) return;
    const empresa = md.querySelector("[data-ep]").value.trim();
    try { let r = null; for (const c of caminhos) r = await api("/api/encerramentos/avulso", { method: "POST", body: { caminho: c, empresa } }); md.remove(); toast(caminhos.length === 1 ? "Encerramento adicionado" : `${caminhos.length} encerramentos adicionados`); aoMudar && aoMudar(r); }
    catch (er) { toast(er.message); }
  };
}
// cartão de um encerramento (Marcas e lista "sem marca"): miniatura que toca seguindo o mouse (encLigarScrub) e clique abre encAbrirViewer
function encCardHtml(g) {
  const v = g.versoes[0], rest = Math.round((v.duracao || 0) * 50) / 100;
  return `<article class="mg-enc-card enc-card" data-eg="${esc(g.id)}">
      <div class="mg-enc-v ${v.alpha ? "alfa" : ""}" data-rest="${rest}" title="Passe o mouse para ver · clique para abrir">${v.previa ? `<video src="${esc(v.previa)}#t=${rest || 0.1}" muted playsinline preload="auto"></video><div class="scrub"><i></i></div>` : `<span class="mg-enc-prep">preparando a prévia…</span>`}
        <span class="mg-enc-info">${esc(encDuracao(v.duracao))}${v.audio ? " · com som" : ""}</span></div>
      <div class="mg-enc-t"><div class="bv-top">${v.alpha ? `<span class="chip" title="Fundo transparente: entra por cima do último plano">transparente</span>` : ""}</div>
        <b class="mg-enc-nome">${esc(g.titulo)}</b>
        <div class="mg-enc-fmts">${g.versoes.map((x) => `<span class="mg-enc-fmt" title="${esc(x.nome)}">${esc(x.formato)}${x.alpha ? " ◐" : ""}</span>`).join("")}</div></div>
    </article>`;
}
// passar o mouse reproduz seguindo o cursor (esquerda = começo, direita = fim), como nas miniaturas dos cards de vídeo
function encLigarScrub(el) {
  el.addEventListener("pointermove", (ev) => {
    const th = ev.target.closest?.(".mg-enc-v"), v = th?.querySelector("video"); if (!v || !v.duration) return;
    const r = th.getBoundingClientRect(), x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
    if (!v._scrub) { v._scrub = true; v.addEventListener("seeked", () => { if (v._want != null && Math.abs(v.currentTime - v._want) > 0.05) v.currentTime = v._want; }); }
    v._want = x * v.duration; if (!v.seeking) v.currentTime = v._want;
    th.classList.add("scrubbing"); const bar = th.querySelector(".scrub i"); if (bar) bar.style.width = x * 100 + "%";
  });
  el.addEventListener("pointerout", (ev) => {
    const th = ev.target.closest?.(".mg-enc-v"); if (!th || th.contains(ev.relatedTarget)) return;
    th.classList.remove("scrubbing"); const v = th.querySelector("video"), r = +th.dataset.rest || 0.1; if (v && v.duration) { v._want = r; if (!v.seeking) v.currentTime = r; }
  });
}
// visualizador: o encerramento em tamanho grande, com as versões, os dados e a edição (nome, marca, tirar). aoMudar() depois de salvar/tirar.
async function encAbrirViewer(gid, aoMudar) {
  let enc; try { enc = await api("/api/encerramentos"); } catch (er) { toast(er.message); return; }
  try { enc.marcas = ((await api("/api/marcas")).marcas || []).map((m) => m.nome); } catch {}
  const aberto = { gid, i: 0, editando: false };
  const md = document.createElement("div"); md.className = "modal enc-viewer"; document.body.appendChild(md);
  const versaoDe = (g, i) => g.versoes[i] || g.versoes[0];
  const pinta = () => {
    const g = (enc.grupos || []).find((x) => x.id === aberto.gid); if (!g) { md.remove(); return; }
    const v = versaoDe(g, aberto.i);
    const pasta = (enc.pastas || []).find((p) => v.caminho.toLowerCase().startsWith(p.caminho.toLowerCase()));
    md.innerHTML = `<div class="in enc-v-in">
      <div class="enc-v-media ${v.alpha ? "alfa" : ""}">${v.previa ? `<video src="${esc(v.previa)}" controls autoplay loop playsinline></video>` : `<span class="mg-enc-prep">preparando a prévia…</span>`}</div>
      <div class="enc-v-info">
        <div class="bv-top"><span class="chip emp">${esc(g.empresa)}</span>${v.alpha ? `<span class="chip" title="Fundo transparente: entra por cima do último plano">transparente</span>` : ""}</div>
        <h3 style="margin:6px 0 8px">${esc(g.titulo)}</h3>
        <div class="mg-enc-fmts" style="margin-bottom:10px">${g.versoes.map((x, i) => `<button type="button" class="mg-enc-fmt ${x === v ? "on" : ""}" data-ev="${i}" title="${esc(x.nome)}">${esc(x.formato)}${x.alpha ? " ◐" : ""}</button>`).join("")}</div>
        <dl class="enc-dl"><dt>Arquivo</dt><dd>${esc(v.nome)}</dd><dt>Formato</dt><dd>${esc(v.formato)} · ${v.w}×${v.h}</dd><dt>Duração</dt><dd>${esc(encDuracao(v.duracao))}</dd>
          <dt>Som</dt><dd>${v.audio ? "tem som" : "sem som"}</dd><dt>Fundo</dt><dd>${v.alpha ? "transparente (entra por cima do último plano)" : v.canalAlfa ? "tem canal alfa, mas o fundo é opaco (tela cheia)" : "tela cheia"}</dd>
          <dt>Tamanho</dt><dd>${esc(encTamanho(v.tamanho))} · ${esc(v.codec)}</dd></dl>
        <div class="mute" style="word-break:break-all;font-size:11px;margin:8px 0 12px">${esc(v.caminho)}</div>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="ghost" data-ab>${ic("pasta")} Mostrar no Explorador</button>
          ${v.avulso ? `<button class="ghost" data-ed>${ic("editar")} Editar nome e marca</button><button class="ghost" data-rm>Tirar da marca</button>` : ""}</div>
        ${v.avulso ? "" : `<p class="hint" style="margin:10px 0 0">${pasta ? `Vem da pasta <code>${esc(pasta.caminho)}</code>.` : "Vem de uma pasta cadastrada."} Para mudar o nome ou a marca, renomeie o arquivo ou mova para outra subpasta no Explorador (ou mude a marca da pasta em <b>Pastas…</b>): a lista atualiza sozinha.</p>`}
        ${aberto.editando && v.avulso ? `<div class="refform" style="margin-top:12px"><label>Marca<input data-ee list="enc-emps3" value="${esc(g.empresa === "Sem marca" ? "" : g.empresa)}" /><datalist id="enc-emps3">${(enc.marcas || enc.empresas || []).map((x) => `<option value="${esc(x)}">`).join("")}</datalist></label>
          <label>Nome<input data-en value="${esc(g.titulo)}" /></label><div class="row" style="justify-content:flex-end;gap:8px"><button class="ghost" data-ec>Cancelar</button><button class="primary" data-es>Salvar</button></div></div>` : ""}
      </div><button class="ghost ico enc-v-x" data-x title="Fechar">${ic("fechar")}</button></div>`;
  };
  md.onclick = async (ev) => {
    const t = ev.target, gr = (enc.grupos || []).find((x) => x.id === aberto.gid), v = gr && versaoDe(gr, aberto.i);
    if (t === md || t.closest("[data-x]")) { md.remove(); return; }
    if (!gr) return;
    const ver = t.closest("[data-ev]"); if (ver) { aberto.i = +ver.dataset.ev; aberto.editando = false; pinta(); return; }
    try {
      if (t.closest("[data-ab]")) { await api("/api/encerramentos/abrir", { method: "POST", body: { caminho: v.caminho } }); return; }
      if (t.closest("[data-ed]")) { aberto.editando = true; pinta(); return; }
      if (t.closest("[data-ec]")) { aberto.editando = false; pinta(); return; }
      if (t.closest("[data-es]")) {
        const empresa = md.querySelector("[data-ee]").value.trim(), nome = md.querySelector("[data-en]").value.trim();
        for (const x of gr.versoes.filter((q) => q.avulso)) await api("/api/encerramentos/avulso", { method: "POST", body: { caminho: x.caminho, empresa, nome } });
        toast("Salvo"); md.remove(); aoMudar && aoMudar(); return;
      }
      if (t.closest("[data-rm]")) {
        if (!await confirmar(`Tirar "${gr.titulo}" da marca? O arquivo continua no computador, só deixa de aparecer aqui e na Montagem.`)) return;
        for (const x of gr.versoes.filter((q) => q.avulso)) await api("/api/encerramentos/avulso?caminho=" + encodeURIComponent(x.caminho), { method: "DELETE" });
        md.remove(); toast("Encerramento tirado da marca"); aoMudar && aoMudar();
      }
    } catch (er) { toast(er.message); }
  };
  pinta();
}
// abas do Banco de áudio (04/12/2026): Sons (os arquivos das pastas de áudio) | Estilos sonoros (S50–S59, o jeito do som do vídeo)
function abasAudio(on) {
  const b = (k, href, l) => `<a href="${href}" class="bv-motor-btn ${on === k ? "on" : ""}">${l}</a>`;
  return `<div class="seg bv-motor">${b("sons", "#/audio", "Sons")}${b("estilos", "#/audio/estilos", "Estilos sonoros")}</div>`;
}
// exemplo audível de um estilo sonoro (04/12/2026): um tocador só para a página toda; o botão [data-esplay] toca/pausa e mostra o progresso.
// Serve aos cartões do Banco de áudio e à grade da etapa Áudio da Montagem (lá ele fica dentro do botão do estilo, por isso o clique é tratado na captura e não escolhe o estilo).
const esPlayer = { a: null, url: "" };
function esPlayBtn(url, rotulo) {
  if (!url) return "";
  const on = esPlayer.a && esPlayer.url === url && !esPlayer.a.paused; // a tela pode ser redesenhada no meio do exemplo (ex.: escolher o estilo na Montagem)
  return `<span role="button" tabindex="0" class="es-play ${on ? "tocando" : ""}" data-esplay="${esc(url)}" title="Ouvir o exemplo${rotulo ? " do " + esc(rotulo) : ""}" aria-label="Ouvir o exemplo">${ic(on ? "pause" : "play")}<i class="es-prog"></i></span>`;
}
function esPinta() {
  document.querySelectorAll("[data-esplay]").forEach((b) => {
    const on = esPlayer.a && b.dataset.esplay === esPlayer.url && !esPlayer.a.paused;
    b.classList.toggle("tocando", !!on); b.innerHTML = ic(on ? "pause" : "play") + `<i class="es-prog"></i>`;
    const p = esPlayer.a && b.dataset.esplay === esPlayer.url && esPlayer.a.duration ? esPlayer.a.currentTime / esPlayer.a.duration : 0;
    b.style.setProperty("--p", p);
  });
}
function esParar() { if (esPlayer.a) { esPlayer.a.pause(); esPlayer.a = null; esPlayer.url = ""; esPinta(); } }
function esTocar(url) {
  if (esPlayer.a && esPlayer.url === url) { esPlayer.a.paused ? esPlayer.a.play() : esPlayer.a.pause(); return esPinta(); }
  esParar();
  const a = new Audio(url); esPlayer.a = a; esPlayer.url = url;
  a.ontimeupdate = () => document.querySelectorAll("[data-esplay]").forEach((b) => b.dataset.esplay === url && b.style.setProperty("--p", a.duration ? a.currentTime / a.duration : 0));
  a.onended = () => { esPlayer.a = null; esPlayer.url = ""; esPinta(); };
  a.onpause = a.onplay = esPinta;
  a.play().catch((e) => toast("Não deu para tocar o exemplo: " + e.message));
}
document.addEventListener("click", (ev) => { const b = ev.target.closest && ev.target.closest("[data-esplay]"); if (!b) return; ev.preventDefault(); ev.stopPropagation(); esTocar(b.dataset.esplay); }, true);
document.addEventListener("keydown", (ev) => { const b = ev.target.closest && ev.target.closest("[data-esplay]"); if (!b || (ev.key !== "Enter" && ev.key !== " ")) return; ev.preventDefault(); ev.stopPropagation(); esTocar(b.dataset.esplay); }, true);
window.addEventListener("hashchange", esParar);
async function renderEstilosSom() {
  app.innerHTML = `<div class="topo-fixo"><div class="hero"><h1>Banco de áudio</h1></div>${abasAudio("estilos")}</div><div class="area-rola"><div id="es-lista"><div class="empty">Carregando…</div></div></div>`;
  let r; try { r = await api("/api/audio/estilos"); } catch (e) { $("#es-lista").innerHTML = avisoUi("erro", "Não deu para abrir os estilos sonoros", esc(e.message)); return; }
  const tira = (t) => esc(String(t).split(String.fromCharCode(96)).join("")).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  $("#es-lista").innerHTML = `<p class="sub" style="margin:0 0 14px;max-width:820px">O jeito do som do vídeo inteiro: quantos efeitos entram, de que tipo, em que volume, que trilha e quanto seguir a batida. Um por vídeo, para o som não virar mistura. Escolha na etapa <b>Áudio</b> da Montagem ou peça numa nota da revisão (ex.: "som no estilo S53"). Para mudar ou criar um estilo, peça ao Claude: eles ficam no <code>estilos-sonoros.md</code> do EditClau. O ${ic("play")} na capa toca um exemplo curto de cada estilo (trilha e efeitos do banco gratuito; a voz é de locutor de IA, só para mostrar como a trilha abaixa na fala).</p>
    <div class="es-barra"><button type="button" class="ghost mini" id="es-todos" data-aberto="0">Mostrar todos os detalhes</button></div>
    <div class="es-grid">${(r.estilos || []).map((e) => `<div class="box es-card">${e.capa ? `<div class="es-capa" style="background-image:url('${esc(e.capa)}')"><span class="es-selo">${esc(e.code)}</span>${esPlayBtn(e.audio, e.code)}</div>` : ""}<div class="es-top">${e.capa ? "" : `<span class="es-code">${esc(e.code)}</span>${esPlayBtn(e.audio, e.code)}`}<b>${esc(e.name)}</b></div><p class="es-tom">${esc(e.tom)}</p><div class="es-det" hidden><ul>${e.bullets.map((x) => `<li>${tira(x)}</li>`).join("")}</ul></div><button type="button" class="ghost mini es-ver" data-esver aria-expanded="false"><span>Ver detalhes</span>${ic("seta")}</button></div>`).join("") || `<div class="empty">Nenhum estilo sonoro encontrado.</div>`}</div>`;
  // detalhes de cada estilo: recolhidos por padrão (11/12/2026); o botão de cima abre ou fecha todos
  const alterna = (card, abrir) => { const d = $(".es-det", card), b = $(".es-ver", card); if (!d || !b) return; d.hidden = !abrir; b.setAttribute("aria-expanded", String(abrir)); b.classList.toggle("aberto", abrir); $("span", b).textContent = abrir ? "Ocultar detalhes" : "Ver detalhes"; };
  $("#es-lista").addEventListener("click", (e) => {
    const bt = e.target.closest("[data-esver]"); if (bt) { const c = bt.closest(".es-card"); alterna(c, $(".es-det", c).hidden); return; }
    const todos = e.target.closest("#es-todos"); if (todos) { const abrir = todos.dataset.aberto !== "1"; todos.dataset.aberto = abrir ? "1" : "0"; todos.textContent = abrir ? "Recolher todos os detalhes" : "Mostrar todos os detalhes"; $("#es-lista").querySelectorAll(".es-card").forEach((c) => alterna(c, abrir)); }
  });
}
async function renderAudio(force) {
  app.innerHTML = `
    <div class="topo-fixo"><div class="hero">
      <h1>Banco de áudio</h1>
    </div>
    ${abasAudio("sons")}
    <div class="toolbar">
      <input id="aq" type="search" placeholder="Buscar: whoosh, corporativo, batida…" />
      <label class="vscale">Ordenar <select id="asort"><option value="nome">Nome</option><option value="dur">Duração</option><option value="rec">Mais recentes</option><option value="pasta">Pasta</option></select></label>
      <button id="a-atualizar" class="ico" title="Atualizar lista">${ic("atualizar")}</button>
      <span class="hint" id="acount" style="margin:0"></span>
      <span style="flex:1"></span>
      <label class="ap-vol ap-vol-topo" title="Volume dos sons do banco">${ic("som")}<input type="range" id="ap-vol" min="0" max="1" step="0.05" value="${(() => { const v = parseFloat(localStorage.getItem("editclau.audioVol")); return isFinite(v) ? v : 0.9; })()}" /></label>
      <button class="ghost prog-bt" id="a-premiere" title="Painel do EditClau no Premiere: instalar ou ver a conexão"><img class="prog-logo" src="/static/programas/premiere.svg" alt="" draggable="false" /><span>Premiere</span><i class="pr-luz"></i></button>
      <button class="ghost prog-bt breve" id="a-davinci" title="Painel do EditClau no DaVinci Resolve: em desenvolvimento"><img class="prog-logo" src="/static/programas/davinci.svg" alt="" draggable="false" /><span>DaVinci</span><i class="prog-breve">em breve</i></button>
      <button class="ghost" id="a-extrair" title="Escolher uma pasta com vídeos e tirar o som de cada um para o Banco de áudio">${rot("filme", "Extrair som de vídeos")}</button>
      <button class="ghost ico" id="a-pastas" title="Pastas de áudio (onde o banco procura músicas e efeitos)">${ic("pasta")}</button>
    </div></div>
    <div class="area-rola"><div class="hub-wrap">
      <div id="alist"><div class="empty">Procurando áudios…</div></div>
      <aside class="fside" id="afiltros"></aside>
    </div>
    </div>
    <div class="aplayer" id="aplayer" hidden>
      <button class="primary ico" id="ap-play" title="Play / pause">${ic("play")}</button>
      <div class="ap-info" id="ap-ir" title="Ir até este áudio na lista"><b id="ap-name"></b><span id="ap-path"></span></div>
      <span class="ap-t" id="ap-t">0:00 / 0:00</span>
      <div class="ap-bar" id="ap-bar"><i id="ap-fill"></i></div>
      <button class="ghost ico" id="ap-close" title="Parar">${ic("fechar")}</button>
    </div>`;
  const recarregar = () => { cleanup(); cleanup = () => {}; renderAudio(true); };
  $("#a-pastas").onclick = () => audioPastasModal(recarregar);
  $("#a-premiere").onclick = () => premiereModal();
  // DaVinci (11/12/2026): o painel ainda não existe; o botão avisa e lembra que arrastar o áudio já funciona
  $("#a-davinci").onclick = () => toast("Painel do DaVinci Resolve em desenvolvimento: em breve no EditClau. Por enquanto, arraste o áudio daqui direto para a timeline do DaVinci.", 9000);
  // luz do botão Premiere (verde com o Premiere conectado); o botão Pr de cada áudio só aparece nesse caso
  const luzPr = () => api("/api/premiere/estado").then((r) => { $("#a-premiere")?.classList.toggle("on", !!r.painel); $("#alist")?.classList.toggle("pr-on", !!r.painel); }).catch(() => {});
  luzPr(); const tPr = setInterval(luzPr, 3000);
  let data;
  try { data = await api("/api/audio" + (force ? "?atualizar=1" : "")); } catch (e) { $("#alist").innerHTML = avisoUi("erro", "Não deu para abrir o banco de áudio", esc(e.message)); return; }
  const list = data.list, pls = data.playlists || [];
  $("#a-extrair").onclick = () => extrairSonsModal(data.roots, recarregar);
  if (aud.pl && !pls.some((p) => p.id === aud.pl)) aud.pl = null;
  if (!data.roots.length) { $("#alist").innerHTML = vazioUi("audio", "Nenhuma pasta de áudio ainda", "Aponte onde ficam as suas músicas e efeitos.", `<button class="primary bt-m" id="a-pastas2">Escolher pastas de áudio</button>`); $("#a-pastas2").onclick = () => audioPastasModal(recarregar); return; }
  const byF = new Map(list.map((a) => [a.f, a]));
  list.forEach((a) => (a.pasta = pastaDe(a)));
  const FA = [
    { key: "origem", label: "Origem", of: (a) => a.root },
    { key: "ext", label: "Formato", of: (a) => a.ext, lab: (v) => v.toUpperCase() },
  ];
  // árvore de pastas (filtro "Pastas"): marcar uma pasta inclui as subpastas dela
  const nos = new Map(); // chave → { key, label, n, filhos: Set }
  for (const a of list) {
    const partes = a.pasta.split(" › ");
    partes.forEach((p, i) => {
      const key = partes.slice(0, i + 1).join(" › ");
      if (!nos.has(key)) { nos.set(key, { key, label: p, n: 0, filhos: new Set() }); if (i) nos.get(partes.slice(0, i).join(" › ")).filhos.add(key); }
      nos.get(key).n++;
    });
  }
  const topo = [...nos.values()].filter((n) => !n.key.includes(" › "));
  aud.f.pasta = (aud.f.pasta || []).filter((k) => nos.has(k));
  FA.forEach((f) => { f.opts = [...new Set(list.map(f.of))].sort((a, b) => a.localeCompare(b, "pt")); aud.f[f.key] = (aud.f[f.key] || []).filter((v) => f.opts.includes(v)); });
  $("#asort").value = aud.sort;

  const visible = () => {
    const words = aud.q.split(/\s+/).filter(Boolean);
    const plItens = aud.pl ? new Set(pls.find((p) => p.id === aud.pl)?.itens || []) : null;
    const v = list.filter((a) => (!aud.fav || a.fav) && (!plItens || plItens.has(a.f)) && FA.every((f) => !aud.f[f.key]?.length || aud.f[f.key].includes(f.of(a)))
      && (!aud.f.pasta?.length || aud.f.pasta.some((s) => naPasta(a.pasta, s)))
      && words.every((w) => (a.name + " " + a.cat + " " + a.sub + " " + a.root).toLowerCase().includes(w)));
    const cmp = { nome: (a, b) => a.name.localeCompare(b.name, "pt"), dur: (a, b) => (a.dur ?? 1e9) - (b.dur ?? 1e9), rec: (a, b) => b.mtime - a.mtime, pasta: (a, b) => (a.root + a.cat + a.sub + a.name).localeCompare(b.root + b.cat + b.sub + b.name, "pt") }[aud.sort];
    return v.sort(cmp);
  };
  const drawFiltros = () => {
    const any = aud.fav || aud.pl || FA.some((f) => aud.f[f.key]?.length) || aud.f.pasta?.length;
    const grupo = (f) => {
      const sel = aud.f[f.key] || [], open = aud.open?.[f.key] ?? sel.length > 0;
      return `<section class="fgrp ${open ? "open" : ""}">
        <button class="fgrp-h" data-fopen="${f.key}" aria-expanded="${open}"><span class="arw">▸</span>${f.label}${sel.length ? `<span class="fsel">${sel.length}</span>` : ""}</button>
        <div class="fgrp-b">${f.opts.map((v) => `<label class="fopt" title="${esc(v)}"><input type="checkbox" data-f="${f.key}" data-v="${esc(v)}" ${sel.includes(v) ? "checked" : ""}/><span>${esc(f.lab ? f.lab(v) : v)}</span><span class="n">${list.filter((a) => f.of(a) === v).length}</span></label>`).join("")}</div></section>`;
    };
    // árvore: com uma origem só, começa direto nas pastas dela; pastas da origem escolhida (se houver)
    const selP = aud.f.pasta || [], openP = aud.open?.pasta ?? true;
    const raizes = (topo.length === 1 ? [...topo[0].filhos].map((k) => nos.get(k)) : topo).filter((n) => !aud.f.origem?.length || aud.f.origem.includes(n.key.split(" › ")[0]));
    const no = (n, d) => {
      const filhos = [...n.filhos].map((k) => nos.get(k)).sort((a, b) => a.label.localeCompare(b.label, "pt", { numeric: true })), aberto = !!aud.tOpen[n.key];
      const marcado = selP.includes(n.key), herdado = !marcado && selP.some((s) => naPasta(n.key, s));
      return `<div class="tno" style="--d:${d}">${filhos.length ? `<button class="tarw ${aberto ? "on" : ""}" data-topen="${esc(n.key)}" title="${aberto ? "Recolher" : "Ver subpastas"}">▸</button>` : `<span class="tarw"></span>`}<label class="fopt" title="${esc(n.key)}"><input type="checkbox" data-pasta="${esc(n.key)}" ${marcado || herdado ? "checked" : ""} ${herdado ? "disabled" : ""}/><span>${esc(n.label)}</span><span class="n">${n.n}</span></label></div>`
        + (aberto ? filhos.map((f) => no(f, d + 1)).join("") : "");
    };
    $("#afiltros").innerHTML = `<div class="fside-h"><span>Filtros</span>${any ? `<button class="ghost fclear" data-fclear>Limpar</button>` : ""}</div>
      <label class="fopt fav"><input type="checkbox" id="afav" ${aud.fav ? "checked" : ""}/><span>${ic("estrelacheia")} Só favoritos</span><span class="n">${list.filter((a) => a.fav).length}</span></label>
      <section class="fgrp open apl"><div class="fgrp-h apl-h"><span>Playlists</span><button class="ghost mini" data-plnova title="Criar uma playlist">+ Nova</button></div>
        <div class="fgrp-b">${pls.length ? `<label class="fopt"><input type="radio" name="aplf" data-plf="" ${!aud.pl ? "checked" : ""}/><span>Todas as faixas</span></label>` + pls.map((p) => `<div class="apl-l"><label class="fopt" title="${esc(p.nome)}"><input type="radio" name="aplf" data-plf="${p.id}" ${aud.pl === p.id ? "checked" : ""}/><span>${esc(p.nome)}</span><span class="n">${p.itens.length}</span></label><button class="ghost mini ico" data-plren="${p.id}" title="Renomear">${ic("editar")}</button><button class="ghost mini ico" data-pldel="${p.id}" title="Apagar a playlist (os áudios ficam)">${ic("lixo")}</button></div>`).join("") : `<p class="hint" style="margin:4px 0">Nenhuma ainda. Use ${ic("lista")} num áudio para pôr numa playlist.</p>`}</div></section>`
      + (topo.length > 1 ? grupo(FA[0]) : "")
      + `<section class="fgrp ${openP ? "open" : ""}">
          <button class="fgrp-h" data-fopen="pasta" aria-expanded="${openP}"><span class="arw">▸</span>Pastas${selP.length ? `<span class="fsel">${selP.length}</span>` : ""}</button>
          <div class="fgrp-b tree">${raizes.sort((a, b) => a.label.localeCompare(b.label, "pt", { numeric: true })).map((n) => no(n, 0)).join("")}</div></section>`
      + grupo(FA[1]);
  };

  // ---- lista (em páginas de 120) com forma de onda carregada quando a linha aparece
  let shown = 120, vis = [];
  const row = (a) => `<div class="arow ${cur?.f === a.f ? "cur" : ""}" data-f="${esc(a.f)}"${window.editclauJanela ? ' draggable="true" title="Arraste para o seu programa de edição"' : ""}>
      <button class="a-play" data-act="play" title="Ouvir">${ic(cur?.f === a.f && !au.paused ? "pause" : "play")}</button>
      <div class="a-info"><b title="${esc(a.name)}">${esc(a.name)}</b><span>${esc(a.root)} › ${esc(a.cat)}${a.sub ? " › " + esc(a.sub) : ""} · ${a.ext.toUpperCase()}</span></div>
      <div class="a-wave" data-act="seek"><canvas></canvas><i class="a-prog"></i></div>
      <span class="a-dur">${fmtDur(a.dur)}</span>
      <div class="a-acts">
        <button class="a-fav ${a.fav ? "on" : ""}" data-act="fav" title="${a.fav ? "Tirar dos favoritos" : "Favoritar"}">${ic(a.fav ? "estrelacheia" : "estrela")}</button>
        <button class="ico ${pls.some((p) => p.itens.includes(a.f)) ? "on" : ""}" data-act="pl" title="Pôr numa playlist${pls.filter((p) => p.itens.includes(a.f)).map((p, k) => (k ? ", " : ": ") + p.nome).join("")}">${ic("lista")}</button>
        <button data-act="copy" class="ico" title="Copiar caminho: ${esc(a.f)}">${ic("copiar")}</button>
        <button class="ghost ico" data-act="folder" title="Mostrar no Explorer${window.editclauJanela ? "" : " (dá para arrastar de lá para o seu programa de edição)"}">${ic("pasta")}</button>
        ${window.editclauJanela ? "" : `<button class="ico premiere" data-act="premiere" title="Inserir na agulha do Premiere (trilha de áudio livre)">${rot("inserir", "Pr")}</button>`}
      </div>
    </div>`;
  const draw = () => {
    vis = visible();
    $("#acount").textContent = vis.length === list.length ? `${list.length} áudio(s)` : `${vis.length} de ${list.length} áudio(s)`;
    $("#alist").innerHTML = vis.length ? `<div class="alist">${vis.slice(0, shown).map(row).join("")}</div>${vis.length > shown ? `<div class="row" style="justify-content:center;margin:14px 0"><button id="a-more">Mostrar mais (${vis.length - shown})</button></div>` : ""}`
      : vazioBusca("Nenhum áudio com esses filtros", "#aq,[data-fclear]", "Tente outra palavra ou limpe os filtros.");
    document.querySelectorAll(".arow").forEach((r) => io.observe(r));
  };

  const peaksOf = new Map(); let queue = [], running = 0;
  const paintWave = (r) => {
    const a = byF.get(r.dataset.f), pk = peaksOf.get(a.f), cv = $("canvas", r); if (!cv) return;
    const dpr = (window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr; const g = cv.getContext("2d"); g.scale(dpr, dpr);
    if (!pk?.length) { g.fillStyle = "rgba(142,154,198,.35)"; g.fillRect(0, h / 2, w, 1); return; }
    const cur = r.classList.contains("cur"); // a linha que está tocando fica acesa com brilho; as outras, mais suaves e sem brilho (lista longa)
    maOnda(g, pk, w, h, { dpr, alfa: cur ? 1 : 0.6, brilho: cur ? 7 : 0, folga: 1 });
  };
  const pump = () => {
    while (running < 4 && queue.length) {
      const r = queue.shift(), a = byF.get(r.dataset.f); if (!a || peaksOf.has(a.f)) continue;
      running++;
      api(`/api/audio/info?f=${encodeURIComponent(a.f)}`).then((i) => {
        a.dur = i.dur; peaksOf.set(a.f, i.peaks);
        document.querySelectorAll(".arow").forEach((el) => { if (el.dataset.f === a.f) { paintWave(el); $(".a-dur", el).textContent = fmtDur(a.dur); } });
      }).catch(() => peaksOf.set(a.f, [])).finally(() => { running--; pump(); });
    }
  };
  const io = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (!en.isIntersecting) return; io.unobserve(en.target);
    const a = byF.get(en.target.dataset.f);
    if (peaksOf.has(a.f)) paintWave(en.target); else { paintWave(en.target); queue.push(en.target); pump(); }
  }), { rootMargin: "200px" });

  // ---- reprodução: um só player para a aba inteira
  const au = new Audio(); au.volume = +$("#ap-vol").value; let cur = null;
  const curRow = () => cur && [...document.querySelectorAll(".arow")].find((r) => r.dataset.f === cur.f);
  const sync = () => {
    document.querySelectorAll(".arow").forEach((r) => { const on = cur && r.dataset.f === cur.f; if (r.classList.contains("cur") !== !!on) { r.classList.toggle("cur", !!on); paintWave(r); } $(".a-play", r).innerHTML = ic(on && !au.paused ? "pause" : "play"); if (!on) $(".a-prog", r).style.width = "0"; });
    $("#ap-play").innerHTML = ic(au.paused ? "play" : "pause");
  };
  // Barra de baixo (11/12/2026, pedido do editor): com a linha que toca à vista, a onda dela já mostra tudo e a barra
  // repetia; ela só aparece quando a linha sai da tela (rolou a lista, filtro). Clicar no nome volta até a linha.
  const barra = () => {
    const bar = $("#aplayer"); if (!bar) return;
    let mostra = !!cur;
    if (mostra) { const r = curRow(); if (r) { const b = r.getBoundingClientRect(), topo = document.querySelector("#app > .topo-fixo")?.getBoundingClientRect().bottom || 0; mostra = b.bottom < topo + b.height * 0.5 || b.top > innerHeight - b.height * 0.5; } /* embaixo do topo fixo conta como fora */ }
    if (bar.hidden === !mostra) return;
    bar.hidden = !mostra; app.style.paddingBottom = mostra ? "90px" : "";
  };
  if (window.__apBarra) { document.removeEventListener("scroll", window.__apBarra, true); removeEventListener("resize", window.__apBarra); }
  window.__apBarra = () => { if (!document.body.contains($("#aplayer"))) { document.removeEventListener("scroll", window.__apBarra, true); removeEventListener("resize", window.__apBarra); return; } barra(); };
  document.addEventListener("scroll", window.__apBarra, true); addEventListener("resize", window.__apBarra);
  const tick = () => {
    const d = au.duration || cur?.dur || 0, p = d ? (au.currentTime / d) * 100 : 0;
    $("#ap-t").textContent = `${fmtDur(au.currentTime)} / ${fmtDur(d)}`; $("#ap-fill").style.width = p + "%";
    const r = curRow(); if (r) $(".a-prog", r).style.width = p + "%";
    barra();
  };
  const play = (a, at) => {
    if (cur?.f !== a.f) { cur = a; au.src = audioUrl(a.f); $("#ap-name").textContent = a.name; $("#ap-path").textContent = `${a.root} › ${a.cat}${a.sub ? " › " + a.sub : ""}`; }
    barra();
    if (at != null) { const go = () => { au.currentTime = at * (au.duration || 0); }; au.readyState >= 1 ? go() : au.addEventListener("loadedmetadata", go, { once: true }); }
    au.play().catch(() => {});
  };
  au.addEventListener("timeupdate", tick); au.addEventListener("play", sync); au.addEventListener("pause", sync); au.addEventListener("ended", sync);
  $("#ap-play").onclick = () => cur && (au.paused ? au.play() : au.pause());
  $("#ap-close").onclick = () => { au.pause(); cur = null; $("#aplayer").hidden = true; app.style.paddingBottom = ""; sync(); };
  $("#ap-vol").oninput = (e) => { au.volume = +e.target.value; try { localStorage.setItem("editclau.audioVol", e.target.value); } catch {} };
  $("#ap-ir").onclick = () => { const r = curRow(); if (r) r.scrollIntoView({ block: "center", behavior: "smooth" }); else toast("Este áudio não aparece na lista com a busca ou o filtro de agora"); };
  // arrastar na forma de onda (ou na barra do player) percorre o áudio tocando, como no reprodutor de um editor
  const posX = (el, e) => { const r = el.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); };
  const arrastar = (el, e, aoMover) => {
    e.preventDefault(); el.setPointerCapture(e.pointerId); document.body.classList.add("dragging");
    const mover = (ev) => aoMover(posX(el, ev));
    const soltar = () => { el.removeEventListener("pointermove", mover); document.body.classList.remove("dragging"); };
    el.addEventListener("pointermove", mover); el.addEventListener("pointerup", soltar, { once: true }); el.addEventListener("pointercancel", soltar, { once: true });
  };
  const irPara = (x) => { if (au.duration) { au.currentTime = x * au.duration; tick(); } };
  $("#alist").addEventListener("pointerdown", (e) => {
    const w = e.target.closest(".a-wave"); if (!w || e.button !== 0) return;
    const a = byF.get(w.closest(".arow").dataset.f); if (!a) return;
    play(a, posX(w, e)); arrastar(w, e, (x) => cur?.f === a.f && irPara(x));
  });
  $("#ap-bar").addEventListener("pointerdown", (e) => { if (e.button !== 0 || !cur) return; irPara(posX(e.currentTarget, e)); if (au.paused) au.play().catch(() => {}); arrastar(e.currentTarget, e, irPara); });

  // na janela própria a linha inteira sai arrastada como o arquivo de verdade (10/12/2026), no lugar do botão Pr
  $("#alist").ondragstart = (e) => { const r = e.target.closest(".arow"); if (!r || !window.editclauJanela) return; e.preventDefault(); window.editclauJanela.arrastar(r.dataset.f); };
  $("#alist").onclick = async (e) => {
    if (e.target.id === "a-more") { shown += 120; draw(); return; }
    const b = e.target.closest("[data-act]"); if (!b) return;
    const a = byF.get(b.closest(".arow").dataset.f); if (!a) return;
    const act = b.dataset.act;
    if (act === "play") { if (cur?.f === a.f && !au.paused) au.pause(); else play(a); }
    if (act === "fav") { a.fav = !a.fav; b.classList.toggle("on", a.fav); b.innerHTML = ic(a.fav ? "estrelacheia" : "estrela"); api("/api/audio/fav", { method: "POST", body: { f: a.f, on: a.fav } }).catch((er) => toast(er.message)); if (aud.fav) draw(); drawFiltros(); }
    if (act === "pl") menuPlaylist(a.f, b, pls, () => { drawFiltros(); if (aud.pl) draw(); else b.classList.toggle("on", pls.some((p) => p.itens.includes(a.f))); });
    if (act === "copy") copyText(a.f, "Caminho copiado");
    if (act === "folder") api("/api/audio/folder", { method: "POST", body: { f: a.f } });
    if (act === "premiere") inserirNoPremiere(a, b);
  };
  $("#afiltros").onclick = async (e) => {
    if (e.target.closest("[data-fclear]")) { aud.f = {}; aud.fav = false; aud.pl = null; saveAud(); shown = 120; drawFiltros(); draw(); return; }
    const plMuda = async (body) => { try { const r = await api("/api/audio/playlists", { method: "POST", body }); pls.splice(0, pls.length, ...r.playlists); if (aud.pl && !pls.some((p) => p.id === aud.pl)) aud.pl = null; saveAud(); drawFiltros(); draw(); } catch (er) { toast(er.message); } };
    if (e.target.closest("[data-plnova]")) { perguntarTexto("Nome da playlist nova:").then((nome) => { if (nome?.trim()) plMuda({ acao: "criar", nome }); }); return; }
    const pr = e.target.closest("[data-plren]"); if (pr) { const p = pls.find((x) => x.id === pr.dataset.plren), pronto = perguntarTexto("Novo nome da playlist:", p?.nome || "").then((nome) => { if (nome?.trim()) plMuda({ acao: "renomear", id: p.id, nome }); }); return; }
    const pd = e.target.closest("[data-pldel]"); if (pd) { const p = pls.find((x) => x.id === pd.dataset.pldel); if (p && await confirmar(`Apagar a playlist "${p.nome}"? Os áudios continuam no banco.`)) plMuda({ acao: "apagar", id: p.id }); return; }
    const t = e.target.closest("[data-topen]");
    if (t) { aud.tOpen = { ...aud.tOpen, [t.dataset.topen]: !aud.tOpen[t.dataset.topen] }; if (!aud.tOpen[t.dataset.topen]) delete aud.tOpen[t.dataset.topen]; saveAud(); drawFiltros(); return; }
    const h = e.target.closest("[data-fopen]"); if (!h) return;
    const sec = h.parentElement, open = !sec.classList.contains("open");
    sec.classList.toggle("open", open); h.setAttribute("aria-expanded", open);
    aud.open = { ...aud.open, [h.dataset.fopen]: open }; saveAud();
  };
  $("#afiltros").onchange = (e) => {
    if (e.target.id === "afav") aud.fav = e.target.checked;
    if (e.target.dataset.plf !== undefined) aud.pl = e.target.dataset.plf || null;
    const pp = e.target.closest("[data-pasta]");
    if (pp) { const k = pp.dataset.pasta; aud.f.pasta = pp.checked ? [...(aud.f.pasta || []).filter((s) => !naPasta(s, k)), k] : (aud.f.pasta || []).filter((s) => s !== k); }
    const b = e.target.closest("[data-f]");
    if (b) { const k = b.dataset.f, v = b.dataset.v, c = aud.f[k] || []; aud.f[k] = b.checked ? [...c, v] : c.filter((x) => x !== v); aud.open = { ...aud.open, [k]: true }; }
    saveAud(); shown = 120; drawFiltros(); draw();
  };
  let qt; $("#aq").oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { aud.q = e.target.value.trim().toLowerCase(); shown = 120; draw(); }, 120); };
  $("#asort").onchange = (e) => { aud.sort = e.target.value; saveAud(); draw(); };
  $("#a-atualizar").onclick = () => { cleanup(); cleanup = () => {}; renderAudio(true); };
  const onKey = (e) => {
    if (["TEXTAREA", "INPUT", "SELECT"].includes(document.activeElement.tagName)) return;
    if (e.code === "Space" && cur) { e.preventDefault(); au.paused ? au.play() : au.pause(); }
  };
  document.addEventListener("keydown", onKey);
  // solta os eventos antes de esvaziar o áudio: o pause/timeupdate do esvaziamento chegaria com a tela já trocada
  cleanup = () => { clearInterval(tPr); ["timeupdate", "play", "pause", "ended"].forEach((ev) => { au.removeEventListener(ev, tick); au.removeEventListener(ev, sync); }); au.pause(); au.src = ""; io.disconnect(); document.removeEventListener("keydown", onKey); app.style.paddingBottom = ""; };
  drawFiltros(); draw();
}

// ================================================================ BANCO VISUAL
// Mesmo conteúdo e funções do menu visual do claude.ai: abas por categoria, busca, filtro de recorte,
// ficha em detalhe, combinação com pedido para o Claude, ritmo/CTA, referências novas e os arquivos .md.
let bancoData = null; // window.BANCO, carregado uma vez de banco-visual/catalogo.js
// lido como texto e rodado dentro de uma função: o catálogo declara `const`, e um segundo <script> na mesma tela
// falhava calado, deixando o banco com os dados antigos depois de um cadastro
const loadCatalogo = async () => {
  if (bancoData) return bancoData;
  const r = await fetch("/api/banco/catalogo.js?v=" + Date.now(), { cache: "no-store" }).catch(() => null);
  if (!r?.ok) throw new Error("não achei catalogo.js no banco visual");
  new Function(await r.text())();
  return (bancoData = window.BANCO);
};
const bv = { query: "", noCut: false, soPessoal: false, ordem: (() => { try { return localStorage.getItem("editclau.banco.ordem") || "recentes"; } catch { return "recentes"; } })() };
// ordem dos cartões do Banco visual (20/12/2026, pedido do editor): padrão "Mais recentes"; "Por categoria" é o jeito antigo (seções)
const ORDENS_BANCO = [["recentes", "Mais recentes", "O que você cadastrou hoje vem primeiro"], ["antigos", "Mais antigos", ""], ["nome", "Nome (A–Z)", ""], ["codigo", "Código", "L01, L02… em ordem"], ["categoria", "Por categoria", "Uma seção por categoria, a mais recente primeiro"]];
const prevUrl = (r) => `/api/banco/previews/${encodeURIComponent(r)}.jpg`;
const rich = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");
const motorDoNovo = (d) => (d.categoria === "estilo" ? "motion" : d.categoria === "design" ? "design" : "video"); // design = arte parada (modo Arte do analista, 08/12/2026)
const LABEL_NOVO = { estilo: "Estilo completo: o vídeo todo como referência", design: "Arte parada (Design): post, carrossel, capa, cartaz", legenda: "Legenda / texto na tela", layout: "Layout / cena / mockup", transicao: "Transição", efeito: "Efeito", paleta: "Paleta / fontes", ritmo: "Ritmo / b-roll / CTA", outro: "Não sei, o Claude classifica" };
const cutBadge = (c) => c === true ? `<span class="chip cut">${ic("tesoura")} recorte</span>` : c === "recomendado" ? `<span class="chip cut">${ic("tesoura")} recomendado</span>` : c === "opcional" ? `<span class="chip">${ic("tesoura")} opcional</span>` : "";
const kitBadge = (k) => k ? `<span class="chip kit" title="Estilo do cliente ${esc(k)}">${esc(k)}</span>` : "";

// NOTIFICAÇÃO DE AVALIAÇÃO (12/12/2026): bolinha com quantas fichas esperam a avaliação, na aba "Para avaliar" e nos botões
// de Vídeo, Motion e Design. Com o Banco visual aberto, a cada 15 s olha recadastros.json e redesenha se entrou ou saiu algo
// (nunca por cima de uma janela aberta, de um campo em uso ou de cards selecionados).
const bolinha = (q) => q ? `<span class="bv-notif" title="${q} para avaliar">${q}</span>` : "";
const aguardaAvaliacao = (r) => ["aguardando", "ajuste"].includes(r.status);
const marcaAval = (l) => (l || []).filter(aguardaAvaliacao).map((r) => [r.id, r.status, r.versao || 1].join(":")).sort().join("|");
let vigiaBanco = null; // { marca, rota } do que está na tela
setInterval(async () => {
  if (!vigiaBanco || document.hidden || !document.querySelector("#bmain")) return;
  if (document.querySelector(".modal, .av-tela, .lote-sel") || document.activeElement?.matches?.("input[type=search], input[type=text], textarea")) return;
  try {
    const l = await (await fetch("/api/banco/recadastros/recadastros.json", { cache: "no-store" })).json();
    if (!vigiaBanco || marcaAval(l) === vigiaBanco.marca) return;
    // fora da avaliação aberta, avisa também qual ficha ganhou versão nova
    const antes = new Map(vigiaBanco.marca.split("|").map((x) => x.split(":")).map(([id, , v]) => [id, +v]));
    const novas = l.filter((x) => x.status === "aguardando" && antes.has(x.id) && (x.versao || 1) > antes.get(x.id));
    if (novas.length) toast(novas.map((x) => `${x.codigo || x.nome}: versão ${x.versao || 1} chegou`).join(" · "), 6000);
    bancoData = null; // ficha nova: o catálogo também mudou
    const topo = $(".area-rola")?.scrollTop || 0;
    await renderBanco(vigiaBanco.rota);
    const area = $(".area-rola"); if (area) area.scrollTop = topo;
  } catch {}
}, 15000);

// o card da referência que o Claude está cadastrando ou ajustando pisca com a auréola, como o do projeto "Claude editando"
let bancoClaude = {}, tiqueBanco = 0;
function marcarBancoClaude() {
  document.querySelectorAll("#bmain .bv-card").forEach((card) => {
    const chaves = [card.dataset.code, card.querySelector(".bv-top .code")?.textContent.trim(),
      ...[...card.querySelectorAll("[data-novo], [data-ref], [data-item]")].flatMap((x) => [x.dataset.novo, x.dataset.ref, x.dataset.item])];
    const tipo = chaves.map((k) => k && bancoClaude[k]).find(Boolean), etiqueta = card.querySelector(".bv-claude");
    card.classList.toggle("claude-on", !!tipo);
    if (!tipo) return etiqueta?.remove();
    const texto = `${nomeMotor()} ${tipo}`;
    if (etiqueta?.textContent === texto) return;
    etiqueta?.remove();
    card.querySelector(".bv-thumb")?.insertAdjacentHTML("beforeend", `<span class="bv-claude" title="O ${nomeMotor()} está ${tipo} esta referência agora">${ic("claude")}<span>${texto}</span></span>`);
  });
}
async function verBancoClaude() {
  if (document.hidden || !document.querySelector("#bmain")) return;
  try { const r = await fetch("/api/claude-banco", { cache: "no-store" }); bancoClaude = r.ok ? await r.json() : {}; } catch { return; }
  marcarBancoClaude();
}
// repõe a marca quando a busca ou um filtro redesenha os cards; pergunta ao servidor a cada 4,5 s
setInterval(() => (tiqueBanco++ % 3 ? marcarBancoClaude() : verBancoClaude()), 1500);

// avaliação aberta e o Claude reenviou a ficha (19/12/2026): a prévia atualiza sozinha e avisa a versão nova.
// Com comentário ou rabisco sem enviar, nada some: fica o botão "Ver a versão nova", que leva os comentários junto.
const abrirDoCartao = (id) => { const c = document.querySelector(`#bmain [data-recad="${CSS.escape(id)}"]`); c ? c.click() : toast("A versão nova está em Para avaliar"); };
function avisarFichaReenviada(r, rota, aval) {
  const tela = document.querySelector(".av-tela"), marca = (x) => `${x.versao || 1}|${x.enviado || ""}`;
  const trocar = async (novo) => {
    const chave = (v) => `editclau.aval.${r.id}-v${v || 1}`;
    try { const s = localStorage.getItem(chave(r.versao)); if (s && s !== "[]" && chave(r.versao) !== chave(novo.versao)) { localStorage.setItem(chave(novo.versao), s); localStorage.removeItem(chave(r.versao)); } } catch {}
    const caixa = () => document.querySelector(".av-tela .av-caixa textarea"), escrito = caixa()?.value || ""; // o que ainda não foi salvo vai junto
    aval.fechar(); bancoData = null; await renderBanco(rota); abrirDoCartao(r.id);
    const ta = escrito.trim() && caixa(); if (ta) { ta.value = escrito; ta.dispatchEvent(new Event("input")); }
    toast(`${r.codigo || r.nome}: versão ${novo.versao || 1} chegou`, 5000);
  };
  const relogio = setInterval(async () => {
    if (!tela?.isConnected) return clearInterval(relogio);
    if (document.hidden || document.querySelector(".modal")) return;
    let novo; try { novo = (await (await fetch("/api/banco/recadastros/recadastros.json", { cache: "no-store" })).json()).find((x) => x.id === r.id); } catch { return; }
    if (!tela.isConnected || !novo || novo.status !== "aguardando" || marca(novo) === marca(r)) return;
    clearInterval(relogio);
    if (!aval.pendente()) return trocar(novo);
    toast(`Versão ${novo.versao || 1} chegou. Envie ou apague o que está escrito, ou clique em Ver a versão nova`, 7000);
    tela.querySelector(".av-topo .av-acoes")?.insertAdjacentHTML("afterbegin", `<button type="button" class="primary" data-versao title="O Claude reenviou a ficha">${rot("atualizar", "Ver a versão nova")}</button>`);
    tela.querySelector("[data-versao]")?.addEventListener("click", () => trocar(novo));
  }, 4000);
}
async function renderBanco(rota) {
  if (rota === "assets") return renderMeusAssets(); // Meus assets (10/12/2026, public/meus-assets.js)
  let idx, B;
  try { [idx, B] = await Promise.all([api("/api/banco"), loadCatalogo()]); } catch (e) { app.innerHTML = avisoUi("erro", "Não deu para abrir esta tela", esc(e.message)); return; }
  const BY = Object.fromEntries(B.ITEMS.map((i) => [i.code, i]));
  // em avaliação (11/12/2026): primeira versão de um cadastro ou ficha refeita que o editor ainda não aprovou
  const emAval = (idx.recadastros || []).filter((r) => ["aguardando", "ajuste"].includes(r.status) && (r.tipo === "arte" || BY[r.codigo]));
  const novosEmAval = new Set(emAval.map((r) => r.novo).filter(Boolean));
  vigiaBanco = { marca: marcaAval(idx.recadastros), rota };
  const aguarda = (n) => n.status !== "cadastrado" && !novosEmAval.has(n.id);
  let novos = (idx.novos || []).slice().reverse(), pend = novos.filter(aguarda);
  const pendTodos = pend.length; // o pedido de cadastro ao Claude vale para todas as pendentes, de qualquer motor
  // rota: "" | <aba> | arquivo/<arquivo.md>  (links antigos: previews, fichas/x.md)
  if (rota === "previews") rota = "referencias";
  if (rota === "desenhista") rota = "desenhos";
  if (rota === "novos") rota = ""; // as referências novas não têm mais aba própria: aparecem no topo de cada aba (11/11/2026)
  if (/\.md$/.test(rota) && !rota.startsWith("arquivo/")) rota = "arquivo/" + rota;
  const tab = rota.startsWith("arquivo/") ? "arquivos" : (rota || "tudo");
  const arquivo = rota.startsWith("arquivo/") ? rota.slice(8) : null;
  // motor atual: salvo em localStorage; se a rota aponta pra uma cat de motor específico, segue a cat.
  const motorDeCat = (k) => (B.CATS.find((c) => c.key === k) || {}).motor;
  let motor = (() => { try { return localStorage.getItem("editclau.banco.motor") || "video"; } catch { return "video"; } })();
  if (!["video", "motion", "design"].includes(motor)) motor = "video"; // "skills" saiu em 04/12/2026: foi para Configuração › Skills e ferramentas
  const mdaCat = motorDeCat(tab);
  if (mdaCat && mdaCat !== "design") motor = mdaCat; // se o usuário clicou em cat de outro motor, acompanha
  if (rota === "skills" || rota.startsWith("skills/")) { rota = ""; motor = "video"; }
  if (tab === "desenhos") motor = "motion"; // Desenho animado é categoria de Motion
  if (motor === "design" && mdaCat !== "design" && !["tudo", "design", "conhecimento", "arquivos", "avaliar"].includes(tab)) motor = "video"; // Referências, Ritmo… são de Vídeo
  if (rota === "design") motor = "design"; // #/banco/design abre os estilos; Conhecimento é do motor aberto (20/12/2026)
  try { localStorage.setItem("editclau.banco.motor", motor); } catch {}
  const desenhos = desenhosDoBanco(idx), artes = artesDoBanco(idx);
  const motorDe = (i) => i.motor || "video";
  novos = novos.filter((d) => motorDoNovo(d) === motor); pend = novos.filter(aguarda); // cada motor vê só as referências dele
  // Em toda aba: primeiro o que aguarda cadastro (com a etiqueta), depois as fichas cadastradas há menos de NOVA_DIAS dias
  // (etiqueta "Nova", a mais recente antes) e então o resto na ordem de sempre. Passado o prazo, a ficha volta ao lugar dela.
  // Ordem de todas as fichas: data de cadastro, a mais nova antes (idx.datas: campo cadastrada do card, novos.json ou criação da prévia);
  // sem data, ficam no fim na ordem do catálogo. "Nova" = cadastrada há menos de NOVA_DIAS dias.
  const NOVA_DIAS = 7, datas = idx.datas || {}, recentes = {};
  for (const [c, t] of Object.entries(datas)) if (Date.now() - t <= NOVA_DIAS * 864e5) recentes[c] = t;
  // ordem escolhida no botão (ORDENS_BANCO); sem data = cadastro antigo: fica no fim em "Mais recentes" e no começo em "Mais antigos"
  const ordenar = (l) => {
    if (bv.ordem === "nome") return [...l].sort((a, b) => String(a.name).localeCompare(String(b.name), "pt", { sensitivity: "base" }));
    if (bv.ordem === "codigo") return [...l].sort((a, b) => a.code.localeCompare(b.code, "pt", { numeric: true }));
    const com = l.filter((i) => datas[i.code]), sem = l.filter((i) => !datas[i.code]);
    if (bv.ordem === "antigos") return [...sem, ...com.sort((a, b) => datas[a.code] - datas[b.code])];
    return [...com.sort((a, b) => datas[b.code] - datas[a.code]), ...sem.reverse()];
  };
  // RECADASTRO (01/12/2026): ficha refeita pelo método de escaneamento esperando a aprovação do editor (recadastro.js do EditClau);
  // aparece no topo da aba da categoria da ficha, como as referências que aguardam cadastro
  const recads = emAval.filter((r) => r.tipo !== "arte" && (BY[r.codigo].motor || "video") === motor);
  const primeiras = new Set(recads.filter((r) => r.primeiro).map((r) => r.codigo)); // a ficha nova aparece só no cartão de avaliar
  const listaAval = motor === "design" ? emAval.filter((r) => r.tipo === "arte") : recads; // fichas à espera da sua avaliação, só do motor aberto
  const recadDe = (k) => recads.filter((r) => BY[r.codigo].cat === k && (!bv.query || bv.query.split(/\s+/).every((w) => (r.codigo + " " + BY[r.codigo].name + " " + (r.resumo || "")).toLowerCase().includes(w))));
  const recadDaFicha = (code) => recads.find((r) => r.codigo === code);
  const CAT_DO_NOVO = { legenda: "legendas", layout: "layouts", transicao: "transicoes", efeito: "efeitos", paleta: "paletas", estilo: "estilos-m" };
  const casaBusca = (d) => !bv.query || bv.query.split(/\s+/).every((w) => [d.nome, d.descricao, d.tom, d.cores, LABEL_NOVO[d.categoria]].join(" ").toLowerCase().includes(w));
  const pendDe = (k) => pend.filter((d) => CAT_DO_NOVO[d.categoria] === k && casaBusca(d));
  // Design só mostra os estilos salvos do modo Arte; as fichas antigas (PD/TD/TXD/ED/CD/KD) continuam no perfil, fora da tela
  const catsNoMotor = motor === "design" ? [] : B.CATS.filter((c) => (c.motor || "video") === motor);
  const itemsNoMotor = motor === "design" ? [] : B.ITEMS.filter((i) => motorDe(i) === motor);
  // "Referências", "Novos", "Arquivos" e "Ritmo" ficam visíveis em qualquer motor (são utilitários do banco)
  const utilitarios = motor !== "video" ? [] : ["referencias", "ritmo"]; // Motion só com as fichas dele; "Novos" não é mais aba (as que aguardam aparecem no topo de cada aba)
  const catsVisiveis = [...catsNoMotor, ...B.CATS.filter((c) => utilitarios.includes(c.key) && !catsNoMotor.includes(c))].filter((c) => c.key !== "novos");
  const abaAval = { key: "avaliar", label: "Para avaliar" }; // Vídeo, Motion e Design: lista só o que espera a sua avaliação (12/12/2026)
  // mesmo padrão nos três motores (20/12/2026): Tudo | Para avaliar (só com ficha esperando) | categorias do motor; Arquivos virou botão
  const avalAqui = listaAval.length || tab === "avaliar" ? [abaAval] : [];
  const tabs = motor === "design" ? [{ key: "tudo", label: "Tudo" }, ...avalAqui, { key: "conhecimento", label: "Conhecimento" }] : [{ key: "tudo", label: "Tudo" }, ...avalAqui, ...catsVisiveis, ...(motor === "motion" ? [{ key: "desenhos", label: "Desenho animado" }] : []), { key: "conhecimento", label: "Conhecimento" }];
  // Arquivos de cada motor: só os dele, sem os antigos (preferencias.md e as fichas design-*.md que saíram da tela)
  const ARQ_VIDEO = ["clientes.md", "referencias.md"]; // o acabamento está no Conhecimento
  const arquivosMotor = motor === "video" ? idx.arquivos.filter((f) => ARQ_VIDEO.includes(f) || B.CATS.some((c) => c.file === f && !c.motor))
    : motor === "motion" ? [...idx.arquivos.filter((f) => B.CATS.some((c) => c.file === f && c.motor === "motion")), ...desenhos.arquivos.map((a) => a[0])]
    : artes.arquivos.map((a) => a[0]);
  const rotArq = Object.fromEntries([...B.CATS.filter((c) => /\.md$/.test(c.file || "")).map((c) => [c.file, c.label]), ...desenhos.arquivos, ...artes.arquivos]);
  const mostrarOrdem = !["arquivos", "ritmo", "conhecimento", "referencias", "avaliar"].includes(tab);
  const n = (k) => {
    if (k === "avaliar") return listaAval.length;
    if (k === "conhecimento") return idx.conhecimentoN?.[motor] || 0; // entradas do seu caderno
    if (k === "tudo") return itemsNoMotor.length + (motor === "motion" ? desenhos.total : motor === "design" ? artes.total : 0);
    if (k === "desenhos") return desenhos.total;
    if (k === "referencias") return Object.keys(B.REFS).length;
    if (k === "novos") return novos.length;
    if (k === "ritmo") return B.RITMO.length + B.CTA.length;
    if (k === "arquivos") return idx.arquivos.length;
    return itemsNoMotor.filter((i) => i.cat === k).length;
  };

  app.innerHTML = `
    <div class="topo-fixo"><div class="row" style="justify-content:space-between;margin-bottom:10px;align-items:flex-start">
      <div><h1>Banco visual</h1>
        <div class="bv-counts">${catsNoMotor.filter((c) => !["ritmo", "novos"].includes(c.key)).map((c) => `<span><b>${n(c.key)}</b> ${esc(c.label.toLowerCase())}</span>`).join("")}${motor === "design" ? `<span><b>${artes.total}</b> estilo${artes.total === 1 ? "" : "s"} de arte</span>` : ""}<span><b>${pend.length}</b> pendente${pend.length === 1 ? "" : "s"}</span>${recads.length ? `<span class="bv-recad-n"><b>${recads.length}</b> recadastro${recads.length === 1 ? "" : "s"} para aprovar</span>` : ""}</div>
      </div>
      <div class="row">
        ${pendTodos ? `<button id="b-cad" title="Pede ao Claude o cadastro de todas as referências que aguardam (de qualquer motor)">${rot("enviar", "Pedir cadastro ao Claude (" + pendTodos + ")")}</button>` : ""}
        <button class="primary" id="b-addref" title="Adicionar referência">${rot("novo", "Referência")}</button>
      </div>
    </div>
    <div class="seg bv-motor">
      ${linhaMotores(motor, B, idx)}
    </div>
    <div class="bv-bar">
      <div class="abas bv-tabs">${tabs.map((t) => `<a href="#/banco/${t.key === "tudo" ? "" : t.key}" class="${tab === t.key || (t.key === "tudo" && tab === "design") ? "on" : ""}">${esc(t.label)} ${t.key === "avaliar" ? bolinha(n("avaliar")) : `<span class="n">${n(t.key)}</span>`}</a>`).join("")}</div>
      <div class="row">
      <div class="row bv-filters" ${["arquivos", "ritmo", "conhecimento"].includes(tab) ? "hidden" : ""}>
        <input id="bq" type="search" placeholder="Buscar: vermelho, tutorial, R08…" value="${esc(bv.query)}" />
        ${motor !== "design" ? `<label class="bv-check" title="Só fichas que não precisam de recorte"><input type="checkbox" id="bnocut" ${bv.noCut ? "checked" : ""}/> Sem recorte</label>` : ""}
        ${motor !== "design" ? `<label class="bv-check" title="Só as fichas do Meu estilo (as pessoais, tiradas de projetos seus)"><input type="checkbox" id="bpessoal" ${bv.soPessoal ? "checked" : ""}/> Só meu estilo</label>` : ""}
      </div>
        <div class="row bv-ferr">
          ${mostrarOrdem ? `<button type="button" class="bt-m ghost" id="b-ordem" title="Ordem dos cartões">${rot("ordenar", (ORDENS_BANCO.find((o) => o[0] === bv.ordem) || ORDENS_BANCO[0])[1])}</button>` : ""}
          ${tab === "arquivos" ? `<a class="btn bt-m ghost" href="#/banco" title="Voltar aos estilos">${rot("x", "Fechar arquivos")}</a>` : arquivosMotor.length ? `<a class="btn bt-m ghost" href="#/banco/arquivos" title="Os arquivos de texto de onde saem as fichas deste motor">${rot("nota", "Arquivos")}</a>` : ""}
        </div>
      </div>
    </div></div>
    <div class="area-rola"><div id="bmain"></div></div>`;

  // seleção de várias fichas (11/11/2026): caixinha no canto do card; com algo marcado, clicar no card marca/desmarca e Shift marca o intervalo
  const sel = new Set(); let ultimoSel = null;
  // Meu estilo (04/12/2026): fichas pessoais do editor (pessoais.json); a ficha não muda, só ganha o selo e o filtro
  const pessoais = new Set(idx.pessoais || []);
  const pessoalBadge = (code) => pessoais.has(code) ? `<span class="chip bv-pessoal" title="Meu estilo: ficha pessoal, tirada de projeto seu">Pessoal</span>` : "";
  const hay = (i) => [i.code, i.name, i.tom, i.cores, i.fontes, i.kit, i.tipo, (i.refs || []).join(" "), (i.bullets || []).join(" ")].join(" ").toLowerCase();
  const match = (i) => !(bv.soPessoal && !pessoais.has(i.code)) && !(bv.noCut && (i.cut === true || i.cut === "recomendado")) && (!bv.query || bv.query.split(/\s+/).every((w) => hay(i).includes(w)));
  // prévia em vídeo (previews/clips/<código>.mp4): toca ao passar o mouse; sem folha de contato, o 1º quadro vira a miniatura
  // suporte legado: idx.clips[c] pode ser número (versão, mp4) ou objeto {ext,v}
  const clipInfo = (code) => { const c = idx.clips?.[code]; if (!c) return null; return typeof c === "number" ? { ext: "mp4", v: c } : c; };
  const clipUrl = (code) => { const c = clipInfo(code); return c ? `/api/banco/previews/clips/${code}.${c.ext}?v=${c.v}` : null; };
  const clipExt = (code) => clipInfo(code)?.ext;
  // prévia REAL (previews/real/<código>.mp4): o resultado feito numa filmagem real; a de clips fica como referência para revisão
  const realUrl = (code) => idx.reais?.[code] ? `/api/banco/previews/real/${code}.mp4?v=${idx.reais[code]}` : null;
  const statusBadge = (code) => realUrl(code) ? `<span class="chip bv-st-real" title="Tem prévia real: o resultado feito numa filmagem real e aprovado">Real</span>`
    : idx.medidas?.[code] ? `<span class="chip bv-st-medida" title="Medida quadro a quadro (${esc(idx.medidas[code])}), ainda sem prova numa filmagem real">Medida · sem teste</span>` : "";
  const clipAttr = (url) => url ? ` data-clip="${esc(url)}"` : "";
  // thumb: paleta mostra as cores; refs com folha de contato de vídeo (R*) ou kit (KD*) tenta a folha; clip .mp4 vira <video>; clip .png vira <img>; fallback.
  const temFolhaDeContato = (ref) => idx.previews?.includes(ref + ".jpg");
  const thumb = (i) => {
    const ru = realUrl(i.code);
    if (ru) return `<div class="bv-thumb" data-clip="${esc(ru)}"><video src="${ru}#t=1.5" muted preload="metadata" loading="lazy"></video></div>`;
    const ext = clipExt(i.code), url = clipUrl(i.code);
    // Estilo de Motion: a prévia é o vídeo do trecho, não a paleta (o estilo tem cores E clipe; o clipe manda)
    if (i.motor === "motion" && ext === "mp4" && url) return `<div class="bv-thumb" data-clip="${esc(url)}"><video src="${url}#t=1.5" muted preload="metadata" loading="lazy"></video></div>`;
    if (i.colors) return `<div class="bv-thumb"><div class="bv-sw">${i.colors.map((c) => `<span style="background:${esc(c)}"></span>`).join("")}</div></div>`;
    if (ext === "png" || ext === "jpg") return `<div class="bv-thumb"><img src="${url}" loading="lazy" alt="Prévia da ficha ${esc(i.code)}"/></div>`;
    const refFolha = (i.refs || []).find(temFolhaDeContato);
    if (refFolha) return `<div class="bv-thumb"${clipAttr(url)}><img src="${prevUrl(refFolha)}" loading="lazy" alt="Folha de contato de ${esc(refFolha)}"/></div>`;
    if (url) return `<div class="bv-thumb" data-clip="${esc(url)}"><video src="${url}#t=1.5" muted preload="metadata" loading="lazy"></video></div>`;
    return `<div class="bv-thumb"><div class="none">${i.cat === "efeitos" ? "efeito do PDF · sem preview" : "sem preview"}</div></div>`;
  };
  const card = (i) => `<article class="bv-card ${sel.has(i.code) ? "lote-sel" : ""}" data-code="${esc(i.code)}"><button type="button" class="lote-chk" data-sel="${esc(i.code)}" title="Selecionar (Shift + clique: um intervalo)" aria-label="Selecionar ${esc(i.code)}"></button>${thumb(i).replace('class="bv-thumb"', `class="bv-thumb" data-item="${esc(i.code)}" title="Ver ficha"`)}
    <div class="bv-body">
      <div class="bv-top"><span class="code">${i.code}</span>${pessoalBadge(i.code)}${statusBadge(i.code)}${recentes[i.code] ? `<span class="chip novo-tag" title="Cadastrada em ${new Date(recentes[i.code]).toLocaleDateString("pt-BR")}: a etiqueta fica ${NOVA_DIAS} dias">Nova</span>` : ""}${kitBadge(i.kit)}${cutBadge(i.cut)}${i.cat === "efeitos" && !i.kit ? `<span class="chip">HyperFrames</span>` : ""}</div>
      <h3 data-item="${esc(i.code)}" title="Ver ficha">${esc(i.name)}</h3><p class="tom">${esc(i.tom || i.fontes || "")}</p>
      ${i.refs?.length ? `<div class="bv-refs">${i.refs.map((r) => `<button class="ref" data-ref="${r}">${r}</button>`).join("")}</div>` : ""}
    </div></article>`;
  const espelhos = new Set(idx.espelhos || []); // referências completas que também aparecem na aba Motion (sem sair de Vídeo › Referências)
  // movimento da referência: os cortes (clipes das fichas dela, previews/clips/<ficha>.mp4) e, se o vídeo inteiro está no banco (novos/), ele também
  const clipsDaRef = (code) => (B.REFS[code]?.fichas || "").split(/,\s*/).filter((f) => clipExt(f) === "mp4").map((f) => ({ f, url: clipUrl(f) }));
  const refCard = (code, naMotion) => { const r = B.REFS[code]; const noMo = espelhos.has(code); return `<article class="bv-card"><div class="bv-thumb" data-ref="${code}" title="Ver referência"${clipAttr(clipsDaRef(code)[0]?.url)}><img src="${prevUrl(code)}" loading="lazy" alt=""/></div>
    <div class="bv-body">
      <div class="bv-top"><span class="code">${code}</span>${kitBadge(r.kit)}<span class="chip">${esc(r.fmt)}</span><span class="chip">${esc(r.dur)} · ${r.cortes} cortes</span></div>
      <p class="tom bv-abre" data-ref="${code}" title="Ver referência" style="color:var(--ink)">${esc(r.desc)}</p>
      <div class="bv-refs">${r.fichas.split(/,\s*/).map((f) => BY[f] ? `<button class="ref" data-item="${f}">${esc(f)}</button>` : `<span class="ref">${esc(f)}</span>`).join("")}</div>
      <div class="bv-acts"><button data-esp="${code}" data-on="${noMo ? 1 : 0}" class="${noMo ? "on" : ""}" title="${naMotion ? "Tirar da aba Motion (a referência continua em Vídeo › Referências)" : noMo ? "Está na aba Motion também. Clique para tirar de lá (a referência não sai daqui)" : "Mostrar também na aba Motion, como referência completa (a referência não sai daqui)"}">${naMotion ? "Tirar do Motion" : noMo ? ic("ok") + " Também em Motion" : ic("novo") + " Também em Motion"}</button></div>
    </div></article>`; };
  const novoCard = (d) => { const done = d.status === "cadastrado", img = (d.arquivos || []).find((a) => /\.(jpe?g|png|webp|gif)$/i.test(a)), vid = (d.arquivos || []).find((a) => /\.(mp4|webm|m4v)$/i.test(a));
    // já cadastrada (ex.: veio só por link): usa a prévia em vídeo da ficha criada e, sem ela, a folha de contato da referência
    const codigos = done ? String(d.codigo || "").match(/\b[A-Z]{1,3}\d{2,3}\b/g) || [] : [];
    const clipFicha = codigos.map(clipUrl).find(Boolean);
    const folha = codigos.flatMap((c) => /^R\d{2}$/.test(c) ? [c] : BY[c]?.refs || []).find((r) => idx.previews?.includes(r + ".jpg"));
    const clip = d.previa ? `/api/banco/${d.previa}` : vid ? `/api/banco/${vid}` : clipFicha || null;
    return `<article class="bv-card"><div class="bv-thumb" data-novo="${d.id}" title="Ver detalhes"${clipAttr(clip)}>${img ? `<img src="/api/banco/${img}" loading="lazy" alt=""/>` : clip ? `<video src="${clip}#t=0.5" muted preload="metadata" loading="lazy"></video>` : folha ? `<img src="${prevUrl(folha)}" loading="lazy" alt=""/>` : `<div class="none">sem imagem</div>`}</div>
    <div class="bv-body">
      <div class="bv-top"><span class="code">${done && d.codigo ? esc(d.codigo) : "NOVO"}</span><span class="chip ${done ? "feito" : "pendente"}">${done ? "Cadastrado" : "Aguardando cadastro"}</span>${d.recorte ? `<span class="chip cut" title="Precisa recortar a pessoa">${ic("tesoura")}</span>` : ""}</div>
      <h3 data-novo="${d.id}" title="Ver detalhes">${esc(d.nome || "Referência sem nome (o Claude dá o nome)")}</h3><p class="tom">${esc(LABEL_NOVO[d.categoria] || d.categoria || "Sem categoria")}${d.tom ? " · " + esc(d.tom) : ""}</p>
    </div></article>`; };
  const urlRc = (r, p) => "/api/banco/" + p + "?v=" + encodeURIComponent(r.enviado || "");
  const rotuloRc = (r) => r.status === "ajuste" ? "Ajuste pedido" : r.primeiro ? "Primeira versão · avaliar" : "Recadastro · aguardando aprovação";
  const recadCard = (r) => { const arte = r.tipo === "arte", i = arte ? null : BY[r.codigo], a = r.arquivos || {}, id = esc(r.id);
    const v = a.real ? urlRc(r, a.real) : !arte && clipExt(r.codigo) === "mp4" ? clipUrl(r.codigo) : null;
    const folha = !arte && !v && (i.refs || []).find((c) => idx.previews?.includes(c + ".jpg"));
    const img = arte ? urlRc(r, a.previa) : folha ? prevUrl(folha) : null;
    return `<article class="bv-card bv-recad"><div class="bv-thumb" data-recad="${id}" title="Avaliar"${v ? ` data-clip="${esc(v)}"` : ""}>${v ? `<video src="${v}#t=1.2" muted preload="metadata" loading="lazy"></video>` : img ? `<img src="${img}" loading="lazy" alt=""/>` : `<div class="none">sem prévia</div>`}</div>
    <div class="bv-body">
      <div class="bv-top"><span class="code">${esc(r.codigo)}</span><span class="chip ${r.status === "ajuste" ? "aberta" : "pendente"}">${rotuloRc(r)}</span></div>
      <h3 data-recad="${id}" title="Avaliar">${esc(arte ? r.nome : i.name)}</h3><p class="tom">${r.primeiro ? "Confira o cartão, peça ajustes ou corrija, e aprove" : "Ficha refeita medindo a referência quadro a quadro, com prova numa filmagem real"}</p>
      <div class="bv-acts"><button data-recad="${id}" title="Ver o resultado ao lado da referência e aprovar">${rot("olho", "Avaliar")}</button></div>
    </div></article>`; };
  const section = (title, file, cards) => !cards.length && bv.query ? "" : `<div class="bv-head"><h2>${esc(title)}</h2><span class="file">${esc(file)}</span></div>` + (cards.length ? `<div class="bv-grid">${cards.join("")}</div>` : vazioBusca("Nada encontrado com esse filtro", "", "Tente outra palavra ou outra categoria."));
  const novosSection = () => `<div class="bv-head"><h2>Referências novas</h2><span class="file">banco-visual/novos/novos.json</span><span style="flex:1"></span><button class="primary" id="b-cad" ${pend.length ? "" : "disabled"}>Pedir o cadastro</button></div>`
    + (novos.length ? `<div class="bv-grid">${novos.map(novoCard).join("")}</div>` : vazioUi("marcar", "Nenhuma referência nova guardada", "Guarde um vídeo ou uma arte para o Claude cadastrar.", `<button class="primary bt-m" data-add>Adicionar a primeira</button>`));
  const ritmoSection = () => `<div class="bv-head"><h2>Ritmo de corte</h2><span class="file">fichas/ritmo-e-broll.md</span></div>
    <div class="md" style="padding:8px 14px"><table><tr><th>Perfil</th><th>Ref</th><th>Média por plano</th><th>Quando usar</th></tr>${B.RITMO.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table></div>
    <div class="bv-head"><h2>Fechamento / CTA</h2></div>
    <div class="md" style="padding:8px 14px"><table><tr><th>Estilo</th><th>Ref</th><th>Como</th></tr>${B.CTA.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table></div>
    <div class="bv-head"><h2>B-roll e gancho</h2></div><div class="md"><ul>${B.BROLL.map((b) => `<li>${esc(b)}</li>`).join("")}</ul></div>`;

  async function draw() {
    const main = $("#bmain"); let h = "";
    if (tab === "arquivos") {
      if (!arquivosMotor.length) { main.innerHTML = vazioUi("nota", "Nenhum arquivo neste motor ainda", "Os arquivos aparecem quando houver fichas ou estilos salvos aqui."); return; }
      const cur = arquivosMotor.includes(arquivo) ? arquivo : arquivosMotor[0];
      main.innerHTML = `<div class="banco"><div class="blist">${arquivosMotor.map((f) => `<a href="#/banco/arquivo/${encodeURIComponent(f)}" class="${cur === f ? "on" : ""}">${esc(rotArq[f] || mdLabel(f))}</a>`).join("")}</div><div id="bview"><div class="empty">Carregando…</div></div></div>`;
      const txt = await fetch("/api/banco/" + cur.split("/").map(encodeURIComponent).join("/")).then((r) => r.text());
      $("#bview").innerHTML = `<div class="md">${md(txt)}</div>`;
      return;
    }
    // CONHECIMENTO (20/12/2026): em cada motor, o seu caderno (o Claude grava quando você pede "anota no conhecimento de …")
    // e os textos de teoria da equipe; lista à esquerda, texto à direita, como os Arquivos
    if (tab === "conhecimento") {
      main.innerHTML = `<div class="empty">Carregando…</div>`;
      let c; try { c = await api("/api/banco/conhecimento?motor=" + motor); } catch (e) { main.innerHTML = avisoUi("erro", "Não deu para abrir o conhecimento", esc(e.message)); return; }
      const nome = { video: "vídeo", motion: "motion", design: "arte" }[motor], oque = { video: "um vídeo", motion: "um vídeo", design: "uma arte" }[motor];
      const itens = [{ id: "seu", titulo: c.seu.titulo, texto: c.seu.texto, arq: c.seu.arquivo + " · do seu perfil" }, ...c.equipe.map((e) => ({ ...e, arq: "da equipe · " + e.id.replace(/^banco:/, "banco-visual/") }))];
      bv.conhecimento = bv.conhecimento || {};
      const pinta = () => {
        const cur = itens.find((i) => i.id === bv.conhecimento[motor]) || itens[0];
        const lin = (i) => `<a role="button" data-cn="${esc(i.id)}" class="${cur === i ? "on" : ""}">${esc(i.titulo)}${i.id === "seu" ? ` <span class="n">${c.seu.n}</span>` : ""}</a>`;
        const corpo = cur.id === "seu" && !cur.texto.trim()
          ? vazioUi("nota", "Nada anotado ainda", `Mande ${oque} ou uma dica na conversa do Claude e peça: <b>anota no conhecimento de ${nome}</b>. Ele grava a técnica aqui (como fazer, quando usar, de onde veio). Gosto vai para a sua skill e regra de cliente vai para a marca.`)
          : `<div class="md">${md(cur.texto.replace(/^# .*\r?\n/, ""))}</div>`;
        main.innerHTML = `<div class="banco"><div class="blist"><span class="blist-g">Seu</span>${lin(itens[0])}<span class="blist-g">Da equipe</span>${itens.slice(1).map(lin).join("")}</div><div id="bview"><div class="bv-head"><h2>${esc(cur.titulo)}</h2><span class="file">${esc(cur.arq)}</span></div>${corpo}</div></div>`;
        main.querySelectorAll("[data-cn]").forEach((a) => a.onclick = (ev) => { ev.preventDefault(); bv.conhecimento[motor] = a.dataset.cn; pinta(); });
      };
      pinta(); return;
    }
    if (tab === "avaliar") { // lista só o que espera a avaliação: primeira versão de cadastro e ficha refeita
      const q = (r) => [r.codigo, r.nome || BY[r.codigo]?.name, r.resumo, r.tom].join(" ").toLowerCase();
      const lista = listaAval.filter((r) => !bv.query || bv.query.split(/\s+/).every((w) => q(r).includes(w)));
      main.innerHTML = lista.length ? section("Para você avaliar", "primeira versão do cadastro e fichas refeitas", lista.map(recadCard))
        : (listaAval.length ? vazioBusca("Nada encontrado com esse filtro") : vazioUi("ok", "Nenhuma ficha esperando a sua avaliação", "Quando o Claude cadastrar uma referência nova ou refizer uma ficha, ela aparece aqui."));
      return;
    }
    if (motor === "design") {
      const espera = pend.filter(casaBusca), cards = artes.cards(bv.query, bv.ordem);
      const avaliar = emAval.filter((r) => r.tipo === "arte" && (!bv.query || bv.query.split(/\s+/).every((w) => [r.codigo, r.nome, r.tom].join(" ").toLowerCase().includes(w))));
      $("#bmain").innerHTML = (avaliar.length ? section("Para você avaliar", "primeira versão do cadastro", avaliar.map(recadCard)) : "") + (espera.length ? section("Aguardando cadastro", "peça em Pedir cadastro ao Claude, no topo", espera.map(novoCard)) : "") + (artes.total ? section("Estilos de arte", "modo Arte do analista", cards) : avaliar.length ? "" : artes.vazio);
      return;
    }
    // Tudo numa grade só (20/12/2026): em qualquer ordem menos "Por categoria"; a categoria vira uma etiqueta no cartão
    const plano = tab === "tudo" && bv.ordem !== "categoria";
    if (plano) {
      const catNome = Object.fromEntries(B.CATS.map((c) => [c.key, c.label]));
      const cardCat = (i) => card(i).replace(`<span class="code">${i.code}</span>`, `<span class="code">${i.code}</span><span class="chip">${esc(catNome[i.cat] || "")}</span>`);
      const recQ = recads.filter((r) => !bv.query || bv.query.split(/\s+/).every((w) => (r.codigo + " " + BY[r.codigo].name + " " + (r.resumo || "")).toLowerCase().includes(w)));
      const fichas = ordenar(itemsNoMotor.filter((i) => B.CATS.some((c) => c.key === i.cat && !["ritmo", "novos", "referencias"].includes(c.key)) && match(i) && !primeiras.has(i.code)));
      h += section("Fichas", (ORDENS_BANCO.find((o) => o[0] === bv.ordem) || ORDENS_BANCO[0])[1].toLowerCase(), [...recQ.map(recadCard), ...pend.filter(casaBusca).map(novoCard), ...fichas.map(cardCat)]);
    }
    if (!plano) { const soltas = pend.filter((d) => !catsNoMotor.some((c) => c.key === CAT_DO_NOVO[d.categoria] && c.key !== "ritmo") && casaBusca(d)); if (soltas.length && tab !== "referencias" && tab !== "ritmo") h += section("Aguardando cadastro", "banco-visual/novos/novos.json", soltas.map(novoCard)); }
    for (const c of B.CATS) {
      if (tab !== "tudo" && tab !== c.key) continue;
      if (plano && c.key !== "referencias") continue; // na grade única só a seção de Referências continua à parte
      if (motor !== "video" && tab === "tudo" && ["referencias", "novos", "ritmo"].includes(c.key)) continue; // no Motion, "Tudo" = só os estilos
      if (tab === "tudo" && (c.motor || "video") !== motor && !utilitarios.includes(c.key)) continue; // "Tudo" mostra só as categorias do motor aberto
      if (c.key === "ritmo") { if (tab === "ritmo") h += ritmoSection(); continue; }
      if (c.key === "referencias") {
        const codes = Object.keys(B.REFS).filter((r) => !bv.query || bv.query.split(/\s+/).every((w) => (r + " " + B.REFS[r].desc + " " + B.REFS[r].fichas).toLowerCase().includes(w)));
        h += section(c.label, c.file, codes.map((r) => refCard(r))); continue;
      }
      if (c.key === "novos") continue; // sem aba própria: as que aguardam vão no topo de cada categoria
      h += section(c.label, c.file, [...recadDe(c.key).map(recadCard), ...pendDe(c.key).map(novoCard), ...ordenar(itemsNoMotor.filter((i) => i.cat === c.key && match(i) && !primeiras.has(i.code))).map(card)]);
    }
    if (tab === "desenhos" || (tab === "tudo" && motor === "motion" && desenhos.total)) {
      const filtro = tab === "tudo" && (bv.soPessoal || bv.noCut); // os filtros de ficha não valem para os desenhos
      if (!filtro) h += desenhos.total ? section("Desenho animado", "skill Desenhista", desenhos.cards(bv.query, bv.ordem)) : desenhos.vazio;
    }
    // Motion: referências completas de Vídeo que o editor espelhou aqui (continuam em Vídeo › Referências)
    if (motor === "motion" && (tab === "tudo" || tab === "estilos-m")) {
      const cods = [...espelhos].filter((r) => B.REFS[r] && (!bv.query || bv.query.split(/\s+/).every((w) => (r + " " + B.REFS[r].desc + " " + B.REFS[r].fichas).toLowerCase().includes(w))));
      if (cods.length) h += section("Referências completas", "também em Vídeo › Referências", cods.map((c) => refCard(c, true)));
    }
    if (motor === "motion" && tab === "tudo" && !itemsNoMotor.length && !pend.length && !espelhos.size && !desenhos.total) h =vazioUi("faisca", "Ainda não há estilos de Motion", `Um estilo é um vídeo inteiro de referência que a Montagem pode seguir no vídeo todo. Para criar: <b>+ Referência</b>, categoria <b>Estilo completo</b>, e depois <b>Pedir cadastro ao Claude</b> no topo.`);
    main.innerHTML = h || vazioBusca("Nada encontrado com essa busca", "#bq"); // com busca, seção sem resultado some (um cartão só, não um por seção)
    pintarSel();

  }


  const sheets = (refs) => refs.filter((r) => B.REFS[r]).map((r) => `<figure class="bv-sheet"><img src="${prevUrl(r)}" loading="lazy" alt=""/><figcaption><b>${r} · </b>${esc(B.REFS[r].desc)}</figcaption></figure>`).join("");
  const dialog = (tags, title, body, acoes = "") => {
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<div class="in bv-dlg"><div class="bv-dlg-head"><div><div class="bv-top">${tags}</div><h2>${esc(title)}</h2>${acoes}</div><button class="ghost" data-x>${ic("fechar")}</button></div><div class="bv-dlg-body">${body}</div></div>`;
    document.body.appendChild(m);
    m.addEventListener("click", (e) => { if (e.target.closest("[data-x]") || e.target === m) m.remove(); });
    return m;
  };
  const meta = (rows) => `<dl class="bv-meta">${rows.filter((r) => r[1]).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;
  const capRef = (i) => i.refs?.length ? `Referência original · trecho de ${esc(i.refs.join(", "))}` : "Demonstração do efeito (silhueta no lugar da pessoa)";
  const linkMedidas = (code) => idx.medidas?.[code] ? `<a class="bv-med" href="/api/banco/${esc(idx.medidas[code])}" target="_blank" rel="noopener" title="Tabelas quadro a quadro da referência">Ver medidas (${esc(idx.medidas[code].replace("medidas/", ""))})</a>` : "";
  // pedido de ajuste ao Claude: mesma janela da revisão, numa sessão nova
  // sessao: a conversa que já cadastrou a ficha (a mesma que o chat mostra ao lado da avaliação)
  const pedirAoClaude = (texto, sessao) => abrirSessaoDoProjeto(null, texto, "Ajuste pedido ao Claude", { sessao }).catch((er) => { if (!avisoSemClaude(er)) toast(er.message); });
  // AVALIAÇÃO (11/12/2026): janela cheia (avaliacao.js) com palco + rabisco + notas; aqui só se monta o que ela mostra e o que cada botão faz
  function openRecad(id) {
    const r = (idx.recadastros || []).find((x) => x.id === id); if (!r) return;
    const arte = r.tipo === "arte", i = arte ? null : BY[r.codigo]; if (!arte && !i) return;
    const nome = arte ? r.nome : i.name, a = r.arquivos || {}, cu = arte ? null : clipUrl(r.codigo);
    const chatDaRecad = (pedir) => window.chatDaFicha?.({ pedir, refs: [r.codigo, r.novo].filter(Boolean),
      rascunho: `Sobre ${arte ? "o estilo de arte" : "a ficha"} ${r.codigo} (${nome}) do banco visual, em avaliação: ` });
    const u = (p) => "/api/banco/" + p + "?v=" + encodeURIComponent(r.enviado || "");
    const it = (url, leg) => ({ tipo: /\.(mp4|webm|mov)(\?|$)/i.test(url) ? "video" : "imagem", url, leg });
    const mmss = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0").replace(".", ",")}`;
    const quando = fmtDate(Date.parse(r.enviado || r.criado));
    // palcos: o que dá para olhar e rabiscar
    const resultado = arte ? (a.previa ? it(u(a.previa), "Prova com outro conteúdo (vai para o card ao aprovar)") : null)
      : a.real ? it(u(a.real), "Prévia real candidata (vai para o card ao aprovar)")
      : realUrl(r.codigo) ? it(realUrl(r.codigo), "Resultado · feito numa filmagem real") : null;
    const referencia = !arte && cu ? it(cu, capRef(i)) : null;
    const palcos = [];
    if (resultado) palcos.push({ id: "res", rotulo: "Resultado", itens: [resultado] });
    if (referencia) palcos.push({ id: "ref", rotulo: resultado ? "Referência" : "Prévia da ficha", itens: [referencia] });
    if (resultado && referencia) palcos.push({ id: "duo", rotulo: "Lado a lado", itens: [resultado, referencia] });
    if (a.comparar) palcos.push({ id: "cmp", rotulo: "Comparativo do Claude", itens: [it(u(a.comparar), "Referência original × resultado")] });
    if (a.tira) palcos.push({ id: "tira", rotulo: "Tira quadro a quadro", itens: [it(u(a.tira), "Quadro a quadro")] });
    if (!palcos.length) return toast("Esta avaliação ainda não tem prévia para mostrar");
    // painel: abas de informação ao lado das notas
    const med = [r.medidas ? `<a class="bv-med" href="/api/banco/${esc(r.medidas)}" target="_blank" rel="noopener">Ver medidas (${esc(r.medidas.replace("medidas/", ""))})</a>` : (!arte && linkMedidas(r.codigo)),
      a.tira ? `<a class="bv-med" href="${u(a.tira)}" target="_blank" rel="noopener">Ver tira quadro a quadro</a>` : ""].filter(Boolean);
    const paineis = [];
    if (r.resumo) paineis.push({ id: "resumo", rotulo: "Resumo", html: balaoIA("", { html: md(r.resumo), cls: "bv-recad-resumo", titulo: "recadastro" }) });
    paineis.push({ id: "ficha", rotulo: "Ficha", html: meta(arte ? [["Tom / uso", esc(r.tom)], ["Cliente", esc(r.marca)], ["Enviado", quando]]
        : [["Ficha", esc(r.codigo + " · " + (B.CATS.find((c) => c.key === i.cat)?.label || i.cat))], ["Tom / uso", r.primeiro && esc(i.tom)], ["Filmagem da prova", esc(r.filmagem)], ["Enviado", quando], ["Teste", r.teste && `<code style="word-break:break-all">${esc(r.teste)}</code>`]])
      + (r.primeiro && i?.bullets ? `<ul class="bv-bullets">${i.bullets.map((b) => `<li>${rich(b)}</li>`).join("")}</ul>` : "")
      + (arte && r.texto ? `<div class="md">${md(r.texto)}</div>` : "")
      + (r.primeiro && !arte ? sheets(i.refs || []) : "") });
    if (med.length) paineis.push({ id: "medidas", rotulo: "Medidas", html: `<div class="bv-duo-acts" style="flex-direction:column;align-items:flex-start">${med.join("")}</div>` });
    if ((r.notas || []).length) paineis.push({ id: "hist", rotulo: `Histórico (${r.notas.length})`, html: `<ul class="av-hist">${r.notas.map((n) => `<li><b>v${n.versao || 1}</b> · ${fmtDate(Date.parse(n.em))}${n.recusa ? " · recusa" : ""}<div>${esc(n.texto)}</div>${(n.imagens || []).map((p) => `<a href="/api/banco/${esc(p)}" target="_blank" rel="noopener"><img src="/api/banco/${esc(p)}" alt="" /></a>`).join("")}</li>`).join("")}</ul>` });
    // o pedido que vai para o Claude quando o editor envia as notas
    const pedidoAjuste = (texto) => arte
      ? `EditClau: ajustar o estilo de arte ${r.codigo} (${r.nome}) em avaliação no banco visual, versão ${r.versao || 1} (skill analista-de-referencia, modo Arte). Notas do editor: ${texto}\nO rascunho está em ${idx.novosArquivo.replace(/[\\/]novos[\\/]novos\.json$/, "")}\\${r.estilo.replace(/\//g, "\\")}: ajuste nele e reenvie com recadastro.js enviar --arte "<essa pasta>".`
      : r.primeiro
      ? `EditClau: ajustar o cadastro da ficha ${r.codigo} (${i.name}) do banco visual, primeira versão em avaliação (v${r.versao || 1}). Notas do editor: ${texto}\nEdite a ficha e o card juntos (skill banco-visual, adicionar-referencia.md), refaça a prévia se precisar e reenvie com recadastro.js enviar --primeiro --codigo ${r.codigo} --novo ${r.novo}.`
      : `EditClau: ajustar o recadastro da ficha ${r.codigo} (${i.name}) do banco visual, versão ${r.versao || 1}. Notas do editor: ${texto}\nSiga regras/escanear-referencia.md (Fase 8: meça de novo na referência o ponto apontado antes de corrigir), refaça a prova no teste${r.teste ? " (" + r.teste + ")" : ""} e reenvie com recadastro.js enviar --codigo ${r.codigo}.`;
    const editarArte = (ctx) => {
      const mm = dialog("", "Editar o estilo " + r.codigo, `<div class="refform"><label>Nome<input id="rc-nome" value="${esc(r.nome)}"/></label><label>Tom / uso<input id="rc-tom" value="${esc(r.tom || "")}"/></label><label>Ficha do estilo<textarea id="rc-md" rows="14" class="ef-md">${esc(r.texto || "")}</textarea></label>
        <div class="row" style="justify-content:flex-end;margin-top:8px"><button type="button" class="ghost" data-x>Cancelar</button><button type="button" class="primary" id="rc-salvar">Salvar</button></div></div>`);
      $("#rc-salvar", mm).onclick = async () => {
        try {
          const body = { nome: $("#rc-nome", mm).value, tom: $("#rc-tom", mm).value, texto: $("#rc-md", mm).value };
          await api(`/api/banco/recadastros/${r.id}/editar`, { method: "POST", body }); Object.assign(r, body);
          mm.remove(); ctx.fechar(); toast(`${r.codigo} salva`); openRecad(r.id);
        } catch (er) { toast(er.message); }
      };
    };
    const aval = abrirAvaliacao({
      id: r.id + "-v" + (r.versao || 1), lateral: !arte, titulo: nome, palcos, paineis, voltar: "Banco visual",
      codigo: r.codigo,
      tags: `<span class="av-status${r.status === "ajuste" ? " ajuste" : ""}">${r.status === "ajuste" ? "Ajuste pedido" : r.primeiro ? "Primeira versão · aguardando sua avaliação" : "Recadastro · aguardando aprovação"}</span><button type="button" class="av-meta" data-ir="${(r.notas || []).length ? "hist" : "ficha"}" title="${(r.notas || []).length ? "Ver o histórico de ajustes" : "Ver a ficha"}">versão ${r.versao || 1}</button><span class="av-meta">enviada ${esc(quando)}</span>`,
      aviso: r.status === "ajuste" ? "Você pediu ajuste: o Claude refaz e reenvia uma versão nova. A prévia atualiza sozinha aqui quando ela chegar." : "",
      acoes: [
        { id: "chat", rotulo: rot("claude", "Chat"), cls: "ghost", titulo: "Conversar com o Claude sobre esta ficha, ao lado" },
        { id: "aprovar", rotulo: r.primeiro ? "Aprovar" : "Aprovar e publicar", cls: "primary", titulo: r.primeiro ? "Confirma o cadastro" : "Publica a prévia real no card e marca a ficha como testada" },
        ...(r.primeiro ? [{ id: "editar", rotulo: rot("editar", "Editar"), titulo: "Corrigir o texto do cartão e da ficha" }] : []),
        { id: "recusar", rotulo: "Recusar", cls: "ghost perigo-btn", titulo: "Recusar (pede confirmação)" },
      ],
      enviarRotulo: "Pedir ajuste ao Claude", dicaEnvio: "Manda todos os comentários, com o quadro de cada um, de uma vez; o Claude refaz e reenvia.",
      async onAcao(acao, ctx) {
        try {
          if (acao === "chat") return await chatDaRecad(true);
          if (acao === "editar") { if (!arte) { ctx.fechar(); return editarFicha(r.codigo); } return editarArte(ctx); }
          if (acao === "aprovar") {
            const n = ctx.notas().length;
            if (n && !await confirmar(`Aprovar com ${n} ${n === 1 ? "comentário" : "comentários"} sem enviar?\n\nAprovar não pede ajuste ao Claude; os comentários ficam guardados neste rascunho.`)) return;
            await api(`/api/banco/recadastros/${r.id}/aprovar`, { method: "POST", body: { texto: "" } });
            ctx.limparRascunho(); ctx.fechar(); toast(`${r.codigo} aprovada`); return renderBanco(rota);
          }
          const desfaz = r.primeiro && !arte && r.novo; // ficha nova recusada: sai do banco e a referência volta a aguardar
          if (!await confirmar(arte ? `Recusar o estilo ${r.codigo}?\n\nEle não entra no banco e a referência volta para "Aguardando cadastro". Não dá para desfazer pela tela.`
            : desfaz ? "Recusar a primeira versão?\n\nAs fichas criadas por este cadastro saem do banco (fica cópia em backups/) e a referência volta para \"Aguardando cadastro\"."
            : `Recusar o recadastro da ${r.codigo}?\n\nA ficha continua como está hoje; esta versão nova é descartada da fila.`)) return;
          if (desfaz) await api(`/api/banco/novos/${r.novo}/desfazer`, { method: "POST", body: { destino: "pendente" } });
          const juntas = desfaz ? (idx.recadastros || []).filter((x) => x.novo === r.novo && ["aguardando", "ajuste"].includes(x.status)) : [r];
          for (const x of juntas) await api(`/api/banco/recadastros/${x.id}/recusar`, { method: "POST", body: { texto: "" } });
          ctx.limparRascunho(); ctx.fechar();
          if (desfaz) { bancoData = null; toast("Primeira versão recusada"); return setTimeout(() => location.reload(), 500); }
          toast(`${r.codigo} recusada`); renderBanco(rota);
        } catch (er) { toast(er.message); }
      },
      // envia as notas: guarda os quadros rabiscados, registra o pedido de ajuste e abre o Claude com tudo
      async onEnviar(ns) {
        const refs = [r.codigo, r.novo].filter(Boolean);
        if (await window.fichaTrabalhando?.(refs)) { toast("O Claude ainda está trabalhando nesta ficha. Seus comentários ficam guardados: envie quando ele terminar.", 6000); return false; }
        const nomeDe = (k) => `v${r.versao || 1}-nota${k + 1}`;
        const comImg = ns.map((n, k) => ({ n, k })).filter((x) => x.n.img);
        const salvos = comImg.length ? (await api(`/api/banco/recadastros/${r.id}/marcacoes`, { method: "POST", body: { imagens: comImg.map(({ n, k }) => ({ nome: nomeDe(k), dataUrl: n.img })) } })).salvos || [] : [];
        const onde = (n) => n.x != null ? ` (ponto a ${Math.round(n.x * 100)}% da esquerda e ${Math.round(n.y * 100)}% do topo da imagem)` : n.tracos.length ? " (com rabisco na imagem)" : n.t != null ? "" : " (comentário geral)";
        const linhas = ns.map((n, k) => { const s = salvos.find((x) => x.nome === nomeDe(k)); return `${k + 1}) [${n.rotulo}${n.t != null ? " · " + mmss(n.t) : ""}${n.t2 != null ? " até " + mmss(n.t2) : ""}]${onde(n)} ${n.texto || "(ver o rabisco)"}${s ? `\n   imagem do ponto marcado: ${s.abs}` : ""}`; });
        const texto = `(${ns.length} ${ns.length === 1 ? "comentário" : "comentários"} da avaliação)\n` + linhas.join("\n");
        await api(`/api/banco/recadastros/${r.id}/ajuste`, { method: "POST", body: { texto, imagens: salvos.map((s) => s.rel) } });
        const sessao = await window.sessaoDaFicha?.(refs);
        window.marcarPedidoDaFicha?.(refs);
        pedirAoClaude(pedidoAjuste(texto + (salvos.length ? "\nAbra cada imagem indicada antes de mexer: é o quadro comentado, com o rabisco ou o ponto marcado, se houver." : "")), sessao);
        // a avaliação volta a abrir (status "Ajuste pedido"), acompanhando até a versão nova chegar
        setTimeout(async () => { await renderBanco(rota); abrirDoCartao(r.id); }, 0);
      },
    });
    chatDaRecad(false);
    avisarFichaReenviada(r, rota, aval);
  }
  // ficha em janela de prévia fixa (ficha.js): palco à esquerda, abas e tópicos à direita, setas entre as fichas da lista
  function openItem(code) {
    const i = BY[code]; if (!i) return;
    const ru = realUrl(code), cu = clipUrl(code), foto = /^(png|jpg)$/.test(clipExt(code) || "");
    const midia = (url, leg, img) => `<figure class="fx-midia">${img ? `<img src="${url}" alt="${esc(i.name)}" />` : `<video src="${url}" muted loop playsinline></video>`}<figcaption>${leg}</figcaption></figure>`;
    const resultado = ru && midia(ru, "Feito numa filmagem real"), referencia = cu && midia(cu, i.motor === "motion" && !i.refs?.length ? "Trecho do estilo" : capRef(i), foto);
    const folhas = (i.refs || []).filter((r) => B.REFS[r]);
    const vistas = [];
    if (resultado) vistas.push({ id: "res", rotulo: "Resultado", html: resultado });
    if (referencia) vistas.push({ id: "ref", rotulo: resultado ? "Referência" : "Prévia", html: referencia });
    if (resultado && referencia) vistas.push({ id: "duo", rotulo: "Lado a lado", html: `<div class="fx-duo">${resultado}${referencia}</div><button type="button" class="bt-p" data-duo-sync title="As duas prévias do começo, juntas">${rot("play", "Tocar juntos do início")}</button>` });
    if (i.video) vistas.push({ id: "estilo", rotulo: "Vídeo do estilo", html: `<figure class="fx-midia"><video src="/api/banco/${i.video}" controls preload="metadata"></video><figcaption>A Montagem segue este vídeo todo</figcaption></figure>` });
    if (folhas.length) vistas.push({ id: "quadros", rotulo: "Quadros", html: `<div class="fx-quadros">${folhas.map((r) => `<figure class="fx-midia"><img src="${prevUrl(r)}" loading="lazy" alt="Folha de contato de ${r}" /><figcaption><b>${r}</b> · ${esc(B.REFS[r].desc)}</figcaption></figure>`).join("")}</div>` });
    if (i.colors) vistas[vistas.length && cu ? "push" : "unshift"]({ id: "cores", rotulo: "Paleta", html: `<div class="fx-paleta">${i.colors.map((c) => `<span style="background:${esc(c)}"></span>`).join("")}</div>` });
    if (!vistas.length) vistas.push({ id: "nada", rotulo: "", html: `<p class="empty">Esta ficha ainda não tem prévia</p>` });
    const lista = [...new Set([...document.querySelectorAll("#bmain [data-code]")].map((d) => d.dataset.code))].filter((c) => BY[c]);
    const onde = lista.indexOf(code), rec = recadDaFicha(code), origem = origemDe(code);
    const medidas = idx.medidas?.[code];
    const m = fichaJanela({
      titulo: i.name,
      chips: `<span class="code">${esc(i.code)}</span>${kitBadge(i.kit)}<span class="chip">${esc(B.CATS.find((c) => c.key === i.cat)?.label || i.cat)}</span>${statusBadge(code)}${cutBadge(i.cut)}`,
      aviso: rec ? avisoUi("", "Aguardando sua aprovação", rec.primeiro ? "Primeira versão do cadastro." : "Ficha refeita pelo método de escaneamento.", `<button class="primary bt-m" data-recad="${esc(rec.id)}">Avaliar</button>`) : "",
      vistas,
      abas: [
        { id: "resumo", rotulo: "Resumo" }, { id: "como", rotulo: "Como fazer" },
        ...(medidas ? [{ id: "medidas", rotulo: "Medidas", carregar: async () => { const r = await fetch("/api/banco/" + medidas); if (!r.ok) throw 0; return `<div class="md">${md(await r.text())}</div>`; } }] : []),
        { id: "origem", rotulo: "Origem" },
      ],
      pe: `<button type="button" class="${rec ? "" : "primary "}bt-m" data-ajuste title="Escrever o que mudar e pedir ao Claude">${rot("enviar", "Pedir ajuste")}</button><button type="button" class="bt-m" data-editar title="Mudar o texto da ficha e o card">${rot("editar", "Editar")}</button><button type="button" class="bt-m" data-copy1 title="Copiar o pedido só desta ficha">${rot("copiar", "Copiar pedido")}</button><button type="button" class="bt-m ico" data-menu title="Mais ações">${ic("mais")}</button>`,
      nav: onde >= 0 && lista.length > 1 ? { i: onde, n: lista.length, ir: (p) => openItem(lista[(onde + p + lista.length) % lista.length]) } : null,
    });
    const preencher = (f) => {
      const texto = f?.md?.texto || (i.bullets || []).map((b) => "- " + b).join("\n");
      const { ref, itens } = fichaTopicos(texto);
      const cores = [...new Set((i.colors || [i.cores, texto].join(" ").match(/#[0-9a-f]{6}\b/gi) || []).map((c) => c.toUpperCase()))].slice(0, 10);
      const campo = (k, v) => v ? `<div class="fx-campo"><small>${k}</small>${v}</div>` : "";
      const titulos = itens.map((t, k) => [t.titulo, k]).filter(([t]) => t);
      m.preencher("resumo", campo(i.cat === "efeitos" ? "Ideia" : "Quando usar", esc(i.tom))
        + campo("Tipo", i.tipo && esc({ "motion+locucao": "Motion e locução", "motion+takes": "Motion e takes gravados", misto: "Misto (motion, locução e takes)" }[i.tipo] || i.tipo))
        + fichaCores(cores) + campo("Fontes", esc(i.fontes))
        + campo("Neste estilo · clique para abrir", titulos.length && `<div class="fx-ir">${titulos.map(([t, k]) => `<button type="button" class="bt-p" data-ir-topico="${k}">${esc(t.replace(/`/g, ""))}</button>`).join("")}</div>`));
      m.preencher("como", fichaTopicosHtml(itens));
      m.preencher("origem", campo("Referência no texto", ref && md(ref.replace(/^\*\*Ref:?\*\*\s*/, "")))
        + campo("Referências", (i.refs || []).length && `<div class="bv-refs">${i.refs.map((r) => `<span class="ref">${esc(r)}</span>`).join("")}</div>`)
        + campo("Fonte", esc(i.src)) + campo("Arquivo", `<code>${esc(B.CATS.find((c) => c.key === i.cat)?.file)}</code>`)
        + (origem ? `<button type="button" class="bt-m" data-origem title="A referência que gerou esta ficha (dá para desfazer o cadastro por lá)">${rot("olho", "Referência de origem")}</button>` : ""));
    };
    api("/api/banco/ficha/" + code).then(preencher, () => preencher(null));
    m.addEventListener("click", (e) => {
      const q = (x) => e.target.closest(x);
      if (q("[data-recad]")) { m.fechar(); return openRecad(q("[data-recad]").dataset.recad); }
      if (q("[data-origem]")) { m.fechar(); return openNovo(origem.id); }
      if (q("[data-copy1]")) return copyText(`/banco-visual Quero usar a ficha ${code} (${i.name}) neste vídeo: `, "Pedido copiado");
      if (q("[data-editar]")) { m.fechar(); return editarFicha(code); }
      if (q("[data-ajuste]")) { m.fechar(); return pedirAjusteFicha(code, i); }
      if (q("[data-menu]")) menuEm(q("[data-menu]"), [["mover", "Mover de aba", "", false, false, "seta"], ["copiar", "Copiar para outra aba", "", false, false, "copiar"], ["excluir", "Excluir", "Fica cópia em backups", false, false, "lixo"]], (v) => {
        m.fechar();
        if (v === "mover") moverFicha(code, i); else loteAcao(v, [code]);
      }, undefined, (menu) => menu.querySelector('[data-v="excluir"]').classList.add("perigo"));
    });
  }
  // Editar uma ficha: o card (o que aparece aqui) e o texto completo da ficha no .md (o que o Claude lê para montar).
  async function editarFicha(code) {
    let f; try { f = await api("/api/banco/ficha/" + code); } catch (e) { return toast("Erro: " + e.message); }
    const c = f.card || {}, m = document.createElement("div"); m.className = "modal"; document.body.appendChild(m);
    const tipos = { "": "—", "motion+locucao": "Motion e locução", "motion+takes": "Motion e takes gravados", misto: "Misto (motion, locução e takes)" };
    m.innerHTML = `<form class="in refform ef-form" style="max-width:820px">
      <h3 style="margin-top:0" data-ico="editar">Editar a ficha <span class="code">${esc(code)}</span></h3>
      ${f.card ? `<p class="sub" style="margin:0">O <b>card</b> é o resumo que aparece no banco e na Montagem.</p>
      <label>Nome<input name="name" value="${esc(c.name || "")}" required /></label>
      <label>Tom / uso<input name="tom" value="${esc(c.tom || "")}" /></label>
      <div class="dois"><label>Cores<input name="cores" value="${esc(c.cores || "")}" /></label><label>Fontes<input name="fontes" value="${esc(c.fontes || "")}" /></label></div>
      ${f.motor === "motion" ? `<label>Tipo<select name="tipo">${Object.entries(tipos).map(([k, l]) => `<option value="${k}" ${(c.tipo || "") === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>` : ""}
      <label>Tópicos do card (um por linha)<textarea name="bullets" rows="6">${esc((c.bullets || []).join("\n"))}</textarea></label>` : ""}
      ${f.md ? `<label><span>Ficha completa (<code>${esc(f.md.arquivo)}</code>): é o que o Claude lê para montar. A 1ª linha precisa continuar começando com <code>## ${esc(code)}</code>.</span><textarea name="md" rows="14" class="ef-md">${esc(f.md.texto)}</textarea></label>`
        : `<p class="hint">Esta ficha não tem texto em .md (só o card).</p>`}
      <p class="hint" style="margin:0">Antes de salvar, uma cópia dos arquivos vai para <code>backups/</code> do EditClau.</p>
      <div class="row" style="justify-content:flex-end"><button type="button" class="ghost" data-x>Cancelar</button><button class="primary" type="submit">Salvar</button></div>
    </form>`;
    const form = m.querySelector("form");
    m.addEventListener("click", (e) => { if (e.target.closest("[data-x]") || e.target === m) m.remove(); });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const body = {};
      if (f.card) body.card = { name: form.name.value, tom: form.tom.value, cores: form.cores.value, fontes: form.fontes.value, bullets: form.bullets.value.split(/\r?\n/).map((x) => x.trim()).filter(Boolean), ...(form.tipo ? { tipo: form.tipo.value } : {}) };
      if (f.md && form.md.value !== f.md.texto) body.md = form.md.value;
      const bt = form.querySelector("[type=submit]"); bt.disabled = true; bt.textContent = "Salvando…";
      try { await api("/api/banco/ficha/" + code, { method: "POST", body }); toast(`Ficha ${code} salva`); m.remove(); bancoData = null; setTimeout(() => location.reload(), 500); }
      catch (er) { bt.disabled = false; bt.textContent = "Salvar"; toast(er.message); }
    };
  }
  // Mover de aba: a ficha vai para outra categoria (de outro motor, se quiser); o código continua o mesmo
  function moverFicha(code, i) {
    // Cartões por motor (opção A do editor, 20/12/2026): as abas de destino em cartões, agrupadas em Vídeo e Motion, e o caminho de/para embaixo
    const NOMES = { video: "Vídeo", motion: "Motion" }, ICO = { video: "filme", motion: "faisca" };
    const cats = B.CATS.filter((c) => !["referencias", "novos", "ritmo"].includes(c.key) && /^fichas\//.test(c.file || "") && c.key !== i.cat);
    const rotulo = (c) => `${NOMES[c.motor || "video"]} › ${c.label}`;
    const hoje = rotulo(B.CATS.find((c) => c.key === i.cat) || { label: i.cat, motor: i.motor });
    const ini = (cats.find((c) => c.key === "estilos-m") || cats[0] || {}).key;
    const m = document.createElement("div"); m.className = "modal"; document.body.appendChild(m);
    m.innerHTML = `<form class="in refform cc-form" style="max-width:560px">
      <header class="ex-cab"><span class="ex-ic">${ic("banco")}</span><div><h3>Mover a ficha <span class="code">${esc(code)}</span> de aba</h3><p>${esc(i.name)}</p></div></header>
      ${["video", "motion"].map((mo) => { const l = cats.filter((c) => (c.motor || "video") === mo); return l.length ? `<div class="fmt-escolha" role="radiogroup" aria-label="${NOMES[mo]}"><b>${ic(ICO[mo])} ${NOMES[mo]}</b><div class="fmt-ops">${l.map((c) => `<label class="fmt-op"><input type="radio" name="para" value="${esc(c.key)}" ${c.key === ini ? "checked" : ""} /><span><b>${esc(c.label)}</b></span></label>`).join("")}</div></div>` : ""; }).join("")}
      <div class="cc-fim mv-rota">${ic("dir")}<span>Vai de ${esc(hoje)} para</span><b data-dest></b></div>
      <p class="hint" style="margin:0">O código <b>${esc(code)}</b> não muda: projetos e receitas que já usam a ficha continuam achando. Uma cópia de antes fica em <code>backups/</code>. Para virar um estilo completo, depois use <b>Pedir o ajuste ao Claude</b>.</p>
      <div class="row ex-acoes"><button type="button" class="ghost" data-x>Cancelar</button><button class="primary" type="submit">Mover</button></div>
    </form>`;
    const f = m.querySelector("form");
    const pinta = () => { const c = cats.find((x) => x.key === f.para.value); m.querySelector("[data-dest]").textContent = c ? rotulo(c) : "—"; };
    pinta(); f.onchange = pinta;
    m.addEventListener("click", (e) => { if (e.target.closest("[data-x]") || e.target === m) m.remove(); });
    f.onsubmit = async (e) => {
      e.preventDefault(); if (!f.para.value) return toast("Escolha a aba de destino");
      const ok = f.querySelector("[type=submit]"); ok.disabled = true; ok.textContent = "Movendo…";
      try { const r = await api("/api/banco/ficha/" + code + "/mover", { method: "POST", body: { cat: f.para.value } }); toast(`${code} agora está em ${NOMES[r.motor]}`); m.remove(); try { localStorage.setItem("editclau.banco.motor", r.motor); } catch {} bancoData = null; setTimeout(() => location.reload(), 500); }
      catch (er) { ok.disabled = false; ok.textContent = "Mover"; toast(er.message); }
    };
  }
  // Pedir ajuste ao Claude: o editor escreve o que mudar e o Claude edita a ficha e o card juntos (e refaz a prévia, se precisar)
  function pedirAjusteFicha(code, i) {
    const m = document.createElement("div"); m.className = "modal"; document.body.appendChild(m);
    m.innerHTML = `<div class="in" style="max-width:620px"><h3 style="margin-top:0" data-ico="claude">Pedir ajuste da ficha <span class="code">${esc(code)}</span></h3>
      <p class="sub" style="margin:0 0 8px">${esc(i.name)}</p>
      <label>O que mudar<textarea data-aj rows="5" placeholder="ex.: o ritmo está rápido demais, a média é 1,5 s por plano; acrescente que a legenda fica no terço de baixo; refaça a prévia do trecho 0:20–0:25"></textarea></label>
      <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="ghost" data-x>Cancelar</button><button class="primary" data-ok>Gerar o pedido</button></div></div>`;
    m.addEventListener("click", (e) => {
      if (e.target.closest("[data-x]") || e.target === m) return m.remove();
      if (!e.target.closest("[data-ok]")) return;
      const txt = m.querySelector("[data-aj]").value.trim(); if (!txt) return toast("Escreva o que mudar");
      m.remove();
      const arq = (B.CATS.find((c) => c.key === i.cat) || {}).file || "fichas/";
      pedirAoClaude(
        `EditClau: ajustar a ficha ${code} (${i.name}) do banco visual (skill banco-visual). O que mudar: ${txt}\nEdite juntos o bloco "## ${code}" em ${arq} e o item ${code} do catalogo.js (o card); mantenha o código e o formato das outras fichas. Se a prévia (previews/clips/${code}.mp4) não servir mais, refaça com scripts/clipe-previa.sh. No fim, diga o que mudou.`);
    });
  }
  function openRef(code) {
    const r = B.REFS[code]; if (!r) return;
    dialog(`<span class="code">${code}</span>${kitBadge(r.kit)}<span class="chip">Referência</span><span class="chip">${esc(r.fmt)}</span>`, r.desc.split(/[:;]/)[0],
      meta([["Duração", `${esc(r.dur)} · ${r.cortes} cortes`], ["Arquivo", `<code>${esc(r.arquivo || `SaveClip.App_${r.id}…mp4`)}</code>`],
        ["Fichas", `<div class="bv-refs">${r.fichas.split(/,\s*/).map((f) => BY[f] ? `<button class="ref" data-item="${f}">${esc(f)} · ${esc(BY[f].name)}</button>` : `<span class="ref">${esc(f)}</span>`).join("")}</div>`]])
      + `<p style="margin:0 0 12px">${esc(r.desc)}</p>`
      + (() => { // vídeos: o inteiro (se está no banco) e os cortes das fichas; a folha de contato vem depois
        const inteiro = idx.refVideos?.[code] ? `/api/banco/previews/refs/${code}.mp4?v=${idx.refVideos[code]}` : /^novos\/.+\.(mp4|webm|m4v)$/i.test(r.arquivo || "") ? "/api/banco/" + r.arquivo : null;
        const vs = [...(inteiro ? [{ t: "Vídeo inteiro", url: inteiro, grande: true }] : []),...clipsDaRef(code).map((c) => ({ t: `Corte da ficha ${c.f}${BY[c.f] ? " · " + BY[c.f].name : ""}`, url: c.url }))];
        return vs.length ? `<div class="bv-videos" style="display:flex;gap:12px;flex-wrap:wrap;margin:0 0 12px">${vs.map((v) => `<figure style="margin:0;max-width:${v.grande ? 300 : 200}px"><video src="${esc(v.url)}" controls ${v.grande ? "" : "muted loop"} playsinline preload="metadata" style="width:100%;border-radius:var(--rm);background:#000"></video><figcaption class="hint" style="margin-top:4px">${esc(v.t)}</figcaption></figure>`).join("")}</div>` : "";
      })() + sheets([code]))
      .addEventListener("click", (e) => { const it = e.target.closest("[data-item]"); if (it) { e.currentTarget.remove(); openItem(it.dataset.item); } });
  }
  // Editar uma referência que ainda aguarda cadastro (o que você escreveu; o vídeo enviado continua o mesmo)
  function editarNovo(d) {
    const m = document.createElement("div"); m.className = "modal"; document.body.appendChild(m);
    const fmt = (s) => (s == null ? "" : `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0").replace(/.0$/, "")}`); // 0:12.5 (sem perder o décimo)
    const tela = telaDaCat(d.categoria), T = REF_TELAS[tela], arte = tela === "design"; // os campos seguem a aba da referência
    m.innerHTML = `<form class="in refform" style="max-width:640px">
      <h3 style="margin-top:0" data-ico="editar">Editar a referência</h3>
      <p class="sub" style="margin:0">Ainda não foi cadastrada: o que mudar aqui o Claude usa no cadastro.</p>
      <label>O que chamou atenção<textarea name="descricao" rows="3" required>${esc(d.descricao || "")}</textarea></label>
      <label>Onde viu (link ou caminho)<input name="onde" value="${esc(d.onde || "")}" /></label>
      ${T.tipos ? `<div class="${arte ? "dois" : ""}">${campoTipo(T, d.tipo)}${arte ? `<label>Marca (opcional)<input name="marca" value="${esc(d.marca || "")}" placeholder="se o estilo é de um cliente" /></label>` : ""}</div>` : ""}
      <div class="dois"><label>Nome<input name="nome" value="${esc(d.nome || "")}" placeholder="(o Claude dá o nome)" /></label>
        <label>Categoria<select name="categoria">${Object.entries(LABEL_NOVO).map(([k, l]) => `<option value="${k}" ${(d.categoria || "outro") === k ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
      <div class="dois"><label>Tom<input name="tom" value="${esc(d.tom || "")}" placeholder="(o Claude decide)" /></label><label>Cores<input name="cores" value="${esc(d.cores || "")}" placeholder="${T.cores}" /></label></div>
      <div class="dois" ${arte ? "hidden" : ""}><label ${tela === "motion" ? "hidden" : ""}>Recorte da pessoa<select name="recorte"><option value="" ${d.recorte == null ? "selected" : ""}>O Claude decide</option><option value="sim" ${d.recorte === true ? "selected" : ""}>Precisa recortar</option><option value="nao" ${d.recorte === false ? "selected" : ""}>Não precisa</option></select></label>
        <div class="dois" style="gap:8px"><label>Trecho: início<input name="trechoIni" value="${esc(fmt(d.trecho?.ini))}" placeholder="ex.: 0:12" /></label><label>Fim<input name="trechoFim" value="${esc(fmt(d.trecho?.fim))}" placeholder="ex.: 0:16" /></label></div></div>
      <div class="row" style="justify-content:flex-end"><button type="button" class="ghost" data-x>Cancelar</button><button class="primary" type="submit">Salvar</button></div>
    </form>`;
    const form = m.querySelector("form");
    m.addEventListener("click", (e) => { if (e.target.closest("[data-x]") || e.target === m) m.remove(); });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(["descricao", "onde", "nome", "categoria", "tom", "cores", "trechoIni", "trechoFim"].map((k) => [k, form[k].value]));
      body.recorte = form.recorte.value === "sim" ? true : form.recorte.value === "nao" ? false : null;
      if (form.tipo) body.tipo = form.tipo.value; if (form.marca) body.marca = form.marca.value;
      const bt = form.querySelector("[type=submit]"); bt.disabled = true; bt.textContent = "Salvando…";
      try { await api("/api/banco/novos/" + d.id + "/editar", { method: "POST", body }); m.remove(); toast("Referência atualizada"); renderBanco(rota); }
      catch (er) { bt.disabled = false; bt.textContent = "Salvar"; toast(er.message); }
    };
  }
  // Desfazer o cadastro: mostra o que sai (fichas, referência, prévias), onde elas são usadas e deixa escolher o destino.
  async function desfazerCadastro(d, pai) {
    let imp; try { imp = await api("/api/banco/novos/" + d.id + "/impacto"); } catch (e) { return toast("Erro: " + e.message); }
    const m = document.createElement("div"); m.className = "modal"; document.body.appendChild(m);
    const lista = (arr, f) => arr.length ? `<ul class="dz-lista">${arr.map(f).join("")}</ul>` : "";
    const usos = [...imp.usos.receitas.map((x) => `receita <b>${esc(x.nome)}</b> (${esc(x.codigos.join(", "))})`), ...imp.usos.projetos.map((x) => `projeto <b>${esc(x.nome)}</b> (${esc(x.codigos.join(", "))})`)];
    m.innerHTML = `<div class="in" style="max-width:640px"><h3 style="margin-top:0" data-ico="desfazer">Desfazer o cadastro</h3>
      <p class="sub" style="margin:0 0 8px">${esc(imp.nome || d.nome || "")}</p>
      ${!imp.podeDesfazer ? `<p>${esc(imp.motivo)}</p><div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Fechar</button></div>` : `
      <div class="dz-sec"><b>Vai sair do banco</b>
        ${lista(imp.fichas, (f) => `<li><span class="code">${esc(f.codigo)}</span> ${esc(f.titulo || "")} <span class="mute">${f.arquivo ? "em " + esc(f.arquivo.split("/").pop()) : "só no catálogo"}</span></li>`)}
        ${lista(imp.refs, (f) => `<li><span class="code">${esc(f.codigo)}</span> a referência (ficha de origem e miniatura)</li>`)}
        <p class="hint" style="margin:4px 0 0">${imp.arquivos.length} arquivo(s) de prévia. Os códigos seguintes não mudam: o apagado fica vago.</p></div>
      ${imp.mantidas.length ? `<div class="dz-sec"><b>Fica no banco</b>${lista(imp.mantidas, (x) => `<li><span class="code">${esc(x.codigo)}</span> <span class="mute">${esc(x.motivo)}</span></li>`)}</div>` : ""}
      ${usos.length ? avisoUi("", "Está em uso", `${lista(usos, (x) => `<li>${x}</li>`)}Esses projetos e receitas continuam com o código, mas a ficha deixa de existir: o Claude não vai achar o que ela diz.`) : ""}
      ${imp.citadas.length ? `<div class="dz-sec"><b>Outras fichas citam</b>${lista(imp.citadas, (x) => `<li><span class="code">${esc(x.em)}</span> menciona a <span class="code">${esc(x.codigo)}</span> no texto <span class="mute">(o texto fica como está)</span></li>`)}</div>` : ""}
      ${imp.aviso.length ? `<p class="hint">${imp.aviso.map(esc).join("<br/>")}</p>` : ""}
      <div class="dz-sec"><b>O que fazer com a referência?</b>
        <label class="dz-op"><input type="radio" name="dz" value="pendente" checked/><span><b>Voltar para “aguardando cadastro”</b><br/><span class="mute">Mantém o vídeo, o trecho e o que você escreveu. Dá para ajustar a descrição e pedir o cadastro de novo.</span></span></label>
        <label class="dz-op"><input type="radio" name="dz" value="remover"/><span><b>Remover de vez</b><br/><span class="mute">A referência some da lista e o vídeo enviado também é apagado.</span></span></label></div>
      <p class="hint">Antes de apagar, uma cópia dos arquivos do banco fica em <code>backups/</code> do EditClau.</p>
      <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Cancelar</button><button class="primary" data-ok>Desfazer cadastro</button></div>`}</div>`;
    m.addEventListener("click", async (e) => {
      if (e.target.closest("[data-x]") || e.target === m) return m.remove();
      const ok = e.target.closest("[data-ok]"); if (!ok) return;
      const destino = m.querySelector('input[name="dz"]:checked')?.value || "pendente";
      ok.disabled = true; ok.textContent = "Desfazendo…";
      try {
        const r = await api("/api/banco/novos/" + d.id + "/desfazer", { method: "POST", body: { destino } });
        toast(`Cadastro desfeito (${[...r.fichas, ...r.refs].join(", ")}). Cópia em backups/${r.backup.split(/[\\\\/]/).pop()}`);
        m.remove(); pai?.remove();
        bancoData = null; setTimeout(() => location.reload(), 600); // o catálogo (catalogo.js) é um script fixo da página: recarrega para sumirem as fichas
      } catch (er) { ok.disabled = false; ok.textContent = "Desfazer cadastro"; toast(er.message); }
    });
  }
  function openNovo(id) {
    const d = novos.find((x) => x.id === id) || (idx.novos || []).find((x) => x.id === id); if (!d) return;
    const done = d.status === "cadastrado";
    const midia = (a) => /\.(jpe?g|png|webp|gif)$/i.test(a) ? `<figure class="bv-sheet"><img src="/api/banco/${a}" alt=""/></figure>` : /\.(mp4|webm|m4v)$/i.test(a) ? `<figure class="bv-sheet"><video src="/api/banco/${a}" controls preload="metadata"></video></figure>` : `<p><a href="/api/banco/${a}" target="_blank" class="chip">${esc(a.split("/").pop())}</a></p>`;
    const m = dialog(`<span class="code">${done && d.codigo ? esc(d.codigo) : "NOVO"}</span><span class="chip ${done ? "feito" : "pendente"}">${done ? "Cadastrado" : "Aguardando cadastro"}</span>${d.recorte ? `<span class="chip cut">${ic("tesoura")} recorte</span>` : ""}`, d.nome || "Referência sem nome (o Claude dá o nome)",
      meta([["Categoria", esc(LABEL_NOVO[d.categoria] || d.categoria || "—")], ["Tipo", esc(d.tipo)], ["Marca", esc(d.marca)], ["Tom / uso", esc(d.tom)],
        ["Onde viu", d.onde && (/^https?:\/\//i.test(d.onde) ? `<a href="${esc(d.onde)}" target="_blank" style="color:var(--c1);word-break:break-all">${esc(d.onde)}</a>` : `<code style="word-break:break-all">${esc(d.onde)}</code>`)],
        ["Cores / fontes", esc(d.cores)], ["Guardado em", fmtDate(Date.parse(d.criada))], ["Ficha", done && d.codigo ? esc(d.codigo + (d.arquivo ? " em " + d.arquivo : "")) : ""]])
      + (d.previa ? `<figure class="bv-clip"><video src="/api/banco/${d.previa}" autoplay muted loop playsinline></video><figcaption>Prévia do trecho ${fmtDur(d.trecho?.ini)}–${fmtDur(d.trecho?.fim)}</figcaption></figure>`
        : done ? (String(d.codigo || "").match(/\b[A-Z]{1,3}\d{2,3}\b/g) || []).filter((c) => clipUrl(c)).map((c) => `<figure class="bv-clip"><video src="${clipUrl(c)}" autoplay muted loop playsinline></video><figcaption>Prévia da ficha ${c}${BY[c] ? " · " + esc(BY[c].name) : ""}</figcaption></figure>`).join("") : "")
      + (d.descricao ? `<p style="white-space:pre-wrap;margin:0 0 12px">${esc(d.descricao)}</p>` : "")
      // análise cena a cena do vidIQ (feita pelo Claude no cadastro, guardada em novos/<id>_analise.md)
      + (d.analise ? `<details class="bv-analise" open><summary>Análise do vídeo pelo vidIQ (cena a cena)</summary><div class="md" id="an-md">Carregando…</div></details>`
        : d.analisar && !done ? `<p class="hint">Análise com o vidIQ pedida: o Claude assiste o vídeo pelo link no cadastro.</p>` : "")
      + (d.arquivos || []).map(midia).join("")
      + (done ? (d.base ? "" : `<div class="row" style="margin-top:12px"><button class="ghost" data-desfazer>Desfazer cadastro…</button><span class="hint" style="margin:0">Tira as fichas que esta referência gerou do banco.</span></div>`)
        : `<div class="bv-howto">Para virar ficha, use “Pedir cadastro ao Claude” no topo do banco.</div><div class="row" id="delrow" style="margin-top:12px"><button class="ghost" data-editnovo>Editar</button><button class="ghost" data-del>Remover da lista</button></div>`));
    if (d.analise) fetch("/api/banco/" + d.analise.split("/").map(encodeURIComponent).join("/")).then((r) => r.text()).then((t) => ($("#an-md", m).innerHTML = md(t))).catch(() => ($("#an-md", m).textContent = "Não consegui abrir a análise."));
    m.addEventListener("click", async (e) => {
      if (e.target.closest("[data-del]")) $("#delrow", m).innerHTML = `Remover esta referência? <button class="primary" data-sim>Sim, remover</button><button class="ghost" data-nao>Cancelar</button>`;
      if (e.target.closest("[data-nao]")) $("#delrow", m).innerHTML = `<button class="ghost" data-del>Remover da lista</button>`;
      if (e.target.closest("[data-desfazer]")) desfazerCadastro(d, m);
      if (e.target.closest("[data-editnovo]")) { m.remove(); editarNovo(d); }
      if (e.target.closest("[data-sim]")) { try { await api("/api/banco/novos/" + id, { method: "DELETE" }); m.remove(); toast("Referência removida"); renderBanco(rota); } catch (er) { toast(er.message); } }
    });
  }

  // ---- seleção em lote: Mover, Copiar e Excluir pelo botão direito (cada ficha passa pela mesma rota da ficha sozinha, com cópia em backups/)
  const NOMES_MOTOR = { video: "Vídeo", motion: "Motion" };
  const catsDeFicha = () => B.CATS.filter((c) => !["referencias", "novos", "ritmo"].includes(c.key) && /^fichas\//.test(c.file || ""));
  function pintarSel() { // sem barra embaixo (10/12/2026): o que fazer com as marcadas fica no botão direito; Esc desmarca
    document.querySelectorAll("#bmain .bv-card[data-code]").forEach((c) => c.classList.toggle("lote-sel", sel.has(c.dataset.code)));
    $("#bmain")?.classList.toggle("lote-on", sel.size > 0);
  }
  const visiveis = () => [...document.querySelectorAll("#bmain .bv-card[data-code]")].map((c) => c.dataset.code);
  function marcar(code, shift) {
    if (shift && ultimoSel) { const v = visiveis(), a = v.indexOf(ultimoSel), z = v.indexOf(code); if (a >= 0 && z >= 0) { for (const c of v.slice(Math.min(a, z), Math.max(a, z) + 1)) sel.add(c); ultimoSel = code; return pintarSel(); } }
    sel.has(code) ? sel.delete(code) : sel.add(code); ultimoSel = code; pintarSel();
  }
  $("#bmain").addEventListener("click", (e) => {
    const chk = e.target.closest("[data-sel]"), cardEl = e.target.closest(".bv-card[data-code]");
    if (chk) { e.preventDefault(); e.stopPropagation(); return marcar(chk.dataset.sel, e.shiftKey); }
    if (cardEl && (sel.size || e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); marcar(cardEl.dataset.code, e.shiftKey); }
  }, true);
  const escLote = (e) => { if (!location.hash.startsWith("#/banco")) return document.removeEventListener("keydown", escLote); if (e.key === "Escape" && sel.size && !document.querySelector(".modal")) { sel.clear(); pintarSel(); } };
  document.addEventListener("keydown", escLote);
  // janela de escolher a aba de destino (mover ou copiar), no padrão de cartões por motor (20/12/2026, igual ao Mover a ficha)
  function escolherCat(titulo, texto, botao, atual, sub, icone) {
    return new Promise((ok) => {
      const ICO = { video: "filme", motion: "faisca" }, rot = (c) => `${NOMES_MOTOR[c.motor || "video"]} › ${c.label}`;
      const cats = catsDeFicha().filter((c) => c.key !== atual), de = atual ? B.CATS.find((c) => c.key === atual) : null;
      const m = document.createElement("div"); m.className = "modal"; document.body.appendChild(m);
      m.innerHTML = `<form class="in refform cc-form" style="max-width:560px">
        <header class="ex-cab"><span class="ex-ic">${ic(icone || "banco")}</span><div><h3>${titulo}</h3>${sub ? `<p>${sub}</p>` : ""}</div></header>
        ${["video", "motion"].map((mo) => { const l = cats.filter((c) => (c.motor || "video") === mo); return l.length ? `<div class="fmt-escolha" role="radiogroup" aria-label="${NOMES_MOTOR[mo]}"><b>${ic(ICO[mo])} ${NOMES_MOTOR[mo]}</b><div class="fmt-ops">${l.map((c, k) => `<label class="fmt-op"><input type="radio" name="para" value="${esc(c.key)}" ${c === cats[0] ? "checked" : ""} /><span><b>${esc(c.label)}</b></span></label>`).join("")}</div></div>` : ""; }).join("")}
        <div class="cc-fim mv-rota">${ic("dir")}<span>${de ? `Vai de ${esc(rot(de))} para` : "Vai para"}</span><b data-dest></b></div>
        <p class="hint" style="margin:0">${texto}</p>
        <div class="row ex-acoes"><button type="button" class="ghost" data-x>Cancelar</button><button class="primary" type="submit">${botao}</button></div>
      </form>`;
      const f = m.querySelector("form");
      const pinta = () => { const c = cats.find((x) => x.key === f.para.value); m.querySelector("[data-dest]").textContent = c ? rot(c) : "—"; };
      pinta(); f.onchange = pinta;
      m.addEventListener("click", (e) => { if (e.target.closest("[data-x]") || e.target === m) { m.remove(); ok(null); } });
      f.onsubmit = (e) => { e.preventDefault(); const v = f.para.value; if (!v) return toast("Escolha a aba de destino"); m.remove(); ok(v); };
    });
  }
  // roda a ação ficha por ficha; no fim diz o que deu e recarrega (o catálogo é um script fixo da página)
  async function emLote(codes, acao, cat) {
    const feitos = [], erros = [], onde = new Set(); let citou = 0;
    for (const [k, c] of codes.entries()) {
      toast(`${acao === "excluir" ? "Excluindo" : acao === "copiar" ? "Copiando" : "Movendo"} ${k + 1} de ${codes.length}: ${c}…`);
      try {
        const r = acao === "excluir" ? await api("/api/banco/ficha/" + c, { method: "DELETE" }) : await api("/api/banco/ficha/" + c + "/" + acao, { method: "POST", body: { cat } });
        feitos.push(acao === "copiar" ? `${c} → ${r.codigo}` : c);
        // exclusão em cascata (19/11/2026): a ficha também saiu de onde era citada
        const ct = r.citacoes; if (ct) {
          citou += ct.total || 0;
          for (const x of ct.textos || []) onde.add(x.arquivo);
          if ((ct.novos?.removidas || []).length || (ct.novos?.tirados || []).length) onde.add("novos.json");
          if (ct.receitas) onde.add("receitas");
          for (const p of ct.projetos || []) onde.add("Montagem de " + p.nome);
          for (const e of ct.erros || []) erros.push(`${c} (citações): ${e}`);
        }
      } catch (er) { erros.push(`${c}: ${er.message}`); }
    }
    const txt = `${acao === "excluir" ? "Excluídas" : acao === "copiar" ? "Copiadas" : "Movidas"}: ${feitos.join(", ") || "nenhuma"}${citou ? ` · também tirei de ${[...onde].join(", ")}` : ""}${erros.length ? ` · ${erros.length} com erro` : ""}`;
    if (erros.length) await avisar(txt + "\n\n" + erros.join("\n")); else toast(txt);
    if (acao === "mover" && cat) { try { localStorage.setItem("editclau.banco.motor", (B.CATS.find((x) => x.key === cat) || {}).motor || "video"); } catch {} }
    bancoData = null; setTimeout(() => location.reload(), erros.length ? 0 : 700);
  }
  async function loteAcao(acao, codes) {
    if (!codes.length) return;
    if (acao === "pessoal" || acao === "equipe") {
      try {
        const r = await api("/api/banco/pessoal", { method: "POST", body: { codes, pessoal: acao === "pessoal" } });
        pessoais.clear(); for (const c of r.pessoais || []) pessoais.add(c); idx.pessoais = r.pessoais || [];
        toast(acao === "pessoal" ? `${codes.length} ficha${codes.length > 1 ? "s" : ""} no Meu estilo` : `${codes.length} ficha${codes.length > 1 ? "s" : ""} saíram do Meu estilo`);
        sel.clear(); draw();
      } catch (e) { toast("Não consegui marcar: " + e.message); }
      return;
    }
    if (acao === "excluir") {
      const m = document.createElement("div"); m.className = "modal"; document.body.appendChild(m);
      m.innerHTML = `<div class="in refform cc-form" style="max-width:560px">
        <header class="ex-cab"><span class="ex-ic ex-ic-perigo">${ic("lixo")}</span><div><h3>Excluir ${codes.length} ficha${codes.length > 1 ? "s" : ""}?</h3><p>Fica uma cópia em backups/</p></div></header>
        <div class="ex-lista">${codes.map((c) => `<div><span class="code">${esc(c)}</span> ${esc(BY[c]?.name || "")}</div>`).join("")}</div>
        <p class="hint">Sai o texto da ficha no .md, o card e a prévia. Antes, uma cópia de tudo vai para <code>backups/</code> do EditClau (dá para voltar copiando de volta). A ficha também sai de todo lugar que a cita: arquivos das marcas, índice de clientes, outras fichas, receitas e a Montagem dos projetos; a referência que só tinha gerado esta ficha sai do banco. O código fica vago.</p>
        <div class="row ex-acoes"><button class="ghost" data-x>Cancelar</button><button class="primary perigo" data-ok>Excluir</button></div></div>`;
      m.addEventListener("click", (e) => { if (e.target.closest("[data-x]") || e.target === m) m.remove(); if (e.target.closest("[data-ok]")) { m.remove(); emLote(codes, "excluir"); } });
      return;
    }
    const um = codes.length === 1 ? BY[codes[0]] : null;
    const quem = codes.length > 1 ? codes.length + " fichas" : `a ficha <span class="code">${esc(codes[0])}</span>`;
    const sub = um ? esc(um.name || "") : codes.map(esc).join(", ");
    const cat = await escolherCat(acao === "copiar" ? `Copiar ${quem} para outra aba` : `Mover ${quem} de aba`,
      acao === "copiar" ? "Cada cópia ganha o próximo código livre da aba de destino, com o mesmo texto e a mesma prévia. A original fica onde está. Depois dá para editar a cópia." : "O código não muda: projetos e receitas que já usam a ficha continuam achando. Uma cópia de antes fica em <code>backups/</code>.",
      acao === "copiar" ? "Copiar" : "Mover", um?.cat, sub, acao === "copiar" ? "copiar" : "banco");
    if (cat) emLote(codes, acao, cat);
  }
  // ---- prévia da ficha: escolher o vídeo e o trecho que toca no card (até 8 s)
  function editarPrevia(code, i) {
    const fontes = [];
    if (i.video) fontes.push({ rot: "Vídeo de referência do estilo", f: i.video });
    for (const d of idx.novos || []) {
      if (!(String(d.codigo || "").replace(/\([^)]*\)/g, "").match(/\b[A-Z]{1,3}\d{2,3}\b/g) || []).includes(code)) continue;
      for (const a of d.arquivos || []) if (/\.(mp4|mov|webm|m4v)$/i.test(a) && !fontes.some((x) => x.f === a)) fontes.push({ rot: "Referência: " + (d.nome || a.split("/").pop()), f: a });
    }
    const urlDe = (f) => /^novos\//.test(f) ? "/api/banco/" + f : `/api/banco/ficha/${code}/fonte?f=${encodeURIComponent(f)}`;
    const m = document.createElement("div"); m.className = "modal"; document.body.appendChild(m);
    let atual = fontes[0]?.f || "";
    const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
    const lerT = (v) => { const p = String(v || "").trim().replace(",", ".").split(":").map(Number); return !String(v || "").trim() || p.some(isNaN) ? NaN : p.reduce((a, x) => a * 60 + x, 0); };
    const pinta = () => {
      m.innerHTML = `<div class="in" style="max-width:760px"><h3 style="margin-top:0" data-ico="play">Prévia da ficha <span class="code">${esc(code)}</span></h3>
        <p class="sub" style="margin:0 0 8px">${esc(i.name)} · o trecho escolhido toca no card ao passar o mouse (até 8 s, sem som).</p>
        ${clipUrl(code) ? `<p class="hint" style="margin:0 0 4px">Prévia atual:</p><video src="${clipUrl(code)}" autoplay muted loop playsinline style="width:220px;border-radius:var(--rm);background:#000"></video>` : ""}
        <label>Vídeo<select data-fonte>${fontes.map((x) => `<option value="${esc(x.f)}" ${x.f === atual ? "selected" : ""}>${esc(x.rot)}</option>`).join("")}${atual && !fontes.some((x) => x.f === atual) ? `<option value="${esc(atual)}" selected>${esc(atual.split(/[\\/]/).pop())}</option>` : ""}<option value="@pc">Escolher do computador…</option></select></label>
        ${atual ? `<video data-pv src="${esc(urlDe(atual))}" controls preload="metadata" style="width:100%;max-height:340px;background:#000;border-radius:var(--rm);margin-top:6px"></video>
          <div class="pv-faixa" data-faixa title="Clique para ir a um ponto; arraste as alças verde (início) e vermelha (fim) para ajustar"><div class="pv-trilho"></div><div class="pv-sel" hidden></div><i class="pv-ag"></i><b class="pv-h ini" data-h="ini" hidden><span>Início</span></b><b class="pv-h fim" data-h="fim" hidden><span>Fim</span></b></div>
          <div class="pv-leg" data-leg>Marque o início e o fim do trecho (até 8 s).</div>
          <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="ghost" data-mi>Marcar início aqui</button><label style="margin:0">Início<input data-ini style="width:90px" placeholder="0:12" /></label>
            <button class="ghost" data-mf>Marcar fim aqui</button><label style="margin:0">Fim<input data-fim style="width:90px" placeholder="0:16" /></label><button class="ghost" data-ver title="Tocar o trecho escolhido">${rot("play", "Ver trecho")}</button></div>`
          : `<p class="hint">Escolha um vídeo do computador para tirar a prévia.</p>`}
        <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-x>Cancelar</button><button class="primary" data-ok ${atual ? "" : "disabled"}>Salvar prévia</button></div></div>`;
    };
    pinta();
    let ver = null;
    // faixa sob o vídeo: o trecho marcado (verde = início, vermelho = fim), a agulha e a duração; alças arrastáveis
    const faixa = () => {
      const v = m.querySelector("[data-pv]"), f = m.querySelector("[data-faixa]"); if (!v || !f) return;
      const d = v.duration; if (!(d > 0)) return;
      const a = lerT(m.querySelector("[data-ini]").value), b = lerT(m.querySelector("[data-fim]").value);
      const pc = (t) => Math.min(100, Math.max(0, t / d * 100)) + "%";
      const hi = f.querySelector('[data-h="ini"]'), hf = f.querySelector('[data-h="fim"]'), sl = f.querySelector(".pv-sel"), leg = m.querySelector("[data-leg]");
      f.querySelector(".pv-ag").style.left = pc(v.currentTime);
      hi.hidden = isNaN(a); if (!isNaN(a)) hi.style.left = pc(a);
      hf.hidden = isNaN(b); if (!isNaN(b)) hf.style.left = pc(b);
      const ok = !isNaN(a) && !isNaN(b) && b > a;
      sl.hidden = !ok; if (ok) { sl.style.left = pc(a); sl.style.width = `calc(${pc(b)} - ${pc(a)})`; }
      const dur = ok ? b - a : 0;
      sl.classList.toggle("longo", dur > 8);
      leg.className = "pv-leg" + (dur > 8 ? " aviso" : "");
      leg.textContent = ok ? `Trecho: ${fmt(a)} → ${fmt(b)} · ${dur.toFixed(1).replace(".", ",")} s${dur > 8 ? " (passa de 8 s: encurte o trecho)" : ""}`
        : isNaN(a) && isNaN(b) ? "Marque o início e o fim do trecho (até 8 s)." : isNaN(b) ? "Falta marcar o fim." : isNaN(a) ? "Falta marcar o início." : "O fim precisa ser depois do início.";
    };
    for (const ev of ["loadedmetadata", "durationchange", "timeupdate", "seeked"]) m.addEventListener(ev, (e) => { if (e.target.matches?.("[data-pv]")) faixa(); }, true);
    m.addEventListener("input", (e) => { if (e.target.matches("[data-ini],[data-fim]")) faixa(); });
    // arrastar as alças (ajusta o campo e mostra o quadro) ou clicar/arrastar na faixa para levar a agulha
    m.addEventListener("pointerdown", (e) => {
      const f = e.target.closest("[data-faixa]"), v = m.querySelector("[data-pv]"); if (!f || !v || !(v.duration > 0)) return;
      const h = e.target.closest("[data-h]")?.dataset.h;
      const tDe = (ev) => { const r = f.getBoundingClientRect(); return Math.min(v.duration, Math.max(0, (ev.clientX - r.left) / r.width * v.duration)); };
      e.preventDefault(); f.setPointerCapture(e.pointerId);
      const mover = (ev) => { const t = tDe(ev); if (h) m.querySelector(h === "ini" ? "[data-ini]" : "[data-fim]").value = fmt(t); v.currentTime = t; faixa(); };
      mover(e);
      const fim = () => { f.removeEventListener("pointermove", mover); f.removeEventListener("pointerup", fim); f.removeEventListener("pointercancel", fim); };
      f.addEventListener("pointermove", mover); f.addEventListener("pointerup", fim); f.addEventListener("pointercancel", fim);
    });
    m.addEventListener("change", async (e) => {
      if (!e.target.matches("[data-fonte]")) return;
      if (e.target.value === "@pc") { const p = await escolherCaminho("video", "Escolher o vídeo da prévia"); if (p) atual = p; pinta(); return; }
      atual = e.target.value; pinta();
    });
    m.addEventListener("click", async (e) => {
      const v = m.querySelector("[data-pv]");
      if (e.target.closest("[data-x]") || e.target === m) return m.remove();
      if (e.target.closest("[data-mi]") && v) { m.querySelector("[data-ini]").value = fmt(v.currentTime); const f = m.querySelector("[data-fim]"); if (!f.value) f.value = fmt(Math.min(v.currentTime + 4, v.duration || 1e9)); faixa(); }
      if (e.target.closest("[data-mf]") && v) { m.querySelector("[data-fim]").value = fmt(v.currentTime); faixa(); }
      if (e.target.closest("[data-ver]") && v) { const a = lerT(m.querySelector("[data-ini]").value), b = lerT(m.querySelector("[data-fim]").value); if (!(b > a)) return toast("Marque o início e o fim"); v.currentTime = a; v.play(); clearInterval(ver); ver = setInterval(() => { if (v.currentTime >= b) { v.pause(); clearInterval(ver); } }, 50); }
      const ok = e.target.closest("[data-ok]"); if (!ok) return;
      const a = lerT(m.querySelector("[data-ini]")?.value), b = lerT(m.querySelector("[data-fim]")?.value);
      if (!(a >= 0) || !(b > a)) return toast("Marque o início e o fim do trecho");
      if (b - a > 8) return toast("A prévia tem no máximo 8 s");
      ok.disabled = true; ok.textContent = "Recortando…";
      try { await api("/api/banco/ficha/" + code + "/previa", { method: "POST", body: { fonte: atual, ini: a, fim: b } }); toast(`Prévia da ${code} trocada`); m.remove(); bancoData = null; renderBanco(rota); }
      catch (er) { ok.disabled = false; ok.textContent = "Salvar prévia"; toast(er.message); }
    });
  }
  // referência (novos.json) que gerou a ficha, para ver os detalhes e desfazer o cadastro
  const origemDe = (code) => (idx.novos || []).find((d) => d.status === "cadastrado" && !d.base && (String(d.codigo || "").replace(/\([^)]*\)/g, "").match(/\b[A-Z]{1,3}\d{2,3}\b/g) || []).includes(code));

  app.onclick = (e) => {
    if (desenhos.clique(e) || artes.clique(e)) return;
    if (!location.hash.startsWith("#/banco")) return;
    const esp = e.target.closest("[data-esp]");
    if (esp) { // liga/desliga o espelho da referência na aba Motion; a referência não muda de lugar
      const code = esp.dataset.esp, ligar = esp.dataset.on !== "1";
      api("/api/banco/espelho", { method: "POST", body: { code, motion: ligar } }).then(() => { toast(ligar ? `${code} agora também aparece em Motion` : `${code} saiu da aba Motion (continua em Vídeo › Referências)`); bancoData = null; renderBanco(rota); }).catch((er) => toast(er.message));
      return;
    }
    const b = e.target.closest("[data-item],[data-ref],[data-novo],[data-recad],[data-add],#b-cad"); if (!b) return;
    if (b.dataset.recad) return openRecad(b.dataset.recad);
    if (b.dataset.item) openItem(b.dataset.item);
    else if (b.dataset.ref) openRef(b.dataset.ref);
    else if (b.dataset.novo) openNovo(b.dataset.novo);
    else if (b.hasAttribute("data-add")) $("#b-addref").click();
    else if (b.id === "b-cad") abrirSessaoDoProjeto(null, `EditClau: cadastrar as ${pendTodos} referência(s) pendente(s) do banco visual\n${idx.novosArquivo}${(idx.novos || []).some((d) => d.categoria === "design" && aguarda(d)) ? "\nAs de categoria design são arte parada: skill analista-de-referencia, modo Arte (arte.md), nível 3." : ""}`, "Cadastro pedido ao Claude").catch((er) => { if (!avisoSemClaude(er)) toast(er.message); });
  };
  // botão direito em qualquer card do banco (10/12/2026): na ficha, as ações dela (ou de todas as marcadas); nos outros cards, os botões do próprio card
  $("#bmain").addEventListener("contextmenu", (e) => {
    const c = e.target.closest(".bv-card"); if (!c) return;
    e.preventDefault();
    const ponto = { getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY - 6 }) };
    const code = c.dataset.code;
    if (!code) {
      const th = c.querySelector(".bv-thumb[data-ref], .bv-thumb[data-novo], .bv-thumb[data-ds-ver]"); // o recadastro já tem o botão Avaliar
      const alvos = [...(th ? [th] : []), ...c.querySelectorAll(".bv-acts button")];
      menuEm(ponto, menuIcones(alvos.map((b, n) => [String(n), b === th ? th.title : b.textContent.trim()])), (v) => alvos[+v]?.click());
      return;
    }
    if (sel.size && !sel.has(code)) { sel.clear(); pintarSel(); }
    const i = BY[code], codes = sel.has(code) ? [...sel] : [code], varias = codes.length > 1, n = codes.length;
    const meu = codes.every((x) => pessoais.has(x));
    const estilo = motor !== "design" ? [[meu ? "equipe" : "pessoal", meu ? "Tirar do Meu estilo" : "Mover para Meu estilo"]] : [];
    const itens = varias
      ? [["mover", `Mover ${n} fichas para…`], ["copiar", `Copiar ${n} fichas para…`], ...estilo, ["excluir", `Excluir ${n} fichas`], ["todas", "Selecionar todas"], ["limpar", "Desmarcar tudo"]]
      : [["ver", "Ver ficha"], ["pedido", "Copiar pedido"], ["editar", "Editar ficha"], ["ajuste", "Pedir o ajuste ao Claude"], ["mover1", "Mover de aba…"], ["copiar", "Copiar para outra aba…"], ...estilo,
        ...(origemDe(code) ? [["origem", "Referência de origem"]] : []), [sel.has(code) ? "limpar" : "selecionar", sel.has(code) ? "Desmarcar" : "Selecionar"], ["excluir", "Excluir"]];
    menuEm(ponto, menuIcones(itens), (v) => {
      if (v === "ver") openItem(code);
      else if (v === "pedido") copyText(`/banco-visual Quero usar a ficha ${code} (${i.name}) neste vídeo: `, "Pedido copiado");
      else if (v === "editar") editarFicha(code);
      else if (v === "ajuste") pedirAjusteFicha(code, i);
      else if (v === "mover1") moverFicha(code, i);
      else if (v === "origem") openNovo(origemDe(code).id);
      else if (v === "selecionar") { sel.add(code); ultimoSel = code; pintarSel(); }
      else if (v === "limpar") { sel.clear(); pintarSel(); }
      else if (v === "todas") { visiveis().forEach((x) => sel.add(x)); pintarSel(); }
      else loteAcao(v, codes);
    });
  });
  let qt;
  if ($("#bq")) $("#bq").oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { bv.query = e.target.value.trim().toLowerCase(); draw(); }, 120); };
  if ($("#bnocut")) $("#bnocut").onchange = (e) => { bv.noCut = e.target.checked; draw(); };
  if ($("#bpessoal")) $("#bpessoal").onchange = (e) => { bv.soPessoal = e.target.checked; draw(); };
  if ($("#b-ordem")) $("#b-ordem").onclick = (e) => menuEm(e.currentTarget, ORDENS_BANCO.map(([v, t, d]) => [v, t, d, false, false, v === bv.ordem ? "ok" : "vazio"]), (v) => {
    bv.ordem = v; try { localStorage.setItem("editclau.banco.ordem", v); } catch {}
    $("#b-ordem").innerHTML = rot("ordenar", ORDENS_BANCO.find((o) => o[0] === v)[1]); draw();
  });
  ligarMotores();
  $("#b-addref").onclick = () => addRefModal(() => { bancoData = null; renderBanco(rota); }, motor === "motion" ? "estilo" : motor === "design" ? "design" : "outro");

  // hover: um só vídeo por vez, criado ao entrar no card e descartado ao sair (nada fica baixando à toa)
  const stopClip = (th) => { th.classList.remove("playing"); th.querySelector("video.hov")?.remove(); };
  const onOver = (e) => {
    const th = e.target.closest(".bv-thumb[data-clip]"); if (!th || th.contains(e.relatedTarget)) return;
    document.querySelectorAll(".bv-thumb.playing").forEach((t) => t !== th && stopClip(t));
    if (th.querySelector("video.hov")) return;
    const v = document.createElement("video"); v.className = "hov"; v.src = th.dataset.clip; v.muted = true; v.loop = true; v.playsInline = true;
    th.appendChild(v); th.classList.add("playing"); v.play().catch(() => {});
  };
  const onOut = (e) => { const th = e.target.closest(".bv-thumb[data-clip]"); if (th && !th.contains(e.relatedTarget)) stopClip(th); };
  app.addEventListener("pointerover", onOver); app.addEventListener("pointerout", onOut);
  cleanup = () => { app.onclick = null; app.style.paddingBottom = ""; app.removeEventListener("pointerover", onOver); app.removeEventListener("pointerout", onOut); };
  await draw();
}
// linha superior do banco: Vídeo | Motion | Design | Meus assets | Marcas (Design voltou em 08/12/2026, só com os estilos salvos do modo Arte;
// Marcas saiu da barra lateral e virou o último botão em 20/12/2026, tela em marcas-ui.js)
function linhaMotores(motor, B, idx) {
  const conta = (k) => k === "design" ? artesDoBanco(idx).total : B.ITEMS.filter((i) => (i.motor || "video") === k).length + (k === "motion" ? desenhosDoBanco(idx).total : 0);
  const paraAvaliar = (k) => (idx.recadastros || []).filter((r) => aguardaAvaliacao(r) && (r.tipo === "arte" ? k === "design" : k === (B.ITEMS.find((i) => i.code === r.codigo)?.motor || (B.ITEMS.some((i) => i.code === r.codigo) ? "video" : "")))).length;
  return [["video", "Vídeo"], ["motion", "Motion"], ["design", "Design"], ["assets", "Meus assets"], ["marcas", "Marcas"]].map(([k, l]) => `<button class="bv-motor-btn ${motor === k ? "on" : ""}" data-motor="${k}">${l} <span class="n">${k === "assets" || k === "marcas" ? "" : conta(k)}</span>${bolinha(paraAvaliar(k))}</button>`).join("");
}
const ligarMotores = () => document.querySelectorAll(".bv-motor-btn").forEach((btn) => btn.onclick = () => { if (["assets", "marcas"].includes(btn.dataset.motor)) { location.hash = "#/banco/" + btn.dataset.motor; return; } try { localStorage.setItem("editclau.banco.motor", btn.dataset.motor); } catch {} location.hash = "#/banco"; renderBanco(""); });
// DESENHO ANIMADO (07/12/2026): categoria do motor Motion com os ESTILOS SALVOS da skill desenhista
// (banco-visual/skills/desenhista/estilos/<id>/: estilo.json, estilo.md, previa.mp4 que toca no card e previa.jpg de reserva).
// Não vem do catálogo: estilo salvo na pasta aparece sozinho. O que a skill faz fica na Guia e ajuda › Como funciona.
const pedidoEstiloSkill = (x, e) => x.nome === "analista-de-referencia" ? `Usar o estilo "${e.nome}" (${e.codigo || e.id})` : `${x.pedido || "EditClau " + x.titulo + ":"} nova história no estilo "${e.nome}" (${e.codigo || e.id})`;
const urlBanco = (r) => "/api/banco/" + r.split("/").map(encodeURIComponent).join("/");
function desenhosDoBanco(idx) {
  const x = (idx.skills || []).find((s) => s.nome === "desenhista") || { titulo: "Desenhista", pedido: "EditClau Desenho:", estilos: [] };
  return estilosSalvos(x, { busca: "desenho animado desenhista", dica: "Copia o pedido de uma história nova neste estilo", copiado: "Pedido com o estilo copiado: cole na conversa do Claude",
    vazio: ["Nenhum estilo de desenho salvo ainda", `Peça um desenho com <b>${esc(x.pedido)}</b> e, quando aprovar o visual, peça para salvar o estilo: ele aparece aqui.`] });
}
// DESIGN (08/12/2026): estilos de arte parada salvos pelo modo Arte do analista-de-referencia (AD01…) e o conhecimento de arte
// (o da equipe, arte-conhecimento.md, e o do editor, banco-visual/skills/analista-de-referencia/conhecimento.md).
function artesDoBanco(idx) {
  const x = (idx.skills || []).find((s) => s.nome === "analista-de-referencia") || { nome: "analista-de-referencia", titulo: "Analista", estilos: [] };
  const base = estilosSalvos(x, { busca: "arte design estilo", dica: "Copia a frase para colar num nó de texto do Board de Nós", copiado: "Copiado: cole num nó de texto ligado à saída do Board",
    vazio: ["Nenhum estilo de arte salvo ainda", "Clique em <b>Referência</b>, anexe uma arte e diga o que chamou atenção. Depois use <b>Pedir cadastro ao Claude</b>: o Claude mede, refaz o jeito com outro conteúdo e, com o seu sim, o estilo aparece aqui."] });
  return base; // o conhecimento de arte saiu daqui: é a aba Conhecimento de cada motor (20/12/2026)
}
// estilos salvos (AD…, DS…) na ordem escolhida no banco; a data é o "criado" do estilo
function ordemEstilos(L, ordem) {
  const t = (e) => Date.parse(e.criado || "") || 0, cod = (e) => String(e.codigo || e.id);
  if (ordem === "nome") return [...L].sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt", { sensitivity: "base" }));
  if (ordem === "codigo") return [...L].sort((a, b) => cod(a).localeCompare(cod(b), "pt", { numeric: true }));
  if (ordem === "antigos") return [...L].sort((a, b) => t(a) - t(b));
  return [...L].sort((a, b) => t(b) - t(a));
}
function estilosSalvos(x, o) {
  const L = x.estilos;
  const cores = (e) => (Array.isArray(e.cores) ? e.cores : []).filter((c) => /^#[0-9a-f]{3,8}$/i.test(c));
  const paleta = (e) => cores(e).length ? `<div class="ds-cores">${cores(e).map((c) => `<i style="background:${c}" title="${c}"></i>`).join("")}</div>` : "";
  const previa = (e, grande) => e.video ? `<video src="${urlBanco(e.video)}?v=${e.vv}" ${grande ? "controls" : "muted"} autoplay loop playsinline${e.previa ? ` poster="${urlBanco(e.previa)}?v=${e.v}"` : ""}></video>`
    : e.previa ? `<img src="${urlBanco(e.previa)}?v=${e.v}" alt="Prévia do estilo ${esc(e.nome)}"/>` : `<div class="none">sem prévia</div>`;
  const casa = (e, q) => !q || q.split(/\s+/).every((w) => [e.codigo, e.nome, e.tom, cores(e).join(" "), o.busca].join(" ").toLowerCase().includes(w));
  const card = (e) => `<article class="bv-card ds-card"><div class="bv-thumb" data-ds-ver="${esc(e.id)}" title="Ver ficha">${previa(e)}</div>
      <div class="bv-body"><div class="bv-top"><span class="code">${esc(e.codigo || e.id)}</span></div><h3 data-ds-ver="${esc(e.id)}" title="Ver ficha">${esc(e.nome)}</h3><p class="tom">${esc(e.tom || "")}</p>${paleta(e)}
      <div class="bv-acts"><button type="button" data-ds-usar="${esc(e.id)}" title="${esc(o.dica)}">${rot("copiar", "Usar")}</button></div></div></article>`;
  const usar = (e) => copyText(pedidoEstiloSkill(x, e), o.copiado);
  const ver = (e) => {
    const lista = [...new Set([...document.querySelectorAll("#bmain [data-ds-ver]")].map((d) => d.dataset.dsVer))];
    const onde = lista.indexOf(e.id);
    const vistas = [{ id: "previa", rotulo: "Prévia", html: e.video ? `<figure class="fx-midia"><video src="${urlBanco(e.video)}?v=${e.vv}" controls muted loop playsinline${e.previa ? ` poster="${urlBanco(e.previa)}?v=${e.v}"` : ""}></video></figure>` : `<div class="fx-midia">${previa(e, true)}</div>` }];
    const campo = (k, v) => v ? `<div class="fx-campo"><small>${k}</small>${v}</div>` : "";
    const resumo = (itens) => campo("Quando usar", esc(e.tom || "")) + fichaCores(cores(e)) + campo("Aprovado", e.aprovado && esc(e.aprovado) + (e.origem ? " · projeto " + esc(e.origem) : ""))
      + campo("Neste estilo · clique para abrir", itens.some((t) => t.titulo) && `<div class="fx-ir">${itens.map((t, k) => t.titulo ? `<button type="button" class="bt-p" data-ir-topico="${k}">${esc(t.titulo)}</button>` : "").join("")}</div>`);
    const m = fichaJanela({
      titulo: e.nome, chips: `<span class="code">${esc(e.codigo || e.id)}</span>`, vistas,
      abas: [{ id: "resumo", rotulo: "Resumo" }, { id: "como", rotulo: "Como fazer" }],
      pe: `<button type="button" class="primary bt-m" data-u title="${esc(o.dica)}">${rot("copiar", "Usar")}</button>`,
      nav: onde >= 0 && lista.length > 1 ? { i: onde, n: lista.length, ir: (p) => ver(L.find((y) => y.id === lista[(onde + p + lista.length) % lista.length])) } : null,
    });
    const preencher = (texto) => { const { itens } = fichaTopicos(texto); m.preencher("resumo", resumo(itens)); m.preencher("como", fichaTopicosHtml(itens)); };
    m.addEventListener("click", (ev) => { if (ev.target.closest("[data-u]")) usar(e); });
    if (!e.md) return preencher("");
    fetch(urlBanco(e.md)).then((r) => { if (!r.ok) throw 0; return r.text(); }).then(preencher, () => { m.preencher("resumo", resumo([])); m.preencher("como", `<p class="empty">Não consegui abrir a ficha</p>`); });
  };
  return {
    total: L.length,
    cards: (q, ordem) => ordemEstilos(L.filter((e) => casa(e, q)), ordem).map(card),
    arquivos: L.filter((e) => e.md).map((e) => [e.md, (e.codigo || e.id) + " · " + e.nome]), // botão Arquivos do motor
    vazio: vazioUi("imagem", ...o.vazio),
    clique: (ev) => {
      const b = ev.target.closest("[data-ds-usar],[data-ds-ver]"); if (!b) return false;
      const e = L.find((y) => y.id === (b.dataset.dsUsar || b.dataset.dsVer)); if (e) b.dataset.dsUsar ? usar(e) : ver(e);
      return true;
    },
  };
}
const mdLabel = (f) => ({ "clientes.md": "Clientes (marcas)", "preferencias.md": "Preferências (antigo)", "referencias.md": "Referências (R01…)" }[f] || f.replace("fichas/", "").replace(".md", "").replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()));

async function copyText(txt, ok) {
  try { await navigator.clipboard.writeText(txt); toast(ok); } catch { copyModal("Copie o pedido", "Selecione o texto abaixo e copie com Ctrl+C.", txt); }
}

function copyModal(titulo, texto, prompt) {
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="in"><h3 style="margin-top:0" data-ico="copiar">${esc(titulo)}</h3><p class="sub">${esc(texto)}</p><pre>${esc(prompt)}</pre><div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Fechar</button><button class="primary" data-c>Copiar mensagem</button></div></div>`;
  document.body.appendChild(m);
  m.onclick = async (e) => {
    if (e.target.closest("[data-c]")) { try { await navigator.clipboard.writeText(prompt); toast("Mensagem copiada"); } catch { toast("Copie manualmente"); } }
    if (e.target.closest("[data-x]") || e.target === m) m.remove();
  };
}

// pastas criadas no Explorer só com material (sem projeto): aviso discreto no topo da lista, com "Transformar em projeto"
async function mostrarPastasNovas(force) {
  let novas = [];
  try { novas = await api("/api/pastas-novas" + (force ? "?atualizar=1" : "")); } catch { return; }
  const el = $("#novas"); if (!el) return;
  // recolher: as pastas continuam lá (nada é dispensado), só some a fila de botões; fica guardado no navegador
  let recolhida = false; try { recolhida = localStorage.getItem("novas-recolhidas") === "1"; } catch {}
  el.innerHTML = novas.length ? `<div class="novas ${recolhida ? "recolhida" : ""}"><span class="novas-t">${novas.length === 1 ? "1 pasta nova sem projeto" : novas.length + " pastas novas sem projeto"}</span>
    <button class="ghost novas-tg" data-recolher title="${recolhida ? "Mostrar as pastas" : "Recolher a lista (as pastas continuam aqui)"}">${recolhida ? "Mostrar ▾" : "Recolher ▴"}</button>
    ${recolhida ? "" : novas.map((n) => `<span class="nova" title="${esc(n.dir)}"><b>${esc(n.nome)}</b>${n.onde ? `<i>${esc(n.onde)}</i>` : ""}<button class="primary" data-trans="${esc(n.dir)}">Transformar em projeto</button><button class="ghost" data-disp="${esc(n.dir)}" title="Não avisar mais sobre esta pasta">Dispensar</button></span>`).join("")}</div>` : "";
  el.onclick = async (e) => {
    if (e.target.closest("[data-recolher]")) { try { localStorage.setItem("novas-recolhidas", recolhida ? "0" : "1"); } catch {} mostrarPastasNovas(); return; }
    const d = e.target.closest("[data-disp]");
    if (d) { await api("/api/pastas-novas/dispensar", { method: "POST", body: { dir: d.dataset.disp } }).catch(() => {}); mostrarPastasNovas(); return; }
    const t = e.target.closest("[data-trans]"); if (t) transformarModal(t.dataset.trans);
  };
}
async function transformarModal(dir) {
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<form class="in refform"><h3 style="margin-top:0" data-ico="novo">Transformar em projeto</h3>
    <p class="sub" style="margin:0"><b>${esc(dir.split(/[\\/]/).pop())}</b> — o EditClau só acrescenta os arquivos do projeto nesta pasta (nada do que está lá é tocado) e abre a Montagem com o material no briefing.</p>
    <div class="hint" id="tr-mat" style="margin:0">Lendo o material…</div>
    ${trilhoEscolhaHtml()}
    ${formatoEscolhaHtml(FORMATOS_VIDEO, "Formato do vídeo")}
    <div class="job" hidden></div>
    <div class="row" style="justify-content:flex-end"><button type="button" class="ghost" data-x>Cancelar</button><button class="primary" type="submit">Transformar e montar</button></div></form>`;
  document.body.appendChild(m);
  const f = $("form", m);
  api("/api/pastas-novas/resumo", { method: "POST", body: { dir } }).then((r) => ($("#tr-mat", m).textContent = r.texto ? "Material: " + r.texto : "")).catch(() => ($("#tr-mat", m).textContent = ""));
  m.onclick = (e) => { if (e.target.closest("[data-x]") || e.target === m) m.remove(); };
  f.onsubmit = async (e) => {
    e.preventDefault(); const job = $(".job", f); job.hidden = false; job.textContent = "Criando o projeto…";
    try { const r = await api("/api/pastas-novas/transformar", { method: "POST", body: { dir, formato: f.formato.value, trilho: f.trilho.value } }); m.remove(); toast("Pasta transformada em projeto"); location.hash = "#/montagem/" + r.id; }
    catch (er) { job.textContent = "Erro: " + er.message; }
  };
}

// "Mudar etapa…" (menu ⋯ do card): ajusta à mão o estado de montagem, revisão e entrega.
// Só muda o estado gravado (MONTAGEM.json / REVISAO.json), não faz o trabalho nem avisa o Claude; marca "manual" com a data.
function linhasEtapa(p) {
  const linhas = [], entregue = !!p.exportacao?.mp4;
  // "Pausado": começado, para continuar outro dia. "Entregue": pronto (mesmo feito fora do EditClau).
  linhas.push(["Projeto", [["pr:ativo", "Em andamento"], ["pr:pausado", "Pausado"], ["pr:entregue", "Entregue"]], p.pausado ? "pr:pausado" : entregue ? "pr:entregue" : "pr:ativo"]);
  if (p.montagem) linhas.push(["Montagem", [["mg:rascunho", "Rascunho"], ["mg:enviada", "Enviada ao Claude"], ["mg:montada", "Montada"]], "mg:" + p.montagem.status]);
  if (p.review) linhas.push(["Revisão (última rodada)", [["rv:aberta", "Em revisão"], ["rv:finalizada", "Pronta para o Claude"], ["rv:aplicada", "Aplicada pelo Claude"]], "rv:" + p.review.status]);
  return linhas;
}
// com o Claude trabalhando no projeto (o card brilha), a etapa não se muda à mão: ele grava por cima
const travarEtapa = (itens, card) => card?.classList.contains("claude-on")
  ? itens.map((i) => (i[0] === "etapa" || i[0] === "pausa" ? [i[0], i[1], `Indisponível enquanto o ${nomeMotor()} trabalha neste projeto`, true] : i)) : itens;
const subEtapa = (p) => linhasEtapa(p).map(([titulo, ops, atual]) => ({ titulo, ops: ops.map(([v, l]) => ["etapa|" + v, l, v.split(":")[1], v === atual]) }));
async function aplicarEtapa(p, v, depois) {
  const agora = () => new Date().toISOString();
  const lerRev = async () => { const r = await api(`/api/projects/${p.id}/review`); r.rodadas = r.rodadas || []; return r; };
  const gravarRev = (r) => api(`/api/projects/${p.id}/review`, { method: "PUT", body: r });
  const [tipo, val] = v.split(":");
  // entregue: grava (ou tira) o registro de entrega na revisão; sair de "Entregue" desmarca
  const marcarEntrega = async (sim) => { const r = (await api(`/api/projects/${p.id}/review`)) || {}; r.rodadas = r.rodadas || []; if (sim) { const ex = expDe(r); r.exportacao = { mp4: { em: agora(), arquivo: "", manual: true }, faixas: ex.faixas }; } else if (r.exportacao) delete r.exportacao.mp4; if (r.aprovacao) delete r.aprovacao.exportado; await gravarRev(r); };
  const desmarca = tipo === "pr" && val === "ativo" && !!p.exportacao?.mp4;
  if (desmarca && !await confirmar("Voltar para Em andamento e desmarcar a entrega?\n\nNenhum arquivo é apagado: só some o registro \"entregue\" do EditClau.")) return false;
  try {
    if (tipo === "pr") {
      const pausado = val === "pausado";
      if (val === "entregue") await marcarEntrega(true);
      if (desmarca) await marcarEntrega(false);
      if (pausado !== !!p.pausado) await api(`/api/projects/${p.id}/pausa`, { method: "POST", body: { pausado } });
      p.pausado = pausado;
      toast(pausado ? "Projeto marcado como pausado" : val === "entregue" ? "Projeto marcado como entregue" : "Projeto em andamento"); depois(); return true;
    }
    if (tipo === "mg") {
      const mg = await api("/api/montagem?dir=" + encodeURIComponent(p.dir));
      mg.status = val; mg.manual = { em: agora(), status: val }; if (val === "enviada") mg.enviada = mg.enviada || agora();
      await api("/api/montagem?dir=" + encodeURIComponent(p.dir), { method: "PUT", body: mg });
    } else {
      const r = await lerRev();
      if (tipo === "rv") { const rd = r.rodadas[r.rodadas.length - 1]; rd.status = val; rd[val] = rd[val] || agora(); rd.manual = { em: agora(), status: val }; }
      await gravarRev(r);
    }
    toast("Etapa alterada à mão"); depois(); return true;
  } catch (er) { toast("Erro: " + er.message); return false; }
}
function mudarEtapa(p, depois) {
  const linhas = linhasEtapa(p);
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="in et-janela"><h3 style="margin-top:0" data-ico="marcar">Mudar etapa · ${esc(p.name)}</h3>
    <p class="sub">Só muda o estado mostrado: não faz o trabalho nem avisa o Claude. A mudança fica marcada como manual. <b>Pausado</b> é para continuar outro dia; <b>Entregue</b> é o vídeo pronto, mesmo que feito fora do EditClau.</p>
    ${linhas.map(([t, ops, atual]) => `<div class="etapa-l"><b>${t}</b><div class="et-tags">${ops.map(([v, l]) => etapaTag(v.split(":")[1], `data-v="${v}"`, l, v === atual)).join("")}</div></div>`).join("")}
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="ghost" data-x>Fechar</button></div></div>`;
  document.body.appendChild(m);
  m.onclick = async (e) => {
    if (e.target === m || e.target.closest("[data-x]")) return m.remove();
    const b = e.target.closest("[data-v]"); if (!b || b.classList.contains("on")) return;
    if (await aplicarEtapa(p, b.dataset.v, depois)) m.remove();
  };
}

// Mudar etapa do board à mão: só muda o que o card mostra (de quem é a vez); não faz o trabalho nem avisa o Claude.
// Vale até o Claude receber um pedido novo; "Automática" volta a deduzir do que o board tem.
const ETAPAS_BOARD = [["auto", "Automática", "O EditClau deduz pelo que o board tem"], ["monte", "Montando o board", "Sua vez: referências, textos, prompts"], ["gerar", "Pronto para gerar", "Sua vez: pedir a arte ou as imagens"], ["gerando", "Gerando com o Claude", "A vez é do Claude"], ["escolher", "Escolher a variação", "Sua vez: ver as variações e escolher"], ["conferir", "Conferir a arte", "Sua vez: revisar o que chegou"], ["pronto", "Arte pronta", "Nada pendente"], ["entregue", "Entregue", "Arte publicada ou enviada"], ["pausado", "Pausado", "Continuar outro dia"]];
const subEtapaBoard = (p) => [{ ops: ETAPAS_BOARD.map(([v, t]) => ["etapa|" + v, t, v, v === (p?.vez?.manual || "auto")]) }];
async function aplicarEtapaBoard(p, etapa, depois) {
  try { await api(`/api/design/projects/${p.id}/etapa`, { method: "POST", body: { etapa } }); toast(etapa === "auto" ? "Etapa automática" : "Etapa alterada à mão"); depois && depois(); return true; }
  catch (er) { toast("Erro: " + er.message); return false; }
}
function mudarEtapaBoard(p, depois) {
  const atual = p?.vez?.manual || "auto", m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="in refform" style="max-width:520px"><h3 style="margin:0">Mudar etapa · ${esc(p?.name || "board")}</h3>
    <p class="hint" style="margin:0">Só muda o que o card mostra: não faz o trabalho nem avisa o Claude. Vale até o Claude receber um pedido novo neste board.</p>
    <div class="etapa-bd">${ETAPAS_BOARD.map(([v, t, d]) => `<button class="etapa-op ${v === atual ? "on" : ""}" data-v="${v}" style="--et:${ETAPA_VIS[v][1]}">${etapaIco(v)}<div><b>${t}</b><span>${d}</span></div><i class="et-ck">${ic("ok")}</i></button>`).join("")}</div>
    <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Fechar</button></div></div>`;
  document.body.appendChild(m);
  m.onclick = async (e) => {
    if (e.target === m || e.target.closest("[data-x]")) return m.remove();
    const b = e.target.closest("[data-v]"); if (!b) return;
    if (await aplicarEtapaBoard(p, b.dataset.v, depois)) m.remove();
  };
}
// menus no padrão do ⋯ da Revisão (16/12/2026): ícone por item e seções com título. secoes = [[título, { valor: [ícone, descrição se o
// item não trouxer, opções] }]]; título "" = sem linha de seção; item fora das seções vai para o fim. O menuEm aplica o visual sozinho.
function menuSecoes(itens, secoes) {
  const resta = [...itens], out = [];
  for (const [titulo, mapa] of secoes) {
    const g = Object.entries(mapa).map(([v, [ico, d, o]]) => {
      const i = resta.findIndex((x) => x[0] === v); if (i < 0) return null;
      const x = resta.splice(i, 1)[0];
      return [x[0], x[1], x[2] || d || "", x[3], x[4], ico, o || x[6]];
    }).filter(Boolean);
    if (!g.length) continue;
    if (titulo) out.push(["", titulo, null, null, null, null, { sep: true }]);
    out.push(...g);
  }
  return [...out, ...resta];
}
// ícones dos menus curtos (botão direito e ⋯ de itens), pelo valor da ação; `outros` troca ou acrescenta
const ICONE_ACAO = { ver: "olho", abrir: "abrir", ren: "editar", renomear: "editar", editar: "editar", excluir: "lixo", rm: "lixo", tirar: "lixo", pasta: "pasta", explorer: "pasta",
  capa: "imagem", semcapa: "imagem", vinc: "link", add: "novo", atualizar: "atualizar", expandir: "baixo", recolher: "cima", todas: "ok", selecionar: "ok", limpar: "x",
  pedido: "copiar", copiar: "copiar", ajuste: "claude", mover: "arquivar", mover1: "arquivar", origem: "link", pessoal: "estrela", equipe: "estrelacheia" };
const menuIcones = (itens, outros = {}) => itens.map((x) => { const v = String(x[0]), i = [...x]; i[5] = outros[v] || ICONE_ACAO[v] || (v.startsWith("mv:") ? "arquivar" : "dir"); return i; });
// menu suspenso preso a um botão: itens [valor, título, descrição]
// 5º campo do item = submenu aberto ao passar o mouse: [{ titulo, ops: [[valor, rótulo, chave de ETAPA_VIS, marcado]] }]
function menuEm(btn, itens, onPick, pos, montar) {
  document.querySelectorAll(".cl-menu").forEach((x) => x.remove());
  const m = document.createElement("div"); m.className = "cl-menu";
  // 6º campo do item = ícone; 7º = { sep: true } (título de seção), { seta: true } (›, o submenu é por conta de quem chama) ou
  // { destaque: true, mini: [valor, rótulo, ícone, dica] } (cartão em destaque com um botão pequeno ao lado)
  m.innerHTML = itens.map(([v, t, d, off, sm, ico, o]) => {
    if (o?.sep) return `<div class="cl-h cl-sec">${esc(t)}</div>`;
    const cls = [sm || o?.seta ? "tem-sub" : "", ico ? "com-ico" : "", o?.destaque ? "destaque" : ""].filter(Boolean).join(" ");
    const txt = `<b>${esc(t)}${o?.tecla ? ` <kbd>${esc(o.tecla)}</kbd>` : ""}</b>${d ? `<span>${esc(d)}</span>` : ""}`;
    const bt = `<button data-v="${esc(v)}" ${off ? "disabled" : ""}${cls ? ` class="${cls}"` : ""}${sm || o?.seta ? ` aria-haspopup="menu"` : ""}>${ico ? `<i class="cl-ic">${ic(ico)}</i><div class="cl-tx">${txt}</div>` : txt}</button>`;
    return o?.destaque ? `<div class="cl-dest">${bt}${o.mini ? `<button class="cl-mini" data-v="${esc(o.mini[0])}" title="${esc(o.mini[3] || "")}">${o.mini[2] ? ic(o.mini[2]) : ""}<span>${esc(o.mini[1])}</span></button>` : ""}</div>` : bt;
  }).join("");
  document.body.appendChild(m);
  const rico = itens.some((i) => i[5]);
  if (rico) m.classList.add("cl-mais", ...(itens.some((i) => i[2] && !i[6]?.sep) ? [] : ["cl-linha"]));
  montar?.(m); // ajustes do menu antes de posicionar (ex.: menu de tema com prévia)
  if (rico && m.offsetHeight > innerHeight - 16) m.classList.add("cl-compacto"); // tela baixa: sem as descrições, para caber
  const r = btn.getBoundingClientRect();
  if (pos === "dir") { // ao lado do botão (rodapé da barra lateral): não cobre os outros botões
    m.style.left = Math.min(r.right + 8, innerWidth - m.offsetWidth - 8) + "px";
    m.style.top = Math.max(8, Math.min(r.bottom - m.offsetHeight, innerHeight - m.offsetHeight - 8)) + "px";
  } else {
    m.style.top = Math.max(8, Math.min(r.bottom + 6, innerHeight - m.offsetHeight - 8)) + "px";
    m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + "px";
  }
  let sm = null, smBtn = null, smT = 0;
  const fecharSub = () => { sm?.remove(); smBtn?.classList.remove("aberto"); sm = smBtn = null; };
  const fechar = () => { clearTimeout(smT); fecharSub(); m.remove(); document.removeEventListener("pointerdown", close, true); };
  const close = (e) => { if (!m.contains(e.target) && !sm?.contains(e.target)) fechar(); };
  setTimeout(() => document.addEventListener("pointerdown", close, true));
  const abrirSub = (b) => {
    clearTimeout(smT); if (smBtn === b) return; fecharSub();
    const grupos = itens.find((x) => x[0] === b.dataset.v)?.[4]; if (!grupos) return;
    smBtn = b; b.classList.add("aberto");
    sm = document.createElement("div"); sm.className = "cl-menu cl-etapas";
    sm.innerHTML = grupos.map((g) => `${g.titulo ? `<div class="cl-h">${esc(g.titulo)}</div>` : ""}${g.ops.map(([v, t, k, on]) => `<button data-v="${esc(v)}" class="${on ? "on" : ""}" aria-pressed="${!!on}">${etapaIco(k)}<b>${esc(t)}</b>${on ? `<i class="et-ck">${ic("ok")}</i>` : ""}</button>`).join("")}`).join("");
    document.body.appendChild(sm);
    const rm = m.getBoundingClientRect(), rb = b.getBoundingClientRect();
    const dir = rm.right + 4 + sm.offsetWidth <= innerWidth - 8;
    sm.style.left = Math.max(8, dir ? rm.right + 4 : rm.left - sm.offsetWidth - 4) + "px";
    sm.style.top = Math.max(8, Math.min(rb.top - 7, innerHeight - sm.offsetHeight - 8)) + "px";
    sm.onpointerenter = () => clearTimeout(smT);
    sm.onclick = (e) => { const o = e.target.closest("[data-v]"); if (!o) return; fechar(); onPick(o.dataset.v); };
  };
  // pequeno atraso para o cursor atravessar até o submenu sem fechar no caminho
  m.onpointerover = (e) => {
    const b = e.target.closest("button[data-v]"); if (!b) return;
    if (b.classList.contains("tem-sub")) return abrirSub(b);
    clearTimeout(smT); if (sm) smT = setTimeout(fecharSub, 250);
  };
  m.onclick = (e) => { const b = e.target.closest("[data-v]"); if (!b) return; if (b.classList.contains("tem-sub") && e.pointerType === "touch") return abrirSub(b); fechar(); onPick(b.dataset.v); };
  m._fechar = fechar;
  return m;
}

// ---------------- Janelas no padrão (pedido do editor, 20/12/2026): toda janela (.modal) ganha o cabeçalho com ícone (.ex-cab),
// o rodapé de botões (.ex-acoes) e a lista suspensa vira um campo que abre o menu com marcação (o mesmo da Etapa e da Marca).
// O <select> continua no formulário (escondido): o código que lê .value e ouve "change" segue igual.
// Ícone do cabeçalho: data-ico no <h3>; um ícone já dentro do título sobe para o quadradinho. data-nativo no <select> mantém o nativo.
function selectEmMenu(sel) {
  if (sel.dataset.menu || sel.multiple || sel.size > 1 || sel.dataset.nativo != null) return;
  sel.dataset.menu = "1"; sel.classList.add("sel-escondido"); sel.tabIndex = -1;
  const bt = document.createElement("button"); bt.type = "button"; bt.className = "sel-bt"; if (sel.title) bt.title = sel.title;
  sel.after(bt);
  let ultimo = null;
  const pinta = () => {
    const o = sel.selectedOptions[0], txt = o ? o.textContent.trim() : "—", chave = txt + "|" + sel.hidden + "|" + sel.disabled;
    bt.hidden = sel.hidden; bt.disabled = sel.disabled;
    if (chave === ultimo) return; ultimo = chave;
    bt.innerHTML = `<span>${esc(txt)}</span>${ic("baixo")}`;
  };
  pinta();
  sel.addEventListener("change", pinta);
  new MutationObserver(pinta).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "disabled"] });
  const t = setInterval(() => { if (!sel.isConnected) return clearInterval(t); pinta(); }, 400); // valor trocado por código, sem "change"
  bt.onclick = () => {
    const itens = [];
    const op = (o) => itens.push([o.value, o.textContent.trim(), "", o.disabled]);
    for (const c of sel.children) {
      if (c.tagName === "OPTGROUP") { itens.push(["", c.label, "", false, null, null, { sep: true }]); [...c.children].forEach(op); }
      else if (c.tagName === "OPTION") op(c);
    }
    menuEm(bt, itens, (v) => {
      if (sel.value === v) return;
      sel.value = v; sel.dispatchEvent(new Event("input", { bubbles: true })); sel.dispatchEvent(new Event("change", { bubbles: true })); pinta();
    }, undefined, (mn) => {
      mn.classList.add("cl-menu-esc", "sem-ico"); if (!sel.closest(".modal")) mn.classList.add("cl-menu-peq"); mn.style.minWidth = Math.min(bt.offsetWidth, sel.closest(".modal") ? 320 : 220) + "px"; // campo largo não estica o menu
      mn.querySelectorAll("[data-v]").forEach((b) => { const on = b.dataset.v === sel.value; b.classList.toggle("on", on); b.setAttribute("aria-checked", on); });
    });
  };
}
function padronizarJanela(m) {
  const caixa = m.querySelector(":scope > .in"); if (!caixa) return;
  const h = caixa.querySelector(":scope > h3:first-child");
  if (h && !h.closest(".ex-cab")) {
    const cab = document.createElement("header"); cab.className = "ex-cab";
    const quad = document.createElement("span"); quad.className = "ex-ic" + (h.dataset.perigo != null ? " ex-ic-perigo" : "");
    const svg0 = h.firstElementChild?.matches?.("svg, .ic") && !h.firstChild.textContent?.trim() ? h.firstElementChild : null;
    if (svg0) { quad.appendChild(svg0); h.normalize(); h.firstChild && (h.firstChild.textContent = h.firstChild.textContent.replace(/^\s+/, "")); }
    else quad.innerHTML = ic(h.dataset.ico || (caixa.getAttribute("role") === "alertdialog" ? "aviso" : "info"));
    const txt = document.createElement("div");
    h.before(cab); cab.append(quad, txt); txt.appendChild(h); h.style.marginTop = "";
    const sub = cab.nextElementSibling; // subtítulo curto logo abaixo do título sobe para o cabeçalho
    if (sub?.matches("p.sub") && sub.textContent.trim().length <= 140 && !sub.querySelector("button, input, select")) { sub.removeAttribute("style"); txt.appendChild(sub); }
  }
  const bts = [...caixa.querySelectorAll(":scope > .row, :scope > form > .row, :scope > div > .row")].filter((r) => r.querySelector("button") && /flex-end/.test(r.getAttribute("style") || "")).pop();
  if (bts) bts.classList.add("ex-acoes");
  caixa.querySelectorAll("select").forEach(selectEmMenu);
}
// Linha das abas (.abas) que desliza de lado até a aba escolhida (pedido do editor, 20/12/2026): uma só linha, movida por --ab-x/--ab-w/--ab-y.
// Sem isto a linha era o fundo da aba marcada e "descia de cima" ao trocar.
(function linhaDasAbas() {
  const fila = new Set(); let ag = 0;
  const ESCOLHIDA = ":scope > :is(button, a, label).on, :scope > :is(button, a, label):has(> input:checked)";
  const mede = (ab) => {
    const on = ab.querySelector(ESCOLHIDA);
    if (!on || !ab.offsetWidth || !on.offsetWidth) { ab.classList.remove("ab-liga"); return; }
    ab.style.setProperty("--ab-x", on.offsetLeft + "px"); ab.style.setProperty("--ab-w", on.offsetWidth + "px"); ab.style.setProperty("--ab-y", on.offsetTop + on.offsetHeight + "px");
    if (!ab.classList.contains("ab-liga")) { ab.classList.add("ab-liga"); requestAnimationFrame(() => requestAnimationFrame(() => ab.classList.add("ab-anim"))); } // a primeira posição aparece sem deslizar
  };
  const agenda = (ab) => { fila.add(ab); if (!ag) ag = requestAnimationFrame(() => { ag = 0; fila.forEach((x) => x.isConnected && mede(x)); fila.clear(); }); };
  const ro = new ResizeObserver((es) => es.forEach((e) => agenda(e.target)));
  const vigia = (ab) => { if (ab._linha) return; ab._linha = true; ro.observe(ab); agenda(ab); };
  document.querySelectorAll(".abas").forEach(vigia);
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === "attributes") { const ab = m.target.closest?.(".abas"); if (ab) { vigia(ab); agenda(ab); } }
      else m.addedNodes.forEach((n) => { if (n.nodeType !== 1) return; if (n.matches?.(".abas")) vigia(n); n.querySelectorAll?.(".abas").forEach(vigia); const ab = n.closest?.(".abas"); if (ab) agenda(ab); });
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden"] });
})();
// Fora das janelas também (pedido do editor, 20/12/2026): zoom e velocidade da prévia, rodadas, ordenar, config dos nós do Board…
// toda lista suspensa que surgir na tela vira o campo com menu. Só data-nativo (ou multiple/size) mantém o nativo.
(function vigiarListas() {
  let ag = 0;
  const varre = () => { ag = 0; document.querySelectorAll("select:not([data-menu])").forEach((x) => { try { selectEmMenu(x); } catch (e) { console.warn("selectEmMenu", e); } }); };
  const agenda = () => { if (!ag) ag = requestAnimationFrame(varre); };
  new MutationObserver(agenda).observe(document.body, { childList: true, subtree: true });
  agenda();
})();
(function vigiarJanelas() {
  const vigiar = (m) => {
    if (m._padrao) return; m._padrao = true;
    let agendado = 0;
    const roda = () => { agendado = 0; try { padronizarJanela(m); } catch (e) { console.warn("padronizarJanela", e); } };
    roda();
    const ob = new MutationObserver(() => { if (!m.isConnected) return ob.disconnect(); if (!agendado) agendado = requestAnimationFrame(roda); });
    ob.observe(m, { childList: true, subtree: true });
  };
  new MutationObserver((ms) => { for (const r of ms) for (const n of r.addedNodes) if (n.nodeType === 1 && n.classList.contains("modal")) vigiar(n); })
    .observe(document.body, { childList: true });
  document.querySelectorAll("body > .modal").forEach(vigiar);
})();

// lembra a última subpasta escolhida em cada pasta de projetos (para o próximo projeto cair no mesmo lugar)
const ultimaSubpasta = (raiz) => { try { const g = JSON.parse(localStorage.getItem("ult-subpasta") || "{}")[raiz.path]; return raiz.subs.includes(g) ? g : ""; } catch { return ""; } };
const lembrarSubpasta = (raiz, g) => { try { const o = JSON.parse(localStorage.getItem("ult-subpasta") || "{}"); o[raiz.path] = g; localStorage.setItem("ult-subpasta", JSON.stringify(o)); } catch {} };

// 19/11/2026: o destino é uma pasta escolhida direto no Explorer (lembra a última); o projeto fora das pastas monitoradas entra como avulso
const ULT_DEST = "ult-destino-pasta";
const chaveDestino = (board) => (board ? ULT_DEST + "-board" : ULT_DEST);
const ultimoDestino = (pastas, board) => { try { const u = localStorage.getItem(chaveDestino(board)); if (u) return u; } catch {} return pastas[0]?.path || ""; };
const lembrarDestino = (p, board) => { try { localStorage.setItem(chaveDestino(board), p); } catch {} };
async function escolherDestino(f, onde) { const p = await escolherCaminho("pasta", "Escolher a pasta onde salvar"); if (p) { f.pasta.value = p; onde && onde(); } }
// campos "pasta de projetos" + "dentro de" (subpasta existente, direto, ou nova), usados no novo projeto e nas importações
const destinoHTML = (pastas) => `<div class="dois">
    <label>Pasta de projetos<select name="root">${pastas.map((p) => `<option value="${p.i}">${esc(p.label)}</option>`).join("")}</select></label>
    <label>Dentro de<select name="grupo"></select></label>
  </div>
  <label class="g-novo" hidden>Nome da subpasta nova<input name="grupoNovo" placeholder="ex.: Clientes 2026" /></label>`;
function ligarDestino(f, pastas, onde) {
  const P = () => pastas.find((p) => String(p.i) === f.root.value);
  const subs = () => { f.grupo.innerHTML = `<option value="">— direto na pasta —</option>` + P().subs.map((s) => `<option>${esc(s)}</option>`).join("") + `<option value="__novo">+ Subpasta nova…</option>`;
    const ult = ultimaSubpasta(P()); if (ult) f.grupo.value = ult; $(".g-novo", f).hidden = true; onde && onde(); };
  f.root.addEventListener("change", subs);
  f.grupo.addEventListener("change", () => { $(".g-novo", f).hidden = f.grupo.value !== "__novo"; onde && onde(); });
  subs();
  return { grupo: () => (f.grupo.value === "__novo" ? f.grupoNovo.value : f.grupo.value), raiz: () => P() };
}

// "Escolher pasta/arquivo" dentro da página (sem a janela do Windows, que exigiria PowerShell no servidor).
// tipo: "pasta" | "video" | "zip". Devolve o caminho escolhido ou null.
const NAV_ULTIMA = "editclau.nav.ultima";
// caminho colado do Explorer: tira aspas do "Copiar como caminho", espaços, linhas extras e o prefixo file:///
const DICA_CAMINHO = "No Explorer: Shift + clique direito → Copiar como caminho, e cole aqui.";
function limparCaminho(v) {
  let s = String(v || "").split(/\r?\n/).map((x) => x.trim()).find(Boolean) || "";
  s = s.replace(/^["'“”]+|["'“”]+$/g, "").trim();
  if (/^file:\/\//i.test(s)) { try { s = decodeURIComponent(s.replace(/^file:\/\/\/?/i, "")); } catch {} }
  if (/^[a-z]:\//i.test(s)) s = s.replace(/\//g, "\\");
  return s;
}
// vale para todo campo marcado com data-caminho: o que é colado entra já limpo
document.addEventListener("paste", (e) => {
  const el = e.target; if (!(el instanceof HTMLInputElement) || !el.hasAttribute("data-caminho")) return;
  const t = e.clipboardData?.getData("text"); if (!t) return;
  e.preventDefault();
  const v = limparCaminho(t), a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a;
  el.value = el.value.slice(0, a) + v + el.value.slice(b);
  el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  el.dispatchEvent(new CustomEvent("caminho-colado", { bubbles: true }));
});
document.addEventListener("change", (e) => { if (e.target instanceof HTMLInputElement && e.target.hasAttribute("data-caminho")) e.target.value = limparCaminho(e.target.value); }, true);

const EXT_DO_TIPO = { video: /\.(mp4|mov|webm|m4v|mkv|avi|mxf|mts|m2ts|wmv|flv|mpe?g|3gp|ogv)$/i, zip: /\.zip$/i, audio: /\.(mp3|wav|m4a|aac|ogg|flac|aif|aiff|aifc|opus|wma|amr|ac3|caf|mka)$/i };
// Para "pasta": chama o picker nativo do Windows direto (shell32.dll via koffi no servidor), sem passo intermediário.
// Para vídeo/zip: abre o Explorer e espera o editor copiar o caminho (Shift + clique direito → "Copiar como caminho") e colar.
// Arquivo (vídeo, .zip, mídia): o mesmo Explorer do Windows que "Começar projeto" usa para pasta; só se ele não abrir cai no modal antigo de colar o caminho
const FILTRO_DO_TIPO = {
  video: [["Vídeos", "*.mp4;*.mov;*.webm;*.m4v;*.mkv;*.avi;*.mxf;*.mts;*.m2ts;*.wmv;*.flv;*.mpg;*.mpeg;*.3gp;*.ogv"], ["Todos os arquivos", "*.*"]],
  zip: [["Projeto compactado (.zip)", "*.zip"], ["Todos os arquivos", "*.*"]],
  audio: [["Músicas e áudios", "*.mp3;*.wav;*.m4a;*.aac;*.ogg;*.flac;*.aif;*.aiff;*.aifc;*.opus;*.wma;*.amr;*.ac3;*.caf;*.mka"], ["Todos os arquivos", "*.*"]],
  material: [["Vídeos, áudios e imagens", "*.mp4;*.mov;*.webm;*.m4v;*.mkv;*.avi;*.mxf;*.mts;*.m2ts;*.wmv;*.flv;*.mpg;*.mpeg;*.3gp;*.ogv;*.mp3;*.wav;*.m4a;*.aac;*.ogg;*.flac;*.aif;*.aiff;*.aifc;*.opus;*.wma;*.amr;*.ac3;*.caf;*.mka;*.jpg;*.jpeg;*.png;*.webp;*.gif;*.svg;*.avif;*.bmp;*.heic;*.heif;*.tif;*.tiff;*.psd;*.psb;*.tga;*.exr;*.jxl"], ["Todos os arquivos", "*.*"]],
  midia: [["Vídeos e áudios", "*.mp4;*.mov;*.webm;*.m4v;*.mkv;*.avi;*.mxf;*.mts;*.m2ts;*.wmv;*.flv;*.mpg;*.mpeg;*.3gp;*.ogv;*.mp3;*.wav;*.m4a;*.aac;*.ogg;*.flac;*.aif;*.aiff;*.aifc;*.opus;*.wma;*.amr;*.ac3;*.caf;*.mka"], ["Todos os arquivos", "*.*"]],
};
// undefined = o seletor nativo não abriu (usa o modal antigo); null = cancelou; string = caminho escolhido
async function escolherArquivoNativo(tipo, titulo) {
  const filtro = FILTRO_DO_TIPO[tipo]; if (!filtro) return undefined;
  let ultima = ""; try { ultima = localStorage.getItem(NAV_ULTIMA + "." + tipo) || ""; } catch {}
  let r; try { r = await api("/api/escolher-arquivo", { method: "POST", body: { titulo: titulo || "Escolher arquivo", dir: ultima, filtro } }); }
  catch { return undefined; }
  const p = r && r.path ? limparCaminho(r.path) : null;
  if (!p) return null;
  if (EXT_DO_TIPO[tipo] && !EXT_DO_TIPO[tipo].test(p)) { toast(tipo === "zip" ? "Esperava um arquivo .zip" : tipo === "audio" ? "Esperava um arquivo de áudio (mp3, wav, m4a…)" : "Esperava um vídeo"); return null; }
  try { localStorage.setItem(NAV_ULTIMA + "." + tipo, p.replace(/[\\/][^\\/]+$/, "")); } catch {}
  return p;
}
// vários arquivos de uma vez (Ctrl/Shift + clique no seletor do Windows); sem o seletor nativo, cai no de colar caminho (um por vez)
async function escolherCaminhos(tipo, titulo) {
  const filtro = FILTRO_DO_TIPO[tipo];
  let ultima = ""; try { ultima = localStorage.getItem(NAV_ULTIMA + "." + tipo) || ""; } catch {}
  let r; try { r = filtro ? await api("/api/escolher-arquivo", { method: "POST", body: { titulo: titulo || "Escolher arquivos", dir: ultima, filtro, multi: true } }) : null; } catch { r = null; }
  if (!r || (!Array.isArray(r.paths) && r.erro)) { const p = await escolherCaminhoModal(tipo, titulo); return p ? [p] : []; }
  const lista = (r.paths || []).map(limparCaminho).filter((p) => !EXT_DO_TIPO[tipo] || EXT_DO_TIPO[tipo].test(p));
  if ((r.paths || []).length && !lista.length) toast(tipo === "audio" ? "Esperava arquivos de áudio" : "Esperava vídeos");
  if (lista[0]) { try { localStorage.setItem(NAV_ULTIMA + "." + tipo, lista[0].replace(/[\\/][^\\/]+$/, "")); } catch {} }
  return lista;
}
function escolherCaminho(tipo, titulo) {
  if (tipo === "pasta") {
    let ultima = ""; try { ultima = localStorage.getItem(NAV_ULTIMA + ".pasta") || ""; } catch {}
    return api("/api/escolher-pasta", { method: "POST", body: { titulo: titulo || "Escolher pasta do projeto", dir: ultima } })
      .then((r) => {
        const p = r && r.path ? limparCaminho(r.path) : null;
        if (p) { try { localStorage.setItem(NAV_ULTIMA + ".pasta", p); } catch {} }
        return p;
      })
      .catch((e) => { toast("Erro ao abrir o seletor: " + e.message); return null; });
  }
  return escolherArquivoNativo(tipo, titulo).then((r) => (r === undefined ? escolherCaminhoModal(tipo, titulo) : r));
}
// Campo de arquivo ou pasta em cartão (17/12/2026): o clique abre o seletor do Windows e o cartão mostra o nome e onde está.
// O caminho fica no <input data-caminho> de dentro (escondido; "ou cole o caminho" mostra): quem usa lê e ouve esse input.
// botao = atributos do botão quando a tela escolhe do jeito dela (ex.: várias pastas); input = atributos a mais do input.
const CC_TIPO = {
  pasta: { ic: "pasta", vazio: "Escolher a pasta", cor: "#f0a83a" },
  video: { ic: "filme", vazio: "Escolher o vídeo", cor: "#3b9dff" },
  zip: { ic: "arquivar", vazio: "Escolher o arquivo .zip", cor: "#9b87f5" },
};
function campoCaminho({ tipo = "pasta", rotulo = "", vazio, dica = "Abre o Explorer do Windows", titulo = "", valor = "", input = "", botao = "data-cc-escolher" }) {
  const T = CC_TIPO[tipo];
  return `<div class="cc" data-cc="${tipo}" data-titulo="${esc(titulo || vazio || T.vazio)}" data-vazio="${esc(vazio || T.vazio)}" data-dica="${esc(dica)}" style="--cc:${T.cor}">
    <button type="button" class="cc-bt" ${botao}><span class="cc-ic">${ic(T.ic)}</span><span class="cc-txt"><small>${esc(rotulo)}</small><b></b><span></span></span><i class="cc-acao"></i></button>
    <input ${input} data-caminho value="${esc(valor)}" placeholder="Cole o caminho aqui (Ctrl+V)" spellcheck="false" aria-label="${esc(rotulo)}" hidden />
    <button type="button" class="cc-link" data-cc-colar>ou cole o caminho</button>
  </div>`;
}
function pintarCampoCaminho(cc) {
  const v = limparCaminho(cc.querySelector("input[data-caminho]").value).replace(/(?<!:)[\\/]+$/, "");
  const corte = Math.max(v.lastIndexOf("\\"), v.lastIndexOf("/"));
  cc.classList.toggle("tem", !!v);
  cc.querySelector(".cc-txt b").textContent = v ? v.slice(corte + 1) || v : cc.dataset.vazio;
  cc.querySelector(".cc-txt > span").textContent = v ? (corte > 0 ? v.slice(0, corte) : "") : cc.dataset.dica;
  cc.querySelector(".cc-acao").textContent = v ? "Trocar" : "Escolher";
  cc.querySelector(".cc-bt").title = v;
}
const pintarCamposCaminho = (raiz) => raiz.querySelectorAll(".cc").forEach(pintarCampoCaminho);
document.addEventListener("input", (e) => { const cc = e.target.closest?.(".cc"); if (cc) pintarCampoCaminho(cc); });
document.addEventListener("click", async (e) => {
  const colar = e.target.closest?.("[data-cc-colar]");
  if (colar) {
    const inp = colar.closest(".cc").querySelector("input[data-caminho]");
    inp.hidden = !inp.hidden; colar.textContent = inp.hidden ? "ou cole o caminho" : "esconder o caminho";
    if (!inp.hidden) inp.focus();
    return;
  }
  const b = e.target.closest?.("[data-cc-escolher]"); if (!b || b.disabled) return;
  const cc = b.closest(".cc"), p = await escolherCaminho(cc.dataset.cc, cc.dataset.titulo);
  if (!p) return;
  const inp = cc.querySelector("input[data-caminho]"); inp.value = p;
  inp.dispatchEvent(new Event("input", { bubbles: true })); inp.dispatchEvent(new Event("change", { bubbles: true }));
});
// Editar atalhos da nota (08/12/2026): abas (o quê / o que fazer), prévia dos botões, cor real por atalho e arrastar para ordenar.
// Os códigos de gênero e plural dos padrões não aparecem: texto que o editor não mudou é gravado como estava.
// Atalhos da nota (23/11/2026): pedaços de frase que entram onde está o cursor, para descrever o que foi rabiscado sem digitar
// tudo ("a animação" + "marcada em ●vermelho" + "vá para a posição marcada em ●azul"). As cores são as do Rabiscar; os atalhos
// com ● usam a cor escolhida nas bolinhas (começa na cor da caneta). "marcado/marcada" concorda com o elemento antes do cursor.
// Vale na Revisão e na avaliação do Banco visual (avaliacao.js); devolve a função que troca a cor das bolinhas.
// botão direito numa caixa de nota: corretor (na janela própria) em cima e os atalhos embaixo. Revisão e avaliação do Banco visual.
function menuAtalhosNota(e, ta, cor) {
  menuTextoCom(e, (p) => {
    if (!ta.isConnected) return;
    const cx = document.createElement("div"); cx.className = "nf-atalhos ctx-menu ctx-textos";
    let fechar = () => {};
    const corr = blocoCorretor(p, () => fechar());
    const box = corr ? document.createElement("div") : cx;
    if (corr) {
      box.className = "nf-atalhos"; cx.append(corr, box);
      // a frase entra depois da palavra errada (que está selecionada), sem tomar o lugar dela
      box.addEventListener("click", (ev) => { if (ev.target.closest("[data-at]") && ta.value.slice(ta.selectionStart, ta.selectionEnd) === p.errada) ta.setSelectionRange(ta.selectionEnd, ta.selectionEnd); }, true);
    }
    montarAtalhosNota(box, ta, cor);
    fechar = Teclas.flutuar(e.clientX + 2, e.clientY + 2, cx);
    cx.addEventListener("click", (ev) => { if (ev.target.closest("[data-at-editar]")) fechar(); });
  });
}
function montarAtalhosNota(box, ta, corInicial) {
  const CORES = [["#ff2d2d", "vermelho"], ["#ffd400", "amarelo"], ["#22d3ee", "azul"]];
  const par = (t, r, c) => ({ t, r: r || t, cor: c || "" }); // cor: "" sem cor, "atual" = a das bolinhas, ou a cor fixa
  const EL_PADRAO = ["Quero que", "o texto", "a animação", "a legenda", "o ícone", "a imagem", "o elemento"].map((t) => par(t));
  // {o} = o/a/os/as do elemento antes do cursor; {s} = plural do verbo (fique/fiquem)
  const AC_PADRAO = [par("fique{m} maior{es}", "maior"), par("fique{m} menor{es}", "menor"), par("vá{o} para a posição marcada em {cor}", "→ posição", "atual"), par("fique{m} alinhad{o} com o marcado em {cor}", "alinhar com", "atual"), par("não fique{m} sobrepost{o}", "sem sobrepor"), par("saia{m}", "tirar"), par("só neste trecho"), par("em todo o vídeo")];
  let EL = EL_PADRAO, AC = AC_PADRAO; // os do editor (Editar atalhos) entram depois, de GET /api/atalhos-nota
  let cor = corInicial;
  // última posição do cursor, guardada na própria caixa (o clique no atalho tira o foco dela)
  if (!ta.__selAtalho) { ta.__selAtalho = true; ta.addEventListener("blur", () => { ta.__sel = [ta.selectionStart, ta.selectionEnd]; }); }
  const nomeCor = () => (CORES.find((x) => x[0] === cor) || CORES[0])[1]; // "em vermelho": a cor fica no masculino
  const dot = (c = cor) => `<i class="nf-at-dot" style="background:${c}"></i>`;
  const desenhar = () => {
    const botao = (x) => { const a = normAtalho(x); return `<button type="button" class="nf-at" data-at="${esc(a.t)}"${a.cor && a.cor !== "atual" ? ` data-at-fixa="${a.cor}"` : ""}>${esc(a.r)}${a.cor ? dot(a.cor === "atual" ? cor : a.cor) : ""}</button>`; };
    box.innerHTML = `<div class="nf-at-g">${EL.map(botao).join("")}</div>`
      + `<div class="nf-at-g"><span class="nf-at-cores" title="Cor da marcação (as do Rabiscar)">${CORES.map(([c, n]) => `<button type="button" class="nf-at-cor${c === cor ? " on" : ""}" data-at-cor="${c}" title="${n}" style="background:${c}"></button>`).join("")}</span>`
      + `<button type="button" class="nf-at nf-at-m" data-at="marcado em {cor}">marcado em ${dot()}</button></div>`
      + `<div class="nf-at-g">${AC.map(botao).join("")}<button type="button" class="nf-at nf-at-editar" data-at-editar title="Editar e criar atalhos de texto">${ic("editar")} editar atalhos</button></div>`;
  };
  const usar = (d) => { EL = (d ? d.elementos : EL_PADRAO).map(normAtalho); AC = (d ? d.acoes : AC_PADRAO).map(normAtalho); desenhar(); };
  desenhar();
  api("/api/atalhos-nota").then((x) => { if (x.atalhos) usar(x.atalhos); }).catch(() => {});
      box.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) e.preventDefault(); }); // não tira o foco da caixa
  box.onclick = (e) => {
    if (e.target.closest("[data-at-editar]")) { editarAtalhosNota({ elementos: EL, acoes: AC }, CORES, usar); return; }
    const bc = e.target.closest("[data-at-cor]"); if (bc) { cor = bc.dataset.atCor; desenhar(); return; }
    const b = e.target.closest("[data-at]"); if (!b) return;
    const foco = document.activeElement === ta, v = ta.value;
    let [i, f] = foco ? [ta.selectionStart, ta.selectionEnd] : ta.__sel || [v.length, v.length];
    const antes = v.slice(0, i), depois = v.slice(f);
    // concordância: o último "o/a/os/as + palavra" antes do cursor decide marcado/marcada/marcados/marcadas
    // (o elemento é o último "artigo + palavra" da frase atual, pulando "o marcado", "a posição", "o vídeo", "o trecho")
    const frase = antes.split(/[.!?\n]/).pop();
    const art = [...frase.matchAll(/(?:^|[^\wÀ-ÿ])(os|as|o|a)\s+([\wÀ-ÿ]+)/gi)].filter((m) => !/^(marcad[oa]s?|posição|vídeo|trecho)$/i.test(m[2])).pop()?.[1]?.toLowerCase() || "o";
    const fem = art.startsWith("a"), pl = art.endsWith("s");
    let t = b.dataset.at;
    const fixa = CORES.find((x) => x[0] === b.dataset.atFixa); // atalho com cor própria: ela vence a das bolinhas
    if (fixa && !t.includes("{cor}")) t += " em {cor}";
    if (t.startsWith("marcado em")) t = `marcad${fem ? "a" : "o"}${pl ? "s" : ""} em {cor}`;
    t = t.replaceAll("vá{o}", pl ? "vão" : "vá").replaceAll("{cor}", fixa ? fixa[1] : nomeCor()).replaceAll("{o}", (fem ? "a" : "o") + (pl ? "s" : "")).replaceAll("{m}", pl ? "m" : "").replaceAll("{es}", pl ? "es" : "");
    if (!antes.trim() || /[.!?]\s*$/.test(antes)) t = t[0].toUpperCase() + t.slice(1); // começo de frase
    const pre = antes && !/\s$/.test(antes) ? " " : "", pos = depois && !/^[\s.,;!?]/.test(depois) ? " " : (depois ? "" : " ");
    ta.focus(); ta.setSelectionRange(i, f);
    if (!document.execCommand("insertText", false, pre + t + pos)) ta.value = antes + pre + t + pos + depois; // como digitação: o Ctrl+Z desfaz
    const c = (antes + pre + t + pos).length; ta.focus(); ta.setSelectionRange(c, c); ta.__sel = [c, c];
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  };
  return (c) => { if (CORES.some((x) => x[0] === c)) { cor = c; desenhar(); } }; // a cor da caneta puxa a dos atalhos
}
// o (i) da barra do player: a dica do mouse também abre no clique, em cartão com vídeo, áudio do último render e entrega;
// clicar de novo, fora ou Esc fecha
let fecharDadosVideo = null;
function htmlDadosVideo(dica, { proj, rev, audio }) {
  const m = /^(.+?): (\S+)×(\S+) · (\S+) fps · ([\d.]+) s$/.exec(dica);
  const num = (x) => x.toFixed(1).replace(".", ",").replace("-", "−");
  const linha = (nome, valor, est = "") => `<div class="ci-l${est ? " " + est : ""}"><span>${nome}</span><i>${est === "ok" ? ic("ok") : est === "av" ? ic("aviso") : ""}${valor}</i></div>`;
  const motivo = (txt, est = "") => `<p class="ci-m${est ? " " + est : ""}">${esc(txt)}</p>`;
  const parte = (titulo, direita, corpo) => `<section><header><b>${titulo}</b>${direita ? `<small>${esc(direita)}</small>` : ""}</header>${corpo}</section>`;
  let video = "<p class='ci-m'>Carregando os dados do vídeo…</p>";
  if (m) {
    const w = +m[2], h = +m[3], s = Math.round(+m[5]);
    const prop = FORMATOS_BOARD.map((x) => x[0]).find((p) => { const [x, y] = p.split(":"); return Math.abs(w / h - x / y) < 0.02; });
    const lado = w > h ? "horizontal" : w < h ? "vertical" : "quadrado";
    video = (w && h ? linha("Formato", (prop ? iconeFormato(prop, 15) + prop + " " : "") + lado) : "")
      + linha("Resolução", esc(m[2] + " × " + m[3])) + linha("Quadros por segundo", esc(m[4]))
      + linha("Duração", Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"));
  }
  const v = proj.videos?.find((x) => x.playable), quando = (d, hora) => new Date(d).toLocaleString("pt-BR", hora ? { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "2-digit" }).replace(",", "");
  let som;
  if (!v) som = motivo("Aparece depois do primeiro render.");
  else if (!audio || audio.analisando) som = motivo("Medindo o áudio do último render…");
  else if (audio.semAudio) som = motivo("O último render não tem áudio.");
  else {
    // os limites são os mesmos dos avisos do audiocheck.js
    const L = audio.lufs, P = audio.pico, av = audio.avisos || [], trilha = av.filter((x) => x.texto.startsWith("Trilha alta"));
    som = "";
    if (L != null) som += linha("Volume", num(L) + " LUFS", L < -20 || L > -9 ? "av" : "ok") + (L < -20 ? motivo("Baixo. Para redes sociais, perto de −14.") : L > -9 ? motivo("Muito alto, tende a distorcer. Para redes sociais, perto de −14.") : "");
    if (P != null) som += linha("Pico", num(P) + " dB", P > -1 ? "av" : "ok") + (P > -1 ? motivo("Risco de distorção. O ideal é abaixo de −1.") : "");
    if (audio.vozTrilha?.voz != null && audio.vozTrilha?.trilha != null) som += linha("Voz acima da trilha", num(audio.vozTrilha.voz - audio.vozTrilha.trilha) + " dB", trilha.length ? "av" : "");
    if (trilha.length) som += motivo(trilha.length === 1 ? trilha[0].texto.split(/[.:] /)[0] + "." : `Trilha alta sob a voz em ${trilha.length} trechos.`);
    av.filter((x) => !/^(Volume geral|Pico em|Trilha alta)/.test(x.texto)).slice(0, 3).forEach((x) => { som += motivo(x.texto.split(/[.:] /)[0] + ".", "av"); });
    if (!som) som = motivo("Sem medida de volume neste render.");
  }
  const ex = expDe(rev, proj.exportacao?.invalidas), mp4 = ex.mp4;
  let ent = !v ? linha("Última prévia", "nenhuma") : proj.previaDesatualizada ? linha("Última prévia", quando(v.mtime, true), "av") + motivo("Desatualizada: o projeto mudou depois deste render.") : linha("Última prévia", quando(v.mtime, true));
  ent += mp4 ? linha("MP4 final", mp4.manual ? "entregue à mão" : "exportado" + (Date.parse(mp4.em) ? " " + quando(mp4.em) : ""), "ok") : linha("MP4 final", ex.pedido ? "pedido ao Claude" : "ainda não");
  if (mp4 && !mp4.manual && mp4.arquivo) ent += `<button type="button" class="ci-b" data-ci-pasta>${ic("pasta")}Mostrar na pasta</button>`;
  return parte("Vídeo", m ? m[1] : "", video) + parte("Áudio", v && audio && !audio.analisando ? "render de " + quando(v.mtime) : "", som) + parte("Entrega", "", ent);
}
function dadosDoVideo(b, ctx) {
  if (fecharDadosVideo) return fecharDadosVideo();
  const el = document.createElement("div"); el.className = "ctx-menu ctx-info"; el.setAttribute("role", "dialog");
  const pintar = () => {
    el.innerHTML = htmlDadosVideo(b.title, ctx);
    const r = b.getBoundingClientRect(), acima = r.top - el.offsetHeight - 8, abaixo = r.bottom + 8;
    el.style.left = Math.max(8, Math.min(r.left + r.width / 2 - el.offsetWidth / 2, innerWidth - el.offsetWidth - 8)) + "px";
    el.style.top = (acima >= 8 ? acima : Math.max(8, Math.min(abaixo, innerHeight - el.offsetHeight - 8))) + "px";
  };
  (document.fullscreenElement || document.body).appendChild(el);
  pintar();
  // a medida pode ter ficado pronta depois de a tela abrir
  if (!ctx.audio || ctx.audio.analisando) api(`/api/projects/${ctx.id}/audio`).then((a) => { if (!el.isConnected) return; ctx.audio = a; pintar(); }).catch(() => {});
  el.onclick = (e) => {
    if (!e.target.closest("[data-ci-pasta]")) return;
    fechar();
    api(`/api/projects/${ctx.id}/abrir-entrega`, { method: "POST", body: { editor: "final" } }).then(() => toast("Abrindo a pasta da entrega…")).catch((er) => toast("Erro: " + er.message));
  };
  const fora = (e) => { if (!el.contains(e.target) && !b.contains(e.target)) fechar(); };
  const tecla = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fechar(); } };
  const fechar = () => {
    window.removeEventListener("pointerdown", fora, true); window.removeEventListener("keydown", tecla, true);
    window.removeEventListener("resize", fechar); window.removeEventListener("hashchange", fechar);
    el.remove(); b.classList.remove("on"); fecharDadosVideo = null;
  };
  window.addEventListener("pointerdown", fora, true); window.addEventListener("keydown", tecla, true);
  window.addEventListener("resize", fechar); window.addEventListener("hashchange", fechar);
  b.classList.add("on"); fecharDadosVideo = fechar;
}
const normAtalho = (x) => ({ r: String(x.r || "").replace("{dot}", "").trim(), t: x.t, cor: x.cor || (String(x.r || "").includes("{dot}") ? "atual" : "") });
const textoSimples = (t) => t.replaceAll("vá{o}", "vá").replaceAll("{o}", "o").replace(/\{m\}|\{es\}/g, "").replaceAll("{cor}", "[cor]");
function editarAtalhosNota(atual, CORES, aplicar) {
  const m = document.createElement("div"); m.className = "modal"; document.body.appendChild(m);
  const GRUPOS = [["elementos", "O quê", "o texto, a legenda…"], ["acoes", "O que fazer", "maior, tirar…"]];
  const OPCOES = [["", "Sem cor"], ["atual", "A cor marcada nas bolinhas"], ...CORES.map(([c, n]) => [c, "Sempre " + n])];
  const bola = (c) => `<i class="at-bola${c === "" ? " nenhuma" : c === "atual" ? " atual" : ""}"${c && c !== "atual" ? ` style="background:${c}"` : ""}></i>`;
  const linha = (x = { r: "", t: "", cor: "" }) => `<div class="at-linha" data-orig="${esc(x.t)}" data-cor="${x.cor}">
    <span class="at-pega" title="Arraste para mudar a ordem">⠿</span>
    <input data-r maxlength="60" placeholder="Nome do botão" value="${esc(x.r)}" />
    <input data-t maxlength="400" placeholder="O que entra na nota" value="${esc(textoSimples(x.t))}" />
    <span class="at-cores">${OPCOES.map(([c, n]) => `<button type="button" class="at-cor${c === x.cor ? " on" : ""}" data-cor="${c}" title="${n}" aria-label="${n}">${bola(c)}</button>`).join("")}</span>
    <button type="button" class="at-tira" data-tira title="Excluir este atalho" aria-label="Excluir">${ic("fechar")}</button></div>`;
  m.innerHTML = `<form class="in at-modal">
    <div><h3>Atalhos de texto da nota</h3><p class="sub">Clique num atalho na revisão e o texto entra na nota.</p></div>
    <div class="seg larga at-abas">${GRUPOS.map(([k, n, ex], i) => `<button type="button" class="at-aba${i ? "" : " on"}" data-aba="${k}"><b>${n}</b><small>${ex}</small></button>`).join("")}</div>
    <div class="at-previa"></div>
    <div class="at-cab"><span></span><span>Nome do botão</span><span>Texto que entra na nota</span><span>Cor</span><span></span></div>
    <div class="at-corpo">${GRUPOS.map(([k], i) => `<div class="at-lista" data-grupo="${k}"${i ? " hidden" : ""}>${atual[k].map(linha).join("")}</div>`).join("")}</div>
    <button type="button" class="at-novo" data-novo>+ Novo atalho</button>
    <p class="at-dica">Cor: <i class="at-bola nenhuma"></i> nenhuma · <i class="at-bola atual"></i> a que estiver marcada nas bolinhas · ou uma fixa. Escreva <b>[cor]</b> no texto para dizer onde o nome da cor entra.</p>
    <div class="at-pe"><button type="button" class="ghost" data-padrao>Voltar aos padrões</button><span><button type="button" class="ghost" data-x>Cancelar</button><button class="primary" type="submit">Salvar</button></span></div>
  </form>`;
  const f = $("form", m), fechar = () => m.remove();
  const lista = () => f.querySelector(".at-lista:not([hidden])");
  const previa = () => {
    $(".at-previa", f).innerHTML = [...lista().children].map((li) => {
      const t = li.querySelector("[data-t]").value.trim(); if (!t) return "";
      const c = li.dataset.cor;
      return `<span class="nf-at">${esc(li.querySelector("[data-r]").value.trim() || t.slice(0, 40))}${c ? bola(c) : ""}</span>`;
    }).join("") || `<small class="sub">Nenhum atalho nesta linha.</small>`;
  };
  const gravar = async (corpo) => {
    try { const x = await api("/api/atalhos-nota", { method: "PUT", body: corpo }); aplicar(x.atalhos); fechar(); toast("Atalhos salvos ✔"); }
    catch (er) { toast("Não salvou: " + er.message); }
  };
  f.onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.aba) { f.querySelectorAll(".at-aba").forEach((x) => x.classList.toggle("on", x === b)); f.querySelectorAll(".at-lista").forEach((l) => (l.hidden = l.dataset.grupo !== b.dataset.aba)); previa(); }
    else if (b.classList.contains("at-cor")) { const li = b.closest(".at-linha"); li.dataset.cor = b.dataset.cor; li.querySelectorAll(".at-cor").forEach((x) => x.classList.toggle("on", x === b)); previa(); }
    else if (b.hasAttribute("data-novo")) { lista().insertAdjacentHTML("beforeend", linha()); const li = lista().lastElementChild; li.scrollIntoView({ block: "nearest" }); li.querySelector("[data-r]").focus(); }
    else if (b.hasAttribute("data-tira")) { b.closest(".at-linha").remove(); previa(); }
    else if (b.hasAttribute("data-x")) fechar();
    else if (b.hasAttribute("data-padrao") && await confirmar("Voltar aos atalhos padrão? Os que você criou ou mudou saem.")) gravar({ padrao: true });
  };
  f.addEventListener("input", previa);
  // arrastar pela alça para mudar a ordem
  f.addEventListener("pointerdown", (e) => {
    const pega = e.target.closest(".at-pega"); if (!pega) return;
    e.preventDefault(); const li = pega.closest(".at-linha"), pai = li.parentNode; li.classList.add("movendo");
    const mover = (ev) => {
      const alvo = [...pai.children].find((o) => o !== li && ev.clientY < o.getBoundingClientRect().top + o.offsetHeight / 2);
      if (alvo !== li.nextElementSibling) pai.insertBefore(li, alvo || null);
    };
    const soltar = () => { li.classList.remove("movendo"); removeEventListener("pointermove", mover); removeEventListener("pointerup", soltar); previa(); };
    addEventListener("pointermove", mover); addEventListener("pointerup", soltar);
  });
  f.onsubmit = (e) => {
    e.preventDefault();
    const ler = (k) => [...f.querySelectorAll(`[data-grupo="${k}"] .at-linha`)].map((li) => {
      const v = li.querySelector("[data-t]").value, orig = li.dataset.orig;
      return { r: li.querySelector("[data-r]").value, t: orig && v === textoSimples(orig) ? orig : v.replaceAll("[cor]", "{cor}"), cor: li.dataset.cor };
    });
    gravar({ elementos: ler("elementos"), acoes: ler("acoes") });
  };
  m.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") fechar(); }); // as teclas da revisão não agem com a janela aberta
  previa();
}

function escolherCaminhoModal(tipo, titulo) {
  return new Promise((fim) => {
    let ultima = null; try { ultima = localStorage.getItem(NAV_ULTIMA + "." + tipo); } catch {}
    const m = document.createElement("div"); m.className = "modal"; document.body.appendChild(m);
    const place = tipo === "pasta" ? "C:\\…\\meu-projeto" : tipo === "zip" ? "C:\\…\\projeto.zip" : "C:\\…\\video.mp4";
    m.innerHTML = `<form class="in refform cc-form">
      <header class="ex-cab"><span class="ex-ic">${ic(CC_TIPO[tipo]?.ic || "clipe")}</span><div><h3>${esc(titulo)}</h3><p>A janela do Windows não abriu aqui. São três passos.</p></div></header>
      <ol class="cc-passos">
        <li><i>1</i><span>Ache ${tipo === "pasta" ? "a pasta" : "o arquivo"} no Explorer</span><button type="button" data-explorer title="Abre o Explorer do Windows na última pasta usada">${rot("pasta", "Abrir Explorer")}</button></li>
        <li><i>2</i><span><kbd>Shift</kbd> + botão direito em cima → <b>Copiar como caminho</b></span></li>
        <li><i>3</i><span>Volte e cole</span><button type="button" data-colar title="Colar o que está na área de transferência">${rot("colar", "Colar")}</button></li>
      </ol>
      <label class="cc-campo">Caminho<input name="src" data-caminho autofocus required placeholder="${place}" value="${esc(ultima || "")}" /></label>
      <div class="job" hidden></div>
      <div class="row ex-acoes"><button type="button" class="ghost" data-x>Cancelar</button><button class="primary" type="submit">${tipo === "pasta" ? "Usar esta pasta" : "Usar este arquivo"}</button></div>
    </form>`;
    const f = $("form", m), inp = f.src, job = $(".job", f);
    const sair = (v) => { m.remove(); document.removeEventListener("keydown", tec); if (v) { try { localStorage.setItem(NAV_ULTIMA + "." + tipo, tipo === "pasta" ? v : v.replace(/[\\/][^\\/]+$/, "")); } catch {} } fim(v || null); };
    const tec = (e) => { if (e.key === "Escape") sair(null); };
    document.addEventListener("keydown", tec);
    async function validar(v) {
      v = limparCaminho(v);
      if (!v) throw new Error("cole o caminho primeiro");
      if (tipo !== "pasta" && !EXT_DO_TIPO[tipo].test(v)) throw new Error(`esperava ${tipo === "zip" ? "um arquivo .zip" : "um vídeo"}`);
      // confere a existência via /api/navegar na pasta pai
      const base = v.replace(/[\\/]+$/, "").replace(/[\\/][^\\/]+$/, "");
      const r = await api(`/api/navegar?tipo=${tipo}&dir=${encodeURIComponent(tipo === "pasta" ? v : base)}`).catch(() => null);
      if (!r) throw new Error("não achei esse caminho neste PC");
      if (tipo !== "pasta" && !r.itens.some((i) => !i.pasta && i.path.toLowerCase() === v.toLowerCase())) throw new Error("não achei esse arquivo neste PC");
      return v;
    }
    f.onsubmit = async (e) => { e.preventDefault(); try { sair(await validar(inp.value)); } catch (er) { job.hidden = false; job.textContent = er.message; } };
    m.onclick = async (e) => {
      if (e.target.closest("[data-x]") || e.target === m) return sair(null);
      if (e.target.closest("[data-colar]")) {
        try { inp.value = limparCaminho(await navigator.clipboard.readText()); inp.focus(); }
        catch { job.hidden = false; job.textContent = "Não consegui ler a área de transferência: clique no campo e use Ctrl+V."; }
      }
      if (e.target.closest("[data-explorer]")) {
        try { await api("/api/abrir-explorer", { method: "POST", body: { dir: limparCaminho(inp.value) || ultima || "" } }); toast("Explorer aberto · copie o caminho e cole aqui"); }
        catch (er) { toast(er.message); }
      }
    };
  });
}

// Barra da extração do .zip: pergunta o andamento ao servidor enquanto o pedido de importar não volta. Devolve { id, fim() }.
function progressoExtracao(antes) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const el = document.createElement("div"); el.className = "im-prog indef";
  el.innerHTML = `<div class="im-prog-t"><span class="im-prog-ic">${ic("importar")}</span><b>Extraindo…</b><em></em></div>
    <div class="im-prog-b" role="progressbar" aria-label="Extração do projeto" aria-valuemin="0" aria-valuemax="100"><i></i></div>
    <div class="im-prog-d"><span></span><span></span></div><small></small>`;
  antes.before(el);
  const q = (x) => $(x, el), tam = (n) => (n >= 1073741824 ? (n / 1073741824).toFixed(1).replace(".", ",") + " GB" : Math.max(1, Math.round(n / 1048576)) + " MB");
  const falta = (seg) => (seg < 8 ? "quase lá" : seg < 90 ? `falta ~${Math.ceil(seg / 10) * 10} s` : seg < 5400 ? `falta ~${Math.round(seg / 60)} min` : `falta ~${(seg / 3600).toFixed(1).replace(".", ",")} h`);
  const amostras = [], inicio = Date.now(); let vivo = true, t = 0;
  const passou = () => { const n = Math.round((Date.now() - inicio) / 1000); return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0"); };
  const olhar = async () => {
    let p = null;
    try { p = await api("/api/importar/progresso?id=" + id); } catch {}
    if (!vivo) return;
    const contando = p?.fase === "extraindo" && p.total > 0 && p.feito < p.total;
    el.classList.toggle("indef", !contando);
    if (contando) {
      const pct = Math.min(99, Math.floor((p.feito / p.total) * 100)), agora = Date.now();
      amostras.push([agora, p.feito]); while (amostras.length > 2 && agora - amostras[0][0] > 20000) amostras.shift();
      const [t0, b0] = amostras[0], ritmo = agora - t0 > 3000 ? (p.feito - b0) / ((agora - t0) / 1000) : 0;
      q("b").textContent = "Extraindo…"; q("em").textContent = pct + "%";
      q(".im-prog-b i").style.width = pct + "%"; q(".im-prog-b").setAttribute("aria-valuenow", pct);
      const [a, z] = el.querySelectorAll(".im-prog-d span");
      a.textContent = tam(p.feito) + " de " + tam(p.total); z.textContent = ritmo > 0 ? falta((p.total - p.feito) / ritmo) : "";
      q("small").textContent = String(p.arquivo || "").split("/").pop();
    } else if (p?.fase) {
      q("b").textContent = p.fase === "reserva" ? "Extraindo de outro jeito (sem porcentagem)…" : p.fase === "abrindo" ? "Abrindo o arquivo…" : "Terminando…";
      q("em").textContent = ""; q(".im-prog-b i").style.width = ""; q(".im-prog-b").removeAttribute("aria-valuenow");
      for (const x of el.querySelectorAll(".im-prog-d span, small")) x.textContent = "";
    } else q("em").textContent = passou(); // servidor sem a rota de progresso (ainda não religou): barra em movimento e o tempo
    t = setTimeout(olhar, 500);
  };
  t = setTimeout(olhar, 250);
  return { id, fim() { vivo = false; clearTimeout(t); el.remove(); } };
}

// Começar projeto a partir de uma pasta que o editor criou no Explorer. Vídeo e .zip seguem o fluxo antigo (menos usados).
// Em "pasta": sempre no lugar. Se a pasta já está monitorada, só reaparece na lista; se é projeto já reconhecido, abre o card;
// se tem material mas não é projeto ainda, abre a Montagem para o Claude montar.
async function importarModal(tipo, caminhoInicial, board = false) {
  let pastas = [];
  try { pastas = await api(board ? "/api/design/pastas" : "/api/pastas"); } catch (e) { return toast(e.message); }
  const T = {
    video: ["Importar vídeo para revisar", "Vira um projeto: você revisa por frame e o Claude anima por cima.", "Escolher o vídeo", "Importar e revisar", "filme", "Vídeo", "De qualquer programa de edição ou do cliente"],
    zip: ["Importar projeto compactado", "O .zip vira uma pasta de projeto. Nada do que vem dentro é executado.", "Escolher o arquivo .zip", "Extrair", "importar", "Arquivo", "Projeto de um colega ou de outro computador"],
    pasta: ["Começar projeto", "A pasta com o seu material vira o projeto, no lugar: nada é copiado nem movido.", "Escolher a pasta", "Começar", "pasta", "Pasta do material", "Brutos, referências, o que você já juntou"],
  }[tipo];
  if (board) { T[1] = "O .zip vira um projeto do board. Nada do que vem dentro é executado."; T[6] = "Projeto do board de um colega ou de outro computador"; }
  const m = document.createElement("div"); m.className = "modal";
  const simples = tipo === "pasta"; // pasta: sem destino, sem copiar/lugar, sem nome
  m.innerHTML = `<form class="in refform cc-form">
    <header class="ex-cab"><span class="ex-ic">${ic(T[4])}</span><div><h3>${T[0]}</h3><p>${T[1]}</p></div></header>
    ${campoCaminho({ tipo, rotulo: T[5], vazio: T[2], dica: T[6], input: 'name="src"' })}
    ${simples ? "" : `<div class="cc-seta">${ic("baixo")}</div>
    ${tipo === "zip" ? `<div class="seg larga cc-seg" role="radiogroup" aria-label="Onde extrair"><label><input type="radio" name="modoDest" value="pasta" checked />${ic("pasta")}<span>Numa pasta minha</span></label><label><input type="radio" name="modoDest" value="lado" />${ic("arquivar")}<span>Ao lado do .zip</span></label></div>` : ""}
    ${campoCaminho({ rotulo: tipo === "zip" ? "Extrair em" : "Salvar em", titulo: "Escolher a pasta onde salvar", input: 'name="pasta"' })}
    <label class="cc-campo">Nome${tipo === "video" ? " do projeto" : " da pasta"}<input name="nome" placeholder="(o nome do arquivo, se deixar vazio)" /></label>
    <div class="cc-fim" hidden>${ic("pasta")}<span>Vai ficar em</span><b id="im-onde"></b></div>`}
    <div class="hint" id="im-info" style="margin:0"></div>
    ${simples ? `<div class="im-trans" hidden>${trilhoEscolhaHtml()}${formatoEscolhaHtml(FORMATOS_VIDEO, "Formato do vídeo")}</div>` : ""}
    <div class="job" hidden></div>
    <div class="row ex-acoes"><button type="button" class="ghost" data-x>Cancelar</button><button class="primary" type="submit">${T[3]}</button></div>
  </form>`;
  document.body.appendChild(m);
  const f = $("form", m), job = $(".job", f);
  const pastaSrc = () => limparCaminho(f.src.value).replace(/[\\/][^\\/]+$/, "");
  const aoLado = () => f.modoDest?.value === "lado";
  const pastaFinal = () => (aoLado() ? pastaSrc() : limparCaminho(f.pasta.value));
  const onde = () => {
    const src = limparCaminho(f.src.value);
    $("button[type=submit]", f).disabled = !src || (!simples && !pastaFinal());
    if (simples) return;
    f.pasta.closest(".cc").hidden = aoLado();
    const n = f.nome.value.trim() || (f.nome.placeholder.startsWith("(") ? "" : f.nome.placeholder), dir = pastaFinal().replace(/[\\/]+$/, "");
    const fim = $(".cc-fim", f); fim.hidden = !(src && dir && n);
    $("#im-onde", m).textContent = dir.split(/[\\/]/).pop() + " › " + n; fim.title = dir + "\\" + n;
  };
  if (!simples) f.pasta.value = ultimoDestino(pastas, board);
  if (f.modoDest) { try { if (localStorage.getItem("ult-ao-lado-zip") === "1") f.modoDest.value = "lado"; } catch {} }
  f.addEventListener("input", onde);
  f.addEventListener("change", (e) => { if (e.target.name === "modoDest") { try { localStorage.setItem("ult-ao-lado-zip", aoLado() ? "1" : "0"); } catch {} } onde(); });
  pintarCamposCaminho(m); onde();
  let transformar = false, jaMonitorada = false, ehProjeto = false, extraindo = null;
  const ajustar = () => {
    if (!simples) return;
    $(".im-trans", f).hidden = !transformar;
    $("button[type=submit]", f).textContent = transformar ? "Começar (abrir Montagem)" : (ehProjeto ? (jaMonitorada ? "Abrir projeto" : "Começar") : T[3]);
  };
  const inspecionar = async () => {
    const src = (f.src.value = limparCaminho(f.src.value)); $("#im-info", m).textContent = ""; transformar = false; ehProjeto = false;
    if (!src) return ajustar();
    if (!simples && !f.nome.value) f.nome.placeholder = src.split(/[\\/]/).pop().replace(/\.[^.]+$/, "");
    if (!simples) onde();
    if (!simples) return;
    try { const r = await api("/api/importar/pasta", { method: "POST", body: { src, inspecionar: true } });
      jaMonitorada = r.jaMonitorada; ehProjeto = !!r.type; transformar = !r.type && !r.projetos;
      $("#im-info", m).innerHTML = r.type
        ? `Projeto ${r.type === "hyperframes" ? "HyperFrames" : esc(r.type)} encontrado.${r.jaMonitorada ? " Já está nas suas pastas de projetos: só reabre." : ""}`
        : r.projetos ? `${r.projetos} projeto(s) dentro desta pasta — monitore a pasta inteira em “Pastas de projetos”.`
        : `<b>Esta pasta ainda não é um projeto.</b> ${r.material?.texto ? "Tem: " + esc(r.material.texto) + "." : "Está vazia."}<br/>Vou acrescentar os arquivos do HyperFrames e abrir a Montagem (nada do seu material é tocado).`;
    } catch (e) { $("#im-info", m).textContent = e.message; }
    ajustar();
  };
  f.src.onchange = inspecionar;
  m.onclick = (e) => { if (e.target.closest("[data-x]") || (e.target === m && !extraindo)) m.remove(); }; // extraindo: clique fora não some com a barra
  // caminho vindo direto do picker nativo: já preenche e inspeciona
  if (caminhoInicial) { f.src.value = caminhoInicial; pintarCamposCaminho(m); onde(); inspecionar(); }
  f.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("button[type=submit]", f); btn.disabled = true; job.hidden = tipo === "zip";
    job.textContent = tipo === "video" ? "Importando… (se precisar converter, pode levar alguns minutos)" : tipo === "zip" ? "" : (transformar ? "Começando…" : "Registrando…");
    if (tipo === "zip") { extraindo = progressoExtracao(job); $("[data-x]", f).textContent = "Fechar (continua extraindo)"; }
    try {
      const body = simples
        ? { src: limparCaminho(f.src.value), modo: "lugar", transformar, formato: f.formato?.value, trilho: f.trilho?.value }
        : board ? { src: limparCaminho(f.src.value), nome: f.nome.value.trim() || (f.nome.placeholder.startsWith("(") ? "" : f.nome.placeholder), destino: pastaFinal() }
        : { src: limparCaminho(f.src.value), nome: f.nome.value, pasta: pastaFinal(), formato: f.formato?.value };
      if (extraindo) body.acomp = extraindo.id;
      const r = await api(board ? "/api/design/importar-zip" : "/api/importar/" + tipo, { method: "POST", body });
      extraindo?.fim();
      if (!simples && !aoLado()) lembrarDestino(pastaFinal(), board);
      m.remove();
      if (board) { toast("Projeto do board importado"); location.hash = "#/d/" + r.id; }
      else if (transformar) { toast("Pasta transformada em projeto"); location.hash = "#/montagem/" + r.id; }
      else if (tipo === "video") { toast("Vídeo importado"); location.hash = "#/p/" + r.id; }
      else if (tipo === "zip") { toast(r.projetos.length ? `${r.projetos.length} projeto(s) importado(s)` : "Extraído, mas não achei projeto HyperFrames dentro"); renderHub(true); }
      else { toast(ehProjeto && jaMonitorada ? "Projeto já aparecia na lista" : "Projeto adicionado"); renderHub(true); }
    } catch (er) {
      if (/já está numa pasta monitorada/i.test(er.message)) { m.remove(); toast("Esse projeto já está na lista"); renderHub(true); return; }
      if (extraindo) { extraindo.fim(); extraindo = null; $("[data-x]", f).textContent = "Cancelar"; if (!m.isConnected) return toast("Erro: " + er.message); }
      job.hidden = false; job.textContent = "Erro: " + er.message; btn.disabled = false;
    }
  };
  $(".cc-bt", f).focus();
}

// Começar projeto direto do picker nativo: inspeciona a pasta e age no caminho mais curto.
// - já é projeto HyperFrames: registra no lugar (se preciso) e abre a revisão
// - pasta com vários projetos: aviso para usar "Pastas de projetos"
// - pasta com material mas ainda não é projeto: mini-confirm com só o formato (padrão: último usado ou 9:16)
async function comecarProjetoDireto(src) {
  let r;
  try { r = await api("/api/importar/pasta", { method: "POST", body: { src, inspecionar: true } }); }
  catch (e) { return toast("Erro: " + e.message); }
  // já é projeto → abre a revisão direto (nenhum clique a mais)
  if (r.type) {
    if (r.jaMonitorada) {
      try { const rr = await api("/api/importar/pasta", { method: "POST", body: { src, modo: "lugar" } }); location.hash = "#/p/" + rr.id; }
      catch (e) {
        // já estava monitorada em outra raiz: pede o id pelo scan
        if (/já está numa pasta monitorada/i.test(e.message)) {
          try { const lista = await api("/api/projects"); const alvo = lista.find((p) => mesmoCaminho(p.dir, src)); if (alvo) return location.hash = "#/p/" + alvo.id; } catch {}
        }
        toast(e.message);
      }
      return;
    }
    try { const rr = await api("/api/importar/pasta", { method: "POST", body: { src, modo: "lugar" } }); toast("Projeto adicionado"); location.hash = "#/p/" + rr.id; }
    catch (e) { toast("Erro: " + e.message); }
    return;
  }
  // vários projetos dentro → precisa da tela de Pastas
  if (r.projetos) return toast(`Essa pasta tem ${r.projetos} projetos dentro — use "Pastas de projetos" para monitorá-la.`);
  // pasta ainda não é projeto → mini-confirm só com formato
  miniConfirmComecar(src, r.material?.texto || "");
}

function mesmoCaminho(a, b) { return String(a || "").replace(/[\\/]+/g, "/").toLowerCase().replace(/\/$/, "") === String(b || "").replace(/[\\/]+/g, "/").toLowerCase().replace(/\/$/, ""); }

// Escolha do formato (11/12/2026): botões com o desenho da proporção no lugar da lista; o valor sai em form.formato.value
const FORMATOS_VIDEO = [["9:16", "vertical"], ["16:9", "horizontal"], ["1:1", "quadrado"], ["4:5", "feed"]];
const FORMATOS_BOARD = [["1:1", "post"], ["4:5", "feed"], ["9:16", "stories/reels"], ["16:9", "capa YouTube"], ["3:4", "Pinterest"]];
function iconeFormato(v, tam = 24) {
  const [a, b] = v.split(":").map(Number), k = 20 / Math.max(a, b), w = a * k, h = b * k;
  return `<svg viewBox="0 0 24 24" width="${tam}" height="${tam}" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="${(24 - w) / 2}" y="${(24 - h) / 2}" width="${w}" height="${h}" rx="2.5"/></svg>`;
}
const NOME_FORMATO = { "9:16": "Vertical", "16:9": "Horizontal", "1:1": "Quadrado" };
// linha discreta do card (11/12/2026): só o estado é etiqueta; formato, tipo e dia vêm em texto
function linhaInfo(formato, partes, quando) {
  const f = /^\d+:\d+$/.test(formato || "") ? `<span class="mi-fmt" title="Formato: ${formato}">${iconeFormato(formato, 14)}${NOME_FORMATO[formato] || formato}</span>` : "";
  const dia = quando ? `<span title="Atualizado ${fmtDate(quando)}">${new Date(quando).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</span>` : "";
  return `<div class="meta meta-info">${[f, ...partes, dia].filter(Boolean).join('<i aria-hidden="true">·</i>')}</div>`;
}
// prévia deitada ou quadrada aparece inteira no card, sem cortar os lados (a proporção é a da própria imagem)
function marcarPrevia(e) {
  const el = e.target, caixa = el.closest?.(".thumb, .d-capa"); if (!caixa) return;
  const w = el.videoWidth || el.naturalWidth, h = el.videoHeight || el.naturalHeight;
  if (w && h) { caixa.classList.toggle("inteira", w >= h); if (w >= h) { if (el.tagName === "IMG") pintarFundoPrevia(caixa, el); else fundoInsiste(el); } }
}
// fundo da prévia deitada (11/12/2026): o mesmo quadro, recortado no centro, ampliado e desfocado, atrás da imagem inteira.
// Um canvas pequeno (36×48) recebe o quadro a cada carga ou busca; o desfoque vem do CSS e não pesa (sem segundo vídeo tocando)
function pintarFundoPrevia(caixa, el) {
  const w = el.videoWidth || el.naturalWidth, h = el.videoHeight || el.naturalHeight; if (!w || !h) return;
  let cv = caixa.querySelector(":scope > canvas.fundo");
  if (!cv) { cv = document.createElement("canvas"); cv.className = "fundo"; cv.width = 36; cv.height = 48; cv.setAttribute("aria-hidden", "true"); caixa.prepend(cv); }
  const alvo = cv.width / cv.height; let sw = w, sh = h; if (w / h > alvo) sw = h * alvo; else sh = w / alvo;
  try { const g = cv.getContext("2d"); g.drawImage(el, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, cv.width, cv.height); return g.getImageData(18, 24, 1, 1).data[3] > 0; } catch { return false; }
}
// o vídeo da prévia só entrega o primeiro quadro quando o navegador quer (preload leve): tenta de novo, a cada meio segundo, até pintar de verdade;
// pelo quadro apresentado (requestVideoFrameCallback), ou empurrando o vídeo para o ponto da prévia se ele ficou parado antes do quadro
function fundoInsiste(v) {
  if (v._fundoT) return; let n = 0;
  const caixa = () => v.closest(".thumb.inteira, .d-capa.inteira");
  const tenta = () => {
    const c = caixa(); if (!v.isConnected || !c || ++n > 24) { v._fundoT = 0; return; }
    if (v.readyState >= 2 && v.videoWidth && pintarFundoPrevia(c, v)) { v._fundoT = 0; return; }
    if (n === 3 && v.readyState < 2 && v.duration && v.currentTime < 0.1) { try { v.currentTime = Math.min(1.2, v.duration / 2); } catch {} }
    v._fundoT = setTimeout(tenta, 500);
  };
  v._fundoT = setTimeout(tenta, 0);
  v.requestVideoFrameCallback?.(() => { const c = caixa(); if (c && v.readyState >= 2) pintarFundoPrevia(c, v); });
}
document.addEventListener("load", marcarPrevia, true);
document.addEventListener("loadedmetadata", marcarPrevia, true);
for (const ev of ["loadeddata", "seeked"]) document.addEventListener(ev, (e) => {
  const v = e.target, caixa = v.closest?.(".thumb.inteira, .d-capa.inteira"); if (caixa && v.tagName === "VIDEO" && v.readyState >= 2) pintarFundoPrevia(caixa, v);
}, true);
function formatoEscolhaHtml(lista = FORMATOS_VIDEO, titulo = "Formato") {
  return `<div class="fmt-escolha" role="radiogroup" aria-label="${titulo}"><b>${titulo}</b><div class="fmt-ops">${lista.map(([v, nome], i) =>
    `<label class="fmt-op"><input type="radio" name="formato" value="${v}" ${i ? "" : "checked"} />${iconeFormato(v)}<span><b>${v}</b><small>${nome}</small></span></label>`).join("")}</div></div>`;
}

// Escolha do trilho (04/12/2026) ao criar o projeto: Com gravação × Animação (sem bruto). Só aqui: depois não muda.
// compacto = só os dois botões, sem a explicação (mini-caixa Começar)
function trilhoEscolhaHtml(compacto) {
  const op = (v, t, d, on) => `<label class="np-tr"><input type="radio" name="trilho" value="${v}" ${on ? "checked" : ""} /><span><b>${t}</b>${compacto ? "" : `<small>${d}</small>`}</span></label>`;
  return `<div class="np-trilho ${compacto ? "compacto" : ""}"><b>Tipo de vídeo</b><div class="np-trilhos">
    ${op("gravacao", "Com gravação", "Tem filmagem (brutos): passa pela Decupagem, corte de fala e silêncios.", true)}
    ${op("animacao", "Animação (sem bruto)", "Só motion, ilustração ou desenho: pula a Decupagem e começa pelo roteiro, a voz e o visual.")}
  </div></div>`;
}
// Mini-caixa de confirmação (sem título, sem explicação): só o nome da pasta, o trilho, o formato, começar.
function miniConfirmComecar(src, materialTexto) {
  let formatoPadrao = "9:16"; try { formatoPadrao = localStorage.getItem("editclau.formatoPadrao") || "9:16"; } catch {}
  const nome = src.split(/[\\/]/).filter(Boolean).pop();
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<form class="in mini-comecar">
    <div class="mc-topo">${ic("pasta")}<b>${esc(nome)}</b></div>
    <div class="mc-caminho" title="${esc(src)}">${esc(src)}</div>
    ${materialTexto ? `<div class="sub mc-material">${esc(materialTexto)}</div>` : ""}
    ${trilhoEscolhaHtml(true)}
    ${formatoEscolhaHtml()}
    <div class="mc-acoes">
      <div class="mc-bts">
        <button type="button" class="ghost" data-x>Cancelar</button>
        <button class="primary" type="submit">${rot("novo", "Começar")}</button>
      </div>
    </div>
    <div class="job" hidden></div>
  </form>`;
  document.body.appendChild(m);
  const f = $("form", m); f.formato.value = formatoPadrao;
  const sair = () => m.remove();
  m.onclick = (e) => { if (e.target.closest("[data-x]") || e.target === m) sair(); };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("button[type=submit]", f), job = $(".job", f);
    btn.disabled = true; job.hidden = false; job.textContent = "Começando…";
    try {
      try { localStorage.setItem("editclau.formatoPadrao", f.formato.value); } catch {}
      const r = await api("/api/importar/pasta", { method: "POST", body: { src, modo: "lugar", transformar: true, formato: f.formato.value, trilho: f.trilho.value } });
      sair(); toast("Projeto começado"); location.hash = "#/montagem/" + r.id;
    } catch (er) { job.textContent = "Erro: " + er.message; btn.disabled = false; }
  };
}

// vídeo importado: a versão nova vira a próxima prévia (a revisão continua na mesma pasta)
async function novaVersao(id, btn, done) {
  const old = btn.innerHTML; btn.disabled = true; btn.textContent = "Escolhendo…";
  try {
    const p = await escolherCaminho("video", "Escolher a versão nova do vídeo");
    if (p) { btn.textContent = "Importando…"; await api(`/api/projects/${id}/versao`, { method: "POST", body: { src: p } }); toast("Versão nova importada"); done && done(); }
  } catch (e) { toast("Erro: " + e.message); }
  btn.disabled = false; btn.innerHTML = old;
}

// + Novo projeto: cria a pasta com o esqueleto HyperFrames e abre a Montagem dele
async function novoProjetoModal() {
  let pastas = [];
  try { pastas = await api("/api/pastas"); } catch (e) { return toast(e.message); }
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<form class="in refform cc-form">
    <header class="ex-cab"><span class="ex-ic">${ic("novo")}</span><div><h3>Novo projeto</h3><p>Cria a pasta do vídeo e abre a Montagem.</p></div></header>
    <label class="cc-campo">Nome do vídeo<input name="nome" required placeholder="ex.: Campanha de lançamento — vídeo 1" /></label>
    ${trilhoEscolhaHtml()}
    ${formatoEscolhaHtml(FORMATOS_VIDEO, "Formato")}
    ${campoCaminho({ rotulo: "Salvar em", titulo: "Escolher a pasta onde salvar", input: 'name="pasta"' })}
    <div class="cc-fim" hidden>${ic("pasta")}<span>Vai ficar em</span><b id="np-onde"></b></div>
    <div class="job" hidden></div>
    <div class="row ex-acoes"><button type="button" class="ghost" data-x>Cancelar</button><button class="primary" type="submit">Criar e montar</button></div>
  </form>`;
  document.body.appendChild(m);
  const f = $("form", m);
  const onde = () => {
    const p = limparCaminho(f.pasta.value).replace(/[\\/]+$/, ""), n = f.nome.value.trim(), fim = $(".cc-fim", f);
    $("button[type=submit]", f).disabled = !p || !n;
    fim.hidden = !p || !n; fim.title = p + "\\" + n;
    $("#np-onde", m).textContent = p.split(/[\\/]/).pop() + " › " + n;
  };
  f.pasta.value = ultimoDestino(pastas); pintarCamposCaminho(m); onde(); f.nome.focus();
  f.oninput = onde;
  m.onclick = (e) => { if (e.target.closest("[data-x]") || e.target === m) m.remove(); };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const job = $(".job", f); job.hidden = false; job.textContent = "Criando…";
    try {
      const r = await api("/api/projects/novo", { method: "POST", body: { pasta: limparCaminho(f.pasta.value), nome: f.nome.value, formato: f.formato.value, trilho: f.trilho.value } });
      lembrarDestino(limparCaminho(f.pasta.value));
      m.remove(); toast("Projeto criado"); location.hash = "#/montagem/" + r.id;
    } catch (er) { job.textContent = "Erro: " + er.message; }
  };
}

// última atualização do EditClau (botão discreto ao lado do título da tela Projetos) e o histórico delas
const fmtCompleto = (iso) => new Date(iso).toLocaleString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(/^./, (c) => c.toUpperCase());
const fmtCurto = (iso) => { const d = new Date(iso), hoje = new Date(), ontem = new Date(Date.now() - 864e5), h = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === hoje.toDateString() ? "hoje, " + h : d.toDateString() === ontem.toDateString() ? "ontem, " + h : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " " + h; };
// Carimbo do que o editor já conferiu: tudo mais novo que isso conta no contador.
const ATU_VISTO = "editclau.atualizacoes.visto";
const atuVisto = () => { try { return +localStorage.getItem(ATU_VISTO) || 0; } catch { return 0; } };
const marcarAtuVisto = () => { try { localStorage.setItem(ATU_VISTO, String(Date.now())); } catch {} };
// Quantas novidades ainda não vistas: cada importação e cada mexida local contam uma.
function contarNovidades(r) {
  const visto = atuVisto();
  if (!visto) return (r.historico?.length ? 1 : 0) + (r.locais?.length ? 1 : 0); // primeira vez: só sinaliza
  return [...(r.historico || []), ...(r.locais || [])].filter((x) => Date.parse(x.em) > visto).length;
}
// faixa de consumo do Claude: quem já a tem ligada com versão velha recebe o aviso (ligar é em Configuração)
async function avisarMod() {
  if (/^#\/bem-vindo/.test(location.hash)) return; // durante a instalação o assistente já oferece o mod
  try { if ((await api("/api/instalacao")).pendente) return; } catch {}
  let r; try { r = await api("/api/config/mod"); } catch { return; }
  if (!r.disponivel || !r.configurado || r.atualizado || document.querySelector(".aviso-mod")) return;
  const chave = "editclau.mod.dispensado", estado = "atualizar-0.3";
  try { if (localStorage.getItem(chave) === estado) return; } catch {}
  const el = document.createElement("div"); el.className = "toast-acao aviso-mod";
  el.innerHTML = `<span class="et-ic">${ic("info")}</span><span class="et-msg">Há uma versão nova da faixa de consumo do Claude.</span><button data-a="i">Atualizar</button><button data-a="n" class="ghost">Agora não</button>`;
  el.querySelector("[data-a=n]").onclick = () => { try { localStorage.setItem(chave, estado); } catch {} el.remove(); };
  el.querySelector("[data-a=i]").onclick = async (ev) => {
    ev.target.disabled = true;
    try { await api("/api/config/mod", { method: "POST", body: {} }); el.remove(); toast("Faixa atualizada. Feche e abra o app do Claude."); }
    catch (e) { ev.target.disabled = false; toast("Não instalou: " + (e.message || e)); }
  };
  caixaAvisos().appendChild(el);
}
// botão "Atualizações" do rodapé da barra lateral: o número mostra quantas novidades ainda não foram vistas
async function mostrarUltimaAtualizacao() {
  let r; try { r = await api("/api/config/atualizacoes"); } catch { return; }
  const b = $("#lat-atu"), u = r.historico[0], loc = r.locais?.[0];
  if (!b) return;
  b.querySelector(".lat-n")?.remove();
  const maisNovo = [u, loc].filter(Boolean).sort((a, c) => Date.parse(c.em) - Date.parse(a.em))[0];
  if (!maisNovo) { b.title = "Atualizações do EditClau"; return; }
  const n = contarNovidades(r), deOndeVeio = maisNovo === loc ? "Alterado" : "Atualizado";
  b.title = `Atualizações · ${deOndeVeio} ${fmtCurto(maisNovo.em)}${n ? ` · ${n} novidade(s) ainda não vista(s)` : ""}`;
  if (n) b.insertAdjacentHTML("beforeend", `<i class="lat-n">${n}</i>`);
}
function atualizacoesModal(r) {
  const m = document.createElement("div"); m.className = "modal";
  const tecla = (e) => { if (e.key === "Escape") fechar(); };
  const fechar = () => { m.remove(); document.removeEventListener("keydown", tecla); };
  document.addEventListener("keydown", tecla);
  const itens = (l, max = 8) => `<ul class="atu-itens">${l.slice(0, max).map((x) => `<li>${esc(x)}</li>`).join("")}${l.length > max ? `<li class="mute">e mais ${l.length - max}</li>` : ""}</ul>`;
  const origem = (u) => [u.origem?.computador && "do PC " + u.origem.computador, u.editor && "perfil de " + u.editor, u.escopo === "equipe" && "programa limpo"].filter(Boolean).join(" · ");
  const bloco = (u, i) => `<div class="box atu-box${i ? " velha" : ""}">
      <div class="atu-cab"><b>${esc(fmtCompleto(u.em))}</b>${i === 0 ? `<span class="chip aplicada">atual</span>` : ""}</div>
      ${origem(u) ? `<div class="hint" style="margin:2px 0 0">${esc(origem(u))}${u.exportadoEm ? " · exportado " + esc(fmtCurto(u.exportadoEm)) : ""}</div>` : ""}
      ${u.reconstruida ? `<div class="hint" style="margin:2px 0 0" title="Atualização anterior ao histórico: data e arquivos vêm da cópia de segurança em backups/">Remontada pela cópia de segurança</div>` : ""}
      <div class="atu-meta">
        ${u.arquivos?.length ? `<span class="chip" title="${esc(u.arquivos.join("\n"))}">${u.arquivos.length} arquivo(s) do programa</span>` : ""}
        ${u.regras && u.regras !== "igual" && u.regras !== "não veio" ? `<span class="chip">regras do Claude</span>` : ""}
        ${u.banco && (u.banco.novos || u.banco.mudam) ? `<span class="chip">banco visual: ${u.banco.novos} novo(s), ${u.banco.mudam} mudam</span>` : ""}
        ${u.configuracao ? `<span class="chip">pastas e receitas</span>` : ""}
      </div>
      ${u.novidades?.length ? `<h4 class="cfg-h">Novidades</h4>${itens(u.novidades, i ? 4 : 10)}` : ""}
      ${u.regrasNovas?.length ? `<h4 class="cfg-h">Regras novas da equipe</h4>${itens(u.regrasNovas, i ? 3 : 6)}` : ""}
    </div>`;
  // Mexidas feitas aqui mesmo (o Claude alterando o código deste PC), agrupadas por sessão de trabalho.
  const visto = atuVisto();
  const blocoLocal = (u, i) => {
    const novo = visto && Date.parse(u.em) > visto;
    const mesmoDia = u.ateEm && new Date(u.em).toDateString() === new Date(u.ateEm).toDateString();
    return `<div class="box atu-box atu-local${i ? " velha" : ""}">
      <div class="atu-cab"><b>${esc(fmtCompleto(u.em))}</b>
        <span class="chip">feita aqui</span>${novo ? `<span class="chip pendente">nova</span>` : ""}</div>
      ${u.ateEm && u.ateEm !== u.em ? `<div class="hint" style="margin:2px 0 0">começou ${esc(mesmoDia ? fmtCurto(u.ateEm) : fmtCompleto(u.ateEm))}</div>` : ""}
      ${u.texto ? `<p class="atu-texto">${esc(u.texto)}</p>` : ""}
      ${u.itens?.length ? `<h4 class="cfg-h">O que mudou</h4>${itens(u.itens, i ? 4 : 12)}` : ""}
      <div class="atu-meta"><span class="chip" title="${esc(u.arquivos.join("\n"))}">${u.arquivos.length} arquivo(s) do programa</span></div>
      <details class="atu-arqs"><summary>Ver arquivos</summary>${itens(u.arquivos, 20)}</details>
    </div>`;
  };
  const locais = r.locais || [];
  m.innerHTML = `<div class="in refform atu-modal">
    <h3 style="margin:0">Atualizações do EditClau</h3>
    ${locais.length ? `<h4 class="cfg-h">Mudanças feitas neste PC (${locais.length})</h4>
      <p class="hint" style="margin:0 0 6px">Ainda não exportadas para os outros editores. Use <b>Configuração → Exportar</b> quando quiser levar.</p>
      ${locais.slice(0, 8).map(blocoLocal).join("")}` : ""}
    ${r.historico.length ? `<h4 class="cfg-h">Importadas de outro computador</h4>${r.historico.slice(0, 10).map(bloco).join("")}`
      : locais.length ? "" : `<p class="mute">Nenhuma atualização ainda.</p>`}
    <div class="row" style="justify-content:flex-end"><button type="button" class="ghost" data-x>Fechar</button></div>
  </div>`;
  m.onclick = (e) => { if (e.target === m || e.target.closest("[data-x]")) fechar(); };
  document.body.appendChild(m);
}

// Guia e ajuda › Como funciona (nasceu na Configuração em 04/12/2026): o panorama do que faz o EditClau funcionar, para o editor lembrar o que
// cada coisa faz. Saiu da aba "Skills" do Banco visual. Tudo vem dos próprios arquivos (/api/skills-ferramentas): SKILL.md,
// 1ª linha de cada regra e o comentário do topo de cada script. Os estilos salvos da Desenhista aparecem dentro da skill dela.
async function painelSkills(el) {
  if (!el || el.dataset.ok) return;
  let d; try { d = await api("/api/skills-ferramentas"); } catch (e) { el.textContent = "Não consegui ler a lista: " + e.message; return; }
  el.dataset.ok = "1"; el.className = "aj-como";
  // o caminho até o vídeo pronto (05/12/2026): cada papel, skill e ferramenta no passo em que trabalha.
  // Item: [nome, frase, tipo, origem, texto]. Texto do cartão: a skill, a regra ou o topo do script
  const TIPOS = { papel: "Papel", skill: "Skill", plugin: "Plugin", ferr: "Ferramenta", prog: "Programa", regra: "Regra", seu: "Seu" };
  const seuGosto = d.skills.find((x) => x.grupo === "perfil" && x.nome.startsWith("editor-"));
  const PASSOS = [
    ["planejar", "1. Planejar", "A visão do vídeo.", [["Diretor", "Formato, estilo, câmera e ritmo", "papel", "diretor"], ["Banco visual", "Seus estilos de edição", "seu", "banco-visual"], ["Seu gosto", "O que você prefere e sempre corrige", "seu", seuGosto?.nome || ""]]],
    ["preparar", "2. Preparar o material", "Do bruto ao que vai para a montagem.", [["Analista de referência", "Analisa vídeo e arte parada em 3 níveis: luz, textura, profundidade, câmera, composição e tipografia", "skill", "analista-de-referencia"], ["Assistir vídeo", "Baixa, tira quadros e transcreve um link", "skill", "assistir-video"],["Transcrição", "A fala em texto, com os tempos", "ferr", "assistir-video"], ["Decupagem", "Recorta cenas, tira erros e silêncios", "regra", "decupagem.md"]]],
    ["montar", "3. Montar", "O vídeo ganha forma.", [["Editor", "Corte, áudio, texto e qualidade", "papel", "editor-base"], ["HyperFrames", "Monta e renderiza o vídeo", "plugin", "hyperframes"], ["FFmpeg", "Cortes, conversões e áudio", "prog", "", "Corta, converte e mede vídeo e áudio. Roda neste PC."]]],
    ["imagem", "4. Imagem e movimento", "Animação, arte e efeitos na filmagem.", [["Motion designer", "Animação, curvas e transições", "papel", "motion"], ["Colorista", "Cor de takes, vídeos e imagens, só com pedido", "papel", "colorista"], ["Cor", "Mede e trata a cor pelo EffectCraft (o Lumetri dele)", "ferr", "cor.js"], ["Designer", "Capas, telas e artes", "papel", "designer"], ["Oficina", "Lê PSD e AI por dentro e entrega PSD com camadas", "ferr", "oficina.js"], ["Desenhista", "Desenho animado de história, em traço ou em 3D de papel", "skill", "desenhista"], ["Recorte", "Separa a pessoa do fundo", "ferr", "recorte.js"], ["Rastreio", "Prende elementos ao movimento", "ferr", "rastreio.js"], ["Rosto", "Segue o rosto", "ferr", "rosto.js"], ["Estabilizar", "Tira o tremido da filmagem", "ferr", "estabilizar.js"], ["Câmera lenta", "Câmera lenta suave", "ferr", "camera-lenta.js"], ["Câmera 3D", "Arte presa à cena", "ferr", "camera3d.js"], ["Efeitos", "Partículas, luz e 3D para o motion", "ferr", "efeito.js"]]],
    ["som", "5. Som", "Voz, trilha e ritmo.", [["Sonorizador", "Voz, trilha, efeitos e níveis", "papel", "sonorizador"], ["Mapa do vídeo", "Fala, cortes, batida e efeitos no tempo", "ferr", "mapa.js"], ["Batidas", "Mede o ritmo da trilha", "ferr", "batidas.js"], ["Separar voz", "Tira música e ruído da fala", "ferr", "separar-voz.js"]]],
    ["conferir", "6. Conferir", "Antes de entregar.", [["Quadros antes e depois", "Mostra o que a nota mudou; em animação, confere o trecho inteiro", "ferr", "quadros.js"], ["Qualidade", "Mede texto, margens, contraste e áudio", "ferr", "qualidade.js"], ["Gravação limpa", "Nada por cima da filmagem sem querer", "ferr", "limpeza.js"]]],
    ["entregar", "7. Entregar", "O vídeo pronto.", [["Prévia", "O MP4 para revisar e aprovar", "ferr", "previa.js"], ["Exportar", "MP4 final e faixas para qualquer programa de edição", "ferr", "exportar.js"]]]];
  const itens = [];
  const busca = (t) => (t || "").toLowerCase();
  const cartao = ([nome, frase, tipo, origem, texto]) => {
    const js = origem.endsWith(".js"), md = origem.endsWith(".md");
    const s = js ? d.scripts.find((x) => x.nome === origem) : md ? d.regras.find((x) => x.nome === origem) : d.skills.find((x) => x.nome === origem);
    const t = texto || (s && (js ? s.resumo : s.texto));
    if (!t) return ""; // não está neste PC: o cartão não aparece
    const skill = !js && !md && tipo !== "ferr" ? s : null;
    const n = itens.push({ ...(skill || {}), titulo: nome, resumo: skill?.resumo || "", texto: t, pasta: js ? origem : md ? "regras/" + origem : s?.pasta || "" }) - 1;
    return `<button type="button" class="sk-card" data-sk-ver="${n}" data-busca="${esc(busca([nome, frase, TIPOS[tipo], origem, skill?.resumo].join(" ")))}"><span class="sk-nome"><b>${esc(nome)}</b>${(tipo === "seu" || tipo === "papel" ? ["skill", tipo] : [tipo]).map((t) => `<span class="sk-tipo ${t}">${TIPOS[t]}</span>`).join("")}</span><small>${esc(frase)}</small>
      ${skill?.estilos?.length ? `<span class="chip">${skill.estilos.length} estilo${skill.estilos.length > 1 ? "s" : ""}</span>` : ""}</button>`;
  };
  let fechados = []; try { fechados = JSON.parse(localStorage.getItem("editclau.sk-fechados") || "[]"); } catch {}
  el.innerHTML = `<input type="search" class="sk-busca" placeholder="Buscar: som, legenda, desenho, rosto…" />` + PASSOS.map(([g, titulo, sub, lista]) => {
    const cartoes = lista.map(cartao).filter(Boolean);
    return cartoes.length ? `<details class="sk-bloco" data-g="${g}"${fechados.includes(g) ? "" : " open"}><summary class="sk-cab"><h3>${titulo}</h3><span class="n">${cartoes.length}</span><span class="hint">${sub}</span></summary><div class="sk-grade">${cartoes.join("")}</div></details>` : "";
  }).join("");
  const inp = $(".sk-busca", el);
  let buscando = false;
  inp.oninput = () => { const q = busca(inp.value).split(/\\s+/).filter(Boolean);
    buscando = true;
    el.querySelectorAll(".sk-card").forEach((it) => { it.hidden = q.length && !q.every((w) => it.dataset.busca.includes(w)); });
    el.querySelectorAll(".sk-bloco").forEach((b) => { b.hidden = ![...b.querySelectorAll(".sk-card")].some((it) => !it.hidden); b.open = q.length ? true : !fechados.includes(b.dataset.g); });
    setTimeout(() => { buscando = q.length > 0; }, 50); };
  // recolher e abrir fica lembrado; durante a busca os grupos abrem sozinhos
  el.querySelectorAll("details.sk-bloco").forEach((b) => b.addEventListener("toggle", () => {
    if (buscando) return;
    const f = [...el.querySelectorAll("details.sk-bloco:not([open])")].map((x) => x.dataset.g);
    fechados = f; try { localStorage.setItem("editclau.sk-fechados", JSON.stringify(f)); } catch {}
  }));
  const pedidoEstilo = pedidoEstiloSkill, url = urlBanco;
  el.onclick = (ev) => {
    const b = ev.target.closest("[data-sk-ver]"); if (!b) return;
    const x = itens[b.dataset.skVer];
    const est = x.estilos?.length ? `<h3 style="margin:14px 0 6px">Estilos salvos <span class="file">banco-visual/skills/${esc(x.nome)}/estilos/</span></h3><div class="bv-grid">${x.estilos.map((e, k) => `<article class="bv-card"><div class="bv-thumb">${e.previa ? `<img src="${url(e.previa)}?v=${e.v}" loading="lazy" alt=""/>` : `<div class="none">sem prévia</div>`}</div>
        <div class="bv-body"><div class="bv-top"><span class="code">${esc(e.codigo || e.id)}</span>${e.aprovado ? `<span class="chip feito">Aprovado</span>` : ""}</div><h3>${esc(e.nome)}</h3><p class="tom">${esc(e.tom || "")}</p>
        <div class="bv-acts">${e.md ? `<a href="${url(e.md)}" target="_blank"><button type="button">${rot("olho", "Ficha")}</button></a>` : ""}<button type="button" data-usar="${k}" title="Copia o pedido neste estilo">${rot("copiar", "Usar")}</button></div></div></article>`).join("")}</div>` : "";
    const ped = x.pedido ? `<div class="row" style="gap:8px;margin:0 0 10px"><button type="button" class="primary" data-ped>${rot("copiar", "Copiar pedido")}</button><span class="hint">${esc(x.pedido)}</span></div>` : "";
    const w = document.createElement("div"); w.className = "modal"; document.body.appendChild(w);
    w.innerHTML = `<div class="in" style="max-width:900px;max-height:86vh;overflow:auto"><h3 style="margin-top:0" data-ico="info">${esc(x.titulo || x.nome)}</h3>${x.pasta ? `<p class="file" style="margin:0 0 8px">${esc(x.pasta)}</p>` : ""}
      ${x.resumo ? `<p class="sub" style="margin:0 0 10px">${esc(x.resumo)}</p>` : ""}${ped}<div class="md">${md(x.texto || "")}</div>${est}
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button type="button" class="ghost" data-x>Fechar</button></div></div>`;
    w.addEventListener("click", (e2) => {
      if (e2.target.closest("[data-x]") || e2.target === w) return w.remove();
      if (e2.target.closest("[data-ped]")) return copyText(x.pedido, "Pedido copiado: cole na conversa do Claude");
      const u = e2.target.closest("[data-usar]"); if (u) copyText(pedidoEstilo(x, x.estilos[u.dataset.usar]), "Pedido com o estilo copiado: cole na conversa do Claude");
    });
  };
}
// Configuração: exportar um arquivo com pastas, nomes, ocultos, receitas e favoritos de áudio, e importar
// esse arquivo aqui ou em outro computador (com o EditClau, por aqui; sem ele, o kit usa o arquivo na instalação)
function configModal(done) {
  const m = document.createElement("div"); m.className = "modal"; let dados = null, mudou = false;
  const tecla = (e) => { if (e.key === "Escape") fechar(); };
  const fechar = () => { m.remove(); document.removeEventListener("keydown", tecla); if (mudou) done && done(); };
  document.addEventListener("keydown", tecla);
  // Configuração em abas (01/12/2026): janela maior, abas à esquerda (em cima, na tela estreita). A aba escolhida fica
  // lembrada neste navegador (localStorage cfg-aba).
  const ABAS_CFG = [["geral", "Geral", "Aparência e editor", "config"], ["atualizar", "Atualizações", "Programa, ferramentas e GitHub", "atualizar"], ["perfil", "Perfil", "Perfil e outro PC: exportar, instalador e importar", "pessoa"], ["mods", "Mods do chat", "Faixa acima do chat", "chat"], ["manutencao", "Manutenção", "Cache e desinstalar", "chave"]];
  m.innerHTML = `<div class="in refform cfg-modal">
    <div class="cfg-topo"><h3 style="margin:0">Configuração</h3><button type="button" class="ghost ico" data-x title="Fechar (Esc)">${ic("fechar")}</button></div>
    <div class="cfg-corpo">
    <nav class="abas cfg-abas" role="tablist">${ABAS_CFG.map(([id, t, s, icone]) => `<button type="button" role="tab" data-aba-btn="${id}" title="${s}" aria-label="${t}">${ic(icone)}<b>${t}</b></button>`).join("")}</nav>
    <div class="cfg-conteudo">
    <section data-aba="geral">
    <div class="box cfg-box"><h3>Aparência</h3>
      <div class="tema-op" id="cfg-tema">${TEMAS.map(([v, l]) => `<button type="button" data-tema="${v}"><i data-t="${v}"></i>${l}</button>`).join("")}</div>
      </div>
    <div class="box cfg-box"><h3>Pedidos ao Claude</h3>
      <p class="hint" style="margin:0 0 8px">Para onde vão os botões de revisão, montagem, decupagem e os outros pedidos do EditClau.</p>
      <div class="tema-op" id="cfg-destino"><button type="button" data-destino="app" title="Abre o app do Claude, na conversa da pasta do projeto">${ic("claude")}App do Claude</button><button type="button" data-destino="chat" title="Abre o chat aqui do EditClau, na conversa da pasta do projeto, e já envia o pedido">${ic("chat")}Chat do EditClau</button></div>
      <div class="hint" id="cfg-destino-info" style="margin:6px 0 0"></div></div>
    <div class="box cfg-box"><h3>Editor deste PC</h3>
      <p class="hint" style="margin:0 0 8px" title="O que é pessoal fica na skill editor-<nome> e na seção &quot;Editor deste PC&quot; do CLAUDE.md. Editor novo: a skill nasce vazia e aprende com as revisões.">Tudo o que o EditClau aprende (gosto, lições, banco visual, marcas) fica no perfil deste editor.</p>
      <div class="dois" style="grid-template-columns:1fr auto"><label>Nome<input id="cfg-editor" placeholder="ex.: Ana" /></label><button type="button" id="cfg-editor-salvar">Salvar</button></div>
      <div class="hint" id="cfg-editor-info" style="margin:4px 0 0"></div></div>
    </section>
    <section data-aba="mods" hidden>
    <div class="box cfg-box" data-faixa hidden><h3>Faixa acima do chat</h3>
      <div class="sw-card"><label class="sw-linha" title="Também desliga a barra de progresso, se houver neste PC. Só mexe no settings.json do Claude, com cópia de segurança.">
        <span class="sw-txt"><b>Faixa de consumo · só no Claude Code</b><small>Acima do chat: o nome da sessão, o contexto e os limites de 5h e 7d. Vale depois de fechar e abrir o app do Claude.</small></span>
        <input type="checkbox" id="cfg-faixa" class="sw" role="switch" aria-label="Faixa de consumo do Claude" /></label></div></div>
    </section>
    <section data-aba="atualizar" hidden>
    <div class="box cfg-box"><h3>Atualizar aplicativo</h3>
      <div id="cfg-gh" class="hint" style="margin:0">Conferindo a versão no GitHub…</div></div>
    <div class="box cfg-box" id="cfg-modelos" hidden><h3></h3>
      <p class="hint" style="margin:0 0 8px"></p>
      <button type="button" class="btn" id="cfg-modelos-remover">${ic("lixo")}<span>Remover</span></button></div>
    </section>
    <section data-aba="perfil" hidden>
    <div class="box cfg-box"><h3>Exportar daqui</h3>
      <div class="cfg-exp">
        <div><b>Meu perfil</b><span title="Skill pessoal (gosto e lições), a seção &quot;Editor deste PC&quot;, banco visual, marcas, receitas e extensões pessoais.">Leva só o que é seu: estilos, lições, banco visual, marcas e receitas.</span>
          <div style="display:flex;gap:6px"><button type="button" class="btn primary" data-exportar="perfil" title="Pergunta onde salvar o arquivo">${ic("exportar")}<span>Meu perfil</span></button><button type="button" class="btn ghost" data-nuvem="perfil" title="Salvar na nuvem: pergunta onde salvar, começando na pasta do Google Drive (se ele estiver instalado), e abre o Drive">${ic("nuvem")}</button></div></div>
        <div><b>Instalador para um PC novo</b><span title="Um .zip com o &quot;Instalar EditClau.cmd&quot;, o programa limpo desta versão (sem nada de nenhum editor) e, se marcar, as ferramentas portáteis deste PC (Node, FFmpeg, Git, Python, Chrome do HyperFrames, modelo de transcrição), que entram sem administrador. No PC novo: descompactar, dois cliques no .cmd (usa o que o PC tem, senão o portátil do kit; copia o programa, cria os atalhos) e o EditClau abre com os passos de boas-vindas. Num PC que já tem o EditClau, atualiza sem mexer em projetos, pastas e perfil.">Para quem vai começar. Descompactar, dois cliques em <i>Instalar EditClau</i> e seguir os passos no navegador.</span>
          <div style="display:flex;gap:6px"><button type="button" class="btn" data-instalador title="Pergunta onde salvar o .zip">${ic("exportar")}<span>Gerar instalador</span></button></div></div>
      </div>
    </div>
    <div class="box cfg-box"><h3>Importar de outro computador</h3>
      <p class="hint" style="margin:0 0 8px">Junta com o que há aqui: o que é mais novo neste PC continua e as lições dos dois se somam. O que for trocado ganha cópia de segurança.</p>
      <label class="btn" style="align-self:flex-start">${ic("importar")}<span>Escolher arquivo…</span><input type="file" id="cfg-arq" accept=".json,application/json" hidden /></label>
      <div id="cfg-prev"></div></div>
    </section>
    <section data-aba="manutencao" hidden>
    <div class="box cfg-box" id="cfg-pc" hidden></div>
    <div class="box cfg-box"><h3>Cache e temporários</h3>
      <p class="hint" style="margin:0 0 8px" title="Nada aqui mexe em projeto ativo nem nas faixas da Entrega.">Cache, cópias antigas e sobras que só pesam no disco. Marque o que limpar. Projetos ativos e Entregas não entram.</p>
      <div id="cfg-cache-info" class="hint" style="margin:0 0 8px">Calculando…</div>
      <div id="cfg-cache-lista" class="cfg-limpa"></div>
      <button type="button" class="btn" id="cfg-cache-limpar" disabled>${ic("lixo")}<span>Limpar selecionados</span></button></div>
    <div class="box cfg-box"><h3>Desinstalar</h3>
      <p class="hint" style="margin:0 0 8px">Tira o EditClau deste PC: programa, ferramentas portáteis, atalhos, o que ele pôs no Claude e no Premiere, e os caches. Seus projetos, entregas e pastas de áudio <b>não</b> são apagados. Você escolhe o que sai e confirma antes.</p>
      <button type="button" class="btn perigo-btn" data-desinstalar>${ic("lixo")}<span>Desinstalar o EditClau…</span></button></div>
    </section>
    <div class="job" hidden></div>
    </div></div>
  </div>`;
  document.body.appendChild(m);
  // abas: mostra uma seção por vez e lembra a última
  const abrirAba = (id) => {
    if (!ABAS_CFG.some((a) => a[0] === id)) id = "geral";
    m.querySelectorAll("[data-aba]").forEach((s) => { s.hidden = s.dataset.aba !== id; });
    m.querySelectorAll("[data-aba-btn]").forEach((b) => { const on = b.dataset.abaBtn === id; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
    $(".cfg-conteudo", m).scrollTop = 0;
    try { localStorage.setItem("cfg-aba", id); } catch {}
  };
  m.querySelector(".cfg-abas").onclick = (e) => { const b = e.target.closest("[data-aba-btn]"); if (b) abrirAba(b.dataset.abaBtn); };
  { let ult = "geral"; try { ult = localStorage.getItem("cfg-aba") || "geral"; } catch {} abrirAba(ABAS_CFG.some(([id]) => id === ult) ? ult : "geral"); }
  const job = $(".job", m);
  // cache e temporários: cada item com o tamanho e uma caixa; os que voltam sozinhos vêm marcados, a lixeira (sem volta) não
  const limpa = { itens: [] };
  const somaSel = () => limpa.itens.filter((i) => $(`#cfg-lp-${i.id}`, m)?.checked).reduce((t, i) => t + i.tamanho, 0);
  const pintarBotao = () => { const b = $("#cfg-cache-limpar", m), t = somaSel(); b.disabled = !t; b.querySelector("span").textContent = t ? `Limpar selecionados (${fmtBytes(t)})` : "Limpar selecionados"; };
  async function carregarLimpeza(msg) {
    const info = $("#cfg-cache-info", m), lst = $("#cfg-cache-lista", m);
    info.textContent = msg || "Calculando…"; lst.innerHTML = "";
    try {
      const r = await api("/api/config/cache"); limpa.itens = r.itens || [];
      if (!msg) info.textContent = limpa.itens.length ? `${fmtBytes(r.totalTudo || r.total)} no total.` : "Nada para limpar agora.";
      lst.innerHTML = limpa.itens.map((i) => `<label class="cfg-lp ${i.seguro ? "" : "perigo"}" title="${esc(i.descricao || "")}${i.projetos?.length ? "\n\n" + esc(i.projetos.join("\n")) : ""}"><input type="checkbox" id="cfg-lp-${i.id}" ${i.seguro ? "checked" : ""} /><span><b>${esc(i.nome)}</b><small>${esc(i.descricao || "")}</small></span><em>${fmtBytes(i.tamanho)}</em></label>`).join("");
      lst.onchange = pintarBotao; pintarBotao();
    } catch (e) { info.textContent = "Erro: " + e.message; }
  }
  carregarLimpeza();
  api("/api/este-pc").then((pc) => { const cx = $("#cfg-pc", m); cx.innerHTML = estePcHtml(pc); cx.hidden = !cx.innerHTML; }).catch(() => {});
  // modelos de transcrição que o EditClau não usa mais (só aparece quando há algum)
  { const cx = $("#cfg-modelos", m);
    const carregar = async () => {
      const { itens = [] } = await api("/api/config/modelos");
      cx.hidden = !itens.length; if (!itens.length) return;
      const total = itens.reduce((t, i) => t + i.bytes, 0), nomes = itens.map((i) => `${i.nome} (${fmtBytes(i.bytes)})`);
      cx.querySelector("h3").textContent = "Arquivos sem uso: " + fmtBytes(total);
      cx.querySelector("p").textContent = `${nomes.join(", ")}. O EditClau usa só o Medium e não precisa destes. Se outro programa deste PC usar algum, ele baixa de novo.`;
      $("#cfg-modelos-remover", m).onclick = async () => {
        if (!await confirmar(`Apagar de vez ${nomes.join(", ")}?

Não vai para a Lixeira.`)) return;
        try { const r = await api("/api/config/modelos", { method: "POST", body: {} }); toast(r.falhas?.length ? "Não saiu (em uso): " + r.falhas.join(", ") : `${fmtBytes(r.liberado)} liberados`); await carregar(); }
        catch (e) { toast("Erro: " + e.message); }
      };
    };
    carregar().catch(() => {});
  }
  $("#cfg-cache-limpar", m).onclick = async (e) => {
    const btn = e.currentTarget, ids = limpa.itens.filter((i) => $(`#cfg-lp-${i.id}`, m)?.checked).map((i) => i.id);
    if (!ids.length) return;
    const lx = limpa.itens.find((i) => i.id === "lixeira" && ids.includes(i.id));
    if (lx && !await confirmar(`Apagar de vez ${lx.projetos?.length || ""} projeto(s) da lixeira do EditClau (${fmtBytes(lx.tamanho)})?\n\n${(lx.projetos || []).join("\n")}\n\nNão tem volta: não dá para restaurar depois.`)) return;
    btn.disabled = true; btn.querySelector("span").textContent = "Limpando…";
    try {
      const r = await api("/api/config/cache", { method: "POST", body: { itens: ids } });
      await carregarLimpeza(`Limpo: ${fmtBytes(r.liberado)} liberados.${r.falhas?.length ? " Não saiu (arquivo em uso): " + r.falhas.slice(0, 3).join(", ") : ""}`);
    } catch (e2) { toast("Erro: " + e2.message); pintarBotao(); }
  };
  // programa (código do EditClau): o que muda, aviso se o daqui é mais novo, trava de antivírus
  const lista = (l) => l.slice(0, 6).map((x) => `<code>${esc(x)}</code>`).join(", ") + (l.length > 6 ? ` e mais ${l.length - 6}` : "");
  // depois de trocar o programa: espera o servidor reiniciar e recarrega a página com a versão nova
  const esperarReinicio = async () => {
    await new Promise((ok) => setTimeout(ok, 1500));
    for (let i = 0; i < 40; i++) {
      try { const r = await fetch("/api/banco", { cache: "no-store" }); if (r.ok) return location.reload(); } catch {}
      await new Promise((ok) => setTimeout(ok, 500));
    }
    job.hidden = false; job.textContent = "O EditClau não voltou sozinho: religue pelo atalho \"EditClau (servidor)\" (ou Parar EditClau.vbs e o atalho).";
  };
  // aparência: paleta e cantos (só neste navegador)
  const marcaTema = () => { const t = temaAtual(); m.querySelectorAll("#cfg-tema [data-tema]").forEach((b) => b.classList.toggle("on", b.dataset.tema === t.tema)); };
  m.querySelector("#cfg-tema").onclick = (e) => { const b = e.target.closest("[data-tema]"); if (b) { aplicarTema({ tema: b.dataset.tema }); marcaTema(); } };
  { const cx = m.querySelector("[data-faixa]"), sw = m.querySelector("#cfg-faixa");
    api("/api/config/mod").then((r) => { cx.hidden = !r.disponivel; sw.checked = !!r.configurado; }).catch(() => {});
    sw.onchange = async () => {
      const ligar = sw.checked; sw.disabled = true;
      try { await api("/api/config/mod", ligar ? { method: "POST", body: {} } : { method: "DELETE" }); toast(`Faixa ${ligar ? "ligada" : "desligada"}. Feche e abra o app do Claude.`); }
      catch (e) { sw.checked = !ligar; toast("Não deu: " + (e.message || e)); }
      sw.disabled = false;
    };
  }
  marcaTema();
  // atualizar pelo GitHub: confere a versão, mostra o que vem e aplica (o servidor reinicia sozinho se o programa mudar)
  const gh = $("#cfg-gh", m);
  const dataGh = (s) => (s ? fmtDate(Date.parse(s)) : "?");
  let ghTimer = 0;
  // último perfil trazido e histórico (05/12/2026), dentro do quadro Atualizar aplicativo
  let histPerfil = "", histLista = "";
  const pintarHist = () => { const p = gh.querySelector("[data-ult-perfil]"), h = gh.querySelector("[data-hist]"); if (p) p.innerHTML = histPerfil; if (h) h.innerHTML = histLista; };
  api("/api/config/atualizacoes").then((a) => {
    const quando = (d) => (d ? esc(fmtDate(Date.parse(d))) : "?");
    const hist = a.historico || [], perfil = hist.find((x) => x.escopo === "perfil");
    const de = (x) => (x.reconstruida ? "Atualização (sem registro de origem)" : x.origem?.computador === "GitHub" ? "GitHub" : (x.escopo === "perfil" ? "Perfil de " : "Programa de ") + esc(x.origem?.computador || "outro computador"));
    histPerfil = perfil ? `Último perfil: trazido de <b>${esc(perfil.origem?.computador || "outro computador")}</b> em ${quando(perfil.em)}${perfil.exportadoEm ? ` (exportado lá em ${quando(perfil.exportadoEm)})` : ""}.` : "Último perfil: nenhum importado neste PC.";
    histLista = hist.length ? `<details class="sw-det"><summary>Ver histórico</summary><ul>${hist.slice(0, 8).map((x) => `<li>${quando(x.em)} · ${de(x)}</li>`).join("")}</ul></details>` : "";
    pintarHist();
  }).catch(() => {});
  const pintarGh = (r) => {
    if (!document.body.contains(gh)) return;
    // andamento: barra com porcentagem logo abaixo do botão (o resto da caixa continua na tela)
    if (r.estado === "rodando") {
      if (r.repo && !gh.querySelector("[data-gh-linha]")) pintarGh({ ...r, estado: "parado" }); // reabriu no meio: desenha a caixa antes
      let box = gh.querySelector(".gh-prog");
      if (!box) {
        box = document.createElement("div"); box.className = "gh-prog";
        box.innerHTML = `<div class="gh-barra"><i></i></div><p class="hint"><b></b> <span></span></p>`;
        const linha = gh.querySelector("[data-gh-linha]");
        if (linha) linha.after(box); else gh.replaceChildren(box);
      }
      gh.querySelectorAll("button").forEach((b) => { b.disabled = true; });
      const pct = Math.max(1, Math.min(100, Math.round(r.pct || 0)));
      box.querySelector("i").style.width = pct + "%";
      box.querySelector("b").textContent = pct + "%";
      box.querySelector("span").textContent = r.etapa || "Atualizando…";
      clearTimeout(ghTimer);
      ghTimer = setTimeout(() => api("/api/config/github?estado=1").then((n) => (["rodando", "reiniciando"].includes(n.estado) ? pintarGh(n) : carregarGh())).catch(() => pintarGh({ ...r, repo: undefined })), 700);
      return;
    }
    if (r.estado === "reiniciando") { gh.innerHTML = `<p class="hint" style="margin:0">Programa atualizado (${(r.resultado?.arquivos || []).length} arquivo(s)${r.resultado?.removidos?.length ? `, ${r.resultado.removidos.length} removido(s)` : ""}). Reiniciando o EditClau…</p>`; return esperarReinicio(); }
    if (r.semRepo || r.repo === "") {
      gh.innerHTML = `<p class="hint" style="margin:0 0 8px">Cole o link do GitHub de onde este EditClau se atualiza.</p>
        <div class="dois" style="grid-template-columns:1fr auto"><input id="cfg-gh-url" placeholder="https://github.com/dono/editclau" /><button type="button" id="cfg-gh-salvar">Salvar</button></div>`;
      $("#cfg-gh-salvar", m).onclick = async () => {
        try { await api("/api/config/github", { method: "POST", body: { repositorio: $("#cfg-gh-url", m).value } }); carregarGh(true); } catch (e) { toast("Erro: " + e.message); }
      };
      return;
    }
    const local = r.local?.sha ? `Versão daqui: <b>${esc(dataGh(r.local.data))}</b>.` : "Versão daqui: ainda não atualizada pelo GitHub.";
    let corpo = "";
    if (r.estado === "erro") corpo = avisoUi("erro", "A atualização parou", `${esc(r.erro)}. Nada mudou no programa daqui.`);
    else if (r.estado === "pronto") {
      const f = r.resultado?.ferramentas;
      corpo = `<p class="hint" style="margin:0 0 6px">${ic("ok")} Pronto. ${r.resultado?.regras && r.resultado.regras !== "igual" ? "As regras do Claude também foram atualizadas. " : ""}${f?.feitas?.length ? "Baixadas: " + esc(f.feitas.join(", ")) + "." : ""}</p>
        ${f?.falhas?.length ? avisoUi("erro", "Não deu para baixar: " + f.falhas.map(esc).join("; "), "Tente de novo mais tarde, ou use <i>Resolver com o Claude</i> na tela de boas-vindas.") : ""}`;
    }
    else if (r.estado === "confirmar") { gh.__conflitos = r.resultado?.conflitos || []; corpo = avisoUi("", `Conflito em ${gh.__conflitos.length} arquivo(s)`, `Mudaram aqui e também no GitHub: ${gh.__conflitos.slice(0, 8).map(esc).join(", ")}${gh.__conflitos.length > 8 ? "…" : ""}. Para juntar as duas versões sem perder nada, use <b>Juntar com o Claude</b>.`) + avisoPorCima(); }
    if (r.erroVerif) corpo += avisoUi("erro", "Não deu para conferir o GitHub", esc(r.erroVerif));
    const novo = !r.erroVerif && !r.atual;
    const faltam = (r.ferramentas || []).filter((f) => !f.tem), mbFaltam = faltam.reduce((s, f) => s + f.mb, 0);
    m.querySelector('[data-aba-btn="atualizar"]')?.classList.toggle("tem", novo || faltam.length > 0); // bolinha: tem versão nova ou ferramenta faltando
    gh.innerHTML = `<p class="hint" style="margin:0 0 6px">${local} ${r.erroVerif ? "" : r.atual ? "Está na versão mais nova." : `Versão no GitHub: <b>${esc(dataGh(r.data))}</b>${r.mensagem ? ` (${esc(r.mensagem)})` : ""}.`}</p>
      ${r.local?.mensagem ? `<p class="hint" style="margin:0 0 6px">Veio nesta versão: ${esc(r.local.mensagem)}.</p>` : ""}
      <p class="hint" data-ult-perfil style="margin:0 0 6px"></p>
      ${novo && (r.novidades || []).length ? `<details class="sw-det" open><summary>O que muda (${r.novidades.length})</summary><ul>${r.novidades.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></details>` : ""}
      ${(r.ferramentas || []).length ? `<p class="hint" style="margin:4px 0 6px">Ferramentas: ${faltam.length ? `faltam <b>${faltam.length}</b> (~${mbFaltam} MB), baixadas junto ao atualizar.` : "todas neste PC."}</p>
        <details class="sw-det"><summary>Ver ferramentas</summary><ul>${r.ferramentas.map((f) => `<li>${ic(f.tem ? "ok" : "x")} <b>${esc(f.nome)}</b> (~${f.mb} MB): ${esc(f.para || "")}</li>`).join("")}</ul></details>` : ""}
      <div data-hist></div>
      ${corpo}
      <div data-gh-linha style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">
        ${r.estado === "confirmar" ? `<button type="button" class="btn primary" data-gh-juntar>${rot("claude", "Juntar com o Claude")}</button><button type="button" class="btn ghost perigo-btn" data-gh-porcima>Gravar por cima…</button>`
          : novo ? `<button type="button" class="btn primary" data-gh-ir>${ic("importar")}<span>Atualizar agora${faltam.length ? ` (+ ${faltam.length} ferramenta${faltam.length > 1 ? "s" : ""})` : ""}</span></button>`
          : faltam.length ? `<button type="button" class="btn primary" data-gh-ferr>${ic("importar")}<span>Baixar o que falta (~${mbFaltam} MB)</span></button>` : ""}
        <button type="button" class="btn ghost" data-gh-conferir title="Confere de novo no GitHub">Conferir de novo</button></div>
      <p class="hint" style="margin:6px 0 0">Traz o programa, as regras gerais e as ferramentas que faltam (portáteis, sem administrador). Projetos, pastas e o seu perfil (gosto, banco visual, marcas) não mudam.</p>
      ${htmlPublicar(r.publicar, r)}`;
    pintarHist();
    if (r.publicar?.estado === "rodando") acompanharPub();
  };
  // Publicar no GitHub (01/12/2026): manda as mudanças deste PC para o GitHub (os outros PCs pegam no Atualizar)
  const htmlPublicar = (p, r) => {
    if (!p || !r.repo) return "";
    const res = p.estado === "rodando" ? `<div class="gh-barra" style="margin-top:6px"><i style="width:60%"></i></div><p class="hint" style="margin:6px 0 0">Publicando (conferindo nomes, marcas e e-mails; no primeiro envio deste PC abre o login do GitHub no navegador)…</p>`
      : p.estado === "pronto" ? `<p class="hint" style="margin:6px 0 0">${ic("ok")} ${esc((p.saida.match(/✔ Enviado[^\n]*|Nada novo para enviar\.[^\n]*/) || ["Publicado."])[0].replace(/^✔\s*/, ""))}</p>`
      : p.estado === "reiniciando" ? `<p class="hint" style="margin:6px 0 0">${ic("ok")} Publicado. Vieram também mudanças do outro PC: reiniciando o EditClau…</p>`
      : p.estado === "erro" ? avisoUi("erro", "Não deu certo", `<span style="white-space:pre-wrap">${esc(p.erro || "falhou")}</span>`) : "";
    if (!p.ligado) return `<h4 class="cfg-h" style="margin-top:12px">Publicar deste PC</h4>
      <p class="hint" style="margin:0 0 6px">Para mexer no EditClau aqui e mandar para o GitHub, ligue esta pasta ao GitHub uma vez (precisa de uma atualização feita antes${r.local?.sha ? ": ok" : ": clique em Atualizar"}).</p>
      <button type="button" class="btn ghost" data-gh-ligar ${r.local?.sha && p.estado !== "rodando" ? "" : "disabled"}>Ligar ao GitHub</button>${res}`;
    return `<h4 class="cfg-h" style="margin-top:12px">Publicar no GitHub</h4>
      <p class="hint" style="margin:0 0 6px">${p.mudancas ? `<b>${p.mudancas}</b> arquivo(s) mudaram aqui desde o último envio.` : p.mudancas === 0 ? "Nada mudou no programa daqui desde o último envio." : ""} Antes de enviar, traz o que o outro PC publicou e confere nomes, marcas e e-mails. A descrição do que mudou sai sozinha.</p>
      <div style="display:flex;gap:6px;margin-top:6px"><button type="button" class="btn" data-gh-pub ${p.estado === "rodando" ? "disabled" : ""}>${ic("exportar")}<span>Publicar no GitHub</span></button></div>${res}`;
  };
  let pubTimer = 0;
  const acompanharPub = () => {
    clearTimeout(pubTimer);
    pubTimer = setTimeout(async () => {
      if (!document.body.contains(gh)) return;
      let p; try { p = await api("/api/config/github?pub=1"); } catch { return acompanharPub(); }
      if (p.estado === "rodando") return acompanharPub();
      if (p.estado === "reiniciando") { carregarGh(); return esperarReinicio(); }
      await carregarGh(true);
    }, 1500);
  };
  const carregarGh = (forcar) => api("/api/config/github" + (forcar ? "?forcar=1" : "")).then(pintarGh).catch((e) => { gh.textContent = "Erro: " + e.message; });
  gh.onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-gh-conferir")) { gh.textContent = "Conferindo…"; return carregarGh(true); }
    if (b.hasAttribute("data-gh-pub") || b.hasAttribute("data-gh-ligar")) {
      const corpo = b.hasAttribute("data-gh-ligar") ? { ligar: true } : { publicar: true };
      try { await api("/api/config/github", { method: "POST", body: corpo }); b.disabled = true; b.insertAdjacentHTML("afterend", `<span class="hint" style="margin-left:8px">${corpo.ligar ? "Ligando…" : "Publicando…"}</span>`); acompanharPub(); }
      catch (er) { toast("Erro: " + er.message); }
      return;
    }
    if (b.hasAttribute("data-gh-juntar")) return juntarComClaude();
    if (b.hasAttribute("data-gh-porcima")) {
      if (!(await confirmarPorCima(gh.__conflitos || []))) return;
      b.setAttribute("data-gh-ir", "1");
    }
    if (b.hasAttribute("data-gh-ir") || b.hasAttribute("data-gh-ferr")) {
      try { await api("/api/config/github", { method: "POST", body: b.hasAttribute("data-gh-ferr") ? { soFerramentas: true } : { confirmar: b.dataset.ghIr === "1" } }); mudou = true; pintarGh({ estado: "rodando", etapa: "Começando", pct: 1 }); }
      catch (er) { toast("Erro: " + er.message); }
    }
  };
  carregarGh();
  // pedidos ao Claude: app do Claude ou chat do EditClau
  { const bt = m.querySelector("#cfg-destino"), info = m.querySelector("#cfg-destino-info");
    const marca = (d, chat) => { bt.querySelectorAll("[data-destino]").forEach((b) => b.classList.toggle("on", b.dataset.destino === d)); info.textContent = d === "chat" ? "Os botões abrem o chat do EditClau na pasta do projeto e já mandam o pedido. O Claude pede permissão para rodar comandos, como no chat." : "Os botões abrem o app do Claude, na conversa da pasta do projeto."; if (chat === false) info.textContent += " (O Claude Code não foi encontrado neste PC: o chat ainda não funciona.)"; };
    api("/api/chat/destino").then((r) => marca(r.destino, r.chat)).catch(() => { info.textContent = "Não consegui ler a preferência."; });
    bt.onclick = async (e) => { const b = e.target.closest("[data-destino]"); if (!b) return; try { const r = await api("/api/chat/destino", { method: "POST", body: { destino: b.dataset.destino } }); marca(r.destino, r.chat); toast(r.destino === "chat" ? "Pedidos agora abrem no chat do EditClau" : "Pedidos agora abrem no app do Claude"); } catch (er) { toast("Erro: " + er.message); } };
  }
  // editor deste PC
  const infoEditor = (ed) => { $("#cfg-editor", m).value = ed.nome || ""; $("#cfg-editor-info", m).innerHTML = ed.nome ? `Skill pessoal: <code>${esc(ed.skill)}</code>${ed.skillExiste === false ? " (ainda não existe: salve para criar)" : ""}${ed.criouSkill ? " — criada agora, vazia; ela aprende com as revisões" : ""}${ed.juncao ? ` — a skill <code>${esc(ed.juncao.de)}</code> foi ${ed.juncao.acao === "mesclada" ? "mesclada nesta (" + (ed.juncao.licoesTrazidas || 0) + " lição(ões) trazida(s); a antiga foi arquivada em ~/.claude/skills-arquivadas)" : "renomeada, sem criar outra"}` : ""}.` : "Nenhum editor definido neste PC: diga o nome para separar o que é pessoal."; };
  api("/api/config/editor").then(infoEditor).catch(() => {});
  m.querySelector("#cfg-editor-salvar").onclick = async () => {
    try { const r = await api("/api/config/editor", { method: "POST", body: { nome: $("#cfg-editor", m).value } }); infoEditor(r); toast("Editor deste PC: " + r.nome); }
    catch (er) { job.hidden = false; job.textContent = "Erro: " + er.message; }
  };
  // a caixa "Levar também as pastas" é lida na hora de exportar (data-exportar)
  const planoHTML = (r) => {
    const antigo = r.programaIgnorado ? `<p class="hint" style="margin:8px 0">O programa e as regras da equipe que estão neste arquivo (exportado por uma versão anterior) são ignorados: vêm pelo GitHub, em <i>Atualizações</i>.</p>` : "";
    const p = r.perfil; if (!p) return antigo;
    const rc = p.receitas, pi = p.porItem || {};
    const arqs = (titulo, l) => l.length ? `<div class="pi-grupo"><b>${l.length}</b> ${titulo}<ul>${l.slice(0, 80).map((x) => `<li>${esc(x)}</li>`).join("")}${l.length > 80 ? `<li class="hint">e mais ${l.length - 80}…</li>` : ""}</ul></div>` : "";
    // um cartão por item: a linha toda liga e desliga; o que muda aparece em etiquetas e os arquivos ficam atrás de "Ver arquivos"
    let tot = 0, qtd = 0;
    const linhas = ITENS_DO_PERFIL.map(([k, t, desc]) => {
      const x = k === "receitas" ? { novos: rc.novas, atualizam: rc.atualizadas, somam: [], ficam: rc.ficam.map((n) => "receita " + n) } : (pi[k] || { novos: [], atualizam: [], somam: [], ficam: [] });
      const muda = x.novos.length + x.atualizam.length + x.somam.length;
      const chips = muda ? [x.novos.length && `<span class="pi-chip novo">${x.novos.length} novo${x.novos.length > 1 ? "s" : ""}</span>`, x.atualizam.length && `<span class="pi-chip troca">${x.atualizam.length} ${x.atualizam.length > 1 ? "trocam" : "troca"}</span>`, x.somam.length && `<span class="pi-chip soma">${x.somam.length} ${x.somam.length > 1 ? "somam" : "soma"}</span>`].filter(Boolean).join("")
        : `<span class="pi-chip nada">${x.ficam.length ? "já está atualizado aqui" : "nada a mudar"}</span>`;
      const det = arqs("arquivo(s) novo(s)", x.novos) + arqs("trocam por uma versão mais nova", x.atualizam) + arqs("lições dos dois lados que se somam", x.somam) + arqs("mais novo(s) aqui (continuam como estão)", x.ficam);
      tot += muda; if (muda) qtd++;
      return `<label class="pb${muda ? "" : " off"}"><input type="checkbox" class="pb-in" data-aplicar-item="${k}" ${muda ? "checked" : "disabled"} />
          <span class="pb-topo"><i class="pb-ico">${ICONE_ITEM[k] || "•"}</i><i class="pb-ok" aria-hidden="true"></i></span>
          <b>${t}</b><span class="pi-chips">${chips}</span>
          ${det ? `<button type="button" class="pi-ver" aria-expanded="false">Ver arquivos</button><span class="pi-det" hidden>${det}</span>` : ""}</label>`;
    }).join("");
    if (!tot) return `<p class="hint" style="margin:10px 0">Nada para trazer: este PC já está igual ou mais novo que o arquivo.</p>${antigo}`;
    return `<div class="pr-rec"><div class="pr-txt"><b>Trazer tudo o que é novo ou mais recente</b><small>${tot} arquivo${tot > 1 ? "s" : ""} em ${qtd} ${qtd > 1 ? "itens" : "item"} · nada é trocado por algo mais antigo e o que for trocado ganha cópia de segurança</small></div>
        <div class="pr-bot"><button type="button" class="primary" id="pi-tudo">Aplicar tudo</button><button type="button" id="pi-pers" aria-expanded="false">Personalizar</button></div></div>
      <div id="pi-area" hidden><div class="pi-cab"><span class="hint">Toque nos blocos para ligar ou desligar</span><span class="pi-atalhos"><button type="button" class="link" data-pi-todos="1">Tudo</button><button type="button" class="link" data-pi-todos="0">Nada</button></span></div>
      <div class="pb-grade">${linhas}</div></div>${antigo}`;
  };
  // Aplicar tudo aplica direto; Personalizar abre os blocos e o botão Aplicar conta quantos itens vão
  const contarItens = () => {
    const b = $("#cfg-aplicar", m); if (!b) return;
    const todas = [...m.querySelectorAll("[data-aplicar-item]:not(:disabled)")], n = todas.filter((c) => c.checked).length;
    b.textContent = todas.length ? (n ? `Aplicar ${n} de ${todas.length} ${todas.length > 1 ? "itens" : "item"}` : "Escolha o que aplicar") : "Aplicar perfil";
    b.disabled = !!todas.length && !n;
  };
  m.addEventListener("change", (e) => { if (e.target.matches("[data-aplicar-item]")) contarItens(); });
  m.addEventListener("click", (e) => {
    const ver = e.target.closest(".pi-ver");
    if (ver) { e.preventDefault(); const det = ver.nextElementSibling, abre = det.hidden; det.hidden = !abre; ver.closest(".pb").classList.toggle("aberto", abre); ver.setAttribute("aria-expanded", String(abre)); ver.textContent = abre ? "Esconder arquivos" : "Ver arquivos"; return; }
    if (e.target.closest(".pi-det")) { e.preventDefault(); return; }
    const t = e.target.closest("[data-pi-todos]");
    if (t) { m.querySelectorAll("[data-aplicar-item]:not(:disabled)").forEach((c) => { c.checked = t.dataset.piTodos === "1"; }); contarItens(); return; }
    if (e.target.closest("#pi-pers")) { const ar = $("#pi-area", m), bt = $("#pi-pers", m), abre = ar.hidden; ar.hidden = !abre; bt.setAttribute("aria-expanded", String(abre)); bt.textContent = abre ? "Recolher" : "Personalizar"; $("#cfg-linha-aplicar", m).hidden = !abre; return; }
    if (e.target.closest("#pi-tudo")) { m.querySelectorAll("[data-aplicar-item]:not(:disabled)").forEach((c) => { c.checked = true; }); contarItens(); $("#cfg-aplicar", m).click(); }
  });
  const previa = (r) => {
    $("#cfg-prev", m).innerHTML = `<p class="hint" style="margin:10px 0 6px"><span class="chip aplicada">${"Perfil de " + esc(r.editorArquivo || "um editor")}</span> de <b>${esc(r.origem?.computador || "outro computador")}</b>${r.origem?.usuario ? " (" + esc(r.origem.usuario) + ")" : ""}, exportado em ${esc(fmtDate(Date.parse(r.exportadoEm)))}.</p>
      ${r.outroEditor ? avisoUi("", `Este perfil é de ${esc(r.editorArquivo)}`, `Este PC é de <b>${esc(r.editorAqui)}</b>. Nada dele será aplicado aqui.`)
      : `${!r.editorAqui && r.editorArquivo ? `<p class="hint" style="margin:8px 0">Este PC passa a ser de <b>${esc(r.editorArquivo)}</b>.</p>` : ""}`}
      ${planoHTML(r)}
      <div id="cfg-andamento"></div>
      ${r.outroEditor ? "" : `<div class="row" id="cfg-linha-aplicar" style="justify-content:flex-end" ${r.perfil ? "hidden" : ""}><button class="primary" id="cfg-aplicar">Aplicar perfil</button></div>`}`;
    contarItens();
  };
  m.addEventListener("change", async (e) => {
    if (e.target.id !== "cfg-arq" || !e.target.files[0]) return;
    job.hidden = true;
    const arq = e.target.files[0]; e.target.value = ""; // escolher o mesmo arquivo de novo também carrega
    const barra = barraImport($("#cfg-prev", m), "Carregando o arquivo…"), vez = (dados = arq);
    try { const r = await enviarImport(arq, {}, barra, "Carregando o arquivo…", "Conferindo o que muda…"); if (dados === vez) previa(r); }
    catch (er) { barra.para(); if (dados !== vez) return; dados = null; $("#cfg-prev", m).innerHTML = ""; job.hidden = false; job.textContent = "Erro: " + er.message; }
  });
  m.addEventListener("click", async (e) => {
    if (e.target.closest("[data-x]") || e.target === m) return fechar();
    // exportar: a janela "Salvar como" do Windows pergunta onde salvar (11/11/2026; antes era um download do navegador, que
    // ia calado para Downloads). Nuvem: começa na pasta do Google Drive para computador e abre o Drive.
    // exportar (11/11/2026): o próprio navegador pergunta onde salvar (showSaveFilePicker, a janela abre na frente; a janela nativa
    // aberta pelo servidor ficava atrás do navegador). Sem essa função, cai no download comum. Nuvem: depois de salvar, abre o Drive.
    // instalador para PC novo (15/11/2026): .zip com o Instalar EditClau.cmd e o programa limpo, salvo onde o editor escolher
    if (e.target.closest("[data-instalador]")) { gerarInstaladorModal(job); return; }
    if (e.target.closest("[data-desinstalar]")) { desinstalarModal(); return; }
    const bExp = e.target.closest("[data-exportar],[data-nuvem]");
    if (bExp) {
      const nuvem = !!bExp.dataset.nuvem, escopo = bExp.dataset.exportar || bExp.dataset.nuvem;
      escolherItensDoPerfil(nuvem, (itens) => {
      const url = `/api/config/exportar?escopo=${escopo}&itens=${itens.join(",")}`;
      const dia = new Date().toISOString().slice(0, 10), nome = escopo === "equipe" ? `editclau-equipe-${dia}.json` : `editclau-perfil-${dia}.json`;
      const abrirDrive = () => { if (nuvem) api("/api/abrir-nuvem", { method: "POST" }).catch((er) => toast(er.message)); };
      if (!window.showSaveFilePicker) { // navegador sem a função: download comum (o navegador decide onde, conforme a configuração dele)
        const a = document.createElement("a"); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
        abrirDrive(); return;
      }
      // a janela precisa abrir já no clique (sem esperar nada antes)
      const escolha = window.showSaveFilePicker({ suggestedName: nome, id: nuvem ? "editclau-nuvem" : "editclau-config", startIn: "downloads", types: [{ description: "Configuração do EditClau", accept: { "application/json": [".json"] } }] });
      (async () => {
        let arq; try { arq = await escolha; } catch (er) { if (er.name !== "AbortError") { job.hidden = false; job.textContent = "Erro: " + er.message; } return; }
        job.hidden = false; job.textContent = "Gerando o arquivo… (se entrou vídeo novo no banco visual, a primeira vez leva até 1 minuto)";
        try {
          const r = await fetch(url, { cache: "no-store" }); if (!r.ok) throw new Error("o servidor não gerou o arquivo (" + r.status + ")");
          const blob = await r.blob(), w = await arq.createWritable(); await w.write(blob); await w.close();
          job.textContent = `Salvo: ${arq.name} (${fmtBytes(blob.size)}).${nuvem ? " O Drive abriu no navegador: se não salvou na pasta do Drive, arraste o arquivo para lá." : ""}`;
          toast(nuvem ? "Configuração salva: abrindo o Drive" : "Configuração exportada");
          abrirDrive();
        } catch (er) { job.textContent = "Erro: " + er.message; }
      })();
      });
      return;
    }
    const vp = e.target.closest("[data-verpasta]");
    if (vp) { api("/api/abrir-explorer", { method: "POST", body: { dir: vp.dataset.verpasta.replace(/[\\/][^\\/]+$/, "") } }).catch((er) => toast(er.message)); return; }

    if (e.target.id === "cfg-aplicar" && dados) {
      const caixasItens = [...m.querySelectorAll("[data-aplicar-item]:not(:disabled)")];
      if (caixasItens.length && !caixasItens.some((c) => c.checked)) { toast("Marque pelo menos um item para aplicar"); return; }
      try {
        e.target.disabled = true; e.target.textContent = "Aplicando…";
        job.hidden = true;
        const barra = barraImport($("#cfg-andamento", m), "Enviando o perfil…");
        const itens = [...m.querySelectorAll("[data-aplicar-item]")].filter((c) => c.checked).map((c) => c.dataset.aplicarItem);
        const r = await enviarImport(dados, { aplicar: true, itens }, barra, "Enviando o perfil…", "Aplicando o perfil…"); mudou = true;
        const p = r.perfil || { novos: [], atualizam: [], somam: [], ficam: [] };
        const rc = p.receitas || { novas: [], atualizadas: [] }, pi = p.porItem || {};
        const nov = p.novos.length + rc.novas.length, atu = p.atualizam.length + rc.atualizadas.length, som = p.somam.length, fic = p.ficam.length + (rc.ficam || []).length;
        const linhas = ITENS_DO_PERFIL.map(([k, t]) => {
          const x = k === "receitas" ? { novos: rc.novas, atualizam: rc.atualizadas, somam: [] } : (pi[k] || { novos: [], atualizam: [], somam: [] });
          const ch = [x.novos.length && `<span class="pi-chip novo">${x.novos.length} novo${x.novos.length > 1 ? "s" : ""}</span>`, x.atualizam.length && `<span class="pi-chip troca">${x.atualizam.length} atualizado${x.atualizam.length > 1 ? "s" : ""}</span>`, x.somam.length && `<span class="pi-chip soma">${x.somam.length} somado${x.somam.length > 1 ? "s" : ""}</span>`].filter(Boolean).join("");
          return ch ? `<div class="rs-linha"><i class="pb-ico">${ICONE_ITEM[k] || "•"}</i><span>${t}</span><span class="pi-chips">${ch}</span></div>` : "";
        }).join("");
        const agora = new Date(), hh = agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }), dd = agora.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
        const cx = (n, rot, cls) => `<div class="rs-num ${cls}"><b>${n}</b><span>${rot}</span></div>`;
        $("#cfg-prev", m).innerHTML = `<div class="rs"><div class="rs-cab"><i class="rs-ok" aria-hidden="true"></i><div><b>Perfil aplicado</b><small>${dd} · ${hh} · ${nov + atu + som} arquivo${nov + atu + som === 1 ? "" : "s"} trazido${nov + atu + som === 1 ? "" : "s"}</small></div></div>
          <div class="rs-nums">${cx(nov, "novos", "novo")}${cx(atu, "atualizados", "troca")}${cx(som, "somados", "soma")}${cx(fic, fic === 1 ? "já estava melhor aqui" : "já estavam melhores aqui", "")}</div>
          ${linhas ? `<div class="rs-lista">${linhas}</div>` : ""}
          <div class="rs-pe"><span>${r.backupPerfil ? "O que foi trocado tem cópia de segurança." : "Nada foi trocado, então não há cópia."} Sessões do Claude já abertas só leem as regras novas quando começam de novo.</span>${r.backupPerfil ? `<button type="button" data-verpasta="${esc(r.backupPerfil)}\\x">Abrir cópia</button>` : ""}</div></div>`;
      } catch (er) { const a = $("#cfg-andamento", m); if (a) a.innerHTML = ""; job.hidden = false; job.textContent = "Erro: " + er.message; e.target.disabled = false; e.target.textContent = "Aplicar perfil"; }
    }
  });
}

// Projetos ocultos: botão "Ocultos (n)" na barra de Início, Vídeo e Design; abre a lista com "Mostrar" em cada um.
// lados() devolve ["video"], ["design"] ou os dois; a função devolvida recontagem (chame depois de ocultar/mostrar ou trocar o filtro).
function ligarOcultos(btn, lados, done) {
  const buscar = async () => (await Promise.all(lados().map((l) => api("/api/ocultos" + (l === "design" ? "?lado=design" : "")).catch(() => [])))).flat();
  const atualizar = async () => {
    const n = (await buscar()).length;
    btn.hidden = !n; btn.innerHTML = `${ic("olhooff")}<span>Ocultos (${n})</span>`;
    btn.title = "Projetos que você tirou da lista. Nada foi apagado do disco.";
  };
  btn.onclick = async () => {
    const m = document.createElement("div"); m.className = "modal";
    let mudou = false;
    const fechar = () => { m.remove(); atualizar(); if (mudou) done && done(); };
    document.body.appendChild(m);
    const draw = async () => {
      const lista = await buscar();
      if (!lista.length) return fechar();
      m.innerHTML = `<div class="in refform"><h3 style="margin-top:0" data-ico="olhooff">Projetos ocultos (${lista.length})</h3>
        <p class="sub" style="margin:0">Tirados da lista, sem mexer no disco. <b>Mostrar</b> traz de volta.</p>
        <div class="pst-list">${lista.map((o) => `<div class="pst"><div><b>${esc(o.nome)}</b><span>${esc(o.dir)}</span></div>
          <span class="chip ${o.existe ? "" : "pendente"}">${o.existe ? (o.lado === "design" ? "Board de Nós" : "Vídeo") : "pasta não existe mais"}</span>
          <button data-mostrar="${esc(o.dir)}" data-olado="${o.lado}">Mostrar</button></div>`).join("")}</div>
        <div class="row" style="justify-content:flex-end"><button type="button" class="ghost" data-x>Fechar</button></div></div>`;
    };
    m.addEventListener("click", async (e) => {
      if (e.target.closest("[data-x]") || e.target === m) return fechar();
      const mo = e.target.closest("[data-mostrar]"); if (!mo) return;
      try { await api("/api/ocultos", { method: "POST", body: { dir: mo.dataset.mostrar, lado: mo.dataset.olado } }); mudou = true; toast("Projeto de volta na lista"); await draw(); } catch (er) { toast("Erro: " + er.message); }
    });
    await draw();
  };
  atualizar();
  window.__atuOcultos = atualizar; // os menus "Ocultar da lista" chamam isto para a contagem acompanhar
  return atualizar;
}

// Lixeira (07/12/2026): botão "Lixeira (n)" nas mesmas barras; Início mostra tudo, Vídeo e Board só o seu. Restaura ou
// esvazia (apaga de vez só o que a janela mostrou, depois do aviso com a caixa de confirmação).
function ligarLixeira(btn, lado, done) {
  const buscar = () => api("/api/lixeira" + (lado ? "?lado=" + lado : "")).catch(() => []);
  const atualizar = async () => {
    const n = (await buscar()).length;
    btn.hidden = !n; btn.innerHTML = `${ic("lixo")}<span>Lixeira (${n})</span>`;
    btn.title = "Projetos que você mandou para a lixeira do EditClau. Dá para restaurar.";
  };
  btn.onclick = async () => {
    const m = document.createElement("div"); m.className = "modal";
    let mudou = false;
    const fechar = () => { m.remove(); atualizar(); if (mudou) done && done(); };
    document.body.appendChild(m);
    const draw = async () => {
      const lista = await buscar();
      if (!lista.length) return fechar();
      m.innerHTML = `<div class="in refform"><h3 style="margin-top:0" data-ico="lixo">Lixeira (${lista.length})</h3>
        <p class="sub" style="margin:0">Nada foi apagado do disco. <b>Restaurar</b> devolve a pasta ao lugar de origem.</p>
        <div class="pst-list">${lista.map((l) => `<div class="pst"><div><b>${esc(l.titulo)}</b><span>${l.rascunho ? "Rascunho de board descartado" : esc(l.origem)}${l.em ? " · " + fmtDate(Date.parse(l.em)) : ""}</span></div>
          <span class="chip">${l.lado === "design" ? "Board de Nós" : "Vídeo"}</span>
          <button data-restaurar="${esc(l.dir)}" ${l.ocupado ? 'disabled title="Já existe uma pasta com esse nome no lugar original"' : 'title="Volta para o lugar de origem"'}>Restaurar</button></div>`).join("")}</div>
        <div class="row" style="justify-content:space-between;gap:8px"><button type="button" class="ghost perigo-btn" data-esvaziar>${ic("lixo")} Esvaziar lixeira…</button><button type="button" class="ghost" data-x>Fechar</button></div></div>`;
    };
    // aviso de segurança: o que vai sumir, quanto pesa e uma caixa que libera o botão
    let aApagar = [];
    const avisar = async (b) => {
      b.disabled = true; b.textContent = "Conferindo…";
      let lista; try { lista = await api("/api/lixeira?tamanho=1" + (lado ? "&lado=" + lado : "")); } catch (er) { toast("Erro: " + er.message); return draw(); }
      const vao = lista.filter((l) => l.apagavel), ficam = lista.filter((l) => !l.apagavel), total = vao.reduce((s, l) => s + l.tamanho, 0);
      aApagar = vao.map((l) => l.dir);
      if (!vao.length) { toast("Nada para apagar: o que está na lixeira veio de pasta protegida, restaure"); return draw(); }
      m.innerHTML = `<div class="in refform"><h3 style="margin-top:0" data-ico="lixo" data-perigo="">Apagar de vez ${vao.length === 1 ? "1 projeto" : vao.length + " projetos"}?</h3>
        <p style="margin:0"><b>Não tem volta.</b> As pastas são apagadas do disco (${fmtBytes(total)}), com tudo o que está dentro: gravações, renders, entregas e outros arquivos que você tenha guardado nelas. Elas não vão para a Lixeira do Windows.</p>
        <div class="pst-list">${vao.map((l) => `<div class="pst"><div><b>${esc(l.titulo)}</b><span>${l.rascunho ? "Rascunho de board descartado" : esc(l.origem)}</span></div><span class="chip">${fmtBytes(l.tamanho)}</span></div>`).join("")}</div>
        ${ficam.length ? `<p class="sub" style="margin:0">Ficam na lixeira, por serem de uma pasta protegida: ${ficam.map((l) => esc(l.titulo)).join(", ")}.</p>` : ""}
        <label class="check" style="display:flex;flex-direction:row;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" data-ciente /> Entendo que não dá para recuperar</label>
        <div class="row" style="justify-content:flex-end;gap:8px"><button type="button" class="ghost" data-voltar>Voltar</button><button type="button" class="primary perigo-btn" data-apagar disabled>Apagar de vez</button></div></div>`;
    };
    m.addEventListener("change", (e) => { if (e.target.matches("[data-ciente]")) $("[data-apagar]", m).disabled = !e.target.checked; });
    m.addEventListener("click", async (e) => {
      if (e.target.closest("[data-x]") || e.target === m) return fechar();
      if (e.target.closest("[data-voltar]")) return draw();
      const ev = e.target.closest("[data-esvaziar]"); if (ev) return avisar(ev);
      const ap = e.target.closest("[data-apagar]");
      if (ap && !ap.disabled) {
        ap.disabled = true; ap.textContent = "Apagando…";
        try {
          const r = await api("/api/lixeira/esvaziar", { method: "POST", body: { dirs: aApagar } });
          mudou = true; toast(r.apagados === 1 ? "1 projeto apagado de vez" : r.apagados + " projetos apagados de vez");
          if (r.falhas.length) await avisar(["Não consegui apagar:", "", ...r.falhas].join(String.fromCharCode(10)));
        } catch (er) { toast("Erro: " + er.message); }
        return draw();
      }
      const rs = e.target.closest("[data-restaurar]"); if (!rs || rs.disabled) return;
      rs.disabled = true;
      try { await api("/api/lixeira/restaurar", { method: "POST", body: { dir: rs.dataset.restaurar } }); mudou = true; toast("Projeto restaurado"); await draw(); }
      catch (er) { rs.disabled = false; toast("Erro: " + er.message); }
    });
    await draw();
  };
  atualizar();
  window.__atuLixeira = atualizar; // quem move para a lixeira chama isto para a contagem acompanhar
}

// pastas onde o EditClau procura projetos (roots do editclau.config.json)
async function pastasModal(done) {
  const m = document.createElement("div"); m.className = "modal"; let mudou = false;
  const fechar = () => { m.remove(); if (mudou) done && done(); };
  document.body.appendChild(m);
  async function draw() {
    let pastas = [], ocultos = [], lixo = [];
    try { [pastas, ocultos, lixo] = await Promise.all([api("/api/pastas"), api("/api/ocultos"), api("/api/lixeira")]); } catch (e) { toast(e.message); }
    m.innerHTML = `<div class="in refform">
      <h3 style="margin-top:0" data-ico="pasta">Pastas de projetos</h3>
      <p class="sub" style="margin:0">O EditClau procura projetos HyperFrames dentro destas pastas (e das subpastas delas).</p>
      <div class="pst-list">${pastas.map((p) => `<div class="pst"><div><b>${esc(p.label)}</b><span>${esc(p.path)}</span></div>
        <span class="chip ${p.existe ? "" : "pendente"}">${p.existe ? p.projetos + " projeto(s)" : "pasta não encontrada"}</span>
        <button class="ghost" data-del="${p.i}" title="Tirar da lista (não apaga nada do disco)" ${pastas.length < 2 ? "disabled" : ""}>${ic("fechar")}</button></div>`).join("")}</div>
      <div class="job" hidden></div>
      <div class="row" style="justify-content:flex-end;gap:8px"><button type="button" class="ghost" data-x>Fechar</button><button class="primary" id="pst-add">${rot("novo", "Adicionar pasta")}</button></div>
      ${ocultos.length ? `<h3 style="margin:8px 0 0">Projetos ocultos (${ocultos.length})</h3>
      <div class="pst-list">${ocultos.map((o) => `<div class="pst"><div><b>${esc(o.nome)}</b><span>${esc(o.dir)}</span></div><span class="chip ${o.existe ? "" : "pendente"}">${o.existe ? "oculto" : "pasta não existe mais"}</span><button data-mostrar="${esc(o.dir)}" title="Voltar a mostrar na lista">Mostrar</button></div>`).join("")}</div>` : ""}
      ${lixo.length ? `<h3 style="margin:8px 0 0">Lixeira do EditClau (${lixo.length})</h3>
      <p class="sub" style="margin:0">Projetos movidos para a lixeira. Nada foi apagado: estão em <code>.lixeira-editclau</code> dentro da pasta de projetos. Para apagar de vez, use <i>Esvaziar lixeira</i> no botão <i>Lixeira</i>.</p>
      <div class="pst-list">${lixo.map((l) => `<div class="pst"><div><b>${esc(l.nome)}</b><span>${esc(l.origem || l.dir)}</span></div><span class="chip">${l.em ? fmtDate(Date.parse(l.em)) : "na lixeira"}</span><button data-restaurar="${esc(l.dir)}" ${l.ocupado ? "disabled title=\"Já existe uma pasta com esse nome no lugar original\"" : "title=\"Volta para o lugar original\""}>Restaurar</button></div>`).join("")}</div>` : ""}
    </div>`;
  }
  await draw();
  m.addEventListener("click", async (e) => {
    const job = $(".job", m);
    if (e.target.closest("[data-x]") || e.target === m) return fechar();
    const mo = e.target.closest("[data-mostrar]");
    if (mo) { try { await api("/api/ocultos", { method: "POST", body: { dir: mo.dataset.mostrar } }); mudou = true; await draw(); } catch (er) { toast(er.message); } return; }
    const d = e.target.closest("[data-del]");
    if (d && await confirmar("Tirar esta pasta da lista? Nada é apagado do disco; os projetos dela só deixam de aparecer.")) { try { await api("/api/pastas/" + d.dataset.del, { method: "DELETE" }); mudou = true; await draw(); } catch (er) { toast(er.message); } }
    const rs = e.target.closest("[data-restaurar]");
    if (rs) {
      try { await api("/api/lixeira/restaurar", { method: "POST", body: { dir: rs.dataset.restaurar } }); mudou = true; toast("Projeto restaurado"); await draw(); }
      catch (er) { toast("Erro: " + er.message); }
    }
    if (e.target.closest("#pst-add")) {
      const p = await escolherCaminho("pasta", "Escolher a pasta onde ficam seus projetos de vídeo");
      if (!p) return;
      const label = p.split(/[\\/]/).filter(Boolean).pop() || "Projetos";
      try { await api("/api/pastas", { method: "POST", body: { label, path: p } }); mudou = true; toast(`Pasta adicionada: ${label}`); await draw(); }
      catch (er) { job.hidden = false; job.textContent = "Erro: " + er.message; }
    }
  });
}

// exemplos do campo "O que chamou atenção" (mesmas categorias do banco visual)
const REF_EX = {
  estilo: { nome: "Estilo completo", itens: ["o estilo de animação do vídeo todo", "o jeito que textos e ícones entram e saem", "as cenas de motion entre as falas", "o ritmo e as transições entre as cenas", "as cores e as formas do motion", "a mistura de motion com a pessoa falando", "a locução com motion o tempo todo"] },
  design: { nome: "Design (arte)", itens: ["o estilo inteiro da arte", "o layout do post", "a tipografia do título", "as cores e o fundo", "a luz e a sombra da pessoa recortada", "a textura e a colagem", "os elementos e ícones", "o carrossel inteiro"] },
  legenda: { nome: "Legenda / texto", itens: ["a legenda palavra por palavra", "a palavra-chave em destaque na legenda", "o texto grande que entra animado", "a fonte e a cor do título", "o texto que treme ou pulsa no ritmo da fala"] },
  layout: { nome: "Layout / cena", itens: ["o card de vidro", "a pessoa com o texto grande atrás dela", "a tela dividida", "o mockup de celular", "o nome da pessoa (lower third)"] },
  transicao: { nome: "Transição", itens: ["a transição rápida de arrastar (whip)", "a transição com zoom", "a transição com glitch", "a passagem com formas ou letras", "a transição do segundo …"] },
  efeito: { nome: "Efeito", itens: ["o brilho (glow) em volta do texto", "o zoom no rosto", "o tremor de câmera", "a granulação de filme", "o círculo ou a seta de destaque"] },
  paleta: { nome: "Paleta / fontes", itens: ["as cores do vídeo", "a combinação de fontes", "o fundo escuro com neon", "o visual claro e limpo"] },
  ritmo: { nome: "Ritmo / b-roll / CTA", itens: ["o ritmo dos cortes", "o b-roll entre as falas", "o gancho dos primeiros 3 segundos", "o CTA do final"] },
};
// Uma tela por aba do banco (08/12/2026): Vídeo (filmagem: legenda, layout, transição…), Motion (o vídeo animado inteiro) e
// Design (arte parada). cats = categorias que a tela oferece; com uma só, ela nem aparece. tipos = campo "tipo" do item no novos.json.
const REF_TELAS = {
  video: { titulo: "Adicionar referência de vídeo", sub: "Só o essencial: de onde vem e o que chamou atenção. Nome, categoria, tom, cores e recorte o Claude decide ao cadastrar (ou preencha em “Detalhes”).",
    cats: ["legenda", "layout", "transicao", "efeito", "paleta", "ritmo", "outro"], onde: "Onde está — link ou caminho do vídeo no computador", ondeEx: "https://www.instagram.com/reel/…  ou  C:\\Users\\…\\video.mp4", anexo: "…ou anexe o vídeo / prints", aceita: "image/*,video/*,.pdf",
    dica: "Pode ser curto: “a legenda”, “a transição do segundo 5”, “o card de vidro”. Um vídeo tem vários estilos; isto diz ao Claude qual cadastrar.", tom: "(o Claude decide) ex.: tech escuro, energético", cores: "(o Claude tira dos quadros)", falta: "Cole o link (ou o caminho) ou anexe o vídeo/print." },
  motion: { titulo: "Adicionar referência de Motion", sub: "Um vídeo animado inteiro vira um estilo: movimento, formas, cores, textos, ritmo e som. A Montagem pode seguir esse estilo no vídeo todo.",
    cats: ["estilo"], onde: "Onde está — link ou caminho do vídeo animado", ondeEx: "https://www.instagram.com/reel/…  ou  C:\\Users\\…\\motion.mp4", anexo: "…ou anexe o vídeo animado", aceita: "video/*,image/*",
    tipo: "Como é o vídeo", tipos: ["Só animação, com locução", "Só animação, sem voz", "Animação com gravação (pessoa ou takes)"],
    dica: "O que faz esse motion ser bom? Ex.: “os textos entram com peso”, “as formas viram a próxima cena”.", tom: "(o Claude decide) ex.: limpo, divertido, tecnológico", cores: "(o Claude tira dos quadros)", trecho: "Melhor trecho para a prévia", falta: "Cole o link (ou o caminho) ou anexe o vídeo animado." },
  design: { titulo: "Adicionar arte de referência", sub: "Uma arte parada vira um estilo para o Board de Nós. O Claude mede, refaz o jeito com outro conteúdo e só salva com o seu sim.",
    cats: ["design"], onde: "Onde está — link ou caminho do arquivo no computador (melhor para PSD grande)", ondeEx: "https://www.instagram.com/p/…  ou  C:\\Users\\…\\arte.png", anexo: "…ou anexe a arte (imagem, PDF, PSD ou AI), ou cole um print com Ctrl+V. Carrossel: todos os slides", aceita: ".jpg,.jpeg,.png,.webp,.gif,.pdf,.psd,.psb,.ai,.eps",
    tipo: "Que peça é", tipos: ["Post único", "Carrossel", "Story / capa de Reels", "Thumbnail", "Cartaz / banner", "Identidade visual", "Tela (site ou app)"],
    dica: "Pode ser curto: “o estilo inteiro”, “o tratamento do título”, “a luz na pessoa recortada”.", tom: "(o Claude decide) ex.: premium, divertido, editorial", cores: "(o Claude mede na arte)", falta: "Cole o link (ou o caminho) ou anexe a arte." },
};
const telaDaCat = (c) => (c === "estilo" ? "motion" : c === "design" ? "design" : "video");
const campoTipo = (T, v = "") => T.tipos ? `<label>${T.tipo}<select name="tipo"><option value="">O Claude decide</option>${T.tipos.map((t) => `<option ${t === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>` : "";
// opt (07/12/2026): a mesma janela, aberta na revisão para guardar o estilo de um vídeo do editor:
// { projeto: { nome, dir, mp4 }, onde, nome, marca, video (URL para o miniplayer) }
function addRefModal(done, catPadrao = "outro", opt = null) {
  const tela = opt ? "video" : telaDaCat(catPadrao), T = REF_TELAS[tela], arte = tela === "design", umaCat = !opt && T.cats.length === 1;
  const cats = opt ? Object.keys(LABEL_NOVO).filter((k) => k !== "design") : T.cats; // guardar pela revisão: o vídeo do editor serve a Vídeo e a Motion
  const m = document.createElement("div"); m.className = "modal";
  // 20/12/2026 (opção A do editor): duas colunas, janela larga, detalhes sempre à vista, sem rolar para chegar nos campos
  m.innerHTML = `<form class="in refform ref-2c ref-passos" data-tela="${tela}" data-passo="1" novalidate>
    <header class="ex-cab"><span class="ex-ic">${ic("banco")}</span><div>
      <h3>${opt ? "Guardar no banco visual" : T.titulo}</h3>
      <p class="sub">${opt ? "O seu vídeo já vem preenchido: diga o que guardar. O Claude lê o projeto (movimento, tempos, fontes, cores, ritmo e som) e cadastra o jeito, nunca os textos, logos ou imagens." : T.sub}</p>
    </div></header>
    <div class="abas larga ref-nav" role="tablist" aria-label="Passos do cadastro"><button type="button" role="tab" class="on" data-pn="1">1 · Material<i class="ref-ok">${ic("ok")}</i></button><button type="button" role="tab" data-pn="2">2 · O que guardar<i class="ref-ok">${ic("ok")}</i></button><button type="button" role="tab" data-pn="3">3 · Detalhes</button></div>
    <div class="ref-corpo">
      <section class="ref-col" data-p="1">
        <div class="ref-tit"><i>1</i>Material</div>
        <label>${T.onde}<input name="onde" placeholder="${T.ondeEx}" /></label>
        <label class="chk vq" hidden><input type="checkbox" name="analisar" checked /> Analisar com o vidIQ no cadastro: o Claude recebe a descrição cena a cena, com os tempos (≈ 10 créditos do vidIQ por vídeo curto)</label>
        <label class="ref-solta">${T.anexo}<input type="file" name="arquivos" multiple accept="${T.aceita}" /></label>
        <div class="ref-artes" hidden></div>
    <div class="ref-mini" hidden>
      <select class="rm-sel" hidden></select>
      <video class="rm-vid" controls muted playsinline preload="metadata"></video>
      <div class="rm-barra" title="Arraste para percorrer o vídeo"><canvas class="rm-onda"></canvas><div class="rm-faixa"></div><div class="rm-cab"></div></div>
      <div class="rm-ctl">
        <button type="button" class="ghost" data-rm="ini" title="Tecla I">Marcar início (I)</button>
        <button type="button" class="ghost" data-rm="fim" title="Tecla O">Marcar fim (O)</button>
        <button type="button" class="ghost" data-rm="tocar">${ic("play")} Tocar trecho</button>
        <button type="button" class="ghost" data-rm="limpar">Limpar</button>
        <span class="rm-info">Marque o trecho do estilo</span>
      </div>
    </div>
        ${umaCat ? `<div class="${arte ? "dois" : ""}">${campoTipo(T)}${arte ? `<label>Marca (opcional)<input name="marca" placeholder="se o estilo é de um cliente" /></label>` : ""}</div>` : ""}
      </section>
      <section class="ref-col" data-p="2">
        <div class="ref-tit"><i>2</i>O que guardar</div>
        <label>O que chamou atenção<textarea name="descricao" required placeholder="${T.dica}"></textarea></label>
        <div class="ref-ex"><span class="ref-ex-t">Não sabe como descrever? ${umaCat ? "Clique num exemplo:" : "Escolha uma categoria e clique num exemplo:"}</span>
          <div class="ref-ex-cat" ${umaCat ? "hidden" : ""}>${cats.filter((k) => REF_EX[k]).map((k) => `<button type="button" class="ghost mini" data-excat="${k}">${REF_EX[k].nome}</button>`).join("")}</div>
          <div class="ref-ex-lista" hidden></div></div>
        ${opt ? `<div class="dois">
          <label>Marca (opcional)<input name="marca" placeholder="preencha se o estilo é de um cliente" value="${esc(opt.marca || "")}" /></label>
          <label>Prévia no banco<select name="previa"><option value="video">Usar o meu vídeo</option><option value="neutra">Prova neutra (sem marca nem conteúdo do vídeo)</option></select></label>
        </div>` : ""}
      </section>
    </div>
    <section class="ref-det2" data-p="3">
      <div class="ref-tit"><i>3</i>Detalhes <small>opcional: em branco o Claude decide</small></div>
      <div class="ref-det2-g">
        <label>Nome<input name="nome" placeholder="(o Claude dá o nome)" /></label>
        <label ${umaCat ? "hidden" : ""}>Categoria<select name="categoria">${cats.map((k) => `<option value="${k}" ${k === catPadrao ? "selected" : ""}>${LABEL_NOVO[k]}</option>`).join("")}</select></label>
        <label>Tom<input name="tom" placeholder="${T.tom}" /></label>
        <label>Cores<input name="cores" placeholder="${T.cores}" /></label>
        <label ${umaCat ? "hidden" : ""}>Recorte da pessoa<select name="recorte"><option value="">O Claude decide</option><option value="sim">Sim, precisa recortar</option><option value="nao">Não precisa</option></select></label>
        <label ${arte ? "hidden" : ""} title="${T.trecho || "Trecho do estilo"}">Trecho: início<input name="trechoIni" placeholder="ex.: 0:12" /></label>
        <label ${arte ? "hidden" : ""}>Fim<input name="trechoFim" placeholder="ex.: 0:16" /></label>
      </div>
      <span class="hint" ${arte ? "hidden" : ""}>Com um vídeo (anexado ou caminho no computador) e o trecho, a prévia em vídeo já fica pronta no card.</span>
    </section>
    <div class="job" hidden></div>
    <div class="row ex-acoes"><button type="button" class="ghost" data-x>Cancelar</button><button type="button" class="ghost" data-nav="-1" hidden>Voltar</button><button type="button" class="primary" data-nav="1">Próximo</button><button class="primary" type="submit" hidden>${opt ? rot("enviar", "Guardar e pedir ao Claude") : "Guardar referência"}</button></div>
  </form>`;
  document.body.appendChild(m);
  const form = $("form", m);
  // três passos, um assunto por vez (opção B do editor, 20/12/2026); os campos são os mesmos, só aparecem por passo
  const passoDe = () => +form.dataset.passo || 1;
  const nav = () => {
    const n = passoDe(), fonte = form.onde.value.trim() || form.arquivos.files.length || !$(".ref-artes", form).hidden;
    form.querySelectorAll("[data-pn]").forEach((b) => { const k = +b.dataset.pn; b.classList.toggle("on", k === n); b.setAttribute("aria-selected", k === n); b.classList.toggle("feito", k !== n && (k === 1 ? !!fonte : k === 2 ? !!form.descricao.value.trim() : false)); });
    $("[data-nav='-1']", form).hidden = n === 1; $("[data-nav='1']", form).hidden = n === 3; $("button[type=submit]", form).hidden = n !== 3;
  };
  const irPasso = (n, foco = true) => {
    form.dataset.passo = Math.max(1, Math.min(3, n)); nav();
    if (foco) setTimeout(() => ({ 1: form.onde, 2: form.descricao, 3: form.nome })[passoDe()]?.focus(), 0);
  };
  form.addEventListener("click", (ev) => { const a = ev.target.closest("[data-pn]"), b = ev.target.closest("[data-nav]"); if (a) irPasso(+a.dataset.pn); else if (b) irPasso(passoDe() + +b.dataset.nav); });
  form.addEventListener("input", nav); form.addEventListener("change", nav);
  form.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.tagName === "INPUT" && !/^(file|checkbox)$/.test(ev.target.type) && passoDe() < 3) { ev.preventDefault(); irPasso(passoDe() + 1); } });
  if (opt) { form.onde.value = opt.onde; form.nome.value = opt.nome; form.descricao.focus(); }
  else form.onde.focus();
  // exemplos clicáveis para "O que chamou atenção", por categoria do banco visual
  const exLista = $(".ref-ex-lista", form);
  form.addEventListener("click", (ev) => {
    const c = ev.target.closest("[data-excat]"), x = ev.target.closest("[data-ex]");
    if (c) {
      const k = c.dataset.excat; form.querySelectorAll("[data-excat]").forEach((b) => b.classList.toggle("on", b === c));
      exLista.hidden = false; exLista.dataset.cat = k;
      exLista.innerHTML = REF_EX[k].itens.map((t) => `<button type="button" class="ref-chip" data-ex="${esc(t)}">${esc(t)}</button>`).join("");
    } else if (x) {
      const ta = form.descricao, t = x.dataset.ex; if (ta.value.includes(t)) return;
      ta.value = ta.value.trim() ? ta.value.trim().replace(/[;.]$/, "") + "; " + t : t; ta.focus();
      if (form.categoria && form.categoria.value === "outro" && exLista.dataset.cat) form.categoria.value = exLista.dataset.cat;
    }
  });
  if (umaCat) form.querySelector("[data-excat]").click(); // uma categoria só: os exemplos já abertos
  // link público do Instagram / TikTok / YouTube: dá para o vidIQ "assistir" a referência no cadastro
  const linkPublico = (s) => /^https?:\/\/(www\.|m\.)?(instagram\.com|tiktok\.com|youtube\.com|youtu\.be)\//i.test(String(s).trim());
  form.onde.oninput = () => {
    $(".vq", form).hidden = arte || !linkPublico(form.onde.value);
    // trocou o caminho do vídeo do projeto: o miniplayer não é mais o dele
    if (opt?.video && !videos.length) { mini.hidden = form.onde.value.trim() !== opt.onde; if (mini.hidden) vid.pause(); }
  };
  // miniplayer do vídeo anexado: marca o trecho do estilo (I/O) e preenche início/fim dos Detalhes
  const mini = $(".ref-mini", form), vid = $(".rm-vid", mini), sel = $(".rm-sel", mini), info = $(".rm-info", mini);
  const s2t = (s) => { const mm = Math.floor(s / 60), ss = s - mm * 60; return `${mm}:${ss.toFixed(1).padStart(4, "0")}`; };
  const t2s = (v) => { const p = String(v || "").trim().replace(",", ".").split(":").map(Number); return !String(v || "").trim() || p.some(isNaN) ? null : p.reduce((a, x) => a * 60 + x, 0); };
  let videos = [], urlAtual = null, tocandoTrecho = false;
  const editando = (el) => el.isContentEditable || /^(TEXTAREA|SELECT)$/.test(el.tagName) || (el.tagName === "INPUT" && !/^(file|checkbox|radio|button|submit)$/.test(el.type));
  const trecho = () => ({ ini: t2s(form.trechoIni.value), fim: t2s(form.trechoFim.value) });
  const desenhar = () => {
    const d = vid.duration || 0, { ini, fim } = trecho(), faixa = $(".rm-faixa", mini);
    $(".rm-cab", mini).style.left = d ? (vid.currentTime / d) * 100 + "%" : "0";
    faixa.hidden = !d || ini == null;
    if (d && ini != null) { const f = fim ?? ini + 4; faixa.style.left = (ini / d) * 100 + "%"; faixa.style.width = (Math.max(0, Math.min(f, d) - ini) / d) * 100 + "%"; }
    info.textContent = ini == null ? "Marque o trecho do estilo" : `Trecho: ${s2t(ini)} → ${fim != null ? s2t(fim) : "(fim: +4 s)"}${fim != null && fim > ini ? ` · ${(fim - ini).toFixed(1)} s` : ""}`;
  };
  // forma de onda: o vídeo ainda não está no servidor, então os picos saem do próprio arquivo escolhido, aqui no navegador
  const onda = $(".rm-onda", mini);
  let picos = null, ondaId = 0, ondaMsg = ""; // picos null = carregando; [] = sem áudio (ou grande demais, ver ondaMsg)
  const desenharOnda = () => {
    const w = onda.clientWidth, h = onda.clientHeight; if (!w || !h) return;
    const dpr = (window.devicePixelRatio || 1); onda.width = Math.round(w * dpr); onda.height = Math.round(h * dpr);
    const g = onda.getContext("2d"); g.scale(dpr, dpr); g.clearRect(0, 0, w, h);
    if (!picos?.length) {
      g.fillStyle = "rgba(142,154,198,.35)"; g.fillRect(0, h / 2, w, 1);
      const msg = picos ? ondaMsg : "lendo o áudio…";
      if (msg) { g.font = "600 11px " + corTema("--fonte"); g.fillStyle = "rgba(142,154,198,.8)"; g.fillText(msg, 8, h / 2 - 6); }
      return;
    }
    maOnda(g, picos, w, h, { dpr, passo: 2, larg: 1.4, folga: 2 });
  };
  const lerOnda = async (arq) => {
    const id = ++ondaId; picos = null; ondaMsg = ""; desenharOnda();
    let p = [];
    if (!arq) ondaMsg = "onda indisponível";
    else if (arq.size > 2 ** 30) ondaMsg = "vídeo grande demais para ler a onda aqui (mais de 1 GB)";
    else try {
      // 8 kHz basta para o desenho e poupa memória em vídeo longo
      const buf = await new OfflineAudioContext(1, 1, 8000).decodeAudioData(await arq.arrayBuffer());
      const n = Math.min(1600, buf.length), canais = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c));
      p = new Array(n).fill(0);
      canais.forEach((d) => { for (let i = 0; i < d.length; i++) { const k = Math.floor((i / d.length) * n), v = Math.abs(d[i]); if (v > p[k]) p[k] = v; } });
      const topo = Math.max(...p);
      if (topo < 1e-4) { p = []; ondaMsg = "vídeo sem som"; } else p = p.map((v) => v / topo);
    } catch { p = []; ondaMsg = "vídeo sem áudio"; }
    if (id === ondaId) { picos = p; desenharOnda(); }
  };
  const carregar = (i) => { if (urlAtual) URL.revokeObjectURL(urlAtual); urlAtual = URL.createObjectURL(videos[i]); vid.src = urlAtual; lerOnda(videos[i]); };
  // Design: as imagens ficam em fila, numeradas (a ordem dos slides); escolher ou colar soma, ‹ adianta e × tira
  let artes = [];
  const fila = $(".ref-artes", form), pintarArtes = () => {
    fila.hidden = !artes.length;
    fila.innerHTML = artes.map((a, i) => `<div class="ref-arte">${a.url ? `<img src="${a.url}" alt="Imagem ${i + 1}"/>` : `<span class="pdf">${esc(a.f.name.split(".").pop().toUpperCase())}</span>`}<b>${i + 1}</b><span class="ref-arte-bt">${i ? `<button type="button" data-ant="${i}" title="Mover para antes" aria-label="Mover a imagem ${i + 1} para antes">‹</button>` : ""}<button type="button" data-tira="${i}" title="Tirar" aria-label="Tirar a imagem ${i + 1}">${ic("fechar")}</button></span></div>`).join("");
  };
  const somarArtes = (arqs) => {
    const ok = arqs.filter((f) => /\.(jpe?g|png|webp|gif|pdf|psd|psb|ai|eps)$/i.test(f.name)).sort((a, b) => a.name.localeCompare(b.name, "pt", { numeric: true }));
    if (ok.length < arqs.length) toast(arqs.some((f) => /\.cdr$/i.test(f.name)) ? "O CDR perde textos e degradês na leitura: exporte do CorelDRAW em PDF e anexe o PDF" : "Aqui entram imagens (JPG, PNG, WEBP, GIF), PDF, PSD, AI e EPS. Vídeo vai pelas abas Vídeo ou Motion");
    artes.push(...ok.map((f) => ({ f, url: /\.(pdf|psd|psb|ai|eps)$/i.test(f.name) ? null : URL.createObjectURL(f) }))); pintarArtes();
    if (artes.length > 1 && !form.tipo.value) form.tipo.value = "Carrossel";
  };
  fila.onclick = (e) => {
    const b = e.target.closest("button"); if (!b || enviando) return;
    if (b.dataset.ant) { const i = +b.dataset.ant; [artes[i - 1], artes[i]] = [artes[i], artes[i - 1]]; }
    else { const [x] = artes.splice(+b.dataset.tira, 1); if (x.url) URL.revokeObjectURL(x.url); }
    pintarArtes();
  };
  let enviando = false;
  if (arte) document.addEventListener("paste", function colar(e) {
    if (!document.body.contains(m)) return document.removeEventListener("paste", colar);
    const L = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith("image/")); if (!L.length || enviando) return;
    e.preventDefault(); somarArtes(L);
  });
  form.arquivos.onchange = () => {
    if (arte) { const L = [...form.arquivos.files]; form.arquivos.value = ""; return somarArtes(L); }
    form.arquivos.blur(); // o foco ia ficar no campo do arquivo: com ele, o espaço reabriria a janela de escolher
    videos = [...form.arquivos.files].filter((f) => f.type.startsWith("video/") || /\.(mp4|mov|webm|m4v)$/i.test(f.name));
    mini.hidden = !videos.length; sel.hidden = videos.length < 2;
    if (!videos.length && opt?.video) setTimeout(doProjeto);
    sel.innerHTML = videos.map((f, i) => `<option value="${i}">${esc(f.name)}</option>`).join("");
    form.trechoIni.value = form.trechoFim.value = "";
    if (videos.length) carregar(0); else if (urlAtual) { URL.revokeObjectURL(urlAtual); urlAtual = null; vid.removeAttribute("src"); }
    desenhar();
  };
  // na revisão, o miniplayer já abre com o vídeo do projeto (o anexo, se houver, passa na frente)
  const doProjeto = () => {
    mini.hidden = form.onde.value.trim() !== opt.onde; vid.src = opt.video; desenhar();
    fetch(opt.video).then((r) => (r.ok ? r.blob() : null)).catch(() => null).then((b) => { if (!videos.length) lerOnda(b); });
  };
  if (opt?.video) doProjeto();
  sel.onchange = () => { form.trechoIni.value = form.trechoFim.value = ""; carregar(+sel.value); desenhar(); };
  const marcar = (qual) => {
    const t = vid.currentTime, { ini, fim } = trecho();
    if (qual === "ini") { form.trechoIni.value = s2t(t); if (fim != null && fim <= t) form.trechoFim.value = ""; }
    else { form.trechoFim.value = s2t(t); if (ini == null || ini >= t) form.trechoIni.value = s2t(Math.max(0, t - 4)); }
    desenhar();
  };
  mini.onclick = (e) => {
    const b = e.target.closest("[data-rm]"); if (!b) return;
    const a = b.dataset.rm;
    if (a === "ini" || a === "fim") marcar(a);
    if (a === "limpar") { form.trechoIni.value = form.trechoFim.value = ""; desenhar(); }
    if (a === "tocar") { const { ini } = trecho(); if (ini == null) return; vid.currentTime = ini; tocandoTrecho = true; vid.play(); }
  };
  // arrastar na timeline percorre o vídeo; se estava tocando, pausa durante o arraste e volta a tocar ao soltar
  const barra = $(".rm-barra", mini);
  const irPara = (e) => { const r = barra.getBoundingClientRect(); vid.currentTime = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * vid.duration; desenhar(); };
  barra.onpointerdown = (e) => {
    if (e.button !== 0 || !vid.duration) return;
    e.preventDefault(); barra.setPointerCapture(e.pointerId);
    if (document.activeElement && editando(document.activeElement)) document.activeElement.blur(); // saiu do campo de texto: I/O voltam a valer
    const tocava = !vid.paused; vid.pause(); irPara(e);
    barra.onpointermove = irPara;
    barra.onpointerup = barra.onpointercancel = () => { barra.onpointermove = barra.onpointerup = barra.onpointercancel = null; if (tocava) vid.play().catch(() => {}); };
  };
  // a agulha acompanha quadro a quadro enquanto toca (o timeupdate só vem umas 4 vezes por segundo)
  vid.onplay = () => { const anim = () => { if (vid.paused || !document.body.contains(m)) return; desenhar(); requestAnimationFrame(anim); }; anim(); };
  vid.ontimeupdate = () => {
    const { ini, fim } = trecho();
    if (tocandoTrecho && ini != null && vid.currentTime >= (fim ?? ini + 4)) vid.currentTime = ini; // trecho em loop
    desenhar();
  };
  vid.onpause = () => (tocandoTrecho = false);
  vid.onloadedmetadata = desenhar;
  form.trechoIni.oninput = form.trechoFim.oninput = desenhar;
  const teclas = (e) => {
    if (!document.body.contains(m)) { document.removeEventListener("keydown", teclas); if (urlAtual) URL.revokeObjectURL(urlAtual); return; }
    // só cede a tecla onde se digita: o foco no vídeo (depois de usar os controles dele) ou no campo do arquivo não bloqueia
    if (mini.hidden || form.dataset.passo !== "1" || e.ctrlKey || e.metaKey || e.altKey || editando(e.target)) return;
    const k = e.key.toLowerCase();
    if (k === "i" || k === "o") { e.preventDefault(); if (!e.repeat) marcar(k === "i" ? "ini" : "fim"); }
    // no botão o espaço aperta o botão e no vídeo em foco o próprio player já alterna: tratar aqui anularia os dois
    if (k === " " && !/^(BUTTON|VIDEO)$/.test(e.target.tagName)) { e.preventDefault(); vid.paused ? vid.play() : vid.pause(); }
  };
  document.addEventListener("keydown", teclas);
  m.onclick = (e) => { if (e.target.closest("[data-x]") || e.target === m) m.remove(); };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("button[type=submit]", form), job = $(".job", form);
    // obrigatório: uma fonte (link, caminho ou arquivo) — sem ela não há o que analisar
    if (!form.onde.value.trim() && !form.arquivos.files.length && !artes.length) { irPasso(1); job.hidden = false; job.textContent = T.falta; return; }
    if (!form.descricao.value.trim()) { irPasso(2); job.hidden = false; job.textContent = "Diga o que chamou atenção, em uma frase."; return; }
    btn.disabled = enviando = true; job.hidden = false;
    try {
      const arquivos = [];
      // o vídeo do miniplayer vai primeiro: é dele que o servidor recorta a prévia do trecho
      const escolhido = videos[+sel.value || 0];
      for (const f of arte ? artes.map((a) => a.f) : [...form.arquivos.files].sort((a, b) => (b === escolhido) - (a === escolhido))) {
        job.textContent = `Enviando ${f.name}…`;
        const r = await fetch(`/api/banco/novos/upload?nome=${encodeURIComponent(f.name)}`, { method: "POST", body: f });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.erro || r.statusText);
        arquivos.push(j.arquivo);
      }
      const body = Object.fromEntries(["nome", "categoria", "tom", "onde", "descricao", "cores", "trechoIni", "trechoFim"].map((k) => [k, form[k].value]));
      body.recorte = form.recorte.value === "sim" ? true : form.recorte.value === "nao" ? false : null; body.arquivos = arquivos;
      body.tipo = form.tipo?.value || ""; if (arte) body.marca = form.marca.value;
      body.analisar = !arte && linkPublico(form.onde.value) && form.analisar.checked;
      if (opt) Object.assign(body, { projeto: opt.projeto, marca: form.marca.value, previaBanco: form.previa.value });
      const item = await api("/api/banco/novos", { method: "POST", body });
      artes.forEach((a) => a.url && URL.revokeObjectURL(a.url)); m.remove(); toast(opt ? "Guardado no banco: falta o Claude escrever a ficha" : "Referência guardada"); done && done(item);
    } catch (er) { job.textContent = "Erro: " + er.message; btn.disabled = enviando = false; }
  };
}

function md(src) {
  const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*]+)\*/g, "$1<i>$2</i>").replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" style="color:var(--c1)">$1</a>');
  const lines = src.replace(/\r/g, "").split("\n"); let html = "", i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^\s*\|/.test(l)) {
      const rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const body = rows.filter((r) => !/^\s*\|\s*:?-{2,}/.test(r));
      html += "<table>" + body.map((r, k) => "<tr>" + cells(r).map((c) => (k === 0 ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join("") + "</tr>").join("") + "</table>";
      continue;
    }
    if (/^#{1,3}\s/.test(l)) { const n = l.match(/^#+/)[0].length; html += `<h${n}>${inline(l.replace(/^#+\s/, ""))}</h${n}>`; i++; continue; }
    if (/^---+\s*$/.test(l)) { html += "<hr/>"; i++; continue; }
    if (/^\s*([-*]|\d+\.)\s/.test(l)) {
      const items = []; while (i < lines.length && /^\s*([-*]|\d+\.)\s/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s/, ""));
      html += "<ul>" + items.map((t) => `<li>${inline(t)}</li>`).join("") + "</ul>"; continue;
    }
    if (/^```/.test(l)) { const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; html += `<pre class="job" style="max-height:none">${esc(buf.join("\n"))}</pre>`; continue; }
    if (l.trim()) html += `<p>${inline(l)}</p>`;
    i++;
  }
  return html;
}


// ---------------------------------------------------------------- rodapé da barra lateral: tema, atualizações, ajuda e configuração
function ligarRodapeLateral() {
  const tema = $("#lat-tema"); if (!tema) return;
  // menu de tema (04/12/2026): estreito, com a amostra de cada tema (a mesma da Configuração) e prévia ao passar o mouse
  tema.onclick = (e) => {
    const atual = temaAtual().tema, raiz = document.documentElement;
    menuEm(e.currentTarget, TEMAS.map(([v, t]) => [v, t, ""]), (v) => aplicarTema({ tema: v }), "dir", (m) => {
      m.classList.add("tema-menu");
      m.querySelectorAll("[data-v]").forEach((b) => { b.insertAdjacentHTML("afterbegin", `<i data-t="${b.dataset.v}"></i>`); b.classList.toggle("on", b.dataset.v === atual); });
      m.addEventListener("pointerover", (ev) => { const b = ev.target.closest("[data-v]"); if (b) raiz.dataset.tema = b.dataset.v; });
      m.addEventListener("pointerleave", () => { raiz.dataset.tema = temaAtual().tema; });
    });
  };
  $("#lat-ajuda").onclick = () => { location.hash = "#/guia"; };
  $("#lat-config").onclick = () => configModal(() => { route(); mostrarUltimaAtualizacao(); });
  avisarVersaoNova();
  $("#lat-atu").onclick = async () => {
    let r; try { r = await api("/api/config/atualizacoes"); } catch (e) { return toast(e.message); }
    atualizacoesModal(r); marcarAtuVisto(); mostrarUltimaAtualizacao();
  };
  mostrarUltimaAtualizacao();
}

// ---------------------------------------------------------------- cor do projeto: marcador no card (11/12/2026)
// Clicar no marcador (ou "Trocar a cor…" no menu do card) abre a paleta; a escolha fica neste PC e vence a automática.
const coresNovas = new Map(); // id → cor trocada nesta janela (as listas em memória ainda têm a antiga)
function marcadorCor(p, dica) {
  const cor = coresNovas.get(p.id) || p.cor || "#8a93a6";
  return `<button type="button" class="cor-mk" data-cormk="${esc(p.id)}" style="--mk:${esc(cor)}" title="${esc(dica)} · clique para trocar" aria-label="Trocar a cor do projeto"><i aria-hidden="true"></i></button>`;
}
const PALETA_CORES = ["#ef4444", "#f97316", "#f5b70a", "#84cc16", "#22c55e", "#14b8a6", "#0ea5e9", "#3b82f6", "#8b5cf6", "#ec4899", "#a16207", "#8a93a6"];
function paletaCor(id, ancora) {
  document.querySelectorAll(".cor-paleta, .cl-menu").forEach((x) => x.remove());
  const r = ancora.getBoundingClientRect();
  const atual = (ancora.style?.getPropertyValue("--mk") || "").trim().toLowerCase();
  const m = document.createElement("div"); m.className = "cor-paleta";
  m.innerHTML = PALETA_CORES.map((c) => `<button type="button" class="cp-cor${c === atual ? " on" : ""}" data-cp="${c}" style="--mk:${c}" aria-label="Cor ${c}"></button>`).join("")
    + `<label class="cp-outra" title="Escolher outra cor"><input type="color" value="${/^#[0-9a-f]{6}$/.test(atual) ? atual : "#3b82f6"}" />Outra cor…</label><button type="button" class="ghost cp-auto" data-cp="">Automática</button>`;
  document.body.appendChild(m);
  m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + "px";
  m.style.top = Math.max(8, r.bottom + 6 + m.offsetHeight > innerHeight ? r.top - m.offsetHeight - 6 : r.bottom + 6) + "px";
  const fechar = () => { m.remove(); document.removeEventListener("pointerdown", fora, true); document.removeEventListener("keydown", tecla, true); };
  const fora = (e) => { if (!m.contains(e.target)) fechar(); };
  const tecla = (e) => { if (e.key === "Escape") { e.stopPropagation(); fechar(); } };
  const usar = async (cor) => {
    try {
      const res = await api("/api/cor-projeto", { method: "POST", body: { id, cor } });
      if (res.cor) coresNovas.set(id, res.cor); else coresNovas.delete(id);
      fechar();
      if (!res.cor) { route(); return; } // voltar à automática: quem sabe a cor é o servidor
      document.querySelectorAll(`[data-cormk="${CSS.escape(id)}"]`).forEach((b) => { b.style.setProperty("--mk", res.cor); b.closest(".card, .d-card")?.style.setProperty("--pc", res.cor); });
    } catch (e) { toast(e.message); }
  };
  m.addEventListener("click", (e) => { const b = e.target.closest("[data-cp]"); if (b) usar(b.dataset.cp); });
  m.querySelector("input").addEventListener("change", (e) => usar(e.target.value));
  document.addEventListener("pointerdown", fora, true); document.addEventListener("keydown", tecla, true);
}
// na captura: o clique no marcador não pode abrir o card
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-cormk]"); if (!b) return;
  e.preventDefault(); e.stopPropagation(); paletaCor(b.dataset.cormk, b);
}, true);

// desenho de cada disposição: o bloco cheio é a capa, os riscos são as informações
function iconeLayout(id) {
  const capa = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="currentColor" stroke="none"/>`;
  const desenho = {
    capa: capa(5, 4, 14, 9) + '<path d="M6 16.5h12M6 20h8"/>',
    base: '<path d="M6 4h12M6 7.5h8"/>' + capa(5, 11, 14, 9),
    lado: capa(3, 5, 8, 14) + '<path d="M14 8h7M14 12h7M14 16h4"/>',
    sobre: '<rect x="4" y="3" width="16" height="18" rx="2.5"/>' + capa(7, 6, 10, 5) + '<path d="M7.5 15h9M7.5 18h6"/>',
    esq: capa(3, 5, 7, 6) + capa(3, 13, 7, 6) + '<path d="M13 8h8M13 16h8"/>',
    dir: '<path d="M3 8h8M3 16h8"/>' + capa(14, 5, 7, 6) + capa(14, 13, 7, 6),
    sem: '<path d="M4 7h16M4 12h16M4 17h11"/>',
  }[id] || "";
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">${desenho}</svg>`;
}

// ---------------------------------------------------------------- cards das listagens: tamanho e disposição (11/12/2026)
// Um ajuste por aba (Início, Vídeo, Board de Nós) e por formato (grade ou lista), guardado no navegador. Só muda
// atributos e variáveis no container; o CSS (.cards-vista) faz o resto, sem redesenhar os cards.
const CARDS_VISTA = {
  grade: { min: 180, max: 440, lay: [["capa", "Capa em cima", "Informações abaixo da prévia"], ["base", "Capa embaixo", "Informações acima da prévia"], ["lado", "Capa ao lado", "Prévia à esquerda, informações à direita"], ["sobre", "Sobre a capa", "Informações em cima da prévia"]] },
  lista: { min: 72, max: 240, lay: [["esq", "Capa à esquerda", "Prévia, depois as informações"], ["dir", "Capa à direita", "Informações, depois a prévia"], ["sem", "Sem capa", "Só as informações, linhas baixas"]] },
};
function vistaCards(aba, alvo, depoisDe) {
  const chave = "editclau.cards." + aba, padrao = { grade: { home: 280, video: 215, design: 220 }[aba], lista: aba === "video" ? 84 : 150, layG: "capa", layL: "esq" };
  let v = { ...padrao }; try { v = { ...padrao, ...JSON.parse(localStorage.getItem(chave) || "{}") }; } catch {}
  const caixa = document.createElement("div"); caixa.className = "cards-ctl";
  caixa.innerHTML = `<input type="range" step="4" aria-label="Tamanho dos cards" title="Tamanho dos cards" /><button type="button" class="ghost ico cards-padrao" title="Voltar à visualização padrão: grade, disposição e tamanhos" aria-label="Voltar à visualização padrão"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg></button><button type="button" class="ghost" title="Disposição dos cards"></button>`;
  depoisDe.after(caixa);
  const barra = caixa.firstChild, botao = caixa.lastChild, voltar = $(".cards-padrao", caixa);
  let modo = "grade";
  const aplicar = () => {
    const g = modo === "grade", lim = CARDS_VISTA[modo], lay = g ? v.layG : v.layL;
    for (const k of ["grade", "lista"]) v[k] = Math.min(CARDS_VISTA[k].max, Math.max(CARDS_VISTA[k].min, +v[k] || padrao[k]));
    alvo.classList.add("cards-vista");
    alvo.dataset.lg = v.layG; alvo.dataset.ll = v.layL;
    alvo.style.setProperty("--cg", v.grade + "px"); alvo.style.setProperty("--cl", v.lista + "px");
    // o card inteiro escala junto com o tamanho (texto, etiquetas e botões), não só a prévia: 1 no padrão de cada aba
    const escala = (f, valor, p, menor, maior) => (valor < p ? 1 - (1 - menor) * (p - valor) / (p - CARDS_VISTA[f].min) : 1 + (maior - 1) * (valor - p) / (CARDS_VISTA[f].max - p)).toFixed(3);
    alvo.style.setProperty("--ce", escala("lista", v.lista, padrao.lista, .82, 1.45));
    alvo.style.setProperty("--cz", escala("grade", v.grade, padrao.grade, .85, 1.4));
    barra.min = lim.min; barra.max = lim.max; barra.value = v[modo];
    // o ícone desenha a disposição em uso; o nome fica na dica
    const nome = (lim.lay.find((x) => x[0] === lay) || lim.lay[0])[1];
    botao.classList.add("ico");
    botao.innerHTML = iconeLayout(lay);
    botao.title = `Disposição dos cards: ${nome}`; botao.setAttribute("aria-label", botao.title);
  };
  const salvar = () => { try { localStorage.setItem(chave, JSON.stringify(v)); } catch {} aplicar(); };
  barra.oninput = () => { v[modo] = +barra.value; salvar(); };
  barra.ondblclick = () => { v[modo] = padrao[modo]; salvar(); }; // dois cliques: volta ao tamanho de fábrica
  // volta tudo desta aba: tamanhos, disposições e o formato (grade, o primeiro botão do seletor)
  voltar.onclick = () => { v = { ...padrao }; salvar(); depoisDe.querySelector("button").click(); };
  botao.onclick = (e) => {
    e.stopPropagation();
    const k = modo === "grade" ? "layG" : "layL";
    menuEm(botao, CARDS_VISTA[modo].lay.map(([id, t, d]) => [id, t, d]), (id) => { v[k] = id; salvar(); }, undefined, (m) => {
      m.classList.add("cl-menu-esc");
      m.querySelectorAll("[data-v]").forEach((b) => { b.classList.toggle("on", b.dataset.v === v[k]); b.setAttribute("aria-checked", b.dataset.v === v[k]); });
      m.querySelectorAll("[data-v]").forEach((b) => b.insertAdjacentHTML("afterbegin", iconeLayout(b.dataset.v))); // o mesmo desenho do botão
    });
  };
  return (view) => { modo = view === "lista" ? "lista" : "grade"; aplicar(); };
}

// ---------------------------------------------------------------- fundo animado: textura de pontos em onda, discreta
// Só nas listagens (Início, Vídeo, Design). Para com "reduzir movimento" do sistema (fica parada) e com a aba escondida.
const fundoLigado = () => { try { return localStorage.getItem("editclau.fundo") !== "off"; } catch { return true; } };
const fundoAnimado = (() => {
  const cv = document.getElementById("fundo-onda"); if (!cv) return { atualizar() {} };
  const g = cv.getContext("2d"), PASSO = 32, mq = matchMedia("(prefers-reduced-motion: reduce)"), reduzidoSis = () => mq.matches && (() => { try { return localStorage.getItem("editclau.leve") !== "off"; } catch { return true; } })(); // editclau.leve=off é escolha antiga de quem quis o movimento mesmo com "efeitos de animação" desligados no Windows
  let w = 0, h = 0, dpr = 1, cor = [18, 185, 242], raf = 0, ultimo = 0;
  const ativo = () => document.body.classList.contains("bg-onda") && fundoLigado() && !document.hidden;
  const medir = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2); w = innerWidth; h = innerHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + "px"; cv.style.height = h + "px";
    const m = corTema("--c1").match(/#([0-9a-f]{6})/i); if (m) cor = [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
  };
  const desenhar = (t) => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const s = t / 1000, nx = Math.ceil(w / PASSO) + 1, ny = Math.ceil(h / PASSO) + 1;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = i * PASSO, y = j * PASSO;
      const v = (Math.sin(x * 0.011 + s * 0.55) + Math.sin(y * 0.014 - s * 0.4) + Math.sin((x + y) * 0.007 + s * 0.3) + 3) / 6; // 0..1: ondas que se cruzam devagar
      g.fillStyle = `rgba(${cor[0]},${cor[1]},${cor[2]},${(0.04 + 0.22 * v * v).toFixed(3)})`;
      g.beginPath(); g.arc(x, y, 0.7 + 1.5 * v, 0, 6.2832); g.fill();
    }
  };
  const passo = (ts) => { raf = 0; if (!ativo()) return; if (ts - ultimo >= 50) { ultimo = ts; desenhar(ts); } raf = requestAnimationFrame(passo); }; // ~20 quadros/s: leve
  const atualizar = () => {
    const on = ativo(); cv.style.display = on ? "block" : "none"; cancelAnimationFrame(raf); raf = 0;
    if (!on) return;
    medir(); if (reduzidoSis()) desenhar(0); else raf = requestAnimationFrame(passo);
  };
  window.addEventListener("resize", () => { if (ativo()) { medir(); if (reduzidoSis()) desenhar(0); } });
  document.addEventListener("visibilitychange", atualizar);
  return { atualizar };
})();
ligarRodapeLateral();

route(); // por último: as constantes do banco precisam existir antes
verificarPrimeiraVez(); // PC novo: assistente Bem-vindo; instalado sem editor: aviso para criar o perfil (bemvindo.js)

// Ao abrir o EditClau (05/12/2026): confere o GitHub uma vez e só avisa; quem decide atualizar é a pessoa.
// Uma vez por janela aberta (sessionStorage); sem internet ou já na versão mais nova, não aparece nada.
// Conflito na atualização (21/12/2026, opção A com a confirmação da B, escolha do editor): o caminho principal é juntar
// as duas versões com o Claude (/atualizar-editclau, pela janela de pedido do bemvindo.js); gravar por cima vira um botão
// pequeno em vermelho e pede a janela de perigo, que diz o que sai. Antes o botão principal era o "Atualizar mesmo assim" e
// o trabalho deste PC ainda não publicado saía do programa sem a pessoa perceber (aconteceu neste dia).
const PEDIDO_JUNTAR = "/atualizar-editclau Juntar a versão nova do GitHub com o que mudou neste PC, arquivo por arquivo, sem perder nada dos dois lados.";
function juntarComClaude() {
  bvPedirClaude(PEDIDO_JUNTAR, { titulo: "Juntar com o Claude", nota: "O Claude junta as duas versões e religa o EditClau no fim." });
}
const avisoPorCima = () => avisoUi("erro", "Gravar por cima tira o trabalho daqui", "O que você mudou nesses arquivos e ainda não publicou sai do programa e fica só na cópia de segurança.");
function confirmarPorCima(conflitos = []) {
  return new Promise((fim) => {
    const m = document.createElement("div"); m.className = "modal";
    const n = conflitos.length, qual = n === 1 ? "1 arquivo" : n + " arquivos";
    m.innerHTML = `<div class="in refform"><h3 style="margin-top:0" data-ico="aviso" data-perigo="">Gravar por cima ${qual}?</h3>
      <p style="margin:0">O que mudou <b>neste PC</b> nesses arquivos e ainda não foi publicado sai do programa. Fica só numa cópia de segurança em <code>backups/</code>, e voltar com ele depois é trabalho à mão. Para não perder nada, use <b>Juntar com o Claude</b>.</p>
      ${n ? `<div class="pst-list">${conflitos.map((x) => `<div class="pst"><div><b>${esc(x)}</b><span>mudou aqui e no GitHub</span></div></div>`).join("")}</div>` : ""}
      <label class="check" style="display:flex;flex-direction:row;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" data-ciente /> Entendo que o trabalho daqui nesses arquivos sai do programa</label>
      <div class="row" style="justify-content:flex-end;gap:8px"><button type="button" class="ghost" data-voltar>Voltar</button><button type="button" data-juntar>${rot("claude", "Juntar com o Claude")}</button><button type="button" class="primary perigo-btn" data-porcima disabled>Gravar por cima</button></div></div>`;
    document.body.appendChild(m);
    const sai = (v) => { m.remove(); fim(v); };
    m.addEventListener("change", (e) => { if (e.target.matches("[data-ciente]")) m.querySelector("[data-porcima]").disabled = !e.target.checked; });
    m.addEventListener("click", (e) => {
      if (e.target === m || e.target.closest("[data-voltar]")) return sai(false);
      if (e.target.closest("[data-juntar]")) { sai(false); return juntarComClaude(); }
      const b = e.target.closest("[data-porcima]"); if (b && !b.disabled) sai(true);
    });
  });
}

async function avisarVersaoNova() {
  if (window.top !== window || location.hash.startsWith("#/bem-vindo")) return;
  try { if (sessionStorage.getItem("gh-conferido")) return; sessionStorage.setItem("gh-conferido", "1"); } catch {}
  let r; try { r = await api("/api/config/github?forcar=1"); } catch { return; }
  if (!r || r.atual || r.erroVerif || r.semRepo || !r.repo || (r.estado && r.estado !== "parado")) return;
  const botao = $("#lat-config"); botao?.classList.add("tem-versao");
  // Cartão que atualiza ali mesmo (21/12/2026, opção 2 do editor): aviso → andamento → resultado com números.
  // Conflito de arquivo, erro e reinício também aparecem nele; o mesmo caminho da Configuração (POST + ?estado=1).
  const el = document.createElement("div"); el.className = "aviso-versao"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
  document.body.appendChild(el);
  const novidades = r.novidades || [], faltam = (r.ferramentas || []).filter((f) => !f.tem), mbFaltam = faltam.reduce((s, f) => s + f.mb, 0);
  let abertas = false;
  const tela = (tom, icone, titulo, sub, chip, corpo) => {
    el.className = "aviso-versao" + (tom ? " vn-" + tom : "");
    el.innerHTML = `<div class="vn-cab"><span class="vn-ic${tom ? " vn-" + tom : ""}">${ic(icone)}</span><div class="vn-tit"><b>${titulo}</b><small>${sub}</small></div>${chip || ""}</div>${corpo || ""}`;
  };
  const botoes = (...b) => `<div class="vn-bt">${b.join("")}</div>`;
  const bt = (a, texto, principal) => `<button type="button" class="bt-m ${principal ? "primary" : "ghost"}" data-a="${a}">${texto}</button>`;
  const abrirConfig = () => { try { localStorage.setItem("cfg-aba", "atualizar"); } catch {} configModal(() => { route(); mostrarUltimaAtualizacao(); }); };
  const aviso = () => {
    const lista = abertas ? novidades : novidades.slice(0, 3), mais = novidades.length - 3;
    tela("", "atualizar", "Versão nova do EditClau", "Este PC está desatualizado",
      novidades.length ? `<span class="pi-chip soma">${novidades.length} ${novidades.length > 1 ? "novidades" : "novidade"}</span>` : "",
      (novidades.length ? `<ul class="vn-lista">${lista.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>${mais > 0 ? `<button type="button" class="vn-mais" data-a="mais">${abertas ? "Ver menos" : `Ver as outras ${mais}`}${ic(abertas ? "cima" : "baixo")}</button>` : ""}`
        : r.mensagem ? `<p class="vn-msg">O que veio: ${esc(r.mensagem)}</p>` : "")
      + (faltam.length ? `<p class="vn-msg">Também baixa ${faltam.length} ferramenta${faltam.length > 1 ? "s" : ""} que faltam${faltam.length > 1 ? "m" : ""} neste PC (~${mbFaltam} MB).</p>` : "")
      + botoes(bt("depois", "Depois"), bt("ir", rot("importar", "Atualizar agora"), true)));
  };
  const andar = (pct, etapa) => {
    pct = Math.max(1, Math.min(100, Math.round(pct || 0)));
    if (!el.querySelector(".gh-barra")) {
      tela("", "atualizar", "Atualizando o EditClau…", "Começando", `<span class="pi-chip soma" data-pct></span>`,
        `<div class="gh-barra" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="vn-msg">Se o programa mudar, o EditClau reinicia sozinho no fim.</p>`);
      el.querySelector(".vn-ic").classList.add("gira");
    }
    el.querySelector("small").textContent = etapa || "Atualizando…";
    el.querySelector("[data-pct]").textContent = pct + "%";
    el.querySelector(".gh-barra").setAttribute("aria-valuenow", pct);
    el.querySelector(".gh-barra i").style.width = pct + "%";
  };
  const reiniciando = () => {
    tela("", "atualizar", "Reiniciando o EditClau…", "Volta em alguns segundos", "", `<div class="cfg-prog-trilho"><i class="indef"></i></div>`);
    el.querySelector(".vn-ic").classList.add("gira");
  };
  const pronto = (res) => {
    botao?.classList.remove("tem-versao");
    const f = res?.ferramentas, nums = [[(res?.arquivos || []).length, "arquivos trocados", "novo"], [novidades.length, novidades.length === 1 ? "novidade" : "novidades", "soma"],
      [(res?.mantidos || []).length, "mantidos daqui", ""], [(f?.feitas || []).length, "ferramentas baixadas", "soma"]].filter((n, i) => i === 0 || n[0] > 0);
    tela("ok", "ok", "EditClau atualizado", "Recarregue a página para usar a versão nova", `<span class="pi-chip novo">pronto</span>`,
      `<div class="rs-nums vn-nums">${nums.map(([n, t, c]) => `<div class="rs-num ${c}"><b>${n}</b><span>${t}</span></div>`).join("")}</div>`
      + (f?.falhas?.length ? avisoUi("erro", "Não deu para baixar: " + f.falhas.map(esc).join("; "), "Tente de novo em Configuração, Atualizações.") : "")
      + (res?.backup ? `<p class="vn-msg">Cópia do que foi trocado: <code>${esc(res.backup)}</code></p>` : "")
      + botoes(bt("ver", "Ver novidades"), bt("recarregar", rot("atualizar", "Recarregar a página"), true)));
  };
  let conflitos = [];
  const conflito = (res) => {
    const c = conflitos = res?.conflitos || [];
    tela("atencao", "aviso", `Conflito em ${c.length} arquivo${c.length === 1 ? "" : "s"}`, "Mudaram aqui e também no GitHub", "",
      `<p class="vn-msg">${c.slice(0, 4).map((x) => `<code>${esc(x)}</code>`).join(", ")}${c.length > 4 ? ` e mais ${c.length - 4}` : ""}.</p>` + avisoPorCima()
      + botoes(`<button type="button" class="bt-p ghost perigo-btn" data-a="porcima" style="margin-right:auto">Gravar por cima…</button>`, bt("depois", "Depois"), bt("juntar", rot("claude", "Juntar com o Claude"), true)));
  };
  const erro = (msg, nota = "Nada mudou no programa daqui.") => tela("erro", "x", "A atualização parou", esc(msg || "Não deu certo"), "",
    `<p class="vn-msg">${esc(nota)}</p>` + botoes(bt("depois", "Fechar"), bt("ir", rot("atualizar", "Tentar de novo"), true)));
  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
  // o servidor reinicia sozinho quando o programa muda: espera ele voltar e mostra o resultado (a página só recarrega quando a pessoa quiser)
  const esperarVolta = async (res) => {
    reiniciando(); await espera(1500);
    for (let i = 0; i < 60 && el.isConnected; i++) {
      try { const x = await fetch("/api/banco", { cache: "no-store" }); if (x.ok) return pronto(res); } catch {}
      await espera(500);
    }
    if (el.isConnected) erro("O EditClau não voltou sozinho", "Religue pelo atalho \"EditClau (servidor)\" ou pelo Parar EditClau.vbs e depois o atalho.");
  };
  const acompanhar = async () => {
    let ultimo = null, falhas = 0, parados = 0;
    while (el.isConnected) {
      await espera(700);
      let n; try { n = await api("/api/config/github?estado=1"); falhas = 0; } catch { if (++falhas >= 2) return esperarVolta(ultimo?.resultado); continue; }
      if (n.estado === "rodando") { ultimo = n; parados = 0; andar(n.pct, n.etapa); }
      else if (n.estado === "reiniciando") return esperarVolta(n.resultado);
      else if (n.estado === "pronto") return pronto(n.resultado);
      else if (n.estado === "confirmar") return conflito(n.resultado);
      else if (n.estado === "erro") return erro(n.erro);
      else if (ultimo) return esperarVolta(ultimo.resultado); // voltou "parado": o servidor já reiniciou no meio
      else if (++parados > 6) return erro("A atualização não começou");
    }
  };
  const iniciar = async (confirmar) => {
    andar(1, "Começando");
    try { await api("/api/config/github", { method: "POST", body: { confirmar } }); } catch (er) { return erro(er.message, "Nada mudou no programa daqui."); }
    acompanhar();
  };
  el.onclick = (e) => {
    const b = e.target.closest("[data-a]"); if (!b) return;
    const a = b.dataset.a;
    if (a === "depois") return el.remove();
    if (a === "mais") { abertas = !abertas; return aviso(); }
    if (a === "ir") return iniciar(false);
    if (a === "juntar") { el.remove(); return juntarComClaude(); }
    if (a === "porcima") return confirmarPorCima(conflitos).then((sim) => sim && iniciar(true));
    if (a === "ver") { el.remove(); return abrirConfig(); }
    if (a === "recarregar") return location.reload();
  };
  aviso();
}


// Topo parado (11/12/2026, pedido do editor): em Início, Vídeo, Board de Nós, Banco visual (com Marcas), Banco de áudio e Ajuda
// o título, as abas e a barra ficam no .topo-fixo, parado; só a .area-rola embaixo rola (CSS no app.css). --topo-h guarda
// a altura do topo (usada na árvore de pastas dos Meus assets).
(() => {
  let atual = null, ro = null;
  const medir = () => document.documentElement.style.setProperty("--topo-h", atual?.isConnected ? atual.offsetHeight + "px" : "0px");
  const pegar = () => {
    const t = document.querySelector("#app > .topo-fixo");
    if (t === atual) return t;
    atual = t; ro?.disconnect(); ro = null;
    if (t) { ro = new ResizeObserver(medir); ro.observe(t); }
    medir(); return t;
  };
  // a página não rola: quem rola é a .area-rola embaixo do topo. Redesenhar a mesma tela (atualização, marcar item) trocava
  // a área por uma nova lá no começo; volta à posição de antes se a rota é a mesma.
  let memo = { rota: "", y: 0 }, areaAtual = null;
  document.addEventListener("scroll", (e) => {
    const a = e.target; if (!a?.classList) return;
    if (a.classList.contains("area-rola") || a.classList.contains("mg-rola")) a.classList.toggle("rolada", a.scrollTop > 2); // esmaece sob o topo
    if (a.classList.contains("area-rola")) memo = { rota: location.hash, y: a.scrollTop };
  }, true);
  const mudou = () => {
    pegar();
    const a = document.querySelector("#app > .area-rola");
    if (a && a !== areaAtual) { areaAtual = a; if (memo.rota === location.hash && memo.y) a.scrollTop = memo.y; else memo = { rota: location.hash, y: 0 }; }
    if (!a) areaAtual = null;
  };
  const raiz = document.getElementById("app");
  if (raiz) new MutationObserver(mudou).observe(raiz, { childList: true });
})();
