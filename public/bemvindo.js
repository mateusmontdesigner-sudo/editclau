// EditClau - Criado por Mateus Silva, 2026
// EditClau — Bem-vindo (15/11/2026): assistente da primeira abertura num PC novo, passo a passo, só com cliques.
// O "Instalar EditClau.cmd" deixa CONFIG.instalacao.pendente; a abertura do app traz para #/bem-vindo e o editor
// segue em Próximo: perfil (novo ou trazido de outro PC), conferência, pastas, opcionais e o resumo. Também mostra o aviso
// "Quem é o editor deste PC?" quando o EditClau já está instalado mas ninguém definiu o editor.
// Conferência (15/11/2026): tudo o que a edição usa (Node 22+, FFmpeg, Git Bash, app do Claude, HyperFrames e o Chrome dele,
// Python com yt-dlp/faster-whisper/numpy, modelo de transcrição, skill assistir-video). O que faltar vai num pedido ao Claude
// ("Resolver com o Claude", regras/instalacao.md) e a lista confere sozinha a cada 4 s; só o que é da pessoa (app do Claude,
// login, conectores) vira passo a passo na tela.
// Carregado antes do app.js; usa api, $, esc, toast, ic, rot, fmtDate e escolherCaminho do app.js na hora do clique.

const BV = { passo: 0, estado: null, chec: null, modo: "novo", nome: "", perfil: null, lendo: "", erroPerfil: "", projetos: "", audio: "", opcoes: { ditado: true, startup: true, desktop: true, hyperframes: true, mod: false }, resultado: null, timer: 0, checando: false };

const BV_PASSOS = [
  { id: "inicio", titulo: "Boas-vindas" },
  { id: "nome", titulo: "Seu perfil" },
  { id: "conferir", titulo: "Conferência" },
  { id: "pastas", titulo: "Pastas" },
  { id: "opcoes", titulo: "Opcionais" },
  { id: "fim", titulo: "Pronto" },
];
const bvLinha = (estado, titulo, detalhe, acao = "") => `<div class="bv-item ${estado}"><span class="bv-st">${estado === "ok" ? ic("ok") : estado === "esp" ? "…" : estado === "opc" ? "–" : ic("aviso")}</span><div><b>${titulo}</b><span>${detalhe}</span></div>${acao}</div>`;
const bvCap = (s) => String(s || "").replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();

// o que a edição precisa neste PC. falta = como o item entra no pedido ao Claude; humano = só a pessoa resolve
function bvItens(c) {
  if (!c) return [];
  const hf = c.hyperframes || {}, pk = c.pacotes || {}, faltaPk = c.pacotes ? Object.keys(pk).filter((k) => !pk[k]) : ["yt-dlp", "faster-whisper", "numpy"];
  const hfEsp = ["verificando", "chrome", "nao"].includes(hf.estado), pt = c.portateis || {}, port = (k) => (pt[k] ? " · portátil" : "");
  return [
    { id: "node", t: "Node.js", ok: !!c.nodeOk, det: c.nodeOk ? esc(c.node) + port("node") : `${esc(c.node)}: o HyperFrames precisa da versão 22 ou mais nova`, falta: `Node.js 22 ou mais novo (o deste PC é ${c.node})` },
    { id: "ffmpeg", t: "FFmpeg", ok: !!c.ffmpeg, det: c.ffmpeg ? "instalado" + port("ffmpeg") : "não encontrado: sem ele não há render, faixas nem prévias do banco", falta: "FFmpeg (com o ffprobe)" },
    { id: "git", t: "Git (Git Bash)", ok: !!c.git, det: c.git ? "instalado" + port("git") : "não encontrado: os scripts do banco visual e os comandos do Claude usam", falta: "Git (Git Bash)" },
    { id: "claude", t: "App do Claude", ok: !!c.claude, humano: true, det: c.claude ? "instalado (confira se você entrou na sua conta)" : "não encontrado: instale o app para desktop e entre na sua conta" },
    // o chat do EditClau abre o Claude Code deste PC (o instalado à parte ou o que vem dentro do app) e precisa da conta entrada nele,
    // que é um login à parte do app: só a pessoa faz (claude auth login)
    (() => {
      const cc = c.claudeCode || {};
      return { id: "claudecode", t: "Claude Code (o chat do EditClau)", ok: !!(cc.achou && cc.logado !== false), humano: true,
        det: !cc.achou ? "não encontrado: instale o app do Claude (ele traz o Claude Code) ou rode <code>npm install -g @anthropic-ai/claude-code</code>"
          : cc.logado === false ? `falta entrar na conta: clique em <b>Entrar</b>, faça o login no navegador e cole aqui o código que a página mostrar`
            : cc.logado === null ? "instalado (não consegui conferir o login agora)" : "instalado e com a conta entrada" };
    })(),
    { id: "hf", t: "HyperFrames (o motor dos vídeos)", ok: hf.estado === "ok", esp: hfEsp, auto: true,
      det: hf.estado === "ok" ? "pronto (" + esc(hf.versao) + "), com o Chrome que renderiza" : hf.estado === "chrome" ? "baixando o Chrome que renderiza os vídeos (~150 MB): pode levar alguns minutos" : hfEsp ? "baixando e conferindo: pode levar um minuto na primeira vez" : "não deu agora (" + esc(hf.erro || "sem resposta") + "); confira a internet",
      falta: "HyperFrames e o Chrome dele (npx hyperframes browser ensure)" },
    { id: "python", t: "Python", ok: !!c.python, det: c.python ? esc(c.python) + port("python") : "não encontrado: para o Claude assistir vídeos de links e cadastrar referências", falta: "Python 3.12" },
    { id: "pacotes", t: "Baixar e transcrever vídeos (yt-dlp, faster-whisper, numpy)", ok: !!c.pacotes && !faltaPk.length, det: c.pacotes && !faltaPk.length ? "instalados" : c.python ? "faltam: " + faltaPk.join(", ") + " (~150 MB)" : "precisa do Python", falta: "pacotes do Python: " + faltaPk.join(", ") },
    { id: "modelo", t: "Modelo de transcrição (~1,5 GB)", ok: !!c.modelo, det: c.modelo ? "baixado" : "ainda não baixado: o instalador baixa por último (a janela dele fica aberta até terminar); senão, baixa no primeiro vídeo assistido", falta: "modelo de transcrição do faster-whisper (medium, ~1,5 GB)" },
    { id: "skill", t: "Skill assistir-video", ok: !!c.skillAssistir, det: c.skillAssistir ? "instalada no Claude" : "ainda não copiada para o Claude", falta: "skill assistir-video em ~/.claude/skills (o servidor do EditClau copia ao ligar)" },
  ];
}
const bvFaltando = (c) => bvItens(c).filter((i) => !i.ok && !i.humano && !i.esp);

// cartão "Este PC" (16/12/2026): se a máquina aguenta, com cor por item. Usado na Conferência e em Configuração › Manutenção.
const PC_NIVEL = { ok: "ótimo", min: "mínimo", baixo: "abaixo", opc: "opcional" };
const PC_ICONE = {
  memoria: '<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 7V4m5 3V4m5 3V4M7 20v-3m5 3v-3m5 3v-3"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="10" y="10" width="4" height="4" rx="1"/><path d="M9 6V3m6 3V3M9 21v-3m6 3v-3M6 9H3m3 6H3m18-6h-3m3 6h-3"/>',
  disco: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 14h18M7 16.5h.01M10.5 16.5h.01"/>',
  placa: '<path d="M3 5v15"/><rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="14" cy="12" r="2.8"/><path d="M7 10v4"/>',
};
function estePcHtml(pc) {
  if (!pc || !pc.itens) return "";
  const tem = (n) => pc.itens.filter((i) => i.nivel === n);
  const baixo = tem("baixo"), min = tem("min");
  const [cls, txt] = baixo.length ? ["baixo", "abaixo do mínimo: pode travar ou demorar muito"] : min.length ? ["min", "roda, com o render mais lento"] : ["ok", "roda bem"];
  return `<div class="pc-cartao"><div class="pc-topo"><b>Este PC</b><span class="pc-res ${cls}">${txt}</span></div>
    <div class="pc-grade">${pc.itens.map((i) => `<div class="pc-item ${i.nivel}" title="${esc(i.dica)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PC_ICONE[i.id] || ""}</svg><small>${esc(i.t)}</small><b>${esc(i.valor)}</b><em>${PC_NIVEL[i.nivel] || ""}</em></div>`).join("")}</div></div>`;
}

// caixa do que falta: com o app do Claude, um botão que pede a ele; sem o app, o passo a passo na tela
// ferramentas que o próprio EditClau baixa (ferramentas.json, sem administrador): botão antes de pedir ao Claude
const BV_BAIXAVEIS = ["ffmpeg", "git", "python", "pacotes", "modelo"];
function bvCaixaBaixar(c) {
  if (!c || !BV.repo) return "";
  if (BV.baixando) return `<div class="bv-resolver"><div><b>Baixando as ferramentas…</b><span>${esc(BV.baixando.etapa || "Começando")}</span><div class="gh-barra" style="margin-top:6px"><i style="width:${Math.max(2, BV.baixando.pct || 0)}%"></i></div></div></div>`;
  const f = bvFaltando(c).filter((i) => BV_BAIXAVEIS.includes(i.id));
  if (!f.length) return BV.erroBaixar ? avisoUi("erro", "Não deu para baixar", esc(BV.erroBaixar)) : "";
  return `<div class="bv-resolver"><div><b>O EditClau baixa sozinho: ${f.map((i) => esc(i.t.replace(/\s*\(.*\)$/, ""))).join(", ")}</b><span>Versões portáteis, sem administrador. Pode levar alguns minutos.${BV.erroBaixar ? " Última tentativa: " + esc(BV.erroBaixar) : ""}</span></div>
    <button class="primary" data-bv="baixar">${rot("importar", "Baixar o que falta")}</button></div>`;
}
// o ditado baixa em segundo plano; a tela final mostra o andamento
async function bvDitado() {
  try { BV.ditado = await api("/api/ditado/instalar", { method: "POST" }); } catch (e) { BV.ditado = { instalacao: { estado: "erro", erro: e.message } }; }
  while (BV.ditado.instalacao?.estado === "rodando") {
    bvDesenhar();
    await new Promise((r) => setTimeout(r, 1500));
    try { BV.ditado = await api("/api/ditado"); } catch {}
  }
  bvDesenhar();
}
function bvLinhaDitado() {
  const i = BV.opcoes.ditado && BV.ditado?.instalacao;
  if (!i) return "";
  if (i.estado === "rodando") return bvLinha("esp", "Baixando o ditado por voz", esc(`${i.etapa}… ${i.pct}%`));
  if (i.estado === "erro") return bvLinha("erro", "Ditado por voz", esc(i.erro) + " Clique em Ditar numa nota para tentar de novo.");
  return bvLinha("ok", "Ditado por voz pronto", "Botão Ditar nas notas da revisão.");
}
async function bvBaixar() {
  BV.erroBaixar = ""; BV.baixando = { etapa: "Começando", pct: 1 }; bvDesenhar();
  try { await api("/api/config/github", { method: "POST", body: { soFerramentas: true } }); }
  catch (e) { BV.baixando = null; BV.erroBaixar = e.message; return bvDesenhar(); }
  for (;;) {
    await new Promise((r) => setTimeout(r, 1000));
    let r; try { r = await api("/api/config/github?estado=1"); } catch { continue; }
    if (r.estado !== "rodando") { BV.baixando = null; BV.erroBaixar = r.estado === "erro" ? r.erro : (r.resultado?.ferramentas?.falhas || []).join("; "); break; }
    BV.baixando = { etapa: r.etapa, pct: r.pct }; bvDesenhar();
  }
  await bvChecar(); bvDesenhar();
}
function bvCaixaFalta(c, falhas = []) {
  const f = bvFaltando(c);
  if (!c) return "";
  const baixar = bvCaixaBaixar(c);
  if (baixar) return baixar;
  if (!c.claude) return `<div class="bv-guia"><b>Falta o app do Claude${f.length ? ` (e mais ${f.length} ${f.length > 1 ? "itens" : "item"})` : ""}</b>
    <ol><li>Baixe e instale o app do Claude para desktop: <a class="btn ghost" href="https://claude.ai/download" target="_blank" rel="noopener">Baixar o Claude</a></li>
      <li>Abra o app e entre na sua conta (a aba <b>Code</b> precisa aparecer).</li>
      <li>Volte aqui: esta lista confere sozinha.${f.length ? " Aí o botão <b>Resolver com o Claude</b> instala o resto para você." : ""}</li></ol>
    ${f.some((i) => ["git", "python", "pacotes", "ffmpeg", "node"].includes(i.id)) ? `<span>Ou, sem esperar o Claude: dê dois cliques de novo no <b>Instalar EditClau.cmd</b> do kit; ele instala o Git, o Python e os pacotes sozinho.</span>` : ""}</div>`;
  if (!f.length && !falhas.length) return "";
  const n = f.length + falhas.length;
  return `<div class="bv-resolver"><div><b>${n === 1 ? "Falta 1 item" : `Faltam ${n} itens`}</b><span>O Claude instala para você: o pedido já vai escrito, é só enviar. Esta lista confere sozinha e fica verde quando cada item estiver pronto.</span></div>
    <button class="primary" data-bv="claude">${rot("claude", "Resolver com o Claude")}</button></div>`;
}

function bvPrompt(c, falhas = []) {
  const app = String(BV.estado?.app || "").split("\\").join("/");
  const itens = bvFaltando(c).map((i) => "- " + i.falta);
  return `EditClau Instalação: terminar de instalar neste PC o que o assistente de boas-vindas não conseguiu sozinho.
Leia antes "${app}/regras/instalacao.md" e siga.
${itens.length ? "\nFalta:\n" + itens.join("\n") + "\n" : ""}${falhas.length ? "\nPassos do assistente que falharam:\n" + falhas.map((x) => `- ${x.t}: ${x.erro}`).join("\n") + "\n" : ""}
O assistente confere sozinho e fica verde quando cada item estiver pronto. No fim, me diga numa linha o que ficou pronto e o que não deu.`;
}

// janela do pedido (como as da Montagem): mostra o texto, copia e abre uma sessão nova do Claude na pasta do EditClau.
// opts (21/12/2026, usado também no conflito da atualização): titulo, ico e nota (frase que segue o "pedido enviado")
async function bvPedirClaude(prompt, opts = {}) {
  const nota = opts.nota ?? "Se o Windows pedir permissão durante a instalação, clique em <b>Sim</b>.";
  let copiou = false; try { await navigator.clipboard.writeText(prompt); copiou = true; } catch {}
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="in"><h3 style="margin-top:0" data-ico="${opts.ico || "claude"}">${esc(opts.titulo || "Resolver com o Claude")}</h3>
    <p class="sub" data-st>Abrindo o Claude com o pedido…</p><pre>${esc(prompt)}</pre>
    <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Fechar</button><button data-de-novo>${rot("claude", "Abrir no Claude")}</button><button class="primary" data-c>${rot("copiar", copiou ? "Copiar de novo" : "Copiar mensagem")}</button></div></div>`;
  document.body.appendChild(m);
  const st = m.querySelector("[data-st]");
  const abrir = async () => {
    try { const rr = await api("/api/instalacao/claude", { method: "POST", body: { prompt } }); if (rr && (rr.chatPedido || rr.motor === "chat")) { st.innerHTML = "<b>Pedido enviado no chat do EditClau.</b> " + nota; return; } st.innerHTML = "<b>Sessão nova aberta no Claude com o pedido escrito.</b> Confira e envie lá (Enter). " + nota + " Se o app não veio para a frente, use <b>Abrir no Claude</b>."; }
    catch (e) { st.innerHTML = e?.dados?.semApp ? `O app do Claude não foi encontrado. Instale em <a href="https://claude.ai/download" target="_blank" rel="noopener">claude.ai/download</a>, entre na conta e clique em <b>Abrir no Claude</b>.` : `Não abri o Claude (${esc(e.message)}). ${copiou ? "A mensagem está copiada: cole (Ctrl+V) numa sessão nova do Claude." : "Copie a mensagem e cole numa sessão nova do Claude."}`; }
  };
  m.onclick = async (e) => {
    if (e.target.closest("[data-c]")) { try { await navigator.clipboard.writeText(prompt); toast("Mensagem copiada"); } catch { toast("Selecione o texto e copie com Ctrl+C"); } }
    if (e.target.closest("[data-de-novo]")) await abrir();
    if (e.target.closest("[data-x]") || e.target === m) m.remove();
  };
  await abrir();
}

function bvCorpoPerfil(e) {
  const p = BV.perfil;
  const escolha = `<div class="bv-escolha">
      <button class="${BV.modo === "novo" ? "on" : ""}" data-bv="perfil-novo"><b>Sou novo no EditClau</b><span>Cria um perfil com o seu nome. Até aprender o seu gosto, o Claude segue o padrão da equipe.</span></button>
      <button class="${BV.modo === "trazer" ? "on" : ""}" data-bv="perfil-trazer"><b>Já tenho perfil em outro PC</b><span>Traz o seu gosto de edição, as lições das revisões e as receitas.</span></button></div>`;
  if (BV.modo === "novo") return `
    <h2>Seu perfil de editor</h2>
    <p>No perfil o Claude guarda o seu gosto de edição e aprende com as suas revisões.</p>${escolha}
    <label class="bv-campo">Seu nome<input id="bv-nome" value="${esc(BV.nome)}" placeholder="ex.: Ana" autocomplete="off" /></label>
    ${e.editor ? `<p class="hint">Este PC já tem o perfil de <b>${esc(e.editor)}</b>. Mantenha o nome para continuar com ele.</p>` : ""}`;
  const quando = p?.exportadoEm ? (typeof fmtDate === "function" ? fmtDate(Date.parse(p.exportadoEm)) : new Date(p.exportadoEm).toLocaleString("pt-BR")) : "";
  return `
    <h2>Seu perfil de editor</h2>
    <p>No perfil o Claude guarda o seu gosto de edição e aprende com as suas revisões.</p>${escolha}
    ${p ? `<div class="bv-pasta"><div><b>Perfil de ${esc(p.editor)}</b><span style="font-family:inherit">${p.licoes} ${p.licoes === 1 ? "lição" : "lições"} · ${p.receitas} ${p.receitas === 1 ? "receita" : "receitas"}${p.skill ? " · skill " + esc(p.skill) : ""}</span><small>Exportado${quando ? " em " + esc(quando) : ""}${p.computador ? " no PC " + esc(p.computador) : ""}. Entra junto ao clicar em Instalar; o programa e as pastas daqui não mudam.</small></div>
        <div class="row"><button class="ghost" data-bv="perfil-arquivo">Trocar</button><button class="ghost" data-bv="perfil-desistir">Tirar</button></div></div>`
    : BV.lendo ? `<div class="bv-lista">${bvLinha("esp", "Lendo o perfil…", esc(BV.lendo) + ": pode levar alguns segundos se o banco visual for grande")}</div>`
    : `<ol class="bv-passos"><li>No outro PC, abra o EditClau em <b>Configuração → Exportar daqui → Meu perfil</b>: ele salva um arquivo <code>.json</code>.</li>
        <li>Traga o arquivo para este PC (pendrive, Google Drive, e-mail).</li>
        <li>Clique abaixo e escolha o arquivo.</li></ol>
      <button class="primary" data-bv="perfil-arquivo">Escolher o arquivo do perfil…</button>
      ${BV.erroPerfil ? avisoUi("erro", "Não deu para ler o perfil", esc(BV.erroPerfil)) : ""}`}
    <input type="file" id="bv-arq" accept=".json,application/json" hidden />`;
}

function bvCorpo() {
  const e = BV.estado || {}, c = BV.chec, p = BV_PASSOS[BV.passo].id;
  if (p === "inicio") return `
    <h2>Bem-vindo ao EditClau</h2>
    <p>A central de edição com o Claude: <b>você decide e revisa</b>, o <b>Claude edita</b> o vídeo, e o EditClau organiza o pedido, mostra o resultado e entrega as faixas para o seu programa de edição.</p>
    <ol class="aj-ciclo" style="margin:16px 0"><li><b>Montagem</b>Briefing e estilos</li><li><b>Claude monta</b>Com o pedido pronto</li><li><b>Revisão</b>Notas no quadro</li><li><b>Entrega</b>Faixas ou MP4</li></ol>
    <p class="hint">${e.novo === false ? "O programa já foi atualizado. Faltam poucos passos para deixar tudo em ordem." : "Em 4 passos curtos deixamos tudo pronto. É só ir clicando em Próximo: nada para digitar no Claude."}</p>`;
  if (p === "nome") return bvCorpoPerfil(e);
  if (p === "conferir") {
    if (!c) return `<h2>Conferindo este computador…</h2><p class="hint">Um instante.</p>`;
    const itens = bvItens(c);
    const acao = (i) => i.id === "hf" && !i.ok && !i.esp ? `<button class="ghost" data-bv="rechecar-hf">Tentar de novo</button>` : i.id === "claude" && !i.ok ? `<a class="btn ghost" href="https://claude.ai/download" target="_blank" rel="noopener">Baixar</a>` : i.id === "claudecode" && !i.ok && c.claudeCode?.achou ? `<button class="primary" data-bv="entrar">Entrar</button>` : "";
    return `
    <h2>Conferindo este computador</h2>
    <p>O EditClau confere tudo o que a edição usa. O que faltar, o Claude instala para você com um clique.</p>
    ${estePcHtml(BV.pc)}
    ${bvCaixaFalta(c)}
    <div class="bv-lista">${itens.map((i) => bvLinha(i.ok ? "ok" : i.esp ? "esp" : "erro", i.t, i.det, acao(i))).join("")}</div>
    ${itens.some((i) => !i.ok) ? `<p class="hint">Dá para seguir e resolver depois: o resumo do fim mostra o que ainda faltar.</p><button class="ghost" data-bv="rechecar">Verificar de novo</button>` : ""}`;
  }
  if (p === "pastas") return `
    <h2>Onde ficam os seus arquivos?</h2>
    <div class="bv-pasta"><div><b>Pasta dos projetos de vídeo</b><span>${esc(BV.projetos)}</span><small>O EditClau procura os projetos aqui (e nas subpastas). Se não existir, ele cria.</small></div><button class="ghost" data-bv="pasta-proj">Escolher outra</button></div>
    <div class="bv-pasta"><div><b>Músicas e efeitos sonoros <i class="mute">(opcional)</i></b><span>${BV.audio ? esc(BV.audio) : "nenhuma pasta escolhida"}</span><small>Vira o Banco de áudio. Dá para acrescentar depois.</small></div><div class="row"><button class="ghost" data-bv="pasta-audio">${BV.audio ? "Trocar" : "Escolher"}</button>${BV.audio ? `<button class="ghost" data-bv="sem-audio">Tirar</button>` : ""}</div></div>`;
  if (p === "opcoes") {
    const op = (k, titulo, det, dis) => `<label class="bv-op ${dis ? "off" : ""}"><input type="checkbox" data-op="${k}" ${BV.opcoes[k] && !dis ? "checked" : ""} ${dis ? "disabled" : ""}/><div><b>${titulo}</b><span>${det}</span></div></label>`;
    return `
    <h2>Opcionais</h2>
    <p>Já deixamos marcado o recomendado. Desmarque o que não quiser.</p>
    ${op("hyperframes", "Ligar o HyperFrames no Claude", "O Claude precisa dele para editar os vídeos. Na próxima vez que você abrir o app do Claude, ele instala sozinho.")}
    ${op("ditado", "Ditado por voz nas notas", "Fale em vez de digitar. Usa o modelo de transcrição do EditClau; com placa NVIDIA, baixa mais 0,9 GB para ficar rápido.")}
    ${op("startup", "Ligar o EditClau junto com o Windows", "Ele fica pronto em segundo plano, sem janela.")}
    ${op("desktop", "Atalho EditClau na Área de Trabalho", "Para abrir com dois cliques.")}
    ${op("mod", "Faixa de consumo do Claude", "Mostra acima do chat o nome da sessão, o contexto e o limite de uso. Dá para ligar depois em Configuração.")}`;
  }
  // fim
  const r = BV.resultado;
  if (!r) return `<h2>Instalando…</h2><p class="hint">Regras do programa, perfil e pastas. Leva alguns segundos.</p>`;
  const falhas = r.passos.filter((x) => !x.ok), faltam = bvItens(c).filter((i) => !i.ok);
  const tudo = !falhas.length && !faltam.length;
  return `
    <h2>${tudo ? `Tudo pronto${BV.nome ? ", " + esc(BV.nome.split(/\s+/)[0]) : ""}!` : "Quase tudo pronto"}</h2>
    <div class="bv-lista">${r.passos.map((x) => bvLinha(x.ok ? "ok" : "erro", esc(x.t), x.ok ? "" : esc(x.erro))).join("")}${bvLinhaDitado()}</div>
    ${bvCaixaFalta(c, falhas)}
    ${faltam.length ? `<h3 class="bv-sub">Ainda falta neste PC</h3><div class="bv-lista">${faltam.map((i) => bvLinha(i.esp ? "esp" : "erro", i.t, i.det)).join("")}</div>` : ""}
    <h3 class="bv-sub">Para terminar</h3>
    <div class="bv-lista">
      ${BV.opcoes.hyperframes ? bvLinha(BV.chec?.plugin ? "ok" : "opc", "Abra o app do Claude uma vez", "Ele termina de instalar o HyperFrames (as skills de vídeo) sozinho.") : ""}
    </div>
    <p class="hint">Dúvidas a qualquer hora: botão <b>?</b> no rodapé da barra lateral.</p>
    <div class="bv-fim"><a class="btn primary" href="#/guia/montagem/1">Fazer o tutorial da Montagem</a><a class="btn" href="#/">Ir para o Início</a></div>`;
}

function bvDesenhar() {
  const alvo = $("#bv-alvo"); if (!alvo) return;
  const ult = BV.passo === BV_PASSOS.length - 1, id = BV_PASSOS[BV.passo].id;
  alvo.innerHTML = `
    <div class="bv-topo"><img src="/static/logo-horizontal.png" alt="EditClau" onerror="this.remove()"/><span>Passo ${BV.passo + 1} de ${BV_PASSOS.length} · ${BV_PASSOS[BV.passo].titulo}</span></div>
    <div class="tt-barra">${BV_PASSOS.map((q, k) => `<button class="${k < BV.passo ? "feito" : k === BV.passo ? "atual" : ""}" disabled title="${q.titulo}"></button>`).join("")}</div>
    <div class="box bv-corpo">${bvCorpo()}</div>
    ${ult ? "" : `<div class="tt-nav"><button class="ghost" data-bv="voltar" ${BV.passo ? "" : "disabled"}>← Voltar</button><span></span>
      <button class="primary" data-bv="proximo">${id === "opcoes" ? "Instalar" : id === "inicio" ? "Começar" : "Próximo →"}</button></div>`}`;
  const n = $("#bv-nome"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); n.oninput = () => { BV.nome = n.value; }; n.onkeydown = (ev) => { if (ev.key === "Enter") bvProximo(); }; }
}

// seletor de pasta do Windows; se ele não abrir (PC novo ainda sem o componente nativo), usa o navegador de pastas do EditClau
async function bvEscolherPasta(titulo, atual) {
  try { const r = await api("/api/escolher-pasta", { method: "POST", body: { titulo, dir: atual || "" } }); if (!r.erro) return r.path || null; } catch {}
  return escolherCaminhoModal("pasta", titulo);
}

// confere o PC; redesenha só nas telas que mostram a conferência e só se algo mudou (sem piscar a cada 4 s)
async function bvChecar(hf) {
  if (BV.checando) return; BV.checando = true;
  try { const novo = await api("/api/instalacao/checar" + (hf ? "?hf=1" : "")); const mudou = JSON.stringify(novo) !== JSON.stringify(BV.chec); BV.chec = novo;
    if (mudou && ["conferir", "fim"].includes(BV_PASSOS[BV.passo].id) && !(BV_PASSOS[BV.passo].id === "fim" && !BV.resultado)) bvDesenhar(); }
  catch {} finally { BV.checando = false; }
}

// perfil de outro PC: o arquivo vai cru para o servidor (pode ter centenas de MB com o banco visual), que confere e guarda
async function bvEnviarPerfil(f) {
  if (!f) return;
  BV.lendo = f.name; BV.erroPerfil = ""; bvDesenhar();
  try {
    const r = await fetch("/api/instalacao/perfil", { method: "POST", headers: { "Content-Type": "application/json" }, body: f });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || r.statusText || "arquivo inválido");
    BV.perfil = j; BV.nome = j.editor;
  } catch (e) { BV.erroPerfil = e.message; BV.perfil = null; }
  BV.lendo = ""; bvDesenhar();
}

async function bvProximo() {
  const id = BV_PASSOS[BV.passo].id;
  if (id === "nome" && BV.modo === "novo" && !BV.nome.trim()) { toast("Escreva o seu nome para criar o perfil"); $("#bv-nome")?.focus(); return; }
  if (id === "nome" && BV.modo === "trazer" && !BV.perfil) { toast(BV.lendo ? "Espere terminar de ler o perfil" : "Escolha o arquivo do perfil, ou volte para “Sou novo no EditClau”"); return; }
  if (id === "opcoes") {
    BV.passo++; BV.resultado = null; bvDesenhar();
    const perfil = BV.modo === "trazer" && !!BV.perfil;
    try { BV.resultado = await api("/api/instalacao/concluir", { method: "POST", body: { nome: (perfil ? BV.perfil.editor : BV.nome).trim(), perfil, projetos: BV.projetos, audio: BV.audio || "", opcoes: BV.opcoes } }); }
    catch (e) { BV.resultado = { passos: [{ ok: false, t: "Instalação", erro: e.message }] }; }
    bvDesenhar();
    if (BV.opcoes.ditado) bvDitado();
    return bvChecar();
  }
  BV.passo = Math.min(BV_PASSOS.length - 1, BV.passo + 1);
  if (BV_PASSOS[BV.passo].id === "conferir") bvChecar();
  bvDesenhar();
}

// abertura (15/11/2026): a animação do logo em tela cheia antes do primeiro passo do Bem-vindo (só na instalação; ao
// abrir o programa não toca: o Chrome não deixa a janela do aplicativo abrir pequena como a dos programas). Tenta tocar
// com som; se o navegador bloquear (página aberta sem clique), toca muda com o botão "Ativar som". "Pular", Esc/Enter ou o
// fim do vídeo seguem para o assistente.
function bvAbertura() {
  return new Promise((fim) => {
    const o = document.createElement("div"); o.className = "bv-abertura";
    o.innerHTML = `<video src="/static/abertura-editclau.mp4" playsinline preload="auto"></video>
      <div class="bv-ab-bar"><button class="ghost" data-som hidden>${ic("som")} Ativar som</button><button class="ghost" data-pular>Pular</button></div>`;
    document.body.appendChild(o);
    const v = o.querySelector("video"), som = o.querySelector("[data-som]");
    let saiu = false;
    const sair = () => { if (saiu) return; saiu = true; o.classList.add("sai"); setTimeout(() => { o.remove(); fim(); }, 450); };
    v.onended = sair; v.onerror = sair;
    o.querySelector("[data-pular]").onclick = sair;
    som.onclick = () => { v.muted = false; v.currentTime = 0; v.play().catch(() => {}); som.hidden = true; };
    const tecla = (e) => { if (e.key === "Escape" || e.key === "Enter") { document.removeEventListener("keydown", tecla); sair(); } };
    document.addEventListener("keydown", tecla);
    v.play().catch(() => { v.muted = true; som.hidden = false; v.play().catch(sair); });
    setTimeout(sair, 15000); // segurança: nunca prende o editor na abertura
  });
}


async function renderBemVindo() {
  app.innerHTML = `<div id="bv-alvo" class="bv-wrap"></div>`;
  if (!BV.viuAbertura) { BV.viuAbertura = true; await bvAbertura(); }
  try { BV.estado = await api("/api/instalacao"); } catch { BV.estado = {}; }
  BV.repo = BV.estado.repo || "";
  const e = BV.estado;
  BV.nome = BV.nome || e.editor || bvCap(e.sugestaoNome);
  BV.projetos = BV.projetos || e.pastaProjetos || "";
  BV.audio = BV.audio || e.pastaAudio || "";
  bvDesenhar();
  bvChecar(); // já começa a conferir (o HyperFrames demora na primeira vez)
  api("/api/este-pc").then((pc) => { BV.pc = pc; if (BV_PASSOS[BV.passo].id === "conferir") bvDesenhar(); }).catch(() => {});
  // enquanto algo falta, confere de novo a cada 4 s: o que o Claude (ou o instalador) terminar fica verde sozinho
  clearInterval(BV.timer);
  BV.timer = setInterval(() => {
    const id = BV_PASSOS[BV.passo].id;
    if (!["conferir", "fim"].includes(id) || document.hidden) return;
    if (bvItens(BV.chec).some((i) => !i.ok) || (id === "fim" && !BV.chec?.plugin)) bvChecar();
  }, 4000);
  const alvo = $("#bv-alvo");
  alvo.onclick = async (ev) => {
    const b = ev.target.closest("[data-bv]"); if (!b) return;
    const a = b.dataset.bv;
    if (a === "proximo") return bvProximo();
    if (a === "voltar") { BV.passo = Math.max(0, BV.passo - 1); return bvDesenhar(); }
    if (a === "rechecar") { BV.chec = null; bvDesenhar(); return bvChecar(); }
    if (a === "rechecar-hf") { BV.chec = { ...BV.chec, hyperframes: { estado: "verificando" } }; bvDesenhar(); return bvChecar(true); }
    if (a === "baixar") return bvBaixar();
    if (a === "entrar") { await entrarNoClaude(); BV.chec = null; bvDesenhar(); return bvChecar(); }
    if (a === "claude") return bvPedirClaude(bvPrompt(BV.chec, BV_PASSOS[BV.passo].id === "fim" ? (BV.resultado?.passos || []).filter((x) => !x.ok) : []));
    if (a === "app") { await instalarComoApp(); return bvDesenhar(); }
    if (a === "perfil-novo") { BV.modo = "novo"; if (BV.perfil && BV.nome === BV.perfil.editor) BV.nome = BV.estado?.editor || BV.nome; return bvDesenhar(); }
    if (a === "perfil-trazer") { BV.modo = "trazer"; return bvDesenhar(); }
    if (a === "perfil-arquivo") return $("#bv-arq")?.click();
    if (a === "perfil-desistir") { BV.perfil = null; BV.erroPerfil = ""; try { await api("/api/instalacao/perfil", { method: "DELETE" }); } catch {} return bvDesenhar(); }
    if (a === "pasta-proj") { const p = await bvEscolherPasta("Pasta dos projetos de vídeo", BV.projetos); if (p) { BV.projetos = p; bvDesenhar(); } return; }
    if (a === "pasta-audio") { const p = await bvEscolherPasta("Pasta de músicas e efeitos", BV.audio); if (p) { BV.audio = p; bvDesenhar(); } return; }
    if (a === "sem-audio") { BV.audio = ""; return bvDesenhar(); }
  };
  alvo.onchange = (ev) => {
    if (ev.target.id === "bv-arq") return bvEnviarPerfil(ev.target.files?.[0]);
    const c = ev.target.closest("[data-op]"); if (c) BV.opcoes[c.dataset.op] = c.checked;
  };
  cleanup = () => clearInterval(BV.timer);
}

// na abertura: instalação pendente → assistente; instalado sem editor → aviso para criar o perfil (uma vez por sessão)
async function verificarPrimeiraVez() {
  let e; try { e = await api("/api/instalacao"); } catch { return; }
  if (e.pendente) { if (!/^#\/bem-vindo/.test(location.hash)) location.hash = "#/bem-vindo"; return; }
  if (e.editor) return;
  try { if (sessionStorage.getItem("editclau.semEditor")) return; } catch {}
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="in refform" style="max-width:460px">
    <h3 style="margin:0">Quem é o editor deste PC?</h3>
    <p class="sub" style="margin:0">Com o seu nome, o EditClau cria o seu <b>perfil de editor</b>: o Claude guarda ali o seu gosto e aprende com as suas revisões. Sem perfil, ele segue só o padrão da equipe.</p>
    <label>Seu nome<input id="pe-nome" value="${esc(bvCap(e.sugestaoNome))}" autocomplete="off" /></label>
    <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Agora não</button><button class="primary" data-ok>Criar meu perfil</button></div></div>`;
  document.body.appendChild(m);
  const inp = $("#pe-nome", m); inp.focus(); inp.select();
  const fechar = () => { try { sessionStorage.setItem("editclau.semEditor", "1"); } catch {} m.remove(); };
  const salvar = async () => {
    if (!inp.value.trim()) return inp.focus();
    try { const r = await api("/api/config/editor", { method: "POST", body: { nome: inp.value.trim() } }); toast("Perfil criado: " + r.nome); m.remove(); }
    catch (er) { toast("Não deu: " + er.message); }
  };
  m.onclick = (ev) => { if (ev.target.closest("[data-x]")) fechar(); else if (ev.target.closest("[data-ok]")) salvar(); };
  inp.onkeydown = (ev) => { if (ev.key === "Enter") salvar(); if (ev.key === "Escape") fechar(); };
}
