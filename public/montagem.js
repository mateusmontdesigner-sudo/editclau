// EditClau - Criado por Mateus Silva, 2026
// EditClau — aba Montagem: passo a passo da montagem visual inicial de um vídeo.
// Briefing → ritmo → legendas → transições → layouts/efeitos → cores → áudio → fechamento → resumo.
// As escolhas ficam no MONTAGEM.json da pasta do projeto; o pedido para o Claude é curto e aponta para ele.
// Carregado antes do app.js: usa $, api, esc, toast, loadCatalogo, copyText… só quando a aba abre.

const MG_ETAPAS = [
  { key: "briefing", label: "Briefing", dica: "Formato, duração, material e roteiro; o resto é opcional." },
  { key: "cenas", label: "Decupagem", dica: "Opcional. O Claude recorta as cenas pelo roteiro e corta os erros e os silêncios dos vídeos que você marcar." },
  { key: "estilo", label: "Estilo", max: 1, aviso: "um estilo por vídeo", dica: "Um estilo só para o vídeo inteiro: um estilo do banco (Motion ou Vídeo), as suas referências (link ou arquivo) ou deixe o Claude escolher. Ritmo, texto, transições, efeitos e cores seguem ele: o vídeo fica coerente. Para mudar só uma parte, abra os Ajustes do estilo." },
  { key: "ritmo", label: "Ritmo de corte", grupo: "Ajustes do estilo", max: 1, dica: "Quanto dura cada plano. Define a energia do vídeo." },
  { key: "legenda", label: "Legendas", grupo: "Ajustes do estilo", max: 2, aviso: "o banco pede no máximo 1 legenda + 1 tipografia de destaque", dica: "Uma legenda para a fala e, se quiser, uma tipografia de destaque." },
  { key: "transicoes", label: "Transições", grupo: "Ajustes do estilo", max: 3, aviso: "o banco pede 2–3 transições por vídeo", dica: "2 ou 3 transições, repetidas com intenção." },
  { key: "layouts", label: "Layouts e efeitos", grupo: "Ajustes do estilo", dica: "Cenas, cards, telas divididas e efeitos especiais. A tesoura marca o que precisa recortar a pessoa (pesa na máquina)." },
  { key: "cores", label: "Cores e fontes", grupo: "Ajustes do estilo", max: 1, aviso: "uma paleta por vídeo (uma cor de destaque)", dica: "Uma paleta. Se o cliente tem kit, o kit manda nas cores." },
  { key: "audio", label: "Áudio", dica: "Trilha e efeitos sonoros do seu Banco de áudio." },
  { key: "fechamento", label: "Fechamento / CTA", max: 1, dica: "Como o vídeo termina e o que pede para quem assiste." },
  { key: "resumo", label: "Resumo", dica: "Confira tudo e envie. O resto do caminho segue na etapa Andamento, sem trocar de tela." },
  { key: "mapa", label: "Andamento", dica: "O Claude monta o vídeo e você acompanha aqui. Esta tela atualiza sozinha; quando ela terminar, a revisão abre ao vivo, direto do projeto, sem esperar render." },
];
// tipos de vídeo: o que muda nas etapas. na = etapa que normalmente não se aplica (fica apagada); dicas = aviso por etapa.
const MG_TIPOS = [
  { key: "falado", label: "Falado", desc: "Pessoa falando para a câmera: depoimento, explicação, apresentação.", na: [], dicas: { silencios: "Vídeo falado: aqui vale a regra de corte de fala (pausas maiores que 0,2 s)." } },
  { key: "animacao", label: "Animação / motion", desc: "Só gráficos e movimento, sem filmagem de pessoa.", na: ["cenas"], dicas: { silencios: "Animação não tem fala para cortar: normalmente esta etapa não se aplica.", voz: "Animação não tem voz filmada para limpar: normalmente esta etapa não se aplica.", layouts: "Sem pessoa filmada, os layouts com recorte não se aplicam. Prefira cenas, cards e efeitos gráficos.", ritmo: "Em animação o ritmo vem do motion e da trilha, não de cortes de takes." } },
  { key: "tutorial", label: "Tutorial de tela", desc: "Narração com gravação de tela, passo a passo.", na: [], dicas: { layouts: "Em tutorial, evite recortes: destaque cliques, zooms e textos guia.", silencios: "Vale para a narração: tire as pausas da voz." } },
  { key: "produto", label: "Produto / Reels", desc: "Planos curtos do produto, b-roll e texto na tela.", na: [], dicas: { silencios: "Só se houver fala no bruto; vídeo só de imagens não precisa." } },
  { key: "institucional", label: "Institucional", desc: "Marca, equipe ou campanha: tom sóbrio e poucas transições.", na: [], dicas: { cores: "Institucional: se o cliente tem kit, o kit manda nas cores e nas fontes." } },
];
const mgTipo = (m) => MG_TIPOS.find((t) => t.key === m.briefing?.tipo) || null;
// Trilho (04/12/2026): "gravacao" (filmagem, o caminho de sempre) ou "animacao" (sem bruto). Projeto antigo com tipo
// "animacao" já conta como trilho de animação. O trilho só muda o começo; Andamento, revisão e exportação são iguais.
const mgTrilho = (m) => m.briefing?.trilho || (m.briefing?.tipo === "animacao" ? "animacao" : "gravacao");
// etapas do trilho de animação: o Briefing vira "Roteiro", sem Decupagem; "Voz e tempo" e "Visual e cenas" no lugar dela
const MG_ETAPAS_ANIM = (() => {
  const base = Object.fromEntries(MG_ETAPAS.map((s) => [s.key, s]));
  const muda = (k, o) => ({ ...base[k], ...o });
  return [
    muda("briefing", { label: "Roteiro", dica: "Na animação o roteiro manda no vídeo: sem filmagem, é ele que diz o que aparece." }),
    { key: "tempo", label: "Voz e tempo", dica: "O que dá o tempo do vídeo: uma locução, só a trilha ou o tempo de leitura dos textos." },
    { key: "anim", label: "Visual e cenas", dica: "De que é feito o visual, quais arquivos entram e as cenas, se você já tiver ideia." },
    base.estilo,
    muda("ritmo", { label: "Ritmo e movimento", dica: "Quanto dura cada cena e quanta coisa se mexe nela. Na animação o ritmo vem do motion e da trilha, não de cortes de takes." }),
    muda("legenda", { label: "Texto na tela", dica: "Legenda da locução (se houver) e a tipografia dos textos animados." }),
    base.transicoes,
    muda("layouts", { label: "Cenas e efeitos", dica: "Cards, telas, gráficos e efeitos. Sem filmagem, os itens com recorte de pessoa não se aplicam." }),
    base.cores, muda("audio", { label: "Trilha e efeitos" }), base.fechamento, base.resumo, base.mapa,
  ];
})();
const mgEtapas = (m) => mgTrilho(m) === "animacao" ? MG_ETAPAS_ANIM : MG_ETAPAS;
// opções das etapas "Voz e tempo" e "Visual e cenas" (m.animacao): [valor, rótulo, dica]
const MG_ANIM = {
  subtipo: [["motion", "Motion / explicativo", "Gráficos, ícones e texto cinético, do banco visual e dos blocos do HyperFrames."], ["desenho", "Desenho de história", "Personagens e cenários desenhados em SVG por código (skill desenhista): grátis e local."], ["ia", "Com imagens ou vídeos de IA", "Personagens, cenas ou clipes gerados no board de Design (gerador de IA, que pode ser pago: custo antes de gerar)."]],
  tempo: [["locucao", "Locução gravada", "Você tem o áudio da narração: o vídeo segue os tempos dela."], ["locucao-ia", "Locução por IA", "O Claude gera a narração do roteiro e o vídeo segue os tempos dela."], ["trilha", "Só trilha", "Sem voz: o vídeo segue as batidas da música."], ["texto", "Só texto na tela", "Sem voz e com trilha discreta: o tempo é o de leitura."]],
  visual: [["svg", "Desenho em SVG"], ["icones", "Ícones e formas"], ["texto", "Tipografia animada"], ["graficos", "Gráficos e números"], ["fotos", "Fotos de banco"], ["ia", "Imagens de IA"], ["marca", "Logo e peças da marca"]],
};
const mgTempo = (v) => typeof v === "number" ? `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, "0")}` : String(v ?? "");
const MG_MAPA_ST = { pendente: "Plano ainda não proposto", proposto: "Plano aguardando sua aprovação", ajustar: "Ajuste pedido — aguardando o Claude", aprovado: "Plano aprovado" };
const MG_MODOS = { escolher: "Escolher", claude: "Claude sugere", pular: "Pular" };
// referências do próprio editor no Estilo (07/12/2026): links ou arquivos que valem só neste projeto, sem cadastrar no banco.
// Projeto antigo com "vídeo avulso" (etapas.estilo.avulso) vira a primeira referência.
// Receita (23/12/2026): cada texto escrito nas etapas (observação, como usar o item, como seguir o estilo, encerramento) só vai
// junto se o editor marcar na janela "Salvar receita". id: "<etapa>|obs", "<etapa>|enc" ou "<etapa>|<n do item>". As referências nunca vão.
const textosEtapas = (et) => Object.entries(et || {}).flatMap(([k, e]) => [
  { id: k + "|obs", k, nome: "", texto: e?.obs }, ...(e?.itens || []).map((i, n) => ({ id: k + "|" + n, k, nome: i.name || i.nome || i.code || "", texto: i.obs })),
  { id: k + "|enc", k, nome: "Encerramento", texto: e?.encerramento?.obs }]).filter((t) => String(t.texto || "").trim());
function etapasReceita(et, levar) { // levar: Set com os ids marcados
  const r = JSON.parse(JSON.stringify(et || {}));
  if (r.estilo) { delete r.estilo.referencias; delete r.estilo.avulso; }
  for (const [k, e] of Object.entries(r)) {
    if (!e) continue;
    if (e.obs && !levar.has(k + "|obs")) e.obs = "";
    if (e.encerramento && !levar.has(k + "|enc")) delete e.encerramento.obs;
    (e.itens || []).forEach((i, n) => { if (!levar.has(k + "|" + n)) delete i.obs; });
  }
  return r;
}
const mgRefs = (e) => e?.referencias || (e?.avulso?.arquivo ? [{ tipo: "video", ref: e.avulso.arquivo, pegar: ["tudo"], obs: e.avulso.obs || "", principal: true }] : []);
const mgRefNome = (r) => r.tipo === "link" ? r.ref.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/+$/, "").slice(0, 60) : String(r.ref).split(/[\\/]/).pop();
const MG_PEGAR = [["tudo", "Tudo"], ["ritmo", "Ritmo"], ["texto", "Texto"], ["transicoes", "Transições"], ["cores", "Cores"], ["movimento", "Movimento"], ["som", "Som"]];
const mgVazio = () => ({ versao: 1, status: "rascunho", briefing: { formato: "9:16" }, etapas: {} });
// pedido curto para o Claude montar o vídeo (aponta para a MONTAGEM.json); usado aqui e no aviso "sem prévia" dos cards
const pedidoMontagem = (nome, dir) => `/banco-visual EditClau: montar o vídeo "${nome}" conforme a montagem\n${dir}\\MONTAGEM.json`;
// projeto que ainda espera o Claude montar: sem prévia e com montagem não concluída (criado pelo EditClau ou transformado)
const aguardandoClaude = (p) => !p.videos?.some((v) => v.playable) && (p.type === "montagem" || (!!p.montagem && p.montagem.status !== "montada"));
// pedido já aberto no Claude: o card fica travado (sem revisão) até a prévia aparecer
const esperandoClaude = (p) => aguardandoClaude(p) && p.montagem?.status === "enviada";
// desfaz a espera (sessão do Claude fechada sem montar): a montagem volta a rascunho, nada mais muda
async function cancelarEspera(p) {
  const m = await api("/api/montagem?dir=" + encodeURIComponent(p.dir));
  if (m) await api("/api/montagem?dir=" + encodeURIComponent(p.dir), { method: "PUT", body: { ...m, status: "rascunho", enviada: null } });
  window.vigiaCancelou?.();
}
// abre a sessão do Claude já ligada a esta pasta (se houver) em vez de sempre abrir uma nova — é isso que faz o
// EditClau "reconhecer" que o Claude já está com o projeto aberto. O link do app não cola texto numa sessão
// existente (lá é Ctrl+V e Enter), por isso copia o pedido antes; só sem sessão nenhuma é que abre uma nova já escrita.
// Sempre mostra a janela com o pedido (09/11/2026): o link não cola texto numa sessão já aberta e o app pode não vir
// para a frente, então o editor precisa ver e copiar o que foi enviado. Mesma janela da "Revisão finalizada".
// Sem id (11/12/2026): pedido do banco visual (Pedir cadastro ao Claude), que não é de um projeto: abre na pasta do EditClau.
// Ícones dos programas de edição (11/12/2026, pedido do editor): os logos oficiais (public/programas/, fontes no
// FONTES.md) mostram onde cada entrega abre. lista = chaves de PROG_IC; outros = "+" de "e outros programas".
const PROG_IC = { premiere: ["Adobe Premiere Pro", "premiere.svg"], davinci: ["DaVinci Resolve", "davinci.svg"], capcut: ["CapCut", "capcut.svg"] };
// Montagem com cabeçalho parado (11/12/2026, pedido do editor): a página não rola; só a área de baixo (.mg-rola: etapas,
// etapa aberta e resumo) rola, numa altura que vai até o fim da janela. O cabeçalho fica igual a sempre, sem fundo por cima.
function mgAjustarRola() {
  const w = document.querySelector(".mg-rola"); if (!w) return;
  if (scrollY) scrollTo(0, 0);
  w.style.height = Math.max(260, Math.floor(innerHeight - w.getBoundingClientRect().top - 14)) + "px";
}
addEventListener("resize", mgAjustarRola);
function mgRolarPara(y) {
  const w = document.querySelector(".mg-rola"); if (w) w.scrollTop = y === "fim" ? w.scrollHeight : y;
  else scrollTo(0, y === "fim" ? document.documentElement.scrollHeight : y);
}
function progIcones(lista, outros = true) {
  return `<span class="prog-ics">${lista.map((k) => `<img src="/static/programas/${PROG_IC[k][1]}" alt="${PROG_IC[k][0]}" title="${PROG_IC[k][0]}" draggable="false" />`).join("")}${outros ? `<span class="prog-mais" title="e outros programas de edição">+</span>` : ""}</span>`;
}
// Comentário do Claude (11/12/2026, pedido do editor): todo texto que o Claude deixa para o editor sobre um pedido (resposta
// da nota na revisão, resumo da decupagem, do material, do recadastro e da marca, motivo de cada cena) aparece num
// balão de conversa, com a menção de que foi o Claude. texto = texto puro (escapado aqui); o.html = HTML já pronto
// (markdown); o.quando = data do comentário; o.mini = balão menor (listas); o.erro = o pedido falhou; o.cls = classe a mais.
function balaoIA(texto, o = {}) {
  const bruto = o.html != null ? o.html : texto;
  if (!String(bruto ?? "").trim()) return "";
  const corpo = o.html != null ? o.html : esc(String(texto));
  let quando = ""; try { if (o.quando) quando = " · " + new Date(o.quando).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }); } catch {}
  return `<div class="ia-balao${o.mini ? " mini" : ""}${o.erro ? " erro" : ""}${o.cls ? " " + o.cls : ""}"><span class="ia-av" title="Comentário deixado pelo Claude">${ic("faisca")}</span>`
    + `<div class="ia-bolha"><span class="ia-quem">${o.erro ? "O Claude não conseguiu terminar" : "Comentário do Claude"}${o.titulo ? " · " + esc(o.titulo) : ""}${esc(quando)}</span>`
    + `<div class="ia-txt${o.html != null ? " md" : ""}">${corpo}</div></div></div>`;
}
// Pedidos ao Claude (16/12/2026, pedido do editor): o pedido SAI AO CLICAR no botão. A caixinha abaixo é só um aviso leve no canto
// (sem fundo escuro, sem travar a tela): mostra o estado e deixa copiar, abrir uma sessão nova, reenviar ou ver o texto.
let _destPed = { v: "app", t: 0 };
const destinoPed = async () => { if (Date.now() - _destPed.t > 4000) _destPed = { v: (await api("/api/chat/destino").catch(() => ({ destino: "app" }))).destino, t: Date.now() }; return _destPed.v; };
// destino do pedido (chat do EditClau ou app do Claude), para os textos das telas dizerem o lugar certo
const emChat = () => { destinoPed().catch(() => {}); return _destPed.v === "chat"; };
const noChat = (r) => !!(r && (r.chatPedido || r.motor === "chat")); // a resposta do servidor diz se o pedido foi para o chat do EditClau
// o.titulo, o.prompt, o.estado (texto inicial), o.aviso (linha de atenção), o.botoes ({ copiar, nova, reabrir: rótulo|false }), o.auto (ms para sumir sozinha)
function caixaPedido(o) {
  document.querySelectorAll(".pedido-leve").forEach((x) => x.remove());
  const el = document.createElement("div"); el.className = "pedido-leve carregando"; el.setAttribute("role", "status");
  const bt = o.botoes || {};
  // ícone de estado (16/12/2026): girando enquanto abre/envia, check quando saiu, alerta quando falhou; o título não leva mais o ✔ no texto
  el.innerHTML = `<i class="pl-tempo" aria-hidden="true"></i>
    <span class="pl-ic" aria-hidden="true"><i class="pl-gira"></i><svg class="pl-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg><svg class="pl-er" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v5M12 17h.01"/><path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg></span>
    <div class="pl-corpo"><b class="pl-h">${esc(String(o.titulo || "").replace(/\s*[✔✓]\s*$/, ""))}</b>
      <p class="pl-st" data-st>${o.estado || ""}</p>${o.aviso ? `<p class="pl-av">${o.aviso}</p>` : ""}</div>
    <button class="pl-x" data-x title="Fechar" aria-label="Fechar">${ic("fechar")}</button>
    <div class="pl-b"><button data-c title="Copiar a mensagem">${rot("copiar", "Copiar")}</button>${bt.nova === false ? "" : `<button data-nova title="Abrir uma sessão nova, com o texto já escrito">${rot("novo", "Sessão nova")}</button>`}${bt.reabrir === false ? "" : `<button data-de-novo title="${esc(bt.reabrirDica || "Abrir de novo a sessão deste pedido")}">${rot("claude", bt.reabrir || "Abrir sessão")}</button>`}<button class="pl-ver" data-ver title="Ver o texto do pedido">${rot("busca", "Ver texto")}</button></div>
    <pre hidden>${esc(o.prompt)}</pre>`;
  document.body.appendChild(el);
  let timer = null;
  const sair = () => { if (el.classList.contains("saindo")) return; el.classList.add("saindo"); setTimeout(() => el.remove(), 200); };
  const parar = () => { clearTimeout(timer); timer = null; el.classList.remove("com-tempo"); };
  // a barrinha no fundo mostra quanto falta para a caixa sumir sozinha; parada com o mouse em cima
  const programa = (ms) => { parar(); if (!ms) return; el.style.setProperty("--dur", ms + "ms"); void el.offsetWidth; el.classList.add("com-tempo"); timer = setTimeout(sair, ms); };
  el.addEventListener("mouseenter", parar); el.addEventListener("mouseleave", () => { if (o._auto && !el.querySelector("pre:not([hidden])")) programa(5000); });
  return {
    el, st: el.querySelector("[data-st]"),
    estado(h, auto, tipo) {
      this.st.innerHTML = h; o._auto = auto || 0;
      const t = tipo || (/^Não abri/.test(String(h).replace(/<[^>]+>/g, "")) ? "erro" : "ok");
      el.classList.remove("carregando", "ok", "erro"); el.classList.add(t);
      programa(auto || 0);
    },
    fechar() { parar(); sair(); },
    aoClicar(fn) { el.onclick = (e) => {
      if (e.target.closest("[data-ver]")) { const p = el.querySelector("pre"); p.hidden = !p.hidden; el.classList.toggle("aberta", !p.hidden); parar(); return; }
      if (e.target.closest("[data-x]")) { parar(); sair(); return; }
      parar(); fn(e);
    }; },
  };
}
async function abrirSessaoDoProjeto(id, prompt, titulo = "Pedido ao Claude", op = {}) {
  const desde = Date.now(), rotaSes = id ? `/api/projects/${id}/sessions` : `/api/banco/sessions?desde=${desde}`, rotaCl = id ? `/api/projects/${id}/claude` : "/api/banco/claude";
  const onde = id ? "na sessão do projeto" : "numa sessão do " + nomeMotor();
  const modoChat = (await destinoPed()) === "chat";
  let copiou = false; if (!modoChat) try { await navigator.clipboard.writeText(prompt); copiou = true; } catch {} // no chat o pedido já vai enviado: não mexe na área de transferência
  const cx = caixaPedido({ titulo, prompt, aviso: op.aviso, estado: op.estado || (modoChat ? "Enviando ao chat do EditClau…" : `Abrindo ${id ? "a sessão do projeto" : "uma sessão nova"} no ${nomeMotor()}…`),
    botoes: modoChat ? { reabrir: "Enviar de novo", reabrirDica: "Enviar o pedido de novo na conversa do projeto (no chat do EditClau)" } : {} });
  const abrir = async (nova) => {
    let ses = []; if (!nova) try { ses = (await api(rotaSes)).filter((x) => !x.archived); } catch {} // conversa arquivada (no app ou pelo /clear do chat) não recebe pedido: sem outra, abre uma nova
    const alvo = (!nova && op.sessao) || ses.filter((x) => x.pedido).sort((x, y) => y.pedido - x.pedido)[0] || ses[0]; // a pedida; senão a que já trabalhou em pedidos do EditClau
    const r = await api(rotaCl, { method: "POST", body: alvo ? { session: alvo.id, prompt } : { prompt } }); // o texto vai sempre: no Chat do EditClau ele é enviado na conversa
    if (noChat(r)) { cx.estado(`<b>Enviado no chat do EditClau</b>${alvo ? `, na conversa “${esc(alvo.title || "do projeto")}”` : ", numa conversa nova do projeto"}.`, 12000); return { reaberta: !!alvo, chat: true }; }
    cx.estado(alvo ? `<b>Sessão “${esc(alvo.title || "do projeto")}” aberta.</b> ${copiou ? "A mensagem está copiada: clique na caixa do Claude, <kbd>Ctrl</kbd>+<kbd>V</kbd> e <kbd>Enter</kbd>." : "Copie a mensagem (botão Copiar) e envie lá."} Se o app não veio para a frente, use <b>Abrir sessão</b>.`
      : "<b>Sessão nova aberta com o texto.</b> Confira e envie lá.");
    return { reaberta: !!alvo, chat: false };
  };
  const falhou = (e) => cx.estado(`Não abri o ${nomeMotor()}${e?.message ? ` (${esc(e.message)})` : ""}: ${copiou ? "a mensagem está copiada, cole (Ctrl+V) " + onde + "." : "copie a mensagem (botão Copiar) e cole " + onde + "."}`);
  cx.aoClicar(async (e) => {
    if (e.target.closest("[data-c]")) { try { await navigator.clipboard.writeText(prompt); copiou = true; toast("Mensagem copiada"); } catch { toast("Abra “Ver texto”, selecione e copie com Ctrl+C"); } }
    if (e.target.closest("[data-nova]")) { try { await abrir(true); } catch (er) { if (!avisoSemClaude(er)) falhou(er); } }
    if (e.target.closest("[data-de-novo]")) { try { await abrir(false); } catch (er) { if (!avisoSemClaude(er)) falhou(er); } }
  });
  if (op.semEnviar) return { reaberta: false, copiou, chat: modoChat, semEnviar: true }; // só reabre a caixinha (o pedido já tinha sido enviado antes)
  try { const r = await abrir(false); return { reaberta: r.reaberta, copiou, chat: r.chat }; }
  catch (e) { if (e?.dados?.semApp) cx.fechar(); else falhou(e); throw e; }
}
// Trava do envio (23/12/2026): com outro pedido do projeto aberto, a montagem espera (sairia sem as cenas, o material ou o roteiro).
// Vale para todo envio e reenvio da montagem (Resumo, Andamento, Revisão, menu do card e a janela "ainda não tem prévia").
// Só entram pedidos que a tela sabe cancelar, para um pedido esquecido nunca prender o projeto.
function travaMontagem(mg) {
  const b = mg?.briefing || {}, ab = (p) => p?.status === "aguardando";
  if (ab(mg?.pedidoDecupagem)) return { tipo: "cenas", titulo: `O ${nomeMotor()} está decupando`, go: "cenas", bt: "Ver decupagem" };
  if (ab(mg?.pedidoMaterial)) return { tipo: "material", titulo: `O ${nomeMotor()} está trabalhando no material que voltou`, go: "cenas", bt: "Ver material" };
  if (ab(b.roteiroPedido) && (b.roteiroModo || "claude") === "claude") return { tipo: "roteiro", titulo: `O ${nomeMotor()} está escrevendo o roteiro`, go: "briefing", bt: "Ver roteiro" };
  return null;
}
// Pedido da montagem já enviado e o Claude trabalhando nele (mesmo detector do selo "Claude editando"): não oferece reenviar.
// O reenvio só volta se ele parar sem montar. Logo depois do envio (90 s) conta como trabalhando: a sessão ainda está abrindo.
const travaMontando = () => ({ tipo: "montando", titulo: `O ${nomeMotor()} está montando o vídeo`, texto: "A prévia aparece sozinha quando ele terminar.", go: "mapa", bt: "Ver andamento" });
async function claudeNoProjeto(id, mg) {
  if (Date.now() - (Date.parse(mg?.enviada) || 0) < 90000) return true;
  try { return !!(await api(`/api/projects/${id}/claude-ativo`)).ativo; } catch { return false; }
}
const travaProjeto = async (id, mg) => travaMontagem(mg) || (mg?.status === "enviada" && await claudeNoProjeto(id, mg) ? travaMontando() : null);
const avisoTrava = (t) => avisoUi("claude", t.titulo, t.texto || "O envio da montagem libera sozinho quando ele terminar.", `<button type="button" class="bt-p ghost" data-go="${t.go}">${rot("olho", t.bt)}</button>`);
const lerMontagem = (dir) => api("/api/montagem?dir=" + encodeURIComponent(dir)).catch(() => null);
// abre o app do Claude na pasta do projeto com o pedido escrito e marca a montagem como enviada
async function iniciarNoClaude(p) {
  const trava = await travaProjeto(p.id, await lerMontagem(p.dir)); // confere de novo na hora do clique
  if (trava) { toast(trava.titulo + ": espere ele terminar"); return; }
  try {
    const { reaberta, copiou, chat } = await abrirSessaoDoProjeto(p.id, pedidoMontagem(p.name, p.dir), "Montagem enviada ao Claude");
    const m = await api("/api/montagem?dir=" + encodeURIComponent(p.dir)).catch(() => null);
    if (m && m.status !== "montada") await api("/api/montagem?dir=" + encodeURIComponent(p.dir), { method: "PUT", body: { ...m, status: "enviada", enviada: new Date().toISOString() } });
    toast(chat ? "Pedido enviado no chat do EditClau" : reaberta ? (copiou ? "Sessão já aberta deste projeto: cole (Ctrl+V) e envie lá" : "Sessão já aberta deste projeto: copie o pedido e envie lá") : `Abrindo o ${nomeMotor()} com o pedido — é só enviar a mensagem lá`);
    try { sessionStorage.setItem("card-destaque", p.id); } catch {}
  } catch (e) { if (!avisoSemClaude(e)) toast("Erro: " + e.message); }
}
// aviso ao clicar num projeto sem prévia: o que falta para ela aparecer
async function avisoSemPrevia(p, onRender) {
  const espera = aguardandoClaude(p), mg0 = espera ? await lerMontagem(p.dir) : null, enviada = (mg0 || p.montagem)?.status === "enviada";
  const trava = espera ? await travaProjeto(p.id, mg0) : null, quando = Date.parse(mg0?.enviada || p.montagem?.atualizado || "");
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="in"><h3 style="margin-top:0" data-ico="aviso">Este projeto ainda não tem prévia</h3>
    ${trava ? `<p class="sub">${trava.tipo === "montando" ? "O pedido já está com o Claude." : "O vídeo ainda não foi montado pelo Claude: falta terminar a etapa em andamento."}</p>${avisoTrava(trava)}` : espera && !enviada ? `<p class="sub">A montagem ainda é um rascunho. Para a prévia aparecer aqui:</p>
      <ol class="aviso-passos"><li>Continue a <b>Montagem</b> de onde parou.</li>
        <li>Confira tudo no <b>Resumo</b> e envie o pedido ao Claude por lá.</li>
        <li>Quando o Claude terminar, a prévia aparece sozinha neste card e a revisão por frame fica disponível.</li></ol>` : espera ? `<p class="sub">O pedido foi ${emChat() ? "enviado ao Claude" : "aberto no Claude"}${quando ? " em " + esc(fmtDate(quando)) : ""}, mas ele não está trabalhando neste projeto agora.</p>
      <p>Se ele parou antes de terminar ou a sessão foi fechada, ${emChat() ? "envie o pedido de novo" : "abra a sessão de novo e envie a mensagem lá"}.</p>`
    : `<p class="sub">Este projeto veio sem prévia. Renderize para gerar a primeira e poder revisar.</p>`}
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="ghost" data-x>Fechar</button>
      ${trava ? "" : espera && !enviada ? `<button class="primary" data-mg>${rot("montagem", "Continuar a montagem")}</button>` : espera ? `<button data-go="mapa">${rot("olho", "Ver andamento")}</button><button class="primary" data-ini>${rot(emChat() ? "enviar" : "claude", emChat() ? "Enviar de novo" : "Abrir a sessão de novo")}</button>`
      : `<button class="primary" data-ren>${rot("render", "Renderizar prévia")}</button>`}</div></div>`;
  document.body.appendChild(m);
  if (trava) { // terminou com a janela aberta: troca pela versão com o envio liberado
    const t = setInterval(async () => {
      if (!m.isConnected) return clearInterval(t);
      const mg = await lerMontagem(p.dir); if (!mg || (await travaProjeto(p.id, mg))?.tipo === trava.tipo || !m.isConnected) return;
      clearInterval(t); m.remove(); if (mg.status !== "montada") avisoSemPrevia(p, onRender);
    }, 3000);
  }
  m.onclick = async (e) => {
    if (e.target.closest("[data-x]") || e.target === m) return m.remove();
    const go = e.target.closest("[data-go]"); if (go) { try { localStorage.setItem("mg-etapa:" + p.id, go.dataset.go); } catch {} m.remove(); location.hash = "#/montagem/" + p.id; return; }
    if (e.target.closest("[data-mg]")) { m.remove(); location.hash = "#/montagem/" + p.id; }
    if (e.target.closest("[data-ini]")) { m.remove(); await iniciarNoClaude(p); }
    if (e.target.closest("[data-ren]")) { m.remove(); onRender && onRender(); }
  };
}

const dirId = (id) => decodeURIComponent(escape(atob(id.replace(/-/g, "+").replace(/_/g, "/"))));

async function renderMontagem(rotaId) {
  app.innerHTML = `<div class="empty">Carregando…</div>`;
  // a Montagem é uma tela do projeto (entra pelo card ou logo depois do "+ Novo projeto")
  const dir = dirId(rotaId);
  let B, projeto, receitas, audios = null, idx, m;
  try { [B, projeto, receitas, idx, m] = await Promise.all([loadCatalogo(), api("/api/projects/" + rotaId), api("/api/montagem/receitas"), api("/api/banco"), api("/api/montagem?dir=" + encodeURIComponent(dir))]); }
  catch (e) { app.innerHTML = avisoUi("erro", "Não deu para abrir a Montagem", esc(e.message), `<button class="bt-p" onclick="location.hash='#/videos'">Voltar aos projetos</button>`); return; }
  m ||= mgVazio(); m.briefing ||= {}; m.etapas ||= {};
  try { lembrarRecente(projeto.id, projeto.name, "montagem"); } catch {}
  try { marcarVisto(projeto.id, { sig: projeto.sig }); } catch {} // abrir conta como visto (limpa o aviso de novidade)
  let etapa = m.status === "enviada" || m.status === "montada" ? "mapa" : "briefing", saveT = 0; // reabriu no meio do caminho: volta direto ao passo atual
  try { const u = localStorage.getItem("mg-etapa:" + rotaId); if (u && (u === "mapa" ? (m.status === "enviada" || m.status === "montada" || m.mapa?.linhas?.length) : mgEtapas(m).some((s) => s.key === u))) etapa = u; } catch {}
  const ETP = () => mgEtapas(m); // as etapas do trilho deste projeto (gravação ou animação) // volta à última etapa que o editor estava
  const proj = () => projeto;
  const temPrevia = () => !!projeto.videos?.some((v) => v.playable);
  // Caminho único depois do Resumo: em que passo o projeto está (a etapa Storyboard mostra o passo e o único botão que importa)
  const faseMontagem = () => {
    // o Claude monta direto; depois a revisão abre ao vivo (storyboard removido em 09/11/2026)
    if (m.status === "enviada") return "montando";
    if (temPrevia() || m.status === "montada") return "revisao";
    return "inicio";
  };
  const aguardando = () => faseMontagem() === "montando";
  let comClaude = true; // com o pedido enviado: o Claude está trabalhando nele? (até a primeira resposta, conta que sim)
  const lerClaude = async () => { if (m.status === "enviada") comClaude = await claudeNoProjeto(rotaId, m); };
  const travaEnvio = () => travaMontagem(m) || (m.status === "enviada" && comClaude ? travaMontando() : null);
  // traz do disco os pedidos que o Claude (ou outra janela) mudou; o roteiro é a própria tela que acompanha
  const lerPedidos = async () => {
    const f = await api("/api/montagem?dir=" + encodeURIComponent(dir)); if (!f) return;
    for (const k of ["pedidoDecupagem", "pedidoMaterial", "cenas", "decupagem", "silencios", "voz"]) { if (f[k] !== undefined) m[k] = f[k]; else delete m[k]; }
    if (f.status === "montada") { m.status = f.status; if (f.montada) m.montada = f.montada; }
  };
  const travarResumo = () => {
    const t = travaEnvio(), box = $("#mg-trava"); if (!box) return;
    box.innerHTML = t ? avisoTrava(t) : "";
    for (const id of ["#mg-enviar", "#mg-copiar"]) { const bt = $(id); if (bt) bt.disabled = !dir || !!t; }
  };
  let travaT = 0;
  const vigiarTrava = () => {
    clearInterval(travaT); travaT = 0;
    const naTela = () => (etapa === "mapa" || etapa === "resumo") && !!$("#mg-main"), chave = () => (travaEnvio()?.tipo || "") + "|" + faseMontagem();
    let antes = chave(), lendo = false;
    const olhar = async () => {
      if (lendo) return;
      if (!naTela()) { clearInterval(travaT); travaT = 0; return; }
      lendo = true; try { await lerPedidos(); await lerClaude(); } catch {} lendo = false;
      if (!naTela()) return;
      if (chave() !== antes) { antes = chave(); if (etapa === "mapa") drawMapa(); else { travarResumo(); drawRev(); } drawSteps(); drawSum(); }
    };
    if (travaEnvio()?.tipo === "roteiro") esperarRoteiro();
    travaT = setInterval(olhar, 3000); olhar();
  };
  // enquanto o Claude trabalha: confere o arquivo e o projeto a cada 3 s e avança a tela sozinha
  let espera = 0;
  const drawRev = () => {
    $("#mg-revtop") && ($("#mg-revtop").hidden = !temPrevia());
    const box = $("#mg-revbox"); if (!box) return;
    box.innerHTML = temPrevia()
      ? `<span>${m.status === "enviada" ? "<b>Prévia pronta.</b> Revise frame a frame e mande as notas." : "Este projeto já tem prévia."}</span><button class="primary" data-revisar>${rot("olho", "Revisar")}</button>`
      : aguardando() && !travaEnvio() ? `<span class="mg-esperando mg-pulsa" style="display:block">${ic("relogio")} Aguardando o ${nomeMotor()}… acompanhe na etapa <button class="ghost mini" data-go="mapa">Andamento</button>.</span>` : "";
    box.hidden = !box.innerHTML;
  };
  const esperarPrevia = () => {
    if (espera || !aguardando()) return;
    const sigDe = (x) => JSON.stringify([x?.status, x?.montada || ""]);
    espera = setInterval(async () => {
      let f; try { f = await api("/api/montagem?dir=" + encodeURIComponent(dir)); } catch { return; }
      if (!f || sigDe(f) === sigDe(m)) return;
      m = { ...m, ...f }; m.briefing ||= {}; m.etapas ||= {};
      try { projeto = await api("/api/projects/" + rotaId); } catch {}
      if (!aguardando()) { clearInterval(espera); espera = 0; }
      const fase = faseMontagem();
      drawSteps(); drawSum();
      if (etapa === "mapa") { drawMapa(); $("#mg-main").scrollTop = 0; mgRolarPara(0); } else if (etapa === "resumo") drawRev();
    }, 3000);
  };
  // abre o Claude com o pedido, grava "enviada" na hora e fica na etapa Andamento acompanhando
  const enviarAoClaude = async () => {
    try { await lerPedidos(); await lerClaude(); } catch {} // outra janela pode ter pedido a decupagem agora
    const trava = travaEnvio(); if (trava) { toast(trava.titulo + ": espere ele terminar"); if (etapa === "mapa") drawMapa(); else travarResumo(); drawSteps(); return; }
    clearTimeout(saveT);
    const url = "/api/montagem?dir=" + encodeURIComponent(dir), gravar = () => api(url, { method: "PUT", body: { ...m, instrucoes: MG_INSTRUCOES } });
    let reaberta = false, copiou = false, chat = false;
    try { ({ reaberta, copiou, chat } = await abrirSessaoDoProjeto(rotaId, pedido(), "Montagem enviada ao Claude")); }
    catch (e) { if (!avisoSemClaude(e)) toast(e.message); gravar().catch(() => {}); draw(); return; }
    m.status = "enviada"; m.enviada = new Date().toISOString();
    try { await gravar(); } catch (e) { toast("Não salvou: " + e.message); }
    toast((chat ? "Pedido enviado no chat do EditClau" : reaberta ? (copiou ? "Sessão já aberta deste projeto: cole (Ctrl+V) e envie lá" : "Sessão já aberta deste projeto: copie o pedido e envie lá") : `Abrindo o ${nomeMotor()}: é só enviar a mensagem lá`) + ". Esta tela acompanha sozinha");
    etapa = "mapa"; draw(); esperarPrevia();
  };
  const E = (k) => (m.etapas[k] ||= { modo: "escolher", itens: [], obs: "" });
  const salvar = () => {
    clearTimeout(saveT);
    saveT = setTimeout(async () => {
      try { await api("/api/montagem?dir=" + encodeURIComponent(dir), { method: "PUT", body: { ...m, instrucoes: MG_INSTRUCOES } }); $("#mg-salvo") && ($("#mg-salvo").textContent = "salvo " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })); }
      catch (e) { toast("Não salvou: " + e.message); }
    }, 500);
  };

  // ---- opções de cada etapa (vêm do banco visual, do banco de áudio e das tabelas de ritmo/CTA)
  const refsDe = (s) => (String(s).match(/R\d{2}/g) || []);
  // na animação não há pessoa filmada: o que pede recorte (✂) sai da lista, a não ser o que já estava escolhido
  const semRecorte = (k, l) => mgTrilho(m) !== "animacao" ? l : l.filter((o) => (o.cut !== true && o.cut !== "recomendado") || m.etapas[k]?.itens?.some((i) => i.code === o.code));
  const opcoes = (k) => {
    if (k === "ritmo") return B.RITMO.map((r, i) => ({ code: "RT" + (i + 1), name: r[0], tom: r[3], detalhe: `${r[2]} por plano · ${r[1]}`, refs: refsDe(r[1]) }));
    if (k === "fechamento") return B.CTA.map((r, i) => ({ code: "CTA" + (i + 1), name: r[0], tom: r[2], refs: refsDe(r[1]), kit: (r[0].match(/\(([^)]+?)(?:\s\d+)?\)\s*$/) || [])[1] || "" })); // "… (Cliente 2)" = estilo do kit desse cliente
    if (k === "estilo") return itensEstilo().filter((i) => i.motor === "motion");
    if (k === "legenda") return semRecorte(k, B.ITEMS.filter((i) => i.cat === "legendas"));
    if (k === "transicoes") return semRecorte(k, B.ITEMS.filter((i) => i.cat === "transicoes"));
    if (k === "layouts") return semRecorte(k, B.ITEMS.filter((i) => i.cat === "layouts" || i.cat === "efeitos"));
    if (k === "cores") return B.ITEMS.filter((i) => i.cat === "paletas");
    return [];
  };
  // relevância pelo briefing: tom, objetivo e público; o que bate sobe e ganha o selo "combina"
  const relev = (o) => {
    const b = m.briefing;
    const hay = [o.code, o.name, o.tom, o.detalhe, o.cores, o.fontes, o.kit, (o.bullets || []).join(" ")].join(" ").toLowerCase();
    let s = 0;
    for (const w of [b.tom, b.objetivo, b.publico].join(" ").toLowerCase().split(/[^a-zà-ú0-9]+/).filter((w) => w.length > 3)) if (hay.includes(w)) s += 1;
    return s;
  };
  // idx.clips[code] pode ser número (legado, mp4) ou objeto {ext, v}
  const clip = (code) => { const c = idx.clips?.[code]; if (!c) return null; const o = typeof c === "number" ? { ext: "mp4", v: c } : c; return `/api/banco/previews/clips/${code}.${o.ext}?v=${o.v}`; };
  // miniatura em vídeo das fichas: só carrega quando entra na tela (a lista tem centenas de clipes; carregar todos de uma vez travava a abertura da Montagem ~3 s)
  const vThumb = (u) => `<div class="mg-th" data-clip="${esc(u)}"><video data-lazy="${esc(u)}#t=1.2" muted preload="none"></video></div>`;
  // prévia REAL (previews/real/<código>.mp4, 01/12/2026): o resultado feito numa filmagem real vem antes da prévia da referência
  const real = (code) => idx.reais?.[code] ? `/api/banco/previews/real/${code}.mp4?v=${idx.reais[code]}` : null;
  const thumbOpt = (o) => real(o.code) ? vThumb(real(o.code))
    : (o.motor === "motion" && clip(o.code)) ? vThumb(clip(o.code)) // estilo de Motion: a prévia é o vídeo, não a paleta
    : o.colors ? `<div class="mg-th"><div class="bv-sw">${o.colors.map((c) => `<span style="background:${esc(c)}"></span>`).join("")}</div></div>`
    : clip(o.code) ? vThumb(clip(o.code))
    : o.refs?.[0] ? `<div class="mg-th"><img src="/api/banco/previews/${o.refs[0]}.jpg" loading="lazy" alt=""/></div>`
    : `<div class="mg-th"><div class="none">${esc(o.code)}</div></div>`;

  // ---- tela
  app.innerHTML = `
    <div class="mg-head">
      <button class="ghost ico mg-volta" onclick="location.hash='#/videos'" title="Voltar para Projetos">${ic("voltar")}</button>
      <div style="min-width:0;flex:1"><h1>Montagem · ${esc(projeto.name)}</h1><p class="sub" style="margin:0" title="Monte a direção visual em etapas; no fim o Claude recebe tudo num pedido só.">${esc(projeto.rel)}</p></div>
      <div class="row"><span class="hint" id="mg-salvo" style="margin:0"></span><span class="bt-dv" role="group" aria-label="Claude"><button type="button" class="bt-m ghost" id="mg-claude" title="Abre a conversa deste projeto no chat do EditClau">${rot("claude", "Claude")}</button><button type="button" class="bt-m ghost ico" id="mg-claude-seta" aria-haspopup="menu" aria-label="Escolher onde abrir o Claude" title="Escolher onde abrir: chat do EditClau ou app do Claude">${ic("baixo")}</button></span><button class="ghost" onclick="menuRecentes(this,'${rotaId}')" title="Trocar de projeto: os últimos que você abriu">${ic("lista")} Recentes ▾</button><button class="ghost ico" id="mg-hist" title="Histórico: recuperar uma versão anterior desta montagem">${ic("historico")}</button><button class="ghost ico" id="mg-limpar" title="Recomeçar a montagem do zero">${ic("reabrir")}</button>
        <button id="mg-revtop" data-revisar ${temPrevia() ? "" : "hidden"}>${rot("olho", "Revisar")}</button></div>
    </div>
    <div class="mg-wrap mg-rola">
      <nav class="mg-steps" id="mg-steps"></nav>
      <section class="mg-main" id="mg-main"></section>
      <aside class="mg-sum" id="mg-sum"></aside>
    </div>`;
  mgAjustarRola(); new ResizeObserver(mgAjustarRola).observe($(".mg-head", app));
  // Claude na Montagem (21/12/2026): o botão abre a conversa do projeto no chat; a seta deixa escolher o app
  $("#mg-claude", app).onclick = () => irParaSessao(rotaId, "chat");
  $("#mg-claude-seta", app).onclick = (e) => menuEm(e.currentTarget, [
    ["chat", "No chat do EditClau", "Abre a conversa do projeto ao lado", false, null, "claude"],
    ["app", "No app do Claude", "Abre a mesma sessão no app", false, null, "abrir"]], (v) => irParaSessao(rotaId, v));

  const status = (k) => {
    if (k === "briefing") return m.briefing.duracaoAuto || ["objetivo", "publico", "tom", "duracao", "material", "roteiro", "roteiroArquivo", "obs"].some((c) => (m.briefing[c] || "").trim()) ? "ok" : "";
    if (k === "resumo") return "";
    if (k === "estilo") { const e = m.etapas.estilo; return !e ? "" : e.modo === "pular" ? "pular" : e.modo === "claude" ? "claude" : e.itens?.length || mgRefs(e).length ? "ok" : ""; }
    if (k === "cenas") return m.decupagem?.pulada ? "pular" : m.pedidoDecupagem?.status === "aguardando" ? "claude" : (m.cenas || []).length || (m.silencios || []).length ? "ok" : "";
    if (k === "silencios") return (m.silencios || []).length ? "ok" : m.decupagem?.pulada ? "pular" : "";
    if (k === "mapa") return m.status === "montada" ? "ok" : m.status === "enviada" ? "claude" : "";
    if (k === "tempo") return m.animacao?.tempo ? "ok" : "";
    if (k === "anim") { const a = m.animacao || {}; return a.subtipo || a.visual?.length || a.arquivos?.length || (a.elementos || "").trim() || (a.cenas || "").trim() ? "ok" : ""; }
    const e = m.etapas[k];
    return !e ? "" : e.modo === "pular" ? "pular" : e.modo === "claude" ? "claude" : e.itens.length || e.encerramento ? "ok" : "";
  };
  const avisos = () => {
    const out = [];
    for (const s of ETP()) { const e = m.etapas[s.key]; if (s.max && e?.modo === "escolher" && e.itens.length > s.max) out.push(`${s.label}: ${e.itens.length} escolhidas — ${s.aviso}.`); }
    const cortes = Object.values(m.etapas).flatMap((e) => e.itens || []).filter((i) => i.cut === true || i.cut === "recomendado");
    if (cortes.length) out.push(`${cortes.map((i) => i.code).join(", ")} precisa${cortes.length > 1 ? "m" : ""} recortar a pessoa: render mais pesado.`);
    return out;
  };
  // grupo "Ajustes do estilo" (04/12/2026): recolhido por padrão; abre ao entrar numa etapa dele ou quando tem algo escolhido
  let ajAberto = null; try { ajAberto = localStorage.getItem("mg-ajustes") === "1" ? true : null; } catch {}
  const usado = (k) => ["ok", "pular", "claude"].includes(status(k));
  const ajUsados = () => ETP().filter((s) => s.grupo === "Ajustes do estilo" && usado(s.key)).length;
  const grupoAberto = (g) => g !== "Ajustes do estilo" || ajAberto === true || ETP().some((s) => s.grupo === g && s.key === etapa);
  const visivel = (s) => (!s.oculta || s.key === etapa) && (!s.grupo || grupoAberto(s.grupo));
  const drawSteps = () => {
    const topo = ETP().filter((x) => !x.oculta && !x.grupo);
    $("#mg-steps").innerHTML = ETP().map((s, i) => { const st = status(s.key);
      const na = false; // o Tipo de vídeo saiu do Briefing (04/12/2026)
      if (s.oculta && etapa !== s.key) return "";
      const nVis = topo.indexOf(s);
      const ab = s.grupo && grupoAberto(s.grupo), nAj = ajUsados();
      const cabGrupo = s.grupo && ETP()[i - 1]?.grupo !== s.grupo ? (s.grupo === "Ajustes do estilo"
        ? `<button type="button" class="mg-grupo mg-grupo-bt ${ab ? "aberto" : ""}" data-ajustes title="Opcional: troque só uma parte do estilo (ritmo, texto, transições, efeitos ou cores). Fechado, o vídeo segue o estilo inteiro."><span class="mg-gseta">${ic("dir")}</span>${esc(s.grupo)} <span class="mute">${nAj ? `· ${nAj} ajustado${nAj > 1 ? "s" : ""}` : "(opcional)"}</span></button>`
        : `<div class="mg-grupo">${esc(s.grupo)}${s.grupo === "Decupagem" && m.decupagem?.pulada ? ' <span class="mute">· pulada</span>' : ""}</div>`) : "";
      if (s.grupo && !ab) return cabGrupo;
      return `${cabGrupo}<button class="mg-step ${s.grupo ? "em-grupo" : ""} ${etapa === s.key ? "on" : ""} ${st} ${na ? "na" : ""}" ${na ? `title="Normalmente não se aplica a vídeo de ${esc(mgTipo(m).label.toLowerCase())}"` : ""} data-step="${s.key}"><span class="n">${st === "ok" ? ic("ok") : st === "claude" ? ic("faisca") : st === "pular" ? "–" : nVis < 0 ? "·" : nVis}</span><span>${s.label}</span>${s.key === "silencios" ? ((m.silencios || []).length ? `<span class="c">${m.silencios.length}</span>` : "") : s.key === "voz" ? ((m.voz || []).filter((x) => x.usada).length ? `<span class="c">${m.voz.filter((x) => x.usada).length}</span>` : "") : s.key !== "briefing" && s.key !== "resumo" && m.etapas[s.key]?.itens?.length ? `<span class="c">${m.etapas[s.key].itens.length}</span>` : ""}</button>`; }).join("");
  };
  const drawSum = () => {
    const cn = m.cenas || [], linhaCen = `<div class="mg-sl"><b>Decupagem</b><div>${m.decupagem?.pulada ? '<span class="mute">decupagem pulada</span>' : cn.length ? `<span class="mg-pill">${cn.length} cena(s)${(m.decupagem?.origem || "cenas") === "brutos" ? " · usando os brutos" : ""}${Object.values(m.decupagem?.upscale || {}).some((x) => x.ok) ? " · upscale" : ""}</span>` : '<span class="mute">—</span>'}</div></div>`;
    const sl = m.silencios || [], linhaSil = `<div class="mg-sl"><b>Cortar silêncios</b><div>${sl.length ? sl.map((x) => `<span class="mg-pill" title="${esc(x.saida)}: tirou ${x.removido} s">${esc(x.saida.split("/").pop())} −${Math.round(x.removido)} s</span>`).join("") : `<span class="mute">—</span>`}</div></div>`;
    const tp = mgTipo(m), linhaTipo = `<div class="mg-sl"><b>Tipo de vídeo</b><div>${tp ? `<span class="mg-pill">${esc(tp.label)}</span>` : `<span class="mute">—</span>`}</div></div>`;
    const linhaEst = `<div class="mg-sl"><b>Estilo</b><div>${estiloAtivo() ? `<span class="mg-pill">${esc(estiloAtivo())}</span>` : `<span class="mute">o Claude escolhe</span>`}</div></div>`;
    const anim = mgTrilho(m) === "animacao", linhaTr = `<div class="mg-sl"><b>Trilho</b><div><span class="mg-pill">${anim ? "Animação (sem bruto)" : "Com gravação"}</span></div></div>`;
    const linhaAj = ETP().some((s) => s.grupo === "Ajustes do estilo") && !ajUsados() ? `<div class="mg-sl"><b>Ajustes do estilo</b><div><span class="mute">nenhum: segue o estilo</span></div></div>` : "";
    const p = proj(), linhas = linhaTr + (anim ? linhasAnim() + linhaEst : linhaCen + linhaSil + linhaEst) + linhaAj + ETP().filter((s) => !["briefing", "resumo", "estilo", "cenas", "silencios", "voz", "mapa", "tempo", "anim"].includes(s.key)).filter((s) => !s.grupo || usado(s.key)).map((s) => {
      const e = m.etapas[s.key];
      let v = !e ? `<span class="mute">—</span>` : e.modo === "pular" ? `<span class="mute">pular</span>` : e.modo === "claude" ? `<span class="mute">o Claude sugere</span>` : e.itens.length ? e.itens.map((i) => `<span class="mg-pill" title="${esc(i.name)}">${esc(i.code)}</span>`).join("") : `<span class="mute">—</span>`;
      if (s.key === "audio" && e?.som && e.modo !== "pular") v = `<span class="mg-pill" title="Estilo sonoro: ${esc(e.som.name)}">${esc(e.som.code)}</span>` + (e.itens.length || e.modo === "claude" ? v : "");
      return `<div class="mg-sl"><b>${s.label}</b><div>${v}</div></div>`;
    }).join("");
    const av = avisos();
    $("#mg-sum").innerHTML = `<div class="box">
      <h3>Montagem ${m.status === "enviada" ? `<span class="chip finalizada">Enviada ao Claude</span>` : m.status === "montada" ? `<span class="chip aplicada">Montada</span>` : ""}</h3>
      <div class="mg-proj">${dir ? `<b>${esc(p?.name || dir.split(/[\\/]/).pop())}</b><span>${esc(dir)}</span>` : `<span class="mute">Sem projeto escolhido</span>`}</div>
      ${linhas}
      ${av.length ? `<div class="mg-av">${av.map((a) => `<div>${ic("aviso")} ${esc(a)}</div>`).join("")}</div>` : ""}
      ${etapa !== "resumo" ? `<div class="mg-acts"><button class="primary" data-go="resumo">${rot("lista", "Resumo")}</button></div>` : ""}
    </div>`;
  };
  const recalc = () => { drawSteps(); drawSum(); salvar(); };

  // ---- etapa: briefing (formato, duração, material com miniaturas e roteiro)
  const PRESETS = {
    publico: ["Clientes atuais", "Novos clientes", "Jovens 18–30", "Profissionais / B2B", "Famílias", "Público geral", "Equipe interna", "Seguidores das redes"],
    tom: ["Sóbrio", "Emocionante", "Institucional", "Descontraído", "Energético", "Inspirador", "Educativo", "Premium", "Divertido", "Urgente"],
  };
  let material = null, materialMais = false; // lista de vídeos/imagens da pasta (carrega uma vez por abertura)
  const lista = (v) => String(v || "").split(",").map((s) => s.trim()).filter(Boolean);
  const chipsPreset = (k) => `<div class="mg-presets">${PRESETS[k].map((p) => `<button type="button" class="mg-chip ${lista(m.briefing[k]).includes(p) ? "on" : ""}" data-preset="${k}" data-val="${esc(p)}">${esc(p)}</button>`).join("")}</div>`;
  const thumbsMaterial = () => {
    const box = $("#mg-thumbs"); if (!box) return;
    if (!material) { box.innerHTML = `<span class="mute">Procurando vídeos e imagens na pasta…</span>`; return; }
    if (!material.itens.length) { box.innerHTML = `<span class="mute">Nenhum vídeo ou imagem encontrado na pasta.</span>`; return; }
    const url = (rel) => `/api/projects/${rotaId}/media?f=${encodeURIComponent(rel)}`;
    const mostrar = materialMais ? material.itens : material.itens.slice(0, 18);
    box.innerHTML = `<div class="mg-mat">${mostrar.map((it) => `<figure class="mg-mt" title="${esc(it.rel)}">
        ${!it.web ? `<div class="mg-mt-x">${esc(it.nome.split(".").pop().toUpperCase())}</div>` : it.tipo === "video" ? `<video src="${esc(url(it.rel))}#t=0.5" muted preload="metadata"></video><span class="mg-mt-v">${ic("play")}</span>` : `<img src="${esc(url(it.rel))}" loading="lazy" alt="" />`}
        <figcaption>${esc(it.nome)}</figcaption></figure>`).join("")}</div>
      <div class="hint" style="margin:6px 0 0">${material.total} arquivo(s) de vídeo/imagem na pasta${material.total > material.itens.length ? ` (mostrando ${material.itens.length})` : ""}.${material.itens.length > 18 ? ` <button type="button" class="ghost mini" data-matmais>${materialMais ? "Mostrar menos" : "Mostrar todos"}</button>` : ""}</div>`;
    box.querySelectorAll("video").forEach((v) => { v.onerror = () => { const f = v.closest(".mg-mt"); v.remove(); f?.querySelector(".mg-mt-v")?.remove(); f?.insertAdjacentHTML("afterbegin", `<div class="mg-mt-x">vídeo</div>`); }; });
    box.querySelectorAll("img").forEach((i) => { i.onerror = () => { i.replaceWith(Object.assign(document.createElement("div"), { className: "mg-mt-x", textContent: "imagem" })); }; });
  };
  // ---- roteiro em arquivo: o EditClau só guarda o caminho; quem abre o .docx/.pdf é o Claude, na hora de montar.
  // O seletor é o nativo do Windows (comdlg32 via FFI no servidor), então o editor escolhe pelo Explorer de sempre.
  const nomeArq = (p) => String(p || "").split(/[\\\/]/).pop();
  const pastaDe = (p) => String(p || "").replace(/[\\\/][^\\\/]+$/, "");
  async function escolherRoteiroArquivo() {
    let r;
    try { r = await api("/api/escolher-arquivo", { method: "POST", body: { titulo: "Escolher o roteiro do vídeo", dir: pastaDe(m.briefing.roteiroArquivo) || dir || "" } }); }
    catch (e) { return toast("Não consegui abrir o seletor: " + e.message); }
    if (!r || !r.path) { // cancelou: abre o campo mesmo assim, para quem prefere colar o texto
      if (m.briefing.roteiroModo !== "tem") { m.briefing.roteiroModo = "tem"; recalc(); drawBriefing(); }
      return;
    }
    m.briefing.roteiroArquivo = r.path;
    m.briefing.roteiroModo = "tem";
    recalc(); drawBriefing();
    toast("Roteiro apontado: " + nomeArq(r.path));
  }
  // cartão do arquivo apontado (nome, caminho e os botões de trocar/abrir pasta/tirar)
  const cartaoRoteiro = (b) => !b.roteiroArquivo ? "" : `<div class="mg-arq">
      <span class="mg-arq-ic">${(nomeArq(b.roteiroArquivo).split(".").pop() || "?").toUpperCase().slice(0, 4)}</span>
      <div class="mg-arq-nome"><b>${esc(nomeArq(b.roteiroArquivo))}</b><span class="mute" title="${esc(b.roteiroArquivo)}">${esc(b.roteiroArquivo)}</span></div>
      <button type="button" class="ghost mini" data-rotarq>Trocar</button>
      <button type="button" class="ghost mini" data-rotpasta title="Abrir a pasta no Explorer">Abrir pasta</button>
      <button type="button" class="ghost mini ico" data-rottirar title="Tirar o arquivo">${ic("fechar")}</button>
    </div>
    <p class="hint" style="margin:0">O Claude abre este arquivo quando for montar — não precisa colar o texto aqui. Se o arquivo mudar de lugar, aponte de novo.</p>`;
  // ---- roteiro criado com o Claude (13/11/2026): abre a sessão na pasta do projeto com o briefing; o Claude grava Roteiro/Roteiro.md
  // e esta tela (que é quem grava o MONTAGEM.json) liga o arquivo ao Briefing sozinha, sem o Claude mexer no JSON.
  let rotT = 0;
  const arqRoteiroClaude = () => dir.replace(/[\\/]+$/, "") + "\\Roteiro\\Roteiro.md";
  const promptRoteiro = () => {
    const b = m.briefing, linhas = [["Tipo de vídeo", mgTipo(m)?.label], ["Formato", b.formato], ["Duração", b.duracaoAuto ? "o Claude escolhe" : b.duracao], ["Objetivo", b.objetivo], ["Público", b.publico], ["Tom", b.tom], [mgTrilho(m) === "animacao" ? "Material" : "Material bruto", b.material], ["Observações", b.obs], ...(mgTrilho(m) === "animacao" ? [["Gravação", "nenhuma: é uma animação, o roteiro diz o que aparece"], ...textoTempo(), ...textoVisual()] : [])].filter((x) => x[1]).map(([k, v]) => `- ${k}: ${v}`).join("\n");
    return `EditClau Roteiro: criar o roteiro do vídeo do projeto ${dir} junto com o editor. Leia antes regras/roteiro.md (pasta do EditClau), a skill editor-base (montagem.md: estrutura por formato e gancho) e a skill pessoal do editor.\nBriefing até agora:\n${linhas || "- (ainda em branco: pergunte ao editor o que faltar)"}\nSalve o roteiro aprovado em ${arqRoteiroClaude()}: a tela do EditClau detecta o arquivo e liga ao Briefing sozinha. Não edite o MONTAGEM.json.`;
  };
  const abrirRoteiroNoClaude = () => abrirSessaoDoProjeto(rotaId, promptRoteiro(), "Criar o roteiro com o Claude").catch((e) => { if (!avisoSemClaude(e)) toast(e.message); });
  const esperarRoteiro = () => {
    if (rotT) return;
    rotT = setInterval(async () => {
      const pd = m.briefing.roteiroPedido;
      if (!pd || pd.status !== "aguardando" || !$("#mg-main")) { clearInterval(rotT); rotT = 0; return; }
      let r; try { r = await api("/api/montagem/roteiro?dir=" + encodeURIComponent(dir)); } catch { return; }
      if (!r?.existe || r.mtime <= pd.em) return; // só vale o arquivo gravado depois do pedido
      clearInterval(rotT); rotT = 0;
      pd.status = "pronto"; m.briefing.roteiroArquivo = r.arquivo; m.briefing.roteiroModo = "tem";
      recalc(); salvar(); if (etapa === "briefing") drawBriefing();
      toast("Roteiro criado pelo Claude: já está no Briefing");
    }, 3000);
  };
  const pedirRoteiro = async () => {
    const b = m.briefing;
    if (b.roteiroPedido?.status === "aguardando") { abrirRoteiroNoClaude(); return; } // já pedido: só abre a sessão de novo
    b.roteiroModo = "claude"; b.roteiroPedido = { status: "aguardando", em: Date.now(), arquivo: arqRoteiroClaude() };
    clearTimeout(saveT); try { await api("/api/montagem?dir=" + encodeURIComponent(dir), { method: "PUT", body: { ...m, instrucoes: MG_INSTRUCOES } }); } catch (e) { toast("Não salvou: " + e.message); }
    recalc(); drawBriefing(); esperarRoteiro(); abrirRoteiroNoClaude();
  };
  // Receita com os textos do Briefing e da Decupagem (23/12/2026): vídeos da mesma série repetem quase tudo e mudam poucas coisas
  const TX_REC = { objetivo: "Objetivo", publico: "Público", tom: "Tom", obs: "Observações", roteiro: "Roteiro colado", duracao: "Duração", decupagem: "Instruções da Decupagem" };
  const textoDecup = () => { const p = m.pedidoDecupagem; return (cen?.form?.obs || "").trim() || (p ? (p.refazer ? p.obsInicial : p.obs) || "" : "").trim() || (cen?.form ? "" : (m.decupagemObs || "").trim()); };
  const textosBriefing = () => {
    const b = m.briefing || {}, r = {};
    for (const k of ["objetivo", "publico", "tom", "obs", "roteiro"]) if ((b[k] || "").trim()) r[k] = b[k];
    if (!b.duracaoAuto && (b.duracao || "").trim()) r.duracao = b.duracao;
    const d = textoDecup(); if (d) r.decupagem = d;
    return r;
  };
  // janela "Salvar receita" (opção C do editor, 23/12/2026): o nome e cada texto, para marcar um por um. Devolve a receita salva ou null.
  // Observações e roteiro colado começam desmarcados: costumam ser só daquele vídeo (é onde a locução é colada).
  function salvarReceitaModal() {
    return new Promise((fim) => {
      const etp = textosEtapas(m.etapas), tb = textosBriefing(), rotulo = (k) => mgEtapas(m).find((s) => s.key === k)?.label || k;
      const lin = (id, nome, texto, on) => `<label class="linha-cx" title="${esc(texto)}"><input type="checkbox" value="${esc(id)}" ${on ? "checked" : ""} /><span class="mg-rectx"><b>${esc(nome)}</b><small>${esc(texto)}</small></span></label>`;
      const grupo = (t, l) => l.length ? `<div class="mg-recgr"><h4>${t}</h4>${l.join("")}</div>` : "";
      const gB = Object.keys(TX_REC).filter((k) => tb[k]).map((k) => lin("b|" + k, TX_REC[k], tb[k], k !== "obs" && k !== "roteiro"));
      const gE = etp.map((t) => lin("e|" + t.id, rotulo(t.k) + (t.nome ? " · " + t.nome : ""), t.texto, true));
      const tem = gB.length + gE.length, w = document.createElement("div"); w.className = "modal";
      w.innerHTML = `<form class="in refform" novalidate><h3 data-ico="receita">Salvar receita</h3>
        <p class="sub">As escolhas das etapas vão sempre. Marque os textos que também servem para os próximos vídeos.</p>
        <label>Nome<input id="mg-recnome" value="${esc(m.receita?.nome || "")}" placeholder="ex.: Vídeos do kit" autocomplete="off" /></label>
        ${tem ? `<div class="row"><span class="hint" data-conta aria-live="polite" style="margin:0;flex:1"></span><button type="button" class="bt-p ghost" data-todos></button></div>
        <div class="mg-reclista">${grupo("Briefing e Decupagem", gB)}${grupo("Etapas", gE)}</div>` : `<p class="hint" style="margin:0">Nenhum texto escrito nesta montagem: a receita guarda só as escolhas.</p>`}
        <div class="mg-recok erro" data-erro role="alert" hidden></div>
        <div class="row" style="justify-content:flex-end"><button type="button" class="ghost" data-x>Cancelar</button><button type="submit" class="primary" data-ok></button></div></form>`;
      document.body.appendChild(w);
      const inp = $("#mg-recnome", w), ok = $("[data-ok]", w), er = $("[data-erro]", w), cxs = [...w.querySelectorAll(".mg-reclista input")];
      const sai = (v) => { w.remove(); fim(v); }, erro = (t) => { er.innerHTML = `<span>${esc(t)}</span>`; er.hidden = false; };
      const conta = () => {
        const n = cxs.filter((c) => c.checked).length;
        ok.innerHTML = rot("receita", n ? `Salvar com ${n} ${n > 1 ? "textos" : "texto"}` : "Salvar só as escolhas");
        if (tem) { $("[data-conta]", w).textContent = `${n} de ${tem} ${tem > 1 ? "textos" : "texto"}`; $("[data-todos]", w).textContent = n === tem ? "Desmarcar todos" : "Marcar todos"; }
      };
      conta(); setTimeout(() => { inp.focus(); inp.select(); }, 30);
      w.addEventListener("change", conta);
      inp.oninput = () => { inp.classList.remove("falta"); er.hidden = true; };
      w.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); sai(null); } });
      w.addEventListener("click", (e) => {
        if (e.target === w || e.target.closest("[data-x]")) return sai(null);
        if (e.target.closest("[data-todos]")) { const v = cxs.some((c) => !c.checked); cxs.forEach((c) => { c.checked = v; }); conta(); }
      });
      $("form", w).onsubmit = async (e) => {
        e.preventDefault(); if (ok.disabled) return;
        const nome = inp.value.trim();
        if (!nome) { inp.classList.add("falta"); inp.focus(); return erro("Escreva um nome para a receita."); }
        const ids = cxs.filter((c) => c.checked).map((c) => c.value), levar = new Set(ids.filter((x) => x.startsWith("e|")).map((x) => x.slice(2)));
        const textos = Object.fromEntries(ids.filter((x) => x.startsWith("b|")).map((x) => [x.slice(2), tb[x.slice(2)]])), comB = Object.keys(textos).length > 0;
        if (comB) textos.roteiroModo = textos.roteiro ? "tem" : "sem"; // o arquivo de roteiro é de cada projeto
        const anim = mgTrilho(m) === "animacao", iguais = receitas.filter((r) => (r.trilho === "animacao") === anim && r.nome.trim().toLowerCase() === nome.toLowerCase());
        if (iguais.length && !await confirmar(`${iguais.length > 1 ? `Já existem ${iguais.length} receitas` : "Já existe uma receita"} "${nome}".\n\nSubstituir pelas escolhas desta montagem?`)) return;
        ok.disabled = true; ok.textContent = "Salvando…";
        try {
          const nova = await api("/api/montagem/receitas", { method: "POST", body: { nome, etapas: etapasReceita(m.etapas, levar), ...(comB ? { textos } : {}), trilho: mgTrilho(m) } });
          // servidor ligado antes desta versão não guarda os textos: desfaz e avisa, em vez de perder em silêncio
          if (comB && !nova.textos) { await api("/api/montagem/receitas/" + nova.id, { method: "DELETE" }); throw new Error("para levar o Briefing e a Decupagem, o EditClau precisa ser reiniciado uma vez (Parar EditClau e abrir de novo)"); }
          receitas.push(nova);
          for (const r of iguais) { await api("/api/montagem/receitas/" + r.id, { method: "DELETE" }); receitas = receitas.filter((x) => x.id !== r.id); }
          sai({ nome, n: ids.length });
        } catch (x) { ok.disabled = false; conta(); erro("Não salvou: " + x.message); }
      };
    });
  }
  // preenche o que está em branco; o que o editor já escreveu só é trocado com o sim dele
  async function aplicarTextos(tx) {
    const b = m.briefing, ks = Object.keys(TX_REC).filter((k) => tx[k] && !(k === "decupagem" && m.pedidoDecupagem)); // decupagem já pedida: não mexe
    const atual = (k) => (k === "decupagem" ? textoDecup() : k === "duracao" && b.duracaoAuto ? "" : b[k] || "").trim();
    const dif = ks.filter((k) => atual(k) && atual(k) !== tx[k].trim());
    const trocar = dif.length ? await confirmar(`Este projeto já tem textos escritos em: ${dif.map((k) => TX_REC[k]).join(", ")}.\n\nTrocar pelos da receita?\n\nCancelar mantém os seus e preenche só o que está em branco.`) : false;
    for (const k of ks) {
      if (atual(k) && !trocar) continue;
      if (k === "decupagem") { m.decupagemObs = tx[k]; if (cen?.form) cen.form.obs = tx[k]; } else b[k] = tx[k];
      if (k === "duracao") b.duracaoAuto = false;
    }
    if (tx.roteiroModo && !b.roteiroArquivo && b.roteiroModo !== "claude") b.roteiroModo = (b.roteiro || "").trim() ? "tem" : b.roteiroModo || tx.roteiroModo;
  }
  let maisAberto = null; // null = decide sozinho (abre se já tiver algo preenchido e não houver receita)
  function drawBriefing() {
    if (m.briefing.roteiroPedido?.status === "aguardando") esperarRoteiro(); // pedido em andamento (também ao voltar para esta tela)
    const anim = mgTrilho(m) === "animacao", doTrilho = receitas.filter((r) => (r.trilho === "animacao") === anim);
    const b = m.briefing, p = proj(), modo = b.roteiroModo || (b.roteiro || b.roteiroArquivo ? "tem" : (["objetivo", "publico", "tom", "obs"].some((c) => (b[c] || "").trim()) ? "sem" : ""));
    // sem roteiro: objetivo/público/tom guiam o Claude. Com roteiro, "Mais detalhes" é só observações.
    const campos = `
          <label>Objetivo<textarea data-b="objetivo" placeholder="ex.: apresentar o produto novo e levar as pessoas para o site">${esc(b.objetivo || "")}</textarea></label>
          <label>Público<input data-b="publico" value="${esc(b.publico || "")}" placeholder="ex.: clientes atuais e novos interessados" />${chipsPreset("publico")}</label>
          <label>Tom<input data-b="tom" value="${esc(b.tom || "")}" placeholder="ex.: sóbrio, emocionante, institucional" />${chipsPreset("tom")}</label>
          <label>Outras observações<textarea data-b="obs">${esc(b.obs || "")}</textarea></label>`;
    const camposMais = `
          <label>Outras observações<textarea data-b="obs">${esc(b.obs || "")}</textarea></label>`;
    $("#mg-main").innerHTML = `
      <div class="mg-sec">${anim ? `<h2>Roteiro</h2><p class="sub">É ele que diz o que aparece na tela. Escreva com o Claude, aponte o arquivo ou descreva o vídeo; o que ficar em branco, o Claude decide.</p>` : `<h2>Briefing</h2><p class="sub">Formato, duração, material e roteiro são o que mais muda o vídeo. O que ficar em branco, o Claude decide.</p>`}</div>
      <div class="box mg-form ${anim ? "mg-so-roteiro" : ""}">
        ${p.type === "montagem" ? `<div class="hint" style="margin:0">Esta pasta ainda não tem projeto HyperFrames: o Claude cria ao montar.</div>` : ""}
        ${m.receita ? `<div class="hint" style="margin:0">Receita <b>${esc(m.receita.nome)}</b> aplicada: as etapas vêm dela, então aqui bastam formato, duração e material.</div>` : ""}
        <div class="dois">
          <label>Formato<select data-b="formato">${["9:16", "16:9", "1:1", "4:5"].map((f) => `<option ${b.formato === f ? "selected" : ""}>${f}</option>`).join("")}</select></label>
          <label>Duração
            <div class="mg-dur"><input data-b="duracao" id="mg-dur" value="${esc(b.duracaoAuto ? "" : b.duracao || "")}" placeholder="${b.duracaoAuto ? "o Claude escolhe pelo material e pelo roteiro" : "ex.: 60 s"}" ${b.duracaoAuto ? "disabled" : ""} />
              <button type="button" class="mg-chip ${b.duracaoAuto ? "on" : ""}" data-durauto title="Deixa o Claude decidir a duração pelo material e pelo roteiro">${ic("faisca")} Claude escolhe</button></div></label>
        </div>
        ${anim ? "" : `<label>Material bruto<textarea data-b="material" placeholder="ex.: depoimentos em Brutos/, logo em assets/, narração em off">${esc(b.material || "")}</textarea></label>
        <div id="mg-thumbs"></div>`}
        <div class="mg-rot">
          <div class="mg-rot-top"><b>Roteiro</b>
            <button type="button" class="mg-chip ${modo === "tem" ? "on" : ""}" data-rotarq title="Abre o Explorer para apontar o arquivo do roteiro (.docx, .pdf, .txt…). Quem lê o arquivo é o Claude.">＋ Adicionar roteiro</button>
            <button type="button" class="mg-chip ${modo === "sem" ? "on" : ""}" data-rotmodo="sem">Não tenho roteiro</button>
            <button type="button" class="mg-chip ${modo === "claude" ? "on" : ""} ${anim ? "destaque" : ""}" data-rotclaude title="Abre uma conversa do Claude na pasta do projeto (no chat do EditClau ou no app, conforme o seu envio), com este briefing, para vocês escreverem o roteiro juntos. Quando ela salvar, o roteiro entra aqui sozinho.">${ic("faisca")} Criar com o Claude</button></div>
          ${modo === "tem" ? `${cartaoRoteiro(b)}
            <label>${b.roteiroArquivo ? "Roteiro colado (opcional, o arquivo já basta)" : "Roteiro do vídeo"}<textarea data-b="roteiro" class="mg-roteiro" placeholder="Cole aqui o roteiro: falas, cenas, textos na tela… ou use ＋ Adicionar roteiro para apontar o arquivo">${esc(b.roteiro || "")}</textarea></label>
            <details class="mg-mais" ${maisAberto ?? (b.obs || "").trim() ? "open" : ""}>
              <summary>Mais detalhes (opcional) <span class="mute">observações</span></summary>${camposMais}</details>`
          : modo === "claude" ? `${b.roteiroPedido?.status === "aguardando"
              ? `<div class="mg-esperando mg-pulsa">${ic("relogio")} <b>Roteiro com o ${nomeMotor()}.</b> Converse com ele ${emChat() ? "no chat do EditClau" : "na sessão aberta na pasta do projeto"}. Quando ele salvar <code>Roteiro/Roteiro.md</code>, o roteiro entra aqui sozinho.</div>
                 <div class="row" style="gap:8px"><button type="button" class="ghost" data-rotabrir>${rot(emChat() ? "enviar" : "claude", emChat() ? "Enviar de novo" : "Abrir a sessão do Claude de novo")}</button><button type="button" class="ghost" data-rotcancelar>Cancelar</button></div>`
              : `<p class="hint" style="margin:0">O Claude escreve o roteiro com você ${emChat() ? "aqui, no chat do EditClau" : "numa sessão aberta na pasta do projeto"}, usando o briefing abaixo.</p>
                 <div class="row"><button type="button" class="primary" data-rotabrir>${rot("claude", emChat() ? "Começar no chat" : "Abrir a sessão do Claude")}</button></div>`}
            <p class="hint" style="margin:0">Quanto mais você preencher aqui, menos o Claude precisa perguntar. Pode completar depois também.</p>${campos}`
          : modo === "sem" ? `<p class="hint" style="margin:0">Sem roteiro, estas informações guiam o Claude. Clique nas sugestões de público e tom para preencher.</p>${campos}`
          : `<p class="hint" style="margin:0">Tem o roteiro pronto? Clique em ＋ Adicionar roteiro para apontar o arquivo (.docx, .pdf, .txt…) — o Claude abre o arquivo na hora de montar. Dá para colar o texto também. Se não tem, descreva o vídeo (objetivo, público, tom) e o Claude se guia por isso.</p>`}
        </div>
      </div>
      ${doTrilho.length ? `<div class="mg-sec"><h2>Receitas</h2><p class="sub">Combinações salvas: aplicar marca todas as etapas de uma vez (dá para ajustar depois).</p></div>
        <div class="mg-rec">${doTrilho.map((r) => `<div class="box"><b>${esc(r.nome)}</b>${r.textos ? `<span class="chip" style="align-self:flex-start" title="Aplicar preenche também o Briefing e as instruções da Decupagem">com Briefing e Decupagem</span>` : ""}<span class="mute">${esc(r.descricao || Object.values(r.etapas).flatMap((e) => (e.itens || []).map((i) => i.code)).join(" · "))}</span><div class="row"><button data-rec="${r.id}">Aplicar</button><button class="ghost" data-recdel="${r.id}" title="Apagar receita">${ic("fechar")}</button></div></div>`).join("")}</div>` : ""}
      ${navBar("briefing")}`;
    $(".mg-mais", $("#mg-main"))?.addEventListener("toggle", (e) => { maisAberto = e.target.open; });
    thumbsMaterial();
    if (!anim && !material && dir) api("/api/montagem/material?dir=" + encodeURIComponent(dir)).then((r) => { material = r; thumbsMaterial(); }).catch(() => { material = { itens: [], total: 0 }; thumbsMaterial(); });
  }

  // ---- etapa com opções (ritmo, legendas, transições, layouts, cores, fechamento)
  let detalhe = null;
  // o ritmo é a estrutura (duração dos planos, B-roll, punch-in); as pausas da fala saem na Decupagem (pelo Claude)
  const ritmoNota = () => { const n = (m.silencios || []).length;
    return `<p class="hint" style="margin:6px 0 0"><b>Aqui:</b> duração de cada plano, quando entra B-roll e quanto movimento há dentro do quadro. <b>Não é aqui</b> que se tiram as pausas da fala: isso é a <button class="ghost mini" data-go="cenas">Decupagem</button>.${n ? ` Você já gerou ${n} clipe${n > 1 ? "s limpos" : " limpo"}: a duração por plano vale sobre ${n > 1 ? "eles" : "ele"} (takes já sem pausas, mais curtos).` : ""}</p>`; };
  // minhas referências: a lista editável (converte o vídeo avulso antigo na primeira mexida)
  const refsE = () => { const e = E("estilo"); if (!e.referencias) { e.referencias = mgRefs(e); delete e.avulso; } return e.referencias; };
  let estAba = ""; // "banco" ou "refs"; vazio = decide pelo que já está escolhido
  const refAdd = (tipo, ref) => { const l = refsE(); if (l.some((r) => r.ref.toLowerCase() === ref.toLowerCase())) return false; l.push({ tipo, ref, pegar: ["tudo"], obs: "", principal: !l.length }); E("estilo").modo = "escolher"; return true; };
  const refLinks = () => {
    const campo = $("[data-refurl]"), txt = (campo?.value || "").trim(); if (!txt) return;
    const urls = txt.split(/\s+/).map((u) => /^www\./i.test(u) ? "https://" + u : u);
    if (!urls.every((u) => /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(u))) return toast("Cole o link completo, começando com https://");
    const n = urls.filter((u) => refAdd("link", u)).length;
    if (!n) return toast("Esse link já está na lista");
    redrawEstilo(); recalc();
  };
  const refsHtml = (e) => {
    const l = mgRefs(e), doBanco = e.itens?.[0];
    return `<div class="mg-refs">
      <p class="hint" style="margin:0">Link (Instagram, YouTube, TikTok…) ou arquivo do computador. Vale só neste projeto, sem cadastrar no banco: o Claude assiste e tira o jeito, nunca o conteúdo.</p>
      <div class="mg-ref-add"><input type="url" data-refurl placeholder="Cole o link e aperte Enter" /><button type="button" class="ghost" data-reflink>${rot("novo", "Adicionar link")}</button><button type="button" class="ghost" data-reffile>${ic("pasta")} Adicionar arquivos</button></div>
      ${l.length && doBanco ? `<p class="mg-nota" style="margin:0">O estilo do banco (<b>${esc(doBanco.code)}</b>) manda; as referências entram só no que você marcar em cada uma. <button type="button" class="ghost mini" data-estinc="${esc(doBanco.code)}">Tirar o do banco</button></p>` : l.length > 1 ? `<p class="hint" style="margin:0">A <b>principal</b> manda quando elas discordam.</p>` : ""}
      ${l.map((r, i) => `<div class="mg-ref">
        <div class="mg-ref-top"><span class="chip">${{ link: "link", video: "vídeo", imagem: "imagem", audio: "áudio" }[r.tipo] || r.tipo}</span><b title="${esc(r.ref)}">${esc(mgRefNome(r))}</b>
          ${!doBanco && l.length > 1 ? `<button type="button" class="mg-chip ${r.principal ? "on" : ""}" data-refmain="${i}">${r.principal ? "Principal" : "Tornar principal"}</button>` : ""}
          <button type="button" class="ghost mini" data-reftirar="${i}">Tirar</button></div>
        <div class="mg-presets"><span class="mute">Pegar:</span>${MG_PEGAR.map(([v, t]) => `<button type="button" class="mg-chip ${(r.pegar || []).includes(v) ? "on" : ""}" data-refpegar="${i}|${v}">${t}</button>`).join("")}</div>
        <textarea data-refobs="${i}" rows="4" placeholder="Opcional: o que seguir ou deixar de fora (ex.: os textos entram assim, mas sem o brilho)">${esc(r.obs || "")}</textarea>
      </div>`).join("")}
    </div>`;
  };
  async function refsClick(ev, e) {
    if (ev.target.closest("[data-reflink]")) { refLinks(); return true; }
    if (ev.target.closest("[data-reffile]")) {
      const arqs = await escolherCaminhos("material", "Escolher as referências (Ctrl ou Shift + clique para várias)"); if (!arqs.length) return true;
      for (const a of arqs) refAdd(/\.(mp3|wav|m4a|aac|ogg|flac|aiff?|aifc|opus|wma|amr|ac3|caf|mka)$/i.test(a) ? "audio" : /\.(jpe?g|png|webp|gif|svg|avif|bmp|heic|heif|tiff?|psd|psb|tga|exr|jxl)$/i.test(a) ? "imagem" : "video", a);
      redrawEstilo(); recalc(); return true;
    }
    const tira = ev.target.closest("[data-reftirar]"), main = ev.target.closest("[data-refmain]"), peg = ev.target.closest("[data-refpegar]");
    if (!tira && !main && !peg) return false;
    const l = refsE();
    if (tira) { l.splice(+tira.dataset.reftirar, 1); if (l.length && !l.some((r) => r.principal)) l[0].principal = true; }
    if (main) l.forEach((r, i) => (r.principal = i === +main.dataset.refmain));
    if (peg) { const [i, v] = peg.dataset.refpegar.split("|"), r = l[+i], tem = (r.pegar || []).includes(v);
      r.pegar = v === "tudo" ? ["tudo"] : tem ? r.pegar.filter((x) => x !== v) : [...(r.pegar || []).filter((x) => x !== "tudo"), v];
      if (!r.pegar.length) r.pegar = ["tudo"]; }
    redrawEstilo(); recalc(); return true;
  }
  // ---- Estilo completo no fim do Briefing (11/11/2026): recolhido; aberto, lista as fichas de Vídeo e de Motion com abas,
  // como o Banco visual, e escolhe uma só (ou um vídeo avulso) como referência do vídeo inteiro. Os dados continuam em etapas.estilo.
  let estMotor = "motion", estCat = "tudo", estQ = "", estT = 0;
  // referências completas (R…) que o editor espelhou na aba Motion do banco: aparecem aqui como estilo completo, sem sair de Vídeo › Referências
  const espelhoOpts = () => (idx.espelhos || []).filter((r) => B.REFS[r]).map((r) => ({ code: r, name: String(B.REFS[r].desc).split(/[:;]/)[0].trim().slice(0, 80), tom: B.REFS[r].desc, refs: [r], motor: "motion", cat: "referencias-m", espelho: true, kit: B.REFS[r].kit || "" }));
  const itensEstilo = () => [...B.ITEMS, ...espelhoOpts()];
  function estiloHtml() {
    const e = E("estilo"), it = e.itens?.[0], resumo = estiloAtivo(), ws = estQ.toLowerCase().split(/\s+/).filter(Boolean);
    const todos = itensEstilo();
    const doMotor = todos.filter((i) => (i.motor || "video") === estMotor);
    const cats = [...B.CATS.filter((c) => (c.motor || "video") === estMotor && doMotor.some((i) => i.cat === c.key)), ...(estMotor === "motion" && doMotor.some((i) => i.cat === "referencias-m") ? [{ key: "referencias-m", label: "Referências completas" }] : [])];
    const ops = doMotor.filter((o) => (estCat === "tudo" || o.cat === estCat) && ws.every((w) => [o.code, o.name, o.tom, o.cores, o.fontes, (o.bullets || []).join(" ")].join(" ").toLowerCase().includes(w)));
    const nMotor = (k) => todos.filter((i) => (i.motor || "video") === k).length;
    const nRefs = mgRefs(e).length, aba = e.modo === "claude" ? "ia" : estAba || (nRefs && !it ? "refs" : "banco");
    return `<div class="box mg-form mg-estilo">
      ${resumo ? `<p style="margin:0"><b>Estilo do vídeo:</b> <span class="mg-pill">${esc(resumo)}</span></p>` : ""}
      <div class="mg-modo"><div class="seg">${[["banco", "Do banco"], ["refs", "Minhas referências" + (nRefs ? ` (${nRefs})` : "")], ["ia", "Claude escolhe"]].map(([v, l]) => `<button type="button" data-estaba="${v}" class="${e.modo !== "pular" && aba === v ? "on" : ""}">${l}</button>`).join("")}</div>
        <button type="button" class="mg-chip ${e.modo === "pular" ? "on" : ""}" data-estpular title="Sem estilo: cada parte é escolhida nos Ajustes do estilo">Sem estilo</button></div>
      <p class="hint" style="margin:0">${e.modo === "pular" ? "Sem estilo: cada parte é escolhida nos Ajustes do estilo (ou pelo Claude), e o vídeo pode perder a unidade." : aba === "ia" ? "O Claude escolhe um estilo do banco que combine com o briefing." : aba === "banco" ? "Escolha um estilo (um só). Sem escolha, o Claude escolhe um que combine com o briefing." : ""}${(e.modo === "pular" || aba === "ia") && nRefs ? " As suas referências ficam guardadas, sem uso nesta opção." : ""}</p>
      ${aba === "refs" && e.modo !== "pular" ? refsHtml(e) : ""}
      ${aba === "banco" || e.modo === "pular" ? `${it && e.modo === "escolher" ? `<div class="mg-est-esc"><div><span class="code">${esc(it.code)}</span> <b>${esc(it.name)}</b> <button type="button" class="ghost mini" data-estinc="${esc(it.code)}">Tirar</button></div>
        <label class="mg-est-obs">Como seguir este estilo (opcional)<textarea data-estobs rows="3" placeholder="ex.: siga o ritmo e as transições; as cores vêm do kit do cliente">${esc(it.obs || "")}</textarea></label></div>` : ""}
      <div class="mg-est-nav ${e.modo !== "escolher" ? "off" : ""}">
        <div class="seg">${[["motion", "Motion"], ["video", "Vídeo"]].map(([k, l]) => `<button type="button" data-estmotor="${k}" class="${estMotor === k ? "on" : ""}">${l} <span class="mute">${nMotor(k)}</span></button>`).join("")}</div>
        <input type="search" data-estq value="${esc(estQ)}" placeholder="Buscar: neon, tutorial, MS01…" />
      </div>
      <div class="abas bv-tabs mg-est-tabs ${e.modo !== "escolher" ? "off" : ""}">${[{ key: "tudo", label: "Tudo" }, ...cats].map((c) => `<a href="javascript:void 0" data-estcat="${c.key}" class="${estCat === c.key ? "on" : ""}">${esc(c.label)} <span class="n">${c.key === "tudo" ? doMotor.length : doMotor.filter((i) => i.cat === c.key).length}</span></a>`).join("")}</div>
      <div class="mg-list mg-est-list ${e.modo !== "escolher" ? "off" : ""}">${ops.map((o) => { const on = it?.code === o.code;
        return `<article class="mg-opt ${on ? "on" : ""}">${thumbOpt(o)}<div class="mg-body"><div class="bv-top"><span class="code">${esc(o.code)}</span>${kitBadge(o.kit)}${cutBadge(o.cut)}</div><h3>${esc(o.name)}</h3><p class="tom">${esc(o.tom || o.fontes || "")}</p>${o.bullets?.length ? `<details><summary>Detalhes</summary><ul>${o.bullets.map((b) => `<li>${rich(b)}</li>`).join("")}</ul></details>` : ""}</div>
          <button type="button" class="${on ? "" : "primary"} mg-inc" data-estinc="${esc(o.code)}">${on ? rot("ok", "Escolhido") : rot("novo", "Usar este")}</button></article>`; }).join("") || `<p class="mute">Nada encontrado nesta aba.</p>`}</div>` : ""}
    </div>`;
  }
  function redrawEstilo() { const d = $(".mg-estilo"); if (d) d.outerHTML = estiloHtml(); }
  function drawEstilo() {
    $("#mg-main").innerHTML = `<div class="mg-sec"><h2>Estilo</h2><p class="sub">${esc(ETP().find((x) => x.key === "estilo").dica)}</p></div>${estiloHtml()}${navBar("estilo")}`;
    ligarEstilo();
  }
  function ligarEstilo() {
    const mm = $("#mg-main");
    mm.onchange = null;
    mm.onkeydown = (ev) => { if (ev.key === "Enter" && ev.target.matches("[data-refurl]")) { ev.preventDefault(); refLinks(); } };
    mm.oninput = (ev) => {
      const e = E("estilo"), t = ev.target;
      if (t.matches("[data-estobs]") && e.itens?.[0]) { e.itens[0].obs = t.value; salvar(); }
      else if (t.matches("[data-refobs]")) { const r = refsE()[+t.dataset.refobs]; if (r) { r.obs = t.value; salvar(); } }
      else if (t.matches("[data-estq]")) { clearTimeout(estT); estT = setTimeout(() => { estQ = t.value; redrawEstilo(); const i = $("[data-estq]"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200); }
    };
    mm.onclick = async (ev) => {
      const e = E("estilo");
      if (!ev.target.closest(".mg-estilo")) return;
      if (await refsClick(ev, e)) return;
      const ab = ev.target.closest("[data-estaba]"); if (ab) { const v = ab.dataset.estaba; if (v === "ia") e.modo = "claude"; else { estAba = v; e.modo = "escolher"; } redrawEstilo(); recalc(); return; }
      if (ev.target.closest("[data-estpular]")) { e.modo = e.modo === "pular" ? "escolher" : "pular"; redrawEstilo(); recalc(); return; }
      const mo = ev.target.closest("[data-estmotor]"); if (mo) { estMotor = mo.dataset.estmotor; estCat = "tudo"; redrawEstilo(); return; }
      const ct = ev.target.closest("[data-estcat]"); if (ct) { ev.preventDefault(); estCat = ct.dataset.estcat; redrawEstilo(); return; }
      const inc = ev.target.closest("[data-estinc]"); if (!inc) return;
      const code = inc.dataset.estinc, o = itensEstilo().find((x) => x.code === code);
      if (e.itens?.[0]?.code === code) e.itens = [];
      else if (o) { e.itens = [{ code: o.code, name: o.name, cut: o.cut || null, motor: o.motor || "video", ...(o.espelho ? { referencia: true } : {}), obs: e.itens?.[0]?.obs || "" }]; e.modo = "escolher"; }
      redrawEstilo(); recalc();
    };
  }
  // aviso nas outras etapas quando há um estilo completo: elas seguem o estilo, a não ser que o editor escolha algo nelas
  const estiloAtivo = () => { const e = m.etapas.estilo; if (!e || e.modo === "pular") return null; if (e.modo === "claude") return "o Claude escolhe um estilo do banco"; const l = mgRefs(e), mais = (n) => n ? ` + ${n} referência${n > 1 ? "s" : ""}` : ""; if (e.itens?.[0]) return `${e.itens[0].code} · ${e.itens[0].name}` + mais(l.length); const p = l.find((r) => r.principal) || l[0]; return p ? "referência: " + mgRefNome(p) + mais(l.length - 1) : null; };
  function bannerEstilo() {
    const s = estiloAtivo(); if (!s || !["ritmo", "legenda", "transicoes", "layouts", "cores", "audio", "fechamento"].includes(etapa)) return;
    $("#mg-main").insertAdjacentHTML("afterbegin", avisoUi("info", `Estilo completo: ${esc(s)}`, "Esta etapa segue o estilo. Escolher algo aqui troca só esta parte; em branco, fica tudo no estilo.", `<button class="bt-p" data-go="estilo">Ver estilo</button>`));
  }
  // ---- Fechamento: encerramentos prontos do banco (13/11/2026). Não é estilo para o Claude copiar: o arquivo entra no fim do vídeo como está.
  // A escolha fica em etapas.fechamento.encerramento (caminho, empresa, formato, duração, transparência, entrada, obs).
  let enc = null, encEmp = "", encFmt = "", encVer = {}, encTimer = 0;
  const encDur = (t) => (t >= 60 ? mgTempo(Math.round(t)) : `${Math.round((t || 0) * 10) / 10} s`);
  const encVersao = (g) => { const i = encVer[g.id]; if (i != null && g.versoes[i]) return g.versoes[i]; return g.versoes.find((v) => v.formato === m.briefing.formato) || g.versoes[0]; };
  async function encCarregar(novo) {
    clearTimeout(encTimer);
    try { enc = await api("/api/encerramentos" + (novo ? "?novo=1" : "")); } catch (er) { enc = { erro: er.message, grupos: [], pastas: [], empresas: [], faltando: [] }; }
    if (etapa !== "fechamento") return;
    drawEnc();
    if (enc.preparando) encTimer = setTimeout(() => encCarregar(), 2500);
  }
  // cartão de um encerramento (na janela "Das marcas…"): toca seguindo o mouse, troca de formato e Incluir
  function encCard(g) {
    const e = E("fechamento"), sel = e.encerramento, alvo = m.briefing.formato || "";
    const v = encVersao(g), on = sel && sel.caminho === v.caminho, outra = sel && !on && g.versoes.some((x) => x.caminho === sel.caminho);
    return `<article class="mg-enc-card ${on ? "on" : ""}" data-g="${esc(g.id)}">
        <div class="mg-enc-v ${v.alpha ? "alfa" : ""}" data-rest="${Math.round((v.duracao || 0) * 50) / 100}" title="Passe o mouse para ver o encerramento">${v.previa ? `<video src="${esc(v.previa)}#t=${Math.round((v.duracao || 0) * 50) / 100 || 0.1}" muted playsinline preload="auto"></video><div class="scrub"><i></i></div>` : `<span class="mg-enc-prep">preparando a prévia…</span>`}
          <span class="mg-enc-info">${esc(encDur(v.duracao))}${v.audio ? " · com som" : ""}</span></div>
        <div class="mg-enc-t"><div class="bv-top">${v.alpha ? `<span class="chip" title="Fundo transparente: entra por cima do último plano">transparente</span>` : ""}${alvo && v.formato !== alvo ? `<span class="chip aviso" title="O vídeo é ${esc(alvo)}; este encerramento é ${esc(v.formato)}">formato ${esc(v.formato)} ≠ ${esc(alvo)}</span>` : ""}</div>
          <b class="mg-enc-nome">${esc(g.titulo)}</b>
          <div class="mg-enc-fmts">${g.versoes.map((x, i) => `<button type="button" class="mg-enc-fmt ${x === v ? "on" : ""}" data-encv="${esc(g.id)}|${i}" title="${esc(x.nome)}">${esc(x.formato)}${x.alpha ? " ◐" : ""}${x.nome.match(/\.mov$/i) ? " mov" : ""}</button>`).join("")}</div>
          <button type="button" class="${on ? "" : "primary"} mg-inc" data-encinc="${esc(g.id)}">${on ? rot("ok", "Incluído") : outra ? rot("novo", "Trocar para esta") : rot("novo", "Incluir")}</button></div>
      </article>`;
  }
  // A etapa mostra só o escolhido e dois botões (01/12/2026): "Do computador…" (um arquivo) e "Das marcas…" (janela com os
  // encerramentos de uma marca de cada vez). Os encerramentos são cuidados em Marcas; aqui não há mais lista inteira nem pastas.
  function drawEnc() {
    const box = $("#mg-enc"); if (!box) return;
    const e = E("fechamento"), sel = e.encerramento, alvo = m.briefing.formato || "", off = e.modo !== "escolher";
    const selV = sel && (enc?.grupos || []).flatMap((g) => g.versoes).find((v) => v.caminho === sel.caminho);
    box.innerHTML = `<div class="mg-enc-cab"><div><b>Encerramento pronto</b><p class="hint" style="margin:2px 0 0">Vídeo de encerramento da marca, já editado: entra no fim do vídeo do jeito que está (não é referência de estilo).</p></div>
        <div class="mg-enc-acoes"><button class="ghost" data-encpc>${rot("filme", "Do computador…")}</button><button class="${sel ? "ghost" : "primary"}" data-encmarcas>${rot("marca", sel ? "Trocar (das marcas)…" : "Das marcas…")}</button></div></div>
      ${sel ? `<div class="mg-enc-sel ${off ? "off" : ""}">${selV?.previa ? `<div class="mg-enc-v mg-enc-selv ${sel.alpha ? "alfa" : ""}" data-rest="${Math.round((sel.duracao || 0) * 50) / 100}" title="Passe o mouse para ver"><video src="${esc(selV.previa)}#t=${Math.round((sel.duracao || 0) * 50) / 100 || 0.1}" muted playsinline preload="auto"></video><div class="scrub"><i></i></div></div>` : ""}
        <div><b>${esc(sel.empresa || "")} · ${esc(sel.titulo || sel.nome)}</b> <span class="mute">${esc(sel.formato)} · ${esc(encDur(sel.duracao))}${sel.alpha ? " · fundo transparente" : ""}${sel.audio ? " · com som" : ""}</span> <button class="ghost mini" data-enctirar>Tirar</button>
          <div class="mute" style="word-break:break-all;font-size:11px">${esc(sel.caminho)}</div></div>
        <label>Como entra<select data-encentrada><option value="corte" ${sel.entrada !== "transicao" ? "selected" : ""}>Corte seco</option><option value="transicao" ${sel.entrada === "transicao" ? "selected" : ""}>Transição curta</option></select></label>
        <label class="mg-enc-obs">Observação (opcional)<input data-encobs value="${esc(sel.obs || "")}" placeholder="ex.: entra depois do botão, sem trilha por cima" /></label>
        ${off ? `<p class="hint" style="margin:0;grid-column:1/-1">A etapa está em "${e.modo === "pular" ? "Pular" : "Claude sugere"}": o encerramento só vale em "Escolher". <button class="ghost mini" data-encvoltar>Usar o encerramento</button></p>` : ""}
        ${alvo && sel.formato !== alvo ? `<p class="mg-nota" style="grid-column:1/-1">O encerramento é ${esc(sel.formato)} e o vídeo é ${esc(alvo)}: o Claude vai avisar em vez de esticar a imagem.</p>` : ""}</div>`
      : `<p class="hint" style="margin:8px 0 0">Nenhum encerramento escolhido. Use <b>Das marcas…</b> para ver os encerramentos guardados em cada marca, ou <b>Do computador…</b> para um arquivo solto.</p>`}`;
  }
  // janela "Das marcas…": escolhe a marca, vê os encerramentos dela (passando o mouse) e inclui um
  async function encEscolherModal(e) {
    if (!enc || enc.erro) await encCarregar(true);
    const emps = enc?.empresas || [];
    if (!emps.length) { toast("Nenhuma marca tem encerramento ainda. Adicione em Marcas, na seção Encerramentos da marca."); return; }
    let emp = (e.encerramento?.empresa && emps.includes(e.encerramento.empresa)) ? e.encerramento.empresa : emps.includes(encEmp) ? encEmp : emps[0];
    const md = document.createElement("div"); md.className = "modal mg-enc-modal";
    const pinta = () => {
      const alvo = m.briefing.formato || "";
      let lista = (enc.grupos || []).filter((g) => g.empresa === emp);
      if (alvo) lista = [...lista].sort((a, b) => (b.versoes.some((v) => v.formato === alvo) ? 1 : 0) - (a.versoes.some((v) => v.formato === alvo) ? 1 : 0));
      md.innerHTML = `<div class="in refform mg-enc-modal-in"><div class="row" style="align-items:center;gap:10px"><h3 style="margin:0">Encerramentos das marcas</h3><span style="flex:1"></span><button class="ghost ico" data-x title="Fechar">${ic("fechar")}</button></div>
        <div class="mg-enc-marcas">${emps.map((x) => `<button type="button" class="chip-btn ${x === emp ? "on" : ""}" data-encm="${esc(x)}">${esc(x)} <span class="mute">${(enc.grupos || []).filter((g) => g.empresa === x).length}</span></button>`).join("")}</div>
        <p class="hint" style="margin:0">Passe o mouse para ver${alvo ? ` · o formato do vídeo (${esc(alvo)}) aparece primeiro` : ""}. Para pôr ou tirar encerramentos de uma marca, use a aba <b>Marcas</b>.</p>
        <div class="mg-enc-grade">${lista.map(encCard).join("") || `<p class="hint">Esta marca não tem encerramento.</p>`}</div></div>`;
    };
    pinta(); document.body.appendChild(md);
    md.onpointermove = encScrub; md.onpointerout = encScrubFim;
    md.onclick = (ev) => {
      const t = ev.target;
      if (t === md || t.closest("[data-x]")) { md.remove(); return; }
      const mb = t.closest("[data-encm]"); if (mb) { emp = encEmp = mb.dataset.encm; pinta(); return; }
      const fv = t.closest("[data-encv]"); if (fv) { const [gid, i] = fv.dataset.encv.split("|"); encVer[gid] = +i; pinta(); return; }
      const inc = t.closest("[data-encinc]"); if (!inc) return;
      const g = (enc.grupos || []).find((x) => x.id === inc.dataset.encinc); if (!g) return;
      const v = encVersao(g);
      if (e.encerramento?.caminho === v.caminho) { delete e.encerramento; pinta(); }
      else { e.encerramento = encSelecao(v, g, e.encerramento); e.modo = "escolher"; md.remove(); toast("Encerramento incluído: " + g.titulo); }
      drawOpcoes("fechamento"); recalc();
    };
  }
  const FMT_ENC = ["9:16", "4:5", "1:1", "4:3", "16:9"];
  const encSelecao = (v, g, extra) => ({ caminho: v.caminho, nome: v.nome, empresa: g.empresa, titulo: g.titulo, formato: v.formato, w: v.w, h: v.h, duracao: v.duracao, alpha: !!v.alpha, audio: !!v.audio, entrada: extra?.entrada || "corte", obs: extra?.obs || "" });
  function encInput(ev, e) {
    const t = ev.target;
    if (t.matches("[data-encemp]")) { encEmp = t.value; drawEnc(); return true; }
    if (t.matches("[data-encfmtf]")) { encFmt = t.value; drawEnc(); return true; }
    if (t.matches("[data-encentrada]") && e.encerramento) { e.encerramento.entrada = t.value; salvar(); recalc(); return true; }
    if (t.matches("[data-encobs]") && e.encerramento) { e.encerramento.obs = t.value; salvar(); return true; }
    return false;
  }
  async function encClick(ev, e) {
    const t = ev.target;
    const fv = t.closest("[data-encv]"); if (fv) { const [gid, i] = fv.dataset.encv.split("|"); encVer[gid] = +i; drawEnc(); return true; }
    const inc = t.closest("[data-encinc]");
    if (inc) {
      const g = (enc?.grupos || []).find((x) => x.id === inc.dataset.encinc); if (!g) return true;
      const v = encVersao(g);
      if (e.encerramento?.caminho === v.caminho) delete e.encerramento;
      else { e.encerramento = encSelecao(v, g, e.encerramento); e.modo = "escolher"; }
      drawOpcoes("fechamento"); recalc(); return true;
    }
    if (t.closest("[data-enctirar]")) { delete e.encerramento; drawOpcoes("fechamento"); recalc(); return true; }
    if (t.closest("[data-encvoltar]")) { e.modo = "escolher"; drawOpcoes("fechamento"); recalc(); return true; }
    if (t.closest("[data-encmarcas]")) { await encEscolherModal(e); return true; }
    if (t.closest("[data-encpc]")) { await encDoComputador(e); return true; }
    return false;
  }
  // Passar o mouse num encerramento reproduz seguindo o cursor, como nas miniaturas dos cards de vídeo
  function encScrub(ev) {
    const th = ev.target.closest?.(".mg-enc-v"), v = th?.querySelector("video"); if (!v || !v.duration) return;
    const r = th.getBoundingClientRect(), x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
    if (!v._scrub) { v._scrub = true; v.addEventListener("seeked", () => { if (v._want != null && Math.abs(v.currentTime - v._want) > 0.05) v.currentTime = v._want; }); }
    v._want = x * v.duration; if (!v.seeking) v.currentTime = v._want;
    th.classList.add("scrubbing"); const bar = th.querySelector(".scrub i"); if (bar) bar.style.width = x * 100 + "%";
  }
  function encScrubFim(ev) {
    const th = ev.target.closest?.(".mg-enc-v"); if (!th || th.contains(ev.relatedTarget)) return;
    th.classList.remove("scrubbing"); const v = th.querySelector("video"), r = +th.dataset.rest || 0.1; if (v && v.duration) { v._want = r; if (!v.seeking) v.currentTime = r; }
  }
  // Um arquivo do computador: vale só para este vídeo ou fica guardado no banco, numa empresa
  async function encDoComputador(e) {
    const p = await escolherCaminho("video", "Escolher o encerramento pronto"); if (!p) return;
    let info; try { info = await api("/api/encerramentos/info", { method: "POST", body: { caminho: p } }); } catch (er) { toast(er.message); return; }
    const md = document.createElement("div"); md.className = "modal";
    md.innerHTML = `<div class="in refform"><h3 style="margin-top:0" data-ico="filme">Usar este encerramento</h3>
      <p class="sub"><code style="word-break:break-all">${esc(info.nome)}</code><br/>${esc(info.formato)} · ${esc(encDur(info.duracao))}${info.alpha ? " · fundo transparente" : ""}${info.audio ? " · com som" : " · sem som"}</p>
      <label>Marca<input data-ep list="enc-emps" value="${esc(encEmp || "")}" placeholder="ex.: Marca A, Marca B" /><datalist id="enc-emps">${(enc?.empresas || []).map((x) => `<option value="${esc(x)}">`).join("")}</datalist></label>
      <label>Nome<input data-nm value="${esc(info.titulo || info.nome)}" /></label>
      <label class="chk"><input type="checkbox" data-guardar checked /> Guardar nos encerramentos da marca (aparece em Marcas e nos próximos vídeos)</label>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="ghost" data-x>Cancelar</button><button class="primary" data-ok>Usar neste vídeo</button></div></div>`;
    document.body.appendChild(md);
    md.onclick = async (ev) => {
      if (ev.target === md || ev.target.closest("[data-x]")) { md.remove(); return; }
      if (!ev.target.closest("[data-ok]")) return;
      const empresa = md.querySelector("[data-ep]").value.trim(), nome = md.querySelector("[data-nm]").value.trim() || info.titulo || info.nome;
      try { if (md.querySelector("[data-guardar]").checked) { enc = await api("/api/encerramentos/avulso", { method: "POST", body: { caminho: info.caminho, empresa, nome } }); toast("Guardado nos encerramentos da marca"); } }
      catch (er) { toast(er.message); return; }
      e.encerramento = { ...encSelecao(info, { empresa: empresa || "Sem marca", titulo: nome }, e.encerramento), titulo: nome }; e.modo = "escolher";
      md.remove(); drawOpcoes("fechamento"); recalc();
    };
  }
  function drawOpcoes(k) {
    const s = ETP().find((x) => x.key === k), e = E(k);
    const ops = opcoes(k).map((o) => ({ o, r: relev(o) })).sort((a, b) => b.r - a.r);
    const topo = ops.filter((x) => x.r > 0).slice(0, 3).map((x) => x.o.code);
    const escolhido = (code) => e.itens.find((i) => i.code === code);
    $("#mg-main").innerHTML = `
      <div class="mg-sec"><h2>${s.label}</h2><p class="sub">${esc(s.dica)}</p>${k === "ritmo" ? ritmoNota() : ""}</div>
      ${k === "estilo" && !ops.length ? avisoUi("info", "Ainda não há estilos de Motion no banco", `Para criar um: <b>Banco visual › Referência</b>, categoria <b>Estilo completo</b>, e peça o cadastro ao Claude. Enquanto isso, dá para usar um vídeo avulso aqui embaixo.`) : ""}
      ${modoBar(k)}
      ${k === "fechamento" ? `<div class="box mg-enc" id="mg-enc"></div>` : ""}
      <div class="mg-list ${e.modo !== "escolher" ? "off" : ""}">${ops.map(({ o }) => { const it = escolhido(o.code);
        return `<article class="mg-opt ${it ? "on" : ""}" data-code="${esc(o.code)}">
          ${thumbOpt(o)}
          <div class="mg-body">
            <div class="bv-top"><span class="code">${esc(o.code)}</span>${topo.includes(o.code) ? `<span class="chip feito">combina</span>` : ""}${kitBadge(o.kit)}${cutBadge(o.cut)}${(o.refs || []).map((r) => `<span class="chip">${r}</span>`).join("")}</div>
            <h3>${esc(o.name)}</h3>
            <p class="tom">${esc(o.tom || o.fontes || "")}${o.detalhe ? `<br/><span class="mute">${esc(o.detalhe)}</span>` : ""}</p>
            ${o.bullets?.length ? `<details ${detalhe === o.code ? "open" : ""}><summary>Detalhes</summary><ul>${o.bullets.map((b) => `<li>${rich(b)}</li>`).join("")}</ul></details>` : ""}
            ${it ? `<input class="mg-obs" data-obs="${esc(o.code)}" value="${esc(it.obs || "")}" placeholder="Como usar aqui (opcional): ex.: só no título de abertura" />` : ""}
          </div>
          <button class="${it ? "" : "primary"} mg-inc" data-inc="${esc(o.code)}">${it ? rot("ok", "Incluído") : rot("novo", "Incluir")}</button>
        </article>`; }).join("")}</div>
      ${navBar(k)}`;
    if (k === "fechamento") { drawEnc(); encCarregar(); }
    $("#mg-main").onpointermove = encScrub; $("#mg-main").onpointerout = encScrubFim;
    $("#mg-main").oninput = (ev) => { if (k === "fechamento" && encInput(ev, e)) return; const c = ev.target.dataset.obs; if (c) { escolhido(c).obs = ev.target.value; salvar(); } else if (ev.target.id === "mg-eobs") { e.obs = ev.target.value; salvar(); } };
    $("#mg-main").onclick = async (ev) => {
      if (k === "fechamento" && await encClick(ev, e)) return;
      const inc = ev.target.closest("[data-inc]"); if (!inc) return;
      const o = opcoes(k).find((x) => x.code === inc.dataset.inc);
      if (escolhido(o.code)) e.itens = e.itens.filter((i) => i.code !== o.code);
      else { if (k === "estilo") e.itens = []; e.itens.push({ code: o.code, name: o.name, cut: o.cut || null, obs: "" }); e.modo = "escolher"; } // estilo: um só
      detalhe = null; drawOpcoes(k); recalc();
    };
  }
  // ---- etapa: áudio (banco de áudio; favoritos primeiro)
  let aq = "", aPl = "", aFav = false, aPastas = [], aTOpen = {}, aPOpen = true, aNos = null, mgPls = [];
  // Para que serve cada som no vídeo (13/11/2026): o Claude posiciona o som pelo uso. "efeito sonoro" e "transição" são os usos antigos e continuam valendo.
  const AUD_USOS = [
    ["Música e vinhetas", [["trilha", "Música de fundo do vídeo."], ["abertura", "Vinheta sonora do começo do vídeo (não é a trilha)."], ["fechamento", "Vinheta sonora do encerramento (não é a trilha)."]]],
    ["Transições", [["transição de cena", "Som no corte entre dois planos ou cenas (whoosh, swish)."], ["transição de elemento", "Som na troca de um elemento dentro do mesmo plano: um título dá lugar a outro, um card troca por outro."]]],
    ["Texto", [["entrada de texto", "Som quando um título ou texto aparece."], ["saída de texto", "Som quando um título ou texto some."], ["impacto na legenda", "Batida na palavra de destaque da legenda ou no texto que \"bate\" na tela."]]],
    ["B-roll", [["entrada de b-roll", "Som quando um b-roll ou imagem de apoio entra."], ["saída de b-roll", "Som quando o b-roll sai e volta o plano principal."]]],
    ["Animação", [["entrada de animação", "Som quando uma animação (card, ícone, motion) aparece."], ["saída de animação", "Som quando a animação sai."]]],
    ["Efeitos", [["sfx de impacto", "Hit, batida ou golpe em momento de ênfase que não é legenda (zoom seco, corte de impacto, número que aparece)."], ["sfx de efeito", "Som de efeito visual: glitch, brilho, riser, partículas, magia."], ["clique / interface", "Clique, pop, notificação, digitação: elementos de tela e interface."], ["ambiente", "Ambiência ou som de fundo da cena (rua, escritório, sala)."]]],
    ["Sem detalhar", [["efeito sonoro", "Uso antigo: o Claude decide onde pôr pelo contexto."], ["transição", "Uso antigo: o Claude decide se é de cena ou de elemento."]]],
  ];
  const usoConhecido = (u) => AUD_USOS.some(([, l]) => l.some(([v]) => v === u));
  const usoSelect = (i) => `<select data-uso="${esc(i.f)}" title="Para que serve este som no vídeo">${i.uso && !usoConhecido(i.uso) ? `<option selected>${esc(i.uso)}</option>` : ""}${AUD_USOS.map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(([v, t]) => `<option value="${esc(v)}" title="${esc(t)}" ${i.uso === v ? "selected" : ""}>${esc(v)}</option>`).join("")}</optgroup>`).join("")}</select>`;
  // chute inicial do uso pelo nome e pela pasta; o editor ajusta na lista. `onde` = pasta do banco (null: arquivo do computador, sem pasta)
  const usoPadrao = (nome, onde) => {
    if (/fundo|trilha|music|músic/i.test(onde || "")) return "trilha";
    const t = `${nome} ${onde || ""}`;
    if (/impact|\bhit\b|boom|slam|punch|stomp|batida/i.test(t)) return "sfx de impacto";
    if (/whoosh|woosh|wosh|swoosh|swish|passby|air-?blow/i.test(t)) return "transição de cena";
    if (/click|clique|\btap\b|button|interface|\bui\b|notif|\bpop\b/i.test(t)) return "clique / interface";
    if (/riser|sfx|efeito|glitch|shimmer|sparkle|magic|shine/i.test(t)) return "sfx de efeito";
    if (/ambien|ambiênc|room ?tone/i.test(t)) return "ambiente";
    return onde == null ? "trilha" : "sfx de efeito";
  };
  // árvore de pastas do banco (como o filtro "Pastas" do Banco de áudio): marcar uma pasta inclui as subpastas dela
  const aPasta = (a) => [a.root, a.cat === "(raiz)" ? "" : a.cat, ...String(a.sub || "").split(" / ")].filter(Boolean).join(" › ");
  const aNaPasta = (k, sel) => k === sel || k.startsWith(sel + " › ");
  function aArvore() {
    if (aNos) return aNos;
    const nos = new Map();
    for (const a of audios) {
      a._p = aPasta(a); const partes = a._p.split(" › ");
      partes.forEach((p, i) => { const key = partes.slice(0, i + 1).join(" › "); if (!nos.has(key)) { nos.set(key, { key, label: p, n: 0, filhos: new Set() }); if (i) nos.get(partes.slice(0, i).join(" › ")).filhos.add(key); } nos.get(key).n++; });
    }
    return (aNos = nos);
  }

  // estilo sonoro (04/12/2026): um estilo S do Banco de áudio (estilos-sonoros.md, rota /api/audio/estilos) vale para o vídeo inteiro; vazio = segue o estilo do vídeo
  let somLista = null; const somFichas = () => somLista || [];
  function somBloco(e) {
    const lista = somFichas(); if (!lista.length) return "";
    const at = lista.find((i) => i.code === e.som?.code);
    return `<div class="box mg-som">
      <div class="mg-tr-h"><b>Estilo sonoro</b><span class="sl-i" tabindex="0" role="img" aria-label="Ajuda: estilo sonoro" data-tip="O jeito do som do vídeo inteiro: quantos efeitos entram, de que tipo, em que volume e como a trilha conversa com os cortes. Um por vídeo, para o som não virar mistura. Deixe em branco e o som segue o estilo do vídeo.">i</span></div>
      <div class="mg-som-grade" role="radiogroup" aria-label="Estilo sonoro">
        <button type="button" role="radio" aria-checked="${!at}" class="mg-som-op auto ${at ? "" : "on"}" data-somest="" title="O som segue o estilo do vídeo; o Claude escolhe pelo briefing"><span class="mg-som-cp">${ic("faisca")}</span><b>Segue o estilo</b><small>o Claude escolhe</small></button>
        ${lista.map((i) => `<button type="button" role="radio" aria-checked="${at?.code === i.code}" class="mg-som-op ${at?.code === i.code ? "on" : ""}" data-somest="${esc(i.code)}" title="${esc(i.tom || "")}"><span class="mg-som-cp" ${i.capa ? `style="background-image:url('${esc(i.capa)}')"` : ""}>${at?.code === i.code ? `<i class="mg-som-ok">${ic("ok")}</i>` : ""}${typeof esPlayBtn === "function" ? esPlayBtn(i.audio, i.code) : ""}</span><b>${esc(i.name)}</b><small>${esc(i.code)}</small></button>`).join("")}
      </div>
      ${at ?`<ul class="mg-som-l">${(at.bullets || []).slice(0, 3).map((b) => `<li>${esc(b.split(String.fromCharCode(96)).join(""))}</li>`).join("")}</ul>` : `<p class="hint" style="margin:6px 0 0">Com trilha de batida marcada, o Claude mede a batida e põe cortes, transições e revelações no tempo da música.</p>`}
    </div>`;
  }
  const trUrl = (f) => `/api/montagem/trilha?dir=${encodeURIComponent(dir)}&f=${encodeURIComponent(f)}`;
  // campo "Trilha do vídeo": músicas do computador (uma ou mais); com várias, o Claude escolhe pelo tom do briefing ou usa todas
  function trilhasBloco(e) {
    const ext = e.itens.filter((i) => i.externa), tom = String(m.briefing?.tom || "").trim(), escolhe = e.trilhaEscolha !== "todas";
    return `<div class="box mg-trilhas">
      <div class="mg-tr-h"><b>Áudios do computador</b><span class="sl-i" tabindex="0" role="img" aria-label="Ajuda: áudios do computador" data-tip="Traga do computador a trilha (música) ou qualquer outro som: escolha o uso de cada um na lista (trilha, efeito sonoro, abertura…). Com mais de uma trilha, o Claude pode escolher a que combina com o tom do briefing. O arquivo não é movido nem alterado: só o caminho fica guardado no projeto.">i</span><span style="flex:1"></span><button class="primary" data-trilha-add title="Escolher um ou mais arquivos de áudio do computador">+ Adicionar do computador</button></div>
      ${ext.length ? "" : `<p class="hint" style="margin:8px 0 0">Nenhum áudio do computador ainda. Sem trilha, o Claude escolhe sozinho no Banco de áudio (ou escolha uma abaixo).</p>`}
      ${ext.length > 1 ? `<div class="mg-tr-esc">
        <label><input type="radio" name="trilhaEsc" value="claude" ${escolhe ? "checked" : ""} /> O Claude escolhe <b>uma</b> entre as minhas, pelo tom do briefing${tom ? ` (“${esc(tom)}”)` : ""}</label>
        <label><input type="radio" name="trilhaEsc" value="todas" ${escolhe ? "" : "checked"} /> Usar todas, cada uma no uso marcado (trilha, abertura, fechamento…)</label>
        ${escolhe && !tom ? `<p class="hint" style="margin:2px 0 0">${ic("aviso")} O campo <b>Tom</b> do briefing está vazio: preencha para ele escolher melhor.</p>` : ""}</div>` : ""}
    </div>`;
  }
  async function drawAudio() {
    const e = E("audio");
    if (!audios) { $("#mg-main").innerHTML = `<div class="empty">Carregando o banco de áudio…</div>`; try { const r = await api("/api/audio"); audios = r.list; mgPls = r.playlists || []; } catch { audios = []; } }
    if (!somLista) { try { somLista = (await api("/api/audio/estilos")).estilos || []; } catch { somLista = []; } }
    const sy = $("#mg-afiltros")?.scrollTop || 0, sl = $("#mg-alist")?.scrollTop || 0;
    const ws = aq.split(/\s+/).filter(Boolean);
    if (aPl && !mgPls.some((p) => p.id === aPl)) aPl = "";
    const nos = aArvore(); aPastas = aPastas.filter((k) => nos.has(k));
    const plSet = aPl ? new Set(mgPls.find((p) => p.id === aPl).itens) : null, filtrado = !!(aFav || aPl || aPastas.length);
    const achados = audios.filter((a) => (!aFav || a.fav) && (!plSet || plSet.has(a.f)) && (!aPastas.length || aPastas.some((s) => aNaPasta(a._p, s))) && ws.every((w) => (a.name + " " + a.cat + " " + a.sub + " " + a.root).toLowerCase().includes(w)))
      .sort((a, b) => (b.fav - a.fav) || a.name.localeCompare(b.name, "pt")), lim = filtrado ? 500 : 60, lista = achados.slice(0, lim);
    // filtros à direita, como no Banco de áudio: favoritos, playlists e pastas em árvore
    const topo = [...nos.values()].filter((n) => !n.key.includes(" › ")), raizes = topo.length === 1 ? [...topo[0].filhos].map((k) => nos.get(k)) : topo;
    const noHtml = (n, d) => { const filhos = [...n.filhos].map((k) => nos.get(k)).sort((a, b) => a.label.localeCompare(b.label, "pt", { numeric: true })), aberto = !!aTOpen[n.key], marcado = aPastas.includes(n.key), herdado = !marcado && aPastas.some((s) => aNaPasta(n.key, s));
      return `<div class="tno" style="--d:${d}">${filhos.length ? `<button class="tarw ${aberto ? "on" : ""}" data-mgtopen="${esc(n.key)}" title="${aberto ? "Recolher" : "Ver subpastas"}">▸</button>` : `<span class="tarw"></span>`}<label class="fopt" title="${esc(n.key)}"><input type="checkbox" data-mgpasta="${esc(n.key)}" ${marcado || herdado ? "checked" : ""} ${herdado ? "disabled" : ""}/><span>${esc(n.label)}</span><span class="n">${n.n}</span></label></div>` + (aberto ? filhos.map((f) => noHtml(f, d + 1)).join("") : ""); };
    const filtrosHtml = `<div class="fside-h"><span>Filtros</span>${filtrado ? `<button class="ghost fclear" data-mgfclear>Limpar</button>` : ""}</div>
      <label class="fopt fav"><input type="checkbox" data-mgfav ${aFav ? "checked" : ""}/><span>${ic("estrelacheia")} Só favoritos</span><span class="n">${audios.filter((a) => a.fav).length}</span></label>
      <section class="fgrp open"><div class="fgrp-h apl-h"><span>Playlists</span></div>
        <div class="fgrp-b">${mgPls.length ? `<label class="fopt"><input type="radio" name="mgplf" data-mgpl="" ${!aPl ? "checked" : ""}/><span>Todas as faixas</span></label>` + mgPls.map((p) => `<label class="fopt" title="${esc(p.nome)}"><input type="radio" name="mgplf" data-mgpl="${esc(p.id)}" ${aPl === p.id ? "checked" : ""}/><span>${esc(p.nome)}</span><span class="n">${p.itens.length}</span></label>`).join("") : `<p class="hint" style="margin:4px 0">Nenhuma ainda. Use ${ic("lista")} num áudio para pôr numa playlist.</p>`}</div></section>
      <section class="fgrp ${aPOpen ? "open" : ""}"><button class="fgrp-h" data-mgfopen aria-expanded="${aPOpen}"><span class="arw">▸</span>Pastas${aPastas.length ? `<span class="fsel">${aPastas.length}</span>` : ""}</button>
        <div class="fgrp-b tree">${raizes.sort((a, b) => a.label.localeCompare(b.label, "pt", { numeric: true })).map((n) => noHtml(n, 0)).join("")}</div></section>`;
    const esc2 = (f) => e.itens.find((i) => i.f === f);
    const doBanco = (f) => audios.find((x) => x.f === f);
    // ★ e playlist (11/11/2026): só para áudios do Banco de áudio (os do computador não estão numa pasta do banco)
    const favPl = (f) => { const a = doBanco(f); if (!a) return ""; const em = mgPls.filter((p) => p.itens.includes(f));
      return `<button class="ico a-fav ${a.fav ? "on" : ""}" data-afav="${esc(f)}" title="${a.fav ? "Tirar dos favoritos" : "Favoritar"}">${ic(a.fav ? "estrelacheia" : "estrela")}</button><button class="ico ${em.length ? "on" : ""}" data-apl="${esc(f)}" title="Pôr numa playlist${em.map((p, k) => (k ? ", " : ": ") + p.nome).join("")}">${ic("lista")}</button>`; };
    $("#mg-main").innerHTML = `
      <div class="mg-sec"><h2>${ETP().find((x) => x.key === "audio").label}</h2><p class="sub">Trilha e efeitos sonoros do Banco de áudio. Clique no play para ouvir; os favoritos aparecem primeiro. Marque para que serve cada som: o Claude põe cada um no momento certo.</p>
        <details class="mg-usos"><summary>Para que serve cada uso</summary><dl>${AUD_USOS.map(([g, l]) => `<dt>${esc(g)}</dt>` + l.map(([v, t]) => `<dd><b>${esc(v)}</b>: ${esc(t)}</dd>`).join("")).join("")}</dl></details></div>
      ${modoBar("audio")}
      ${e.modo !== "pular" ? somBloco(e) : ""}
      ${trilhasBloco(e)}
      ${e.itens.length ? `<div class="mg-escolhidos">${e.itens.map((i) => `<div class="mg-aud on"><button class="a-play" data-play="${esc(i.f)}" title="Ouvir">${ic("play")}</button><div class="a-info" title="${esc(i.externa ? i.f : "")}"><b>${esc(i.name)}</b><span>${esc(i.uso || "")}${i.externa ? " · do computador" : ""}${i.escolhida ? " · " + ic("ok") + " escolhida pelo Claude" + (i.motivo ? ": " + esc(i.motivo) : "") : ""}</span></div>
        <label class="mg-dir" title="O Claude pesquisa na web a origem e a licença desta faixa antes de montar e avisa se há restrição (é triagem, não parecer jurídico)"><input type="checkbox" data-direitos="${esc(i.f)}" ${i.direitos ? "checked" : ""} /> conferir direitos</label>
        ${usoSelect(i)}${favPl(i.f)}<button data-ainc="${esc(i.f)}" class="ico" title="Tirar">${ic("fechar")}</button></div>`).join("")}</div>` : ""}
      <div class="mg-ahub ${e.modo !== "escolher" ? "off" : ""}">
        <div class="mg-amain">
          <div class="toolbar" style="margin:12px 0 8px"><input id="mg-aq" type="search" placeholder="Buscar: corporativo, whoosh, batida…" value="${esc(aq)}" />
            ${aPl && lista.length ? `<button class="ghost" data-apl-todas title="Incluir no vídeo todos os áudios desta playlist">${rot("novo", "Incluir a playlist")}</button>` : ""}
            <span class="hint" style="margin:0">${achados.length > lim ? `${lim} primeiros de ${achados.length}: refine a busca ou use os filtros` : achados.length + " áudio(s)"}</span></div>
          <div class="mg-alist" id="mg-alist">${lista.length ? lista.map((a) => `<div class="mg-aud ${esc2(a.f) ? "on" : ""}"><button class="a-play" data-play="${esc(a.f)}" title="Ouvir">${ic("play")}</button><div class="a-info"><b>${esc(a.name)}</b><span>${esc(a.root)} › ${esc(a.cat)}${a.sub ? " › " + esc(a.sub) : ""}</span></div>${favPl(a.f)}<button class="mg-ainc ${esc2(a.f) ? "" : "primary"}" data-ainc="${esc(a.f)}">${esc2(a.f) ? rot("ok", "Incluído") : rot("novo", "Incluir")}</button></div>`).join("") : vazioBusca("Nenhum áudio com esses filtros", "#mg-aq,[data-mgfclear]", "Tente outra palavra ou limpe os filtros.")}</div>
        </div>
        <aside class="fside" id="mg-afiltros">${filtrosHtml}</aside>
      </div>
      ${navBar("audio")}`;
    if ($("#mg-afiltros")) $("#mg-afiltros").scrollTop = sy; if ($("#mg-alist")) $("#mg-alist").scrollTop = sl;
    let t; $("#mg-aq").oninput = (ev) => { clearTimeout(t); t = setTimeout(() => { aq = ev.target.value.trim().toLowerCase(); drawAudio().then(() => { const i = $("#mg-aq"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }); }, 200); };
    $("#mg-main").onchange = (ev) => { const f = ev.target.dataset.uso; if (f) { esc2(f).uso = ev.target.value; salvar(); }
      if (ev.target.matches("[data-mgfav]")) { aFav = ev.target.checked; drawAudio(); return; }
      if (ev.target.matches("[data-mgpl]")) { aPl = ev.target.dataset.mgpl; drawAudio(); return; }
      const pa = ev.target.dataset.mgpasta; if (pa) { aPastas = ev.target.checked ? [...new Set([...aPastas, pa])] : aPastas.filter((k) => k !== pa); drawAudio(); return; }
      if (ev.target.name === "trilhaEsc") { e.trilhaEscolha = ev.target.value; salvar(); drawAudio(); return; }

      const d = ev.target.dataset.direitos; if (d) { const it = esc2(d); if (it) { it.direitos = ev.target.checked; if (!it.direitos) delete it.direitosResultado; salvar(); drawSum(); } } };
    $("#mg-main").oninput = (ev) => { if (ev.target.id === "mg-eobs") { e.obs = ev.target.value; salvar(); } };
    $("#mg-main").onclick = async (ev) => {
      const so = ev.target.closest("[data-somest]"); if (so) { const it = somFichas().find((i) => i.code === so.dataset.somest); if (it) e.som = { code: it.code, name: it.name }; else delete e.som; salvar(); drawSum(); drawAudio(); return; }
      const to = ev.target.closest("[data-mgtopen]"); if (to) { aTOpen[to.dataset.mgtopen] = !aTOpen[to.dataset.mgtopen]; drawAudio(); return; }
      if (ev.target.closest("[data-mgfopen]")) { aPOpen = !aPOpen; drawAudio(); return; }
      if (ev.target.closest("[data-mgfclear]")) { aFav = false; aPl = ""; aPastas = []; drawAudio(); return; }
      const fv = ev.target.closest("[data-afav]");
      if (fv) { const a = doBanco(fv.dataset.afav); if (!a) return; a.fav = !a.fav; api("/api/audio/fav", { method: "POST", body: { f: a.f, on: a.fav } }).catch((er) => toast(er.message)); drawAudio(); return; }
      const pb = ev.target.closest("[data-apl]");
      if (pb) { menuPlaylist(pb.dataset.apl, pb, mgPls, () => { const em = mgPls.some((p) => p.itens.includes(pb.dataset.apl)); pb.classList.toggle("on", em); }); return; }
      if (ev.target.closest("[data-apl-todas]")) {
        const pl = mgPls.find((p) => p.id === aPl); let n = 0;
        for (const f of pl?.itens || []) { const a = doBanco(f); if (!a || esc2(f)) continue; e.itens.push({ code: "AUD", name: a.name, f, uso: usoPadrao(a.name, a.cat + " " + a.sub), obs: "" }); n++; }
        e.modo = "escolher"; toast(n ? `${n} áudio(s) da playlist incluído(s)` : "Todos já estavam incluídos"); drawAudio(); recalc(); return;
      }
      const ta = ev.target.closest("[data-trilha-add]");
      if (ta) { // áudios do computador (um ou vários): fica só a referência ao arquivo, ele não é movido nem alterado
        const arqs = await escolherCaminhos("audio", "Escolher os áudios do computador (Ctrl ou Shift + clique para vários)"); if (!arqs.length) return;
        let n = 0;
        for (const arq of arqs) {
          if (e.itens.some((i) => i.externa && String(i.f).toLowerCase() === arq.toLowerCase())) continue;
          const nome = arq.split(/[\\/]/).pop().replace(/\.[^.]+$/, "");
          e.itens.push({ code: "AUD", name: nome, f: arq, externa: true, uso: usoPadrao(nome, null), obs: "" }); n++;
        }
        if (!n) { toast("Esse áudio já está na lista"); return; }
        e.modo = "escolher"; if (e.itens.filter((i) => i.externa && i.uso === "trilha").length > 1 && !e.trilhaEscolha) e.trilhaEscolha = "claude";
        drawAudio(); recalc(); return;
      }
      const p = ev.target.closest("[data-play]");
      if (p) { const f = p.dataset.play; if (mgAudio.dataset.f === f && !mgAudio.paused) { mgAudio.pause(); p.innerHTML = ic("play"); } else { document.querySelectorAll("[data-play]").forEach((b) => (b.innerHTML = ic("play"))); mgAudio.src = esc2(f)?.externa ? trUrl(f) : audioUrl(f); mgAudio.dataset.f = f; mgAudio.play(); p.innerHTML = ic("pause"); } return; }
      const b = ev.target.closest("[data-ainc]"); if (!b) return;
      const f = b.dataset.ainc, a = audios.find((x) => x.f === f) || esc2(f);
      if (esc2(f)) e.itens = e.itens.filter((i) => i.f !== f);
      else { e.itens.push({ code: "AUD", name: a.name, f, uso: usoPadrao(a.name, a.cat + " " + a.sub), obs: "" }); e.modo = "escolher"; }
      drawAudio(); recalc();
    };
  }
  const mgAudio = new Audio();
  mgAudio.onended = () => document.querySelectorAll("[data-play]").forEach((b) => (b.innerHTML = ic("play")));

  const modoBar = (k) => { const e = E(k); return `<div class="mg-modo"><div class="seg">${Object.entries(MG_MODOS).map(([v, l]) => `<button data-modo="${v}" class="${e.modo === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <span class="hint" style="margin:0">${k === "estilo" ? (e.modo === "claude" ? "O Claude escolhe um estilo do banco (Motion) que combine com o briefing." : e.modo === "pular" ? "Sem estilo completo: o vídeo é montado por partes." : "Escolha um estilo (um só) ou um vídeo avulso, mais abaixo.") : e.modo === "claude" ? "O Claude escolhe nesta etapa, seguindo o briefing e as regras do banco." : e.modo === "pular" ? "Esta etapa não entra no vídeo." : "Inclua uma ou mais opções; anote como usar cada uma."}</span></div>
    <label class="mg-eobs">Observações desta etapa<input id="mg-eobs" value="${esc(e.obs || "")}" placeholder="opcional: ex.: transições só entre blocos de depoimento" /></label>`; };
  // ---- trilho de animação: etapas "Voz e tempo" e "Visual e cenas" (m.animacao), resumo e linhas do painel lateral
  const A = () => (m.animacao ||= {});
  const rotA = (grupo, v) => (MG_ANIM[grupo].find((x) => x[0] === v) || [])[1] || "";
  const nomeDe = (f) => String(f || "").split(/[\\/]/).pop();
  const textoTempo = () => { const a = m.animacao || {}; return [["O tempo vem de", rotA("tempo", a.tempo) + (a.tempo === "locucao" && a.locucaoArquivo ? " · " + nomeDe(a.locucaoArquivo) : "")]].filter((x) => x[1]); };
  const textoVisual = () => { const a = m.animacao || {}; return [["Tipo de animação", rotA("subtipo", a.subtipo)], ["Visual", (a.visual || []).map((v) => rotA("visual", v)).join(", ")], ["Arquivos que entram", (a.arquivos || []).map(nomeDe).join(", ")], ["Personagens e elementos", a.elementos], ["Cenas", a.cenas], ["Sobre os arquivos", m.briefing.material]].filter((x) => x[1]); };
  const linhasAnim = () => [["Voz e tempo", textoTempo()], ["Visual e cenas", textoVisual()]].map(([t, l]) => `<div class="mg-sl"><b>${t}</b><div>${l.length ? l.slice(0, 3).map(([, v]) => `<span class="mg-pill">${esc(v.length > 28 ? v.slice(0, 27) + "…" : v)}</span>`).join("") : '<span class="mute">—</span>'}</div></div>`).join("");
  const resumoAnim = () => [["Voz e tempo", "tempo", textoTempo()], ["Visual e cenas", "anim", textoVisual()]].map(([t, k, l]) => `<h3>${t} <button class="ghost mini ico" data-go="${k}" title="Editar">${ic("editar")}</button></h3>
        ${l.length ? `<dl class="bv-meta">${l.map(([r, v]) => `<dt>${r}</dt><dd style="white-space:pre-line">${esc(v)}</dd>`).join("")}</dl>` : `<p class="mute">Nada escolhido: o Claude decide pelo roteiro.</p>`}`).join("");
  // desenha "Voz e tempo" (k = "tempo") ou "Visual e cenas" (k = "anim")
  function drawAnim(k) {
    const s = MG_ETAPAS_ANIM.find((x) => x.key === k), a = A(), chips = (g, multi) => MG_ANIM[g].map(([v, l, d]) => `<button type="button" class="mg-chip ${(multi ? (a[g] || []).includes(v) : a[g] === v) ? "on" : ""}" data-an="${g}" data-av="${v}" ${d ? `title="${esc(d)}"` : ""}>${esc(l)}</button>`).join("");
    const dica = (g) => { const x = MG_ANIM[g].find((o) => o[0] === a[g]); return x?.[2] ? `<p class="hint" style="margin:4px 0 0">${esc(x[2])}</p>` : ""; };
    $("#mg-main").innerHTML = `
      <div class="mg-sec"><h2>${s.label}</h2><p class="sub">${esc(s.dica)} O que ficar em branco, o Claude decide pelo roteiro.</p></div>
      <div class="box mg-form mg-anim">
        ${k === "tempo" ? `<div><b>O que dá o tempo do vídeo</b><div class="mg-presets">${chips("tempo")}</div>${dica("tempo")}
          ${a.tempo === "locucao" ? `<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">${a.locucaoArquivo ? `<code style="word-break:break-all">${esc(a.locucaoArquivo)}</code><button type="button" class="ghost mini" data-anloc>Trocar</button><button type="button" class="ghost mini" data-anloctirar>Tirar</button>` : `<button type="button" class="ghost" data-anloc>${ic("pasta")} Escolher o áudio da locução</button>`}</div>` : ""}
          ${a.tempo === "trilha" ? `<p class="hint" style="margin:6px 0 0">A música você escolhe em <button type="button" class="ghost mini" data-go="audio">Trilha e efeitos</button>.</p>` : ""}</div>`
        : `<div><b>Tipo de animação</b><div class="mg-presets">${chips("subtipo")}</div>${dica("subtipo")}
          ${a.subtipo === "desenho" ? `<p class="hint" style="margin:6px 0 0">O Claude segue a skill <b>desenhista</b> (regras/desenho-animado.md), com as paradas dela para o seu "sim": visual, planos e vídeo.</p>` : a.subtipo === "ia" ? `<p class="hint" style="margin:6px 0 0">As imagens e clipes de IA saem de um board de Design (nós Personagem, Imagem IA e Vídeo IA). Cada geração é paga: o Claude mostra o custo e o saldo antes de gerar.</p>` : ""}</div>
        <div><b>De que é feito o visual</b> <span class="mute">(pode marcar vários)</span><div class="mg-presets">${chips("visual", true)}</div></div>
        <div><b>Arquivos que entram no vídeo</b> <span class="mute">(opcional: logo, imagens, ícones, prints)</span>
          ${(a.arquivos || []).map((f, i) => `<div class="row" style="gap:8px;margin-top:6px"><code style="word-break:break-all">${esc(f)}</code><button type="button" class="ghost mini" data-anarqtirar="${i}">Tirar</button></div>`).join("")}
          <div class="row" style="margin-top:8px"><button type="button" class="ghost" data-anarq>${ic("pasta")} Adicionar arquivos</button></div></div>
        ${(m.briefing.material || "").trim() ? `<label>Sobre os arquivos (opcional)<textarea data-b="material">${esc(m.briefing.material)}</textarea></label>` : ""}
        <label>Personagens e elementos (opcional)<textarea data-anx="elementos" placeholder="ex.: mascote da marca, um celular, gráfico de barras subindo, mapa do Brasil">${esc(a.elementos || "")}</textarea></label>
        <label>Cenas (opcional)<textarea data-anx="cenas" rows="5" placeholder="Se já tiver ideia, uma cena por linha: o que aparece e o que se mexe. ex.: 1. logo monta peça por peça · 2. número 87% cresce na tela">${esc(a.cenas || "")}</textarea></label>`}
      </div>
      ${navBar(k)}`;
    $("#mg-main").oninput = (ev) => { const k = ev.target.dataset.anx; if (k) { A()[k] = ev.target.value; drawSum(); salvar(); } };
    $("#mg-main").onclick = async (ev) => {
      const c = ev.target.closest("[data-an]");
      if (c) { const g = c.dataset.an, v = c.dataset.av;
        if (g === "visual") { const l = (a.visual ||= []), i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else l.push(v); } else a[g] = a[g] === v ? "" : v;
        recalc(); drawAnim(k); drawSteps(); return; }
      if (ev.target.closest("[data-anloc]")) { const p = await escolherCaminho("audio", "Escolher o áudio da locução"); if (p) { a.locucaoArquivo = p; recalc(); drawAnim(k); } return; }
      if (ev.target.closest("[data-anloctirar]")) { delete a.locucaoArquivo; recalc(); drawAnim(k); return; }
      if (ev.target.closest("[data-anarq]")) { const novos = await escolherCaminhos("material", "Escolher os arquivos que entram no vídeo (Ctrl ou Shift + clique para vários)"); if (novos.length) { a.arquivos = [...new Set([...(a.arquivos || []), ...novos])]; recalc(); drawAnim(k); } return; }
      const tira = ev.target.closest("[data-anarqtirar]"); if (tira) { a.arquivos.splice(+tira.dataset.anarqtirar, 1); recalc(); drawAnim(k); }
    };
  }
  const navBar = (k) => { const L = ETP().filter((s) => visivel(s) || s.key === k), i = L.findIndex((s) => s.key === k), ant = L[i - 1], prox = L[i + 1];
    return `<div class="mg-nav">${ant ? `<button data-go="${ant.key}">${ic("esq")} ${ant.label}</button>` : "<span></span>"}${prox ? `<button class="primary" data-go="${prox.key}">${prox.label} ${ic("dir")}</button>` : ""}</div>`; };

  // ---- resumo e pedido
  const pedido = () => pedidoMontagem(proj()?.name || dir.split(/[\\/]/).pop(), dir);
  function drawResumo() {
    
    const b = m.briefing, av = avisos();
    const anim = mgTrilho(m) === "animacao";
    const bl = [["Trilho", anim ? "Animação (sem bruto)" : "Com gravação"], ["Objetivo", b.objetivo], ["Público", b.publico], ["Tom", b.tom], ["Formato", b.formato], ["Duração", b.duracaoAuto ? "o Claude escolhe" : b.duracao], ["Material bruto", anim ? "" : b.material], ["Arquivo do roteiro", b.roteiroArquivo], ["Roteiro", b.roteiro], ["Observações", b.obs]].filter((x) => x[1]);
    const blocoGrav = `<h3>Decupagem <button class="ghost mini ico" data-go="cenas" title="Editar">${ic("editar")}</button></h3>
        ${m.decupagem?.pulada ? `<p class="mute">Decupagem pulada: o Claude monta direto dos brutos.</p>` : (m.cenas || []).length ? `<ul>${m.cenas.map((c) => `<li><b>${esc(c.nome)}</b> <span class="mute">(de ${esc(String(c.origem).split("/").pop())}: ${c.ini.toFixed(2)}–${c.fim.toFixed(2)} s)</span>${balaoIA(c.motivo, { mini: true })}</li>`).join("")}</ul>${(m.decupagem?.origem || "cenas") === "brutos" ? `<p class="mute">Origem escolhida: os brutos inteiros.</p>` : ""}` : `<p class="mute">Nenhuma.</p>`}
        <h3>Cortar silêncios <button class="ghost mini ico" data-go="cenas" title="Editar">${ic("editar")}</button></h3>
        ${(m.silencios || []).length ? `<ul>${m.silencios.map((x) => `<li><b>${esc(x.saida.split("/").pop())}</b> <span class="mute">(de ${esc(x.origem.split("/").pop())}: tirou ${x.removido} s em ${x.cortes} cortes)</span></li>`).join("")}</ul>` : `<p class="mute">Nenhum corte de silêncio aplicado: o Claude monta com os takes inteiros.</p>`}`;
    $("#mg-main").innerHTML = `
      <div class="mg-sec"><h2>Resumo</h2><p class="sub">Confira, ajuste o que quiser e mande para o Claude. Tudo fica salvo em <code>MONTAGEM.json</code> na pasta do projeto.</p></div>
      <div class="box mg-res">
        <h3>${anim ? "Roteiro" : "Briefing"} <button class="ghost mini ico" data-go="briefing" title="Editar">${ic("editar")}</button></h3>
        ${bl.length ? `<dl class="bv-meta">${bl.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>` : `<p class="mute">Vazio — o Claude vai perguntar o que faltar.</p>`}
        ${anim ? resumoAnim() : blocoGrav}
        <h3>Estilo <button class="ghost mini ico" data-go="estilo" title="Editar">${ic("editar")}</button></h3>
        ${estiloAtivo() ? `<p><b>${esc(estiloAtivo())}</b>${m.etapas.estilo?.itens?.[0]?.obs ? ` <span class="mute">· ${esc(m.etapas.estilo.itens[0].obs)}</span>` : ""}</p>${m.etapas.estilo?.modo !== "claude" && mgRefs(m.etapas.estilo).length ? `<ul>${mgRefs(m.etapas.estilo).map((r) => `<li><b>${esc(mgRefNome(r))}</b>${r.principal && !m.etapas.estilo.itens?.length ? " (principal)" : ""} <span class="mute">· pegar: ${esc((r.pegar || ["tudo"]).map((v) => (MG_PEGAR.find((x) => x[0] === v) || [])[1] || v).join(", ").toLowerCase())}${r.obs ? " · " + esc(r.obs) : ""}</span></li>`).join("")}</ul>` : ""}<p class="mute">As etapas sem escolha seguem o estilo.</p>` : `<p class="mute">O Claude escolhe um estilo do banco que combine com o briefing e segue ele no vídeo todo.</p>`}
        <h3>Ajustes do estilo</h3>
        ${ajUsados() ? `<p class="mute">Trocam só estas partes; o resto segue o estilo.</p>` : `<p class="mute">Nenhum: o vídeo segue o estilo inteiro.</p>`}
        ${ETP().filter((s) => !["briefing", "resumo", "estilo", "cenas", "silencios", "voz", "mapa", "tempo", "anim"].includes(s.key) && (!s.grupo || usado(s.key))).map((s) => { const e = m.etapas[s.key];
          return `<h3 ${s.grupo ? 'class="mg-res-aj"' : ""}>${s.label}<button class="ghost mini ico" data-go="${s.key}" title="Editar">${ic("editar")}</button></h3>
          ${s.key === "fechamento" && e?.encerramento && e.modo === "escolher" ? `<p><b>Encerramento pronto:</b> ${esc(e.encerramento.empresa || "")} · ${esc(e.encerramento.titulo || e.encerramento.nome)} <span class="mute">(${esc(e.encerramento.formato)} · ${esc(encDur(e.encerramento.duracao))}${e.encerramento.alpha ? " · fundo transparente" : ""} · ${e.encerramento.entrada === "transicao" ? "entra com transição curta" : "entra em corte seco"})</span></p>` : ""}
          ${!e || (e.modo === "escolher" && !e.itens.length && !e.encerramento) ? `<p class="mute">Nada escolhido — o Claude decide.</p>` : e.modo === "pular" ? `<p class="mute">Pular.</p>` : e.modo === "claude" ? `<p class="mute">O Claude sugere.</p>` : `<ul>${e.itens.map((i) => `<li><b>${i.code === "AUD" ? ic("audio") : esc(i.code)}</b> ${esc(i.name)}${i.uso ? ` <span class="mute">(${esc(i.uso)})</span>` : ""}${i.direitos ? ` <span class="chip" title="${esc(i.direitosResultado?.regra || "O Claude confere a licença ao montar")}">${simb(i.direitosResultado ? esc({ livre: "✅ uso livre", condicao: "⚠️ livre com condição", "nao-achei": "❓ origem não achada", restrita: "❌ restrita" }[i.direitosResultado.selo] || i.direitosResultado.selo) : "🔎 conferir direitos")}</span>` : ""}${i.obs ? ` — <i>${esc(i.obs)}</i>` : ""}</li>`).join("")}</ul>`}
          ${s.key === "audio" && e?.som && e.modo !== "pular" ? `<p><b>Estilo sonoro:</b> ${esc(e.som.code)} · ${esc(e.som.name)} <span class="mute">(o vídeo inteiro)</span></p>` : ""}
          ${s.key === "audio" && e && e.modo !== "pular" && e.itens.filter((i) => i.externa).length > 1 ? `<p class="mg-nota">${e.trilhaEscolha === "todas" ? "Usar todas as trilhas, cada uma no uso marcado." : "O Claude escolhe uma das trilhas pelo tom do briefing."}</p>` : ""}
          ${e?.obs ? `<p class="mg-nota">${esc(e.obs)}</p>` : ""}`; }).join("")}
      </div>
      ${av.length ? `<div class="mg-av" style="margin-top:12px">${av.map((a) => `<div>${ic("aviso")} ${esc(a)}</div>`).join("")}</div>` : ""}
      <div class="box mg-fim">
        <h3>Enviar o pedido</h3>
        <p class="sub" style="margin:0 0 10px">Abre o Claude com o pedido já escrito, é só enviar. Ele monta o vídeo e a revisão abre ao vivo quando terminar.</p>
        ${dir ? `<pre>${esc(pedido())}</pre>` : ""}
        <div id="mg-trava" style="margin-bottom:10px"></div>
        <div class="row">
          <button class="primary" id="mg-enviar" title="${emChat() ? "Enviar o pedido no chat do EditClau" : "Abrir a sessão do Claude com o pedido"}" ${dir ? "" : "disabled"}>${rot("enviar", "Enviar pedido ao Claude")}</button>
          <button id="mg-copiar" class="ico" title="Copiar pedido" ${dir ? "" : "disabled"}>${ic("copiar")}</button>
          <span style="flex:1"></span>
          <button id="mg-recsalvar" title="Guarda as escolhas desta montagem, e os textos que você marcar, para usar em outro vídeo">${rot("receita", "Salvar receita…")}</button>
        </div>
        <div class="mg-recok" id="mg-recok" role="status" hidden></div>
        <div class="mg-revbox" id="mg-revbox" hidden></div>
      </div>
      ${navBar("resumo")}`;
    const marcar = async () => { m.status = "enviada"; m.enviada = new Date().toISOString(); clearTimeout(saveT); try { await api("/api/montagem?dir=" + encodeURIComponent(dir), { method: "PUT", body: { ...m, instrucoes: MG_INSTRUCOES } }); } catch (e) { toast("Não salvou: " + e.message); } etapa = "mapa"; draw(); esperarPrevia(); };
    drawRev(); travarResumo(); vigiarTrava();
    $("#mg-enviar")?.addEventListener("click", enviarAoClaude);
    $("#mg-copiar").onclick = () => { copyText(pedido(), "Pedido copiado"); marcar(); };
    // a resposta aparece junto do botão (o aviso do topo passava despercebido e a lista de receitas fica no Briefing)
    const recBt = $("#mg-recsalvar"), recOk = $("#mg-recok");
    let recT = 0;
    const recMsg = (html, erro) => { recOk.classList.toggle("erro", !!erro); recOk.innerHTML = html; recOk.hidden = false; recOk.scrollIntoView({ block: "nearest" }); };
    recBt.onclick = async () => {
      const r = await salvarReceitaModal(); if (!r || !recBt.isConnected) return;
      recBt.classList.add("mg-recfeito"); recBt.innerHTML = rot("ok", "Salva");
      clearTimeout(recT); recT = setTimeout(() => { recBt.classList.remove("mg-recfeito"); recBt.innerHTML = rot("receita", "Salvar receita…"); }, 2500);
      recMsg(`${ic("ok")}<span>Receita <b>${esc(r.nome)}</b> salva ${r.n ? `com ${r.n} ${r.n > 1 ? "textos" : "texto"}` : "só com as escolhas"}. Ela fica no Briefing, em Receitas.</span><button type="button" class="ghost mini">Ver</button>`);
      $("button", recOk).onclick = () => { etapa = "briefing"; draw(); setTimeout(() => $(".mg-rec")?.scrollIntoView({ block: "center" }), 80); };
    };
  }

  const sQ = () => `dir=${encodeURIComponent(dir)}`; // (?dir= das rotas da Decupagem)

  // ---- etapa: mapa de motion. O Claude escreve m.mapa.linhas (propõe e para); o editor aprova aqui antes da montagem/render.
  // linha: { de, ate, trecho, elementos: [{ faixa, item, nota }], sfx, obs }
  const MP = () => (m.mapa ||= { status: "pendente", linhas: [] });
  const FAIXA_COR = { textos: "var(--c1)", graficos: "var(--roxo-t, #a78bfa)", fundos: "var(--mute)", efeitos: "var(--warn)", recortes: "var(--ok, #4ade80)", voz: "var(--c1)", trilha: "var(--mute)", sfx: "var(--warn)" };
  let mapaFresco = false;
  // miniaturas do banco visual, para mostrar dentro de cada cena do plano
  const mpExtra = { sb: null, clips: null, t: 0, sig: "" };
  // ---- Decupagem: pedido ao Claude (regras/decupagem.md). O editor marca os vídeos, as tarefas (recortar cenas, cortar silêncios,
  // pelas instruções, com os atalhos de DC_AT) e escreve instruções; o roteiro vai junto do Briefing. O Claude recorta, corta, limpa e registra
  // (cenas[], silencios[], voz[] no MONTAGEM.json). Servidor: /api/montagem/cenas (server.js), motor das cenas: cenas.js.
  let cen = null, cnT = 0; // cen: { brutos, cenas, decupagem, pedidoDecupagem, voz, form, rel }
  const cnFmt = (s) => { s = Math.max(0, +s || 0); const mm = Math.floor(s / 60); return `${mm}:${(s - mm * 60).toFixed(2).padStart(5, "0")}`; };
  const cnFora = (r) => /^([a-z]:|[\/])/i.test(String(r)); // caminho fora do projeto (absoluto)
  const cnKey = () => {}; // (atalhos da versão manual; mantido para o draw() remover sem erro)
  const decPulada = () => !!m.decupagem?.pulada;
  const pularBar = () => `<div class="cn-pular">${decPulada()
    ? `<span><b>Decupagem pulada.</b> O Claude monta direto dos brutos.</span><button class="ghost mini" data-dec-retomar>Usar a decupagem</button>`
    : `<span class="mute">Opcional. Se não precisar, pule: o Claude monta direto dos brutos.</span><button class="ghost mini" data-dec-pular>Pular a decupagem ${ic("dir")}</button>`}</div>`;
  const decAguardando = () => cen?.pedidoDecupagem?.status === "aguardando";
  // orientação num "i": aparece ao passar o mouse (11/11/2026: os textos longos saíram de cima dos botões)
  const dicaI = (txt) => `<span class="sl-i" tabindex="0" role="img" aria-label="Ajuda" data-tip="${esc(txt)}">i</span>`;
  // atalhos das instruções (26/11/2026): como os da nota da revisão, mas com frases de decupagem; clicar põe a frase onde está
  // o cursor, clicar de novo tira. "Só silêncios" / "Só cenas" decidem as tarefas do pedido (sem eles, o Claude faz as duas).
  const DC_AT = [
    ["Cenas", [["Recorte de cenas", "Recortar as cenas seguindo o roteiro."], ["Melhor take", "Ficar com o melhor take de cada fala."], ["Ordem do roteiro", "Manter as cenas na ordem do roteiro."]]],
    ["Erros", [["Recorte de erros", "Tirar os erros de fala e as frases recomeçadas."], ["Falas repetidas", "Tirar as falas repetidas."], ["Conversa fora da cena", "Tirar o \"gravando\", o \"corta\" e as conversas fora da cena."]]],
    ["Silêncio", [["Recorte de silêncio", "Cortar os silêncios: pausa maior que 0,2 s fica com 0,2 s."], ["Hesitações (é…)", "Tirar os \"é…\", \"hã\" e outras hesitações."], ["Tosses e barulhos", "Tirar tosses, pigarros e barulhos entre as falas."]]],
    ["Cuidados", [["Frase inteira", "Não cortar nenhuma frase no meio."], ["Manter risadas", "Manter as risadas e as reações."], ["Só silêncios", "Só cortar os silêncios, sem recortar cenas."], ["Só cenas", "Só recortar as cenas, sem cortar os silêncios."]]],
  ];
  const DC_SO_SIL = "Só cortar os silêncios, sem recortar cenas.", DC_SO_CEN = "Só recortar as cenas, sem cortar os silêncios.";
  const dcAtHtml = (obs, dis) => DC_AT.map(([g, L]) => `<div class="nf-at-g"><span class="cn-at-t">${g}</span>${L.map(([r, t]) => `<button type="button" class="nf-at${(obs || "").includes(t) ? " on" : ""}" data-dc-at="${esc(t)}" title="${esc(t)}" ${dis}>${esc(r)}</button>`).join("")}</div>`).join("");
  const dcAtMarcar = () => { const obs = cen?.form?.obs || ""; document.querySelectorAll("[data-dc-at]").forEach((b) => b.classList.toggle("on", obs.includes(b.dataset.dcAt))); };
  function dcAtClicar(frase) {
    const ta = document.querySelector("[data-dc-obs]"); if (!ta) return;
    let v = ta.value;
    if (v.includes(frase)) { v = v.replace(frase, "").replace(/[ \t]{2,}/g, " ").replace(/ *\n */g, "\n").replace(/\n{2,}/g, "\n").trim(); ta.value = v; ta.focus(); ta.setSelectionRange(v.length, v.length); }
    else {
      const foco = document.activeElement === ta, [i, j] = foco ? [ta.selectionStart, ta.selectionEnd] : [v.length, v.length];
      const antes = v.slice(0, i), depois = v.slice(j), pre = antes && !/\s$/.test(antes) ? " " : "", pos = depois && !/^\s/.test(depois) ? " " : "";
      ta.value = antes + pre + frase + pos + depois; const c = (antes + pre + frase).length; ta.focus(); ta.setSelectionRange(c, c);
    }
    cen.form.obs = ta.value; dcAtMarcar();
  }
  // ---- comentários por cena, com o ponto exato (11/12/2026), no estilo de um mini chat: cada cena é um card com o vídeo e os dados de um lado
  // e, do outro, o comentário do Claude, os comentários do editor (cada um preso a um ponto do vídeo, com marca na onda) e a caixa de texto.
  // "Marcar ponto" só vale com texto: pega o segundo em que o vídeo está e guarda o comentário ali. Ficam neste computador até o pedido ser enviado;
  // vão em pedidoDecupagem.comentarios.
  const cnComChave = () => "editclau.dcCom:" + dir;
  const cnComLer = () => { try { return JSON.parse(localStorage.getItem(cnComChave()) || "{}") || {}; } catch { return {}; } };
  const cnComGravar = () => { const o = cen?.com || {}; try { if (Object.values(o).some((l) => l.length)) localStorage.setItem(cnComChave(), JSON.stringify(o)); else localStorage.removeItem(cnComChave()); } catch {} };
  // desfazer e refazer (Ctrl+Z, Ctrl+Y ou Ctrl+Shift+Z): cada mudança nos comentários guarda como estavam antes
  let cnHist = [], cnRefaz = [];
  const cnComSnap = () => { cnHist.push(JSON.stringify(cen.com || {})); if (cnHist.length > 60) cnHist.shift(); cnRefaz = []; };
  function cnComTroca(de, para, rot) {
    if (!de.length) { toast(rot === "Refeito" ? "Nada para refazer" : "Nada para desfazer"); return; }
    para.push(JSON.stringify(cen.com || {})); cen.com = JSON.parse(de.pop()); cnComGravar();
    document.querySelectorAll("#cn-body .cn-com").forEach((b) => cnComRedesenha(b)); toast(rot);
  }
  const cnComApagou = () => toastAcao("Comentário apagado", "Desfazer (Ctrl+Z)", () => cnComTroca(cnHist, cnRefaz, "Desfeito"));
  const cnComTotal = () => (cen?.cenas || []).reduce((n, c) => n + (cen.com?.[c.arquivo]?.length || 0), 0);
  const cnComLista = (c, dis) => (cen.com?.[c.arquivo] || []).map((x, i) => `<div class="cn-com-it" data-i="${i}"><div class="cn-com-cab">${x.t == null ? "" : `<span class="cn-com-n">${i + 1}</span>`}<button type="button" class="cn-com-tc${x.t == null ? " todo" : ""}" data-cn-com-ir="${i}" title="${x.t == null ? "Comentário da cena toda" : "Ir até este ponto do vídeo"}">${x.t == null ? "cena toda" : cnFmt(x.t)}</button><span class="cn-com-quem">Você</span><button type="button" class="ghost mini ico" data-cn-com-del="${i}" title="Apagar este comentário" ${dis ? "disabled" : ""}>${ic("fechar")}</button></div><div class="cn-com-tx">${esc(x.texto)}</div></div>`).join("");
  // micro-atalhos dos comentários (11/12/2026): frases prontas no botão direito das caixas de texto, abaixo de Cortar/Copiar/Colar/Selecionar tudo.
  // Os padrões ficam aqui, no programa (vão em toda atualização e instalação); os que o editor cria (menu: "Adicionar novo atalho…") ficam no perfil dele,
  // em pessoal/atalhos-comentario.json (rota /api/atalhos-comentario), e vão no "Meu perfil", como os atalhos da nota da Revisão.
  const CN_ATALHOS = [
    ["remover respiração", "Remover a respiração aqui."],
    ["remover silêncio", "Remover silêncio longo aqui."],
    ["suavizar corte de áudio", "Suavizar o corte de áudio aqui (crossfade curto)."],
    ["adicionar J-Cut", "Adicionar J-Cut aqui: o som da próxima fala entra antes da imagem trocar."],
    ["adicionar L-Cut", "Adicionar L-Cut aqui: o som da fala continua um pouco por cima da imagem seguinte."],
    ["corte na fala", "Corte no meio da fala: a emenda está perceptível ou brusca."],
    ["palavra cortada", "Palavra cortada: o corte comeu o começo ou o fim da palavra."],
  ];
  let cnAtCache = null;
  const cnAtalhosProprios = () => cnAtCache || [];
  async function cnAtCarregar() {
    if (cnAtCache) return cnAtCache;
    let l = []; try { l = (await api("/api/atalhos-comentario")).atalhos || []; } catch {}
    try { // os que o editor criou na primeira versão ficavam só no navegador: sobem uma vez para o perfil
      const velho = JSON.parse(localStorage.getItem("editclau.dcAtalhos") || "[]");
      if (Array.isArray(velho) && velho.length) {
        const tem = new Set(l.map((x) => x[0] + "|" + x[1])), novos = velho.filter((x) => Array.isArray(x) && x[0] && x[1] && !tem.has(x[0] + "|" + x[1]));
        if (novos.length) { l = [...l, ...novos]; await api("/api/atalhos-comentario", { method: "PUT", body: { atalhos: l } }); }
        localStorage.removeItem("editclau.dcAtalhos");
      }
    } catch {}
    return (cnAtCache = l);
  }
  async function cnAtalhosGravar(l) { cnAtCache = l; try { await api("/api/atalhos-comentario", { method: "PUT", body: { atalhos: l } }); } catch { toast("Não consegui salvar o atalho no disco"); } }
  // põe a frase no lugar do cursor da caixa (ou no fim) e avisa a tela com o evento input (liga o Marcar ponto, guarda o texto geral)
  function cnAtalhoInserir(ta, t, i, f) {
    const v = ta.value; i ??= v.length; f ??= i;
    const antes = v.slice(0, i), depois = v.slice(f), pre = antes && !/\s$/.test(antes) ? " " : "", pos = depois && !/^\s/.test(depois) ? " " : "";
    ta.value = antes + pre + t + pos + depois; const c = (antes + pre + t + pos).length;
    ta.focus(); ta.setSelectionRange(c, c); ta.dispatchEvent(new Event("input", { bubbles: true }));
  }
  // janela de "Adicionar novo atalho": nome no menu + frase (já vem com o texto selecionado na caixa, se houver)
  function cnAtalhoNovo(frase) {
    return new Promise((ok) => {
      const m = document.createElement("div"); m.className = "modal";
      m.innerHTML = `<form class="in" style="max-width:460px"><h3 style="margin:0 0 4px">Novo atalho de frase</h3><p class="sub" style="margin:0 0 10px">Aparece no botão direito das caixas de comentário e põe a frase onde está o cursor.</p>
        <label>Nome no menu<input data-r maxlength="40" placeholder="ex.: tirar pigarro" style="width:100%" /></label>
        <label style="display:block;margin-top:8px">Frase que entra no texto<textarea data-t rows="3" maxlength="300" placeholder="ex.: Tirar o pigarro aqui." style="width:100%">${esc(frase || "")}</textarea></label>
        <div class="row" style="justify-content:flex-end;margin-top:10px"><button type="button" class="ghost" data-x>Cancelar</button><button class="primary">Salvar atalho</button></div></form>`;
      const fim = (v) => { m.remove(); ok(v); };
      m.querySelector("form").onsubmit = (e) => { e.preventDefault(); const r = m.querySelector("[data-r]").value.trim(), t = m.querySelector("[data-t]").value.trim(); if (!r || !t) { toast("Escreva o nome e a frase"); return; } fim([r, t]); };
      m.onclick = (e) => { if (e.target === m || e.target.closest("[data-x]")) fim(null); };
      m.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") fim(null); });
      document.body.appendChild(m); m.querySelector("[data-r]").focus();
    });
  }
  // botão direito numa caixa de texto da Decupagem: o que o menu do navegador tinha + as frases prontas + novo atalho
  function cnTextoMenu(ev, ta, p) {
    if (!ta.isConnected) return;
    document.querySelectorAll(".cn-menu").forEach((x) => x.remove());
    ta.focus(); const s = ta.selectionStart, e = ta.selectionEnd, sel = s !== e, pro = cnAtalhosProprios(), todos = [...CN_ATALHOS, ...pro];
    const m = document.createElement("div"); m.className = "cl-menu cn-menu cn-menu-c";
    const op = (id, rot, off) => `<button type="button" data-op="${id}" ${off ? "disabled" : ""}><b>${rot}</b></button>`;
    m.innerHTML = op("cortar", "Cortar", !sel) + op("copiar", "Copiar", !sel) + op("colar", "Colar", false) + op("todos", "Selecionar tudo", !ta.value)
      + `<div class="cn-menu-sep"></div><div class="cl-h">Frases prontas</div>`
      + todos.map(([r, t], i) => `<button type="button" data-at="${i}" title="${esc(t)}"><b>${esc(r)}</b>${i >= CN_ATALHOS.length ? `<span class="cn-menu-x" data-rm="${i - CN_ATALHOS.length}" title="Apagar este atalho">${ic("fechar")}</span>` : ""}</button>`).join("")
      + `<div class="cn-menu-sep"></div>` + op("novo", "+ Adicionar novo atalho…", false);
    const corr = blocoCorretor(p, () => fecha()); if (corr) m.prepend(corr);
    document.body.appendChild(m);
    m.style.top = Math.max(8, Math.min(ev.clientY, innerHeight - m.offsetHeight - 8)) + "px"; m.style.left = Math.max(8, Math.min(ev.clientX, innerWidth - m.offsetWidth - 8)) + "px";
    m.addEventListener("pointerdown", (x) => x.preventDefault()); // o clique no menu não tira o foco nem a seleção da caixa
    const fecha = () => { m.remove(); document.removeEventListener("pointerdown", fora, true); document.removeEventListener("keydown", tecla, true); };
    const fora = (x) => { if (!m.contains(x.target)) fecha(); }, tecla = (x) => { if (x.key === "Escape") { x.stopPropagation(); fecha(); } };
    setTimeout(() => { document.addEventListener("pointerdown", fora, true); document.addEventListener("keydown", tecla, true); });
    m.onclick = async (x) => {
      const rm = x.target.closest("[data-rm]"), b = x.target.closest("button"); if (!b || b.disabled) return;
      fecha(); ta.focus(); ta.setSelectionRange(s, e);
      if (rm) { const l = [...cnAtalhosProprios()]; l.splice(+rm.dataset.rm, 1); cnAtalhosGravar(l); toast("Atalho apagado"); return; }
      if (b.dataset.at != null) { cnAtalhoInserir(ta, todos[+b.dataset.at][1], p?.errada ? e : s, e); return; } // com palavra errada selecionada, a frase entra depois dela
      const o = b.dataset.op;
      if (o === "cortar") document.execCommand("cut");
      else if (o === "copiar") document.execCommand("copy");
      else if (o === "todos") ta.select();
      else if (o === "colar") { try { const t = await navigator.clipboard.readText(); ta.setRangeText(t, s, e, "end"); ta.dispatchEvent(new Event("input", { bubbles: true })); } catch { toast("Não consegui colar por aqui; use Ctrl+V"); } }
      else if (o === "novo") { const r = await cnAtalhoNovo(ta.value.slice(s, e).trim()); if (r) { cnAtalhosGravar([...cnAtalhosProprios(), r]); toast("Atalho criado: " + r[0] + " (botão direito na caixa)"); } }
    };
  }
  // comentários das rodadas já enviadas (16/12/2026): continuam no card da cena, marcados como feitos, enquanto a rodada nova se escreve
  function cnRodadas() {
    const p = cen?.pedidoDecupagem; if (!p) return [];
    const out = (p.rodadas || []).map((r) => ({ lista: r.comentarios || [], obs: r.obs || "", antes: r.antes, depois: r.depois, est: "feito" }));
    const obs = p.refazer ? p.obs || "" : "";
    if (p.comentarios?.length || obs) out.push({ lista: p.comentarios || [], obs, antes: p.antes, depois: p.status === "pronto" ? p.depois || cen.cortesHoje : null, est: p.status === "pronto" ? "feito" : p.status === "aguardando" ? "indo" : "nao" });
    return out.map((r, i) => ({ ...r, n: i + 1 }));
  }
  // a cena de hoje a que um comentário antigo pertence: o mesmo arquivo; se o Claude refez a cena, o mesmo nome; senão, a que mais cobre o mesmo pedaço do bruto
  function cnCenaDoCom(x) {
    let c = cen.cenas.find((y) => y.arquivo === x.cena); if (c) return c;
    const doBruto = cen.cenas.filter((y) => y.origem === x.bruto);
    c = doBruto.find((y) => x.nome && y.nome === x.nome); if (c) return c;
    let melhor = null, max = 0;
    for (const y of doBruto) { const s = Math.min(y.fim, x.cenaFim ?? -1) - Math.max(y.ini, x.cenaIni ?? 0); if (s > max) { max = s; melhor = y; } }
    return melhor;
  }
  const FEITO_ROT = { feito: "Feito", indo: "Enviado, em andamento", nao: "Não concluído" };
  function cnComFeitos(c) {
    const rs = cnRodadas().map((r) => ({ ...r, lista: r.lista.filter((x) => (c ? cnCenaDoCom(x) === c : !cnCenaDoCom(x))) })).filter((r) => r.lista.length);
    if (!rs.length) return "";
    const rod = (r) => `<div class="cn-rodada ${r.est}"><div class="cn-rodada-t">${r.est === "indo" ? ic("relogio") : r.est === "feito" ? ic("ok") : ic("x")}<b>Rodada ${r.n}</b><span>${FEITO_ROT[r.est]}</span></div>${r.lista.map((x) => `<div class="cn-feito-it">${x.t == null ? "" : `<span class="cn-feito-t">${cnFmt(x.t)}</span>`}<span class="cn-feito-tx">${esc(x.texto)}</span></div>`).join("")}</div>`;
    const antes = rs.slice(0, -1);
    return `<div class="cn-feitos">${antes.length ? `<details><summary>${antes.length === 1 ? "1 rodada anterior" : antes.length + " rodadas anteriores"}</summary>${antes.map(rod).join("")}</details>` : ""}${rod(rs[rs.length - 1])}</div>`;
  }
  // grupos por rodada (18/12/2026): um aberto por vez, e a onda mostra só as marcas dele. "O que mudou" sai da comparação
  // dos cortes de antes e de depois do pedido, em tempo do bruto, levada para o tempo do clipe que o editor vê hoje
  const cnGrEstado = new Map();
  // uma cor por rodada (18/12/2026), no grupo, nos comentários e nas marcas da onda; vermelho e verde ficam para o que saiu e entrou
  const CN_CORES = ["#ff8a45", "#5b8cff", "#a77bf3", "#4cc8f0", "#c79067", "#b9c2d0"];
  const cnCor = (n) => CN_CORES[(n - 1) % CN_CORES.length];
  const cnFotoDaCena = (foto, c) => {
    if (!foto) return null;
    if (foto[c.arquivo]?.bruto === c.origem) return foto[c.arquivo];
    const doBruto = Object.values(foto).filter((f) => f.bruto === c.origem), mesmo = doBruto.find((f) => c.nome && f.nome === c.nome); if (mesmo) return mesmo;
    let melhor = null, max = 0;
    for (const f of doBruto) { const s = Math.min(c.fim, f.fim) - Math.max(c.ini, f.ini); if (s > max) { max = s; melhor = f; } }
    return melhor;
  };
  const cnParaClipe = (partes, b) => { let fim = 0; for (const [ini, f, ni] of partes) { if (b < ini) return fim || ni; if (b <= f) return ni + (b - ini); fim = ni + (f - ini); } return fim; };
  const cnDoClipe = (partes, t) => { for (const [ini, f, ni] of partes) if (t <= ni + (f - ini)) return ini + Math.max(0, t - ni); return partes[partes.length - 1][1]; };
  const cnMenos = (a, b) => {
    const out = [];
    for (const [ini, fim] of a) {
      let p = ini;
      for (const [x, y] of b) { if (y <= p || x >= fim) continue; if (x > p) out.push([p, x]); p = Math.max(p, y); }
      if (p < fim) out.push([p, fim]);
    }
    return out.filter(([x, y]) => y - x >= 0.1);
  };
  const cnSeg = (s) => (s < 1 ? s.toFixed(2) : s.toFixed(1)).replace(".", ",") + " s";
  // as rodadas desta cena: os comentários dela (com o ponto levado para o clipe de hoje) e o que saiu ou entrou
  function cnGrRodadas(c) {
    const hoje = cnFotoDaCena(cen.cortesHoje, c);
    return cnRodadas().map((r) => {
      const a = cnFotoDaCena(r.antes, c), d = cnFotoDaCena(r.depois, c);
      const coms = r.lista.filter((x) => cnCenaDoCom(x) === c).map((x) => {
        const certo = x.t != null && a && hoje;
        return { ...x, agora: certo ? +cnParaClipe(hoje.partes, cnDoClipe(a.partes, x.t)).toFixed(2) : x.t, aprox: !certo && x.t != null };
      });
      const mud = [];
      if (a && d && hoje) {
        for (const [x, y] of cnMenos(a.partes, d.partes)) mud.push({ tipo: "sai", t: +cnParaClipe(hoje.partes, x).toFixed(2), dur: y - x });
        for (const [x, y] of cnMenos(d.partes, a.partes)) mud.push({ tipo: "entra", t: +cnParaClipe(hoje.partes, x).toFixed(2), fim: +cnParaClipe(hoje.partes, y).toFixed(2), dur: y - x });
        mud.sort((m, n) => m.t - n.t);
      }
      return { ...r, coms, mud, comparou: !!(a && d) };
    }).filter((r) => r.coms.length || r.mud.length).reverse();
  }
  function cnGrAberto(c, rs) {
    const novos = cen.com?.[c.arquivo]?.length || 0, salvo = cnGrEstado.get(c.arquivo);
    if (salvo && salvo.rodadas === cnRodadas().length) return salvo.qual;
    return novos || !rs.length ? "novos" : String(rs[0].n);
  }
  const cnGrAbrir = (arq, qual) => cnGrEstado.set(arq, { qual, rodadas: cnRodadas().length });
  const cnGrCabeca = (k, aberto, nome, estado, n) => `<button type="button" class="cn-gr-h" data-cn-gr="${k}" aria-expanded="${aberto}"><span class="cn-gr-seta">${aberto ? "▾" : "▸"}</span><i class="cn-gr-cor"></i><b>${nome}</b>${estado}<span class="cn-gr-n">${n}</span></button>`;
  function cnGrupos(c, dis) {
    const rs = cnGrRodadas(c), lista = `<div class="cn-com-lista">${cnComLista(c, dis)}</div>`;
    if (!rs.length) return lista;
    const aberto = cnGrAberto(c, rs), novos = cen.com?.[c.arquivo]?.length || 0;
    const quanto = (r) => [r.coms.length ? `${r.coms.length} comentário${r.coms.length > 1 ? "s" : ""}` : "", r.mud.length ? `${r.mud.length} mudança${r.mud.length > 1 ? "s" : ""}` : ""].filter(Boolean).join(" · ");
    const com = (x, i) => `<div class="cn-gr-it"><span class="cn-com-n">${i + 1}</span>${x.t == null ? "<span></span>" : `<button type="button" class="cn-com-tc" data-cn-tocar="${x.agora}" title="${x.aprox ? "Posição aproximada: os cortes mudaram depois deste comentário" : "Ir até este ponto"}">${x.aprox ? "≈ " : ""}${cnFmt(x.agora)}</button>`}<span class="cn-gr-tx">${esc(x.texto)}${x.feito ? `<span class="cn-gr-feito">${ic("ok")} ${esc(x.feito)}</span>` : ""}</span></div>`;
    const mud = (m) => `<button type="button" class="cn-gr-mud ${m.tipo}" data-cn-tocar="${m.t}" title="Ir até este ponto"><span class="cn-gr-sinal">${m.tipo === "sai" ? "×" : "+"}</span><span>${m.tipo === "sai" ? "Saiu" : "Entrou"} ${cnSeg(m.dur)}</span><span class="cn-gr-quando">${cnFmt(m.t)}</span></button>`;
    const corpo = (r) => `<div class="cn-gr-c">${r.obs ? `<div class="cn-gr-obs">Pedido geral: ${esc(r.obs)}</div>` : ""}${r.coms.map(com).join("")}${r.mud.length ? `<div class="cn-gr-sub">O que mudou</div>${r.mud.map(mud).join("")}` : r.est === "feito" ? `<div class="cn-gr-sub">${r.comparou ? "Os cortes desta cena não mudaram" : "Rodada anterior a esta função: sem o registro do que mudou"}</div>` : ""}</div>`;
    const grupo = (k, ab, cabeca, conteudo, cls) => `<div class="cn-gr ${cls}${ab ? " aberto" : ""}"${k === "novos" ? "" : ` style="--marca:${cnCor(+k)};--marca-ink:#17121f"`}>${cabeca}${ab ? conteudo : ""}</div>`;
    return grupo("novos", aberto === "novos", cnGrCabeca("novos", aberto === "novos", "Comentários novos", "", novos ? `${novos} por enviar` : "nenhum"), lista, "novos")
      + rs.map((r) => { const k = String(r.n), ab = aberto === k; return grupo(k, ab, cnGrCabeca(k, ab, `Rodada ${r.n}`, `<span class="cn-gr-est ${r.est}">${r.est === "feito" ? "feito" : r.est === "indo" ? "em andamento" : "não concluído"}</span>`, quanto(r)), corpo(r), r.est); }).join("");
  }
  // ir a um ponto: o vídeo para nele e fica com o foco, para o espaço tocar dali (no botão clicado, o espaço clicava de novo)
  function cnIr(v, t) { if (!v) return; v.pause(); v.currentTime = t; v.tabIndex = -1; v.focus({ preventScroll: true }); }
  const cnComHtml = (c, dis, iaHtml) => `<div class="cn-chat cn-com" data-cn-com="${esc(c.arquivo)}"><div class="cn-chat-msgs">${iaHtml || ""}<div class="cn-grupos">${cnGrupos(c, dis)}</div></div><div class="cn-com-novo"><textarea class="cn-com-txt" data-cn-com-txt rows="3" maxlength="1500" placeholder="Comente este vídeo: pause no momento, escreva aqui e aperte Enter para marcar o ponto (Shift+Enter quebra a linha). Botão direito: frases prontas" ${dis ? "disabled" : ""}></textarea><div class="cn-com-acao"><button type="button" class="primary mini" data-cn-ponto disabled title="Escreva o comentário primeiro: o ponto marcado é o tempo em que o vídeo está">${ic("novo")}<span>Marcar ponto</span><b>0:00</b></button></div></div></div>`;
  const cnComVideo = (box) => box.closest(".cn-item")?.querySelector("video");
  function cnComTempo(box) { const v = cnComVideo(box), b = $("[data-cn-ponto] b", box); if (v && b) b.textContent = cnFmt(v.currentTime); }
  // as marcas do vídeo na onda: um traço por comentário com ponto (reprodutor.js: v.maMarcas)
  function cnComMarcas(item) {
    const itens = item ? [item] : [...document.querySelectorAll("#cn-body .cn-item")];
    for (const it of itens) {
      const box = $(".cn-com", it), v = $("video", it); if (!box || !v) continue;
      const c = cen.cenas.find((x) => x.arquivo === box.dataset.cnCom); if (!c) continue;
      const rs = cnGrRodadas(c), aberto = cnGrAberto(c, rs), r = rs.find((x) => String(x.n) === aberto);
      v.maMarcas = !rs.length || aberto === "novos" ? (cen.com?.[c.arquivo] || []).map((x) => ({ t: x.t, texto: x.texto }))
        : !r ? []
        : [...r.coms.map((x, i) => ({ t: x.agora, texto: x.texto, rot: i + 1, fixo: true, aprox: x.aprox, tipo: "antigo", cor: cnCor(r.n) })),
           ...r.mud.map((m) => ({ t: m.t, fim: m.fim, tipo: m.tipo, fixo: true, rot: m.tipo === "sai" ? "×" : "+", texto: (m.tipo === "sai" ? "Saiu " : "Entrou ") + cnSeg(m.dur) }))];
      v.dispatchEvent(new Event("ma-marcas"));
    }
  }
  function cnComRedesenha(box) {
    const c = cen.cenas.find((x) => x.arquivo === box.dataset.cnCom); if (!c) return;
    $(".cn-grupos", box).innerHTML = cnGrupos(c, decAguardando()); cnComMarcas(box.closest(".cn-item")); cnComAtualizaBotao();
  }
  function cnComAtualizaBotao() { const n = cnComTotal(), sp = $("[data-dc-refazer-n]"); if (sp) sp.textContent = n ? `Pedir o ajuste ao Claude (${n} comentário${n > 1 ? "s" : ""})` : "Pedir o ajuste ao Claude"; }
  function cnComAdd(box) {
    const c = cen.cenas.find((x) => x.arquivo === box.dataset.cnCom), inp = $("[data-cn-com-txt]", box), v = cnComVideo(box), txt = (inp.value || "").trim();
    if (!c || !v || !txt) return;
    v.pause();
    cnComSnap();
    const lista = (cen.com ||= {})[c.arquivo] ||= [];
    lista.push({ t: +v.currentTime.toFixed(2), texto: txt });
    lista.sort((a, b) => (a.t ?? -1) - (b.t ?? -1));
    cnGrAbrir(c.arquivo, "novos");
    cnComGravar(); inp.value = ""; $("[data-cn-ponto]", box).disabled = true; cnComRedesenha(box);
    const msgs = $(".cn-chat-msgs", box); if (msgs) msgs.scrollTop = msgs.scrollHeight;
    v.tabIndex = -1; v.focus({ preventScroll: true }); // o foco vai para a prévia: o espaço já toca o vídeo, sem escrever na caixa (18/12/2026)
  }
  function cnComClique(ev) {
    const t = (s) => ev.target.closest(s); let a;
    if ((a = t("[data-cn-gr]"))) { const box = a.closest(".cn-com"), k = a.dataset.cnGr; cnGrAbrir(box.dataset.cnCom, a.getAttribute("aria-expanded") === "true" ? "" : k); cnComRedesenha(box); return true; }
    if ((a = t("[data-cn-tocar]"))) { cnIr(cnComVideo(a.closest(".cn-com")), +a.dataset.cnTocar); return true; }
    if ((a = t("[data-cn-ponto]"))) { if (!a.disabled) cnComAdd(a.closest(".cn-com")); return true; }
    if ((a = t("[data-cn-com-del]"))) { const box = a.closest(".cn-com"); cnComSnap(); (cen.com[box.dataset.cnCom] || []).splice(+a.dataset.cnComDel, 1); cnComGravar(); cnComRedesenha(box); cnComApagou(); return true; }
    if ((a = t("[data-cn-edit-ok]"))) { cnComEditSalvar(a.closest(".cn-com"), a.closest(".cn-com-it")); return true; }
    if ((a = t("[data-cn-edit-cancel]"))) { cnComRedesenha(a.closest(".cn-com")); return true; }
    if ((a = t("[data-cn-com-ir]"))) { const box = a.closest(".cn-com"), x = (cen.com[box.dataset.cnCom] || [])[+a.dataset.cnComIr], v = cnComVideo(box); if (x && x.t != null) cnIr(v, x.t); return true; }
    return false;
  }
  // edição do texto no próprio balão (Enter salva, Shift+Enter quebra a linha, Esc cancela)
  function cnComEditar(box, it) {
    const x = cen.com?.[box.dataset.cnCom]?.[+it.dataset.i]; if (!x) return;
    $(".cn-com-tx", it).innerHTML = `<textarea class="cn-com-edit" rows="3" maxlength="1500">${esc(x.texto)}</textarea><div class="cn-com-edit-bt"><button type="button" class="ghost mini" data-cn-edit-cancel>Cancelar</button><button type="button" class="primary mini" data-cn-edit-ok>Salvar</button></div>`;
    const ta = $(".cn-com-edit", it); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  }
  function cnComEditSalvar(box, it) {
    const x = cen.com?.[box.dataset.cnCom]?.[+it.dataset.i], txt = ($(".cn-com-edit", it)?.value || "").trim(); if (!x) return;
    if (!txt) { toast("O comentário não pode ficar vazio (para tirar, use Apagar)"); return; }
    cnComSnap(); x.texto = txt; cnComGravar(); cnComRedesenha(box);
  }
  // botão direito num comentário: editar, ir ao ponto, copiar, apagar (o ponto se move arrastando a marca na onda)
  function cnComMenu(ev, it) {
    const box = it.closest(".cn-com"), arq = box.dataset.cnCom, x = cen.com?.[arq]?.[+it.dataset.i], v = cnComVideo(box); if (!x) return;
    ev.preventDefault(); document.querySelectorAll(".cn-menu").forEach((m) => m.remove());
    const dis = decAguardando(), pt = x.t == null ? "cena toda" : cnFmt(x.t);
    const itens = [
      ["editar", "Editar comentário", "Muda o texto; o ponto continua", dis],
      ["ir", "Ir até o ponto", x.t == null ? "Este comentário é da cena toda" : pt, x.t == null || !v],
      ["copiar", "Copiar o texto", "", false],
      ["apagar", "Apagar comentário", "Tira também a marca da onda", dis],
    ];
    const m = document.createElement("div"); m.className = "cl-menu cn-menu";
    m.innerHTML = `<div class="cl-h">Comentário · ${esc(pt)}</div>` + itens.map(([op, rot, sub, off], i) => `<button data-i="${i}" class="${op === "apagar" ? "perigo" : ""}" ${off ? "disabled" : ""}><b>${esc(rot)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</button>`).join("");
    document.body.appendChild(m);
    m.style.top = Math.max(8, Math.min(ev.clientY, innerHeight - m.offsetHeight - 8)) + "px"; m.style.left = Math.max(8, Math.min(ev.clientX, innerWidth - m.offsetWidth - 8)) + "px";
    const fecha = () => { m.remove(); document.removeEventListener("pointerdown", fora, true); document.removeEventListener("keydown", tecla, true); };
    const fora = (e) => { if (!m.contains(e.target)) fecha(); }, tecla = (e) => { if (e.key === "Escape") { e.stopPropagation(); fecha(); } };
    setTimeout(() => { document.addEventListener("pointerdown", fora, true); document.addEventListener("keydown", tecla, true); });
    m.onclick = (e) => {
      const bt = e.target.closest("[data-i]"); if (!bt || bt.disabled) return; const op = itens[+bt.dataset.i][0]; fecha();
      if (op === "editar") cnComEditar(box, it);
      else if (op === "ir") { v.pause(); v.currentTime = x.t; }
      else if (op === "copiar") { navigator.clipboard?.writeText(x.texto).then(() => toast("Texto copiado"), () => toast("Não deu para copiar")); }
      else if (op === "apagar") { cnComSnap(); cen.com[arq].splice(+it.dataset.i, 1); cnComGravar(); cnComRedesenha(box); cnComApagou(); }
    };
  }
  // o que vai para o Claude: por comentário, a cena, o clipe que o editor via (a cena ou a cena sem silêncios) e o ponto nele
  function cnComEnvio() {
    const out = [];
    for (const c of cen.cenas) {
      const s2 = (cen.silencios || []).find((x) => x.origem === c.arquivo);
      for (const x of cen.com?.[c.arquivo] || []) out.push({ cena: c.arquivo, nome: c.nome, clipe: s2?.saida || c.arquivo, semSilencios: !!s2, bruto: c.origem, cenaIni: c.ini, cenaFim: c.fim, t: x.t, texto: x.texto });
    }
    return out;
  }
  function cnPintar() {

    const body = $("#cn-body"); if (!body || !cen) return;
    if (!cen.brutos.length && !(cen.material || []).length && !cen.mtBusy) { body.innerHTML = `<div class="box"><p class="sub" style="margin:0 0 8px">Não achei vídeos neste projeto. ${dicaI("Escolha os vídeos brutos (podem estar em qualquer pasta do computador; nada é movido nem alterado), ou traga um arquivo que já veio pronto de outro programa.")}</p><div class="row" style="gap:8px"><button class="primary" data-dc-add>${ic("novo")} Adicionar vídeo bruto</button><button class="ghost" data-mt-add>${ic("importar")} Trazer arquivos de outro programa</button><button class="ghost" data-mt-pasta>${ic("pasta")} Trazer uma pasta</button></div></div>`; return; }
    const f = cen.form, p = cen.pedidoDecupagem, ag = decAguardando(), dis = ag ? "disabled" : "", b = m.briefing || {};
    const temRoteiro = !!(b.roteiro || b.roteiroArquivo);
    const temRes = !!(cen.cenas.length || (cen.silencios || []).length), iaRes = p && p.status !== "aguardando" ? balaoIA(p.resumo, { titulo: "decupagem" }) : "";
    const pedidoHtml = `<div class="box cn-pedido">
      <h3 class="cn-tit cn-tit-p">${ic("editar")} Pedido ao Claude</h3>
      <div class="cn-g"><b>Vídeos</b><div class="cn-vids">${cen.brutos.map((v) => `<label class="cn-chk" title="${esc(v.rel)}"><input type="checkbox" data-dc-bruto="${esc(v.rel)}" ${f.brutos.includes(v.rel) ? "checked" : ""} ${dis}/><img src="/api/montagem/silencios/miniatura?${sQ()}&f=${encodeURIComponent(v.rel)}" alt="" loading="lazy"/><span>${esc(v.nome)}<br/><span class="mute">${cnFmt(v.dur)}${cnFora(v.rel) ? " · de outra pasta" : v.rel.includes("/") && !/^brutos?\//i.test(v.rel) ? " · " + esc(v.rel.split("/").slice(0, -1).join("/")) : ""}</span></span>${v.extra && cnFora(v.rel) ? `<button type="button" class="ghost mini ico" data-dc-rm="${esc(v.rel)}" title="Tirar da lista (o arquivo não é apagado)" ${dis}>${ic("fechar")}</button>` : ""}</label>`).join("")}<button class="ghost cn-add" data-dc-add ${dis}>${ic("novo")} Adicionar vídeo</button></div>${cen.brutos.some((v) => v.solto) ? `<p class="hint" style="margin:0">Sem pasta <code>Bruto</code>: listei os vídeos que achei soltos no projeto. Desmarque o que não for bruto.</p>` : ""}</div>
      <div class="cn-g"><b>Instruções</b><textarea data-dc-obs rows="3" placeholder="opcional: ex.: use só o segundo take da abertura; corte os erros de fala; mantenha a risada no fim" ${dis}>${esc(f.obs)}</textarea>
        <div class="nf-atalhos cn-atalhos">${dcAtHtml(f.obs, dis)}</div>
        <p class="hint" style="margin:4px 0 0">${temRoteiro ? `${ic("lista")} O roteiro do Briefing vai junto: o Claude corta seguindo o roteiro. Clique num atalho para pôr a frase nas instruções; de novo, para tirar.` : `Clique num atalho para pôr a frase nas instruções; de novo, para tirar. Sem roteiro no <button class="ghost mini" data-go="briefing">Briefing</button>: o Claude decide pela própria fala.`}</p></div>
      ${ag ? avisoUi("claude", `O ${nomeMotor()} está decupando`, "Esta tela atualiza sozinha quando ele terminar.", `<button class="bt-p ghost" data-dc-cancelar>${ic("parar")} Cancelar pedido</button>`) : `<div class="row" style="justify-content:flex-end;gap:8px"><button class="primary" data-dc-pedir>${ic("enviar")} ${cen.cenas.length || cen.silencios?.length ? "Pedir de novo" : "Enviar pedido ao Claude"}</button></div>`}
      ${p && p.status !== "aguardando" ? `<p class="hint" style="margin:6px 0 0">Último pedido: ${esc(p.status)}${p.fim ? " em " + new Date(p.fim).toLocaleString("pt-BR") : ""}${p.comentarios?.length ? ` · ${p.comentarios.length} comentário(s)` : ""}</p>${temRes ? "" : iaRes}${balaoIA(p.erro, { erro: true })}` : ""}
    </div>`;
    // resultado: cenas por bruto (com o motivo) e o que sobrou sem silêncios
    const origem = cen.decupagem?.origem || "cenas", up = cen.decupagem?.upscale || {}, nUp = Object.values(up).filter((x) => x.ok).length;
    const silDe = (rel) => (cen.silencios || []).find((x) => x.origem === rel);
    const tocar = (rel) => `/api/montagem/silencios/arquivo?${sQ()}&f=${encodeURIComponent(rel)}`;
    const res = cen.cenas.length || (cen.silencios || []).length ? `<div class="box cn-res"><h3 class="cn-tit cn-tit-r">${ic("ok")} Resultado${cen.cenas.length ? ` <span class="cn-selo">${cen.cenas.length} cena${cen.cenas.length > 1 ? "s" : ""}</span>` : ""}</h3>
      ${iaRes}
      ${/* 13/11/2026: "os brutos inteiros" saiu (parecia igual a "as cenas"; para montar dos brutos, use Pular a decupagem). A escolha só aparece com material trazido, ou se um projeto antigo ficou em "brutos" */ ""}
      ${cen.cenas.length && ((cen.material || []).length || origem === "brutos") ? `<div class="cn-origem-l"><b>A montagem usa</b> <span class="seg cn-origem"><button data-cn-origem="cenas" class="${origem === "cenas" ? "on" : ""}">as cenas</button>${origem === "brutos" ? `<button data-cn-origem="brutos" class="on">os brutos inteiros</button>` : ""}${(cen.material || []).length ? `<button data-cn-origem="material" class="${origem === "material" ? "on" : ""}">o material trazido</button>` : ""}</span></div>` : ""}
      ${cen.brutos.map((v) => {
        const cs = cen.cenas.filter((c) => c.origem === v.rel), sl = silDe(v.rel);
        if (!cs.length && !sl) return "";
        return `<div class="cn-rb"><b>${esc(v.nome)}</b>${cs.length ? ` <span class="mute">${cs.length} cena(s)</span>` : sl ? ` <span class="mute">sem silêncios: −${sl.removido} s</span>` : ""}
          ${cs.length ? `<div class="cn-lista">${cs.map((c) => { const s2 = silDe(c.arquivo), atual = s2?.saida || c.arquivo;
            // o player mostra o arquivo atual da cena: o clipe sem silêncios (cópia leve dele), se houver; senão a cena
            const ver = s2 ? (s2.previa || s2.saida) : (c.previa || c.arquivo), marca = s2?.em ? `&v=${encodeURIComponent(s2.em)}` : "";
            return `<div class="cn-item cn-card${c.levar === false ? " cn-fora" : ""}"><div class="cn-prev"><video src="${tocar(ver)}${marca}" preload="metadata" playsinline controls></video><div class="cn-info"><label class="cn-levar" title="Desmarcada, a cena fica fora do Levar para outro programa (continua na montagem)"><input type="checkbox" data-cn-levar-cena="${esc(c.arquivo)}" ${c.levar === false ? "" : "checked"} ${ag ? "disabled" : ""}/> levar para outro programa</label><b>${esc(c.nome)}</b> <span class="mute">${cnFmt(c.ini)} → ${cnFmt(c.fim)} do bruto · ${c.dur.toFixed(1)} s${s2 ? ` · sem silêncios −${s2.removido} s → ${(s2.durNova ?? c.dur - s2.removido).toFixed(1)} s` : ""}${up[atual]?.ok ? " · upscale ligado" : ""}</span></div></div>${cnComHtml(c, ag, balaoIA(c.motivo, { mini: true, titulo: "por que esta cena" }))}</div>`; }).join("")}</div>` : ""}
        </div>`; }).join("")}
      ${(() => { const o = cnComFeitos(null); return o ? `<div class="cn-g"><b>Comentários de cenas que saíram</b>${o}</div>` : ""; })()}
      <div class="cn-g"><b>Ajustar com comentários</b><p class="hint" style="margin:0 0 6px">Comente cada vídeo no chat do card dele: pause no momento, escreva e clique em <b>Marcar ponto</b>. O Claude recebe o comentário com o tempo exato, e o ponto fica marcado na onda do vídeo (Ctrl+Z desfaz, Ctrl+Y refaz). Botão direito na caixa traz frases prontas (remover respiração, J-Cut…) e deixa criar as suas. Aqui embaixo vai o que vale para tudo (opcional).</p><textarea data-dc-refazer rows="2" placeholder="comentário geral, ex.: troque o take da abertura pelo primeiro; deixe as pausas mais curtas" ${ag ? "disabled" : ""}>${esc(cen.refazerTxt || "")}</textarea>
        <div class="row" style="justify-content:flex-end"><button class="primary cn-pedir" data-dc-refazer-ir ${ag ? "disabled" : ""}>${ic("enviar")} <span data-dc-refazer-n>${cnComTotal() ? `Pedir o ajuste ao Claude (${cnComTotal()} comentário${cnComTotal() > 1 ? "s" : ""})` : "Pedir o ajuste ao Claude"}</span></button></div></div>
    </div>` : "";
    // ida e volta: levar para o Premiere/CapCut e trazer de volta o que foi feito lá (uma faixa só, o bruto refeito ou já composto)
    const nLevar = cen.cenas.filter((c) => c.levar !== false).length;
    const temLevar = (cen.cenas.length ? nLevar : 0) || (!cen.cenas.length && (cen.silencios || []).length), mats = cen.material || [], pm = cen.pedidoMaterial, agM = pm?.status === "aguardando", mb = cen.mtBusy || null, busy = !!mb && !mb.erro;
    const upHtml = `<div class="box cn-io">
      <div class="cn-io-l"><div class="cn-io-t"><b>Levar para outro programa</b>${dicaI(temLevar ? "As cenas (já sem silêncios, se tiver) em ordem, na pasta Decupagem. Em \"Com XML\" vai também a sequência montada, que abre no Premiere, no DaVinci e em outros programas que leem XML; \"Só as cenas\" serve para qualquer programa (CapCut e outros). Só vão as cenas marcadas em \"levar\" no Resultado." : cen.cenas.length ? "Nenhuma cena marcada em \"levar\" no Resultado." : "Depois da decupagem, leve as cenas para tratar cor, tirar fundo ou fazer upscale.")}${cen.cenas.length ? ` <span class="mute">${nLevar} de ${cen.cenas.length} cena(s)</span>` : ""}</div>
        <div class="row" style="gap:8px"><button class="ghost" data-cn-levar="premiere" ${temLevar ? "" : "disabled"} title="Cenas + XML com a sequência montada (Premiere, DaVinci e outros programas que abrem XML)">${ic("exportar")} Com XML ${progIcones(["premiere", "davinci"])}</button><button class="ghost" data-cn-levar="capcut" ${temLevar ? "" : "disabled"} title="Só as cenas, numeradas em ordem, para qualquer programa (CapCut e outros)">${ic("exportar")} Só as cenas ${progIcones(["capcut"])}</button></div></div>
      <div class="cn-io-l"><div class="cn-io-t"><b>Trazer material de outro programa ${progIcones(["premiere", "davinci", "capcut"])}</b>${dicaI(`Exportou do seu programa de edição? Traga vídeos, áudios e imagens (um ou vários, ou uma pasta inteira): o bruto refeito ou já com inserções e elementos, locução, trilha, logos. Cada vez que trouxer, soma ao que já está na lista, e o X tira um. Eles viram o material do vídeo, na ordem da lista: pode ter outra duração, cortes, cor tratada ou fundo removido. O Claude segue a partir daí${cen.montada ? " e ajusta a montagem já feita" : ""}. Para vários arquivos: Ctrl ou Shift + clique na janela de escolher.`)}</div>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="${mats.length ? "ghost" : "primary"}" data-mt-add ${agM || busy ? "disabled" : ""} title="Vídeos, áudios e imagens. Marque um ou vários (Ctrl ou Shift + clique). Cada vez que trouxer, soma ao que já está na lista">${ic("importar")} ${mats.length ? "Trazer mais arquivos" : "Trazer arquivos"}</button><button class="ghost" data-mt-pasta ${agM || busy ? "disabled" : ""} title="Vídeos, áudios e imagens de uma pasta (cada tipo em ordem de nome). Soma ao que já está na lista">${ic("pasta")} ${mats.length ? "Trazer mais de uma pasta" : "Trazer uma pasta"}</button>${mats.length ? `<button class="ghost" data-mt-limpar ${agM || busy ? "disabled" : ""} title="Tira todos da lista (apaga só as cópias no projeto)">${ic("lixo")} Limpar a lista</button>` : ""}</div>
        ${mb ? `<div class="cn-mats-busy${mb.erro ? " erro" : ""}"><div class="cn-mats-t"><b>${mb.erro ? "Não consegui trazer" : "Trazendo… " + (mb.nomes.length > 1 ? mb.nomes.length + " arquivos" : "1 arquivo")}</b> <span class="mute">${mb.erro ? "" : "copio para o projeto e faço a cópia leve; arquivo grande leva um tempo e a lista abaixo se atualiza sozinha"}</span></div><ol class="cn-mats">${mb.nomes.map((n) => `<li>${ic(mb.erro ? "x" : "relogio")} <b>${esc(n)}</b></li>`).join("")}</ol>${mb.erro ? `<p class="erro" style="margin:4px 0">${esc(mb.erro)}</p><button class="ghost mini" data-mt-fechar>Fechar</button>` : ""}</div>` : ""}
        ${mats.length ? `<div class="cn-mats-t"><b>Trazido</b> <span class="mute">${[["video", "vídeo(s)"], ["audio", "áudio(s)"], ["imagem", "imagem(ns)"]].map(([t, n]) => [mats.filter((x) => (x.tipo || "video") === t).length, n]).filter((a) => a[0]).map((a) => a[0] + " " + a[1]).join(" · ")} · vídeo: ${cnFmt(mats.filter((x) => (x.tipo || "video") === "video").reduce((a, x) => a + (x.dur || 0), 0))}${mats.length > 1 ? " · a montagem segue esta ordem" : ""}</span></div><ol class="cn-mcs">${mats.map((x, k) => cnMatCard(x, k, mats.length, agM)).join("")}</ol><datalist id="mt-rotulos"><option value="Apresentador"><option value="Entrevistado"><option value="Take de apoio"><option value="B-roll"><option value="Produto"><option value="Locução"><option value="Trilha"><option value="Logo"></datalist>` : ""}
        ${mats.length ? `<div class="cn-g" style="margin-top:8px"><b>Direcionamento para o Claude</b><textarea data-mt-obs rows="3" placeholder="opcional: ex.: o vídeo já tem os textos da abertura e o logo; adicione só legendas e os cards de preço; não cubra a parte de baixo" ${agM ? "disabled" : ""}>${esc(cen.mtObs ?? cen.materialObs ?? "")}</textarea>
          ${agM ? avisoUi("claude", `O ${nomeMotor()} está ${pm.montada ? "atualizando a montagem" : "montando"} com o material`, "Esta tela atualiza sozinha quando ele terminar.", `<button class="bt-p ghost" data-mt-cancelar>${ic("parar")} Cancelar pedido</button>`) : `<div class="row" style="justify-content:flex-end;gap:8px"><button class="primary" data-mt-pedir>${ic("enviar")} ${cen.montada ? "Pedir para atualizar a montagem" : (mats.length > 1 ? "Pedir para montar a partir deles" : "Pedir para montar a partir dele")}</button></div>`}
          ${pm && !agM ? `<p class="hint" style="margin:4px 0 0">Último pedido: ${esc(pm.status)}${pm.fim ? " em " + new Date(pm.fim).toLocaleString("pt-BR") : ""}</p>${balaoIA(pm.resumo, { titulo: "material" })}${balaoIA(pm.erro, { erro: true })}` : ""}</div>` : ""}
      </div></div>`;
    body.innerHTML = pedidoHtml + res + upHtml; cnComMarcas(); cnAtCarregar();
  }
  // um cartão por arquivo trazido (17/12/2026): miniatura com o número da ordem, dados em etiquetas e o ✕ no canto
  const CN_MC_SVG = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  function cnMatCard(x, k, n, trava) {
    const tipo = x.tipo || "video", nome = x.arquivo.split("/").pop(), a = esc(x.arquivo);
    const dados = [tipo !== "imagem" ? `<span>${cnFmt(x.dur)}</span>` : "", tipo !== "audio" && x.w ? `<span>${x.w}×${x.h}</span>` : "",
      x.alpha && tipo === "video" ? `<span class="alfa" title="O fundo deste vídeo é transparente"><i></i>transparente</span>` : "",
      x.job?.estado === "rodando" ? `<span class="job">preparando ${Math.round((x.job.progresso || 0) * 100)}%</span>` : x.job?.estado === "erro" ? `<span class="erro">cópia leve falhou</span>` : ""].join("");
    const ordem = n > 1 ? `<span class="cn-mc-o"><button type="button" data-mt-mover="${a}" data-passo="-1" ${k === 0 || trava ? "disabled" : ""} title="Subir na ordem" aria-label="Subir na ordem">${CN_MC_SVG("M6 14.5l6-6 6 6")}</button><button type="button" data-mt-mover="${a}" data-passo="1" ${k === n - 1 || trava ? "disabled" : ""} title="Descer na ordem" aria-label="Descer na ordem">${CN_MC_SVG("M6 9.5l6 6 6-6")}</button></span>` : "";
    return `<li class="cn-mc ${tipo}${x.alpha && tipo !== "audio" ? " com-alfa" : ""}">
      <div class="cn-mc-t">${cnMatMini(x)}${n > 1 ? `<em>${k + 1}</em>` : ""}</div>
      <div class="cn-mc-i" title="${esc(nome)}\nde ${esc(String(x.de))}"><b>${esc(nome)}</b><div class="cn-mc-d">${dados}</div></div>
      <div class="cn-mc-p"><input class="cn-rot" data-mt-rot="${a}" list="mt-rotulos" maxlength="60" value="${esc(x.rotulo || "")}" placeholder="O que é? ex.: Apresentador" title="Nome relevante: sai nos nomes dos arquivos e dos clipes quando levar para outro programa" ${trava ? "disabled" : ""} />${ordem}</div>
      <button type="button" class="cn-mc-x" data-mt-rm="${a}" title="Tirar (apaga só a cópia no projeto)" aria-label="Tirar ${esc(nome)}" ${trava ? "disabled" : ""}>${CN_MC_SVG("M6.5 6.5l11 11M17.5 6.5l-11 11")}</button>
    </li>`;
  }
  // miniatura de cada arquivo trazido; o clique abre no miniplayer
  const cnMatUrl = (x, leve) => `/api/montagem/cenas/material-ver?${sQ()}&f=${encodeURIComponent(x.arquivo)}${leve ? "&leve=1" : ""}`;
  function cnMatMini(x) {
    const tipo = x.tipo || "video", nome = x.arquivo.split("/").pop();
    const dentro = tipo === "imagem" ? `<img src="${esc(cnMatUrl(x))}" alt="" loading="lazy" />`
      : tipo === "audio" ? ic("audio")
      : `<img src="/api/montagem/silencios/miniatura?${sQ()}&f=${encodeURIComponent(x.previa || x.arquivo)}" alt="" loading="lazy" onerror="this.remove()" /><i>${ic("play")}</i>`;
    return `<button type="button" class="cn-mt-mini ${tipo}" data-mt-ver="${esc(x.arquivo)}" title="Abrir ${esc(nome)}">${dentro}</button>`;
  }
  function cnMatVer(rel) {
    const x = (cen.material || []).find((y) => y.arquivo === rel); if (!x || !window.miniplayer) return;
    const tipo = x.tipo || "video";
    window.miniplayer({ url: cnMatUrl(x, tipo === "video"), tipo, nome: x.arquivo.split("/").pop(),
      mostrar: () => api("/api/montagem/cenas/material-ver", { method: "POST", body: { dir, f: x.arquivo } }).catch((e) => toast(e.message)) });
  }
  function cnAcompanhar() {
    clearInterval(cnT);
    const ocupado = () => decAguardando() || cen?.pedidoMaterial?.status === "aguardando" || (cen?.material || []).some((x) => x.job?.estado === "rodando");
    if (!ocupado()) return;
    let assin = JSON.stringify([cen.pedidoDecupagem, cen.pedidoMaterial, cen.cenas.length, (cen.silencios || []).length, (cen.voz || []).length, cen.material]);
    cnT = setInterval(async () => {
      if (!cen || etapa !== "cenas") return clearInterval(cnT);
      const r = await api(`/api/montagem/cenas?${sQ()}`).catch(() => null); if (!r) return;
      const nova = JSON.stringify([r.pedidoDecupagem, r.pedidoMaterial, r.cenas.length, (r.silencios || []).length, (r.voz || []).length, r.material]);
      if (nova === assin) return;
      assin = nova; Object.assign(cen, { brutos: r.brutos, cenas: r.cenas, decupagem: r.decupagem, pedidoDecupagem: r.pedidoDecupagem, silencios: r.silencios, voz: r.voz, voltas: r.voltas, material: r.material, pedidoMaterial: r.pedidoMaterial, montada: r.montada });
      Object.assign(m, { cenas: r.cenas, decupagem: r.decupagem, pedidoDecupagem: r.pedidoDecupagem, pedidoMaterial: r.pedidoMaterial, silencios: r.silencios, voz: r.voz });
      cnPintar(); drawSteps(); drawSum();
      if (!ocupado()) { clearInterval(cnT); if (r.pedidoDecupagem?.status === "pronto" && !r.pedidoMaterial) toast("Decupagem pronta: confira as cenas"); if (r.pedidoMaterial?.status === "pronto") toast(`O ${nomeMotor()} terminou com o material`); }
    }, 3000);
  }
  // 13/11/2026: trazer material com retorno na tela (antes só um aviso que sumia: com arquivo grande a cópia demora e o editor não sabia se tinha entrado)
  async function cnTrazer(corpo, nomes) {
    cen.mtBusy = { nomes, erro: null }; cnPintar();
    try {
      const r = await api("/api/montagem/cenas/material", { method: "POST", body: { dir, ...corpo, obs: cen.mtObs } });
      await drawCenas();
      const n = (r.material || []).length;
      toast(`${n} arquivo(s) na lista do material` + (r.montada ? ": peça ao Claude para atualizar a montagem" : ": o Claude vai montar a partir dele"));
    } catch (e) { if (cen) { cen.mtBusy = { nomes, erro: e.message || "erro ao trazer" }; cnPintar(); } }
  }
  async function pedirDecupagem(extra = {}) {
    const f = cen.form;
    const obs = f.obs || "", corpo = { dir, brutos: f.brutos, cenas: !obs.includes(DC_SO_SIL), silencios: !obs.includes(DC_SO_CEN), obs, ...extra };
    const r = await api("/api/montagem/cenas/pedido", { method: "POST", body: corpo });
    cen.pedidoDecupagem = m.pedidoDecupagem = r.pedidoDecupagem;
    const t = r.pedidoDecupagem.tarefas, tarefas = [t.cenas && "recortar cenas", t.silencios && "cortar silêncios"].filter(Boolean).join(", ");
    const prompt = `EditClau Decupagem: ${extra.refazer ? "ajustar a decupagem" : "decupar"} os vídeos do projeto ${dir} (${tarefas}). O pedido está em pedidoDecupagem no MONTAGEM.json${extra.comentarios?.length ? ` (com ${extra.comentarios.length} comentário(s) por cena, cada um com o ponto exato, em pedidoDecupagem.comentarios)` : ""}. Leia antes regras/decupagem.md (pasta do EditClau).`;
    cnPintar(); drawSteps(); cnAcompanhar();
    try { await abrirSessaoDoProjeto(rotaId, prompt, extra.refazer ? "Ajuste da decupagem pedido ao Claude" : "Decupagem pedida ao Claude"); }
    catch (e) { if (!avisoSemClaude(e)) toast(`Pedido gravado, mas não abri o ${nomeMotor()}: ` + e.message); }
  }
  async function drawCenas() {
    clearInterval(cnT);
    $("#mg-main").innerHTML = `<div class="mg-sec"><h2>Decupagem ${dicaI("Marque os vídeos e diga o que fazer (os atalhos embaixo das instruções ajudam): o Claude recorta as cenas seguindo o roteiro, tira os erros e os silêncios e deixa tudo pronto para a montagem (e para upscale, se precisar).")}</h2>
      ${pularBar()}<div id="cn-body"><div class="empty">Procurando os vídeos…</div></div>${navBar("cenas")}`;
    try {
      const r = await api(`/api/montagem/cenas?${sQ()}`), p = r.pedidoDecupagem;
      const form = cen?.form || { brutos: p?.brutos || r.brutos.map((v) => v.rel), obs: p ? (p.refazer ? "" : p.obs || "") : m.decupagemObs || "" };
      cen = { ...r, form, rel: cen?.rel || null, refazerTxt: cen?.refazerTxt || "", com: cen?.com || cnComLer() };
      Object.assign(m, { cenas: r.cenas, decupagem: r.decupagem, pedidoDecupagem: r.pedidoDecupagem, silencios: r.silencios, voz: r.voz });
    } catch (e) { $("#cn-body").innerHTML = avisoUi("erro", "Não deu para listar os vídeos", esc(e.message)); return; }
    cnPintar(); drawSteps(); drawSum(); cnAcompanhar();
    const mm = $("#mg-main");
    mm.onchange = (ev) => {
      const el = ev.target, d = el.dataset, f = cen?.form;
      if (d.mtRot !== undefined && cen) { // nome do que é o material (sai nos nomes da exportação para o Premiere/CapCut)
        api("/api/montagem/cenas/material", { method: "POST", body: { dir, rotular: { arquivo: d.mtRot, rotulo: el.value } } })
          .then((r) => { const x = (cen.material || []).find((y) => y.arquivo === d.mtRot); if (x) { if (r.rotulo) x.rotulo = r.rotulo; else delete x.rotulo; } el.value = r.rotulo || ""; })
          .catch((e) => toast(e.message || "não deu para salvar o nome"));
        return;
      }
      if (d.cnLevarCena !== undefined && cen) { // 13/11/2026: cena marcada/desmarcada para o "Levar para…"
        const c = cen.cenas.find((x) => x.arquivo === d.cnLevarCena), quer = el.checked;
        api("/api/montagem/cenas/levar-marcar", { method: "POST", body: { dir, arquivo: d.cnLevarCena, levar: quer } })
          .then((r) => { if (c) { if (r.levar) delete c.levar; else c.levar = false; } cnPintar(); })
          .catch((e) => { el.checked = !quer; toast(e.message || "não deu para marcar a cena"); });
        return;
      }
      if (!f) return;
      if (d.dcBruto !== undefined) { f.brutos = el.checked ? [...new Set([...f.brutos, d.dcBruto])] : f.brutos.filter((x) => x !== d.dcBruto); return; }
    };
    mm.oninput = (ev) => { const d = ev.target.dataset; if (!cen) return; if (d.cnComTxt !== undefined) { const bt = $("[data-cn-ponto]", ev.target.closest(".cn-com")); if (bt) { bt.disabled = !ev.target.value.trim() || decAguardando(); cnComTempo(ev.target.closest(".cn-com")); } return; } if (d.mtObs !== undefined) { cen.mtObs = ev.target.value; return; } if (d.dcObs !== undefined) { cen.form.obs = ev.target.value; dcAtMarcar(); } else if (d.dcRefazer !== undefined) cen.refazerTxt = ev.target.value; };
    mm.onkeydown = (ev) => {
      if (etapa !== "cenas" || !cen) return;
      const envia = ev.key === "Enter" && !ev.shiftKey && !ev.isComposing; // Enter marca ou salva; Shift+Enter quebra a linha
      if (envia && ev.target.matches?.("[data-cn-com-txt]")) { ev.preventDefault(); cnComAdd(ev.target.closest(".cn-com")); }
      else if (ev.target.matches?.(".cn-com-edit")) { const box = ev.target.closest(".cn-com"), it = ev.target.closest(".cn-com-it");
        if (envia) { ev.preventDefault(); cnComEditSalvar(box, it); } else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); cnComRedesenha(box); } }
    };
    // Ctrl+Z / Ctrl+Y: nos comentários, em qualquer lugar da tela; digitando num campo vale o desfazer do próprio campo (a caixa de comentário vazia deixa passar)
    if (document._cnZ) document.removeEventListener("keydown", document._cnZ, true);
    document._cnZ = (ev) => {
      if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || !/^[zy]$/i.test(ev.key) || etapa !== "cenas" || !cen || !document.querySelector("#cn-body .cn-com")) return;
      const campo = ev.target.closest?.("input, textarea, select, [contenteditable]");
      if (campo && !(campo.matches("[data-cn-com-txt]") && !campo.value)) return;
      ev.preventDefault();
      if (ev.key.toLowerCase() === "y" || ev.shiftKey) cnComTroca(cnRefaz, cnHist, "Refeito"); else cnComTroca(cnHist, cnRefaz, "Desfeito");
    };
    document.addEventListener("keydown", document._cnZ, true);
    if (!mm._cnComOuve) { mm._cnComOuve = true;
      mm.addEventListener("contextmenu", (ev) => { if (etapa !== "cenas" || !cen) return;
        const cx = ev.target.closest?.("[data-cn-com-txt], .cn-com-edit, [data-dc-refazer]"); if (cx && cx.tagName === "TEXTAREA" && !cx.disabled) { menuTextoCom(ev, (p) => cnAtCarregar().then(() => cnTextoMenu(ev, cx, p))); return; }
        const it = ev.target.closest?.(".cn-com-it"); if (it && !ev.target.closest(".cn-com-edit")) cnComMenu(ev, it); });
      // o tempo no botão acompanha o vídeo da cena (timeupdate não borbulha: captura)
      for (const nome of ["timeupdate", "seeked", "pause"]) mm.addEventListener(nome, (ev) => { if (etapa !== "cenas" || !cen || ev.target.tagName !== "VIDEO") return; const box = ev.target.closest(".cn-item")?.querySelector(".cn-com"); if (box) cnComTempo(box); }, true);
      // clique numa marca da onda: destaca o comentário daquele ponto no chat
      // marca arrastada pela onda: o comentário passa para o novo tempo (a lista se reordena e os números acompanham)
      mm.addEventListener("ma-marca-mover", (ev) => { if (etapa !== "cenas" || !cen) return; const box = ev.target.closest(".cn-item")?.querySelector(".cn-com"); if (!box) return;
        const i = (ev.target.maMarcas || []).indexOf(ev.detail.marca), x = cen.com?.[box.dataset.cnCom]?.[i];
        if (!x || decAguardando()) { cnComMarcas(box.closest(".cn-item")); return; }
        cnComSnap(); x.t = ev.detail.t; cen.com[box.dataset.cnCom].sort((a, b) => (a.t ?? -1) - (b.t ?? -1)); cnComGravar(); cnComRedesenha(box); toast("Ponto movido para " + cnFmt(x.t)); });
      mm.addEventListener("ma-marca", (ev) => { if (etapa !== "cenas" || !cen) return; const box = ev.target.closest(".cn-item")?.querySelector(".cn-com"); if (!box) return;
        if (ev.detail.fixo) return;
        const i = (ev.target.maMarcas || []).indexOf(ev.detail), it = $(`.cn-com-it[data-i="${i}"]`, box); if (!it) return;
        box.querySelectorAll(".cn-com-it.sel").forEach((x) => x.classList.remove("sel")); it.classList.add("sel"); it.scrollIntoView({ block: "nearest", behavior: "smooth" }); setTimeout(() => it.classList.remove("sel"), 1800); });
    }
    mm.onclick = async (ev) => {
      if (etapa !== "cenas" || !cen) return;
      const t = (s) => ev.target.closest(s);
      try {
        if (cnComClique(ev)) return;
        if (t("[data-dec-pular]")) { const r = await api("/api/montagem/cenas/config", { method: "POST", body: { dir, pulada: true } }); m.decupagem = r.decupagem; etapa = "ritmo"; draw(); return; }
        if (t("[data-dec-retomar]")) { const r = await api("/api/montagem/cenas/config", { method: "POST", body: { dir, pulada: false } }); m.decupagem = r.decupagem; draw(); return; }
        const lv = t("[data-cn-levar]"); if (lv) { const r = await api("/api/montagem/cenas/levar", { method: "POST", body: { dir, editor: lv.dataset.cnLevar } }); toast(`${r.arquivos} arquivo(s) prontos (${lv.dataset.cnLevar === "capcut" ? "só as cenas" : "com XML"}): abrindo a pasta${r.hdr ? ". Filmagem HLG: no Premiere, Configurações da sequência › Configuração de cores: Rec. 709 direto (SDR)" : ""}`, r.hdr ? 12000 : undefined); return; }
        if (t("[data-mt-fechar]")) { cen.mtBusy = null; cnPintar(); return; }
        const mvr = t("[data-mt-ver]"); if (mvr) { cnMatVer(mvr.dataset.mtVer); return; }
        const ma = t("[data-mt-add]"); if (ma) {
          if (cen.mtBusy && !cen.mtBusy.erro) return;
          const ps = await escolherCaminhos("material", "Escolher vídeos, áudios e imagens que voltaram do outro programa (Ctrl ou Shift + clique para vários)"); if (!ps.length) return;
          await cnTrazer({ arquivos: ps, somar: true }, ps.map((p) => String(p).split(/[\/]/).pop())); return; }
        if (t("[data-mt-limpar]")) {
          if (!await confirmar("Tirar todos os arquivos da lista do material? Apaga só as cópias deles dentro do projeto (os originais não mudam).")) return;
          for (const x of [...(cen.material || [])]) await api("/api/montagem/cenas/material", { method: "POST", body: { dir, remover: x.arquivo } });
          await drawCenas(); return; }
        if (t("[data-mt-pasta]")) {
          if (cen.mtBusy && !cen.mtBusy.erro) return;
          const p = await escolherCaminho("pasta", "Escolher a pasta com os arquivos que voltaram do outro programa (vídeos, áudios e imagens)"); if (!p) return;
          const nomePasta = String(p).split(/[\/]/).filter(Boolean).pop();
          let subpastas = false, l = await api("/api/montagem/cenas/material", { method: "POST", body: { dir, pasta: p, listar: true } });
          if (l.subpastas?.length && await confirmar(`Achei mais arquivos em subpastas (${l.subpastas.slice(0, 5).join(", ")}${l.subpastas.length > 5 ? "…" : ""}). Incluir as subpastas também?

OK = incluir · Cancelar = só a pasta escolhida`)) { subpastas = true; l = await api("/api/montagem/cenas/material", { method: "POST", body: { dir, pasta: p, listar: true, subpastas: true } }); }
          if (!l.total) { toast("Não achei vídeos, áudios nem imagens nessa pasta"); return; }
          const partes = [l.videos && l.videos + " vídeo(s)", l.audios && l.audios + " áudio(s)", l.imagens && l.imagens + " imagem(ns)"].filter(Boolean).join(", ");
          if (!await confirmar(`Trazer ${partes} de "${nomePasta}"?`)) return;
          await cnTrazer({ pasta: p, subpastas, somar: true }, ["Pasta " + nomePasta + " (" + partes + ")"]); return; }
        const mv = t("[data-mt-mover]"); if (mv) { await api("/api/montagem/cenas/material", { method: "POST", body: { dir, mover: mv.dataset.mtMover, passo: +mv.dataset.passo } }); await drawCenas(); return; }
        const mr = t("[data-mt-rm]"); if (mr) { if (!await confirmar("Tirar este material? Apaga só a cópia dele dentro do projeto.")) return; await api("/api/montagem/cenas/material", { method: "POST", body: { dir, remover: mr.dataset.mtRm } }); await drawCenas(); return; }
        if (t("[data-mt-cancelar]")) { window.vigiaCancelou?.(); const r = await api("/api/montagem/cenas/material", { method: "POST", body: { dir, cancelar: true } }); cen.pedidoMaterial = m.pedidoMaterial = r.pedidoMaterial; cnPintar(); return; }
        if (t("[data-mt-pedir]")) {
          const obs = (cen.mtObs ?? cen.materialObs ?? "").trim();
          const r = await api("/api/montagem/cenas/material", { method: "POST", body: { dir, pedir: true, obs } });
          cen.pedidoMaterial = m.pedidoMaterial = r.pedidoMaterial; cnPintar(); cnAcompanhar();
          const prompt = `EditClau Material: ${r.pedidoMaterial.montada ? "atualizar a montagem com o material que voltou de outro programa" : "montar a partir do material que voltou de outro programa"}. Projeto: ${dir}. O pedido está em pedidoMaterial no MONTAGEM.json. Leia antes regras/decupagem.md (seção Material de outro programa), na pasta do EditClau.`;
          try { await abrirSessaoDoProjeto(rotaId, prompt, "Material pedido ao Claude"); }
          catch (e) { if (!avisoSemClaude(e)) toast(`Pedido gravado, mas não abri o ${nomeMotor()}: ` + e.message); }
          return;
        }
        if (t("[data-dc-add]")) { const p = await escolherCaminho("video", "Escolher o vídeo bruto"); if (!p) return; await api("/api/montagem/silencios/brutos", { method: "POST", body: { dir, adicionar: [p] } }); const fm = cen.form; cen = null; await drawCenas(); if (cen && fm) { cen.form = { ...fm, brutos: [...new Set([...fm.brutos, ...cen.brutos.filter((v) => v.extra).map((v) => v.rel)])] }; cnPintar(); } return; }
        const rmv = t("[data-dc-rm]"); if (rmv) { ev.preventDefault(); await api("/api/montagem/silencios/brutos", { method: "POST", body: { dir, remover: rmv.dataset.dcRm } }); cen.form.brutos = cen.form.brutos.filter((x) => x !== rmv.dataset.dcRm); const fm = cen.form; cen = null; await drawCenas(); if (cen) { cen.form = fm; cnPintar(); } return; }
        const at = t("[data-dc-at]"); if (at) { dcAtClicar(at.dataset.dcAt); return; }
        if (t("[data-dc-pedir]")) {
          const f = cen.form;
          if (!f.brutos.length) return toast("Marque pelo menos um vídeo");
          if ((f.obs || "").includes(DC_SO_SIL) && (f.obs || "").includes(DC_SO_CEN)) return toast("Escolha só um: Só silêncios ou Só cenas");
          if ((cen.cenas.length || cen.silencios?.length) && !await confirmar("Pedir de novo refaz a decupagem dos vídeos marcados (as cenas e os clipes atuais deles são substituídos). Continuar?")) return;
          await pedirDecupagem(); return;
        }
        if (t("[data-dc-refazer-ir]")) {
          const txt = (cen.refazerTxt || "").trim(), coms = cnComEnvio(); if (!txt && !coms.length) return toast("Comente uma cena (com o ponto marcado) ou escreva o ajuste geral");
          await pedirDecupagem({ obs: txt, refazer: true, comentarios: coms }); cen.refazerTxt = ""; cen.com = {}; cnHist = []; cnRefaz = []; cnComGravar(); cnPintar(); return;
        }
        if (t("[data-dc-cancelar]")) { if (!await confirmar("Cancelar o pedido? Se o Claude já começou, avise também na sessão.")) return; window.vigiaCancelou?.(); const r = await api("/api/montagem/cenas/pedido", { method: "POST", body: { dir, cancelar: true } }); cen.pedidoDecupagem = m.pedidoDecupagem = r.pedidoDecupagem; clearInterval(cnT); cnPintar(); drawSteps(); return; }
        const og = t("[data-cn-origem]"); if (og) { const r = await api("/api/montagem/cenas/config", { method: "POST", body: { dir, origem: og.dataset.cnOrigem } }); cen.decupagem = m.decupagem = r.decupagem; cnPintar(); drawSum(); return; }
        if (t("[data-cn-exportar]")) { const r = await api("/api/montagem/cenas/exportar", { method: "POST", body: { dir } }); toast(`${r.arquivos.length} arquivo(s) em Decupagem/Para upscale: abrindo a pasta`); await drawCenas(); return; }
        if (t("[data-cn-conferir]")) { const r = await api("/api/montagem/cenas/upscale", { method: "POST", body: { dir } }); cen.rel = r.relatorio; cen.decupagem = m.decupagem = r.decupagem; const lig = r.relatorio.filter((x) => x.estado === "ligado").length; toast(lig ? `${lig} upscale(s) ligado(s)` : "Nenhum upscale ligado: veja a lista"); await drawCenas(); return; }
      } catch (e) { toast("Não deu: " + e.message); }
    };
  }

  async function mapaExtras() {
    if (Date.now() - mpExtra.t < 4000) return; mpExtra.t = Date.now();
    const pid = proj()?.id; if (!pid) return;
    try {
      const b = mpExtra.clips ? null : await api("/api/banco");
      if (b) mpExtra.clips = b.clips || {};
      if (b && etapa === "mapa") drawMapa();
    } catch {}
  }
  function drawMapa() {
    // sem plano de cenas (08/11/2026): a etapa só mostra o passo atual (montagem, quadros, prévia) e a ação que importa
    $("#mg-main").innerHTML = `
      <div class="mg-sec"><h2>Andamento</h2><p class="sub">${esc(ETP().find((x) => x.key === "mapa").dica)}</p></div>
      ${painelFase()}
      ${navBar("mapa")}`;
    vigiarTrava();
    if (!mapaFresco) { // o Claude grava o mapa direto no arquivo: confere a versão do disco ao abrir a etapa
      mapaFresco = true;
      api("/api/montagem?dir=" + encodeURIComponent(dir)).then((f) => { const antes = JSON.stringify([m.mapa, m.status]), faseAntes = faseMontagem(); if (f?.mapa) m.mapa = f.mapa; if (f?.status) m.status = f.status; if (f?.montada) m.montada = f.montada; return api("/api/projects/" + rotaId).catch(() => null).then((pj) => { if (pj) projeto = pj; if (etapa === "mapa" && (antes !== JSON.stringify([m.mapa, m.status]) || faseAntes !== faseMontagem())) { drawMapa(); drawSteps(); drawSum(); } esperarPrevia(); }); }).catch(() => {}).finally(() => { setTimeout(() => { mapaFresco = false; }, 3000); });
    }
  }
  // o passo atual: faixa com as 5 etapas do caminho e a única ação que importa agora
  function painelFase() {
    const fase = faseMontagem(), PASSOS = ["Montagem", "Revisão"];
    const idx = { inicio: 0, montando: 0, revisao: 1 }[fase];
    const chat = emChat(), esperaBts = `${travaEnvio() ? "" : `<button class="ghost mini" data-mpacao="enviar">${rot(chat ? "enviar" : "claude", chat ? "Enviar de novo" : "Abrir a sessão do Claude de novo")}</button>`}<button class="ghost mini" data-mpacao="cancelar">Cancelar espera</button>`;
    const A = {
      inicio: ["O pedido ainda não foi enviado. Confira o Resumo para enviar.", `<button class="primary" data-go="resumo">${rot("lista", "Ir para o Resumo")}</button>`],
      montando: [!travaEnvio() ? ic("aviso") + " O pedido foi enviado, mas o Claude não está trabalhando neste projeto agora. Se ele parou, envie de novo." : chat ? ic("relogio") + " O Claude está montando o vídeo, acompanhe no chat do EditClau. Esta tela avança sozinha quando ele terminar." : ic("relogio") + " O Claude está montando o vídeo. Confira se a mensagem foi enviada no app do Claude; esta tela avança sozinha quando ele terminar.", esperaBts],
      revisao: ["Vídeo montado. A revisão abre ao vivo, sem esperar render.", `<button class="primary" data-revisar>${rot("olho", "Revisar")}</button>`],
    }[fase];
    const trava = fase === "inicio" ? travaEnvio() : null;
    return `<ol class="mp-fases">${PASSOS.map((p, i) => `<li class="${i < idx ? "feito" : i === idx ? "on" : ""}"><b>${i < idx ? ic("ok") : i + 1}</b>${p}</li>`).join("")}</ol>
      ${trava ? avisoTrava(trava) : `<div class="box mp-acao ${fase === "montando" ? "esperando" : ""}"><p>${A[0]}</p><div class="row">${A[1]}</div></div>`}`;
  }
  function mapaClick(ev) {
    const t = ev.target;
    const ac = t.closest("[data-mpacao]")?.dataset.mpacao;
    if (ac === "enviar") { enviarAoClaude(); return true; }
    if (ac === "cancelar") { window.vigiaCancelou?.(); clearInterval(espera); espera = 0; m.status = "rascunho"; delete m.enviada; recalc(); drawMapa(); return true; }
    return false;
  }


  function draw() {
    try { localStorage.setItem("mg-etapa:" + rotaId, etapa); } catch {} // lembra a última etapa deste projeto
    mgAudio.pause(); clearInterval(cnT);
    if (etapa !== "cenas") document.removeEventListener("keydown", cnKey);
    if ($("#mg-main")) $("#mg-main").onclick = $("#mg-main").oninput = null; // cada etapa liga os seus; não herda os da anterior
    if (etapa === "briefing") drawBriefing();
    else if (etapa === "cenas") drawCenas();
    else if (etapa === "resumo") drawResumo();
    else if (etapa === "audio") drawAudio();
    else if (etapa === "mapa") drawMapa();
    else if (etapa === "anim" || etapa === "tempo") drawAnim(etapa);
    else if (etapa === "estilo") drawEstilo();
    else drawOpcoes(etapa);
    if (etapa !== "briefing" && etapa !== "resumo") { bannerEstilo(); }
    drawSteps(); drawSum();
    $("#mg-main").scrollTop = 0; mgRolarPara(0);
  }

  // ---- eventos gerais (delegados na tela inteira)
  const onClick = async (ev) => {
    if (ev.target.closest("[data-revisar]")) { location.hash = "#/p/" + rotaId; return; }
    const da = ev.target.closest("[data-durauto]");
    if (da) { m.briefing.duracaoAuto = !m.briefing.duracaoAuto; if (m.briefing.duracaoAuto) m.briefing.duracao = "o Claude escolhe"; else if (m.briefing.duracao === "o Claude escolhe") m.briefing.duracao = ""; recalc(); drawBriefing(); return; }
    if (ev.target.closest("[data-rotarq]")) { escolherRoteiroArquivo(); return; }
    if (ev.target.closest("[data-rotclaude]") || ev.target.closest("[data-rotabrir]")) { pedirRoteiro(); return; }
    if (ev.target.closest("[data-rotcancelar]")) { m.briefing.roteiroPedido = null; m.briefing.roteiroModo = ""; salvar(); drawBriefing(); return; }
    if (ev.target.closest("[data-rotpasta]")) { api("/api/abrir-explorer", { method: "POST", body: { dir: pastaDe(m.briefing.roteiroArquivo) } }).catch((e) => toast(e.message)); return; }
    if (ev.target.closest("[data-rottirar]")) { m.briefing.roteiroArquivo = ""; recalc(); drawBriefing(); return; }
    const rm = ev.target.closest("[data-rotmodo]"); if (rm) { m.briefing.roteiroModo = m.briefing.roteiroModo === rm.dataset.rotmodo ? "" : rm.dataset.rotmodo; if (m.briefing.roteiroModo !== "claude" && m.briefing.roteiroPedido?.status === "aguardando") m.briefing.roteiroPedido.status = "cancelado"; salvar(); drawBriefing(); return; }
    const pr = ev.target.closest("[data-preset]");
    if (pr) { const k = pr.dataset.preset, v = pr.dataset.val, l = lista(m.briefing[k]), i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else l.push(v); m.briefing[k] = l.join(", "); const inp = $(`[data-b="${k}"]`); if (inp) inp.value = m.briefing[k]; pr.classList.toggle("on", i < 0); recalc(); return; }
    if (ev.target.closest("[data-matmais]")) { materialMais = !materialMais; thumbsMaterial(); return; }
    if (ev.target.closest("[data-ajustes]")) { const abre = !grupoAberto("Ajustes do estilo"); ajAberto = abre ? true : null; try { localStorage.setItem("mg-ajustes", abre ? "1" : "0"); } catch {}
      if (!abre && ETP().find((s) => s.key === etapa)?.grupo) { etapa = "estilo"; draw(); } else drawSteps(); return; }
    if (etapa === "mapa" && mapaClick(ev)) return;
    const go = ev.target.closest("[data-go]") || ev.target.closest("[data-step]");
    if (go) { const k = go.dataset.go || go.dataset.step;
      etapa = k; draw(); return; }

    const mo = ev.target.closest("[data-modo]"); if (mo) {
      E(etapa).modo = mo.dataset.modo;
      // "Pular" já leva para a etapa seguinte
      if (mo.dataset.modo === "pular") { const l = ETP(), prox = l.slice(l.findIndex((s) => s.key === etapa) + 1).find((s) => !s.oculta); if (prox) { etapa = prox.key; mgRolarPara(0); } }
      draw(); recalc(); return; }
    const rc = ev.target.closest("[data-rec]"); if (rc) { const r = receitas.find((x) => x.id === rc.dataset.rec); const minhas = mgRefs(m.etapas.estilo); m.etapas = JSON.parse(JSON.stringify(r.etapas)); if (minhas.length) { (m.etapas.estilo ||= { modo: "escolher", itens: [], obs: "" }).referencias = minhas; delete m.etapas.estilo.avulso; } m.receita = { id: r.id, nome: r.nome }; if (r.textos) await aplicarTextos(r.textos); salvar(); toast(`Receita "${r.nome}" aplicada${r.textos ? ": confira o Briefing e mude o que for diferente" : ""}`); recalc();
      if (r.textos) { etapa = "briefing"; draw(); return; } // veio com o Briefing: o editor ajusta o que muda neste vídeo
      // receita aplicada: vai direto ao resumo, rolado até o fim, com "Abrir no Claude" pronto
      etapa = "resumo"; draw();
      setTimeout(() => { const mm = $("#mg-main"); mm.scrollTop = mm.scrollHeight; mgRolarPara("fim"); $("#mg-enviar")?.focus({ preventScroll: true }); }, 30);
      return; }
    const rd = ev.target.closest("[data-recdel]"); if (rd && await confirmar("Apagar esta receita?")) { api("/api/montagem/receitas/" + rd.dataset.recdel, { method: "DELETE" }).then(() => { receitas = receitas.filter((x) => x.id !== rd.dataset.recdel); drawBriefing(); }); return; }
    if (ev.target.closest("#mg-hist")) { historicoMontagem(); return; }
    if (ev.target.closest("#mg-limpar")) { recomecarMontagem(); return; }
  };
  // Recomeçar: o servidor guarda uma cópia no histórico antes de zerar
  async function recomecarMontagem() {
    const cenas = m.mapa?.linhas?.length || 0, plano = cenas ? `\n\nO plano de cenas (${cenas} cenas${m.mapa.status === "aprovado" ? ", já aprovado" : ""}) também sai.` : "";
    if (!await confirmar(`Recomeçar a montagem do zero?\n\nAs escolhas atuais saem da tela.${plano}\n\nUma cópia fica no Histórico (botão do relógio), de onde dá para recuperar.`)) return;
    clearTimeout(saveT);
    const url = "/api/montagem?dir=" + encodeURIComponent(dir);
    try {
      await api(url, { method: "PUT", body: { ...mgVazio(), instrucoes: MG_INSTRUCOES, _recomecar: true } });
      m = (await api(url)) || mgVazio(); m.briefing ||= {}; m.etapas ||= {};
    } catch (e) { toast("Não recomeçou: " + e.message); return; }
    mapaFresco = false; etapa = "briefing"; drawSteps(); drawSum(); draw();
  }
  async function historicoMontagem() {
    let lista; try { lista = await api("/api/montagem/historico?dir=" + encodeURIComponent(dir)); } catch (e) { toast("Não abriu o histórico: " + e.message); return; }
    const ST = { rascunho: "Rascunho", enviada: "Enviada", montada: "Montada" }, PL = { proposto: "proposto", aprovado: "aprovado", ajustar: "em ajuste", pendente: "pendente" };
    const janela = document.createElement("div"); janela.className = "modal";
    janela.innerHTML = `<div class="in" style="max-width:600px">
      <h3 style="margin-top:0" data-ico="historico">Histórico da montagem</h3>
      <p class="sub" style="margin:0 0 12px">O EditClau guarda uma cópia ao recomeçar, ao enviar ao Claude, ao aplicar uma receita e ao restaurar. Ficam as 10 últimas. O vídeo montado e a revisão não mudam.</p>
      ${lista.length ? `<div style="display:grid;gap:8px;max-height:55vh;overflow:auto">${lista.map((h) => `<div class="box row" style="margin:0;align-items:center;justify-content:space-between;gap:12px">
        <div style="min-width:0"><b>${esc(new Date(h.em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }))}</b> · ${esc(h.motivo || "")}
          <div class="hint" style="margin:2px 0 0">${esc(ST[h.status] || h.status || "")} · ${h.etapas} etapa(s) · ${h.cenas ? `plano ${esc(PL[h.plano] || h.plano)} com ${h.cenas} cena(s)` : "sem plano"}</div></div>
        <button data-hist="${esc(h.id)}">${rot("historico", "Restaurar")}</button></div>`).join("")}</div>`
      : `<p class="mute">Ainda não há cópias desta montagem. A primeira é feita ao recomeçar, enviar ao Claude ou aplicar uma receita.</p>`}
      <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="ghost" data-fechar>Fechar</button></div></div>`;
    janela.addEventListener("click", async (ev) => {
      if (ev.target === janela || ev.target.closest("[data-fechar]")) { janela.remove(); return; }
      const b = ev.target.closest("[data-hist]"); if (!b) return;
      b.disabled = true;
      try {
        clearTimeout(saveT);
        await api("/api/montagem?dir=" + encodeURIComponent(dir), { method: "PUT", body: { ...m, instrucoes: MG_INSTRUCOES } }); // o que estava sendo digitado entra na cópia de segurança
        const r = await api("/api/montagem/historico?dir=" + encodeURIComponent(dir), { method: "POST", body: { id: b.dataset.hist } });
        m = r.montagem; m.briefing ||= {}; m.etapas ||= {};
        mapaFresco = false; etapa = m.mapa?.linhas?.length ? "mapa" : "resumo";
        janela.remove(); drawSteps(); drawSum(); draw(); toast("Versão restaurada");
      } catch (e) { b.disabled = false; toast("Não restaurou: " + e.message); }
    });
    document.body.appendChild(janela);
  }
  const onInput = (ev) => { const k = ev.target.dataset?.b; if (k) { m.briefing[k] = ev.target.value; drawSum(); salvar(); return; }
    if (ev.target.id === "mp-obs") { MP().obs = ev.target.value; salvar(); return; }
    const mi = ev.target.dataset?.mobs; if (mi != null && MP().linhas[+mi]) { MP().linhas[+mi].obs = ev.target.value; salvar(); } };
  // prévia em vídeo ao passar o mouse na miniatura (a mesma do banco visual)
  const onOver = (ev) => { const th = ev.target.closest(".mg-th[data-clip]"); if (!th || th.contains(ev.relatedTarget) || th.querySelector("video.hov")) return;
    const v = document.createElement("video"); v.className = "hov"; v.src = th.dataset.clip; v.muted = v.loop = v.playsInline = true; th.appendChild(v); v.play().catch(() => {}); };
  const onOut = (ev) => { const th = ev.target.closest(".mg-th[data-clip]"); if (th && !th.contains(ev.relatedTarget)) th.querySelector("video.hov")?.remove(); };
  app.addEventListener("click", onClick); app.addEventListener("input", onInput); app.addEventListener("change", onInput);
  app.addEventListener("pointerover", onOver); app.addEventListener("pointerout", onOut);
  cleanup = () => { mgAudio.pause(); clearTimeout(saveT); clearInterval(espera); clearInterval(travaT); ["click", "input", "change"].forEach((t) => app.removeEventListener(t, t === "click" ? onClick : onInput)); app.removeEventListener("pointerover", onOver); app.removeEventListener("pointerout", onOut); };
  draw();
  esperarPrevia(); // reabriu a Montagem com o pedido já enviado e sem prévia: continua esperando
}

// gravado junto na MONTAGEM.json, para o Claude saber o que fazer mesmo sem a skill carregada
const MG_INSTRUCOES = "Montagem feita no EditClau. Estilo completo: se etapas.estilo tiver um item (uma ficha do banco visual escolhida como referência do vídeo inteiro: código MS = estilo completo do motor Motion, leia a ficha em fichas/motion-estilos.md e assista o vídeo dela, campo video no catalogo.js; código R + número = referência completa de Vídeo espelhada no Motion: leia a linha dela em REFS do catalogo.js (e em referencias.md), assista o vídeo inteiro (campo id/arquivo, ou novos/ref_….mp4) e as fichas citadas em fichas, e siga o jeito do vídeo todo como um estilo completo; outro código (L/C/T/E/P/G…) = ficha de Vídeo: leia a ficha no arquivo da categoria, assista a prévia/referência dela e estenda o jeito dela a todas as camadas do vídeo) ou etapas.estilo.referencias (referências do próprio editor, só deste projeto: [{ tipo: link|video|imagem|audio, ref: URL ou caminho no PC, pegar: ['tudo'] ou ritmo/texto/transicoes/cores/movimento/som, obs, principal }]; assista cada uma (link: skill assistir-video, grátis e local) e analise no nível Estilo da skill analista-de-referencia, sem cadastrar no banco; se houver item do banco, ele manda e cada referência entra só no que está em pegar; sem item, a principal manda e as outras completam; projeto antigo pode ter avulso.arquivo, que vale como referência principal), o vídeo TODO segue esse estilo (paleta, tipografia, movimento, ritmo, transições, legendas, layouts, áudio, estrutura), respeitando o obs; etapas.estilo.modo 'claude' = escolha você um estilo do banco (de preferência do motor Motion) que combine com o briefing. As outras etapas sem itens (ou em modo 'claude') seguem o estilo; etapa com itens escolhidos SUBSTITUI o estilo naquela parte; 'pular' = não usar. Copie o jeito, nunca o conteúdo (textos, logos, imagens) do vídeo de referência. Detalhes em regras/montagem.md (Estilo completo). Material: se decupagem.origem for 'material', a filmagem é o arquivo de 'material' (assets/material/, veio de outro programa, pode já ter textos e elementos: não os cubra nem repita; siga materialObs e regras/decupagem.md). Decupagem: se houver 'cenas' e decupagem.origem não for 'brutos', monte a partir das cenas (assets/cenas/, cada uma com origem/ini/fim/entrada; a cena pode começar 'entrada' s antes do ponto marcado) e não do bruto inteiro; se a cena tiver clipe sem silêncios em 'silencios' (origem = arquivo da cena), use o clipe; decupagem.pulada = monte dos brutos; detalhes em regras/montagem.md (Decupagem). Leia também a skill editor-base (o ofício da equipe: montagem, áudio, texto, layout; ao terminar, a autorrevisão de qualidade.md) e a skill pessoal do editor deste PC (ver CLAUDE.md, \"Editor deste PC\"). Briefing: se 'duracaoAuto' for true, a duração é sua: decida pelo material bruto e pelo roteiro; se houver 'roteiroArquivo', o roteiro está nesse arquivo do PC do editor (.docx, .pdf, .txt…): ABRA e leia esse caminho antes de montar e siga-o; se não conseguir ler o formato, diga isso ao editor e peça o texto, não invente o roteiro. Se houver 'roteiro' (texto colado), siga-o também — com os dois, o texto colado complementa o arquivo. Com roteiro, use objetivo/público/tom/obs só como apoio; sem roteiro nenhum, guie-se por objetivo, público e tom. Leia o briefing e, etapa por etapa: modo 'escolher' = use as fichas listadas (códigos do banco visual em ~/.claude/skills/banco-visual: L/C/T/E/P; RTn = linha n da tabela de ritmo; CTAn = linha n da tabela de fechamento; AUD = arquivo de áudio em 'f') respeitando os números da ficha e a observação 'obs'; modo 'claude' = escolha você pelas regras do banco e conte o que escolheu; modo 'pular' = não use. Áudio com 'direitos': true = o editor pediu que você confira o uso: antes de montar, pesquise na web a origem da faixa (nome do arquivo, o número de ID no fim do nome, site provável como Pixabay) e leia a licença; grave no próprio item 'direitosResultado': { selo: 'livre' | 'condicao' | 'nao-achei' | 'restrita', fonte: URL da página, regra: licença em uma frase }. É triagem, não parecer jurídico: não afirme 'livre' sem achar a página da faixa ou do pacote; nome genérico/sem ID = 'nao-achei'. Não bloqueie a prévia: no fim, avise o editor das faixas 'condicao', 'nao-achei' e 'restrita'. Etapa sem nada escolhido = decida você. Se a pasta ainda não tem projeto, crie um HyperFrames no formato do briefing. Silêncios: se o campo 'silencios' tiver itens, o editor já tirou as pausas do bruto pelo EditClau. Use o clipe limpo ('saida', em assets/cortes/) como corte de filmagem e NÃO corte pausas de novo; o mapa dos tempos está em 'mapa' e a transcrição já remapeada para o clipe limpo em 'transcricao' (use-a nas legendas). O ritmo da etapa 'ritmo' (duração por plano, B-roll, punch-in) vale sobre o clipe limpo, já sem pausas: conte os planos e o tempo por plano a partir dele, e não corte pausa para 'chegar' no ritmo. Palavras com emCorte:true caem num corte: confira o áudio nessa emenda (o fim da palavra pode ter sido comido) e trate como corte se mudou. Se o item tiver 'previa', já existe a cópia leve em assets/previa/ (mesmo nome do puro, H.264 30 fps, SDR, keyframe a cada 1 s): use-a no HTML da prévia e troque para o puro de assets/cortes/ só no render final; não gere outra. Voz limpa: se o campo 'voz' tiver itens com usada:true, o editor limpou a voz (projeto antigo, quando o EditClau ainda limpava voz). Para cada um, 'origem' é o clipe do corte e 'saida' (em assets/audio/, WAV, mesmo tempo do clipe) é a voz limpa: use-a como <audio data-faixa=\"voz\"> no mesmo tempo do clipe e ponha o <video> desse corte sem som (muted), para a voz não tocar em dobro; não aplique outra limpeza nem normalização sobre ela. O áudio original continua no puro de assets/cortes/. Sem itens em 'voz', use o áudio do corte como está. Cor: não converta nem trate a cor da filmagem em nenhuma etapa (sem HLG→SDR/tone mapping, LUT, grade, correção ou filtro de cor, nem nos vídeos de assets/): corte direto do bruto mantendo o espaço de cor original; cor e upscale ficam com o editor, inclusive nas faixas exportadas. Faixas: monte pensando na exportação em faixas separadas. Marque com data-faixa cada grupo visual (textos, graficos, fundos, efeitos, recortes; transições e overlays são efeitos) e cada som (voz, trilha, sfx); cada som é um <audio> próprio, nunca um mix pronto; cada corte de filmagem é um <video> próprio, vindo de um arquivo puro em assets/ (desfoque, zoom e escurecimento no HTML). Tipo de vídeo: 'briefing.tipo' (falado, animacao, tutorial, produto, institucional; vazio = decida pelo material) orienta a montagem: animacao não tem fala nem recorte de pessoa (sem cortar silêncio, sem layouts com ✂, ritmo pelo motion e pela trilha); tutorial = narração + gravação de tela (sem recortes, destaque cliques e zooms); falado = regra de corte de fala; produto = planos curtos e texto na tela; institucional = tom sóbrio, poucas transições, kit do cliente manda. Detalhe em regras/montagem.md (pasta do EditClau). Encerramento pronto: se etapas.fechamento.modo for 'escolher' e houver etapas.fechamento.encerramento ({ caminho, empresa, formato, w, h, duracao, alpha, audio, entrada, obs }), esse é um vídeo de encerramento já editado do banco de encerramentos: ele entra no FIM do vídeo do jeito que está (não é referência de estilo: não recrie, não refaça texto nem logo, não mexa na cor). Não o copie para dentro de outra edição: leia regras/montagem.md (Encerramento pronto) para copiar o arquivo, a prévia leve, a transparência (alpha: entra por cima do último plano), a entrada ('corte' ou 'transicao') e o formato diferente do vídeo. Os itens CTAn da mesma etapa, se houver, continuam valendo junto. UM ESTILO SÓ (04/12/2026): o Estilo (etapas.estilo) é a etapa principal e manda no vídeo inteiro; ritmo, legenda, transicoes, layouts e cores ficam no grupo Ajustes do estilo. Item escolhido num ajuste troca só aquela parte (exceção pontual, não um segundo estilo): adapte-o ao estilo para o vídeo continuar coerente. Estilo vazio (sem itens nem referencias) = escolha você UM estilo do banco (de preferência Motion) que combine com o briefing e a marca, siga-o no vídeo todo e diga qual escolheu; nunca monte juntando fichas de estilos diferentes sem um estilo que as una. TRILHO: briefing.trilho = 'animacao' (ou tipo animacao sem trilho) é um vídeo SEM BRUTO: não há Decupagem nem filmagem; as etapas Voz e tempo e Visual e cenas ficam em animacao (subtipo: motion, desenho ou ia; tempo: locucao com locucaoArquivo, locucao-ia, trilha ou texto; visual: lista; arquivos = caminhos no PC do que entra no vídeo, copie para assets/ sem mexer no original; elementos; cenas = ideia de cenas do editor, siga a ordem). O roteiro manda; a locução ou a trilha dão os tempos. subtipo desenho = siga regras/desenho-animado.md (skill desenhista, com as paradas dela); subtipo ia = imagens/clipes do board de Design, com regras/ia.md, regras/ia-video.md e regras/ia-externa.md (custo antes de gerar). Marque a raiz do index.html com data-trilho=\"animacao\" (o limpeza.js e o qualidade.js pulam as medidas de gravação). Detalhe em regras/montagem.md (Trilho de animação). SEM STORYBOARD: não há plano de cenas nem quadros para aprovar (se existir 'mapa' antigo neste arquivo, ignore): monte direto. Ao terminar, grave status: \"montada\" e montada: <ISO> neste arquivo. Não renderize a prévia nem rode o previa.js: o EditClau toca o projeto ao vivo e a revisão abre sozinha. SOM (04/12/2026): etapas.audio.som = {code, name} é o estilo sonoro do vídeo inteiro, um estilo S do Banco de áudio (estilos-sonoros.md na pasta do EditClau): siga a densidade de efeitos, as famílias de som, os níveis e a trilha que ela pede; é ajuste do Estilo (troca só o som). Sem som escolhido, o som segue o estilo do vídeo (a parte de áudio da ficha MS) ou escolha um estilo S pelo briefing e diga qual. Um estilo sonoro só por vídeo. TRILHA NO TEMPO: com a trilha no index.html (data-faixa=\"trilha\"), rode node \"<pasta do EditClau>/batidas.js\" \"<pasta do projeto>\" e use renders/editclau/batidas/<trilha>.json (o campo noVideo já está no relógio do vídeo): troca de cena, transição e entrada de título caem numa batida (±2 quadros), as mudanças grandes no começo de compasso, a revelação ou o CTA na virada \"sobe\"; o vídeo termina no fim de um compasso. A fala manda: nunca corte palavra nem estique pausa para acertar a batida. Confiança baixa (sem batida marcada): corte pelas frases da música. Andamento ambíguo: diga ao editor qual usou. Detalhe em regras/montagem.md, Trilha no tempo.";

// carrega os <video data-lazy> só perto da área visível (rootMargin) e depois de pronto deixa de observar
(() => {
  let io = null, mo = null;
  const ligar = (raiz) => { raiz.querySelectorAll?.("video[data-lazy]").forEach((v) => io.observe(v)); if (raiz.matches?.("video[data-lazy]")) io.observe(raiz); };
  const iniciar = () => {
    const app = document.getElementById("app"); if (!app || io) return;
    io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { const v = e.target; io.unobserve(v); if (v.dataset.lazy) { v.preload = "metadata"; v.src = v.dataset.lazy; delete v.dataset.lazy; } } }, { rootMargin: "300px 0px" });
    mo = new MutationObserver((ms) => { for (const m of ms) m.addedNodes.forEach((n) => { if (n.nodeType === 1) ligar(n); }); });
    mo.observe(app, { childList: true, subtree: true }); ligar(app);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
