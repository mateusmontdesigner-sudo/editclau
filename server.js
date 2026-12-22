// EditClau - Criado por Mateus Silva, 2026
// EditClau — hub local dos projetos HyperFrames, com revisão por frame. (O Remotion saiu do fluxo em 08/11/2026.)
// Sem dependências: só Node. Uso: node server.js  (ou o atalho EditClau na área de trabalho)
const http = require("http");
const fs = require("fs");
const os = require("os");
const maquina = require("./maquina");
const path = require("path");
const { spawn, execFile } = require("child_process");
const tocavel = require("./tocavel"); // cópia para ver/ouvir do que o navegador não abre
// Extensões pessoais: cada .js da pasta pessoal/ (só deste editor; fora do GitHub, vai no "Meu perfil") pode avisar
// quando um trabalho começa ou termina, exportando inicio(id, tipo, pasta) e fim(id, tipo, pasta, estado, segundos).
// Sem a pasta, nada acontece. Erro numa extensão nunca atrapalha o EditClau.
const extensoesPessoais = []; try { for (const f of fs.readdirSync(path.join(__dirname, "pessoal"))) if (/\.js$/i.test(f)) try { extensoesPessoais.push(require(path.join(__dirname, "pessoal", f))); } catch {} } catch {}
const avisarExtensoes = (ev, ...a) => { for (const x of extensoesPessoais) try { if (typeof x[ev] === "function") x[ev](...a); } catch {} };

const APP = __dirname;
const CONFIG = JSON.parse(fs.readFileSync(path.join(APP, "editclau.config.json"), "utf8"));
// Log de erros não truncado (o editclau.log é zerado pelo EditClau.vbs em cada religação, então o motivo da queda
// se perdia). Aqui ficam uncaughtException, unhandledRejection e marcos de ciclo de vida com data, hora e PID.
const ERROS_LOG = path.join(APP, "editclau-erros.log");
function logErro(tag, detalhes) {
  try { fs.appendFileSync(ERROS_LOG, `[${new Date().toISOString()}] [pid ${process.pid}] ${tag}\n${detalhes}\n\n`, "utf8"); } catch {}
}
process.on("uncaughtException", (e) => { logErro("UNCAUGHT_EXCEPTION", (e && e.stack) || String(e)); });
process.on("unhandledRejection", (r) => { logErro("UNHANDLED_REJECTION", (r && r.stack) || String(r)); });
process.on("exit", (code) => { logErro("EXIT", "code=" + code); });
for (const sg of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) { try { process.on(sg, () => { logErro("SINAL", sg + " recebido (jobs ativos: " + (typeof jobsAtivos === "number" ? jobsAtivos : "?") + ")"); process.exit(0); }); } catch {} }
process.on("SIGTERM", () => { logErro("SIGTERM", "recebido"); });
process.on("SIGINT", () => { logErro("SIGINT", "recebido"); });
logErro("STARTED", "pid=" + process.pid + " node=" + process.version + " plat=" + process.platform);
const PORT = CONFIG.port || 4000;
// Versão de testes (22/12/2026): "testes": true no editclau.config.json. Roda ao lado do oficial, noutra pasta e porta, com perfil
// próprio (perfil-testes/: regras, skills, banco) e sem mexer em atalhos, painel do Premiere ou janela. Ver regras/versao-testes.md.
const TESTES = CONFIG.testes === true, RAMO = TESTES ? "testes" : "main";
if (TESTES) process.env.EDITCLAU_PERFIL = path.join(__dirname, "perfil-testes"); // o chat.js e os scripts filhos leem daqui
const REVIEW_FILE = "REVISAO.json";
// EditClau Design: projetos de arte (carrosséis, capas, posts). Pasta com BOARD.json = node-based editor.
// Raízes separadas das de vídeo (CONFIG.rootsDesign); detecção pela presença do BOARD.json.
const BOARD_FILE = "BOARD.json";
// Vai dentro do "pedido" no BOARD.json: o Claude lê isso e sabe o que fazer mesmo sem a skill carregada.
const DESIGN_INSTRUCOES = "Pedido de arte feito no EditClau Design. Se o pedido tem 'marca', é a identidade da empresa deste board (cores, fontes, logos e ícones, com caminhos reais): siga-a em vez de inventar. Leia a skill editor-base (o ofício de edição e design da equipe: comece por layout.md e qualidade.md), a skill banco-visual (identidade e acabamento da equipe) e a skill pessoal do editor deste PC (ver CLAUDE.md, \"Editor deste PC\"). " +
  "Trabalhe SÓ no nó pedido ('no'): os outros nós do board não entram. As entradas ligadas a ele estão em 'referencias' (imagens, caminhos relativos à pasta do projeto) e 'textos' (HTML dos nós de texto ligados; leia como conteúdo, não como marcação). " +
  "Referência com 'rabiscada' preenchida: abra esse arquivo também — é a mesma imagem com a marcação do editor por cima (traço vermelho/amarelo/ciano) apontando o que mudar. O rabisco é recado, NUNCA faz parte da arte. " +
  "'ajustes' (quando houver): o editor rabiscou a imagem atual do slot 'slot' deste nó ('atual'); abra 'rabiscada' para ver o que mudar ali e ajuste esse slot no mesmo arte.svg (os slots sem ajuste ficam como estão, salvo o que os textos pedirem). Ao entregar a imagem nova, o EditClau apaga o rabisco do slot sozinho. " +
  "Referência com 'gerada: true' é uma imagem que você mesmo fez antes neste board: use como base para manter coerência (mesma identidade, mesma família tipográfica), aplicando o que os textos pedirem. " +
  "'estilos' (quando houver): estilos de arte salvos que o editor citou nos textos; leia o estilo.md da 'pasta' e parta do 'modelo' (com marca no pedido, cores, fontes e logos são os da marca); 'faltando: true' = código que não existe, avise. Sem estilo citado e com imagem de referência de estilo, faça antes a leitura de nível 2 do modo Arte (skill analista-de-referencia, arte.md). " +
  "Como entregar: siga o arquivo regras/design.md do EditClau (" + path.join(__dirname, "regras", "design.md").replace(/\\/g, "/") + "). Resumo: a arte é feita em código, num SVG só ('slidesEm'/arte.svg, partindo de design/modelo-carrossel.svg), com os slides lado a lado num canvas contínuo (formas que cruzam a divisa continuam no slide seguinte), e renderizada pelo motor do EditClau: " +
  "node \"" + path.join(__dirname, "design", "arte.js").replace(/\\/g, "/") + "\" <arte.svg> --saida <saidaEm> --slides <quantidade> --largura <largura> --altura <altura> --ext <extensao> --completo. NÃO use Figma nem HyperFrames neste fluxo. " +
  "Saem 1.<ext>, 2.<ext>, … na ordem dos slots; abra e confira cada imagem (e o completo.png) antes de entregar. Para ajustes depois, edite o mesmo arte.svg e renderize de novo. " +
  "Gere exatamente 'quantidade' imagens. Quando terminar todas, troque 'pedido.status' para \"pronto\" no BOARD.json (o EditClau está observando a pasta e preenche os slots sozinho). " +
  "Se precisar de foto fotorrealista que não está nas referências, use o plugin de geração de imagem que o editor tiver instalado e salve em assets/ antes de compor. Não invente logotipo nem marca: use os arquivos da marca (paths originais do SVG); se faltar, avise o editor.";
// Vai dentro do "pedidoIA" (nós Personagem e Imagem IA): o Claude lê isto e sabe o que fazer mesmo sem a skill carregada.
const IA_INSTRUCOES = "Pedido de imagens por IA feito no EditClau Design (nó Personagem ou Imagem IA). Se o pedido tem 'marca', use as cores e o estilo da identidade dela e os logos como referência quando a imagem levar a marca. As imagens saem pelo gerador de imagens por IA que o editor tiver ligado no Claude (conector, MCP ou plugin, pela conta dele); NÃO use o motor de SVG (design/arte.js) neste fluxo. Antes de tudo, veja se existe um arquivo do gerador dele em pessoal/ (um .md com o nome do serviço): se existir, ele traz as ferramentas, o custo e o saldo, e vale junto com regras/ia.md. Se não houver nenhum gerador ligado, não invente: avise o editor numa linha, grave 'pedidoIA.status' = \"erro\" com 'pedidoIA.erro' = \"Sem gerador de IA ligado\" e entregue os prompts prontos para outras IAs (regras/ia-externa.md). " +
  "Siga o arquivo regras/ia.md do EditClau (" + path.join(__dirname, "regras", "ia.md").replace(/\\/g, "/") + "). Resumo: (1) se o gerador cobra, calcule o custo antes e diga ao editor, no chat, quantas imagens e quanto vai custar; se 'perguntarCusto' for true, espere o \"sim\" antes de gerar. " +
  "(2) Gere numa chamada só, se o gerador permitir ('quantidade' variações, proporção = 'proporcao', modelo = 'modelo' ('auto' = você escolhe o mais adequado) e resolução/qualidade conforme 'qualidade' (rascunho, padrao ou alta), como em regras/ia.md), com o prompt do editor ('prompt' + 'textos') sem inventar estilo e com as 'referencias' enviadas ao gerador (a que tem 'personagem: true' é o personagem a manter). " +
  "(3) Baixe as imagens para 'saidaEm', acrescente cada uma ao fim de 'resultados' do nó 'no' no BOARD.json (rel, nome, w, h, seed, modelo, prompt, creationId, custo, lote, em) e ao assets/ia/LOG.json, sem mexer em 'escolhida' nem em outros nós. " +
  "(4) Por último troque 'pedidoIA.status' para \"pronto\" (ou \"erro\" com 'pedidoIA.erro'): o EditClau observa o BOARD.json e mostra as variações no nó sozinho.";
// Caminha o grafo para trás a partir de um nó, juntando as entradas ligadas: imagens (referência, escolhida de um
// nó de Personagem/Imagem IA/Vídeo IA, ou saída) e textos. Usada pelos pedidos de IA (imagem e vídeo).
function coletarEntradas(board, alvoId) {
  const vistos = new Set(), refs = [], textos = [];
  const visitar = (id, prof) => {
    if (prof > 8) return;
    for (const l of board.ligacoes || []) {
      if (String(l.para).split("#")[0] !== id) continue;
      const origem = String(l.de), oid = origem.split("#")[0];
      if (vistos.has(oid)) continue;
      vistos.add(oid);
      const no = (board.nos || []).find((n) => n.id === oid);
      if (!no) continue;
      if (no.tipo === "referencia" && no.arquivo) refs.push({ no: no.id, titulo: no.titulo, arquivo: no.arquivo.rel, rabiscada: no.marcacao || null });
      else if (no.tipo === "refvideo" && no.arquivo) refs.push({ no: no.id, titulo: no.titulo, arquivo: no.arquivo.rel, video: true, duracao: no.arquivo.duracao || null, w: no.arquivo.w || null, h: no.arquivo.h || null });
      else if (no.tipo === "texto") textos.push({ no: no.id, titulo: no.titulo, html: no.html || "" });
      else if ((no.tipo === "ia" || no.tipo === "personagem") && no.escolhida) refs.push({ no: no.id, titulo: no.titulo, arquivo: no.escolhida, gerada: true, personagem: no.tipo === "personagem" });
      else if (no.tipo === "video" && no.escolhida) refs.push({ no: no.id, titulo: no.titulo, arquivo: no.escolhida, gerada: true, video: true });
      else if (no.tipo === "saidaUnica" && no.arquivo) refs.push({ no: no.id, titulo: no.titulo, arquivo: no.arquivo, gerada: true });
      visitar(oid, prof + 1);
    }
  };
  visitar(alvoId, 0);
  return { refs, textos };
}
// monta o pedido de IA de um nó (Personagem ou Imagem IA): entradas ligadas (imagens e textos), ajustes e instruções. Devolve { erro } ou { pedidoIA }
// referência do editor (não gerada) cujo arquivo sumiu: o pedido não sai até vincular de novo
function refsFaltando(dir, refs) {
  const f = refs.filter((r) => !r.gerada && r.arquivo && !fs.existsSync(path.resolve(dir, r.arquivo)));
  return f.length ? { erro: `falta o arquivo de ${f.map((r) => `"${r.titulo || r.no}"`).join(", ")}: vincule de novo no board` } : null;
}
// Marcas (13/11/2026): se o board tem uma marca (board.marca = id do kit), o pedido ao Claude leva a identidade dela: cores, fontes, logos e ícones
const marcasMod = () => (global.__marcas ||= require("./marcas")({ APP, readJson, send, readBody, streamFile, listarEncerramentos, lerEnc, gravarEnc, encReset, mesmo, abrirAgente, falhaAgente: (...x) => falhaAgente(...x) }));
function marcaParaPedido(board) {
  if (!board || !board.marca) return undefined;
  try {
    const m = marcasMod().ler().marcas.find((x) => x.id === board.marca); if (!m) return undefined;
    const arq = (sec) => (m.itens || []).filter((i) => i.secao === sec && fs.existsSync(i.caminho)).map((i) => ({ nome: i.nome, arquivo: i.caminho }));
    return { nome: m.nome, cores: (m.cores || []).map((c) => ({ hex: c.hex, nome: c.nome || undefined, uso: c.uso || undefined })), fontes: (m.fontes || []).map((f) => ({ familia: f.familia, peso: f.peso || undefined, uso: f.uso || undefined, arquivo: f.caminho && fs.existsSync(f.caminho) ? f.caminho : undefined })), logos: arq("logos"), icones: arq("icones"), outros: arq("outros"),
      instrucao: "Marca do projeto: use SÓ estas cores (hex), estas fontes e estes logos/ícones (caminhos reais, abra os arquivos). Não invente outro logotipo nem outra paleta; fonte sem arquivo: use a família pelo nome (instale/aponte a mais próxima só se faltar)." };
  } catch { return undefined; }
}
function montarPedidoIA(board, alvo, dir) {
  const ent = coletarEntradas(board, alvo.id), textos = ent.textos;
  { const f = refsFaltando(dir, ent.refs); if (f) return f; }
  const refs = ent.refs.filter((r) => !(r.video && !r.gerada)); // vídeo de referência (nó Vídeo) não serve para modelo de imagem
  const prompt = String(alvo.prompt || "").trim();
  if (!prompt && !textos.length) return { erro: "escreva o prompt ou ligue um nó de texto na entrada" };
  const pers = alvo.tipo === "personagem";
  const q = Math.max(1, Math.min(8, parseInt(alvo.cfg?.quantidade, 10) || 4));
  const saidaEm = `assets/ia/${alvo.id}/`;
  fs.mkdirSync(path.join(dir, "assets", "ia", alvo.id), { recursive: true });
  return { pedidoIA: {
    no: alvo.id, titulo: alvo.titulo, tipo: alvo.tipo, em: new Date().toISOString(), status: "aguardando",
    marca: marcaParaPedido(board), prompt, textos, referencias: refs, modelo: /^[a-z0-9-]{3,60}$/.test(alvo.cfg?.modelo || "") ? alvo.cfg.modelo : "auto", qualidade: ["rascunho", "padrao", "alta"].includes(alvo.cfg?.qualidade) ? alvo.cfg.qualidade : "padrao", proporcao: alvo.cfg?.proporcao || (pers ? "1:1" : board.formato || "1:1"), quantidade: q,
    perguntarCusto: alvo.cfg?.perguntarCusto !== false, folhaDePersonagem: pers && alvo.cfg?.folha !== false,
    saidaEm, instrucoes: IA_INSTRUCOES,
  } };
}
// Vai dentro do "pedidoVideo" (nó Vídeo IA): o Claude lê isto e sabe o que fazer mesmo sem a skill carregada.
const VIDEO_INSTRUCOES = "Pedido de vídeo por IA feito no EditClau Design (nó Vídeo IA). Se o pedido tem 'marca', use as cores e a identidade dela e os logos como referência quando o vídeo levar a marca. O vídeo sai pelo gerador de vídeo por IA que o editor tiver ligado no Claude (conector, MCP ou plugin, pela conta dele); se existir um arquivo do gerador dele em pessoal/ (um .md com o nome do serviço), leia: ele traz as ferramentas, o custo e o saldo. Se não houver gerador ligado, avise o editor numa linha, grave 'pedidoVideo.status' = \"erro\" com 'pedidoVideo.erro' = \"Sem gerador de IA ligado\" e entregue os prompts prontos para outras IAs (regras/ia-externa.md). NÃO use o motor de SVG (design/arte.js) nem o fluxo de imagem (regras/ia.md) neste pedido. " +
  "Siga o arquivo regras/ia-video.md do EditClau (" + path.join(__dirname, "regras", "ia-video.md").replace(/\\/g, "/") + "). Resumo: (1) escolha o modelo do gerador e, se ele cobra, calcule o custo antes de gerar; diga ao editor, no chat, o modelo, a duração e o custo. Se 'perguntarCusto' for true, espere o \"sim\" antes de gerar. " +
  "(2) Gere UM vídeo: prompt ('prompt' + 'textos'), duração = 'duracao', proporção = 'proporcao' (ajuste para o valor mais próximo que o modelo aceitar e avise se mudou), modelo = 'modelo' ('auto' = você escolhe o mais adequado), resolução conforme 'qualidade' (rascunho, padrao ou alta — a mais baixa, a recomendada ou a mais alta que o modelo aceitar), som = 'comSom' (se o modelo tiver) e as 'referencias' enviadas como referência (a que tem 'personagem: true' como personagem, as que têm 'video: true' como vídeo — referência do editor ou clipe escolhido de outro Vídeo IA —, as demais como imagem; se um vídeo passar do limite de duração do modelo, avise o editor e recorte só com o ok dele). " +
  "(3) Baixe o vídeo para 'saidaEm', acrescente ao fim de 'resultados' do nó 'no' no BOARD.json (rel, nome, w, h, duracao, modelo, prompt, creationId, custo, lote, em) e ao assets/video/LOG.json, sem mexer em 'escolhida' nem em outros nós. " +
  "(4) Por último troque 'pedidoVideo.status' para \"pronto\" (ou \"erro\" com 'pedidoVideo.erro'): o EditClau observa o BOARD.json e mostra o clipe no nó sozinho.";
// monta o pedido de vídeo de um nó Vídeo IA: entradas ligadas (imagens/vídeos e textos), ajustes e instruções. Devolve { erro } ou { pedidoVideo }
function montarPedidoVideo(board, alvo, dir) {
  const { refs, textos } = coletarEntradas(board, alvo.id);
  { const f = refsFaltando(dir, refs); if (f) return f; }
  const prompt = String(alvo.prompt || "").trim();
  if (!prompt && !textos.length && !refs.length) return { erro: "escreva o prompt ou ligue um nó de texto, imagem ou vídeo na entrada" };
  const saidaEm = `assets/video/${alvo.id}/`;
  fs.mkdirSync(path.join(dir, "assets", "video", alvo.id), { recursive: true });
  return { pedidoVideo: {
    no: alvo.id, titulo: alvo.titulo, em: new Date().toISOString(), status: "aguardando",
    prompt, textos, referencias: refs,
    modelo: /^[a-z0-9.-]{3,60}$/.test(alvo.cfg?.modelo || "") ? alvo.cfg.modelo : "auto",
    qualidade: ["rascunho", "padrao", "alta"].includes(alvo.cfg?.qualidade) ? alvo.cfg.qualidade : "padrao",
    duracao: (() => { // "Igual a uma referência": a duração do vídeo ligado (se ainda estiver ligado); senão o número escolhido
      const r = alvo.cfg?.duracaoRef && refs.find((x) => x.no === alvo.cfg.duracaoRef && x.video);
      const d = r?.duracao || (r && (board.nos || []).find((q) => q.id === r.no)?.resultados?.find((x) => x.rel === r.arquivo)?.duracao);
      return Math.max(1, Math.min(60, Math.round(d || parseFloat(alvo.cfg?.duracao) || 6)));
    })(),
    duracaoDe: alvo.cfg?.duracaoRef && refs.some((x) => x.no === alvo.cfg.duracaoRef) ? alvo.cfg.duracaoRef : undefined,
    proporcao: alvo.cfg?.proporcao || board.formato || "16:9",
    comSom: alvo.cfg?.comSom !== false,
    perguntarCusto: alvo.cfg?.perguntarCusto !== false,
    marca: marcaParaPedido(board), saidaEm, instrucoes: VIDEO_INSTRUCOES,
  } };
}
const DESIGN_FORMATOS = { "1:1": [1080, 1080], "4:5": [1080, 1350], "9:16": [1080, 1920], "16:9": [1920, 1080], "3:4": [1080, 1440] };
const VIDEO_EXT = [".mp4", ".mov", ".webm", ".m4v"];

// ---------------------------------------------------------------- projetos
const idOf = (p) => Buffer.from(p).toString("base64url");
// cor que o editor escolheu para um projeto (11/12/2026): vence a da marca e a automática; fica só neste PC
const ARQ_CORES = path.join(__dirname, "cores-projetos.json");
const coresEscolhidas = () => { try { return JSON.parse(fs.readFileSync(ARQ_CORES, "utf8")); } catch { return {}; } };
const comCor = (lista) => { const m = coresEscolhidas(); return lista.map((p) => (m[p.id] ? { ...p, cor: m[p.id] } : p)); };
function definirCor(id, cor) {
  const m = coresEscolhidas();
  if (/^#[0-9a-f]{6}$/i.test(cor || "")) m[id] = cor.toLowerCase(); else delete m[id];
  fs.writeFileSync(ARQ_CORES, JSON.stringify(m, null, 2), "utf8");
  return m[id] || null;
}
const pathOf = (id) => Buffer.from(id, "base64url").toString("utf8");
const quadrosEmCurso = new Map(); // rota "quadro": instantes sendo fotografados agora (um pedido espera o outro em vez de repetir)
// rota "quadro" (21/12/2026): um snapshot congelado (antivírus segurando o HyperFrames) nunca terminava, e o pedido da tela ficava
// aberto para sempre, ocupando uma das 6 conexões do navegador. Agora desiste em QUADRO_LIMITE_MS e, por QUADRO_PAUSA_MS,
// responde na hora sem abrir outro HyperFrames (cada tentativa congelada ficava presa no PC até reiniciar)
const QUADRO_LIMITE_MS = 120000, QUADRO_PAUSA_MS = 10 * 60000;
let quadroTravouEm = 0;
const AVISO_QUADRO_TRAVOU = "O HyperFrames não respondeu ao tirar o quadro (provavelmente o antivírus travou o programa). A nota fica salva sem a miniatura; o EditClau tenta de novo em alguns minutos.";

const { pastaEntrega, SUBPASTA, SUBPASTA_BOARD, SUBPASTA_VIDEO, casaDoProjeto } = require("./faixas-core"); // mesma regra de pasta de entrega do exportar.js
// arquivo pedido por caminho relativo ao projeto: no layout em subpasta, as gravações ("../x.mp4") ficam na pasta de cima
const noProjeto = (dir, rel) => { const c = casaDoProjeto(dir); return safeJoin(c, path.relative(c, path.resolve(dir, String(rel))) || "."); };
const pastaBrutos = (dir) => { const c = casaDoProjeto(dir), n = ["Bruto", "Brutos", "bruto", "brutos"].find((x) => fs.existsSync(path.join(c, x))); return n ? path.relative(dir, path.join(c, n)).split(path.sep).join("/") : undefined; };
const isComposition = (f) => { try { return /data-composition-id/.test(fs.readFileSync(f, "utf8").slice(0, 200000)); } catch { return false; } };
// pasta onde o CLI roda (o formato antigo guarda a composição em public/)
function workDir(dir) {
  if (fs.existsSync(path.join(dir, "hyperframes.json"))) return dir;
  if (isComposition(path.join(dir, "public", "index.html"))) return path.join(dir, "public");
  return dir;
}
function detectType(dir) {
  // vídeo importado só para revisar (export do Premiere, DaVinci, cliente…): EDITCLAU.json com tipo "video"
  if (fs.existsSync(path.join(dir, "EDITCLAU.json")) && readJson(path.join(dir, "EDITCLAU.json"), {}).tipo === "video") return "video";
  if (fs.existsSync(path.join(dir, "hyperframes.json"))) return "hyperframes";
  if (/hyperframes/i.test(path.basename(dir)) && isComposition(path.join(dir, "public", "index.html"))) return "hyperframes";
  if (fs.existsSync(path.join(dir, "meta.json")) && isComposition(path.join(dir, "index.html"))) return "hyperframes";
  // pasta criada pela Montagem que ainda não virou projeto: aparece na lista como "em montagem"
  if (fs.existsSync(path.join(dir, "MONTAGEM.json"))) return "montagem";
  return null;
}

// projeto novo: pasta + esqueleto HyperFrames (para o EditClau reconhecer na hora) + MONTAGEM.json com o briefing
const FORMATOS = { "9:16": [1080, 1920, "portrait"], "16:9": [1920, 1080, "landscape"], "1:1": [1080, 1080, "square"], "4:5": [1080, 1350, "portrait"] };
// Projeto novo do EditClau (vídeo ou design): a sessão do Claude já nasce no Opus nessa pasta, não importa como foi
// aberta (botão do EditClau, terminal, outro editor) — settings.json da pasta manda mais que o /model do usuário.
// Pedidos sobre o código do próprio EditClau não passam por aqui, então continuam no modelo padrão do PC.
const gravarModeloOpus = (dir) => {
  const d = path.join(dir, ".claude"); fs.mkdirSync(d, { recursive: true });
  const p = path.join(d, "settings.json");
  if (!fs.existsSync(p)) fs.writeFileSync(p, JSON.stringify({ model: "claude-opus-5-5" }, null, 2), "utf8");
};
// trilho (04/12/2026): "gravacao" (padrão, vídeo de filmagem) ou "animacao" (sem bruto: pula a Decupagem e segue as etapas de animação)
function criarProjeto(dir, nome, formato, trilho) {
  recusarProtegida(dir);
  const [w, h, res] = FORMATOS[formato] || FORMATOS["9:16"];
  fs.mkdirSync(dir, { recursive: true });
  gravarModeloOpus(dir);
  const novo = (f, txt) => { const p = path.join(dir, f); if (!fs.existsSync(p)) fs.writeFileSync(p, txt, "utf8"); };
  novo("hyperframes.json", JSON.stringify({ $schema: "https://hyperframes.heygen.com/schema/hyperframes.json", registry: "https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry", paths: { blocks: "compositions", components: "compositions/components", assets: "assets" }, media: { autoProxy: true }, authoringSkill: "hyperframes" }, null, 2));
  novo("meta.json", JSON.stringify({ id: path.basename(dir), name: nome, createdAt: new Date().toISOString() }, null, 2));
  novo("index.html", `<!doctype html>
<html lang="pt-BR" data-resolution="${res}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${w}, height=${h}" />
    <!-- Criado pelo EditClau (+ Novo projeto). A montagem está em MONTAGEM.json: o Claude monta o vídeo a partir dela. -->
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: ${w}px; height: ${h}px; overflow: hidden; background: #111; }
      #root { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; font-family: Inter; color: #fff; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="5" data-width="${w}" data-height="${h}">
      <h1 id="title" class="clip" data-start="0" data-duration="5" data-track-index="0" style="font-size:64px">${nome.replace(/[<&>]/g, "")}</h1>
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
`);
  fs.mkdirSync(path.join(dir, "assets"), { recursive: true });
  novo("MONTAGEM.json", JSON.stringify({ versao: 1, status: "rascunho", briefing: trilho === "animacao" ? { formato, trilho, tipo: "animacao", tipoNome: "Animação / motion" } : { formato }, etapas: {}, pasta: dir, atualizado: new Date().toISOString() }, null, 2));
}
// ---------------------------------------------------------------- pasta só com material (criada no Explorer)
const EXT_VIDEO = new Set([".mp4", ".mov", ".m4v", ".webm", ".mkv", ".avi", ".mxf", ".mts", ".m2ts", ".wmv", ".flv", ".mpg", ".mpeg", ".3gp", ".ogv"]);
const EXT_IMAGEM = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".heif", ".tif", ".tiff", ".psd", ".psb", ".svg", ".avif", ".bmp", ".tga", ".exr", ".jxl"]);
const EXT_AUDIO = new Set([".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac", ".aif", ".aiff", ".opus", ".wma", ".amr", ".ac3", ".caf", ".aifc", ".mka"]);
const duracaoDe = (f) => new Promise((res) => execFile("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { windowsHide: true }, (e, so) => res(parseFloat(so) || 0)));
// "Brutos/: 14 vídeos (12 min) · Fotos/: 6 imagens · trilha.mp3" — vira o "Material bruto" da Montagem
async function resumoMaterial(dir) {
  const grupos = new Map(), videos = [];
  const walk = (d, depth, grupo) => {
    if (depth > 4) return;
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (e.name.startsWith(".") || /^(node_modules|renders)$/i.test(e.name)) continue;
      const full = path.join(d, e.name);
      if (e.isDirectory()) { walk(full, depth + 1, grupo ?? e.name); continue; }
      const ext = path.extname(e.name).toLowerCase(), g = grupo ?? "";
      const t = EXT_VIDEO.has(ext) ? "videos" : EXT_IMAGEM.has(ext) ? "imagens" : EXT_AUDIO.has(ext) ? "audios" : "outros";
      if (!grupos.has(g)) grupos.set(g, { videos: 0, imagens: 0, audios: 0, outros: 0, seg: 0, soltos: [] });
      const G = grupos.get(g); G[t]++;
      if (!grupo && t !== "outros") G.soltos.push(e.name);
      if (t === "videos" && videos.length < 60) videos.push({ g, f: full });
    }
  };
  walk(dir, 0, null);
  for (const v of videos) grupos.get(v.g).seg += await duracaoDe(v.f);
  const tot = { videos: 0, imagens: 0, audios: 0, outros: 0 };
  const partes = [...grupos.entries()].sort((a, b) => (a[0] === "") - (b[0] === "") || a[0].localeCompare(b[0], "pt")).map(([g, G]) => {
    for (const k of Object.keys(tot)) tot[k] += G[k];
    const n = (q, s, p) => q ? `${q} ${q === 1 ? s : p}` : "";
    const itens = [n(G.videos, "vídeo", "vídeos") + (G.seg ? ` (${G.seg < 90 ? Math.round(G.seg) + " s" : Math.round(G.seg / 60) + " min"})` : ""), n(G.imagens, "imagem", "imagens"), n(G.audios, "áudio", "áudios"), g ? n(G.outros, "outro arquivo", "outros arquivos") : ""].filter(Boolean);
    if (!g) return G.soltos.length <= 3 ? G.soltos.join(", ") : itens.join(", ") + " na raiz";
    return itens.length ? `${g}/: ${itens.join(", ")}` : "";
  }).filter(Boolean);
  return { texto: partes.join(" · "), ...tot };
}
// projeto dentro de uma pasta do editor: tudo o que o EditClau grava vai em <pasta>/EditClau, sem se misturar com o resto
function criarNaSubpasta(pasta, nome, formato, trilho) {
  recusarProtegida(pasta);
  let dir = path.join(pasta, SUBPASTA);
  if (ehProjetoDesign(dir) && !detectType(dir)) dir = path.join(pasta, SUBPASTA_VIDEO);
  criarProjeto(dir, nome, formato, trilho);
  const fm = path.join(dir, "meta.json");
  fs.writeFileSync(fm, JSON.stringify({ ...readJson(fm, {}), id: path.basename(pasta), subpasta: true }, null, 2), "utf8");
  return dir;
}
const notaMaterial = (texto) => "As gravações e os outros arquivos do editor ficam na pasta ACIMA deste projeto (../); não mova nem altere nada lá, copie os cortes para assets/." + (texto ? " " + texto : "");
// acrescenta o esqueleto de projeto numa pasta que já existe (nada do que está lá é tocado) e põe o resumo no briefing
async function transformarEmProjeto(dir, formato, trilho) {
  const resumo = await resumoMaterial(dir);
  const proj = criarNaSubpasta(dir, path.basename(dir), formato, trilho === "animacao" ? "animacao" : "");
  const f = path.join(proj, "MONTAGEM.json"), m = readJson(f, null);
  // animação não tem bruto: não lista a pasta no briefing
  if (m && trilho !== "animacao" && !m.briefing?.material) { m.briefing = { ...m.briefing, material: notaMaterial(resumo.texto) }; fs.writeFileSync(f, JSON.stringify(m, null, 2), "utf8"); }
  return proj;
}
// pastas novas sem projeto dentro das pastas monitoradas: raiz/X ou raiz/grupo/X, criadas nos últimos 30 dias, com material
// (vídeo, imagem ou áudio) e sem projeto dentro. "Dispensar" guarda em CONFIG.dispensadas.
let novasCache = { t: 0, list: [] };
function pastasNovas(force) {
  if (!force && Date.now() - novasCache.t < 60000) return novasCache.list;
  const limite = Date.now() - 30 * 864e5, ignore = new Set((CONFIG.ignore || []).map((s) => s.toLowerCase()));
  const temMaterial = (d, depth = 0) => {
    if (depth > 3) return false;
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return false; }
    return ents.some((e) => { const ext = path.extname(e.name).toLowerCase(); return e.isFile() ? EXT_VIDEO.has(ext) || EXT_IMAGEM.has(ext) || EXT_AUDIO.has(ext) : e.isDirectory() && !e.name.startsWith(".") && temMaterial(path.join(d, e.name), depth + 1); });
  };
  const subdirs = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith(".") && !ignore.has(e.name.toLowerCase())).map((e) => path.join(d, e.name)); } catch { return []; } };
  const candidata = (d) => {
    if (detectType(d) || (CONFIG.dispensadas || []).some((x) => mesmo(x, d)) || (CONFIG.ocultos || []).some((x) => mesmo(x, d))) return false;
    let st; try { st = fs.statSync(d); } catch { return false; }
    return (st.birthtimeMs || st.ctimeMs) > limite && !projetosEm(d).length && temMaterial(d);
  };
  const out = [];
  for (const r of CONFIG.roots) for (const d1 of subdirs(rootPath(r))) {
    if (candidata(d1)) { out.push(d1); continue; }
    if (projetosEm(d1).length) for (const d2 of subdirs(d1)) if (candidata(d2)) out.push(d2); // d1 é um grupo de projetos
  }
  novasCache = { t: Date.now(), list: out.map((d) => ({ dir: d, nome: path.basename(d), onde: path.relative(rootPath(rootOf(d)), path.dirname(d)).replace(/\\/g, "/") })) };
  return novasCache.list;
}

const salvarConfig = () => fs.writeFileSync(path.join(APP, "editclau.config.json"), JSON.stringify(CONFIG, null, 2), "utf8");

// ---------------------------------------------------------------- importar (vídeo para revisar, .zip, pasta de projeto)
const limpaNome = (s) => String(s || "").trim().replace(/[<>:"|?*\\/]/g, "").replace(/\s+/g, " ");
// destino dentro de uma pasta de projetos: raiz + subpasta (opcional) + nome; recusa pasta já ocupada
// 19/11/2026: o destino pode ser qualquer pasta escolhida no Explorer (b.pasta); o projeto fica registrado como avulso se for fora das pastas monitoradas
function registrarAvulso(dir) {
  const d = path.resolve(dir);
  if (dentroDasRaizes(d) || (CONFIG.avulsos || []).some((x) => mesmo(x, d))) return;
  CONFIG.avulsos = [...(CONFIG.avulsos || []), d]; CONFIG.ocultos = (CONFIG.ocultos || []).filter((o) => !mesmo(o, d)); salvarConfig();
}
// Pastas que nunca viram projeto nem vão para a lixeira (07/12/2026: o Downloads inteiro virou projeto de teste e foi junto
// para a lixeira). Devolve o aviso para o editor, ou "" se a pasta pode. Subpastas delas continuam liberadas.
const PASTAS_DO_USUARIO = new Set(["desktop", "documents", "downloads", "pictures", "videos", "music", "onedrive", "appdata", "área de trabalho", "documentos", "imagens", "vídeos", "músicas"]);
function pastaProtegida(dir) {
  if (!dir) return "";
  const d = path.resolve(String(dir)), casa = os.homedir(), pai = path.dirname(d), nome = path.basename(d) || d;
  const aviso = (porque) => `"${nome}" ${porque}: não pode virar projeto nem ir para a lixeira. Use uma pasta dentro dela, só deste projeto.`;
  const naNuvem = mesmo(path.dirname(pai), casa) && /^onedrive/i.test(path.basename(pai));
  const sistema = [process.env.SystemRoot, process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.ProgramData].filter(Boolean);
  if (pai === d || dentro(casa, d) || sistema.some((s) => dentro(d, s))
    || (PASTAS_DO_USUARIO.has(nome.toLowerCase()) && (mesmo(pai, casa) || naNuvem || pai === path.parse(d).root))) return aviso("é uma pasta do Windows");
  if (dentro(APP, d)) return aviso("guarda o próprio EditClau");
  if ([...CONFIG.roots, ...(CONFIG.rootsDesign || [])].some((r) => dentro(rootPath(r), d))) return aviso("é uma das suas pastas de projetos");
  return "";
}
function recusarProtegida(dir) { const m = pastaProtegida(dir); if (m) throw Object.assign(new Error(m), { code: 403 }); }
function destino(b, nome) {
  if (b.pasta) {
    const base = path.resolve(String(b.pasta)); nome = limpaNome(nome);
    if (!nome) throw Object.assign(new Error("dê um nome"), { code: 400 });
    if (!fs.existsSync(base) || !fs.statSync(base).isDirectory()) throw Object.assign(new Error("a pasta escolhida não existe"), { code: 400 });
    const dir = path.join(base, nome);
    recusarProtegida(dir);
    if (fs.existsSync(dir) && fs.readdirSync(dir).length) throw Object.assign(new Error(`já existe "${nome}" nesse lugar`), { code: 409 });
    return dir;
  }
  const root = CONFIG.roots[+b.root || 0], grupo = limpaNome(b.grupo);
  nome = limpaNome(nome);
  if (!root || !nome) throw Object.assign(new Error("dê um nome"), { code: 400 });
  const dir = path.join(rootPath(root), ...(grupo ? [grupo] : []), nome);
  if (!dentroDasRaizes(dir)) throw Object.assign(new Error("fora das pastas de projetos"), { code: 403 });
  if (fs.existsSync(dir) && fs.readdirSync(dir).length) throw Object.assign(new Error(`já existe "${nome}" nesse lugar`), { code: 409 });
  return dir;
}
const NAVEGADOR_TOCA = [".mp4", ".webm", ".m4v"];
// copia o vídeo para <pasta>/renders (o que o navegador não toca, como .mov ProRes e .mkv, vira um .mp4 H.264)
async function importarVideo(src, dir) {
  const ext = path.extname(src).toLowerCase(), base = path.basename(src, ext);
  fs.mkdirSync(path.join(dir, "renders"), { recursive: true });
  let out;
  if (NAVEGADOR_TOCA.includes(ext)) { out = path.join(dir, "renders", path.basename(src)); await fs.promises.copyFile(src, out); }
  else {
    out = path.join(dir, "renders", base + ".mp4");
    const ok = await new Promise((res) => execFile("ffmpeg", ["-v", "error", "-y", "-i", src, "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out], { windowsHide: true, maxBuffer: 1 << 24 }, (e) => res(!e)));
    if (!ok) throw new Error("não consegui converter o vídeo (FFmpeg)");
  }
  const meta = readJson(path.join(dir, "EDITCLAU.json"), { tipo: "video", versoes: [] });
  meta.versoes.push({ origem: src, arquivo: path.relative(dir, out).replace(/\\/g, "/"), em: new Date().toISOString() });
  fs.writeFileSync(path.join(dir, "EDITCLAU.json"), JSON.stringify(meta, null, 2), "utf8");
  return out;
}
// Vídeo importado vira projeto HyperFrames (02/12/2026): o vídeo entra inteiro como a base da composição, para o Claude pôr por
// cima animações, legendas e textos. Filmagem pura em assets/video/ (muda no HTML) e o som dela tirado para assets/audio/
// (WAV, faixa "voz": é o mix pronto que veio no arquivo, o único som que existe). EDITCLAU.json guarda de onde veio (tipo
// "importado"; o tipo "video" antigo era só revisão, sem render). mover: o arquivo já está na pasta (conversão de um projeto antigo)
async function importarComoHyperframes(src, dir, nome, mover = false) {
  const ext = path.extname(src).toLowerCase(), base = limpaNome(path.basename(src, ext)) || "video";
  const pastaV = path.join(dir, "assets", "video"), pastaA = path.join(dir, "assets", "audio");
  fs.mkdirSync(pastaV, { recursive: true }); fs.mkdirSync(pastaA, { recursive: true });
  let video = path.join(pastaV, base + (NAVEGADOR_TOCA.includes(ext) ? ext : ".mp4"));
  for (let i = 2; fs.existsSync(video) && path.resolve(video) !== path.resolve(src); i++) video = path.join(pastaV, `${base}-${i}${path.extname(video)}`);
  if (NAVEGADOR_TOCA.includes(ext)) { if (mover) await fs.promises.rename(src, video); else await fs.promises.copyFile(src, video); }
  else {
    const ok = await new Promise((res) => execFile("ffmpeg", ["-v", "error", "-y", "-i", src, "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", video], { windowsHide: true, maxBuffer: 1 << 24 }, (e) => res(!e)));
    if (!ok) throw new Error("não consegui converter o vídeo (FFmpeg)");
  }
  // tamanho como aparece na tela (vídeo de celular gravado de pé vem deitado com "rotação" nos metadados)
  const inf = await new Promise((res) => execFile("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height,r_frame_rate:stream_side_data=rotation:stream_tags=rotate:format=duration", "-of", "json", video], { windowsHide: true }, (e, so) => { try { res(JSON.parse(so)); } catch { res({}); } }));
  const vs = (inf.streams || []).find((s) => s.codec_type === "video") || {}, temSom = (inf.streams || []).some((s) => s.codec_type === "audio");
  const rot = Math.abs(+(vs.side_data_list || []).find((x) => x.rotation != null)?.rotation || +vs.tags?.rotate || 0) % 180 === 90;
  const w = (rot ? vs.height : vs.width) || 1080, h = (rot ? vs.width : vs.height) || 1920, dur = +(+inf.format?.duration || 1).toFixed(3);
  const [fa, fb] = String(vs.r_frame_rate || "30/1").split("/").map(Number), fps = Math.round(fb ? fa / fb : fa) || 30;
  let audioRel = "";
  if (temSom) {
    const wav = path.join(pastaA, path.basename(video, path.extname(video)) + "-som.wav");
    const ok = await new Promise((res) => execFile("ffmpeg", ["-v", "error", "-y", "-i", video, "-vn", "-c:a", "pcm_s24le", wav], { windowsHide: true, maxBuffer: 1 << 24 }, (e) => res(!e)));
    if (ok) audioRel = path.relative(dir, wav).replace(/\\/g, "/");
  }
  const formato = Object.keys(FORMATOS).sort((a, b) => Math.abs(FORMATOS[a][0] / FORMATOS[a][1] - w / h) - Math.abs(FORMATOS[b][0] / FORMATOS[b][1] - w / h))[0];
  criarProjeto(dir, nome, formato); // hyperframes.json, meta.json, assets/, Opus na pasta (o index.html e o MONTAGEM.json de projeto novo saem abaixo)
  fs.rmSync(path.join(dir, "MONTAGEM.json"), { force: true }); // não é montagem: o vídeo já vem pronto
  const res = w > h ? "landscape" : w < h ? "portrait" : "square", videoRel = path.relative(dir, video).replace(/\\/g, "/"), at = (s) => s.replace(/[<&>"]/g, "");
  fs.writeFileSync(path.join(dir, "index.html"), `<!doctype html>
<html lang="pt-BR" data-resolution="${res}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${w}, height=${h}" />
    <!-- Vídeo importado pelo EditClau (${at(path.basename(src))}): o vídeo inteiro é a base (#filmagem, muda) e o som dele está em #som
         (data-faixa="voz"; é o mix que veio no arquivo). Animações, legendas e textos entram por cima, com data-faixa. -->
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: ${w}px; height: ${h}px; overflow: hidden; background: #000; }
      #root { position: relative; width: 100%; height: 100%; overflow: hidden; font-family: Inter; color: #fff; }
      #filmagem { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${dur}" data-width="${w}" data-height="${h}">
      <video id="filmagem" class="clip" src="${at(videoRel)}" data-start="0" data-duration="${dur}" data-track-index="0" playsinline muted data-has-audio="false" data-volume="0"></video>
${audioRel ? `      <audio id="som" class="clip" src="${at(audioRel)}" data-start="0" data-duration="${dur}" data-track-index="5" data-faixa="voz" data-volume="1"></audio>\n` : ""}    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
`, "utf8");
  const metaArq = path.join(dir, "EDITCLAU.json"), meta = readJson(metaArq, { versoes: [] });
  meta.tipo = "importado"; meta.versoes = meta.versoes || [];
  meta.versoes.push({ origem: src, arquivo: videoRel, som: audioRel || null, w, h, fps, duracao: dur, em: new Date().toISOString() });
  fs.writeFileSync(metaArq, JSON.stringify(meta, null, 2), "utf8");
  return { video, w, h, fps, dur };
}
// projetos dentro de uma pasta (para avisar o que veio num .zip ou numa cópia)
function projetosEm(dir, depth = 0, out = []) {
  if (depth > 6) return out;
  const t = detectType(dir); if (t) { out.push({ dir, type: t }); return out; }
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of ents) if (e.isDirectory() && !e.name.startsWith(".") && e.name !== "node_modules") projetosEm(path.join(dir, e.name), depth + 1, out);
  return out;
}
// IMPORTANTE: o servidor nunca abre PowerShell, rundll32, mshta, cscript/wscript nem reg.exe.
// Antivírus corporativos (Kaspersky: "Início do PowerShell a partir do script JScript") encerram o node quando
// um .js abre esses programas. Lixeira e "escolher pasta/arquivo" são feitos só com o Node; chamadas permitidas:
// cmd.exe (npx), ffmpeg/ffprobe, tar.exe do Windows e explorer.exe.
const TAR = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe"); // o do Windows abre .zip (o do Git não)

// Lixeira do EditClau: a pasta do projeto vai para <pasta de projetos>/.lixeira-editclau/ (o ponto na frente
// tira da lista). Nada é apagado; dá para restaurar pelo botão Lixeira (Início, Vídeo e Board) ou movendo a pasta de volta.
const LIXEIRA = ".lixeira-editclau";
// board: na pasta de boards dele (avulso: ao lado; rascunho: na primeira pasta de vídeo, fora da pasta do programa)
const lixeiraDe = (dir, lado) => {
  if (lado === "design" && !ehRascunho(dir)) {
    const r = (CONFIG.rootsDesign || []).find((r) => dentro(dir, rootPath(r)) && !mesmo(dir, rootPath(r)));
    return path.join(path.resolve(r ? rootPath(r) : path.dirname(casaDoProjeto(dir))), LIXEIRA);
  }
  return path.join(path.resolve(rootPath(rootOf(dir))), LIXEIRA);
};
const lixeiraIndice = (lx) => path.join(lx, "indice.json");
// O que é do editor e iria junto para a lixeira (17/12/2026). Projeto antigo mora na raiz da pasta dele, com os brutos ao lado;
// projeto em subpasta (<pasta>/EditClau) não leva nada. Conta só mídia e arquivo de trabalho, fora das pastas que o EditClau cria.
const PASTAS_DO_PROJETO = new Set(["assets", "renders", "referencias", "slides", "node_modules", "compositions", "public", "snapshots", "snaps", "snaps-trecho", "trechos", "storyboard", "edicao", "decupagem", "revisao-midia", "previa", "cortes", "backups", "dist", "build", "transcricoes"]);
const EXT_DO_EDITOR = /\.(mp4|mov|mkv|m4v|mxf|avi|mts|braw|r3d|webm|wav|mp3|m4a|aac|flac|aif|aiff|jpe?g|png|webp|gif|heic|tiff?|dng|cr2|cr3|arw|nef|psd|ai|eps|pdf|prproj|aep|drp|docx?|xlsx?|pptx?)$/i;
function vaiJuntoNaLixeira(dir) {
  if (casaDoProjeto(dir) !== dir || ehRascunho(dir)) return [];
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  let vistos = 0;
  const contar = (d, prof) => {
    let n = 0, l = []; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { return 0; }
    for (const e of l) {
      if (++vistos > 20000) break;
      if (e.name.startsWith(".")) continue;
      if (e.isDirectory()) { if (prof < 5) n += contar(path.join(d, e.name), prof + 1); }
      else if (EXT_DO_EDITOR.test(e.name)) n++;
    }
    return n;
  };
  const pastas = [], soltos = [];
  for (const e of ents) {
    if (e.name.startsWith(".")) continue;
    if (e.isDirectory()) {
      if (PASTAS_DO_PROJETO.has(e.name.toLowerCase())) continue;
      const n = contar(path.join(dir, e.name), 1);
      if (n) pastas.push({ nome: e.name, pasta: true, arquivos: n });
    } else if (EXT_DO_EDITOR.test(e.name)) soltos.push({ nome: e.name });
  }
  return [...pastas, ...soltos];
}
// arquivos que o servidor está servindo agora (streamFile): vídeo de miniatura, prévia, mídia da revisão…
const arquivosAbertos = new Set();
async function fecharArquivosDe(dir) {
  const base = path.resolve(dir).toLowerCase() + path.sep;
  let n = 0;
  for (const r of [...arquivosAbertos]) if (path.resolve(r.file).toLowerCase().startsWith(base)) { try { r.st.destroy(); r.res.destroy(); } catch {} arquivosAbertos.delete(r); n++; }
  if (n) await new Promise((ok) => setTimeout(ok, 250)); // o Windows solta o arquivo logo depois de fechar
  return n;
}
async function paraLixeira(dir, lado = "video") {
  recusarProtegida(dir);
  await fecharArquivosDe(dir); // o servidor mesmo segurava os vídeos das miniaturas e a pasta não saía do lugar
  const d = new Date(), dd = (n) => String(n).padStart(2, "0");
  const lx = lixeiraDe(dir, lado), carimbo = `${d.getFullYear()}${dd(d.getMonth() + 1)}${dd(d.getDate())}-${dd(d.getHours())}${dd(d.getMinutes())}`;
  let alvo = path.join(lx, `${path.basename(casaDoProjeto(dir))} (${carimbo})`);
  for (let i = 2; fs.existsSync(alvo); i++) alvo = path.join(lx, `${path.basename(casaDoProjeto(dir))} (${carimbo}-${i})`);
  fs.mkdirSync(lx, { recursive: true });
  // EBUSY/EPERM: alguém está com a pasta aberta. Às vezes passa sozinho (antivírus, indexação, miniatura): tenta 3 vezes
  for (let tentativa = 1; ; tentativa++) {
    try { await fs.promises.rename(dir, alvo); break; }
    catch (e) {
      if (e.code === "EXDEV") { await fs.promises.cp(dir, alvo, { recursive: true }); await fs.promises.rm(dir, { recursive: true, force: true }); break; }
      if (tentativa >= 3) return false;
      await new Promise((ok) => setTimeout(ok, 800));
    }
  }
  const ind = readJson(lixeiraIndice(lx), {});
  ind[path.basename(alvo)] = { origem: path.resolve(dir), em: new Date().toISOString(), lado };
  fs.writeFileSync(lixeiraIndice(lx), JSON.stringify(ind, null, 2), "utf8");
  // lembra onde ficou: projeto avulso guarda a lixeira ao lado dele, fora das pastas de projetos
  if (!(CONFIG.lixeiras || []).some((x) => mesmo(x, lx))) { CONFIG.lixeiras = [...(CONFIG.lixeiras || []), lx]; salvarConfig(); }
  return !fs.existsSync(dir);
}
// Todas as lixeiras: as das pastas de vídeo e de boards, as registradas ao mover (avulsos) e as de subpastas
// de 1º nível (antigas, de antes do registro; essa procura é guardada por 5 min).
let lixeirasAchadas = { t: 0, list: [] };
function pastasLixeira() {
  const raizes = [...CONFIG.roots, ...(CONFIG.rootsDesign || [])].map((r) => path.resolve(rootPath(r)));
  if (Date.now() - lixeirasAchadas.t > 300000) {
    const list = [];
    for (const r of raizes) {
      let ents = []; try { ents = fs.readdirSync(r, { withFileTypes: true }); } catch { continue; }
      for (const e of ents) if (e.isDirectory() && !e.name.startsWith(".")) { const lx = path.join(r, e.name, LIXEIRA); if (fs.existsSync(lx)) list.push(lx); }
    }
    lixeirasAchadas = { t: Date.now(), list };
  }
  const todas = [...raizes.map((r) => path.join(r, LIXEIRA)), ...(CONFIG.lixeiras || []), ...lixeirasAchadas.list,
    ...[...(CONFIG.avulsos || []), ...(CONFIG.avulsosDesign || [])].map((a) => path.join(path.dirname(casaDoProjeto(path.resolve(a))), LIXEIRA))];
  return [...new Map(todas.map((p) => [path.resolve(p).toLowerCase(), path.resolve(p)])).values()].filter((p) => path.basename(p) === LIXEIRA && fs.existsSync(p));
}
// lugar para onde o item volta; rascunho de board volta para os rascunhos deste programa (mesmo que o EditClau tenha mudado de pasta)
const origemNaLixeira = (lx, nome, i) => {
  const o = i?.origem || path.join(path.dirname(lx), nome.replace(/ \(\d{8}-\d{4}(-\d+)?\)$/, ""));
  return path.basename(path.dirname(o)) === ".rascunhos-design" ? path.join(DESIGN_RASCUNHOS, path.basename(o)) : o;
};
// lado do item: o gravado ao mover; itens antigos pelo conteúdo (board = tem BOARD.json e não é projeto de vídeo)
const ladoNaLixeira = (dir, i) => i?.lado || (ehProjetoDesign(dir) && !fs.existsSync(path.join(dir, "index.html")) ? "design" : "video");
// itens das lixeiras de todas as pastas de projetos
function listarLixeira() {
  const out = [];
  for (const lx of pastasLixeira()) {
    const ind = readJson(lixeiraIndice(lx), {});
    let ents = []; try { ents = fs.readdirSync(lx, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) if (e.isDirectory()) {
      const i = ind[e.name] || {}, dir = path.join(lx, e.name), origem = origemNaLixeira(lx, e.name, i);
      out.push({ dir, nome: e.name, titulo: e.name.replace(/ \(\d{8}-\d{4}(-\d+)?\)$/, ""), origem, rascunho: ehRascunho(origem), lado: ladoNaLixeira(dir, i), em: i.em || null, ocupado: fs.existsSync(origem) });
    }
  }
  return out.sort((a, b) => String(b.em).localeCompare(String(a.em)));
}
async function restaurarDaLixeira(dir) {
  const lx = path.dirname(path.resolve(dir));
  if (!pastasLixeira().some((p) => mesmo(p, lx))) throw Object.assign(new Error("não está na lixeira do EditClau"), { code: 403 });
  const ind = readJson(lixeiraIndice(lx), {}), nome = path.basename(dir);
  const lado = ladoNaLixeira(dir, ind[nome]), origem = origemNaLixeira(lx, nome, ind[nome]);
  if (fs.existsSync(origem)) throw Object.assign(new Error("já existe uma pasta com esse nome no lugar original"), { code: 409 });
  fs.mkdirSync(path.dirname(origem), { recursive: true });
  try { await fs.promises.rename(dir, origem); }
  catch (e) { if (e.code !== "EXDEV") throw e; await fs.promises.cp(dir, origem, { recursive: true }); await fs.promises.rm(dir, { recursive: true, force: true }); }
  delete ind[nome]; fs.writeFileSync(lixeiraIndice(lx), JSON.stringify(ind, null, 2), "utf8");
  // volta a aparecer na lista: fora das pastas monitoradas entra como avulso, e deixa de estar oculto
  if (lado === "design") {
    CONFIG.ocultosDesign = (CONFIG.ocultosDesign || []).filter((o) => !mesmo(o, origem));
    if (!dentroDasRaizesDesign(origem)) CONFIG.avulsosDesign = [...(CONFIG.avulsosDesign || []), origem];
  } else {
    CONFIG.ocultos = (CONFIG.ocultos || []).filter((o) => !mesmo(o, origem));
    if (!dentroDasRaizes(origem)) CONFIG.avulsos = [...(CONFIG.avulsos || []), origem];
  }
  salvarConfig();
  return origem;
}

// Esvaziar (07/12/2026): apaga de vez só os itens pedidos, e só os que estão mesmo numa lixeira do EditClau. Pasta que veio de um
// lugar protegido (ex.: um Downloads movido por engano) nunca é apagada: o caminho é restaurar.
const apagavelDaLixeira = (item) => !pastaProtegida(item.origem);
async function esvaziarLixeira(dirs) {
  const itens = listarLixeira().filter((i) => (dirs || []).some((d) => mesmo(d, i.dir)));
  let apagados = 0; const falhas = [];
  for (const i of itens) {
    if (!apagavelDaLixeira(i)) { falhas.push(`${i.titulo}: veio de uma pasta protegida, restaure`); continue; }
    await fecharArquivosDe(i.dir);
    try { await fs.promises.rm(i.dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 300 }); }
    catch (e) { falhas.push(`${i.titulo}: algum arquivo está aberto (${e.code})`); continue; }
    const lx = path.dirname(i.dir), ind = readJson(lixeiraIndice(lx), {});
    delete ind[i.nome]; fs.writeFileSync(lixeiraIndice(lx), JSON.stringify(ind, null, 2), "utf8");
    apagados++;
  }
  return { apagados, falhas };
}

// "Escolher pasta/arquivo": navegador de pastas na própria página (a janela do Windows exigiria PowerShell)
const NAV_EXT = { video: [".mp4", ".mov", ".webm", ".m4v", ".mkv", ".avi", ".mxf", ".mts", ".m2ts", ".wmv", ".flv", ".mpg", ".mpeg", ".3gp", ".ogv"], zip: [".zip"], pasta: [] };
NAV_EXT.audio = [".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac", ".aif", ".aiff", ".opus", ".wma", ".amr", ".ac3", ".caf", ".aifc", ".mka"]; // trilha do vídeo (etapa Áudio da montagem)
NAV_EXT.midia = [...NAV_EXT.video, ".mp3", ".wav", ".m4a", ".aac", ".png", ".jpg", ".jpeg", ".webp"]; // referência de um trecho isolado
// tudo assíncrono e com prazo: disco de rede desconectado não pode travar o servidor
const comPrazo = (p, ms, def) => Promise.race([p, new Promise((r) => setTimeout(() => r(def), ms))]);
const existe = (p, ms = 1500) => comPrazo(fs.promises.access(p).then(() => true, () => false), ms, false);
async function navegar(dir, tipo) {
  const exts = NAV_EXT[tipo] || [];
  const home = os.homedir();
  const cands = [...CONFIG.roots.map((r) => [rootLabel(r), rootPath(r)]),
    ...[["Área de Trabalho", "Desktop"], ["Documentos", "Documents"], ["Downloads", "Downloads"], ["Vídeos", "Videos"]].map(([l, d]) => [l, path.join(home, d)]),
    ..."CDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((l) => [`Disco ${l}:`, `${l}:\\`])];
  const ok = await Promise.all(cands.map(([, p]) => existe(p)));
  const atalhos = [];
  cands.forEach(([label, p], i) => { if (ok[i] && !atalhos.some((a) => mesmo(a.path, p))) atalhos.push({ label, path: path.resolve(p) }); });
  if (!dir) return { dir: null, pai: null, itens: [], atalhos };
  dir = path.resolve(dir);
  const ents = await comPrazo(fs.promises.readdir(dir, { withFileTypes: true }).catch(() => null), 8000, null);
  if (!ents) throw Object.assign(new Error("não consegui abrir essa pasta"), { code: 400 });
  const itens = [];
  for (const e of ents) {
    if (e.name.startsWith(".") || e.name.startsWith("$") || /^(desktop\.ini|thumbs\.db|ntuser\..*)$/i.test(e.name)) continue;
    const full = path.join(dir, e.name);
    let pasta = e.isDirectory();
    if (e.isSymbolicLink()) { try { pasta = (await fs.promises.stat(full)).isDirectory(); } catch { continue; } }
    if (pasta) itens.push({ nome: e.name, path: full, pasta: true });
    else if (exts.includes(path.extname(e.name).toLowerCase())) { let tam = 0; try { tam = (await fs.promises.stat(full)).size; } catch {} itens.push({ nome: e.name, path: full, pasta: false, tam }); }
  }
  itens.sort((a, b) => (b.pasta - a.pasta) || a.nome.localeCompare(b.nome, "pt", { numeric: true }));
  const pai = path.dirname(dir);
  return { dir, pai: mesmo(pai, dir) ? null : pai, itens, atalhos };
}

// ---------------------------------------------------------------- exportar / importar a configuração (levar para outro PC)
// Caminhos dentro da pasta do usuário viram "~/…" no arquivo e voltam para a pasta do usuário do outro PC.
// O mesmo arquivo serve para a instalação nova: o Prompt B do kit lê e aplica (ver INSTALAR.md).
const HOME = TESTES ? path.join(__dirname, "perfil-testes") : os.homedir();
// ferramentas portáteis (15/11/2026): o instalador põe Node, FFmpeg, Git e Python sem instalar nada (sem administrador,
// nos PCs da empresa com antivírus) em %LOCALAPPDATA%\EditClau\ferramentas. O servidor as põe na frente do PATH dele,
// para o npx, o ffmpeg e o Claude aberto por aqui acharem (só leitura de pasta; nada é executado).
const FERR = path.join(process.env.LOCALAPPDATA || path.join(HOME, "AppData", "Local"), "EditClau", "ferramentas");
const PASTAS_FERR = ["node", "ffmpeg", path.join("git", "cmd"), path.join("git", "bin"), "python", path.join("python", "Scripts")].map((p) => path.join(FERR, p));
{ const tem = PASTAS_FERR.filter((p) => fs.existsSync(p)), atual = String(process.env.PATH || "").split(path.delimiter);
  const novas = tem.filter((p) => !atual.some((a) => a && path.resolve(a).toLowerCase() === p.toLowerCase()));
  if (novas.length) process.env.PATH = [...novas, ...atual].join(path.delimiter); }
const paraPortatil =(p) => { const r = path.resolve(String(p || "")); return dentro(r, HOME) ? ("~/" + path.relative(HOME, r).replace(/\\/g, "/")).replace(/\/$/, "") : r.replace(/\\/g, "/"); };
const doPortatil = (p) => (String(p || "").startsWith("~") ? path.join(HOME, String(p).slice(1)) : String(p || "")).replace(/\\/g, "/");
const raizesPortateis = (lista) => (lista || []).map((r) => ({ label: rootLabel(r), path: paraPortatil(rootPath(r)) }));
// Junto vão as regras do Claude (~/.claude/CLAUDE.md) e o banco visual inteiro (fichas, catálogo, prévias), em base64.
// Nos arquivos de texto, a pasta do usuário vira {{HOME/}} ou {{HOME-WIN}} (com \) e volta como a pasta do usuário do outro PC.
const CLAUDE_MD = path.join(HOME, ".claude", "CLAUDE.md");
const pastaBanco = () => CONFIG.banco || path.join(HOME, ".claude", "skills", "banco-visual");
const TEXTO = /\.(md|js|json|sh|txt|tsv|html|css|py)$/i;
const homeBarra = HOME.split(path.sep).join("/"), homeContra = homeBarra.split("/").join("\\");
const trocaTodos = (t, de, para) => t.split(de).join(para);
const lerPortatil = (f) => {
  const buf = fs.readFileSync(f);
  if (!TEXTO.test(f)) return buf.toString("base64");
  let t = buf.toString("utf8");
  for (const [de, para] of [[homeBarra, "{{HOME/}}"], [homeContra, "{{HOME-WIN}}"], [homeBarra.replace(/ /g, "%20"), "{{HOME%/}}"]]) t = trocaTodos(t, de, para);
  return Buffer.from(t, "utf8").toString("base64");
};
const gravarPortatil = (f, b64) => {
  let buf = Buffer.from(b64, "base64");
  if (TEXTO.test(f)) buf = Buffer.from(trocaTodos(trocaTodos(trocaTodos(buf.toString("utf8"), "{{HOME/}}", homeBarra), "{{HOME-WIN}}", homeContra), "{{HOME%/}}", homeBarra.replace(/ /g, "%20")), "utf8");
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf);
};
// lista os arquivos da pasta do banco visual; sem a pasta (PC novo, banco apagado), vazio em vez de erro
// projetos de teste do recadastro (recadastros/_testes/) são descartáveis: ficam fora do perfil exportado e da comparação
const listarBanco = (banco) => (fs.existsSync(banco) ? listarArquivos(banco).filter((r) => !/(^|[\\/])_testes[\\/]/.test(r)) : []);
const listarArquivos = (dir, base = dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) listarArquivos(full, base, out); else if (e.isFile()) out.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return out;
};
// ---------------------------------------------------------------- equipe × pessoal (vários editores)
// Programa (igual para todos, vai no GitHub e no instalador): código, regras/ e as seções "## EditClau: …" do CLAUDE.md.
// Pessoal (só entre os PCs do mesmo editor): a seção "## Editor deste PC: <nome>" do CLAUDE.md, a skill
// editor-<nome>, o banco visual (com as marcas), o banco de Marcas, pessoal/, pastas, nomes, receitas e favoritos.
const slug = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const editorAtual = () => { const nome = String(CONFIG.editor?.nome || "").trim(); return { nome, skill: CONFIG.editor?.skill || (nome ? "editor-" + slug(nome) : "") }; };
const mesmoEditor = (a, b) => !!a && !!b && slug(a) === slug(b);
const pastaSkill = (nome) => path.join(HOME, ".claude", "skills", nome);
const BANCO_PESSOAL = new Set(["preferencias.md"]); // arquivo antigo de preferências de um editor
// CLAUDE.md em seções "## …": "EditClau: …" = equipe; "Editor deste PC…" = pessoal; as demais são do usuário e ficam onde estão
const secoesMd = (t) => String(t || "").replace(/\r\n/g, "\n").split(/\n(?=## )/).map((p) => ({ titulo: (p.match(/^## (.*)/) || [])[1] || "", texto: p.replace(/\s+$/, "") })).filter((s) => s.texto.trim());
const ehEquipe = (s) => /^EditClau:/i.test(s.titulo), ehPessoal = (s) => /^Editor deste PC/i.test(s.titulo);
const lerClaudeMd = () => (fs.existsSync(CLAUDE_MD) ? fs.readFileSync(CLAUDE_MD, "utf8") : "");
// no arquivo, a pasta do EditClau vira {{EDITCLAU}} e a do usuário {{HOME/}}: voltam como as do PC que importa
const appBarra = APP.split(path.sep).join("/");
const textoPortatil = (t) => [[appBarra, "{{EDITCLAU}}"], [appBarra.split("/").join("\\"), "{{EDITCLAU}}"], [homeBarra, "{{HOME/}}"], [homeContra, "{{HOME-WIN}}"]].reduce((s, [de, para]) => trocaTodos(s, de, para), t);
const textoLocal = (t) => [["{{EDITCLAU}}", appBarra], ["{{HOME/}}", homeBarra], ["{{HOME-WIN}}", homeContra], ["{{HOME%/}}", homeBarra.replace(/ /g, "%20")]].reduce((s, [de, para]) => trocaTodos(s, de, para), t);
function exportarRegras(escopo) {
  const sel = secoesMd(lerClaudeMd()).filter(escopo === "perfil" ? ehPessoal : ehEquipe);
  return sel.length ? textoPortatil(sel.map((s) => s.texto).join("\n\n") + "\n") : null;
}
// CLAUDE.md depois de importar: seções da equipe vindas do arquivo; a seção pessoal vem do arquivo só num perfil do
// mesmo editor (senão fica a daqui); o resto do arquivo daqui (notas do usuário) continua como está
function montarClaudeMd(vindo, levarPessoal) {
  const local = secoesMd(lerClaudeMd()), chegou = secoesMd(vindo);
  const equipe = chegou.filter(ehEquipe).length ? chegou.filter(ehEquipe) : local.filter(ehEquipe);
  const pessoal = levarPessoal && chegou.some(ehPessoal) ? chegou.filter(ehPessoal) : local.filter(ehPessoal);
  const outras = local.filter((s) => !ehEquipe(s) && !ehPessoal(s));
  return [...outras.filter((s) => !s.titulo), ...equipe, ...outras.filter((s) => s.titulo), ...pessoal].map((s) => s.texto).join("\n\n") + "\n";
}
// texto das regras que veio no arquivo (v3: claude.regras portátil; v2: claude.claudeMd em base64 com o arquivo inteiro)
const regrasDoArquivo = (cl) => (cl?.regras != null ? textoLocal(cl.regras) : cl?.claudeMd != null ? textoLocal(Buffer.from(cl.claudeMd, "base64").toString("utf8")) : null);
// skill pessoal nova: esqueleto que aprende com as revisões do editor
function esqueletoSkill(nome, skill) {
  return `---\nname: ${skill}\ndescription: O critério de edição de ${nome} — o "segundo cérebro" dele(a). Ler ANTES de montar, revisar ou exportar qualquer vídeo de ${nome}, junto com o banco-visual. Ao aplicar uma rodada de revisão, registrar aqui as lições novas.\n---\n\n# Editor ${nome} — critério de edição\n\nVocê edita **como ${nome} editaria**. Esta skill é **pessoal**: vale só nos PCs de ${nome} e nunca vai no programa padrão (só no "Meu perfil"). Regras da equipe ficam no CLAUDE.md (seções "EditClau") e no banco visual (\`clientes.md\`, \`fichas/acabamento.md\`).\n\n## Quem manda quando há conflito\n\n1. Regras da equipe (CLAUDE.md e \`acabamento.md\`).\n2. Marca e briefing do cliente (\`banco-visual/clientes.md\`) e o que a Montagem pede.\n3. Este critério (o gosto de ${nome}: o *como*).\n4. Outras skills e fichas genéricas.\n\n## Como trabalha\n\n- *(preencher: formatos que mais entrega, programa onde finaliza, o que espera receber)*\n\n## Gosto\n\n- *(vazio: cresce com as lições abaixo)*\n\n## Projetos pessoais\n\n- *(projetos de ${nome} que não são da empresa ficam só aqui)*\n\n## Lições novas (o cérebro aprende)\n\nAo aplicar uma rodada do \`REVISAO.json\`, se uma nota trouxer um gosto que não está aqui, anote abaixo com data, projeto e rodada. Se a mesma lição aparecer de novo (ou ${nome} disser "em todos os vídeos"), suba para a seção certa acima. Regra de cliente da empresa não entra aqui: vai para \`banco-visual/clientes.md\`.\n\n- *(vazio)*\n`;
}
// Modelo do perfil (21/11/2026): a skill pessoal de um editor novo nasce de modelos/editor-perfil/ (SKILL.md com autorrevisão e
// aprendizado, licoes-indice.md vazio, exemplos/), que viaja no pacote. Sem o modelo, cai no esqueleto antigo. Só fs (antivírus).
const MODELO_PERFIL = path.join(APP, "modelos", "editor-perfil");
function criarSkillDoModelo(nome, skill) {
  const dest = pastaSkill(skill); fs.mkdirSync(dest, { recursive: true });
  const modelo = path.join(MODELO_PERFIL, "SKILL.md");
  if (!fs.existsSync(modelo)) { fs.writeFileSync(path.join(dest, "SKILL.md"), esqueletoSkill(nome, skill), "utf8"); return; }
  const hoje = new Date().toLocaleDateString("pt-BR");
  const txt = fs.readFileSync(modelo, "utf8").replace(/\{\{skill\}\}/g, skill).replace(/\{\{nome\}\}/g, nome).replace(/\{\{data\}\}/g, hoje);
  fs.writeFileSync(path.join(dest, "SKILL.md"), txt, "utf8");
}
// acrescenta à skill pessoal o que falta do modelo (índice de lições, pasta de exemplos), sem tocar no que já existe.
// Roda ao definir o editor e ao ligar o servidor, para editores que já tinham skill antes do modelo.
function completarSkillPessoal(skill) {
  if (!skill || !fs.existsSync(MODELO_PERFIL) || !fs.existsSync(path.join(pastaSkill(skill), "SKILL.md"))) return;
  for (const rel of listarArquivos(MODELO_PERFIL)) {
    if (rel === "SKILL.md") continue;
    const f = path.join(pastaSkill(skill), rel);
    if (fs.existsSync(f)) continue;
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.copyFileSync(path.join(MODELO_PERFIL, rel), f);
  }
}
// Uma skill pessoal só por PC (20/11/2026): trocar o nome do editor RENOMEIA a skill que já existe (ou, se a do nome novo já
// existir, mescla nela) em vez de criar outra ao lado. O que sobrar da antiga vai para ~/.claude/skills-arquivadas/ (fora das
// skills, para o Claude não ler as duas), nunca é apagado.
function juntarSkillPessoal(antiga, nova, nome) {
  const dA = pastaSkill(antiga), dN = pastaSkill(nova);
  if (!antiga || antiga === nova || !fs.existsSync(path.join(dA, "SKILL.md"))) return null;
  const ajustaCabecalho = (txt) => txt.replace(/^(name:\s*).*$/m, "$1" + nova).replace(/^(# Editor ).*( — critério de edição)/m, "$1" + nome + "$2");
  let acao = "renomeada";
  if (!fs.existsSync(dN)) {
    fs.renameSync(dA, dN);
    const f = path.join(dN, "SKILL.md"); fs.writeFileSync(f, ajustaCabecalho(fs.readFileSync(f, "utf8")), "utf8");
    return { de: antiga, para: nova, acao };
  }
  // a do nome novo já existe: traz o que falta da antiga (arquivos, e as lições que a nova ainda não tem) e arquiva a antiga
  acao = "mesclada";
  const fN = path.join(dN, "SKILL.md"); let txtN = fs.readFileSync(fN, "utf8");
  const licoes = (t) => (t.match(/^- \*\*\d{2}\/\d{2}\/\d{4}[^\n]*/gm) || []);
  const jaTem = new Set(licoes(txtN).map((l) => l.slice(0, 160)));
  const faltam = licoes(fs.readFileSync(path.join(dA, "SKILL.md"), "utf8")).filter((l) => !jaTem.has(l.slice(0, 160)));
  if (faltam.length) txtN = txtN.replace(/\s*$/, "") + "\n" + faltam.join("\n") + "\n";
  fs.writeFileSync(fN, ajustaCabecalho(txtN), "utf8");
  const walk = (base, rel) => { for (const e of fs.readdirSync(path.join(base, rel), { withFileTypes: true })) { const r = path.join(rel, e.name); if (e.isDirectory()) walk(base, r); else if (r !== "SKILL.md" && !fs.existsSync(path.join(dN, r))) { fs.mkdirSync(path.dirname(path.join(dN, r)), { recursive: true }); fs.copyFileSync(path.join(base, r), path.join(dN, r)); } } };
  walk(dA, "");
  const arq = path.join(HOME, ".claude", "skills-arquivadas"); fs.mkdirSync(arq, { recursive: true });
  fs.renameSync(dA, path.join(arq, antiga + "-" + new Date().toISOString().replace(/[:.]/g, "-")));
  return { de: antiga, para: nova, acao, licoesTrazidas: faltam.length };
}
// define o editor deste PC: grava no config, garante a seção pessoal do CLAUDE.md e a skill (renomeia/mescla a que já existe; cria o esqueleto só se não houver nenhuma)
function definirEditor(nome) {
  nome = String(nome || "").trim(); if (!nome) throw Object.assign(new Error("diga o nome do editor"), { code: 400 });
  let skill = "editor-" + slug(nome); const antiga = CONFIG.editor?.skill;
  if (skill === "editor-base") skill = "editor-base-pessoal"; // "editor-base" é a skill da equipe (ofício de fábrica)
  let juncao = null; try { juncao = juntarSkillPessoal(antiga, skill, nome); } catch (e) { console.error("skill pessoal:", e.message); }
  CONFIG.editor = { nome, skill }; salvarConfig();
  let criouSkill = false;
  if (!fs.existsSync(path.join(pastaSkill(skill), "SKILL.md"))) { criarSkillDoModelo(nome, skill); criouSkill = true; }
  completarSkillPessoal(skill);
  const s = secoesMd(lerClaudeMd()), p = s.find(ehPessoal);
  const cab = `## Editor deste PC: ${nome}\n\nSeção **pessoal**: vale só nos PCs de ${nome} e nunca vai no programa padrão (só no "Meu perfil").\n\n- Skill pessoal: \`${skill}\` (o critério, o gosto e as lições de ${nome}). É nela que entram as lições novas das revisões.`;
  if (!p) s.push({ titulo: "Editor deste PC: " + nome, texto: cab });
  else if (!mesmoEditor(p.titulo.replace(/^Editor deste PC:?\s*/i, ""), nome)) Object.assign(p, { titulo: "Editor deste PC: " + nome, texto: cab });
  fs.mkdirSync(path.dirname(CLAUDE_MD), { recursive: true });
  fs.writeFileSync(CLAUDE_MD, s.map((x) => x.texto).join("\n\n") + "\n", "utf8");
  return { nome, skill, criouSkill, juncao };
}
// Vídeos pesados do banco visual (referências inteiras em novos/, 11/11/2026): viajam numa cópia leve (960 px, H.264 CRF 30),
// com o mesmo nome. Sem isso o arquivo de configuração passava do limite de texto do Node (~512 MB) e a exportação travava.
// As cópias ficam em .leve-banco/ do EditClau (fora do pacote) e só são refeitas quando o vídeo muda.
const LEVE_DIR = path.join(APP, ".leve-banco"), LEVE_MIN = 25 * 1048576, VIDEO_BANCO = /\.(mp4|mov|m4v|webm|mkv)$/i;
const leveDe = (rel, st) => path.join(LEVE_DIR, rel.replace(/[\/:]/g, "__") + "-" + Math.round(st.mtimeMs) + "-" + st.size + ".mp4");
let levesRodando = null;
function prepararLeves() {
  if (levesRodando) return levesRodando;
  levesRodando = (async () => {
    const banco = pastaBanco();
    for (const rel of listarBanco(banco)) {
      if (!VIDEO_BANCO.test(rel)) continue;
      let st; try { st = fs.statSync(path.join(banco, rel)); } catch { continue; }
      if (st.size < LEVE_MIN) continue;
      const out = leveDe(rel, st); if (fs.existsSync(out)) continue;
      fs.mkdirSync(LEVE_DIR, { recursive: true });
      const tmp = out + ".parcial";
      await new Promise((ok) => execFile("ffmpeg", ["-v", "error", "-y", "-i", path.join(banco, rel), "-vf", "scale='min(960,iw)':-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", "-f", "mp4", tmp], { windowsHide: true }, (e) => {
        try { if (e) fs.rmSync(tmp, { force: true }); else fs.renameSync(tmp, out); } catch {}
        ok();
      }));
    }
    // apaga cópias leves de vídeos que mudaram ou saíram do banco
    try { const vivas = new Set(listarBanco(banco).filter((r) => VIDEO_BANCO.test(r)).map((r) => { try { return path.basename(leveDe(r, fs.statSync(path.join(banco, r)))); } catch { return ""; } }));
      for (const f of fs.readdirSync(LEVE_DIR)) if (!vivas.has(f)) fs.rmSync(path.join(LEVE_DIR, f), { force: true }); } catch {}
  })().finally(() => { levesRodando = null; });
  return levesRodando;
}
function arquivoDoBanco(banco, rel, fora) {
  const f = path.join(banco, rel);
  if (VIDEO_BANCO.test(rel)) { const st = fs.statSync(f); if (st.size >= LEVE_MIN) { const l = leveDe(rel, st); if (fs.existsSync(l)) return fs.readFileSync(l).toString("base64"); fora.push(rel); return null; } }
  return lerPortatil(f);
}
function exportarClaude(escopo, leva = () => true) {
  const banco = pastaBanco(), arquivos = {}, skills = {}, fora = [];
  for (const rel of listarBanco(banco)) {
    if (escopo !== "perfil" || !leva("banco")) break; // o banco visual e as marcas são do perfil do editor: o programa limpo não leva
    try { const v = arquivoDoBanco(banco, rel, fora); if (v != null) arquivos[rel] = v; } catch { fora.push(rel); }
  }
  const ed = editorAtual();
  if (escopo === "perfil" && leva("estilo") && ed.skill && fs.existsSync(pastaSkill(ed.skill))) {
    skills[ed.skill] = {}; for (const rel of listarArquivos(pastaSkill(ed.skill))) skills[ed.skill][rel] = lerPortatil(path.join(pastaSkill(ed.skill), rel));
  }
  const datas = {};
  for (const rel of Object.keys(arquivos)) datas["banco/" + rel] = dataDe(path.join(banco, rel));
  for (const [nome, arqs] of Object.entries(skills)) for (const rel of Object.keys(arqs)) datas["skills/" + nome + "/" + rel] = dataDe(path.join(pastaSkill(nome), rel));
  return { regras: leva("estilo") ? exportarRegras(escopo) : null, banco: arquivos, skills, ...(escopo === "perfil" ? { datas } : {}), ...(fora.length ? { bancoFora: fora } : {}) };
}
const dataDe = (f) => { try { return Math.round(fs.statSync(f).mtimeMs); } catch { return 0; } };
// O programa (código do EditClau) também vai no arquivo: assim uma mudança no código chega ao outro PC pelo
// mesmo botão, sem gerar kit. Vão os arquivos da pasta do EditClau como estão (sem trocar caminhos), menos os
// que são de cada máquina. Ao importar, os arquivos que mudam são guardados em backups/app-<data>/ e o
// servidor se reinicia sozinho (node abre uma cópia nova de si: nada de cmd/wscript/PowerShell, ver antivírus).
const LOCAIS = new Set(["editclau.config.json", "manual.md", "banco-audio.json", "banco-encerramentos.json", "banco-marcas.json", "cores-projetos.json", "receitas.json", "editclau.log", "editclau-erros.log", "editclau-vigia.log", "atualizacoes.json", "atualizacoes-locais.json","package-lock.json", "editclau-versao.json", "meus-assets.json", "editclau-servidor.exe", "editclau-servidor.falhou"]);
// os únicos arquivos com "." que são do programa (os mesmos que o GitHub leva); qualquer outro oculto é do PC
const OCULTOS_DO_PROGRAMA = new Set([".claude/CLAUDE.md", ".gitattributes", ".gitignore"]);
const ehDoPrograma = (rel) => OCULTOS_DO_PROGRAMA.has(rel) || !LOCAIS.has(rel.toLowerCase()) && !/\.bak-/i.test(rel) && !/^(backups|pessoal|perfil-testes)\/|(^|\/)node_modules\//i.test(rel) && !/(^|\/)\./.test(rel);
const arquivosDoPrograma = () => listarArquivos(APP).filter(ehDoPrograma);
// trava de segurança: código que abre PowerShell & cia. derruba o servidor nos PCs com antivírus corporativo
const PROIBIDO = /\b(?:spawn|spawnSync|exec|execSync|execFile|execFileSync)\s*\(\s*["'`](?:powershell|pwsh|rundll32|mshta|cscript|regsvr32|reg|certutil|bitsadmin)(?:\.exe)?["'`]/i;
// Arquivos do perfil que moram na pasta do EditClau mas são do editor (nunca vão no GitHub nem no programa limpo):
// extensões pessoais (pessoal/) e o banco de Marcas e de encerramentos. Vão só no "Meu perfil".
const PERFIL_ARQS = ["banco-marcas.json", "banco-encerramentos.json"], PERFIL_DIRS = ["pessoal", ".marcas-arquivos"];
function exportarArquivosPerfil() {
  const out = {};
  for (const rel of PERFIL_ARQS) { const f = path.join(APP, rel); if (fs.existsSync(f)) out[rel] = fs.readFileSync(f).toString("base64"); }
  for (const dir of PERFIL_DIRS) { const d = path.join(APP, dir); if (fs.existsSync(d)) for (const rel of listarArquivos(d)) out[dir + "/" + rel] = fs.readFileSync(path.join(d, rel)).toString("base64"); }
  return out;
}
function exportarCodigo() {
  const arquivos = {}; let maisNovo = 0;
  for (const rel of arquivosDoPrograma()) { const f = path.join(APP, rel); arquivos[rel] = fs.readFileSync(f).toString("base64"); maisNovo = Math.max(maisNovo, fs.statSync(f).mtimeMs); }
  return { alteradoEm: new Date(maisNovo).toISOString(), arquivos };
}
function compararCodigo(c) {
  if (!c?.arquivos) return null;
  const aqui = arquivosDoPrograma(), res = { novos: [], mudam: [], soAqui: [], total: Object.keys(c.arquivos).length, alteradoEm: c.alteradoEm, maisNovoAqui: false, bloqueado: null };
  let maisNovoAqui = 0;
  for (const [rel, b64] of Object.entries(c.arquivos)) {
    if (LOCAIS.has(rel.toLowerCase()) || !safeJoin(APP, rel)) continue;
    if (!aqui.includes(rel)) res.novos.push(rel);
    else if (fs.readFileSync(path.join(APP, rel)).toString("base64") !== b64) { res.mudam.push(rel); maisNovoAqui = Math.max(maisNovoAqui, fs.statSync(path.join(APP, rel)).mtimeMs); }
    if (/\.js$/i.test(rel) && PROIBIDO.test(Buffer.from(b64, "base64").toString("utf8"))) res.bloqueado = rel;
  }
  res.soAqui = aqui.filter((rel) => !(rel in c.arquivos));
  // algum arquivo daqui que muda foi alterado depois do programa do arquivo: atualizar pode desfazer essa mudança
  res.maisNovoAqui = !!c.alteradoEm && maisNovoAqui > Date.parse(c.alteradoEm) + 60000;
  return res;
}
function aplicarCodigo(c, carimbo) {
  const cmp = compararCodigo(c);
  if (!cmp || cmp.bloqueado) throw Object.assign(new Error(`o programa do arquivo abre PowerShell ou parecido (${cmp?.bloqueado}); o antivírus derrubaria o EditClau. Programa não atualizado.`), { code: 400 });
  const trocar = [...cmp.novos, ...cmp.mudam];
  if (!trocar.length) return null;
  const bak = path.join(APP, "backups", "app-" + carimbo);
  for (const rel of cmp.mudam) { const de = path.join(APP, rel), para = path.join(bak, rel); fs.mkdirSync(path.dirname(para), { recursive: true }); fs.copyFileSync(de, para); }
  for (const rel of trocar) { const f = safeJoin(APP, rel); if (!f) continue; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(c.arquivos[rel], "base64")); }
  return { backup: cmp.mudam.length ? bak : null, arquivos: trocar };
}
// reinicia o servidor para carregar o programa novo: abre "node server.js" escondido (o mesmo comando que o
// Parar EditClau.vbs procura) e sai; a cópia nova espera a porta liberar (ver ouvir() no fim do arquivo)
function reiniciarServidor() {
  let saida = "ignore";
  try { const fd = fs.openSync(path.join(APP, "editclau.log"), "a"); saida = fd; } catch {}
  spawn(process.execPath, [path.join(APP, "server.js")], { cwd: APP, detached: true, windowsHide: true, stdio: ["ignore", saida, saida] }).unref();
  console.log("EditClau: reiniciando para carregar o programa importado");
  setTimeout(() => process.exit(0), 300);
}

// ---------------------------------------------------------------- atualizar pelo GitHub (30/11/2026)
// O programa padrão mora num repositório público (CONFIG.repositorio, "dono/nome"; quem instala pelo GitHub já grava).
// Atualizar = baixar o zip do commit mais novo (github.js) e aplicar como um "programa limpo" importado: mesma regra do
// Importar (LOCAIS e pessoal/ nunca mudam, cópia do que muda em backups/app-<data>, trava do antivírus, reinício).
// As seções "EditClau: …" do CLAUDE.md vêm em modelos/claude-equipe.md. A versão aplicada fica em editclau-versao.json.
const github = require("./github");
const atualizacaoCore = require("./atualizacao-core");
const perfilCore = require("./perfil-core");
const VERSAO_FILE = path.join(APP, "editclau-versao.json");
const versaoLocal = () => readJson(VERSAO_FILE, null);
const repoAtual = () => github.repoDe(CONFIG.repositorio || "") || "";
const REGRAS_GITHUB = path.join("modelos", "claude-equipe.md");
const atu = { estado: "parado", etapa: "", pct: 0, erro: null, resultado: null, verif: null, verifEm: 0 };
const estadoAtu = () => ({ estado: atu.estado, etapa: atu.etapa, pct: atu.pct, erro: atu.erro, resultado: atu.resultado });
async function verificarAtualizacao(forcar) {
  const repo = repoAtual(); if (!repo) return { semRepo: true, local: versaoLocal() };
  if (!forcar && atu.verif && atu.verif.repo === repo && Date.now() - atu.verifEm < 5 * 60000) return atu.verif;
  // GitHub já disse "limite de consultas": não insiste até a hora liberada (cada tentativa nova só atrasa o desbloqueio)
  if (atu.bloqueioAte && Date.now() < atu.bloqueioAte) throw new Error(`o GitHub limitou as consultas deste PC; libera por volta de ${new Date(atu.bloqueioAte).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`);
  const v = versaoLocal(); let r;
  try { r = await github.verificar(repo, v?.repo === repo ? v.sha : null, RAMO); }
  catch (e) { if (e.limite) atu.bloqueioAte = e.reset || Date.now() + 60 * 60000; throw e; }
  atu.bloqueioAte = 0;
  // acabou de publicar daqui: o GitHub ainda responde a versão anterior por alguns minutos (cache); a daqui é a mais nova
  if (!r.atual && v?.repo === repo && v.data && r.data && Date.parse(v.data) >= Date.parse(r.data)) Object.assign(r, { atual: true, novidades: [] });
  r.local = v; atu.verif = r; atu.verifEm = Date.now(); return r;
}
// banco visual de um editor novo: sem banco neste PC, nasce do modelo vazio (como usar, scripts; nenhuma ficha nem marca)
const MODELO_BANCO = path.join(APP, "modelos", "banco-visual");
function garantirBancoBase() {
  const b = pastaBanco();
  if (fs.existsSync(path.join(b, "SKILL.md")) || !fs.existsSync(path.join(MODELO_BANCO, "SKILL.md"))) return false;
  fs.cpSync(MODELO_BANCO, b, { recursive: true, force: false }); return true;
}
try { garantirBancoBase(); } catch {}
const npmInstalar = () => new Promise((ok) => {
  const p = spawn(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", "npm install --no-audit --no-fund"], { cwd: APP, windowsHide: true, stdio: "ignore" });
  p.on("close", (c) => ok(c === 0)); p.on("error", () => ok(false));
});
// PC ligado ao GitHub (pasta com .git): o Atualizar trocava os arquivos e deixava o git na versão antiga, e tudo o que
// veio parecia "mudança daqui" (conflito ao publicar). Só move o histórico (reset --mixed): nenhum arquivo é tocado.
function alinharGit(sha) {
  const portatil = path.join(process.env.LOCALAPPDATA || path.join(HOME, "AppData", "Local"), "EditClau", "ferramentas", "git", "cmd");
  const env = fs.existsSync(path.join(portatil, "git.exe")) ? { ...process.env, PATH: portatil + path.delimiter + (process.env.PATH || process.env.Path || "") } : process.env;
  const git = (...a) => new Promise((ok) => execFile("git", a, { cwd: APP, env, windowsHide: true, timeout: 60000 }, (e) => ok(!e)));
  return git("fetch", "-q", "origin", "main").then((veio) => veio && git("reset", "-q", "--mixed", sha));
}
// manter: arquivos em que a versão daqui fica (já juntada à mão, pelo /atualizar-editclau)
async function atualizarDoGithub(confirmar, manter = []) {
  const passo = (etapa, pct) => Object.assign(atu, { etapa, pct });
  const mb = (n) => (n / 1048576).toFixed(1);
  try {
    if (Object.values(jobs).some((j) => j.state === "rodando")) throw new Error("tem um render ou exportação rodando; atualize quando terminar");
    passo("Conferindo a versão no GitHub", 2);
    const v = await verificarAtualizacao(true);
    if (v.semRepo) throw new Error("falta o link do repositório do GitHub");
    const tmp = path.join(os.tmpdir(), "editclau-atualizar");
    const raiz = await github.baixar(v.repo, v.sha, tmp, (fase, a, b) => {
      if (fase === "baixar") passo(`Baixando (${mb(a)}${b ? " de " + mb(b) : ""} MB)`, 3 + (b ? Math.round((11 * a) / b) : 5));
      else passo("Abrindo o pacote", 14 + Math.round(5 * (a.total ? a.feito / a.total : 0)));
    });
    passo("Comparando com o programa daqui", 20);
    const arquivos = {};
    for (const rel of listarArquivos(raiz)) if (ehDoPrograma(rel)) arquivos[rel] = fs.readFileSync(path.join(raiz, rel)).toString("base64");
    // três pontas (aqui, a versão que este PC tem e a nova): sem a base, vale a regra antiga pela data do arquivo
    let tres = null, sairam = { apagar: [], soAqui: [] };
    const doRepo = Object.keys(arquivos); // antes de tirar os mantidos
    if (v.local?.repo === v.repo && v.local.sha) {
      try {
        const arv = await github.pegar(`https://api.github.com/repos/${v.repo}/git/trees/${v.local.sha}?recursive=1`);
        if (!arv.truncated) {
          const base = new Map(arv.tree.filter((i) => i.type === "blob" && ehDoPrograma(i.path)).map((i) => [i.path, i.sha]));
          // PC que só recebe (sem .git): nos ocultos vale sempre o GitHub; ligado, as três pontas de sempre
          tres = atualizacaoCore.classificar(APP, arquivos, base, (rel) => !ligadoGit() && OCULTOS_DO_PROGRAMA.has(rel));
          if (doRepo.includes("server.js")) sairam = atualizacaoCore.removidos(APP, doRepo, base); // pacote incompleto não apaga nada
        }
      } catch {}
    }
    const mantidos = tres ? [...tres.soAqui, ...sairam.soAqui] : [];
    for (const rel of Array.isArray(manter) ? manter : []) if (rel in arquivos && !mantidos.includes(rel)) mantidos.push(rel);
    for (const rel of mantidos) delete arquivos[rel];
    const codigo = { alteradoEm: v.data, arquivos }, cmp = compararCodigo(codigo);
    if (cmp.bloqueado) throw new Error(`a versão do GitHub tem um comando que o antivírus barra (${cmp.bloqueado}); nada foi aplicado`);
    // programa daqui com mudanças mais novas que a versão do GitHub (PC onde se programa): só com confirmação
    const conflitos = tres ? tres.conflitos.filter((rel) => !mantidos.includes(rel)) : cmp.maisNovoAqui ? cmp.mudam : [];
    if (conflitos.length && !confirmar) return Object.assign(atu, { estado: "confirmar", etapa: "", pct: 0, resultado: { mudam: cmp.mudam, novos: cmp.novos, conflitos, mantidos, base: v.local?.sha || null, sha: v.sha } });
    // ferramentas que faltam neste PC, antes de trocar o programa (o reinício no fim mataria um download no meio)
    let ferr = null;
    if (fs.existsSync(path.join(raiz, "ferramentas.json")) && estadoFerramentas(raiz).some((i) => !i.tem))
      ferr = await baixarFerramentas(raiz, v.repo, (t, p) => passo("Ferramentas " + t, 20 + Math.round(p * 0.66)));
    const fr = path.join(raiz, REGRAS_GITHUB), regras = fs.existsSync(fr) ? fs.readFileSync(fr, "utf8") : null;
    passo("Aplicando", 88);
    const d = { tipo: "editclau-config", versao: 3, escopo: "equipe", exportadoEm: v.data, origem: { computador: "GitHub", usuario: v.repo }, codigo, ...(regras ? { claude: { regras, banco: {}, skills: {} } } : {}) };
    const r = importarConfig(d, true);
    // o que saiu do GitHub sai daqui também (com cópia), menos o que foi mexido neste PC
    const z = (n) => String(n).padStart(2, "0"), a = new Date();
    const bak = r.programa?.backup || path.join(APP, "backups", `app-${a.getFullYear()}${z(a.getMonth() + 1)}${z(a.getDate())}-${z(a.getHours())}${z(a.getMinutes())}${z(a.getSeconds())}`);
    const removidos = atualizacaoCore.apagar(APP, sairam.apagar.filter((rel) => !mantidos.includes(rel) && !(Array.isArray(manter) && manter.includes(rel))), bak);
    if (removidos.length) r.reiniciar = true;
    try { garantirBancoBase(); } catch {}
    if ((r.programa?.arquivos || []).includes("package.json") || !fs.existsSync(path.join(APP, "node_modules"))) { passo("Instalando os pacotes do programa", 94); await npmInstalar(); }
    fs.writeFileSync(VERSAO_FILE, JSON.stringify({ repo: v.repo, sha: v.sha, data: v.data, mensagem: v.mensagem, em: new Date().toISOString() }, null, 2));
    atu.verif = null;
    if (ligadoGit()) await alinharGit(v.sha);
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
    Object.assign(atu, { estado: r.reiniciar ? "reiniciando" : "pronto", etapa: "", pct: 100, resultado: { mantidos, removidos, arquivos: r.programa?.arquivos || [], backup: r.programa?.backup || (removidos.length ? bak : null), regras: regras ? r.claude?.claudeMd || null : null, ferramentas: ferr } });
    if (r.reiniciar) setTimeout(reiniciarServidor, 1500);
  } catch (e) { Object.assign(atu, { estado: "erro", erro: e.message, etapa: "", pct: 0 }); }
}
// Publicar no GitHub pelo botão (01/12/2026): roda o publicar.js (o mesmo que o Claude usa: gera os modelos, confere
// nomes/marcas/e-mails, traz o que só outro PC mudou, para em conflito, commit e push). Só num PC ligado (pasta com .git);
// "Ligar ao GitHub" roda o --ligar. Execução: o node deste processo e, dentro do publicar.js, o git (nenhum da lista proibida).
const pub = { estado: "parado", saida: "", erro: null, em: 0 };
const ligadoGit = () => fs.existsSync(path.join(APP, ".git"));
const gitStatus = () => new Promise((ok) => execFile("git", ["status", "--porcelain"], { cwd: APP, windowsHide: true, timeout: 20000 }, (e, out) => ok(e ? null : String(out || "").split("\n").filter(Boolean).length)));
// sugestão de mensagem: as anotações das mexidas feitas aqui desde o último envio/atualização
function mensagemSugerida() {
  const desde = Date.parse(versaoLocal()?.em || 0) || 0;
  const notas = lerNotas().filter((n) => Date.parse(n.em) > desde).reverse();
  if (!notas.length) return "";
  return notas.length === 1 ? [notas[0].texto, "", ...notas[0].itens.map((i) => "- " + i)].join("\n").trim() : ["Mudanças de " + new Date().toLocaleDateString("pt-BR"), "", ...notas.map((n) => "- " + n.texto)].join("\n");
}
function rodarPublicar(args) {
  Object.assign(pub, { estado: "rodando", saida: "", erro: null, em: Date.now() });
  const p = spawn(process.execPath, [path.join(APP, "publicar.js"), ...args], { cwd: APP, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  const junta = (d) => { pub.saida = (pub.saida + d).slice(-6000); };
  p.stdout.on("data", junta); p.stderr.on("data", junta);
  const limite = setTimeout(() => { try { p.kill(); } catch {} }, 10 * 60000);
  p.on("error", (e) => { clearTimeout(limite); Object.assign(pub, { estado: "erro", erro: e.message }); });
  p.on("close", (c) => {
    clearTimeout(limite);
    const trouxe = /Trazidos do GitHub/.test(pub.saida);
    Object.assign(pub, { estado: c === 0 ? (trouxe ? "reiniciando" : "pronto") : "erro", erro: c === 0 ? null : (pub.saida.match(/✖[\s\S]*/) || [pub.saida.trim() || "falhou (código " + c + ")"])[0].replace(/^✖\s*/, "").trim() });
    atu.verif = null;
    if (c === 0 && trouxe) setTimeout(reiniciarServidor, 1500); // vieram arquivos de outro PC: carrega o programa novo
  });
}
// só as ferramentas que faltam (programa já na versão mais nova), pelo manifesto daqui
async function baixarSoFerramentas() {
  try {
    if (Object.values(jobs).some((j) => j.state === "rodando")) throw new Error("tem um render ou exportação rodando; baixe quando terminar");
    const ferr = await baixarFerramentas(APP, repoAtual(), (t, p) => Object.assign(atu, { etapa: t, pct: Math.max(1, Math.round(p)) }));
    Object.assign(atu, { estado: "pronto", etapa: "", pct: 100, resultado: { arquivos: [], ferramentas: ferr } });
  } catch (e) { Object.assign(atu, { estado: "erro", erro: e.message, etapa: "", pct: 0 }); }
}

function tamanhoDir(dir) {
  let total = 0, itens;
  try { itens = fs.readdirSync(dir, { withFileTypes: true }); } catch { return 0; }
  for (const it of itens) {
    const p = path.join(dir, it.name);
    if (it.isDirectory()) total += tamanhoDir(p);
    else { try { total += fs.statSync(p).size; } catch {} }
  }
  return total;
}
// Limpeza (Configuração → Cache e temporários, 09/11/2026): cada item com o tamanho, o que é e se tem volta. O editor marca o que
// quer limpar. Nada aqui mexe em projeto ativo nem em Entrega: só cache, cópias antigas, sobras de recursos removidos e a lixeira.
// "seguro" = some sozinho ou é recriado quando precisar (vem marcado); a lixeira apaga projetos de vez (vem desmarcada e pede confirmação).
const DIAS_BACKUP = 14;
function itensLimpeza() {
  const itens = [];
  const add = (id, nome, descricao, alvos, extra = {}) => {
    const tamanho = alvos.reduce((t, a) => t + (a.tamanho ?? (() => { try { const st = fs.statSync(a.p); return st.isDirectory() ? tamanhoDir(a.p) : st.size; } catch { return 0; } })()), 0);
    if (alvos.length && tamanho > 0) itens.push({ id, nome, descricao, tamanho, n: alvos.length, alvos, seguro: true, ...extra });
  };
  // miniaturas dos vídeos (recriadas ao abrir a lista)
  add("miniaturas", "Miniaturas de vídeo", "Recriadas sozinhas quando a lista de projetos abre.", [{ p: path.join(APP, ".miniaturas") }]);
  // cópias de segurança do próprio EditClau: das importações (app-*, claude-*) fica só a mais recente; das manutenções, as de mais de 14 dias saem
  const bdir = path.join(APP, "backups");
  let nomes = []; try { nomes = fs.readdirSync(bdir); } catch {}
  const porTipo = (pref) => nomes.filter((n) => new RegExp(`^${pref}\\d{8}-\\d{6}$`).test(n)).sort(); // cópias das importações: app-AAAAMMDD-HHMMSS
  const imp = [...porTipo("app-").slice(0, -1), ...porTipo("claude-").slice(0, -1)];
  const velho = Date.now() - DIAS_BACKUP * 864e5;
  const manut = nomes.filter((n) => !imp.includes(n) && !n.startsWith("kit-") && !porTipo("app-").slice(-1).includes(n) && !porTipo("claude-").slice(-1).includes(n))
    .filter((n) => { try { return fs.statSync(path.join(bdir, n)).mtimeMs < velho; } catch { return false; } });
  add("backups", "Cópias de segurança antigas do EditClau", `Das importações fica só a mais recente; das manutenções saem as de mais de ${DIAS_BACKUP} dias. Os kits ficam.`, [...imp, ...manut].map((n) => ({ p: path.join(bdir, n) })));
  let bakCfg = []; try { bakCfg = fs.readdirSync(APP).filter((n) => /^editclau\.config\.json\.bak-/.test(n)).sort(); } catch {}
  add("configbak", "Cópias antigas da configuração", "Fica só a mais recente.", bakCfg.slice(0, -1).map((n) => ({ p: path.join(APP, n) })));
  // temporários do HyperFrames (extração de quadros, transações de render): recriados no próximo render
  let tmp = []; try { tmp = fs.readdirSync(os.tmpdir()).filter((n) => /^hyperframes-|hf-transaction/i.test(n)); } catch {}
  add("hftemp", "Temporários do HyperFrames", "Recriados no próximo render. Só limpa com nenhum render ou exportação rodando.", tmp.map((n) => ({ p: path.join(os.tmpdir(), n) })), { precisaSemJob: true });
  // cache do npm: o _npx fica (é onde o HyperFrames está instalado; sem ele o próximo render baixa tudo de novo)
  const npm = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "npm-cache");
  let npmItens = []; try { npmItens = fs.readdirSync(npm).filter((n) => n !== "_npx" && !n.startsWith("_update")); } catch {}
  add("npm", "Cache de downloads do npm", "Pacotes baixados guardados. O HyperFrames instalado (_npx) fica.", npmItens.map((n) => ({ p: path.join(npm, n) })));
  // ferramentas portáteis já compactadas para o instalador (refeitas no próximo "Gerar instalador")
  add("kitferr", "Ferramentas guardadas do instalador", "Node, Python, Git… já compactados para o kit. Refeitos no próximo Gerar instalador (leva alguns minutos).", fs.existsSync(path.join(APP, ".kit-ferramentas")) ? [{ p: path.join(APP, ".kit-ferramentas") }] : []);
  // sobras de recursos que saíram do EditClau: pastas storyboard/ dos projetos (o storyboard foi removido em 09/11/2026)
  const sobras = [];
  for (const pr of scanProjects(false)) for (const d of [pr.dir, ...(pr.trechos || []).map((t) => { try { return pathOf(t.id); } catch { return null; } })].filter(Boolean)) {
    const sb = path.join(d, "storyboard"); if (fs.existsSync(sb)) sobras.push({ p: sb });
  }
  add("sobras", "Sobras do storyboard (removido)", "Pastas storyboard/ antigas dentro dos projetos. O EditClau não usa mais.", sobras);
  // lixeira do EditClau: projetos inteiros; apagar não tem volta
  const lixo = listarLixeira().filter(apagavelDaLixeira);
  add("lixeira", `Lixeira do EditClau (${lixo.length} projeto${lixo.length === 1 ? "" : "s"})`, "Apaga de vez os projetos que estão na lixeira. Não tem volta.", lixo.map((l) => ({ p: l.dir, nome: l.nome })), { seguro: false, projetos: lixo.map((l) => l.nome) });
  return itens;
}
function infoCache() {
  const itens = itensLimpeza().map(({ alvos, ...i }) => i);
  return { itens, total: itens.filter((i) => i.seguro).reduce((s, i) => s + i.tamanho, 0), totalTudo: itens.reduce((s, i) => s + i.tamanho, 0) };
}
// ids: o que limpar; sem lista = o comportamento antigo (miniaturas e cópias antigas)
function limparCache(ids) {
  const quer = new Set(Array.isArray(ids) && ids.length ? ids : ["miniaturas", "backups", "configbak"]);
  const itens = itensLimpeza().filter((i) => quer.has(i.id));
  if (itens.some((i) => i.precisaSemJob) && Object.values(jobs).some((j) => j?.state === "rodando"))
    throw Object.assign(new Error("tem render ou exportação rodando: espere terminar para limpar os temporários do HyperFrames"), { code: 409 });
  let liberado = 0; const falhas = [];
  for (const i of itens) for (const a of i.alvos) {
    let t = 0; try { const st = fs.statSync(a.p); t = st.isDirectory() ? tamanhoDir(a.p) : st.size; } catch { continue; }
    try { fs.rmSync(a.p, { recursive: true, force: true }); liberado += t; } catch (e) { falhas.push(path.basename(a.p) + ": " + e.code); }
  }
  if (quer.has("lixeira")) scanCache.t = 0;
  return { liberado, falhas };
}

// miniatura de um vídeo (um quadro em JPEG, feito pelo ffmpeg: funciona até com codecs que o navegador não toca); fica em cache em .miniaturas/ (de cada PC, não viaja no pacote)
const miniaturasEmCurso = new Map();
function miniaturaDe(file) {
  const st = fs.statSync(file);
  const nome = require("crypto").createHash("sha1").update(`${file}|${st.mtimeMs}|${st.size}`).digest("hex").slice(0, 16) + ".jpg";
  const pasta = path.join(APP, ".miniaturas"), out = path.join(pasta, nome);
  if (fs.existsSync(out)) return Promise.resolve(out);
  if (miniaturasEmCurso.has(out)) return miniaturasEmCurso.get(out);
  fs.mkdirSync(pasta, { recursive: true });
  const tira = (ss) => new Promise((res) => execFile("ffmpeg", ["-v", "error", "-y", "-ss", String(ss), "-i", file, "-frames:v", "1", "-vf", "scale=-2:160", "-q:v", "5", out], { windowsHide: true, timeout: 30000 }, () => res(fs.existsSync(out) && fs.statSync(out).size > 0)));
  const p = (async () => { if (!(await tira(1)) && !(await tira(0))) { fs.rmSync(out, { force: true }); return null; } return out; })().finally(() => miniaturasEmCurso.delete(out));
  miniaturasEmCurso.set(out, p);
  return p;
}
// vídeos soltos no projeto (fora de assets/, renders/ etc.): sugeridos como brutos quando não existe a pasta Bruto/
function acharBrutosSoltos(base, dir = casaDoProjeto(base), prof = 0, out = []) {
  const PULAR = new Set(["assets", "renders", "node_modules", "entrega", "backups", "cortes", "previa", "public", "dist", "build", "decupagem", "revisao-midia", "trechos", "snaps", "snaps-trecho", "storyboard", "edicao", "compositions"]);
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of ents) {
    if (out.length >= 40) break;
    if (e.name.startsWith(".")) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (prof < 3 && !PULAR.has(e.name.toLowerCase()) && !(full === base && casaDoProjeto(base) !== base)) acharBrutosSoltos(base, full, prof + 1, out); }
    else if (e.isFile() && VIDEO_EXT.includes(path.extname(e.name).toLowerCase())) out.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return out;
}
// ---------------------------------------------------------------- exportar o projeto em .zip (vídeo e design)
// Compactador próprio (zipper.js: nomes UTF-8, ZIP64 e progresso, sem tar nem PowerShell). O .zip vai ao lado da pasta do projeto
// ou para a pasta que o editor escolher; o projeto em si nunca é alterado.
const { criarZip, extrairZip } = require("./zipper");
// importar .zip: a tela manda um id (acomp) no pedido e pergunta o andamento em GET /api/importar/progresso?id=
const extracoes = new Map(); // id -> { fase, feito, total, arquivo, em }
function acompanharExtracao(id) {
  for (const [k, v] of extracoes) if (Date.now() - v.em > 6 * 3600e3) extracoes.delete(k);
  const e = { fase: "abrindo", feito: 0, total: 0, arquivo: "", em: Date.now() };
  if (/^[a-z0-9]{6,40}$/i.test(String(id || ""))) extracoes.set(String(id), e);
  return {
    onProgresso: (p) => Object.assign(e, p, { fase: "extraindo", em: Date.now() }),
    fase: (f) => { e.fase = f; e.em = Date.now(); },
  };
}
const zipJobs = new Map(); // pasta do projeto -> { estado: "rodando"|"ok"|"erro", feito, total, arquivo, saida, tamanho, erro }
const ZIP_SEMPRE_FORA = new Set([".editclau-diario", "node_modules", ".git", ".lixeira-editclau", ".miniaturas", ".montagem-historico"]);
// modo "leve" (padrão): sem o que o EditClau refaz (cópias leves, renders antigos, entregas); "completo": tudo, menos node_modules e .git.
// brutos=false deixa de fora a pasta Bruto/. Projeto de design leva sempre o board, as referências e as artes geradas.
// de que parte do projeto é o arquivo (a tela de exportar mostra o peso de cada uma)
function parteDoZip(loc, design) {
  if (design) return /^referencias\//.test(loc) ? "referencias" : /\.(png|jpe?g|webp|gif|svg|avif|mp4|mov|webm|psd)$/.test(loc) ? "artes" : "projeto";
  if (/^brutos?\//.test(loc)) return "brutos";
  if (/^(out|entrega|exportar)\//.test(loc)) return "entregas";
  if (/^assets\/previa\//.test(loc)) return "copias";
  if (/^renders\//.test(loc)) return "renders";
  if (/^assets\//.test(loc)) return "midias";
  if (/\.(mp4|mov|mkv|m4v|mxf|avi|braw|r3d|webm|wav|mp3|m4a)$/.test(loc)) return "soltos";
  return "projeto";
}
function listarParaZip(dir, { modo, brutos, design }) {
  const casa = design ? dir : casaDoProjeto(dir), leve = modo !== "completo", base = path.basename(casaDoProjeto(dir)), itens = [];
  const prefixoSub = casa !== dir ? path.basename(dir).toLowerCase() + "/" : "";
  // modo leve guarda só a prévia mais recente (o nome varia: previa.mp4, previa_2026-10-23_R4v2.mp4…)
  let previa = "";
  try { const pd = path.join(dir, "renders", "editclau"); let mt = -1; for (const n of fs.readdirSync(pd)) { if (!/.(mp4|mov|webm|m4v)$/i.test(n)) continue; const m = fs.statSync(path.join(pd, n)).mtimeMs; if (m > mt) { mt = m; previa = "renders/editclau/" + n.toLowerCase(); } } } catch {}
  const andar = (d, rel) => {
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const r = rel ? rel + "/" + e.name : e.name, baixo = r.toLowerCase(), full = path.join(d, e.name);
      // trecho isolado (trechos/<nome>/) é um projeto dentro do projeto: as regras do "leve" valem dentro dele também
      // (antes as faixas exportadas e o cache de camadas do trecho iam inteiros: vários GB)
      const sub = prefixoSub && baixo.startsWith(prefixoSub) ? prefixoSub.length : 0, mt = /^trechos\/[^/]+\//.exec(baixo.slice(sub)), corte = sub + (mt ? mt[0].length : 0), loc = baixo.slice(corte), topo = corte ? !loc.includes("/") : !rel;
      if (e.isDirectory()) {
        if (ZIP_SEMPRE_FORA.has(e.name.toLowerCase()) || loc === "renders/editclau/sons") continue;
        if (!brutos && topo && /^brutos?$/.test(loc)) continue;
        if (leve && !design && ((topo && ["out", "entrega", "exportar", "storyboard"].includes(loc)) || loc === "assets/previa")) continue; // storyboard: etapa removida (09/11/2026)
        andar(full, r);
      } else if (e.isFile()) {
        if (/\.(part|tmp)$/i.test(e.name) || e.name.startsWith(".novo-") || /^(thumbs\.db|desktop\.ini)$/i.test(e.name)) continue;
        if (leve && !design && loc.startsWith("renders/") && (mt ? !/^renders\/editclau\/[^/]+\.(mp4|mov|webm|m4v)$/.test(loc) : loc !== previa)) continue;
        let st; try { st = fs.statSync(full); } catch { continue; }
        itens.push({ abs: full, nome: base + "/" + r, tamanho: st.size, mtime: st.mtimeMs, parte: parteDoZip(loc, design) });
      }
    }
  };
  andar(casa, "");
  if (design) { // referências vinculadas fora da pasta: entram no zip em referencias/vinculados/<noId>/ e o BOARD.json do zip aponta para elas
    const board = readJson(path.join(dir, BOARD_FILE), null);
    let mudou = false;
    for (const n of board?.nos || []) for (const [o, k] of arquivosDoNo(n)) {
      const a = o[k]; if (!a?.vinculo) continue;
      const p = path.resolve(dir, a.rel); if (dentro(p, dir)) continue;
      let st; try { st = fs.statSync(p); } catch { continue; }
      const rel = `referencias/vinculados/${n.id}/${path.basename(p)}`;
      itens.push({ abs: p, nome: base + "/" + rel, tamanho: st.size, mtime: st.mtimeMs, parte: "referencias" });
      o[k] = { ...a, rel }; delete o[k].vinculo; delete o[k].caminho; mudou = true;
    }
    const bi = itens.find((i) => i.nome === base + "/" + BOARD_FILE);
    if (mudou && bi) {
      const tmp = path.join(os.tmpdir(), `editclau-board-zip-${process.pid}-${Date.now()}.json`);
      fs.writeFileSync(tmp, JSON.stringify(board, null, 2), "utf8");
      bi.abs = tmp; bi.tamanho = fs.statSync(tmp).size;
    }
  }
  return itens;
}
function destinoZip(projeto, escolhida) {
  const dir = casaDoProjeto(projeto);
  const nome = path.basename(dir).replace(/[<>:"|?*\\/]/g, "_");
  const pasta = escolhida ? path.resolve(escolhida) : path.dirname(dir);
  let saida = path.join(pasta, nome + ".zip");
  for (let i = 2; fs.existsSync(saida); i++) saida = path.join(pasta, `${nome} (${i}).zip`);
  return { pasta, saida };
}
// Quanto cada parte vai ocupar DENTRO do .zip: o que o zipper só guarda (vídeo, áudio comprimido, imagem) conta inteiro e o que
// ele comprime é medido comprimindo de verdade (arquivo grande: três amostras). Os cabeçalhos do zip entram na conta.
async function medirZip(itens) {
  const zlib = require("zlib"), { SEM_COMPRIMIR } = require("./zipper");
  const deflar = (b) => new Promise((ok, no) => zlib.deflateRaw(b, { level: 6 }, (e, r) => (e ? no(e) : ok(r.length))));
  const PED = 512 * 1024, limite = Date.now() + 8000, partes = {};
  for (const it of itens) {
    let c = it.tamanho;
    if (c && !SEM_COMPRIMIR.has(path.extname(it.nome).toLowerCase()) && Date.now() < limite) {
      try {
        if (c <= 4 * PED) c = await deflar(await fs.promises.readFile(it.abs));
        else {
          const h = await fs.promises.open(it.abs, "r"), b = Buffer.alloc(PED);
          let lido = 0, comp = 0;
          try { for (const p of [0, Math.floor((c - PED) / 2), c - PED]) { const { bytesRead } = await h.read(b, 0, PED, p); lido += bytesRead; comp += await deflar(b.subarray(0, bytesRead)); } } finally { await h.close(); }
          if (lido) c = Math.round(c * Math.min(1, comp / lido));
        }
      } catch {}
    }
    const p = (partes[it.parte || "projeto"] ||= { bytes: 0, disco: 0, arquivos: 0 });
    p.bytes += c + 76 + 2 * Buffer.byteLength(it.nome, "utf8"); p.disco += it.tamanho; p.arquivos++;
  }
  return partes;
}
async function rotaExportarZip(req, res, u, dir, sub, lado) {
  const design = lado === "design";
  if (sub === "estimativa" && req.method === "GET") {
    const escolhida = u.searchParams.get("destino") || "", { pasta, saida } = destinoZip(dir, escolhida && fs.existsSync(escolhida) ? escolhida : "");
    let livre = null; try { const s = fs.statfsSync(pasta); livre = s.bavail * s.bsize; } catch {}
    const modos = {};
    for (const modo of design ? ["leve"] : ["leve", "completo"]) modos[modo] = await medirZip(listarParaZip(dir, { modo, brutos: true, design }));
    return send(res, 200, { modos, saida, livre });
  }
  if (sub === "status" && req.method === "GET") return send(res, 200, zipJobs.get(dir) || { estado: "nenhum" });
  if (req.method !== "POST") return send(res, 404, {});
  const b = await readBody(req);
  if (zipJobs.get(dir)?.estado === "rodando") return send(res, 409, { erro: "este projeto já está sendo compactado" });
  if (b.destino && (!fs.existsSync(b.destino) || !fs.statSync(b.destino).isDirectory())) return send(res, 400, { erro: "a pasta de destino não existe" });
  const { pasta, saida } = destinoZip(dir, b.destino);
  if (dentro(pasta, dir)) return send(res, 400, { erro: "escolha uma pasta fora do projeto para guardar o .zip" });
  const itens = listarParaZip(dir, { modo: b.modo, brutos: b.brutos !== false, design });
  if (!itens.length) return send(res, 400, { erro: "o projeto não tem arquivos para exportar" });
  const job = { estado: "rodando", feito: 0, total: itens.reduce((s, i) => s + i.tamanho, 0), arquivo: "", saida, arquivos: itens.length, inicio: Date.now() };
  zipJobs.set(dir, job);
  const parcial = saida + ".part";
  (async () => {
    try {
      const r = await criarZip(parcial, itens, { onProgresso: (p) => { job.feito = p.feito; job.arquivo = p.arquivo; } });
      fs.renameSync(parcial, saida);
      Object.assign(job, { estado: "ok", feito: job.total, tamanho: r.tamanho });
    } catch (e) { fs.rmSync(parcial, { force: true }); Object.assign(job, { estado: "erro", erro: e.code === "ENOSPC" ? "o disco de destino ficou sem espaço" : e.message }); }
  })();
  return send(res, 200, { ok: true, saida, arquivos: itens.length, bytes: job.total });
}

// ---------------------------------------------------------------- mod do Claude (faixa de consumo)
// O mod vem na pasta mods/ do programa. Instalar = copiar para ~/.claude/mods e pôr a pasta no CLAUDE_CODE_PLUGIN_DIRS do
// settings.json do Claude (assim ele carrega em toda sessão nova). Só Node, sem PowerShell. Nunca instala sozinho: quem liga
// e desliga é a chave em Configuração → Mods do chat.
const MOD_SRC = path.join(APP, "mods", "session-sidebar");
const MOD_DEST = path.join(HOME, ".claude", "mods", "session-sidebar");
const MOD_SETTINGS = path.join(HOME, ".claude", "settings.json");
const MOD_ARQUIVOS = () => listarArquivos(MOD_SRC).map((rel) => [rel, rel.replace(/^claude-plugin\//, ".claude-plugin/")]);
const lerSettingsClaude = () => {
  if (!fs.existsSync(MOD_SETTINGS)) return {};
  try { return JSON.parse(fs.readFileSync(MOD_SETTINGS, "utf8").replace(/^\uFEFF/, "")); }
  catch { throw Object.assign(new Error("não consegui ler ~/.claude/settings.json (JSON inválido); arrume o arquivo e tente de novo"), { code: 400 }); }
};
const pastasDoMod = (s) => String(s?.env?.CLAUDE_CODE_PLUGIN_DIRS || "").split(path.delimiter).map((x) => x.trim()).filter(Boolean);
const modConfigurado = (s) => pastasDoMod(s).some((x) => mesmo(x.replace(/^~/, HOME), MOD_DEST));
function statusMod() {
  if (!fs.existsSync(MOD_SRC)) return { disponivel: false };
  const atualizado = MOD_ARQUIVOS().every(([de, para]) => { try { return fs.readFileSync(path.join(MOD_SRC, de)).equals(fs.readFileSync(path.join(MOD_DEST, para))); } catch { return false; } });
  let configurado = false; try { configurado = modConfigurado(lerSettingsClaude()); } catch {}
  return { disponivel: true, instalado: fs.existsSync(MOD_DEST), atualizado, configurado, precisa: !atualizado || !configurado };
}
function instalarMod() {
  if (!fs.existsSync(MOD_SRC)) throw Object.assign(new Error("este programa não traz o mod (pasta mods/session-sidebar)"), { code: 404 });
  const s = lerSettingsClaude();   // lê antes de copiar: se o settings estiver ilegível, nada é alterado
  for (const [de, para] of MOD_ARQUIVOS()) { const f = path.join(MOD_DEST, para); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.copyFileSync(path.join(MOD_SRC, de), f); }
  if (!modConfigurado(s)) {
    if (fs.existsSync(MOD_SETTINGS)) fs.copyFileSync(MOD_SETTINGS, MOD_SETTINGS + ".bak-" + new Date().toISOString().slice(0, 10).replace(/-/g, ""));
    s.env = { ...(s.env || {}), CLAUDE_CODE_PLUGIN_DIRS: [...pastasDoMod(s), "~/.claude/mods/session-sidebar"].join(path.delimiter) };
    fs.mkdirSync(path.dirname(MOD_SETTINGS), { recursive: true });
    fs.writeFileSync(MOD_SETTINGS, JSON.stringify(s, null, 2) + "\n", "utf8");
  }
  // a barra de progresso ocupa o mesmo lugar acima do chat: desligada se existir
  const barras = Object.keys(s.enabledPlugins || {}).filter((k) => k.startsWith("barra-progresso@") && s.enabledPlugins[k]);
  if (barras.length) { for (const k of barras) s.enabledPlugins[k] = false; fs.writeFileSync(MOD_SETTINGS, JSON.stringify(s, null, 2) + "\n", "utf8"); }
  return statusMod();
}
// desligar só tira a pasta do CLAUDE_CODE_PLUGIN_DIRS; os arquivos ficam em ~/.claude/mods
function desativarMod() {
  const s = lerSettingsClaude(), dirs = pastasDoMod(s), resto = dirs.filter((x) => !mesmo(x.replace(/^~/, HOME), MOD_DEST));
  if (resto.length !== dirs.length) {
    fs.copyFileSync(MOD_SETTINGS, MOD_SETTINGS + ".bak-" + new Date().toISOString().slice(0, 10).replace(/-/g, ""));
    s.env = { ...(s.env || {}) }; if (resto.length) s.env.CLAUDE_CODE_PLUGIN_DIRS = resto.join(path.delimiter); else delete s.env.CLAUDE_CODE_PLUGIN_DIRS;
    fs.writeFileSync(MOD_SETTINGS, JSON.stringify(s, null, 2) + "\n", "utf8");
  }
  return statusMod();
}
// ---------------------------------------------------------------- instalação em PC novo (15/11/2026)
// O "Instalar EditClau.cmd" do kit (Configuração → Gerar instalador) instala Node e FFmpeg, copia o programa, cria os
// atalhos e deixa CONFIG.instalacao.pendente. Na abertura, a tela Bem-vindo (public/bemvindo.js) faz o resto com o
// editor clicando em Próximo: perfil, conferência, pastas e opcionais. Tudo aqui é só Node (antivírus); a única
// chamada externa é "cmd.exe /c npx hyperframes" e ffmpeg/ffprobe, que já são liberados.
const PASTA_STARTUP = TESTES ? path.join(HOME, "Inicializacao") : path.join(process.env.APPDATA || path.join(HOME, "AppData", "Roaming"), "Microsoft", "Windows", "Start Menu", "Programs", "Startup");
const ATALHO_STARTUP = path.join(PASTA_STARTUP, "EditClau (servidor).lnk");
const atalhosDesktop = () => [path.join(HOME, "Desktop"), path.join(HOME, "OneDrive", "Desktop"), path.join(HOME, "OneDrive", "Área de Trabalho")].map((d) => path.join(d, "EditClau.lnk"));
// ferramentas da edição (15/11/2026): Git Bash (scripts do banco visual e o Bash do Claude), Python com yt-dlp,
// faster-whisper e numpy (assistir vídeos de links e cadastrar referências), o modelo de transcrição e o Chrome do
// HyperFrames. Tudo conferido pelo disco (fs); quem instala é o "Instalar EditClau.cmd" ou o Claude (regras/instalacao.md),
// nunca os .js (antivírus). A única execução daqui é o npx do HyperFrames, já liberado.
const LAPP = process.env.LOCALAPPDATA || path.join(HOME, "AppData", "Local");
const PROG = [process.env.ProgramFiles || "C:\\Program Files", process.env["ProgramFiles(x86)"], process.env.ProgramW6432].filter(Boolean);
const noPath = (exe) => String(process.env.PATH || "").split(path.delimiter).map((d) => d.trim().replace(/^"|"$/g, "")).filter((d) => d && !/WindowsApps/i.test(d)).map((d) => path.join(d, exe)).find((f) => { try { return fs.statSync(f).isFile(); } catch { return false; } }) || null;
function acharGitBash() {
  const c = [path.join(FERR, "git", "bin", "bash.exe"), ...PROG.map((p) => path.join(p, "Git", "bin", "bash.exe")), path.join(LAPP, "Programs", "Git", "bin", "bash.exe")];
  const g = noPath("git.exe"); if (g) c.push(path.join(path.dirname(g), "..", "bin", "bash.exe"));
  return c.find((f) => fs.existsSync(f)) || null;
}
function acharPython() {
  const menorDe = (d) => { const m = /Python3(\d+)/i.exec(path.basename(d)); return m ? +m[1] : null; };
  const dirs = [];
  for (const base of [path.join(LAPP, "Programs", "Python"), ...PROG]) { try { for (const n of fs.readdirSync(base)) if (/^Python3\d+$/i.test(n)) dirs.push(path.join(base, n)); } catch {} }
  dirs.sort((a, b) => (menorDe(b) || 0) - (menorDe(a) || 0));
  const p = noPath("python.exe"), port = path.join(FERR, "python"); // o portátil do EditClau vem primeiro (é o que tem os pacotes)
  for (const d of [...(fs.existsSync(path.join(port, "python.exe")) ? [port] : []), ...(p ? [path.dirname(p)] : []), ...dirs]) if (fs.existsSync(path.join(d, "python.exe"))) return { dir: d, exe: path.join(d, "python.exe"), menor: menorDe(d), noPath: !!p && mesmo(path.dirname(p), d) };
  return null;
}
function pacotesPython(py) {
  const sp = [path.join(py.dir, "Lib", "site-packages")];
  if (py.menor) sp.push(path.join(process.env.APPDATA || path.join(HOME, "AppData", "Roaming"), "Python", "Python3" + py.menor, "site-packages"));
  const tem = (m) => sp.some((d) => fs.existsSync(path.join(d, m)));
  return { "yt-dlp": tem("yt_dlp"), "faster-whisper": tem("faster_whisper"), numpy: tem("numpy") };
}
function modeloWhisper() {
  const hub = process.env.HF_HUB_CACHE || path.join(process.env.HF_HOME || path.join(os.homedir(), ".cache", "huggingface"), "hub");
  const snap = path.join(hub, "models--Systran--faster-whisper-medium", "snapshots");
  try { return fs.readdirSync(snap).some((s) => fs.existsSync(path.join(snap, s, "model.bin"))); } catch { return false; }
}
function chromeHyperframes() {
  const achar = (d, n) => { let l = []; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { return null; }
    for (const e of l) if (e.isFile() && /^chrome(-headless-shell)?\.exe$/i.test(e.name)) return path.join(d, e.name);
    if (n > 0) for (const e of l) if (e.isDirectory()) { const r = achar(path.join(d, e.name), n - 1); if (r) return r; }
    return null; };
  return achar(path.join(os.homedir(), ".cache", "hyperframes", "chrome"), 4);
}
let hfChecagem = { estado: "nao" };
function checarHyperframes() {
  if (hfChecagem.estado === "verificando" || hfChecagem.estado === "chrome") return;
  hfChecagem = { estado: "verificando", em: Date.now() };
  const npx = (args, ms, cb) => execFile("cmd.exe", ["/d", "/s", "/c", "npx", "--yes", "hyperframes", ...args], { windowsHide: true, timeout: ms, cwd: HOME, maxBuffer: 8 * 1048576 }, cb);
  npx(["--version"], 240000, (e, out) => {
    const v = String(out || "").trim().split(/\r?\n/).pop() || "";
    if (e || !/\d/.test(v)) { hfChecagem = { estado: "falhou", erro: e?.killed ? "demorou demais (internet lenta?)" : "não respondeu", em: Date.now() }; return; }
    if (chromeHyperframes()) { hfChecagem = { estado: "ok", versao: v, em: Date.now() }; return; }
    // o Chrome que renderiza os vídeos (~150 MB na primeira vez)
    hfChecagem = { estado: "chrome", versao: v, em: Date.now() };
    npx(["browser", "ensure"], 900000, (e2) => {
      hfChecagem = !e2 || chromeHyperframes() ? { estado: "ok", versao: v, em: Date.now() } : { estado: "falhou", versao: v, erro: e2?.killed ? "o Chrome do HyperFrames demorou demais para baixar" : "não consegui baixar o Chrome do HyperFrames", em: Date.now() };
    });
  });
}
const versaoDe = (cmd, args) => new Promise((ok) => execFile(cmd, args, { windowsHide: true, timeout: 15000 }, (e, out) => ok(e ? null : String(out || "").split(/\r?\n/)[0].trim() || null)));
function pluginHyperframes() { try { return !!lerSettingsClaude().enabledPlugins?.["hyperframes@hyperframes"]; } catch { return false; } }
// liga o plugin HyperFrames nas configurações do Claude: na próxima abertura o Claude instala sozinho do GitHub
function configurarPluginHyperframes() {
  const s = lerSettingsClaude();
  if (s.enabledPlugins?.["hyperframes@hyperframes"]) return false;
  if (fs.existsSync(MOD_SETTINGS)) fs.copyFileSync(MOD_SETTINGS, MOD_SETTINGS + ".bak-" + new Date().toISOString().slice(0, 10).replace(/-/g, ""));
  s.extraKnownMarketplaces = { ...(s.extraKnownMarketplaces || {}), hyperframes: { source: { source: "github", repo: "heygen-com/hyperframes" } } };
  s.enabledPlugins = { ...(s.enabledPlugins || {}), "hyperframes@hyperframes": true };
  fs.mkdirSync(path.dirname(MOD_SETTINGS), { recursive: true });
  fs.writeFileSync(MOD_SETTINGS, JSON.stringify(s, null, 2) + "\n", "utf8");
  return true;
}
function ligarGitBashNoClaude() {
  const bash = acharGitBash(); if (!bash || !dentro(bash, FERR)) return false;
  const s = lerSettingsClaude(); if (s.env?.CLAUDE_CODE_GIT_BASH_PATH === bash) return false;
  if (fs.existsSync(MOD_SETTINGS)) fs.copyFileSync(MOD_SETTINGS, MOD_SETTINGS + ".bak-" + new Date().toISOString().slice(0, 10).replace(/-/g, ""));
  s.env = { ...(s.env || {}), CLAUDE_CODE_GIT_BASH_PATH: bash }; fs.mkdirSync(path.dirname(MOD_SETTINGS), { recursive: true }); fs.writeFileSync(MOD_SETTINGS, JSON.stringify(s, null, 2) + "\n", "utf8");
  return true;
}
// Ferramentas que faltam (30/11/2026): ferramentas.json diz o que baixar e de onde; aqui só se confere o disco. Quem baixa é
// o ferramentas.js (Node + tar.exe), pelo botão Atualizar aplicativo. Já instalada em outro lugar do PC = não baixa.
const FERR_TEM = {
  ffmpeg: () => fs.existsSync(path.join(FERR, "ffmpeg", "ffmpeg.exe")) || !!noPath("ffmpeg.exe"),
  git: () => !!acharGitBash(),
  python: () => { const py = acharPython(); return !!py && Object.values(pacotesPython(py)).every(Boolean); },
  modelo: () => modeloWhisper(),
  effectcraft: () => fs.existsSync(path.join(FERR, "effectcraft", "effectcraft-cli.exe")) || (!!process.env.EFFECTCRAFT_CLI && fs.existsSync(process.env.EFFECTCRAFT_CLI)),
  // oficina do designer (09/12/2026, oficina.js): PhotoCraft e VectorCraft, só o programa de linha de comando
  photocraft: () => fs.existsSync(path.join(FERR, "photocraft", "photocraft-cli.exe")) || (!!process.env.PHOTOCRAFT_CLI && fs.existsSync(process.env.PHOTOCRAFT_CLI)),
  vectorcraft: () => fs.existsSync(path.join(FERR, "vectorcraft", "vectorcraft-cli.exe")) || (!!process.env.VECTORCRAFT_CLI && fs.existsSync(process.env.VECTORCRAFT_CLI)),
  chrome: () => !!chromeHyperframes(),
  janela: () => fs.existsSync(path.join(FERR, "janela", "electron.exe")), // janela propria (10/12/2026): o Electron que abre o EditClau
  // nome e ícone do EditClau gravados no electron.exe pelo rcedit (21/12/2026; falta de novo quando a janela é baixada outra vez)
  // e o resources/app que faz o electron.exe aberto sem a pasta abrir o EditClau (21/12/2026, ver janelaSemArgumento)
  marcajanela: () => fs.existsSync(path.join(FERR, "rcedit", "rcedit-x64.exe")) && require("./ferramentas").janelaMarcada(FERR) && require("./ferramentas").janelaAbreSemArgumento(FERR),
  // separador de voz (01/12/2026): só em PC com placa NVIDIA (no processador é lento demais); falta também quando a
  // "versao" do item no ferramentas.json subiu (é assim que ele se atualiza em todos os PCs pelo GitHub)
  // recebe o item do manifesto que está sendo conferido (no Atualizar, o NOVO, que veio do GitHub)
  voz: (it) => !it || !temNvidia() || require("./ferramentas").temPip(it, FERR),
};
let _nvidia; // o nvidia-smi leva ~1 s: lido uma vez por vida do servidor (a conferência consulta a cada poucos segundos)
const temNvidia = () => (_nvidia === undefined ? (_nvidia = !!require("./ferramentas").placaNvidia()) : _nvidia);
// Cartão "Este PC" (16/12/2026): memória, processador, disco livre e placa, cada um com o nível (ok, min = roda mais lento,
// baixo, opc). Só Node e o nvidia-smi; informa, nunca bloqueia nada. Os números são os da tabela de requisitos do README.
let _placa;
function estePC() {
  if (_placa === undefined) _placa = require("./ferramentas").placaNvidia();
  const nivel = (v, min, bom) => (v >= bom ? "ok" : v >= min ? "min" : "baixo");
  const gib = 2 ** 30, mem = os.totalmem() / gib, threads = os.cpus().length;
  let livre = null; try { const s = fs.statfsSync(HOME); livre = Math.floor((s.bavail * s.bsize) / gib); } catch {}
  return { itens: [
    // o Windows informa um pouco menos que o nominal (8 GB aparece como 7,8; vídeo integrado reserva mais): daí 6,5 e 13,5
    { id: "memoria", t: "Memória", valor: `${Math.round(mem)} GB`, nivel: nivel(mem, 6.5, 13.5), dica: "Mínimo 8 GB, recomendado 16 GB" },
    { id: "cpu", t: "Processador", valor: `${threads} threads`, nivel: nivel(threads, 4, 12), dica: `${String(os.cpus()[0]?.model || "").trim()}. Mínimo 4 núcleos, recomendado 8` },
    { id: "disco", t: "Disco livre", valor: livre == null ? "?" : `${livre} GB`, nivel: livre == null ? "opc" : nivel(livre, 10, 30), dica: `Disco ${path.parse(HOME).root.replace(/\\$/, "")}. Mínimo 10 GB livres, recomendado 30 GB ou mais, em SSD` },
    { id: "placa", t: "Placa NVIDIA", valor: _placa ? _placa.nome.replace(/^NVIDIA\s*(GeForce\s*)?/i, "") || "tem" : "não tem", nivel: _placa ? "ok" : "opc", dica: "Opcional: só o separador de voz precisa dela" },
  ] };
}
function estadoFerramentas(app = APP) {
  let itens = []; try { itens = require("./ferramentas").lerManifesto(app); } catch {}
  return itens.filter((i) => i.so !== "nvidia" || temNvidia()).map((i) => ({ id: i.id, nome: i.nome, para: i.para, mb: i.mb || 0, tem: FERR_TEM[i.id] ? FERR_TEM[i.id](i) : true }));
}
// põe no PATH deste processo as pastas portáteis que passaram a existir (o servidor e o que ele abre já acham)
function atualizarPathFerramentas() {
  const atual = String(process.env.PATH || "").split(path.delimiter);
  const novas = PASTAS_FERR.filter((p) => fs.existsSync(p) && !atual.some((a) => a && path.resolve(a).toLowerCase() === p.toLowerCase()));
  if (novas.length) process.env.PATH = [...novas, ...atual].join(path.delimiter);
}
// o small sai sozinho uma única vez por PC, só depois de o medium estar inteiro (quem baixar o small depois, fica com ele)
function limparModeloAntigo() {
  if (TESTES) return; // ferramentas e modelos são compartilhados com o oficial
  try {
    const m = require("./modelos");
    if (m.limparFfplay(HOME, FERR)) console.log("EditClau: ffplay (sem uso) removido");
    if (CONFIG.limpouModeloSmall || !m.mediumInteiro()) return;
    if (m.limparSmall()) console.log("EditClau: modelo de transcrição antigo (small) removido");
    CONFIG.limpouModeloSmall = true; salvarConfig();
  } catch (e) { console.log("EditClau: não removi o modelo antigo: " + e.message); }
}
// baixa as que faltam, uma por vez; avisa(texto, pct). Falha de uma não para as outras. Devolve { feitas, falhas }
async function baixarFerramentas(app, repo, avisa) {
  const mod = require(path.join(app, "ferramentas.js")), manif = mod.lerManifesto(app);
  const faltam = manif.filter((i) => FERR_TEM[i.id] && !FERR_TEM[i.id](i)), feitas = [], falhas = [];
  fs.mkdirSync(FERR, { recursive: true });
  for (const [n, it] of faltam.entries()) {
    const base = (n / faltam.length) * 100, parte = 100 / faltam.length, rotulo = `(${n + 1}/${faltam.length})`;
    try {
      if (it.formato === "hyperframes") {
        avisa(`${rotulo} ${it.nome}: baixando (~${it.mb} MB)`, base);
        checagensInstalacao(true);
        for (let s = 0; s < 1800 && ["verificando", "chrome"].includes(hfChecagem.estado); s++) await new Promise((r) => setTimeout(r, 1000));
        if (!chromeHyperframes()) throw new Error(hfChecagem.erro || "não baixou");
      } else await mod.instalar(it, { ferr: FERR, home: HOME, repo, python: acharPython()?.exe, onProgresso: (t, f) => avisa(`${rotulo} ${t}`, base + parte * Math.min(1, f || 0)) });
      feitas.push(it.nome);
    } catch (e) { falhas.push(`${it.nome}: ${e.message}`); }
  }
  atualizarPathFerramentas();
  try { ligarGitBashNoClaude(); } catch {}
  limparModeloAntigo();
  return { feitas, falhas };
}
const raizValida = (r) => { const p = rootPath(r); return !!p && !/PASTA_/.test(p); };
function estadoInstalacao() {
  const i = CONFIG.instalacao || {}, ed = editorAtual();
  return {
    pendente: !!i.pendente, novo: !!i.novo, concluida: i.concluida || null, pacote: i.pacote && fs.existsSync(i.pacote) ? i.pacote : null, app: APP, repo: repoAtual(),
    editor: ed.nome || "", skill: ed.skill || "", sugestaoNome: (() => { try { return os.userInfo().username; } catch { return ""; } })(),
    pastaProjetos: (CONFIG.roots || []).filter(raizValida).map(rootPath)[0] || path.join(HOME, "Documents", "EditClau Projetos"),
    pastaAudio: (CONFIG.audioRoots || []).filter(raizValida).map(rootPath)[0] || "",
    premiere: premiereNestePC(), startup: fs.existsSync(ATALHO_STARTUP), desktop: atalhosDesktop().some((f) => fs.existsSync(f)),
  };
}
async function checagensInstalacao(refazerHf) {
  if (refazerHf || hfChecagem.estado === "nao" || hfChecagem.estado === "falhou" && refazerHf !== false && Date.now() - (hfChecagem.em || 0) > 60000) checarHyperframes();
  const [ffmpeg, ffprobe, pyVer] = await Promise.all([versaoDe("ffmpeg", ["-version"]), versaoDe("ffprobe", ["-version"]), versaoDe("cmd.exe", ["/d", "/s", "/c", "python", "--version"])]);
  let mod = { disponivel: false }; try { mod = statusMod(); } catch {}
  let claudeCode = { achou: false, logado: false }; try { claudeCode = await chat().login(); } catch {} // o Claude que o chat do EditClau abre (e se a conta está entrada)
  const py = acharPython();
  const python = /python\s+3/i.test(pyVer || "") ? pyVer : py ? `Python 3${py.menor != null ? "." + py.menor : ""}` : null;
  return {
    portateis: { node: dentro(process.execPath, FERR), ffmpeg: fs.existsSync(path.join(FERR, "ffmpeg", "ffmpeg.exe")), git: !!acharGitBash() && dentro(acharGitBash(), FERR), python: !!py && dentro(py.exe, FERR) },
    node: process.version, nodeOk: +process.versions.node.split(".")[0] >= 22, ffmpeg, ffprobe, git: acharGitBash(), claude: !!claudeExe(), claudeCode,
    hyperframes: hfChecagem, plugin: pluginHyperframes(), python, pythonExe: py?.exe || null, pacotes: py ? pacotesPython(py) : null, modelo: modeloWhisper(),
    skillAssistir: fs.existsSync(path.join(HOME, ".claude", "skills", "assistir-video", "SKILL.md")), premiere: premiereNestePC(), mod,
  };
}
// perfil de outro PC (mesmo editor) escolhido no assistente: guardado fora do programa até o "Instalar"
const PERFIL_INSTALACAO = path.join(APP, ".instalacao-perfil.json");
function receberPerfil(d) {
  if (d?.escopo === "equipe") throw Object.assign(new Error("este arquivo é o programa limpo (pacote antigo da equipe), não um perfil. Em Configuração do outro PC, use “Meu perfil”."), { code: 400 });
  const r = importarConfig(d, false);
  if (!r.editorArquivo) throw Object.assign(new Error("o perfil não diz de quem é (exportado sem editor definido)"), { code: 400 });
  fs.writeFileSync(PERFIL_INSTALACAO, JSON.stringify(d), "utf8");
  CONFIG.instalacao = { ...(CONFIG.instalacao || {}), perfil: PERFIL_INSTALACAO }; salvarConfig();
  const skill = Object.keys(d.claude?.skills || {})[0] || null;
  return { editor: r.editorArquivo, exportadoEm: r.exportadoEm || null, computador: r.origem?.computador || "", receitas: (d.receitas || []).length, skill, licoes: skill ? contarLicoes(d.claude.skills[skill]) : 0 };
}
function contarLicoes(arqs) {
  try { const t = Buffer.from(arqs["SKILL.md"] || "", "base64").toString("utf8"); const m = t.match(/^## [^\n]*Liç[õo]es[^\n]*\n([\s\S]*?)(?=\n## |(?![\s\S]))/m); return m ? m[1].split("\n").filter((l) => /^\s*-\s/.test(l) && !/\(vazio\)/.test(l)).length : 0; } catch { return 0; }
}
function esquecerPerfil() { fs.rmSync(PERFIL_INSTALACAO, { force: true }); if (CONFIG.instalacao?.perfil) { delete CONFIG.instalacao.perfil; salvarConfig(); } }
function poeRaiz(lista, p) {
  const atuais = (lista || []).filter(raizValida);
  return atuais.some((r) => mesmo(rootPath(r), p)) ? atuais : [...atuais, { label: path.basename(p) || p, path: p }];
}
// aplica o que o editor escolheu no assistente; cada passo é independente (um erro não impede os outros)
async function concluirInstalacao(b) {
  const passos = [], ok = (t) => passos.push({ ok: true, t }), falha = (t, e) => passos.push({ ok: false, t, erro: String(e?.message || e) });
  const i = CONFIG.instalacao || {};
  if (i.pacote && fs.existsSync(i.pacote)) {
    try { const d = JSON.parse(fs.readFileSync(i.pacote, "utf8")); importarConfig({ ...d, codigo: null }, true); ok("Regras do programa instaladas"); }
    catch (e) { falha("Regras do programa", e); }
  }
  // perfil trazido de outro PC do mesmo editor: gosto, lições, receitas e a seção pessoal das regras (o programa e as pastas não vêm)
  if (b.perfil && fs.existsSync(PERFIL_INSTALACAO)) {
    try { const d = JSON.parse(fs.readFileSync(PERFIL_INSTALACAO, "utf8")); const r = importarConfig(d, true, false, true);
      if (r.outroEditor) throw new Error(`o perfil é de ${r.editorArquivo} e este PC já é de ${r.editorAqui}; só a parte da equipe entrou`);
      ok(`Perfil de ${r.editorArquivo} trazido do outro PC${r.receitasNovas ? ` (${r.receitasNovas} receita(s))` : ""}`); }
    catch (e) { falha("Perfil do outro PC", e); }
  }
  if (b.perfil === false || b.perfil == null) { try { esquecerPerfil(); } catch {} }
  if (String(b.nome || "").trim()) {
    try { const r = definirEditor(b.nome); ok(`Perfil de ${r.nome} pronto (skill ${r.skill})`); } catch (e) { falha("Perfil do editor", e); }
  }
  if (b.projetos) {
    try { const p = path.resolve(String(b.projetos)); fs.mkdirSync(p, { recursive: true }); CONFIG.roots = poeRaiz(CONFIG.roots, p); ok("Pasta de projetos: " + p); } catch (e) { falha("Pasta de projetos", e); }
  }
  if (b.audio) {
    try { const p = path.resolve(String(b.audio)); if (!fs.existsSync(p)) throw new Error("a pasta não existe"); CONFIG.audioRoots = poeRaiz(CONFIG.audioRoots, p); ok("Pasta de áudio: " + p); } catch (e) { falha("Pasta de áudio", e); }
  } else CONFIG.audioRoots = (CONFIG.audioRoots || []).filter(raizValida);
  const o = b.opcoes || {};
  if (o.startup === false) { try { fs.rmSync(ATALHO_STARTUP, { force: true }); ok("O EditClau não liga sozinho com o Windows"); } catch (e) { falha("Tirar da inicialização do Windows", e); } }
  else if (fs.existsSync(ATALHO_STARTUP)) ok("Liga sozinho com o Windows");
  else falha("Ligar junto com o Windows", "o atalho não foi criado; dê dois cliques de novo no Instalar EditClau.cmd");
  if (o.desktop === false) { try { for (const f of atalhosDesktop()) fs.rmSync(f, { force: true }); ok("Sem atalho na Área de Trabalho"); } catch (e) { falha("Tirar o atalho da Área de Trabalho", e); } }
  else if (atalhosDesktop().some((f) => fs.existsSync(f))) ok("Atalho EditClau na Área de Trabalho");
  else falha("Atalho na Área de Trabalho", "o atalho não foi criado; dê dois cliques de novo no Instalar EditClau.cmd");
  if (premiereNestePC()) { try { const r = instalarPainelPremiere(true); ok("Painel do Premiere instalado (reabra o Premiere)" + (r.pasta ? "" : "")); } catch (e) { falha("Painel do Premiere", e); } }
  if (o.mod) { try { instalarMod(); ok("Faixa de consumo do Claude ligada"); } catch (e) { falha("Faixa de consumo do Claude", e); } }
  // Git portátil (fora do lugar padrão): o Claude Code acha o Bash por CLAUDE_CODE_GIT_BASH_PATH nas configurações dele
  if (acharGitBash() && dentro(acharGitBash(), FERR)) { try { ligarGitBashNoClaude(); ok("Git Bash portátil ligado no Claude"); } catch (e) { falha("Git Bash portátil no Claude", e); } }
  if (o.hyperframes) { try { const mudou = configurarPluginHyperframes(); ok(mudou ? "HyperFrames ligado no Claude (instala ao abrir o Claude)" : "HyperFrames já estava ligado no Claude"); } catch (e) { falha("HyperFrames no Claude", e); } }
  const { perfil: _p, ...resto } = { ...i, ...(CONFIG.instalacao || {}) };
  CONFIG.instalacao = { ...resto, pendente: false, concluida: new Date().toISOString() };
  salvarConfig(); scanCache.t = 0; audioScan.t = 0;
  fs.rmSync(PERFIL_INSTALACAO, { force: true });
  return { passos, estado: estadoInstalacao() };
}
// ---------------------------------------------------------------- ferramentas portáteis no kit (15/11/2026)
// Para os PCs da empresa (sem administrador, com antivírus): o kit pode levar Node, FFmpeg, Git, Python com os pacotes,
// o Chrome do HyperFrames, o modelo de transcrição e os módulos do EditClau, copiados DESTE PC (só leitura de arquivos,
// nada é baixado nem executado). Cada um vira ferramentas/<id>.zip dentro do kit e o "Instalar EditClau.cmd" descompacta
// com o tar.exe do Windows em %LOCALAPPDATA%\EditClau\ferramentas (ou no lugar que a ferramenta procura). Os .zip das
// ferramentas ficam guardados em .kit-ferramentas/ (fora do pacote) e só são refeitos quando a origem muda.
const KIT_CACHE = path.join(APP, ".kit-ferramentas");
const SYS32 = path.join(process.env.SystemRoot || "C:\\Windows", "System32");
// arquivos de uma pasta como itens de zip: { nome relativo (com prefixo), abs, tamanho, mtime }
function itensDaPasta(dir, prefixo = "", pular = null) {
  const out = [];
  const andar = (d, rel) => { let l = []; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of l) { const r = rel ? rel + "/" + e.name : e.name, f = path.join(d, e.name);
      if (pular && pular.test(r + (e.isDirectory() ? "/" : ""))) continue;
      if (e.isDirectory()) andar(f, r);
      else if (e.isFile() || e.isSymbolicLink()) { try { const st = fs.statSync(f); if (st.isFile()) out.push({ nome: prefixo + r, abs: f, tamanho: st.size, mtime: st.mtimeMs }); } catch {} } } };
  andar(dir, "");
  return out;
}
function fontesFerramentas() {
  const py = acharPython(), bash = acharGitBash();
  let ff = noPath("ffmpeg.exe"); try { if (ff) ff = fs.realpathSync(ff); } catch {}
  const hub = process.env.HF_HUB_CACHE || path.join(process.env.HF_HOME || path.join(os.homedir(), ".cache", "huggingface"), "hub");
  const L = {};
  L.node = { nome: "Node.js", para: "Servidor do EditClau, HyperFrames e scripts", origem: path.dirname(process.execPath), destino: "%LOCALAPPDATA%\\EditClau\\ferramentas\\node",
    itens: () => itensDaPasta(path.dirname(process.execPath)) };
  L.ffmpeg = { nome: "FFmpeg", para: "Render, faixas, cortes e prévias do banco", origem: ff ? path.dirname(ff) : null, destino: "%LOCALAPPDATA%\\EditClau\\ferramentas\\ffmpeg", motivo: "FFmpeg não encontrado neste PC",
    itens: () => itensDaPasta(path.dirname(ff), "", /^(?!(ffmpeg|ffprobe)\.exe$|[^/]+\.dll$)/i) };
  L.git = { nome: "Git (Git Bash)", para: "Scripts do banco visual e comandos do Claude", origem: bash ? path.resolve(bash, "..", "..") : null, destino: "%LOCALAPPDATA%\\EditClau\\ferramentas\\git", motivo: "Git não encontrado neste PC",
    itens: () => itensDaPasta(path.resolve(bash, "..", ".."), "", /^(usr|mingw64)\/share\/(doc|man|info|gtk-doc)\/|^unins\d+\.(exe|dat)$/i) };
  // Python: a pasta do Python + os pacotes da pasta do usuário (pip --user) dentro do Lib/site-packages do portátil,
  // e as DLLs do Visual C++ ao lado do python.exe (o ctranslate2 do faster-whisper precisa delas; num PC zerado podem faltar)
  const pk = py ? pacotesPython(py) : null, pkOk = !!pk && Object.values(pk).every(Boolean);
  L.python = { nome: "Python com yt-dlp, faster-whisper e numpy", para: "Assistir, baixar e transcrever vídeos de links e cadastrar referências", origem: py?.dir || null, destino: "%LOCALAPPDATA%\\EditClau\\ferramentas\\python",
    motivo: !py ? "Python não encontrado neste PC" : "faltam pacotes neste PC: " + Object.keys(pk || {}).filter((k) => !pk[k]).join(", "), ok: pkOk,
    itens: () => {
      const mapa = new Map(), add = (l) => { for (const i of l) mapa.set(i.nome.toLowerCase(), i); };
      add(itensDaPasta(py.dir, "", /(^|\/)__pycache__\/|^Lib\/test\/|^Lib\/idlelib\/|^Doc\/|\.pyc$/i));
      const user = py.menor ? path.join(process.env.APPDATA || path.join(HOME, "AppData", "Roaming"), "Python", "Python3" + py.menor, "site-packages") : null;
      if (user && fs.existsSync(user)) add(itensDaPasta(user, "Lib/site-packages/", /(^|\/)__pycache__\/|\.pyc$/i));
      for (const dll of ["msvcp140.dll", "msvcp140_1.dll", "msvcp140_2.dll", "vcruntime140.dll", "vcruntime140_1.dll", "concrt140.dll", "vcomp140.dll"]) {
        const f = path.join(SYS32, dll); if (!mapa.has(dll) && fs.existsSync(f)) { const st = fs.statSync(f); mapa.set(dll, { nome: dll, abs: f, tamanho: st.size, mtime: st.mtimeMs }); } }
      return [...mapa.values()];
    } };
  const chrome = path.join(os.homedir(), ".cache", "hyperframes", "chrome");
  L.chrome = { nome: "Chrome do HyperFrames", para: "Renderizar e tirar quadros (senão baixa ~150 MB na primeira vez)", origem: chromeHyperframes() ? chrome : null, destino: "%USERPROFILE%\\.cache\\hyperframes\\chrome", motivo: "o HyperFrames ainda não baixou o Chrome neste PC",
    itens: () => itensDaPasta(chrome) };
  const mod = path.join(hub, "models--Systran--faster-whisper-medium");
  L.modelo = { nome: "Modelo de transcrição (faster-whisper medium)", para: "Transcrever sem baixar ~1,5 GB na primeira vez", origem: modeloWhisper() ? mod : null, destino: "%USERPROFILE%\\.cache\\huggingface\\hub", motivo: "o modelo ainda não foi baixado neste PC",
    itens: () => itensDaPasta(mod, "models--Systran--faster-whisper-medium/", /^(blobs|\.no_exist|trees)\//i) };
  const nm = path.join(APP, "node_modules");
  L.modulos = { nome: "Módulos do EditClau (seletores de pasta)", para: "Dispensa o npm install, que precisa da internet", origem: fs.existsSync(nm) ? nm : null, destino: "pasta do EditClau\\node_modules", motivo: "sem node_modules neste EditClau",
    itens: () => itensDaPasta(nm) };
  // recorte de pessoa (29/11/2026, regras/recorte.md): EffectCraft portátil + modelo SAM 2.1 Tiny, só o CLI (o app gráfico fica)
  const ec = path.join(FERR, "effectcraft"), ecOk = fs.existsSync(path.join(ec, "effectcraft-cli.exe")) && fs.existsSync(path.join(ec, "EffectCraftData", "models", "sam2.1-hiera-tiny.safetensors"));
  L.effectcraft = { nome: "EffectCraft com os modelos SAM 2.1 e MediaPipe (em teste)", para: "Recortar a pessoa (recorte.js), seguir o movimento (rastreio.js), o rosto (rosto.js), estabilizar (estabilizar.js), câmera lenta (camera-lenta.js), arte presa à cena (camera3d.js) e efeitos do motion (efeito.js)", origem: ecOk ? ec : null, destino: "%LOCALAPPDATA%\\EditClau\\ferramentas\\effectcraft",
    motivo: "o EffectCraft ou o modelo SAM 2.1 não está instalado neste PC", padrao: false,
    itens: () => itensDaPasta(ec, "", /^effectcraft\.exe$|^EffectCraftData\/(?!models\/)./i) };
  // toda ferramenta portátil do ferramentas.json (formato zip, com destino) que não tem item próprio acima entra sozinha no kit
  // (09/12/2026, pedido do editor: o que muda no EditClau tem que valer também no Gerar instalador). Vai como ferramentas/ferr-<destino>.zip
  // e o Instalar EditClau.cmd descompacta todo ferr-*.zip em %LOCALAPPDATA%\EditClau\ferramentas\<destino>: ferramenta nova não pede mexida aqui.
  let manif = []; try { manif = require(path.join(APP, "ferramentas.js")).lerManifesto(APP); } catch {}
  for (const it of manif) {
    if (L[it.id] || it.formato !== "zip" || !it.destino || !/^[\w-]+$/.test(it.destino)) continue;
    const d = path.join(FERR, it.destino), ok = !!FERR_TEM[it.id] && FERR_TEM[it.id](it) && fs.existsSync(d);
    L[it.id] = { nome: it.nome, para: it.para ? it.para[0].toUpperCase() + it.para.slice(1) : "", origem: ok ? d : null, destino: "%LOCALAPPDATA%\\EditClau\\ferramentas\\" + it.destino,
      motivo: it.nome + " não está instalado neste PC (Configuração → Baixar o que falta)", padrao: !!it.kit, zipKit: "ferr-" + it.destino,
      // o electron.exe original guardado pela troca de nome e ícone (marcarJanela) fica fora do kit: o do kit já vai com a marca
      // o resources/app (janelaSemArgumento) também: leva o caminho deste PC e o servidor do outro PC refaz ao ligar
      itens: () => itensDaPasta(d, "", /\.(parcial|zip)$|^electron-(original|novo)[\w-]*\.exe$|^resources\/app\//i) };
  }
  return L;
}
// assinatura da origem (quantidade, tamanho e data mais nova): o .zip guardado só é refeito quando ela muda
const assinaturaItens = (it) => require("crypto").createHash("sha1").update(it.length + ":" + it.reduce((s, i) => s + i.tamanho, 0) + ":" + Math.round(it.reduce((m, i) => Math.max(m, i.mtime || 0), 0))).digest("hex").slice(0, 12);
let ferrCache = { t: 0, lista: null };
function listarFerramentasKit(forcar) {
  if (!forcar && ferrCache.lista && Date.now() - ferrCache.t < 60000) return ferrCache.lista;
  const L = fontesFerramentas(), lista = [];
  for (const [id, f] of Object.entries(L)) {
    const disponivel = !!f.origem && f.ok !== false;
    let tamanho = 0, arquivos = 0, pronto = false;
    if (disponivel) { try { const it = f.itens(); tamanho = it.reduce((s, i) => s + i.tamanho, 0); arquivos = it.length; pronto = fs.existsSync(path.join(KIT_CACHE, `${id}-${assinaturaItens(it)}.zip`)); } catch {} }
    lista.push({ id, nome: f.nome, para: f.para, origem: f.origem, destino: f.destino, disponivel, motivo: disponivel ? null : f.motivo, tamanho, arquivos, pronto, padrao: f.padrao !== false });
  }
  ferrCache = { t: Date.now(), lista };
  return lista;
}
// .zip de uma ferramenta (do cache se a origem não mudou)
async function zipFerramenta(id, onProgresso) {
  const f = fontesFerramentas()[id]; if (!f?.origem || f.ok === false) throw new Error(`${f?.nome || id}: ${f?.motivo || "indisponível"}`);
  const it = f.itens(), alvo = path.join(KIT_CACHE, `${id}-${assinaturaItens(it)}.zip`);
  if (fs.existsSync(alvo)) return alvo;
  fs.mkdirSync(KIT_CACHE, { recursive: true });
  for (const n of fs.readdirSync(KIT_CACHE)) if (n.startsWith(id + "-")) fs.rmSync(path.join(KIT_CACHE, n), { force: true });
  await criarZip(alvo + ".parcial", it, { onProgresso });
  fs.renameSync(alvo + ".parcial", alvo);
  return alvo;
}
// kit de instalação: um .zip com o "Instalar EditClau.cmd", o instalador, o programa limpo desta versão e as ferramentas escolhidas
async function gerarInstalador(destino, ferramentas = [], job = null) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "editclau-kit-"));
  const etapa = (t) => { if (job) Object.assign(job, { etapa: t, feito: 0, total: 0, arquivo: "" }); };
  const prog = (p) => { if (job) Object.assign(job, { feito: p.feito, total: p.total, arquivo: p.arquivo }); };
  try {
    etapa("Programa e regras");
    await prepararLeves();
    const pacote = path.join(tmp, "pacote-equipe.json");
    fs.writeFileSync(pacote, JSON.stringify(exportarConfig("equipe")), "utf8");
    const raiz = "EditClau-instalador/", src = path.join(APP, "instalador");
    const item = (nome, abs) => { const st = fs.statSync(abs); return { nome: raiz + nome, abs, tamanho: st.size, mtime: st.mtimeMs }; };
    const itens = [item("Instalar EditClau.cmd", path.join(src, "Instalar EditClau.cmd")), item("LEIA-ME.txt", path.join(src, "LEIA-ME.txt")),
      item("instalador/instalar.js", path.join(src, "instalar.js")), item("instalador/atalhos.vbs", path.join(src, "atalhos.vbs")), item("instalador/caminhos.vbs", path.join(src, "caminhos.vbs")), item("pacote-equipe.json", pacote)];
    const fontes = fontesFerramentas();
    for (const id of ferramentas) {
      if (!fontes[id]) continue;
      etapa("Preparando " + fontes[id].nome);
      itens.push(item(`ferramentas/${fontes[id].zipKit || id}.zip`, await zipFerramenta(id, prog)));
    }
    etapa("Juntando o instalador");
    const parcial = destino + ".parcial";
    await criarZip(parcial, itens, { onProgresso: prog });
    fs.renameSync(parcial, destino);
    ferrCache.t = 0;
    return { path: destino, tamanho: fs.statSync(destino).size };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
let kitJob = null; // geração do kit em andamento: { estado, etapa, feito, total, arquivo, saida, tamanho, erro }

// ---------------------------------------------------------------- atalho duplicado do aplicativo (15/11/2026)
function limparAtalhoDuplicado(simular = false) {
  const dirs = [...new Set(atalhosDesktop().map((f) => path.dirname(f)))].filter((d) => fs.existsSync(d)), apagados = [];
  const tem = (buf, t) => buf.includes(Buffer.from(t, "utf16le")) || buf.includes(Buffer.from(t, "latin1"));
  for (const d of dirs) {
    let nomes = []; try { nomes = fs.readdirSync(d).filter((n) => /^EditClau( \(\d+\))?\.lnk$/i.test(n)); } catch { continue; }
    const ler = (n) => { try { return fs.readFileSync(path.join(d, n)); } catch { return Buffer.alloc(0); } };
    const nosso = nomes.filter((n) => tem(ler(n), "EditClau.vbs"));
    if (!nosso.length) continue;                          // sem o nosso, o do navegador fica (senão não sobra atalho)
    for (const n of nomes) { const b = ler(n); if (!nosso.includes(n) && (tem(b, "chrome_proxy") || tem(b, "msedge_proxy") || tem(b, "--app-id"))) { if (!simular) fs.rmSync(path.join(d, n), { force: true }); apagados.push(path.join(d, n)); } }
  }
  return { apagados };
}
setTimeout(() => { try { limparAtalhoDuplicado(); } catch {} }, 8000);

// ---------------------------------------------------------------- desinstalar (15/11/2026)
// Configuração → Desinstalar. O EditClau não instala nada na máquina (sem administrador), mas espalha coisas pelo usuário:
// ferramentas portáteis e PATH, atalhos, regras/skills/mod/ajustes no ~/.claude, painel do Premiere e caches. O servidor
// apaga o que pode com fs (nunca projetos, entregas nem pastas de áudio/encerramentos) e escreve na Área de Trabalho
// "Terminar desinstalação do EditClau.cmd" para o editor rodar: ele desliga o servidor, tira as ferramentas do PATH do
// usuário e apaga a pasta do programa e as ferramentas (o servidor não apaga a si mesmo nem chama cmd/wscript: antivírus).
const DESINST_CONFIRMA = "DESINSTALAR";
function pastasProtegidas() {
  let enc = []; try { enc = lerEnc().pastas.map((p) => p.caminho); } catch {}
  return [...(CONFIG.roots || []), ...(CONFIG.audioRoots || []), ...(CONFIG.rootsDesign || [])].map(rootPath)
    .concat(CONFIG.avulsos || [], CONFIG.avulsosDesign || [], enc).filter(Boolean).map((p) => path.resolve(String(p)));
}
const tamanhoDe = (p) => { try { const st = fs.statSync(p); return st.isDirectory() ? tamanhoDir(p) : st.size; } catch { return 0; } };
function npxHyperframes() {
  const base = path.join(process.env.LOCALAPPDATA || path.join(HOME, "AppData", "Local"), "npm-cache", "_npx"), out = [];
  try { for (const d of fs.readdirSync(base)) { try { const pj = JSON.parse(fs.readFileSync(path.join(base, d, "package.json"), "utf8")); if (pj.dependencies && Object.keys(pj.dependencies).length === 1 && pj.dependencies.hyperframes) out.push(path.join(base, d)); } catch {} } } catch {}
  return out;
}
function planoDesinstalar() {
  const ed = editorAtual(), prot = pastasProtegidas();
  const hub = process.env.HF_HUB_CACHE || path.join(process.env.HF_HOME || path.join(os.homedir(), ".cache", "huggingface"), "hub");
  const existe = (p) => { try { fs.lstatSync(p); return true; } catch { return false; } };
  const g = (id, nome, detalhe, alvos, extra = {}) => {
    alvos = alvos.filter(existe);
    const bloqueados = alvos.filter((a) => prot.some((p) => dentro(p, a)));   // alvo que contém projeto/áudio: nunca apaga
    const livres = alvos.filter((a) => !bloqueados.includes(a));
    return { id, nome, detalhe, alvos: livres, bloqueados, tamanho: livres.reduce((s, a) => s + tamanhoDe(a), 0), ...extra };
  };
  const md = lerClaudeMd(), temEquipe = secoesMd(md).some(ehEquipe);
  let s = {}; try { s = lerSettingsClaude(); } catch {}
  const plano = [
    g("programa", "Programa EditClau", "A pasta do programa: configuração, cópias de segurança, logs, caches e as cópias dos arquivos arrastados para as Marcas.", [APP], { padrao: true, final: true }),
    g("ferramentas", "Ferramentas portáteis", "Node, FFmpeg, Git e Python portáteis do instalador, e as entradas deles no PATH do usuário.", [path.dirname(FERR)], { padrao: true, final: true, aviso: "Se outro programa usa esse Node ou Python, ele deixa de achá-los." }),
    g("atalhos", "Atalhos", "EditClau na Área de Trabalho e “EditClau (servidor)” na Inicialização do Windows.", [ATALHO_STARTUP, ...atalhosDesktop()], { padrao: true }),
    g("claude", "EditClau no Claude", "As regras do EditClau no CLAUDE.md, a faixa de consumo (mod), a skill assistir-video e os ajustes do EditClau no settings.json do Claude.", [MOD_DEST, pastaSkill("assistir-video")], { padrao: true, regras: temEquipe }),
    g("premiere", "Painel do Premiere", "O painel EditClau nas extensões da Adobe.", [pastaPainelPremiere()], { padrao: true }),
    g("caches", "Caches de vídeo e transcrição", "O Chrome do HyperFrames, o HyperFrames guardado pelo npx e o modelo de transcrição.", [path.join(os.homedir(), ".cache", "hyperframes", "chrome"), ...npxHyperframes(), ...["medium", "small", "base"].map((t) => path.join(hub, "models--Systran--faster-whisper-" + t))], { padrao: true, aviso: "Se você usa o HyperFrames fora do EditClau, ele baixa de novo na próxima vez." }),
    g("plugin", "Plugin HyperFrames no Claude", "As skills de vídeo do HyperFrames ligadas no Claude.", [], { padrao: false, ligado: !!s.enabledPlugins?.["hyperframes@hyperframes"], aviso: "Só marque se não usa as skills de vídeo fora do EditClau." }),
    g("pessoal", "Banco visual e seu perfil de editor", `O banco visual, as marcas e a skill pessoal${ed.skill ? ` (${ed.skill})` : ""}, com o seu gosto e as lições das revisões.`, [pastaBanco(), ...(ed.skill ? [pastaSkill(ed.skill)] : [])], { padrao: false, aviso: "Some deste PC o que o Claude aprendeu com você. Deixe marcado “Salvar meu perfil antes”." }),
  ];
  return { grupos: plano.filter((x) => x.alvos.length || x.bloqueados.length || x.regras || x.ligado), protegidas: prot, confirma: DESINST_CONFIRMA, editor: ed.nome || "" };
}
// escreve o .cmd final (Área de Trabalho) e o .vbs que limpa o PATH do usuário (pasta temporária)
function scriptFinalDesinstalar(grupos, destinoDir) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "editclau-desinstalar-"));
  const vbs = path.join(tmp, "limpar-path.vbs");
  fs.writeFileSync(vbs, [
    "' Tira do PATH do usuario as pastas das ferramentas portateis do EditClau (HKCU, sem administrador; mantem REG_EXPAND_SZ)",
    "Option Explicit", "Dim sh, ferr, v, partes, i, novo, tirou", 'Set sh = CreateObject("WScript.Shell")',
    'ferr = LCase(sh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\\EditClau\\ferramentas")',
    "On Error Resume Next", 'v = sh.RegRead("HKCU\\Environment\\Path")', "If Err.Number = 0 Then",
    "  Err.Clear", '  partes = Split(v, ";")', '  novo = ""', "  tirou = False", "  For i = 0 To UBound(partes)",
    '    If InStr(1, LCase(Trim(partes(i))), ferr, 0) = 1 Then', "      tirou = True", "    ElseIf Trim(partes(i)) <> \"\" Then", '      If novo <> "" Then novo = novo & ";"', "      novo = novo & partes(i)", "    End If", "  Next",
    '  If tirou Then sh.RegWrite "HKCU\\Environment\\Path", novo, "REG_EXPAND_SZ"', "End If", "Err.Clear",
    'sh.RegDelete "HKCU\\Environment\\EDITCLAU_FERRAMENTAS"', ""].join("\r\n"), "latin1");
  const tem = (id) => grupos.includes(id), q = (p) => `"${p}"`;
  const linhas = ["@echo off", "chcp 65001 >nul", "title Terminar a desinstalacao do EditClau", "echo.",
    "echo   Terminando a desinstalacao do EditClau...", "echo.",
    `if exist ${q(path.join(APP, "Parar EditClau.vbs"))} wscript ${q(path.join(APP, "Parar EditClau.vbs"))} /silencioso`,
    "timeout /t 3 /nobreak >nul"];
  if (tem("ferramentas")) linhas.push("echo   - tirando as ferramentas portateis do PATH", `wscript ${q(vbs)}`, "echo   - apagando as ferramentas portateis", `rmdir /s /q ${q(path.dirname(FERR))} 2>nul`,
    `if exist ${q(path.dirname(FERR))} echo     Ficaram arquivos em ${path.dirname(FERR)}: feche o que estiver usando e apague a pasta.`);
  if (tem("programa")) linhas.push("echo   - apagando a pasta do programa", `rmdir /s /q ${q(APP)} 2>nul`,
    `if exist ${q(APP)} echo     Ficaram arquivos em ${APP}: feche o que estiver usando e apague a pasta.`);
  linhas.push("echo.", "echo   Pronto: o EditClau foi desinstalado. Seus projetos e entregas continuam onde estavam.", "echo   Aperte uma tecla para fechar.", "pause >nul",
    `(goto) 2>nul & rmdir /s /q ${q(tmp)} & del "%~f0"`, "");
  const cmd = path.join(destinoDir, "Terminar desinstalação do EditClau.cmd");
  fs.writeFileSync(cmd, linhas.join("\r\n"), "utf8");
  return { cmd, tmp };
}
async function executarDesinstalar(b) {
  if (String(b.confirmacao || "").trim().toUpperCase() !== DESINST_CONFIRMA) throw Object.assign(new Error(`escreva ${DESINST_CONFIRMA} para confirmar`), { code: 400 });
  const simular = !!b.simular, plano = planoDesinstalar(), pedidos = new Set((b.grupos || []).map(String));
  const grupos = plano.grupos.filter((x) => pedidos.has(x.id));
  const feitos = [], falhas = [], acoes = [];
  const rm = (p) => { acoes.push("apagar " + p); if (!simular) fs.rmSync(p, { recursive: true, force: true }); };
  // 1) o perfil, antes de tudo (com o banco e as lições), na pasta Documentos
  let perfil = null;
  if (b.salvarPerfil) {
    try { await prepararLeves(); const dia = new Date().toISOString().slice(0, 10);
      perfil = path.join(HOME, "Documents", `EditClau-perfil-${slug(editorAtual().nome || "editor")}-${dia}.json`);
      acoes.push("salvar perfil em " + perfil); if (!simular) fs.writeFileSync(perfil, JSON.stringify(exportarConfig("perfil")), "utf8"); feitos.push("Perfil salvo em " + perfil); }
    catch (e) { falhas.push({ t: "Salvar o perfil", erro: e.message }); if (grupos.some((x) => x.id === "pessoal")) throw Object.assign(new Error("não consegui salvar o perfil (" + e.message + "); nada foi apagado"), { code: 500 }); }
  }
  // 2) o que o servidor apaga já (fs); programa e ferramentas ficam para o .cmd final
  for (const gr of grupos) {
    if (gr.final) continue;
    try {
      if (gr.id === "claude" || gr.id === "pessoal") {
        const secs = secoesMd(lerClaudeMd()), fica = secs.filter((s) => !(gr.id === "claude" ? ehEquipe(s) : ehPessoal(s)));
        if (fica.length !== secs.length) { acoes.push(`tirar ${secs.length - fica.length} seção(ões) do CLAUDE.md`); if (!simular) { fs.copyFileSync(CLAUDE_MD, CLAUDE_MD + ".bak-editclau"); fs.writeFileSync(CLAUDE_MD, fica.map((s) => s.texto).join("\n\n") + (fica.length ? "\n" : ""), "utf8"); } }
      }
      if (gr.id === "claude" || gr.id === "plugin") {
        const s = lerSettingsClaude(); let mudou = false;
        if (gr.id === "claude") {
          const dirs = pastasDoMod(s), resto = dirs.filter((x) => !mesmo(x.replace(/^~/, HOME), MOD_DEST));
          if (resto.length !== dirs.length) { s.env = { ...(s.env || {}) }; if (resto.length) s.env.CLAUDE_CODE_PLUGIN_DIRS = resto.join(path.delimiter); else delete s.env.CLAUDE_CODE_PLUGIN_DIRS; mudou = true; }
          if (s.env?.CLAUDE_CODE_GIT_BASH_PATH && dentro(s.env.CLAUDE_CODE_GIT_BASH_PATH, FERR)) { delete s.env.CLAUDE_CODE_GIT_BASH_PATH; mudou = true; }
          if (s.env && !Object.keys(s.env).length) delete s.env;
        } else {
          if (s.enabledPlugins?.["hyperframes@hyperframes"] != null) { delete s.enabledPlugins["hyperframes@hyperframes"]; mudou = true; }
          if (s.extraKnownMarketplaces?.hyperframes) { delete s.extraKnownMarketplaces.hyperframes; mudou = true; }
        }
        if (mudou) { acoes.push("ajustar ~/.claude/settings.json"); if (!simular) { fs.copyFileSync(MOD_SETTINGS, MOD_SETTINGS + ".bak-editclau"); fs.writeFileSync(MOD_SETTINGS, JSON.stringify(s, null, 2) + "\n", "utf8"); } }
      }
      for (const a of gr.alvos) rm(a);
      feitos.push(gr.nome + (gr.bloqueados.length ? ` (ficou de fora, tem projetos dentro: ${gr.bloqueados.join(", ")})` : ""));
    } catch (e) { falhas.push({ t: gr.nome, erro: e.message }); }
  }
  // 3) o passo final, que o editor roda (desliga o servidor, PATH, pasta do programa e ferramentas)
  let final = null;
  const finais = grupos.filter((x) => x.final && x.alvos.length).map((x) => x.id);
  if (finais.length) {
    const area = simular ? fs.mkdtempSync(path.join(os.tmpdir(), "editclau-desinst-teste-")) : [path.join(HOME, "Desktop"), path.join(HOME, "OneDrive", "Desktop"), path.join(HOME, "OneDrive", "Área de Trabalho"), HOME].find((d) => fs.existsSync(d));
    final = scriptFinalDesinstalar(finais, area);
    acoes.push("script final em " + final.cmd);
    // o Explorador abre o "Terminar desinstalação" sozinho, um instante depois da resposta (o script desliga este servidor);
    // é o mesmo que dois cliques no arquivo, então o EditClau não chama cmd nem wscript (antivírus). O arquivo fica na Área de
    // Trabalho caso algo impeça.
    if (!simular) { const cmd = final.cmd; setTimeout(() => spawn("explorer.exe", [cmd], { detached: true, windowsHide: true }).on("error", () => {}).unref(), 2500); }
  }
  if (!simular && grupos.some((x) => x.id === "programa")) { CONFIG.instalacao = { ...(CONFIG.instalacao || {}), desinstalando: new Date().toISOString() }; try { salvarConfig(); } catch {} }
  return { simulado: simular, feitos, falhas, final: final?.cmd || null, perfil, acoes, finais };
}
// escopo "equipe" (nome antigo; hoje = programa limpo): código + regras do programa, sem banco, marcas nem nada de editor (vai no instalador)
// escopo "perfil" (05/12/2026): só o que é do editor e não vai no GitHub (skill pessoal, seção "Editor deste PC", banco visual,
// marcas, receitas, favoritos, pessoal/). Programa e regras da equipe andam só pelo GitHub.
// Pastas e caminhos (raízes de projeto e de áudio, nomes e ocultos por pasta, favoritos de áudio) só viajam se o editor pedir
// (comPastas): cada PC tem as suas, e levar as do outro só enche a lista de pastas que não existem.
// o que o editor pode marcar ao exportar o perfil (05/12/2026); sem escolha = tudo
const ITENS_PERFIL = ["estilo", "banco", "marcas", "receitas", "extensoes"];
const itemDoArquivo = (rel) => (rel.startsWith("pessoal/") ? "extensoes" : "marcas");
// de qual dos cinco itens é cada linha do plano de importação (a prévia deixa marcar o que aplicar)
const itemDoRotulo = (rotulo) => (rotulo.startsWith("banco/") ? "banco" : rotulo.startsWith("skills/") || rotulo.startsWith("CLAUDE.md") ? "estilo" : itemDoArquivo(rotulo));
// tamanho de cada item no arquivo (os binários vão em base64: ~4/3 do disco)
function tamanhosPerfil() {
  const peso = (f) => { try { return fs.statSync(f).size; } catch { return 0; } };
  const t = Object.fromEntries(ITENS_PERFIL.map((k) => [k, 0])), ed = editorAtual(), banco = pastaBanco();
  if (ed.skill && fs.existsSync(pastaSkill(ed.skill))) for (const rel of listarArquivos(pastaSkill(ed.skill))) t.estilo += peso(path.join(pastaSkill(ed.skill), rel));
  for (const rel of listarBanco(banco)) {
    const f = path.join(banco, rel);
    try { const st = fs.statSync(f); t.banco += VIDEO_BANCO.test(rel) && st.size >= LEVE_MIN ? peso(leveDe(rel, st)) : st.size; } catch {}
  }
  for (const rel of Object.keys(exportarArquivosPerfil())) t[itemDoArquivo(rel)] += peso(path.join(APP, rel));
  t.receitas = peso(RECEITAS_FILE);
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Math.round((v * 4) / 3)]));
}
function exportarConfig(escopo = "perfil", comPastas = false, itens = null) {
  const leva = (k) => !itens || itens.includes(k);
  const c = CONFIG, ed = editorAtual();
  const base = {
    tipo: "editclau-config", versao: 3, escopo, exportadoEm: new Date().toISOString(), origem: { computador: os.hostname(), usuario: os.userInfo().username },
    editor: escopo === "perfil" ? ed : null,
    leiaMe: escopo === "equipe"
      ? "Programa limpo do EditClau (código e regras do programa; nada de nenhum editor). Importe em EditClau → Projetos → Configuração; não mexe nas pastas nem no perfil do editor."
      : "Perfil do EditClau de " + (ed.nome || "um editor") + " (critério pessoal, seção \"Editor deste PC\", banco visual, marcas, extensões pessoais, receitas). Só o que é pessoal: o programa e as regras da equipe vêm pelo GitHub. Só para os PCs desse mesmo editor. Importe em EditClau → Configuração → Perfil e outro PC.",
    ...(escopo === "equipe" ? { codigo: exportarCodigo() } : {}),
    claude: exportarClaude(escopo, leva),
  };
  if (escopo === "equipe") return base;
  const arquivosPerfil = Object.fromEntries(Object.entries(exportarArquivosPerfil()).filter(([rel]) => leva(itemDoArquivo(rel))));
  return {
    ...base,
    config: {
      comPastas, ignore: c.ignore || [], maxDepth: c.maxDepth, bancoMenuUrl: c.bancoMenuUrl || "",
      ...(comPastas ? {
        roots: raizesPortateis(c.roots), audioRoots: raizesPortateis(c.audioRoots), names: c.names || {}, extraVideos: c.extraVideos || {},
        avulsos: (c.avulsos || []).map(paraPortatil), dispensadas: (c.dispensadas || []).map(paraPortatil),
        banco: paraPortatil(c.banco),
      } : {}),
    },
    receitas: leva("receitas") ? readJson(RECEITAS_FILE, []) : [], receitasEm: dataDe(RECEITAS_FILE),
    arquivosPerfil,
    arquivosPerfilDatas: Object.fromEntries(Object.keys(arquivosPerfil).map((rel) => [rel, dataDe(path.join(APP, rel))])),
    audioFavoritos: comPastas ? (audioData.favoritos || []).map(paraPortatil) : [],
    ...(itens ? { itens } : {}),
  };
}
// pacote do programa (GitHub e instalador): as regras da equipe mudam?
function compararClaude(cl) {
  if (!cl) return null;
  const regras = regrasDoArquivo(cl);
  if (regras == null) return { claudeMd: "não veio" };
  if (!fs.existsSync(CLAUDE_MD)) return { claudeMd: "novo" };
  return { claudeMd: montarClaudeMd(regras, false).replace(/\s+$/, "") !== lerClaudeMd().replace(/\r\n/g, "\n").replace(/\s+$/, "") ? "muda" : "igual" };
}
// grava as regras da equipe que vieram no pacote do programa (a seção pessoal daqui fica); antes, guarda o CLAUDE.md daqui
function aplicarClaude(cl, carimbo) {
  const bak = path.join(APP, "backups", "claude-" + carimbo);
  fs.mkdirSync(bak, { recursive: true });
  if (fs.existsSync(CLAUDE_MD)) fs.copyFileSync(CLAUDE_MD, path.join(bak, "CLAUDE.md"));
  const regras = regrasDoArquivo(cl);
  if (regras != null) { fs.mkdirSync(path.dirname(CLAUDE_MD), { recursive: true }); fs.writeFileSync(CLAUDE_MD, montarClaudeMd(regras, false), "utf8"); }
  return bak;
}
// ---------------------------------------------------------------- importar o perfil: juntar, nunca trocar o novo pelo antigo
// Monta o que cada arquivo do perfil vai fazer aqui (a prévia e o "aplicar" usam o mesmo plano). preferirArquivo = PC novo
// (assistente de boas-vindas): o que o EditClau acabou de criar de fábrica não vale mais que o perfil.
function planoPerfil(d, preferirArquivo) {
  const plano = [], cl = d.claude || {}, banco = pastaBanco(), padrao = Date.parse(d.exportadoEm) || 0;
  const lerBuf = (f) => { try { return fs.readFileSync(f); } catch { return null; } };
  const local = (rel, b64) => {
    let buf = Buffer.from(b64, "base64");
    if (TEXTO.test(rel)) buf = Buffer.from(textoLocal(buf.toString("utf8")), "utf8");
    return buf;
  };
  const igualModelo = (aqui, modelo) => { const m = lerBuf(modelo); return !!aqui && !!m && perfilCore.iguais(modelo, aqui, m); };
  const por = (rotulo, destino, vindo, data, extra = {}) => {
    const aqui = lerBuf(destino);
    const r = perfilCore.decidir({ rel: rotulo, aqui, vindo, dataAqui: dataDe(destino), dataVindo: data || padrao, ...extra, intocado: !!aqui && (preferirArquivo || extra.intocado) });
    if (r.acao !== "igual") plano.push({ rotulo, destino, item: itemDoRotulo(rotulo), ...r });
  };
  for (const [rel, b64] of Object.entries(cl.banco || {})) {
    const destino = path.resolve(banco, rel);
    if (!dentro(destino, banco)) continue; // nunca grava fora da pasta do banco
    // vídeo grande viaja numa cópia leve: o original daqui nunca é trocado por ela
    if (VIDEO_BANCO.test(rel)) { try { if (fs.statSync(destino).size >= LEVE_MIN) continue; } catch {} }
    por("banco/" + rel, destino, local(rel, b64), cl.datas?.["banco/" + rel], { intocado: igualModelo(lerBuf(destino), path.join(APP, "modelos", "banco-visual", rel)) });
  }
  for (const [nome, arqs] of Object.entries(cl.skills || {})) {
    if (!/^editor-[a-z0-9-]+$/.test(nome) || nome === "editor-base") continue;
    const dir = pastaSkill(nome);
    for (const [rel, b64] of Object.entries(arqs)) {
      const destino = path.resolve(dir, rel);
      if (!dentro(destino, dir)) continue;
      const aqui = lerBuf(destino);
      const intocado = rel === "SKILL.md" ? !!aqui && /\*\(vazio/.test(aqui.toString("utf8")) && !/^- \*\*\d{2}\/\d{2}\/\d{4}/m.test(aqui.toString("utf8")) : igualModelo(aqui, path.join(MODELO_PERFIL, rel));
      por("skills/" + nome + "/" + rel, destino, local(rel, b64), cl.datas?.["skills/" + nome + "/" + rel], { licoes: !/(^|\/)backup/i.test(rel), intocado });
    }
  }
  for (const [rel, b64] of Object.entries(d.arquivosPerfil || {})) {
    const destino = path.resolve(APP, rel);
    if (!dentro(destino, APP) || !(PERFIL_ARQS.includes(rel) || PERFIL_DIRS.some((p) => rel.startsWith(p + "/")))) continue;
    por(rel, destino, Buffer.from(b64, "base64"), d.arquivosPerfilDatas?.[rel]);
  }
  // seção "Editor deste PC" do CLAUDE.md
  const regras = regrasDoArquivo(cl), vinda = regras == null ? null : secoesMd(regras).find(ehPessoal);
  if (vinda) {
    const aqui = secoesMd(lerClaudeMd()).find(ehPessoal);
    const nova = !aqui || preferirArquivo ? vinda.texto : perfilCore.somarSecao(aqui.texto, vinda.texto);
    if (!aqui || nova.trim() !== aqui.texto.trim()) {
      const buf = Buffer.from(montarClaudeMd(nova, true), "utf8");
      plano.push({ rotulo: "CLAUDE.md (seção Editor deste PC)", destino: CLAUDE_MD, item: "estilo", acao: aqui ? "soma" : "novo", buf });
    }
  }
  return plano;
}
function resumirPlano(plano, receitas) {
  const de = (a) => plano.filter((p) => p.acao === a).map((p) => p.rotulo);
  const r = { novos: de("novo"), atualizam: de("atualiza"), somam: de("soma"), ficam: de("fica") };
  const porItem = Object.fromEntries(ITENS_PERFIL.filter((k) => k !== "receitas").map((k) => {
    const dele = (a) => plano.filter((p) => p.item === k && p.acao === a).map((p) => p.rotulo);
    return [k, { novos: dele("novo"), atualizam: dele("atualiza"), somam: dele("soma"), ficam: dele("fica") }];
  }));
  return { ...r, porItem, receitas: { novas: receitas.novas, atualizadas: receitas.atualizadas, ficam: receitas.ficam } };
}
// grava o plano; o que for trocado ou somado vai antes para backups/perfil-<data>/
function aplicarPlano(plano, carimbo) {
  const bak = path.join(APP, "backups", "perfil-" + carimbo); let guardou = false;
  const guardar = (de, rotulo) => { const para = path.join(bak, rotulo.replace(/ \(.*\)$/, "")); fs.mkdirSync(path.dirname(para), { recursive: true }); fs.copyFileSync(de, para); guardou = true; };
  for (const p of plano) {
    if (!p.buf) continue;
    if (fs.existsSync(p.destino)) guardar(p.destino, p.rotulo);
    fs.mkdirSync(path.dirname(p.destino), { recursive: true }); fs.writeFileSync(p.destino, p.buf);
    // mantém a data de origem: assim o próximo PC sabe qual é mesmo o mais novo
    if (p.data) { try { fs.utimesSync(p.destino, new Date(), new Date(p.data)); } catch {} }
  }
  return guardou ? bak : null;
}
// lê o arquivo exportado: prévia do que muda (aplicar=false) ou aplica.
// Programa limpo (escopo "equipe", nome antigo; GitHub e instalador): só programa e regras da equipe.
// Perfil: só o que é pessoal, e só do mesmo editor (ou PC sem editor), juntando com o daqui. Perfil antigo que ainda traz o
// programa e as regras da equipe: essas partes são ignoradas.
function importarConfig(d, aplicar, comPastas = false, preferirArquivo = false, itensEscolhidos = null) {
  const escopo = d?.escopo === "equipe" ? "equipe" : "perfil";
  if (!d || d.tipo !== "editclau-config" || (escopo === "perfil" && !d.config)) throw Object.assign(new Error("este arquivo não é uma configuração exportada do EditClau"), { code: 400 });
  const ed = editorAtual(), edArq = String(d.editor?.nome || "").trim();
  const outroEditor = escopo === "perfil" && !!ed.nome && !!edArq && !mesmoEditor(ed.nome, edArq);
  const pessoal = escopo === "perfil" && !outroEditor;
  const resumo = { escopo, editorArquivo: edArq || null, editorAqui: ed.nome || null, outroEditor, origem: d.origem || {}, exportadoEm: d.exportadoEm,
    claude: escopo === "equipe" ? compararClaude(d.claude) : null, codigo: escopo === "equipe" ? compararCodigo(d.codigo) : null,
    programaIgnorado: escopo === "perfil" && !!d.codigo };
  const existe = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
  const raizes = (lista, atuais) => (lista || []).map((r) => { const p = doPortatil(r.path); return { label: r.label || path.basename(p), path: p, existe: existe(p), ja: (atuais || []).some((a) => mesmo(rootPath(a), p)) }; });
  const ic = pessoal ? d.config : null;
  // ip = o mesmo perfil, mas só quando o editor pediu para trazer as pastas (padrão: não traz; cada PC tem as suas)
  const ip = ic && comPastas ? ic : null;
  const roots = ip ? raizes(ip.roots, CONFIG.roots) : [], aroots = ip ? raizes(ip.audioRoots, CONFIG.audioRoots) : [];
  // itensEscolhidos (só ao aplicar): lista dos cinco itens que o editor marcou na prévia; vazio de marca = nada daquele item entra
  const escolheu = (k) => !(aplicar && Array.isArray(itensEscolhidos)) || itensEscolhidos.includes(k);
  let receitas = perfilCore.juntarReceitas(readJson(RECEITAS_FILE, []), ic ? d.receitas : [], dataDe(RECEITAS_FILE), d.receitasEm || Date.parse(d.exportadoEm) || 0);
  if (!escolheu("receitas")) receitas = { ...receitas, novas: [], atualizadas: [] };
  const plano = pessoal ? planoPerfil(d, preferirArquivo).filter((p) => escolheu(p.item)) : [];
  if (pessoal) resumo.perfil = resumirPlano(plano, receitas);
  const favs = ip ? (d.audioFavoritos || []).map(doPortatil).filter((f) => !audioData.favoritos.includes(path.resolve(f)) && fs.existsSync(f)) : [];
  if (ic) Object.assign(resumo, { receitasNovas: receitas.novas.length, pastasNoArquivo: (ic.roots || []).length + (ic.audioRoots || []).length + Object.keys(ic.names || {}).length, trazPastas: !!ip, ...(ip ? { roots, audioRoots: aroots, favoritosNovos: favs.length, nomes: Object.keys(ic.names || {}).length } : {}) });
  if (!aplicar) return resumo;
  if (resumo.codigo?.bloqueado) throw Object.assign(new Error(`o programa do pacote abre PowerShell ou parecido (${resumo.codigo.bloqueado}); o antivírus derrubaria o EditClau. Nada foi aplicado.`), { code: 400 });
  const d0 = new Date(), z = (n) => String(n).padStart(2, "0");
  const carimbo = `${d0.getFullYear()}${z(d0.getMonth() + 1)}${z(d0.getDate())}-${z(d0.getHours())}${z(d0.getMinutes())}${z(d0.getSeconds())}`;
  let bak = null;
  if (ic) {
    bak = path.join(APP, `editclau.config.json.bak-${carimbo}`);
    fs.copyFileSync(path.join(APP, "editclau.config.json"), bak);
    const uniao = (a, b) => [...(a || []), ...(b || []).filter((x) => !(a || []).some((y) => mesmo(y, x)))];
    const caminhos = (l) => (l || []).map(doPortatil);
    const novasRaizes = (lista) => lista.filter((r) => r.existe).map((r) => ({ label: r.label, path: r.path }));
    CONFIG.ignore = [...new Set([...(CONFIG.ignore || []), ...(ic.ignore || [])])];
    if (ip) {
      CONFIG.roots = [...CONFIG.roots, ...novasRaizes(roots.filter((r) => !r.ja))];
      CONFIG.audioRoots = [...(CONFIG.audioRoots || []), ...novasRaizes(aroots.filter((r) => !r.ja))];
      CONFIG.names = { ...(ip.names || {}), ...(CONFIG.names || {}) }; CONFIG.extraVideos = { ...(ip.extraVideos || {}), ...(CONFIG.extraVideos || {}) };
      CONFIG.avulsos = uniao(CONFIG.avulsos, caminhos(ip.avulsos)); CONFIG.dispensadas = uniao(CONFIG.dispensadas, caminhos(ip.dispensadas)); // ocultos nunca vêm: são próprios de cada máquina
    }
    if (!CONFIG.bancoMenuUrl && ic.bancoMenuUrl) CONFIG.bancoMenuUrl = ic.bancoMenuUrl;
    if (!ed.nome && edArq) CONFIG.editor = { nome: edArq, skill: d.editor.skill || "editor-" + slug(edArq) }; // PC novo do mesmo editor
    salvarConfig(); scanCache.t = 0; novasCache.t = 0; audioScan.t = 0;
    if (receitas.novas.length || receitas.atualizadas.length) {
      if (fs.existsSync(RECEITAS_FILE)) fs.copyFileSync(RECEITAS_FILE, RECEITAS_FILE + ".bak-" + carimbo);
      fs.writeFileSync(RECEITAS_FILE, JSON.stringify(receitas.lista, null, 2), "utf8");
    }
    if (favs.length) { audioData.favoritos.push(...favs.map((f) => path.resolve(f))); saveAudioData(); }
  }
  const backupPerfil = plano.length ? aplicarPlano(plano, carimbo) : null;
  if (pessoal) { novasCache.t = 0; scanCache.t = 0; }
  const leiaAntes = lerTexto(path.join(APP, "LEIA-ME.md")), regrasAntes = regrasEquipe(lerClaudeMd());
  const backupClaude = escopo === "equipe" && d.claude ? aplicarClaude(d.claude, carimbo) : null;
  const programa = escopo === "equipe" && d.codigo ? aplicarCodigo(d.codigo, carimbo) : null;
  registrarAtualizacao({
    em: d0.toISOString(), escopo, editor: edArq || null, origem: d.origem || {}, exportadoEm: d.exportadoEm || null, programaDe: d.codigo?.alteradoEm || null,
    arquivos: programa?.arquivos || [], regras: backupClaude ? resumo.claude?.claudeMd : null,
    banco: resumo.perfil ? { novos: resumo.perfil.novos.length, mudam: resumo.perfil.atualizam.length + resumo.perfil.somam.length } : null,
    configuracao: !!ic, novidades: novosItens(leiaAntes, lerTexto(path.join(APP, "LEIA-ME.md"))), regrasNovas: novosItens(regrasAntes, regrasEquipe(lerClaudeMd())),
  });
  return { ...resumo, aplicado: true, backup: bak, backupClaude, backupPerfil, programa, reiniciar: !!programa, puladas: [...roots, ...aroots].filter((r) => !r.existe).map((r) => r.path) };
}
// histórico das atualizações importadas (de cada PC, não viaja no pacote): data e hora, de onde veio, arquivos do
// programa trocados e os itens novos do LEIA-ME e das regras da equipe. Mostrado no botão discreto da tela Projetos.
const ATUALIZACOES_FILE = path.join(APP, "atualizacoes.json");
const lerTexto = (f) => { try { return fs.readFileSync(f, "utf8"); } catch { return ""; } };
const regrasEquipe = (t) => secoesMd(t).filter(ehEquipe).map((s) => s.texto).join("\n");
// itens de lista ("- …") que estão no texto novo e não estavam no antigo (novos ou reescritos), sem markdown
function novosItens(antes, depois) {
  const itens = (t) => String(t || "").replace(/\r\n/g, "\n").split("\n").map((l) => l.trim()).filter((l) => /^[-*]\s/.test(l));
  const ja = new Set(itens(antes));
  return itens(depois).filter((l) => !ja.has(l)).map((l) => {
    const s = l.replace(/^[-*]\s+/, "").replace(/\*\*|`/g, "").replace(/\s+/g, " ");
    return s.length > 140 ? s.slice(0, 137).replace(/\s\S*$/, "") + "…" : s;
  }).slice(0, 25);
}
function registrarAtualizacao(r) {
  const lista = readJson(ATUALIZACOES_FILE, []);
  lista.unshift(r);
  try { fs.writeFileSync(ATUALIZACOES_FILE, JSON.stringify(lista.slice(0, 30), null, 2), "utf8"); } catch {}
}
// sem histórico (atualizações anteriores a ele): remonta pelas pastas backups/app-<data> e claude-<data>
function atualizacoesDosBackups() {
  const dir = path.join(APP, "backups"), carimbos = new Set();
  try { for (const n of fs.readdirSync(dir)) { const m = n.match(/^(?:app|claude)-(\d{8}-\d{6})$/); if (m) carimbos.add(m[1]); } } catch {}
  return [...carimbos].sort().reverse().map((c, i) => {
    const em = new Date(+c.slice(0, 4), +c.slice(4, 6) - 1, +c.slice(6, 8), +c.slice(9, 11), +c.slice(11, 13), +c.slice(13, 15));
    const app = path.join(dir, "app-" + c), cl = path.join(dir, "claude-" + c);
    let arquivos = []; try { arquivos = listarArquivos(app); } catch {}
    // o que mudou só dá para comparar com o atual na mais recente
    const novidades = i === 0 && fs.existsSync(path.join(app, "LEIA-ME.md")) ? novosItens(lerTexto(path.join(app, "LEIA-ME.md")), lerTexto(path.join(APP, "LEIA-ME.md"))) : [];
    const regrasNovas = i === 0 && fs.existsSync(path.join(cl, "CLAUDE.md")) ? novosItens(regrasEquipe(lerTexto(path.join(cl, "CLAUDE.md"))), regrasEquipe(lerClaudeMd())) : [];
    return { em: em.toISOString(), reconstruida: true, arquivos, regras: fs.existsSync(path.join(cl, "CLAUDE.md")) ? "muda" : null, novidades, regrasNovas };
  });
}
// Anotações do que foi feito em cada mexida no código daqui. O Claude grava uma ao terminar um trabalho
// (POST /api/config/anotar); sem anotação, a descrição é deduzida dos arquivos que mudaram.
const NOTAS_FILE = path.join(APP, "atualizacoes-locais.json");
const lerNotas = () => readJson(NOTAS_FILE, []);
function anotarMudanca(texto, itens) {
  const lista = lerNotas();
  lista.unshift({ em: new Date().toISOString(), texto: String(texto || "").slice(0, 300), itens: (itens || []).map((x) => String(x).slice(0, 300)).slice(0, 12) });
  try { fs.writeFileSync(NOTAS_FILE, JSON.stringify(lista.slice(0, 80), null, 2), "utf8"); } catch {}
  return lista[0];
}
// Fala em que parte do EditClau a mexida pegou, olhando só os caminhos dos arquivos.
function resumirPorArquivos(arqs) {
  const partes = new Set();
  for (const a of arqs) {
    if (/^public\/(app|montagem|ajuda|icons)\.(js|css)$|^public\/index\.html$/.test(a)) partes.add("interface");
    else if (a === "server.js") partes.add("servidor");
    else if (/^regras\//.test(a)) partes.add("regras da equipe");
    else if (/^premiere\//.test(a)) partes.add("painel do Premiere");
    else if (/\.(js|cjs|mjs)$/.test(a)) partes.add("ferramentas de linha de comando");
    else if (/\.md$/.test(a)) partes.add("documentação");
  }
  return partes.size ? "Mexida em " + [...partes].join(", ") + "." : "";
}
// Mudanças feitas no próprio PC (o Claude editando o código daqui), agrupadas em "sessões":
// arquivos salvos com menos de 40 min entre um e outro contam como uma mexida só.
const JANELA_SESSAO = 40 * 60 * 1000;
function alteracoesLocais(desde = 0) {
  const arqs = [];
  for (const rel of arquivosDoPrograma()) {
    try { const t = fs.statSync(path.join(APP, rel)).mtimeMs; if (t > desde) arqs.push({ rel, t }); } catch {}
  }
  arqs.sort((a, b) => b.t - a.t);
  const sessoes = [];
  for (const a of arqs) {
    const atual = sessoes[sessoes.length - 1];
    if (atual && atual.deMs - a.t < JANELA_SESSAO) { atual.deMs = a.t; atual.arquivos.push(a.rel); }
    else sessoes.push({ emMs: a.t, deMs: a.t, arquivos: [a.rel] });
  }
  const notas = lerNotas();
  return sessoes.map((s) => {
    // uma anotação pertence à sessão quando caiu dentro da janela dela (com folga de 20 min no fim)
    const dentro = notas.filter((n) => { const t = Date.parse(n.em); return t >= s.deMs - 60000 && t <= s.emMs + 20 * 60000; });
    return {
      em: new Date(s.emMs).toISOString(), ateEm: new Date(s.deMs).toISOString(), arquivos: s.arquivos.sort(),
      texto: dentro.map((n) => n.texto).filter(Boolean).join(" ") || resumirPorArquivos(s.arquivos),
      itens: dentro.flatMap((n) => n.itens || []),
    };
  });
}
function atualizacoes() {
  const lista = readJson(ATUALIZACOES_FILE, []);
  const hist = lista.length ? lista : atualizacoesDosBackups();
  const ultima = hist[0] ? Date.parse(hist[0].em) : 0;
  // só o que foi mexido DEPOIS da última atualização importada é "alteração local"
  const locais = alteracoesLocais(ultima + 120000);
  return { historico: hist, github: versaoLocal(), locais, alteradoAqui: locais[0] ? { em: locais[0].em, arquivo: locais[0].arquivos[0] } : null };
}

let scanCache = { t: 0, list: [] };
function scanProjects(force) {
  // projeto apagado por fora (Explorador) sai na hora, sem esperar a próxima varredura
  if (!force && Date.now() - scanCache.t < 30000) return scanCache.list.filter((p) => detectType(p.dir)).map((p) => projectInfo(p.dir, p.type));
  const out = [];
  const ignore = new Set((CONFIG.ignore || []).map((s) => s.toLowerCase()));
  const walk = (dir, depth) => {
    if (depth > (CONFIG.maxDepth || 9)) return;
    const type = detectType(dir);
    if (type) { out.push({ dir, type }); return; }
    let ents = [];
    try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (!e.isDirectory()) continue;
      const n = e.name.toLowerCase();
      if (n.startsWith(".") || ignore.has(n)) continue;
      walk(path.join(dir, e.name), depth + 1);
    }
  };
  for (const r of CONFIG.roots) walk(rootPath(r), 0);
  // projetos avulsos (importados "no lugar", fora das pastas monitoradas) e ocultos (tirados da lista pelo card)
  for (const a of CONFIG.avulsos || []) { const type = detectType(a); if (type && !out.some((p) => mesmo(p.dir, a))) out.push({ dir: path.resolve(a), type }); }
  const visiveis = out.filter((p) => !(CONFIG.ocultos || []).some((o) => mesmo(o, p.dir)));
  scanCache = { t: Date.now(), list: visiveis };
  return visiveis.map(({ dir, type }) => projectInfo(dir, type));
}
const mesmo = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
const dentro = (dir, base) => { const d = path.resolve(dir).toLowerCase(), b = path.resolve(base).toLowerCase(); return d === b || d.startsWith(b + path.sep); };
const rootPath = (r) => (typeof r === "string" ? r : r.path);
const rootLabel = (r) => (typeof r === "string" ? path.basename(r) : r.label);
function rootOf(dir) {
  const d = dir.replace(/\\/g, "/").toLowerCase();
  const r = CONFIG.roots.find((r) => d.startsWith(rootPath(r).replace(/\\/g, "/").toLowerCase() + "/"));
  if (r) return r;
  const av = (CONFIG.avulsos || []).find((a) => dentro(dir, a));
  return av ? { label: "Avulsos", path: path.dirname(casaDoProjeto(path.resolve(av))) } : CONFIG.roots[0];
}

function listVideos(dir) {
  const found = [];
  const look = (sub) => {
    const d = path.join(dir, sub);
    let ents = [];
    try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      // arquivos com ponto na frente são renders em andamento (ainda não viraram a prévia)
      if (e.isFile() && !e.name.startsWith(".") && VIDEO_EXT.includes(path.extname(e.name).toLowerCase())) {
        const full = path.join(d, e.name);
        found.push({ rel: path.relative(dir, full).replace(/\\/g, "/"), mtime: fs.statSync(full).mtimeMs, size: fs.statSync(full).size });
      }
    }
  };
  ["renders", "out", path.join("renders", "editclau")].forEach(look);
  for (const rel of extraVideosOf(dir)) {
    const full = path.resolve(dir, rel);
    try { const st = fs.statSync(full); found.push({ rel, mtime: st.mtimeMs, size: st.size }); } catch {}
  }
  // vídeos que o navegador toca vêm primeiro (ProRes .mov com alfa não toca no Chrome)
  const playable = (v) => [".mp4", ".webm", ".m4v"].includes(path.extname(v.rel).toLowerCase());
  found.forEach((v) => (v.playable = playable(v)));
  return found.sort((a, b) => (b.playable - a.playable) || (b.mtime - a.mtime));
}

// vídeos fora da pasta do projeto, declarados no config (extraVideos: { "<rel do projeto>": ["../x.mp4"] })
function extraVideosOf(dir) {
  const root = rootOf(dir);
  const rel = path.relative(rootPath(root), dir).replace(/\\/g, "/");
  return (CONFIG.extraVideos && CONFIG.extraVideos[rel]) || [];
}
function mediaPath(dir, rel) {
  if (extraVideosOf(dir).includes(rel)) return path.resolve(dir, rel);
  return noProjeto(dir, rel);
}

// Exportações registradas no REVISAO.json (09/11/2026): o campo `exportacao` { mp4, faixas[], pedido } só registra o que saiu (tag e aviso),
// não aprova nada. Lê também o `aprovacao` antigo ({ em, exportado, faixas, manual }) de projetos já existentes e de sessões antigas do Claude.
// `conferir` (01/12/2026, para a tela): só conta o que ainda existe completo (entrega-valida.js). Exportação cancelada ou com erro
// esvazia a pasta "Faixas …" e um render do MP4 que não terminou regrava o arquivo: a tag "Exportado" sai até exportar de novo.
// O que caiu vai em `invalidas` ({ tipo, editor, em }), para a revisão tirar o mesmo item do REVISAO.json que ela lê direto.
const entregaValida = require("./entrega-valida");
function exportacaoDe(rev, { conferir = false } = {}) {
  const e = rev?.exportacao || {}, a = rev?.aprovacao || {};
  const t = (x) => Date.parse(x?.em) || 0;
  const invalidas = [];
  const mp4s = [e.mp4, a.exportado].filter(Boolean).sort((x, y) => t(y) - t(x));
  const mp4 = (conferir ? mp4s.filter((m) => entregaValida.mp4Ok(m) || (invalidas.push({ tipo: "mp4", em: m.em || null }), false)) : mp4s)[0] || null;
  let faixas = [...(a.faixas || []), ...(e.faixas || [])].sort((x, y) => t(x) - t(y)).filter((x, i, arr) => arr.findLastIndex((y) => y.editor === x.editor) === i);
  if (conferir) faixas = faixas.filter((x) => entregaValida.faixasOk(x) || (invalidas.push({ tipo: "faixas", editor: x.editor, em: x.em || null }), false));
  // exportação só de algumas faixas (seleção): conta como exportado quando aquele editor não tem a completa
  for (const p of e.parciais || []) if (!faixas.some((x) => x.editor === p.editor)) {
    if (conferir && !entregaValida.faixasOk(p)) { invalidas.push({ tipo: "faixas", editor: p.editor, em: p.em || null }); continue; }
    faixas.push({ ...p, parcial: true });
  }
  let pedido = e.pedido || (a.em && !a.exportado ? { em: a.em } : null);
  // pedido de MP4 mais antigo que um MP4 que caiu já foi atendido: não volta a dizer "Exportando o MP4 final…"
  if (pedido && invalidas.some((x) => x.tipo === "mp4" && t(x) >= t(pedido))) pedido = null;
  const ret = mp4 || faixas.length || pedido ? { mp4, faixas, pedido: mp4 ? null : pedido, manual: !!(mp4?.manual) } : null;
  if (ret && invalidas.length) ret.invalidas = invalidas;
  return ret;
}
function readReview(dir) {
  const f = path.join(dir, REVIEW_FILE);
  if (!fs.existsSync(f)) return null;
  try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; }
}
// ---------------------------------------------------------------- montagem (MONTAGEM.json na pasta do projeto)
// O passo a passo da aba Montagem grava as escolhas (briefing + fichas por etapa) aqui; o Claude lê e monta o vídeo.
const MONTAGEM_FILE = "MONTAGEM.json";
const RECEITAS_FILE = path.join(APP, "receitas.json");
const readJson = (f, def) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return def; } };
// Histórico da Montagem: cópias do MONTAGEM.json na pasta do projeto (só as últimas), para recuperar depois de um "recomeçar" sem querer
const MONTAGEM_HIST = ".montagem-historico", MONTAGEM_HIST_MAX = 10;
const montagemEssencia = (m) => JSON.stringify({ briefing: m?.briefing, etapas: m?.etapas, mapa: m?.mapa, receita: m?.receita });
const montagemTemConteudo = (m) => !!m && (Object.keys(m.etapas || {}).length > 0 || (m.mapa?.linhas?.length || 0) > 0 || Object.keys(m.briefing || {}).some((k) => k !== "formato" && m.briefing[k]));
function listarHistoricoMontagem(dir) {
  const d = path.join(dir, MONTAGEM_HIST);
  let nomes = []; try { nomes = fs.readdirSync(d).filter((n) => /^[\w-]+\.json$/.test(n)).sort().reverse(); } catch {}
  return nomes.map((id) => ({ id, ...readJson(path.join(d, id), null) })).filter((h) => h.montagem);
}
function guardarMontagem(dir, m, motivo) {
  if (!montagemTemConteudo(m)) return false;
  const ultima = listarHistoricoMontagem(dir)[0];
  if (ultima && montagemEssencia(ultima.montagem) === montagemEssencia(m)) return false; // nada mudou desde a última cópia
  const d = path.join(dir, MONTAGEM_HIST), agora = new Date();
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, agora.toISOString().replace(/[:.]/g, "-") + ".json"), JSON.stringify({ em: agora.toISOString(), motivo, montagem: m }, null, 2), "utf8");
  for (const velha of listarHistoricoMontagem(dir).slice(MONTAGEM_HIST_MAX)) { try { fs.unlinkSync(path.join(d, velha.id)); } catch {} }
  return true;
}
function montagemResumo(dir) {
  const m = readJson(path.join(dir, MONTAGEM_FILE), null);
  if (!m) return null;
  const codigos = Object.values(m.etapas || {}).flatMap((e) => (e.itens || []).map((i) => i.code)).filter(Boolean);
  return { status: m.status || "rascunho", atualizado: m.atualizado, codigos, manual: m.manual?.em || null };
}
// Tipo de vídeo da tag dos cards (07/12/2026): "animacao" (Motion) ou "gravacao". A escolha de animação feita na criação manda;
// sem ela (projeto "Com gravação", antigo ou feito fora da Montagem) olha a filmagem: tipo no briefing, <video> no HTML, pasta
// Bruto ou vídeos soltos. Vídeo que já saiu sem filmagem (montada, revisão ou prévia) é motion; rascunho vazio ainda é "Com gravação". "" = sem como saber.
function trilhoDoProjeto(dir, type) {
  const m = readJson(path.join(dir, MONTAGEM_FILE), null), b = m?.briefing || {};
  if (b.trilho === "animacao" || b.tipo === "animacao") return "animacao";
  if (b.trilho === "gravacao" || b.tipo) return "gravacao";
  if (type === "video") return "";
  try {
    const comps = path.join(workDir(dir), "compositions");
    const htmls = [path.join(workDir(dir), "index.html"), ...(fs.existsSync(comps) ? fs.readdirSync(comps).filter((f) => f.endsWith(".html")).map((f) => path.join(comps, f)) : [])];
    if (htmls.some((f) => fs.existsSync(f) && /<video\b/i.test(fs.readFileSync(f, "utf8")))) return "gravacao";
    if (pastaBrutos(dir) || acharBrutosSoltos(dir).length) return "gravacao";
  } catch {}
  if (m) return m.status === "montada" || readReview(dir) || listVideos(dir).length ? "animacao" : "gravacao";
  return type === "hyperframes" ? "animacao" : "";
}
// só pastas dentro das raízes do config (a montagem também serve para pasta nova, que ainda não é projeto)
const dentroDasRaizes = (dir) => { const d = path.resolve(dir).toLowerCase(); return CONFIG.roots.some((r) => d.startsWith(path.resolve(rootPath(r)).toLowerCase() + path.sep)) || (CONFIG.avulsos || []).some((a) => dentro(dir, a)); };
// EditClau Design: raízes e avulsos separados; validação própria (um projeto Design nunca é lido pelas rotas de vídeo).
const dentroDasRaizesDesign = (dir) => { const d = path.resolve(dir).toLowerCase(); return (CONFIG.rootsDesign || []).some((r) => d.startsWith(path.resolve(rootPath(r)).toLowerCase() + path.sep)) || (CONFIG.avulsosDesign || []).some((a) => dentro(dir, a)); };
const ehProjetoDesign = (dir) => { try { return fs.existsSync(path.join(dir, BOARD_FILE)); } catch { return false; } };
// Board vazio (rascunho): nasce em .rascunhos-design/ (de cada PC, não viaja no pacote) sem escolher pasta; ao sair do canvas o editor escolhe onde guardar (rota "salvar")
const DESIGN_RASCUNHOS = path.join(APP, ".rascunhos-design");
const ehRascunho = (dir) => dentro(dir, DESIGN_RASCUNHOS) && !mesmo(dir, DESIGN_RASCUNHOS);

// EditClau Design: varre as raízes de design, retorna os projetos (pasta com BOARD.json). Cache curto, como o de vídeo.
let scanDesignCache = { t: 0, list: [] };
function scanDesign(force) {
  if (!force && Date.now() - scanDesignCache.t < 30000) return scanDesignCache.list.map((p) => projectInfoDesign(p.dir));
  const out = [], ignore = new Set((CONFIG.ignore || []).map((s) => s.toLowerCase()));
  const walk = (dir, depth) => {
    if (depth > (CONFIG.maxDepth || 9)) return;
    if (ehProjetoDesign(dir)) { out.push({ dir }); return; }
    let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (!e.isDirectory()) continue;
      const n = e.name.toLowerCase();
      if (n.startsWith(".") || ignore.has(n)) continue;
      walk(path.join(dir, e.name), depth + 1);
    }
  };
  for (const r of CONFIG.rootsDesign || []) walk(rootPath(r), 0);
  for (const a of CONFIG.avulsosDesign || []) if (ehProjetoDesign(a) && !out.some((p) => mesmo(p.dir, a))) out.push({ dir: path.resolve(a) });
  try { for (const e of fs.readdirSync(DESIGN_RASCUNHOS, { withFileTypes: true })) if (e.isDirectory() && ehProjetoDesign(path.join(DESIGN_RASCUNHOS, e.name))) out.push({ dir: path.join(DESIGN_RASCUNHOS, e.name) }); } catch {} // rascunhos (boards ainda sem pasta)
  const visiveis = out.filter((p) => !(CONFIG.ocultosDesign || []).some((o) => mesmo(o, p.dir)));
  scanDesignCache = { t: Date.now(), list: visiveis };
  return visiveis.map(({ dir }) => projectInfoDesign(dir));
}
// Resumo do projeto Design para a listagem: lê BOARD.json e aponta os PNGs renderizados.
// resumo leve do board para a miniatura do card: [x, y, largura, altura, tipo, imagem|null] por nó (tamanhos aproximados, como na tela) e as ligações
function miniBoard(board) {
  const nos = (board?.nos || []).slice(0, 80);
  if (!nos.length) return null;
  let imgs = 0;
  const lista = nos.map((n) => {
    const res = n.resultados || [];
    let w = 280, h = 200, img = null;
    if (n.tipo === "ia" || n.tipo === "personagem") { w = 340; h = 24 + 92 + 8 + 116 + 26 * (n.tipo === "personagem" ? 2 : 1) + (res.length ? 24 + Math.ceil(res.length / 3) * 106 : 0) + 52; img = n.escolhida || res[0]?.rel || null; }
    else if (n.tipo === "video") { const r = res.find((x) => x.rel === n.escolhida) || res[res.length - 1]; w = 340; h = 24 + Math.max(60, Math.min(600, n.promptH || 92)) + 10 + 8 + 116 + 26 * 2 + (r ? Math.min(640, Math.max(120, Math.round(316 * (r.h || 9) / (r.w || 16)))) + 8 : 0) + (res.length > 1 ? 24 + Math.ceil(res.length / 3) * 106 : 0) + 52; } // vídeo: sem miniatura (não é imagem)
    else if (n.tipo === "referencia") { const a = n.arquivo; img = a?.rel || null; h = a?.w && a?.h ? Math.round(256 * a.h / a.w) + 24 : 200; }
    else if (n.tipo === "refvideo") { const a = n.arquivo; h = a?.w && a?.h ? Math.round(256 * a.h / a.w) + 24 : 200; } // vídeo: sem miniatura (não é imagem)
    else if (n.tipo === "saida") { w = 320; h = 300; }
    else if (n.tipo === "saidaUnica") { w = 280; h = 300; }
    else if (n.tipo === "titulo") { w = n.w || 480; h = 60; }
    else if (n.tipo === "texto" || n.tipo === "nota" || n.tipo === "corrido") { w = n.w || 320; h = Math.max(90, n.hMin || (n.altTexto || 90) + 24); }
    if (img && ++imgs > 8) img = null; // limita as imagens carregadas por card
    return [Math.round(n.x || 0), Math.round(n.y || 0), w, Math.round(h), n.tipo, img];
  });
  const ids = nos.map((n) => n.id);
  const lig = (board.ligacoes || []).map((l) => [ids.indexOf(String(l.de).split("#")[0]), ids.indexOf(String(l.para).split("#")[0])]).filter(([a, b]) => a >= 0 && b >= 0).slice(0, 120);
  return { nos: lista, lig };
}
function projectInfoDesign(dir) {
  let board = null; try { board = JSON.parse(fs.readFileSync(path.join(dir, BOARD_FILE), "utf8")); } catch {}
  // os renders ficam em renders/editclau/<noId>/; varre as subpastas (e a raiz, de boards antigos)
  const renders = []; const rdir = path.join(dir, "renders", "editclau");
  const colher = (d, pre) => {
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (e.isDirectory()) { colher(path.join(d, e.name), pre + e.name + "/"); continue; }
      if (/\.(png|jpe?g|webp|svg|gif|tiff?)$/i.test(e.name)) renders.push({ rel: pre + e.name, mtime: fs.statSync(path.join(d, e.name)).mtimeMs });
    }
  };
  colher(rdir, "renders/editclau/");
  renders.sort((a, b) => b.mtime - a.mtime);
  const updated = board?.atualizado ? Date.parse(board.atualizado) : 0;
  const r0 = CONFIG.rootsDesign?.find((r) => dir.replace(/\\/g, "/").toLowerCase().startsWith(rootPath(r).replace(/\\/g, "/").toLowerCase() + "/"));
  const rascunho = ehRascunho(dir);
  const casa = casaDoProjeto(dir);
  const grupo = rascunho ? "Rascunhos" : r0 ? path.relative(rootPath(r0), path.dirname(casa)).replace(/\\/g, "/") : "Avulsos";
  // assinatura do estado "para ver": muda quando chega arte gerada nova, muda o pedido ou o status do board
  const sig = ["u" + Math.round(updated), "g" + renders.length, "p" + (board?.pedido?.status || "-"), "e" + (board?.status || "rascunho")].join("|");
  const nomeB = board?.nome || path.basename(casa), relB = (grupo ? grupo + "/" : "") + path.basename(casa);
  let corB = {}; try { corB = capasMod().cor(relB, nomeB, board?.marca) || {}; } catch {}
  const vezB = (() => { try { return vezMod().vezBoard(dir, renders.length); } catch { return { quem: "nenhum", motivo: "" }; } })();
  // etapa que a capa mostra (o board não tem prévia de vídeo: a capa é a arte final, as variações do Claude ou o mapa do canvas)
  const algumResultado = (board?.nos || []).some((n) => (n.resultados || []).length);
  const capaRotulo = vezB.quem === "claude" ? "Gerando…" : renders.length ? "Arte pronta" : algumResultado ? "Variações" : (board?.nos || []).length ? "Estrutura" : "";
  return {
    cor: corB.hex, marca: corB.marca, marcaId: board?.marca || null, vez: vezB, capaRotulo,
    id: idOf(dir), dir, rascunho, name: nomeB,
    formato: board?.formato || "1:1", status: board?.status || "rascunho",
    atualizado: updated, sig, grupo, rel: relB,
    slots: (board?.nos || []).filter((n) => n.tipo === "saida").reduce((s, n) => s + (n.slots?.length || 0), 0),
    saidas: (board?.nos || []).filter((n) => ["saida", "saidaUnica"].includes(n.tipo)).length,
    nos: (board?.nos || []).length,
    pedido: board?.pedido?.status || null,
    gerados: renders.length,
    criado: board?.criado ? Date.parse(board.criado) : 0,
    renders: renders.slice(0, 8),
    mini: renders.length ? null : miniBoard(board), // sem arte final, a capa do card é a miniatura do canvas
  };
}
// Board numa pasta do editor (17/12/2026): tudo o que o EditClau grava vai em <pasta>/EditClau, como no vídeo, sem se misturar
// com os arquivos dele. Se "EditClau" já está ocupada (um vídeo, por exemplo), vai em "EditClau Board". Boards antigos ficam onde estão.
function boardDaPasta(pasta) {
  if (ehProjetoDesign(pasta)) return path.resolve(pasta);
  const casa = casaDoProjeto(path.resolve(pasta));
  for (const s of [SUBPASTA, SUBPASTA_BOARD]) { const d = path.join(casa, s); if (ehProjetoDesign(d) && casaDoProjeto(d) !== d) return d; }
  return null;
}
// registra pelo caminho exato: a pasta de cima pode ter ficado na lista de um board antigo, e "está dentro dela" não faz o novo aparecer
function registrarBoardAvulso(dir) {
  const nasRaizes = (CONFIG.rootsDesign || []).some((r) => dentro(dir, rootPath(r)));
  if (nasRaizes || (CONFIG.avulsosDesign || []).some((a) => mesmo(a, dir))) return;
  CONFIG.avulsosDesign = [...(CONFIG.avulsosDesign || []), dir]; salvarConfig(); scanDesignCache.t = 0;
}
function criarBoardNaSubpasta(pasta, nome, formato) {
  recusarProtegida(pasta);
  const livre = (d) => { try { return !fs.readdirSync(d).length; } catch (e) { return e.code === "ENOENT"; } };
  const dir = [SUBPASTA, SUBPASTA_BOARD].map((s) => path.join(pasta, s)).find(livre);
  if (!dir) throw Object.assign(new Error(`já existem as pastas "${SUBPASTA}" e "${SUBPASTA_BOARD}" com outras coisas aí dentro; renomeie uma delas`), { code: 409 });
  criarProjetoDesign(dir, nome, formato);
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify({ id: path.basename(pasta), name: nome, createdAt: new Date().toISOString(), subpasta: true }, null, 2), "utf8");
  return dir;
}
// Cria o esqueleto de um projeto Design: pasta + BOARD.json com o esquema base + subpastas padrão.
// Esquema base: nó de referências + nó de prompt + nó de saída (1 slot), já ligados.
function criarProjetoDesign(dir, nome, formato, vazio) {
  fs.mkdirSync(dir, { recursive: true });
  gravarModeloOpus(dir);
  for (const sub of ["referencias", "slides", "renders/editclau"]) fs.mkdirSync(path.join(dir, sub), { recursive: true });
  const [w, h] = DESIGN_FORMATOS[formato] || DESIGN_FORMATOS["1:1"];
  const board = {
    versao: 1, nome, formato, largura: w, altura: h, status: "rascunho",
    criado: new Date().toISOString(), atualizado: new Date().toISOString(),
    nos: [
      { id: "ref1", tipo: "referencia", x: 80, y: 80, titulo: "Referência 1", arquivo: null },
      { id: "texto1", tipo: "texto", x: 80, y: 400, titulo: "Texto 1", html: "" },
      { id: "saida1", tipo: "saida", x: 620, y: 200, titulo: "Saída 1", slots: [{ id: "s1", arquivo: null }] },
    ],
    ligacoes: [
      { de: "ref1", para: "saida1" },
      { de: "texto1", para: "saida1" },
    ],
  };
  if (vazio) { board.nos = []; board.ligacoes = []; } // board vazio: canvas em branco, sem os nós padrão
  const bf = path.join(dir, BOARD_FILE);
  if (!fs.existsSync(bf)) fs.writeFileSync(bf, JSON.stringify(board, null, 2), "utf8");
}

// prévia velha: algum arquivo do projeto (composições, assets, código) mudou depois da prévia mais recente.
// Acontece quando alguém edita pelo Studio ou à mão e ninguém publicou a prévia nova.
// Só conta o que FORMA o vídeo (lista do que entra, não do que fica de fora): o HTML do projeto e as pastas/arquivos que
// ele usa (compositions/, assets/ e o que o HTML cita). Assim o que o editor grava na
// pasta do projeto — projeto e máscaras do Premiere/CapCut, exportações, brutos, áudios novos ainda não usados,
// trechos isolados (projetos à parte) — não deixa a prévia "desatualizada".
const FORA_DA_COMPARACAO = new Set(["renders", "out", "node_modules", "exportar", "entrega", "revisao-midia", "trechos", "referencia", "storyboard"]);
function arquivosDoVideo(dir, type) {
  const wd = workDir(dir), pastas = new Set(), arquivos = new Set();
  ["index.html", "hyperframes.json", "package.json"].forEach((f) => arquivos.add(path.join(wd, f)));
  ["compositions", "assets"].forEach((p) => pastas.add(path.join(wd, p)));
  // o que o HTML cita fora disso (ex.: uma trilha deixada na raiz, outra pasta de mídia)
  let html = ""; try { html = fs.readFileSync(path.join(wd, "index.html"), "utf8"); } catch {}
  try { for (const f of fs.readdirSync(path.join(wd, "compositions"))) if (f.endsWith(".html")) html += fs.readFileSync(path.join(wd, "compositions", f), "utf8"); } catch {}
  for (const m of html.matchAll(/(?:\s(?:src|href)\s*=\s*"|url\(\s*["']?)([^"')\s:#?]+)/gi)) {
    let rel; try { rel = decodeURIComponent(m[1]).replace(/^\.\//, ""); } catch { continue; }
    if (!rel || rel.startsWith("..") || rel.startsWith("data")) continue;
    const topo = rel.split("/")[0];
    if (rel.includes("/")) { if (!FORA_DA_COMPARACAO.has(topo.toLowerCase())) pastas.add(path.join(wd, topo)); }
    else arquivos.add(path.join(wd, rel));
  }
  return { pastas, arquivos };
}
function previaDesatualizada(dir, type, videos) {
  if (type !== "hyperframes") return false;
  const previa = videos.find((v) => v.playable);
  if (!previa) return false;
  let maisNovo = 0;
  const conta = (f) => { try { maisNovo = Math.max(maisNovo, fs.statSync(f).mtimeMs); } catch {} };
  const walk = (d, depth) => {
    if (depth > 6) return;
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (e.name.startsWith(".")) continue;
      const full = path.join(d, e.name);
      if (e.isDirectory()) { if (!FORA_DA_COMPARACAO.has(e.name.toLowerCase())) walk(full, depth + 1); }
      else conta(full);
    }
  };
  const { pastas, arquivos } = arquivosDoVideo(dir, type);
  arquivos.forEach(conta); pastas.forEach((p) => walk(p, 0));
  // versão final já exportada: o MP4 entregue foi renderizado do projeto como estava, então vale como referência se for mais novo
  // que a prévia (o export mexe no HTML minutos antes de terminar). Se alguém editar depois dele, volta a ficar desatualizada.
  let ref = previa.mtime;
  try { const ex = exportacaoDe(readReview(dir))?.mp4?.arquivo; if (ex) ref = Math.max(ref, fs.statSync(ex).mtimeMs); } catch {}
  return maisNovo > ref + 5000;
}

// trecho isolado: nome "<projeto> · Trecho <nome>" e de onde veio; projeto: os trechos dele (para o seletor de prévia)
const nomeDoProjeto = (dir) => { const rel = path.relative(rootPath(rootOf(dir)), casaDoProjeto(dir)).replace(/\\/g, "/"), p = rel.split("/"); return CONFIG.names?.[rel] || (p.length > 1 ? p.slice(-2).join(" · ") : p[0]); };
function infoTrechos(dir) {
  const t = TRECHOS.lerTrecho(dir);
  const trecho = t ? { nome: t.nome, ini: t.ini, fim: t.fim, status: t.status || "separado", referencia: t.referencia || null, origemId: t.origem ? idOf(t.origem) : null, origemNome: t.origem ? nomeDoProjeto(t.origem) : null } : null;
  const trechos = TRECHOS.listarTrechos(dir).map(({ dir: d, info: i }) => {
    const v = listVideos(d).find((x) => x.rel === PREVIA);
    return { id: idOf(d), dir: d, nome: i.nome, ini: i.ini, fim: i.fim, status: i.status || "separado", previa: v ? { rel: v.rel, mtime: v.mtime } : null };
  });
  return { trecho, trechos };
}
// capas dos cards (17/11/2026): lógica em capas.js (etapa do projeto → quadros; cor por marca ou por nome)
const capasMod = () => (global.__capas ||= require("./capas")({ APP, readJson, pastaEntrega, lerMarcas: () => marcasMod().ler().marcas, jobRodando: (d) => jobs[idOf(d)]?.state === "rodando" }));
// de quem é a vez (vez.js): Claude trabalhando, editor, esperando outro programa ou nada pendente
const vezMod = () => (global.__vez ||= require("./vez")({ readJson }));
const vezDoProjeto = (dir, type) => { try { const j = jobs[idOf(dir)]; return vezMod().vezDe(dir, type, { pausado: (CONFIG.pausados || []).some((o) => mesmo(o, dir)), job: j?.state === "rodando" ? j.kind : null }); } catch { return { quem: "nenhum", motivo: "" }; } };
function projectInfo(dir, type) {
  const root = rootOf(dir);
  const rel = path.relative(rootPath(root), casaDoProjeto(dir)).replace(/\\/g, "/");
  const parts = rel.split("/");
  const grupo = rootLabel(root) + (parts.length > 1 ? " · " + parts[0] : "");
  const tr = type === "hyperframes" ? infoTrechos(dir) : { trecho: null, trechos: [] };
  const rev = readReview(dir);
  const last = rev && rev.rodadas && rev.rodadas[rev.rodadas.length - 1];
  let updated = 0;
  try { updated = fs.statSync(path.join(workDir(dir), type === "hyperframes" ? "index.html" : "package.json")).mtimeMs; } catch {}
  const videos = listVideos(dir);
  const mgR = montagemResumo(dir);
  const upd = Math.max(updated, videos[0]?.mtime || 0);
  // assinatura do estado "para ver": muda quando há prévia/projeto novo, revisão
  // mudada (ex. aplicada pelo Claude) ou montagem mudada. O card/início avisa enquanto o editor não abriu.
  const sig = [
    "u" + Math.round(upd),
    last ? "r" + last.id + ":" + last.status : "",
    mgR ? "m" + mgR.status : "",
  ].filter(Boolean).join("|");
  const nomeP = tr.trecho ? `${tr.trecho.origemNome} · Trecho ${tr.trecho.nome}` : CONFIG.names?.[rel] || (parts.length > 1 ? parts.slice(-2).join(" · ") : parts[0]);
  let capaInfo = {}; try { capaInfo = capasMod().resumo(dir, type, nomeP, rel); } catch {}
  return {
    ...capaInfo,
    vez: vezDoProjeto(dir, type),
    id: idOf(dir), dir, type, rel, grupo, work: path.relative(dir, workDir(dir)).replace(/\\/g, "/") || ".",
    name: tr.trecho ? `${tr.trecho.origemNome} · Trecho ${tr.trecho.nome}` : CONFIG.names?.[rel] || (parts.length > 1 ? parts.slice(-2).join(" · ") : parts[0]),
    trecho: tr.trecho, trechos: tr.trechos,
    updated: upd,
    sig,
    videos,
    review: last ? { id: last.id, status: last.status, notas: last.notas.length, pendentes: last.notas.filter((n) => n.status !== "feito").length, manual: last.manual?.em || null } : null,
    montagem: mgR,
    trilho: trilhoDoProjeto(dir, type),
    formato: formatoDoProjeto(dir),
    previaDesatualizada: previaDesatualizada(dir, type, videos),
    audio: (() => { const a = audioDaPrevia(dir, videos, false); return a ? { avisos: a.avisos.length, atencao: a.avisos.filter((x) => x.nivel === "atencao").length, semAudio: !!a.semAudio } : null; })(),
    previaJs: path.join(APP, "previa.js"), // comando que o Claude roda para publicar a prévia deste projeto
    entrega: pastaEntrega(dir), // pasta ENTREGA: MP4 final e faixas exportadas, tudo no mesmo lugar
    // o que já foi exportado (MP4 final e faixas): só tag e aviso, não aprova nada e não some quando a prévia muda
    exportacao: exportacaoDe(rev, { conferir: true }),
    // "Pausado": projeto começado que o editor marcou para continuar depois (estado de cada máquina, como os ocultos)
    pausado: (CONFIG.pausados || []).some((o) => mesmo(o, dir)),
  };
}

// formato do vídeo para o card (11/12/2026): o tamanho da composição; sem projeto ainda, o escolhido no briefing
function formatoDoProjeto(dir) {
  try {
    const html = fs.readFileSync(path.join(workDir(dir), "index.html"), "utf8");
    const w = +(/data-width=["'](\d+)/.exec(html) || [])[1], h = +(/data-height=["'](\d+)/.exec(html) || [])[1];
    if (w && h) { const dif = (f) => Math.abs(FORMATOS[f][0] / FORMATOS[f][1] - w / h); return Object.keys(FORMATOS).sort((a, b) => dif(a) - dif(b))[0]; }
  } catch {}
  try { const f = JSON.parse(fs.readFileSync(path.join(dir, "MONTAGEM.json"), "utf8")).briefing?.formato; return FORMATOS[f] ? f : ""; } catch { return ""; }
}

// ---------------------------------------------------------------- prévia única
// Cada projeto guarda uma só prévia: renders/editclau/previa.mp4. O render novo vai para um arquivo
// temporário e só no fim substitui a prévia antiga (as outras prévias da pasta são apagadas).
const PREVIA = "renders/editclau/previa.mp4";
const PREVIA_TMP = "renders/editclau/.previa-nova.mp4";
// ---------------------------------------------------------------- checagem de áudio da prévia
// Medida (volume, pico, silêncios, final cortado, trilha × voz) gravada em renders/editclau/audio.json, presa à prévia
// pelo mtime: se a prévia mudar, a checagem velha deixa de valer e é refeita.
const { checarAudio } = require("./audiocheck");
const { lerFaixas } = require("./faixas"); // faixas do projeto na timeline da revisão
const timelineEd = require("./timeline");
// revisão ao vivo: o mtime do HTML do projeto (index + cenas); mudou = o tocador recarrega
function mtimeHtml(dir) {
  let t = 0; const v = (f) => { try { t = Math.max(t, fs.statSync(f).mtimeMs); } catch {} };
  v(path.join(dir, "index.html"));
  try { for (const f of fs.readdirSync(path.join(dir, "compositions"))) v(path.join(dir, "compositions", f)); } catch {}
  return t;
}
const { proporCortes, aplicarCortes, gerarPrevia, gerarPreviaAlfa, acharHesitacoes } = require("./cortes"); // cortes de silêncio: propõe (mede), gera o clipe limpo do bruto e a cópia leve
// cópia leve (assets/previa/, mesmo nome do puro) de um clipe limpo; gera ao lado e só troca a atual quando termina bem
async function criarPrevia(sdir, saidaRel, onProgresso, manterCor = false) {
  const nome = path.basename(saidaRel), pasta = path.join(sdir, "assets", "previa"), tmp = path.join(pasta, ".novo-" + nome), fin = path.join(pasta, nome);
  fs.mkdirSync(pasta, { recursive: true });
  try { const r = await gerarPrevia(path.join(sdir, saidaRel), tmp, { onProgresso, manterCor }); fs.rmSync(fin, { force: true }); fs.renameSync(tmp, fin); return { rel: "assets/previa/" + nome, r }; }
  catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
}
// cópia leve com transparência: WebM VP9 com alfa em assets/previa/, mesmo nome do puro com .webm
async function criarPreviaAlfa(sdir, saidaRel, onProgresso) {
  const nome = path.basename(saidaRel, path.extname(saidaRel)) + ".webm", pasta = path.join(sdir, "assets", "previa"), tmp = path.join(pasta, ".novo-" + nome), fin = path.join(pasta, nome);
  fs.mkdirSync(pasta, { recursive: true });
  try { const r = await gerarPreviaAlfa(path.join(sdir, saidaRel), tmp, { onProgresso }); fs.rmSync(fin, { force: true }); fs.renameSync(tmp, fin); return { rel: "assets/previa/" + nome, r }; }
  catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
}
// Muitos .mov têm canal alfa com o fundo opaco (CapCut em qtrle ARGB, "fundo branco"): só vale como transparente se algum quadro
// amostrado tem alfa abaixo de 250. O format=gbrap leva o alfa de 10/12 bits para 0–255 antes de medir (no CineForm de 12 bits o
// transparente vale 256), e o VP8/VP9 só entrega o alfa pelo decodificador libvpx. semLeitura: a resposta quando o ffmpeg não leu o quadro.
const decAlfa = (codec) => ({ vp9: ["-c:v", "libvpx-vp9"], vp8: ["-c:v", "libvpx"] })[codec] || [];
async function alfaReal(f, dur, { codec = "", pontos = [0.05, 0.3, 0.5, 0.7, 0.95], semLeitura = true } = {}) {
  for (const x of pontos) {
    const out = await new Promise((res) => execFile("ffmpeg", ["-v", "error", ...decAlfa(codec), "-ss", String(+(x * (dur || 1)).toFixed(2)), "-i", f, "-frames:v", "1", "-vf", "format=gbrap,alphaextract,signalstats,metadata=print:key=lavfi.signalstats.YMIN:file=-", "-f", "null", "-"], { windowsHide: true, maxBuffer: 1 << 22 }, (e, so) => res(String(so || ""))));
    const m = out.match(/YMIN=(\d+)/);
    if (!m) return semLeitura;
    if (+m[1] < 250) return true;
  }
  return false;
}
const silJobs = {}; // "pasta|arquivo" -> { estado: rodando|pronto|erro, progresso, saida, relatorio }
const { proporCenas, gerarCena, transcricaoDaCena, conferirUpscale, xmlSequencia, info: infoVideo } = require("./cenas"); // Decupagem › Recortar cenas
const matJobs = {}; // "pasta|material" -> cópia leve do material que voltou de outro programa
const matVistos = new Set(); let matFila = Promise.resolve(); // material já conferido nesta sessão do servidor (transparência e cópia leve)
const cenJobs = {}; // "pasta|bruto" -> { estado, progresso, fase, feitas, total }
const TRECHOS = require("./trechos"); // trecho isolado: refazer só um pedaço do vídeo, como projeto à parte
const AUDIO_CHECK = path.join("renders", "editclau", "audio.json");
const audioEmAndamento = new Set();
function analisarAudio(dir, rel) {
  const f = path.join(dir, rel);
  if (audioEmAndamento.has(f) || !fs.existsSync(f)) return;
  audioEmAndamento.add(f);
  const mtime = Math.round(fs.statSync(f).mtimeMs);
  checarAudio(dir, f).then((r) => {
    fs.mkdirSync(path.join(dir, "renders", "editclau"), { recursive: true });
    fs.writeFileSync(path.join(dir, AUDIO_CHECK), JSON.stringify({ ...r, video: rel, mtime }, null, 2), "utf8");
  }).catch(() => {}).finally(() => audioEmAndamento.delete(f));
}
// checagem válida da prévia atual (ou null; com "pedir", dispara a análise se faltar)
function audioDaPrevia(dir, videos, pedir) {
  const v = videos.find((x) => x.playable); if (!v) return null;
  const a = readJson(path.join(dir, AUDIO_CHECK), null);
  if (a && a.video === v.rel && a.mtime === Math.round(v.mtime)) return a;
  if (pedir) analisarAudio(dir, v.rel);
  return null;
}

function trocarPrevia(dir) {
  const pasta = path.join(dir, "renders", "editclau");
  // sem o vídeo novo, a prévia de antes fica (21/12/2026: antes ela era apagada e a troca falhava em seguida)
  if (!fs.existsSync(path.join(dir, PREVIA_TMP))) throw new Error("o vídeo novo não foi gravado; a prévia anterior foi mantida");
  for (const f of fs.readdirSync(pasta)) {
    const full = path.join(pasta, f);
    if (f !== path.basename(PREVIA_TMP) && VIDEO_EXT.includes(path.extname(f).toLowerCase())) fs.rmSync(full, { force: true });
  }
  fs.renameSync(path.join(dir, PREVIA_TMP), path.join(dir, PREVIA));
  analisarAudio(dir, PREVIA); // checagem de áudio da prévia nova (em segundo plano)
  // rodadas antigas apontavam para prévias que não existem mais
  const rev = readReview(dir);
  if (rev?.rodadas?.some((r) => r.video && r.video !== PREVIA && r.video.startsWith("renders/editclau/"))) {
    rev.rodadas.forEach((r) => { if (r.video?.startsWith("renders/editclau/")) r.video = PREVIA; });
    fs.writeFileSync(path.join(dir, REVIEW_FILE), JSON.stringify(rev, null, 2), "utf8");
  }
}

// ---------------------------------------------------------------- jobs (render / studio)
const jobs = {}; // id -> {kind, state, log, started, fim}
// Eventos para a página (21/12/2026, notificações do Windows): GET /api/eventos fica aberto (text/event-stream) e recebe o fim
// de cada render, exportação e MP4 final na hora; public/notificacoes.js transforma em notificação. Erro aqui nunca para o job.
const ouvintesEventos = new Set();
function emitirEvento(ev) {
  const linha = "data: " + JSON.stringify(ev) + "\n\n";
  for (const r of ouvintesEventos) try { r.write(linha); } catch { ouvintesEventos.delete(r); }
}
setInterval(() => { for (const r of ouvintesEventos) try { r.write(": ok\n\n"); } catch { ouvintesEventos.delete(r); } }, 25000).unref();
// Chrome em paralelo no render: 1 por 2 núcleos, até 8 (o "auto" do HyperFrames parava em 5 num Ryzen de 16 threads:
// 37 s → 30 s num vídeo de 27 s). Com pouca memória fica o automático, que já entra no modo econômico.
const WORKERS = os.totalmem() > 12 * 2 ** 30 ? String(Math.max(1, Math.min(8, Math.floor(os.cpus().length / 2)))) : null;

// Um render pesado por vez (CONFIG.rendersSimultaneos, padrão 1): vários renders HDR ao mesmo tempo (cada um com até 8
// workers do Chrome + GPU + quadros de 16 bits em disco) coincidiram com a queda do servidor em 06/11/2026. Os demais
// ficam "na fila" (state "rodando", log explica) e começam sozinhos quando o anterior termina.
const filaJobs = []; let jobsAtivos = 0;
// Prévia em PC com pouca memória (26/11/2026): o automático do HyperFrames (≤ 8 GB) entra no modo econômico e prende o
// render em 1 Chrome. Medido no i5-11300H de 7,8 GB (VID 6, 92 s): 1 worker 448 s → 2 workers 295 s, mesmo vídeo; a
// placa de vídeo (--gpu, --browser-gpu) não mudou nada (o Chrome já usa a GPU). Com 2 workers a memória livre cai ~1,5 GB,
// então só liga se houver folga na hora; senão fica o automático.
// 17/12/2026 (oficial, pedido do editor): prévia também com 1 worker, igual ao MP4 final e às faixas. Com vários workers o
// desfoque animado (filter: blur) sai atrasado em cada Chrome e a entrada "recomeça" (ver regras/codigo.md, "Render com 1 worker").
// Testado: opções de GPU/composição não resolvem e trechos em paralelo ficam mais lentos (6 × 1 worker: 892 s; 1 worker: ~600 s).
// 19/12/2026: sem desfoque no projeto e com memória livre, 2 workers (maquina.js).
function argsWorkers(dir) {
  return ["--no-low-memory-mode", "--workers", String(maquina.workers(dir))];
}
const maxJobs = () => Math.max(1, parseInt(CONFIG.rendersSimultaneos, 10) || 1);
function proximoDaFila() { while (jobsAtivos < maxJobs() && filaJobs.length) filaJobs.shift()(); }
function runJob(id, kind, cwd, args, onDone) {
  const job = { kind, state: "rodando", log: "", started: Date.now(), dir: pathOf(id), itens: kind === "exportar" || kind === "preparar" ? [] : undefined };
  jobs[id] = job;
  const iniciar = () => {
    jobsAtivos++; job.started = Date.now(); job.log = "";
    logErro("JOB_INICIO", `${kind} ${job.dir} (ativos=${jobsAtivos}, na fila=${filaJobs.length})`);
    avisarExtensoes("inicio", id, kind, job.dir);
    const p = spawn("cmd.exe", ["/d", "/s", "/c", ...args], { cwd, windowsHide: true });
    Object.defineProperty(job, "proc", { value: p, enumerable: false, writable: true }); // fora do JSON de /job
    // a prévia roda em prioridade normal (é por ela que se espera); a exportação, longa, fica abaixo do normal antes de o
    // cmd abrir os filhos, para o render das camadas não disputar a CPU com o Premiere aberto
    if (kind === "exportar" || kind === "preparar" || kind === "mp4") try { os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
    let resto = "";
    const add = (d) => { const s = d.toString(); job.log = (job.log + s).slice(-6000); if (job.itens) resto = lerItens(job, resto + s); };
    p.stdout.on("data", add); p.stderr.on("data", add);
    let fechou = false;
    const fim = (code) => {
      if (fechou) return; fechou = true; jobsAtivos = Math.max(0, jobsAtivos - 1);
      job.state = job.cancelado ? "cancelado" : code === 0 ? "ok" : "erro"; job.code = code; job.fim = Date.now();
      if (job.itens && code !== 0) for (const it of job.itens) if (it.estado === "rodando") it.estado = "erro";
      // o onDone vem ANTES do log e do aviso (21/12/2026): é ele que confere o resultado (ex.: render "ok" sem o vídeo vira
      // erro), e a notificação dizia "Prévia pronta" de um render que o antivírus tinha interrompido
      try {
        try { if (onDone) onDone(code, job); } catch (e) { job.state = "erro"; job.log += "\n" + e.message; }
        // antivírus apagou o HyperFrames no meio: a última linha do log (a que a tela mostra) diz o que houve e o que fazer
        if (job.state === "erro" && ["render", "exportar", "mp4", "preparar"].includes(kind)) {
          const fer = require("./ferramentas");
          if (fer.hyperframesBarrado()) { job.motivo = "antivirus"; job.log = (job.log + "\n" + fer.AVISO_HF).slice(-6000); }
        }
        logErro("JOB_FIM", `${kind} ${job.dir} código=${code}${job.motivo ? " (" + job.motivo + ")" : ""} em ${Math.round((job.fim - job.started) / 1000)} s`);
        registrarTempo(job);
        avisarExtensoes("fim", id, kind, job.dir, job.state, Math.round((job.fim - job.started) / 1000));
        emitirEvento({ tipo: "job", id, kind, estado: job.state, motivo: job.motivo || "", seg: Math.round((job.fim - job.started) / 1000), nome: path.basename(job.dir || "") });
      } finally { proximoDaFila(); }
    };
    p.on("close", fim);
    p.on("error", (e) => { job.log += " | " + e.message; fim(1); });
  };
  if (jobsAtivos >= maxJobs()) {
    job.log = `Na fila: aguardando ${jobsAtivos} render${jobsAtivos > 1 ? "s" : ""} anterior${jobsAtivos > 1 ? "es" : ""} terminar (um por vez, para não sobrecarregar o computador). Começa sozinho. `;
    job.iniciar = iniciar; filaJobs.push(iniciar);
  } else iniciar();
  return job;
}
// cancela um render/exportação: se ainda está na fila só sai dela; se já roda, encerra o cmd e os filhos dele
// (npx → node → Chrome/ffmpeg). taskkill /T /F é o jeito do Windows de matar a árvore inteira.
function cancelarJob(id) {
  const job = jobs[id]; if (!job || job.state !== "rodando") return false;
  job.cancelado = true;
  if (!job.proc) { // na fila: nunca chegou a rodar
    const i = filaJobs.indexOf(job.iniciar); if (i >= 0) filaJobs.splice(i, 1);
    job.state = "cancelado"; job.fim = Date.now(); job.log += "\nCancelado antes de começar."; return true;
  }
  const pid = job.proc.pid;
  try { spawn(path.join(process.env.SystemRoot || "C:\\Windows", "System32", "taskkill.exe"), ["/pid", String(pid), "/t", "/f"], { windowsHide: true, stdio: "ignore" }).on("error", () => { try { job.proc.kill(); } catch {} }); }
  catch { try { job.proc.kill(); } catch {} }
  logErro("JOB_CANCELADO", `${job.kind} ${job.dir}`);
  return true;
}
// exportação: o exportar.js anuncia cada faixa ("@ec-item {json}") e o render dela manda a porcentagem ("pct"); lido
// linha a linha na chegada, porque o job.log guarda só o fim da saída
function lerItens(job, txt) {
  const linhas = txt.split(/\r?\n/), resto = linhas.pop();
  for (const l of linhas) {
    const m = l.match(/@ec-item (\{.*\})/);
    if (m) { try { const it = JSON.parse(m[1]), i = job.itens.findIndex((x) => x.id === it.id); if (i < 0) job.itens.push(it); else job.itens[i] = { ...job.itens[i], ...it }; } catch {} continue; }
    const p = l.match(/"pct":\s*(\d+)/), r = p && job.itens.find((x) => x.estado === "rodando");
    if (r) r.pct = +p[1];
  }
  return resto.length > 4000 ? "" : resto;
}
// tempo de cada render/exportação no editclau.log, com o resumo por etapa do HyperFrames: é por aqui que se descobre onde demorou
function registrarTempo(job) {
  const limpo = job.log.replace(/\x1b\[[0-9;]*m/g, "");
  const etapas = (limpo.match(/[^\r\n]*capture [\d.]+s[^\r\n]*/g) || []).pop();
  const workers = (limpo.match(/\((\d+) workers?\)/g) || []).pop();
  console.log(`${new Date().toLocaleString("pt-BR")} · ${job.kind === "exportar" ? "exportação" : job.kind === "mp4" ? "MP4 final" : "prévia"} ${job.state === "ok" ? "pronta" : "com erro"} em ${Math.round((job.fim - job.started) / 1000)} s · ${job.dir}`
    + (etapas ? `\n    ${etapas.trim()}${workers ? " " + workers : ""}` : ""));
}

function studioUrl(dir) {
  return new Promise((res) => {
    execFile("cmd.exe", ["/d", "/s", "/c", "npx", "hyperframes", "preview", "--status"], { cwd: dir, windowsHide: true }, (err, so, se) => {
      const txt = (so || "") + (se || "");
      const m = txt.match(/https?:\/\/localhost:\d+[^\s]*/);
      res(m ? m[0] : null);
    });
  });
}

function previewLogUrl() {
  // o preview --background grava o endereço do Studio no log dele
  const d = path.join(process.env.USERPROFILE, ".local", "state", "hyperframes", "previews");
  let best = null;
  try {
    for (const f of fs.readdirSync(d)) {
      const full = path.join(d, f);
      const st = fs.statSync(full);
      if (!best || st.mtimeMs > best.t) best = { full, t: st.mtimeMs };
    }
    if (!best) return null;
    const m = fs.readFileSync(best.full, "utf8").match(/Studio\s+(http:\/\/localhost:\d+\/#project\/[^\s]+)/);
    return m ? m[1] : null;
  } catch { return null; }
}

// painel do Premiere (premiere/<id>): fila de áudios para inserir na agulha, só em memória
const PREMIERE_ID = "com.editclau.premiere";
const premiere = { fila: [], n: 0, visto: 0, versao: "" };
// o painel vai no pacote do programa e se instala sozinho: ao ligar, se o Premiere existe neste PC e a cópia em
// CEP/extensions falta ou difere da daqui, copia de novo (só arquivos). O painel é assinado (META-INF): mudou, reassine (LEIA-ME).
const pastaPainelPremiere = () => path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "Adobe", "CEP", "extensions", PREMIERE_ID);
// Premiere em qualquer disco (15/11/2026): Arquivos de Programas do sistema e "<letra>:\Program Files\Adobe" ou "<letra>:\Adobe"
// nos outros discos (instalação fora do C:). Só fs.
function premiereNestePC() {
  if (TESTES) return false; // o painel do Premiere é o do oficial
  const tem = (dir) => { try { return fs.readdirSync(dir).some((n) => /^Adobe Premiere Pro/i.test(n)); } catch { return false; } };
  const bases = [process.env.ProgramFiles, process.env["ProgramW6432"], process.env["ProgramFiles(x86)"]].filter(Boolean).map((p) => path.join(p, "Adobe"));
  for (const l of "CDEFGHIJ") for (const p of ["Program Files\\Adobe", "Arquivos de Programas\\Adobe", "Adobe"]) bases.push(l + ":\\" + p);
  return [...new Set(bases)].some(tem);
}
function instalarPainelPremiere(forcar = false) {
  if (TESTES) throw new Error("a versão de testes não mexe no painel do Premiere");
  const de = path.join(APP, "premiere", PREMIERE_ID), para = pastaPainelPremiere();
  if (!fs.existsSync(de)) return { instalado: false, mudou: false, pasta: para };
  const igual = !forcar && listarArquivos(de).every((rel) => { try { return fs.readFileSync(path.join(de, rel)).equals(fs.readFileSync(path.join(para, rel))); } catch { return false; } });
  if (igual) return { instalado: true, mudou: false, pasta: para };
  fs.rmSync(para, { recursive: true, force: true }); fs.cpSync(de, para, { recursive: true });
  return { instalado: true, mudou: true, pasta: para };
}
// skills que são ferramentas da equipe (15/11/2026): moram em ferramentas/<nome>/ (com SKILL.md), viajam no pacote
// do programa e, ao ligar, são copiadas para ~/.claude/skills/<nome> se faltam ou diferem. Só fs (antivírus).
// As dependências (Python, pacotes pip) não viajam: a própria skill confere e pede ao editor no primeiro uso.
// PC cujo editor se chamava "Base" antes de 21/11/2026: a skill pessoal dele se chamava editor-base, o mesmo nome da skill da
// equipe. Antes de instalar a da equipe, a pessoal vai para editor-base-pessoal (e o config acompanha); nada é apagado.
function migrarPerfilEditorBase() {
  if (CONFIG.editor?.skill !== "editor-base") return;
  const de = pastaSkill("editor-base"), para = pastaSkill("editor-base-pessoal");
  if (fs.existsSync(de) && !fs.existsSync(para)) {
    fs.renameSync(de, para);
    const f = path.join(para, "SKILL.md"); try { fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/^(name:\s*).*$/m, "$1editor-base-pessoal"), "utf8"); } catch {}
  }
  CONFIG.editor.skill = "editor-base-pessoal"; salvarConfig();
  try { // a seção pessoal do CLAUDE.md cita o nome da skill
    const t = lerClaudeMd(); if (t.includes("`editor-base`")) fs.writeFileSync(CLAUDE_MD, t.replace(/Skill pessoal: `editor-base`/g, "Skill pessoal: `editor-base-pessoal`"), "utf8");
  } catch {}
}
function instalarSkillsFerramentas() {
  try { migrarPerfilEditorBase(); } catch (e) { console.log("EditClau: não migrei o perfil editor-base: " + e.message); return []; } // sem migrar, não instala por cima
  const raiz = path.join(APP, "ferramentas"), mudaram = [];
  // skills da equipe que mudaram de nome: apaga a cópia antiga, só se for a da equipe (o SKILL.md diz que o servidor do EditClau a instala).
  // Também a pasta antiga em ferramentas/: quem atualizou antes de 07/12/2026 ficou com ela, e ela reinstalaria a skill velha.
  for (const [velho, novo] of [["revisar-editclau", "publicar-editclau"]]) {
    if (!fs.existsSync(path.join(raiz, novo, "SKILL.md"))) continue;
    let removeu = false;
    for (const dir of [path.join(raiz, velho), pastaSkill(velho)]) {
      let t = ""; try { t = fs.readFileSync(path.join(dir, "SKILL.md"), "utf8"); } catch { continue; }
      if (!/instalada e atualizada pelo servidor do EditClau/.test(t)) continue;
      try { fs.rmSync(dir, { recursive: true, force: true }); removeu = true; } catch {}
    }
    if (removeu) mudaram.push(velho + " (removida, agora " + novo + ")");
  }
  let nomes = [];
  try { nomes = fs.readdirSync(raiz, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(raiz, e.name, "SKILL.md"))).map((e) => e.name); } catch { return mudaram; }
  for (const nome of nomes) {
    if (!/^[a-z0-9-]+$/.test(nome) || nome === "banco-visual" || (nome.startsWith("editor-") && nome !== "editor-base")) continue; // nunca pisa no banco nem em skill pessoal (editor-base é a da equipe)
    const de = path.join(raiz, nome), para = pastaSkill(nome), arqs = listarArquivos(de).filter((rel) => !/(^|\/)__pycache__\//.test(rel));
    const igual = arqs.every((rel) => { try { return fs.readFileSync(path.join(de, rel)).equals(fs.readFileSync(path.join(para, rel))); } catch { return false; } });
    if (igual) continue;
    fs.mkdirSync(para, { recursive: true });
    for (const rel of arqs) { const f = path.join(para, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.copyFileSync(path.join(de, rel), f); }
    mudaram.push(nome);
  }
  return mudaram;
}

// ---------------------------------------------------------------- http helpers
// chat do Claude dentro do EditClau (15/12/2026): ver chat.js
// conversa geral (fora de projeto): id "geral" abre o Claude na própria pasta do EditClau
const chatDir = (id) => (String(id || "") === "geral" ? APP : pathOf(String(id || "")));
let _chat;
// lista de conversas do chat (20/12/2026, pedido do editor): só as do EditClau, ou seja, abertas na pasta do programa,
// no banco visual ou dentro de um projeto de vídeo ou de board (pastas monitoradas e avulsos). Conversa de outra pasta fica de fora.
const conversaDoEditClau = (dir) => { if (!dir) return false; try { return dentro(dir, APP) || dentro(dir, pastaBanco()) || dentroDasRaizes(dir) || dentroDasRaizesDesign(dir) || (CONFIG.ocultos || []).some((o) => dentro(dir, o)); } catch { return false; } };
const chat = () => (_chat = _chat || require("./chat")({ doEditClau: conversaDoEditClau, casaDoProjeto: (d) => (ehProjetoDesign(d) ? d : casaDoProjeto(d)), nomeProjeto: projetoDaPasta, alvoDaPasta: alvoDoChat, sessionsFor, claudeProjects: CLAUDE_PROJECTS, appDir: APP, logErro, diario, refrescaChats: () => { chatsMemo = null; }, chatsDoApp: () => desktopChats(),
  // todas as conversas do Claude neste PC (qualquer pasta), com o título e o "arquivada" do app
  // histórico do chat (17/12/2026): as mesmas sessões que o app lista, ou seja, as da conta em uso nele (a do registro mexido por
  // último), na pasta que o app mostra. Sessão de outra conta e id antigo de uma sessão do app ficam de fora; o que o app não conhece vai como "só aqui".
  todasSessoes: () => {
    const ch = desktopChats(), antigos = new Set(); let conta = null, m = -1;
    for (const c of ch.values()) { c.anteriores.forEach((id) => antigos.add(id)); if (c.mexido > m) { m = c.mexido; conta = c.conta; } }
    return claudeSessions(true).filter((s) => { const c = ch.get(s.id); return c ? c.conta === conta : !antigos.has(s.id); })
      .map((s) => { const c = ch.get(s.id); return { id: s.id, local: c?.local || null, arq: c?.arq || null, title: c?.title || s.title, archived: c?.archived || false, focado: c?.focado || 0, fimTurno: c?.fimTurno || 0, updated: s.updated, cwds: s.cwds, pastaApp: c?.pasta || null, cwdApp: c?.cwd || null, pai: c?.pai || null }; });
  } }));
// projeto a que uma pasta de trabalho do Claude pertence, pelo nome da pasta-mãe dele (null = não é de projeto): o nome das conversas no chat
let casasMemo = { t: 0, list: [] };
function projetoDaPasta(dir) {
  if (!dir || mesmo(dir, APP)) return null;
  if (Date.now() - casasMemo.t > 30000) {
    if (!scanCache.list.length) scanProjects();
    casasMemo = { t: Date.now(), list: [...scanCache.list, ...(scanDesignCache.list.length ? scanDesignCache.list : scanDesign())].map((p) => { const casa = casaDoProjeto(p.dir); return { casa, segs: segsOf(casa) }; }) };
  }
  const d = segsOf(dir);
  let melhor = null;
  for (const p of casasMemo.list) if (p.segs.length <= d.length && p.segs.every((x, i) => x === d[i]) && (!melhor || p.segs.length > melhor.segs.length)) melhor = p;
  if (!melhor) return null;
  const rel = path.relative(rootPath(rootOf(melhor.casa)), melhor.casa).replace(/\\/g, "/"), mae = path.dirname(melhor.casa), nome = CONFIG.names?.[rel] || path.basename(melhor.casa);
  return path.basename(mae) === "trechos" ? path.basename(casaDoProjeto(path.dirname(mae))) + " · " + nome : nome;
}
// projeto de uma conversa do chat e a tela de revisão dele (botão Revisar e avisos do chat, 16/12/2026). null = conversa fora de projeto
function etapaDoChat(dir, tipo, id) {
  const rev = readReview(dir), ult = rev?.rodadas?.[rev.rodadas.length - 1], mg = montagemResumo(dir);
  const montagem = { etapa: "Montagem", icone: "montagem", hash: "#/montagem/" + id }, tela = "#/p/" + id;
  if (tipo === "montagem") return montagem;
  const pendentes = ult ? (ult.notas || []).filter((n) => n.status !== "feito").length : 0;
  const ex = exportacaoDe(rev, { conferir: true });
  if (ex && !pendentes) return ex.mp4 || ex.faixas.length ? { etapa: "Exportado", icone: "ok", hash: tela } : { etapa: "Exportando", icone: "exportar", hash: tela };
  if (!ult && mg && mg.status !== "montada" && tipo !== "video" && !listVideos(dir).length) return montagem;
  return { etapa: "Revisão", icone: "olho", hash: tela };
}
function alvoDoChat(dir, cwd) {
  if (!dir || mesmo(dir, APP)) return null;
  if (!scanCache.list.length) scanProjects();
  if (!scanDesignCache.list.length) scanDesign();
  const video = scanCache.list, board = scanDesignCache.list, casa = segsOf(casaDoProjeto(cwd || dir)).join("/");
  const peso = (p) => (p.type === "hyperframes" || p.type === "video" ? 0 : 1) + (/[\\/]trechos[\\/]/i.test(p.dir) ? 2 : 0);
  let p = video.find((x) => mesmo(x.dir, dir)) || video.filter((x) => segsOf(casaDoProjeto(x.dir)).join("/") === casa).sort((a, b) => peso(a) - peso(b))[0];
  if (p) { const id = idOf(p.dir); return { pid: id, ...etapaDoChat(p.dir, detectType(p.dir) || p.type, id) }; }
  p = board.find((x) => mesmo(x.dir, dir)) || board.find((x) => segsOf(casaDoProjeto(x.dir)).join("/") === casa);
  if (p) { const id = idOf(p.dir); return { pid: id, etapa: "Board de Nós", icone: "no", hash: "#/d/" + id }; }
  return null;
}
let _ditado;
const ditado = () => (_ditado = _ditado || require("./ditado")({
  python: () => acharPython()?.exe,
  termos: () => { const d = readJson(path.join(__dirname, "banco-marcas.json"), {}); return (d.marcas || []).map((m) => m.nome).filter(Boolean); },
}));
// preparação do ditado neste PC (o que falta, e a instalação em andamento)
let ditadoInst = null; // { estado: "rodando" | "ok" | "erro", etapa, pct, erro }
function estadoDitado() {
  const py = acharPython(), mod = require("./ditado");
  return { python: !!py, falta: mod.faltando(py, temNvidia() ? require("./ferramentas").placaNvidia() : null), instalacao: ditadoInst };
}
function instalarDitado() {
  const py = acharPython();
  if (!py) throw new Error("Falta o Python: instale pelo assistente de boas-vindas");
  if (ditadoInst?.estado === "rodando") return;
  const eu = (ditadoInst = { estado: "rodando", etapa: "Começando", pct: 1 });
  require("./ditado").instalar(py, temNvidia() ? require("./ferramentas").placaNvidia() : null, (etapa, pct) => Object.assign(eu, { etapa, pct }))
    .then(() => { limparModeloAntigo(); ditado().desligar(); Object.assign(eu, { estado: "ok", pct: 100 }); })
    .catch((e) => Object.assign(eu, { estado: "erro", erro: String(e.message || e) }));
}
// Pedidos ao Claude no chat (16/12/2026): quando a preferência é "chat", abrirAgente não abre o app; deixa o pedido aqui e a
// resposta que sai em seguida (mesma rodada, sem await no meio) leva `chatPedido`, que a tela entrega ao chat. Vale 10 s.
let pedidoPend = null;
const explorador = require("./explorador"); // abrir pastas na frente da janela do EditClau
const send = (res, code, body, type = "application/json; charset=utf-8") => {
  if (pedidoPend && code < 300 && body && typeof body === "object" && !Buffer.isBuffer(body)) { if (Date.now() - pedidoPend.em < 10000) body = { ...body, chatPedido: { token: pedidoPend.token } }; pedidoPend = null; }
  res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
// junta os pedaços como bytes antes de decodificar (o arquivo de configuração tem dezenas de MB e acentos)
const readBody = (req) => new Promise((r) => { const partes = []; req.on("data", (d) => partes.push(d)); req.on("end", () => { try { r(JSON.parse(Buffer.concat(partes).toString("utf8") || "{}")); } catch { r({}); } }); });
const MIME = { ".html": "text/html; charset=utf-8", ".pdf": "application/pdf", ".avif": "image/avif", ".bmp": "image/bmp", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".md": "text/plain; charset=utf-8", ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".m4v": "video/mp4", ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json; charset=utf-8", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".aac": "audio/aac", ".ogg": "audio/ogg", ".flac": "audio/flac", ".aif": "audio/aiff", ".aiff": "audio/aiff" };

function safeJoin(base, rel) {
  const full = path.resolve(base, rel);
  return full.toLowerCase().startsWith(path.resolve(base).toLowerCase() + path.sep) || full.toLowerCase() === path.resolve(base).toLowerCase() ? full : null;
}

// ---------------------------------------------------------------- referências vinculadas do board (12/11/2026)
// O arquivo solto no board que já existe na pasta do projeto (a pasta do board ou a de cima dela) não é copiado:
// o nó aponta para ele (arquivo.vinculo = true, rel relativo à pasta do board, caminho = último caminho absoluto).
// Só o que vem de fora é copiado para referencias/<noId>/. Arquivo vinculado que some (renomeado, movido) fica com
// arquivo.falta = true e o board pede para vincular de novo, mostrando o último caminho, como o Premiere.
const EXT_IMG_REF = /\.(png|jpe?g|webp|gif|svg|avif|bmp|tiff?)$/i, EXT_VID_REF = /\.(mp4|mov|m4v|webm|mkv|avi|mxf|mts)$/i;
const PULAR_BUSCA_REF = new Set(["node_modules", ".git", ".lixeira-editclau", ".miniaturas", ".montagem-historico", "renders", ".rascunhos-design"]);
const PEDACO_REF = 65536;
function lerTrecho(f, pos, len) { const fd = fs.openSync(f, "r"); try { const b = Buffer.alloc(len); return b.subarray(0, fs.readSync(fd, b, 0, len, pos)); } finally { fs.closeSync(fd); } }
// começo e fim do arquivo (64 KB cada): com o nome e o tamanho, basta para reconhecer o mesmo arquivo
const assinaturaRef = (f, tam) => [lerTrecho(f, 0, Math.min(PEDACO_REF, tam)), lerTrecho(f, Math.max(0, tam - PEDACO_REF), Math.min(PEDACO_REF, tam))];
// comparação inteira, byte a byte (antes de apagar uma cópia)
function mesmoConteudo(a, b) {
  const ta = fs.statSync(a).size; if (ta !== fs.statSync(b).size) return false;
  const fa = fs.openSync(a, "r"), fb = fs.openSync(b, "r"), ba = Buffer.alloc(1 << 22), bb = Buffer.alloc(1 << 22);
  try { for (let pos = 0; pos < ta;) { const na = fs.readSync(fa, ba, 0, ba.length, pos), nb = fs.readSync(fb, bb, 0, bb.length, pos); if (!na || na !== nb || !ba.subarray(0, na).equals(bb.subarray(0, nb))) return false; pos += na; } return true; }
  finally { fs.closeSync(fa); fs.closeSync(fb); }
}
// onde procurar: a pasta de cima do board (a pasta do projeto que o editor criou, com o board dentro); rascunho: só ele
const pastaBuscaRef = (dir) => (ehRascunho(dir) ? dir : path.dirname(dir) || dir);
// procura um arquivo com um dos nomes e o tamanho dados que passe no teste; prefere o que não é cópia do próprio board
function acharArquivoIgual(dir, nomes, tam, aceita) {
  const alvos = new Set(nomes.filter(Boolean).map((n) => n.toLowerCase())), refsBoard = path.join(dir, "referencias"), t0 = Date.now();
  let vistos = 0, copia = null;
  const andar = (d, prof) => {
    if (prof > 6 || vistos > 40000 || Date.now() - t0 > 5000) return null;
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return null; }
    const pastas = [];
    for (const e of ents) {
      vistos++;
      const full = path.join(d, e.name);
      if (e.isDirectory()) {
        if (PULAR_BUSCA_REF.has(e.name.toLowerCase()) || e.name.startsWith(".")) continue;
        // referencias/ de OUTRO board são cópias do EditClau, não o original
        if (e.name.toLowerCase() === "referencias" && !mesmo(d, dir) && fs.existsSync(path.join(d, BOARD_FILE))) continue;
        pastas.push(full);
      } else if (e.isFile() && alvos.has(e.name.toLowerCase())) {
        let ok = false; try { ok = fs.statSync(full).size === tam && aceita(full); } catch {}
        if (!ok) continue;
        if (dentro(full, refsBoard)) { copia = copia || full; continue; }
        return full;
      }
    }
    for (const p of pastas) { const r = andar(p, prof + 1); if (r) return r; }
    return null;
  };
  return andar(pastaBuscaRef(dir), 0) || copia;
}
// cópia leve .mp4 (só para a tela) do vídeo que o navegador não toca; fica em referencias/<noId>/
function previaLeveRef(dir, noId, full) {
  if (NAVEGADOR_TOCA.includes(path.extname(full).toLowerCase())) return Promise.resolve(null);
  const refdir = path.join(dir, "referencias", noId); fs.mkdirSync(refdir, { recursive: true });
  const leve = path.join(refdir, ".previa-" + path.parse(full).name + ".mp4");
  if (fs.existsSync(leve)) return Promise.resolve(path.relative(dir, leve).replace(/\\/g, "/"));
  return new Promise((r) => execFile("ffmpeg", ["-v", "error", "-y", "-i", full, "-vf", "scale='min(720,iw)':-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", leve], { windowsHide: true, maxBuffer: 1 << 24 }, (e) => r(e ? null : path.relative(dir, leve).replace(/\\/g, "/"))));
}
// monta o arquivo do nó a partir de um caminho no disco (vinculado se estiver fora de referencias/ do board)
async function arquivoRefDeCaminho(dir, noId, full, antigo) {
  full = path.resolve(full);
  const st = fs.statSync(full), a = { rel: path.relative(dir, full).replace(/\\/g, "/"), nome: path.basename(full), tamanho: st.size };
  if (!dentro(full, path.join(dir, "referencias"))) { a.vinculo = true; a.caminho = full; }
  if (EXT_VID_REF.test(full)) {
    const pr = await ffprobe(full);
    Object.assign(a, { video: true, w: pr.width || 0, h: pr.height || 0, duracao: pr.duration ? Math.round(pr.duration * 100) / 100 : 0 });
    const pv = await previaLeveRef(dir, noId, full); if (pv) a.previa = pv;
  } else if (antigo?.w && antigo?.h) { a.w = antigo.w; a.h = antigo.h; }
  if (antigo?.mime && !a.video) a.mime = antigo.mime;
  return a;
}
// arquivos de referência de um nó (o único e a lista), como pares [onde, índice]
const arquivosDoNo = (n) => [...(n.arquivo && typeof n.arquivo === "object" ? [[n, "arquivo"]] : []), ...(Array.isArray(n.arquivos) ? n.arquivos.map((_, i) => [n.arquivos, i]) : [])];
// confere se os arquivos de referência ainda estão lá: marca falta, acompanha o projeto que mudou de lugar. Devolve se mudou algo.
function conferirArquivosRef(dir, board) {
  let mudou = false;
  for (const n of board.nos || []) {
    if (n.tipo !== "referencia" && n.tipo !== "refvideo") continue;
    for (const [o, k] of arquivosDoNo(n)) {
      const a = o[k]; if (!a?.rel) continue;
      const p = path.resolve(dir, a.rel);
      if (fs.existsSync(p)) { if (a.falta) { delete a.falta; mudou = true; } if (a.vinculo && (!a.caminho || !mesmo(a.caminho, p))) { a.caminho = p; mudou = true; } continue; }
      if (a.caminho && fs.existsSync(a.caminho)) { a.rel = path.relative(dir, a.caminho).replace(/\\/g, "/"); delete a.falta; mudou = true; continue; }
      if (!a.falta) { a.falta = true; mudou = true; }
      if (!a.caminho) { a.caminho = p; mudou = true; }
    }
  }
  return mudou;
}
// caminho no disco de uma mídia vinculada do board (a rota de mídia só serve, fora da pasta, o que o board aponta)
function midiaVinculada(dir, rel) {
  const board = readJson(path.join(dir, BOARD_FILE), null);
  for (const n of board?.nos || []) for (const [o, k] of arquivosDoNo(n)) {
    const a = o[k];
    if (a?.vinculo && a.rel === rel) { const p = path.resolve(dir, a.rel); return fs.existsSync(p) ? p : a.caminho && fs.existsSync(a.caminho) ? a.caminho : null; }
  }
  return null;
}
// troca as cópias em referencias/ pelo original igual que esteja na pasta do projeto e apaga a cópia (só se for idêntica, byte a byte)
async function trocarCopiasPorOriginais(dir) {
  if (ehRascunho(dir)) return { trocados: 0, bytes: 0 };
  const bf = path.join(dir, BOARD_FILE), board = readJson(bf, null); if (!board) return { trocados: 0, bytes: 0 };
  const refsBoard = path.join(dir, "referencias"), apagar = [];
  let trocados = 0, bytes = 0;
  for (const n of board.nos || []) {
    if (n.tipo !== "referencia" && n.tipo !== "refvideo") continue;
    for (const [o, k] of arquivosDoNo(n)) {
      const a = o[k]; if (!a?.rel || a.vinculo) continue;
      const cop = path.resolve(dir, a.rel);
      if (!dentro(cop, refsBoard) || !fs.existsSync(cop)) continue;
      const tam = fs.statSync(cop).size, [c1, c2] = assinaturaRef(cop, tam), nomeCop = path.basename(cop), semSufixo = nomeCop.replace(/ \(\d+\)(\.[^.]+)$/, "$1");
      const orig = acharArquivoIgual(dir, [nomeCop, semSufixo], tam, (f) => { if (dentro(f, refsBoard)) return false; const [x, y] = assinaturaRef(f, tam); return x.equals(c1) && y.equals(c2) && mesmoConteudo(f, cop); });
      if (!orig || dentro(orig, refsBoard)) continue;
      o[k] = { ...a, rel: path.relative(dir, orig).replace(/\\/g, "/"), nome: path.basename(orig), vinculo: true, caminho: path.resolve(orig) };
      delete o[k].falta;
      apagar.push(cop); trocados++; bytes += tam;
    }
  }
  if (!trocados) return { trocados, bytes };
  board.atualizado = new Date().toISOString();
  fs.writeFileSync(bf, JSON.stringify(board, null, 2), "utf8");
  try { await fecharArquivosDe(dir); } catch {}
  for (const f of apagar) { try { fs.unlinkSync(f); } catch {} try { const d = path.dirname(f); if (!fs.readdirSync(d).length) fs.rmdirSync(d); } catch {} }
  return { trocados, bytes, atualizado: board.atualizado };
}

const MIDIA_PEDACO = 3 * 1024 * 1024; // maior resposta de um pedido com Range de vídeo/áudio (ver streamFile)
function streamFile(req, res, file) {
  // pedido de mentira do /api/onda: devolve o caminho do arquivo em vez de mandá-lo
  if (req.__arquivo) { try { return req.__arquivo(fs.statSync(file).isFile() ? file : null); } catch { return req.__arquivo(null); } }
  let st;
  try { st = fs.statSync(file); } catch { return send(res, 404, { erro: "arquivo não encontrado" }); }
  if (!st.isFile()) return send(res, 404, { erro: "arquivo não encontrado" }); // pasta: o erro de leitura derrubaria o servidor
  // erro ao ler (arquivo apagado ou travado por outro programa) corta só esta resposta; sem isto, derruba o servidor inteiro
  // cada arquivo servido fica registrado enquanto está aberto: o navegador segura vídeos (miniaturas dos cards) por muito tempo,
  // e no Windows uma pasta com arquivo aberto não pode ser movida (lixeira). fecharArquivosDe() solta os de uma pasta
  const enviar = (opcoes) => {
    const st = fs.createReadStream(file, opcoes), reg = { file, st, res };
    arquivosAbertos.add(reg); st.on("close", () => arquivosAbertos.delete(reg));
    st.on("error", () => res.destroy()).pipe(res);
  };
  const type = MIME[path.extname(file).toLowerCase()] || "application/octet-stream";
  const range = req.headers.range;
  const m = range && range.match(/bytes=(\d*)-(\d*)/);
  if (m) {
    let start = m[1] ? parseInt(m[1], 10) : 0, end = m[2] ? parseInt(m[2], 10) : st.size - 1;
    if (start >= st.size) { res.writeHead(416, { "Content-Range": `bytes */${st.size}` }); return res.end(); }
    end = Math.min(end, st.size - 1);
    // vídeo e áudio em pedaços (22/12/2026): o navegador abre só 6 conexões com o servidor, e cada <video>/<audio> pedindo
    // "bytes=X-" segurava uma aberta enquanto bufferizava. Na Prévia rápida (5 clipes da apresentadora + fundo + títulos + voz
    // + trilha…) elas acabavam, e a mídia seguinte, o recarregar e os pedidos da tela esperavam na fila: a apresentadora sumia,
    // o som não tocava. Com o pedaço, a conexão volta para a fila a cada MIDIA_PEDACO e o navegador pede o resto quando precisar.
    if (/^(video|audio)\//.test(type) && end - start + 1 > MIDIA_PEDACO) end = start + MIDIA_PEDACO - 1;
    res.writeHead(206, { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${st.size}`, "Accept-Ranges": "bytes", "Content-Length": end - start + 1 });
    enviar({ start, end });
  } else {
    res.writeHead(200, { "Content-Type": type, "Content-Length": st.size, "Accept-Ranges": "bytes" });
    enviar();
  }
}

function ffprobe(file) {
  return new Promise((res) => {
    execFile("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate,width,height:format=duration", "-of", "json", file], { windowsHide: true }, (err, so) => {
      try {
        const j = JSON.parse(so); const s = j.streams[0]; const [a, b] = s.r_frame_rate.split("/").map(Number);
        res({ fps: b ? a / b : a, width: s.width, height: s.height, duration: parseFloat(j.format.duration) });
      } catch { res({ fps: 30, duration: null }); }
    });
  });
}

// forma de onda do áudio: picos normalizados (0–1) em n faixas; [] se o vídeo não tem áudio.
// IMPORTANTE: a varredura das amostras roda em fatias, com o event loop respirando entre elas.
// Em bloco único, um áudio de 3 min travava o servidor por ~85 ms — e o Banco de áudio dispara
// várias waveforms de uma vez, o que somava segundos de servidor parado ao abrir a aba.
const waveCache = new Map(); // "arquivo|mtime|n" -> picos
// 800 Hz dá ~2 300 amostras por faixa num áudio de 3 min: pico de sobra para 160 barras, com 5× menos
// dados para percorrer do que os 4 000 Hz de antes.
const WAVE_HZ = 800;
const respira = () => new Promise((r) => setImmediate(r));
async function picosDoBuffer(b, n, absoluto) {
  const total = Math.floor(b.length / 2);
  if (!total) return [];
  const peaks = new Array(n).fill(0), per = total / n;
  const FATIA = 120000; // ~15 ms de trabalho por volta do loop
  for (let ini = 0; ini < total; ini += FATIA) {
    const fim = Math.min(total, ini + FATIA);
    for (let i = ini; i < fim; i++) {
      const v = Math.abs(b.readInt16LE(i * 2));
      const k = Math.min(n - 1, Math.floor(i / per));
      if (v > peaks[k]) peaks[k] = v;
    }
    if (fim < total) await respira();
  }
  // absoluto (revisão): fração do fundo de escala, para o volume de cada bloco aparecer como é; senão, normalizado pelo maior pico
  const max = absoluto ? 32768 : Math.max(1, ...peaks);
  return peaks.map((v) => +Math.min(1, v / max).toFixed(3));
}
// Só algumas waveforms por vez: evita uma enxurrada de ffmpeg quando a lista inteira entra na tela.
let waveRodando = 0; const waveFila = [];
const vagaWave = () => waveRodando < 2 ? (waveRodando++, Promise.resolve()) : new Promise((r) => waveFila.push(r));
const liberaWave = () => { const prox = waveFila.shift(); if (prox) prox(); else waveRodando--; };
// trecho = { ini, dur } (s): só esse pedaço do arquivo (o que um bloco da timeline usa); absoluto = picos em escala real (sem normalizar)
async function waveform(file, n, trecho, absoluto) {
  let st; try { st = fs.statSync(file); } catch { return []; }
  const ini = trecho && trecho.ini > 0 ? trecho.ini : 0, dur = trecho && trecho.dur > 0 ? trecho.dur : 0;
  const key = `${file}|${st.mtimeMs}|${n}` + (ini || dur || absoluto ? `|${ini}|${dur}|${absoluto ? "a" : ""}` : "");
  if (waveCache.has(key)) return waveCache.get(key);
  await vagaWave();
  try {
    const b = await new Promise((res) => {
      const p = spawn("ffmpeg", ["-v", "error", ...(ini ? ["-ss", String(ini)] : []), ...(dur ? ["-t", String(dur)] : []), "-i", file, "-vn", "-ac", "1", "-ar", String(WAVE_HZ), "-f", "s16le", "-"], { windowsHide: true });
      const bufs = [];
      p.stdout.on("data", (d) => bufs.push(d));
      p.on("error", () => res(null));
      p.on("close", () => res(Buffer.concat(bufs)));
    });
    if (!b) return [];
    const out = await picosDoBuffer(b, n, absoluto);
    waveCache.set(key, out);
    return out;
  } finally { liberaWave(); }
}

// Recorte de um trecho do áudio (15/12/2026, pedido do editor): o Premiere e o programa só aceitam arrastar um arquivo, então o
// trecho marcado vira um WAV novo (o original nunca é tocado). Pasta: a do projeto do Premiere (painel manda o caminho do
// .prproj) ou, sem projeto, a pasta fixa em Documentos, fora do EditClau. A pasta só nasce no primeiro recorte; o mesmo trecho
// não é cortado duas vezes.
// 15/12/2026 (2ª versão): o corte feito no EditClau cai numa pasta TEMPORÁRIA em Documentos (Áudio/Vídeo separados); quando o
// clipe entra na timeline, o painel do Premiere copia o arquivo para "Recortes EditClau/<tipo>" ao lado do projeto, religa o
// clipe e apaga o temporário (ver editclauMoverRecortes no host.jsx). Cortes pelo painel, com o projeto salvo, já nascem lá.
const PASTA_RECORTES = "Recortes EditClau";
const pastaRecortesTemp = () => path.join(HOME, "Documents", "Recortes temporários EditClau");
function limparRecortesAntigos() { // sobra de quem nunca foi arrastado: some depois de 3 dias
  try {
    for (const tipo of fs.readdirSync(pastaRecortesTemp())) {
      const d = path.join(pastaRecortesTemp(), tipo);
      let l; try { l = fs.readdirSync(d); } catch { continue; }
      for (const n of l) { const p = path.join(d, n); try { if (Date.now() - fs.statSync(p).mtimeMs > 3 * 86400000) fs.unlinkSync(p); } catch {} }
    }
  } catch {}
}
async function cortarAudio(f, ini, fim, pastaProjeto, tipo = "Áudio") {
  ini = Math.max(0, +ini || 0); fim = +fim || 0;
  if (!(fim > ini + 0.05)) throw new Error("marque um trecho com entrada e saída");
  let base = path.join(pastaRecortesTemp(), tipo);
  if (pastaProjeto) {
    const p = path.resolve(String(pastaProjeto));
    let ok = false; try { ok = path.isAbsolute(p) && fs.statSync(p).isDirectory(); } catch {}
    if (ok) base = path.join(p, PASTA_RECORTES, tipo);
  }
  const t = (s) => { s = Math.round(s * 10) / 10; return Math.floor(s / 60) + "m" + String(Math.floor(s % 60)).padStart(2, "0") + (s % 1 ? "," + Math.round((s % 1) * 10) : "") + "s"; };
  const nome = path.basename(f, path.extname(f)).replace(/[<>:"/\\|?*]+/g, "_").slice(0, 80) + "__" + t(ini) + "-" + t(fim) + ".wav";
  const dest = path.join(base, nome);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 1000) return dest;
  fs.mkdirSync(base, { recursive: true }); limparRecortesAntigos();
  const tmp = dest + ".tmp.wav";
  await new Promise((res, rej) => {
    const p = spawn("ffmpeg", ["-v", "error", "-y", "-ss", String(ini), "-t", String(fim - ini), "-i", f, "-vn", "-c:a", "pcm_s16le", tmp], { windowsHide: true });
    let err = ""; p.stderr.on("data", (d) => (err += d)); p.on("error", rej);
    p.on("close", (c) => (c === 0 ? res() : rej(new Error("o ffmpeg não conseguiu cortar: " + err.slice(-200)))));
  });
  fs.renameSync(tmp, dest);
  return dest;
}

// Forma de onda do que um reprodutor toca (11/12/2026): o reprodutor só sabe a URL do vídeo, e cada tela serve mídia
// por uma rota diferente. Em vez de conhecer todas, o servidor pede a URL a si mesmo num pedido de mentira: o
// streamFile, em vez de mandar o arquivo, devolve o caminho (req.__arquivo). Resposta que não é arquivo (erro, json,
// transcodificação) = sem onda. Só GET e só deste servidor.
function arquivoDaUrl(url, host) {
  return new Promise((ok) => {
    let feito = false;
    const fim = (f) => { if (feito) return; feito = true; clearTimeout(t); ok(f || null); };
    const t = setTimeout(() => fim(null), 15000);
    const req = { method: "GET", url, headers: { host }, __arquivo: fim, on() { return this; }, once() { return this; }, socket: {} };
    const res = new (require("stream").Writable)({ write(c, e, cb) { fim(null); cb(new Error("sem arquivo")); } });
    Object.assign(res, { writeHead() { return res; }, setHeader() {}, getHeader() {}, removeHeader() {}, statusCode: 200 });
    res.on("error", () => {}); res.on("finish", () => fim(null));
    try { server.emit("request", req, res); } catch { fim(null); }
  });
}

// som de uma faixa para o mixer da revisão (mute/solo): o áudio do arquivo (até de um vídeo bruto pesado) vira um
// mp3 leve em renders/editclau/sons/, refeito só quando o arquivo muda
const sonsEmCurso = new Map();
function somDaFaixa(dir, file) {
  const st = fs.statSync(file);
  const nome = require("crypto").createHash("sha1").update(`${file}|${st.mtimeMs}|${st.size}`).digest("hex").slice(0, 16) + ".mp3";
  const pasta = path.join(dir, "renders", "editclau", "sons"), out = path.join(pasta, nome);
  if (fs.existsSync(out)) return Promise.resolve(out);
  if (sonsEmCurso.has(out)) return sonsEmCurso.get(out);
  fs.mkdirSync(pasta, { recursive: true });
  const tmp = out + ".tmp.mp3";
  const pr = new Promise((res, rej) => {
    const p = spawn("ffmpeg", ["-v", "error", "-y", "-i", file, "-vn", "-ac", "2", "-ar", "44100", "-b:a", "128k", tmp], { windowsHide: true });
    p.on("error", rej);
    p.on("close", (code) => { sonsEmCurso.delete(out); if (code === 0 && fs.existsSync(tmp)) { fs.renameSync(tmp, out); res(out); } else { fs.rmSync(tmp, { force: true }); rej(new Error("sem áudio neste arquivo")); } });
  });
  sonsEmCurso.set(out, pr);
  return pr;
}

// ---------------------------------------------------------------- sessões do Claude
// Cada sessão do Claude Code (CLI ou app) fica em ~/.claude/projects/<pasta>/<id>.jsonl, com as pastas de trabalho
// ("cwd") por onde passou e o título. Um projeto casa com a sessão quando uma dessas pastas é a do projeto (ou uma
// subpasta), ou quando o fim do caminho bate com a pasta do projeto: assim projetos que mudaram de lugar continuam achando a sessão.
// O app do Claude guarda o chat de cada sessão em claude-code-sessions/**/local_<id>.json (com o cliSessionId);
// com ele o botão abre o chat no app (claude://claude.ai/epitaxy/local_<id>) em vez de importar a sessão de novo.
const CLAUDE_PROJECTS = path.join(process.env.USERPROFILE || "", ".claude", "projects");
// Leve (20/11/2026): eram ~31 MB de JSON relidos e analisados a cada chamada (várias vezes por pedido, a cada poucos
// segundos), o que travava o servidor ~0,2–0,8 s por vez, inclusive o envio dos vídeos. Agora: o resultado vale 3 s e
// cada arquivo só é analisado de novo quando muda (mtime/tamanho).
const chatsArq = new Map(); // arquivo -> { m, s, v }
let chatsMemo = null;
function desktopChats() {
  if (chatsMemo && Date.now() - chatsMemo.t < 3000) return chatsMemo.map;
  const map = new Map(); // cliSessionId -> { local, title, archived }
  const L = process.env.LOCALAPPDATA || "", R = process.env.APPDATA || "";
  const bases = [path.join(R, "Claude", "claude-code-sessions")];
  try { for (const d of fs.readdirSync(path.join(L, "Claude-Data"))) bases.push(path.join(L, "Claude-Data", d, "claude-code-sessions")); } catch {}
  const walk = (d, depth, conta, org) => {
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const full = path.join(d, e.name);
      if (e.isDirectory() && depth < 3) walk(full, depth + 1, conta || e.name, conta ? org || e.name : null); // claude-code-sessions/<conta>/<organização>/
      else if (e.isFile() && /^local_[0-9a-f-]{36}\.json$/i.test(e.name)) {
        try {
          const st = fs.statSync(full), c = chatsArq.get(full);
          let v = c && c.m === st.mtimeMs && c.s === st.size ? c.v : undefined;
          if (v === undefined) { const j = JSON.parse(fs.readFileSync(full, "utf8")); v = j.cliSessionId ? [j.cliSessionId, { local: j.sessionId, title: j.title, archived: !!j.isArchived, arq: full, focado: j.lastFocusedAt || 0, fimTurno: j.lastTurnEdgeAt || 0, conta, org, pasta: j.originCwd || j.cwd || null, cwd: j.cwd || null, pai: j.displayParentSessionId || null, anteriores: Array.isArray(j.priorCliSessionIds) ? j.priorCliSessionIds : [], mexido: st.mtimeMs }] : null; chatsArq.set(full, { m: st.mtimeMs, s: st.size, v }); }
          if (v) map.set(v[0], v[1]);
        } catch {}
      }
    }
  };
  bases.forEach((b) => walk(b, 0, null, null));
  chatsMemo = { t: Date.now(), map };
  return map;
}
const sessCache = new Map(); // arquivo -> { mtime, info, lido }
// pedido do EditClau que a pessoa mandou na sessão (revisão, montagem, versão final): só mensagem dela, não o que o
// Claude escreveu ou leu. Marca a sessão que está trabalhando num pedido do EditClau (etiqueta "Claude editando").
const PEDIDO_EDITCLAU = /EditClau: (?:aplicar a revisão|montar o vídeo|exportar o MP4 final|versão final APROVADA|cadastrar as \d+ referência|ajustar (?:o recadastro|o cadastro|a ficha|o estilo))/;
function pedidosNas(linhas) {
  let ultimo = 0;
  for (const l of linhas) {
    if (!l.includes('"type":"user"') || !l.includes("EditClau: ")) continue;
    let o; try { o = JSON.parse(l); } catch { continue; }
    const c = o.message?.content, txt = typeof c === "string" ? c : Array.isArray(c) ? c.filter((b) => b.type === "text").map((b) => b.text).join("\n") : "";
    if (PEDIDO_EDITCLAU.test(txt)) ultimo = Date.parse(o.timestamp) || Date.now();
  }
  return ultimo;
}
// Fim do último turno do Claude na sessão (resposta encerrada ou interrompida pelo editor). Pedido do EditClau mais novo
// que isso = o Claude ainda está no pedido, mesmo sem ter usado Write/Edit (rodada feita só por comandos).
function fimNas(linhas) {
  let ultimo = 0;
  for (const l of linhas) {
    const resp = l.includes('"type":"assistant"') && (l.includes('"stop_reason":"end_turn"') || l.includes('"stop_reason":"stop_sequence"'));
    if (!resp && !l.includes("[Request interrupted by user")) continue;
    let o; try { o = JSON.parse(l); } catch { continue; }
    if (o.isSidechain) continue;
    const c = o.message?.content;
    const fim = o.type === "assistant" ? o.message?.stop_reason === "end_turn" || o.message?.stop_reason === "stop_sequence"
      : o.type === "user" && (typeof c === "string" ? c : Array.isArray(c) ? c.filter((b) => b.type === "text").map((b) => b.text).join("") : "").startsWith("[Request interrupted by user");
    if (fim) ultimo = Math.max(ultimo, Date.parse(o.timestamp) || 0);
  }
  return ultimo;
}
// Última vez que o Claude de fato MEXEU em arquivo nesta sessão (Write/Edit/MultiEdit/NotebookEdit) — não conta
// Bash nem leitura. Junto com o pedido em andamento (fimNas), decide o selo "Claude editando": sessão só de papo não acende.
const FERRAMENTAS_EDICAO = /"name":"(?:Write|Edit|MultiEdit|NotebookEdit)"/;
function ultimaEdicaoNas(linhas) {
  let ultimo = 0;
  for (const l of linhas) {
    if (!l.includes('"type":"assistant"') || !FERRAMENTAS_EDICAO.test(l)) continue;
    let o; try { o = JSON.parse(l); } catch { continue; }
    const c = o.message?.content;
    if (!Array.isArray(c) || !c.some((b) => b.type === "tool_use" && /^(Write|Edit|MultiEdit|NotebookEdit)$/.test(b.name))) continue;
    ultimo = Math.max(ultimo, Date.parse(o.timestamp) || 0);
  }
  return ultimo;
}
// Banco visual (18/12/2026): em que referência o Claude está mexendo agora (o card pisca, como o do projeto). O pedido
// do botão diz o que é (cadastrar ou ajustar); o que as ferramentas gravam diz qual ficha. Acumula sobre `antes`.
const PEDIDO_BANCO = /EditClau(?: Estilo)?: (cadastrar (?:as \d+ referência|no banco visual a referência (n[a-z0-9]{8}))|ajustar (?:o estilo de arte|o cadastro da ficha|o recadastro da ficha|a ficha) ([A-Z]{1,3}\d{2,3}))/;
function bancoNas(linhas, antes = null) {
  let r = antes;
  const novo = () => (r ||= { pedido: null, escreveu: 0, toques: {} });
  for (const l of linhas) {
    const deUsuario = l.includes('"type":"user"') && l.includes("EditClau") && l.includes("banco visual");
    const deFerramenta = !deUsuario && l.includes('"type":"assistant"') && l.includes('"tool_use"') && /banco-visual|recadastro\.js/.test(l);
    if (!deUsuario && !deFerramenta) continue;
    let o; try { o = JSON.parse(l); } catch { continue; }
    const t = Date.parse(o.timestamp) || Date.now(), c = o.message?.content;
    if (deUsuario) {
      const txt = typeof c === "string" ? c : Array.isArray(c) ? c.filter((b) => b.type === "text").map((b) => b.text).join("\n") : "";
      const m = txt.match(PEDIDO_BANCO);
      if (m) novo().pedido = { t, tipo: m[1].startsWith("cadastrar") ? "cadastrando" : "ajustando", alvo: m[2] || m[3] || null };
      continue;
    }
    for (const b of Array.isArray(c) ? c : []) {
      if (b.type !== "tool_use" || !/^(Write|Edit|MultiEdit|Bash|PowerShell)$/.test(b.name)) continue;
      const inp = b.input || {}, cmd = String(inp.command || ""), arq = String(inp.file_path || ""), grava = !cmd && /banco-visual/.test(arq);
      if (!cmd && !grava) continue;
      const chaves = new Set((cmd || JSON.stringify(inp)).match(/(?<![A-Za-z0-9])n[a-z0-9]{8}(?![A-Za-z0-9])/g) || []);
      for (const m of (cmd || arq).matchAll(/(?:--codigo\s+|(?:medidas|clips|demos)[\\/]+)([A-Z]{1,3}\d{2,3})\b/g)) if (grava || /recadastro\.js|>|-y /.test(cmd)) chaves.add(m[1]);
      if (grava) {
        // ficha criada ou mudada: o título "## T23" que entrou; sem título novo, o da ficha que está sendo editada
        const titulos = (x) => [...String(x || "").matchAll(/^## ([A-Z]{1,3}\d{2,3})\b/gm)].map((m) => m[1]);
        for (const e of inp.edits || [inp]) {
          const velhos = titulos(e.old_string), novos = titulos(e.new_string ?? e.content).filter((x) => !velhos.includes(x));
          (novos.length ? novos : e.content ? [] : velhos).forEach((x) => chaves.add(x));
          for (const m of String(e.new_string || "").matchAll(/code: "([A-Z]{1,3}\d{2,3})"/g)) chaves.add(m[1]);
        }
      }
      if (grava || /recadastro\.js["']? +enviar/.test(cmd)) novo().escreveu = t;
      chaves.forEach((k) => (novo().toques[k] = t));
    }
  }
  return r;
}
// { "<id da referência nova ou código da ficha>": "cadastrando" | "ajustando" } do que está em andamento
function bancoAtivo() {
  const out = {}, agora = Date.now();
  const cands = claudeSessions(true).filter((s) => s.banco && agora - s.updated < 600000);
  if (!cands.length) return out;
  const lista = (f, k) => { const j = readJson(path.join(pastaBanco(), ...f), []); return Array.isArray(j) ? j : j?.[k] || []; };
  const novos = lista(["novos", "novos.json"], "novos"), recad = lista(["recadastros", "recadastros.json"], "recadastros");
  for (const s of cands) {
    const { pedido, toques, escreveu } = s.banco;
    const noPedido = !!pedido && pedido.t > s.fim, solto = escreveu && agora - escreveu < 90000; // conversa sem o botão
    if (!noPedido && !solto) continue;
    const desde = noPedido ? pedido.t : agora - 90000;
    const alvos = new Set(Object.keys(toques).filter((k) => toques[k] >= desde));
    if (noPedido && pedido.alvo) alvos.add(pedido.alvo);
    else if (noPedido && pedido.tipo === "cadastrando") novos.filter((n) => n.status !== "cadastrado" && !(Date.parse(n.criada) > pedido.t)).forEach((n) => alvos.add(n.id));
    // a referência nova vira ficha: o card da ficha e o de avaliação piscam junto
    for (const n of novos) if (alvos.has(n.id)) (String(n.codigo || "").match(/\b[A-Z]{1,3}\d{2,3}\b/g) || []).forEach((x) => alvos.add(x));
    for (const x of recad) if (alvos.has(x.novo)) alvos.add(x.codigo);
    alvos.forEach((k) => (out[k] = noPedido ? pedido.tipo : "ajustando"));
  }
  return out;
}
// leve: arquivo já lido antes só lê o trecho novo (as sessões só crescem no fim), sem reler tudo a cada consulta;
// usado pela etiqueta "Claude editando", que pergunta a cada poucos segundos
function claudeSessions(leve = false) {
  const out = [];
  let dirs = [];
  try { dirs = fs.readdirSync(CLAUDE_PROJECTS, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { return out; }
  for (const d of dirs) {
    let files = [], todos = [];
    try { todos = fs.readdirSync(path.join(CLAUDE_PROJECTS, d.name)); files = todos.filter((f) => /^[0-9a-f-]{36}\.jsonl$/i.test(f)); } catch { continue; }
    const soltas = new Set(todos.filter((f) => f.endsWith(".desktop-released.json")));
    for (const f of files) {
      const full = path.join(CLAUDE_PROJECTS, d.name, f);
      let st; try { st = fs.statSync(full); } catch { continue; }
      // sessão excluída no app (11/12/2026): o app apaga o .jsonl e deixa <id>.desktop-released.json ("reason": "delete").
      // Se o .jsonl ficar para trás (sem nada escrito depois da exclusão), não conta: reabrir com claude://resume
      // ressuscitaria a conversa apagada; sem ela, o botão abre uma sessão nova
      const solta = f.slice(0, 36) + ".desktop-released.json";
      if (soltas.has(solta)) { try { const mf = path.join(CLAUDE_PROJECTS, d.name, solta); if (fs.statSync(mf).mtimeMs >= st.mtimeMs && JSON.parse(fs.readFileSync(mf, "utf8")).reason === "delete") continue; } catch {} }
      const c = sessCache.get(full);
      if (c && c.mtime === st.mtimeMs) { out.push(c.info); continue; }
      if (c && leve && st.size >= c.lido) {
        try {
          const fd = fs.openSync(full, "r"), buf = Buffer.alloc(st.size - c.lido); fs.readSync(fd, buf, 0, buf.length, c.lido); fs.closeSync(fd);
          const fimLinha = buf.lastIndexOf(10) + 1, linhasNovas = buf.subarray(0, fimLinha).toString("utf8").split("\n");
          const ped = pedidosNas(linhasNovas), ed = ultimaEdicaoNas(linhasNovas), fim = fimNas(linhasNovas);
          c.lido += fimLinha; c.info.banco = bancoNas(linhasNovas, c.info.banco); if (ped) c.info.pedido = ped; if (ed) c.info.editando = ed; if (fim) c.info.fim = fim;
        } catch {}
        out.push({ ...c.info, updated: st.mtimeMs }); continue;
      }
      let txt = ""; try { txt = fs.readFileSync(full, "utf8"); } catch { continue; }
      const cwds = new Set();
      for (const m of txt.matchAll(/"cwd":"((?:[^"\\]|\\.)*)"/g)) { try { cwds.add(JSON.parse(`"${m[1]}"`)); } catch {} }
      const titles = [...txt.matchAll(/"customTitle":"((?:[^"\\]|\\.)*)"/g)];
      let title = ""; try { title = titles.length ? JSON.parse(`"${titles[titles.length - 1][1]}"`) : ""; } catch {}
      const linhas = txt.split("\n");
      const info = { id: f.slice(0, 36), title: title || "Sessão sem título", updated: st.mtimeMs, cwds: [...cwds], pedido: pedidosNas(linhas), fim: fimNas(linhas), editando: ultimaEdicaoNas(linhas), banco: bancoNas(linhas) };
      sessCache.set(full, { mtime: st.mtimeMs, info, lido: Buffer.byteLength(txt.slice(0, txt.lastIndexOf("\n") + 1), "utf8") });
      out.push(info);
    }
  }
  return out;
}
// "/c/Users/x" e "C:\Users\x" viram ["c:", "users", "x"]
const segsOf = (p) => String(p).replace(/\\/g, "/").replace(/^\/([a-z])\//i, "$1:/").toLowerCase().split("/").filter(Boolean);
// base: { sessoes, chats } já lidos (para conferir vários projetos de uma vez)
function sessionsFor(dir, leve = false, base = null) {
  // Projeto em subpasta (11/12/2026): a sessão é da casa (a pasta do vídeo, onde abrirAgente abre), e a subpasta
  // EditClau fica dentro dela. Antes o fim "editclau" casava com qualquer sessão numa pasta chamada EditClau
  // (inclusive a do programa) e o pedido do projeto podia ir parar na conversa errada.
  const casa = casaDoProjeto(dir), sub = casa !== dir;
  const proj = segsOf(casa), dirSegs = segsOf(dir), rootLen = segsOf(rootPath(rootOf(dir))).length;
  const anchor = Math.min(rootLen + 1, proj.length - 1); // pasta do projeto logo abaixo do grupo (ex.: "VID 5-…")
  const score = (cwd) => {
    const c0 = segsOf(cwd);
    // a pasta de um trecho (trechos/trecho-N) é outro projeto, com sessão própria
    if (c0.length > dirSegs.length + 1 && c0[dirSegs.length] === "trechos" && dirSegs.every((s, i) => s === c0[i])) return 0;
    // a pasta do projeto ou uma subpasta
    if (c0.length >= proj.length && proj.every((s, i) => s === c0[i])) return 1000 + c0.length;
    // sessão numa pasta-mãe do projeto (ex.: a do vídeo, quando o projeto é um trecho em trechos/trecho-N) não é dele:
    // reabrir essa sessão mandava o pedido do trecho para a conversa do vídeo inteiro
    if (c0.length < proj.length && c0.every((s, i) => s === proj[i])) return 0;
    // projeto em subpasta que mudou de lugar: a sessão antiga pode estar na subpasta (…/<vídeo>/EditClau)
    const c = sub && c0.length > 1 && c0[c0.length - 1] === dirSegs[dirSegs.length - 1] ? c0.slice(0, -1) : c0;
    const last = c[c.length - 1];
    for (let p = proj.length - 1; p >= anchor; p--) {
      if (proj[p] !== last) continue;
      let k = 1; while (p - k >= 0 && c.length - 1 - k >= 0 && proj[p - k] === c[c.length - 1 - k]) k++;
      if (p - k + 1 <= anchor) return p * 10 + k; // o trecho igual inclui a pasta do projeto
    }
    return 0;
  };
  const chats = base?.chats || desktopChats();
  // arquivada = no app do Claude ou na lista do chat do EditClau (/clear e Arquivar; o app pode regravar o dele, e conversa só do chat não existe lá)
  let noChat = []; try { noChat = JSON.parse(fs.readFileSync(path.join(HOME, ".claude", "editclau-chat-arquivadas.json"), "utf8")).ids || []; } catch {}
  return (base?.sessoes || claudeSessions(leve))
    .map((s) => { const c = chats.get(s.id); return { id: s.id, local: c?.local || null, title: c?.title || s.title, archived: !!c?.archived || noChat.includes(s.id), arq: c?.arq || null, focado: c?.focado || 0, fimTurno: c?.fimTurno || 0, updated: s.updated, pedido: s.pedido || 0, fim: s.fim || 0, editando: s.editando || 0, inicio: s.cwds[0] || null, score: Math.max(0, ...s.cwds.map(score)) }; })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || b.updated - a.updated);
}
// o Claude está mexendo neste projeto agora? Não basta a sessão estar aberta na pasta (o editor às vezes pergunta
// outra coisa, sem relação, na mesma sessão). Conta: (1) um pedido do EditClau ainda sem resposta final, com a sessão
// mexendo nos últimos 10 min (a rodada pode ser toda por Bash, e um comando longo não escreve nada por minutos); ou
// (2) arquivo escrito/editado há pouco (Write/Edit/MultiEdit/NotebookEdit — ver ultimaEdicaoNas). Candidatas: sessão que
// recebeu um pedido do EditClau ou que trabalha na própria pasta do projeto (conversas que só citam a pasta não entram).
function claudeAtivo(dir, base) {
  const cands = sessionsFor(dir, true, base).filter((x) => x.pedido || x.score >= 1000);
  const p = cands.filter((x) => x.pedido > x.fim && Date.now() - x.updated < 600000).sort((a, b) => b.pedido - a.pedido)[0];
  if (p) return { ativo: true, ha: Date.now() - p.updated, titulo: p.title || null, motor: "claude" };
  const s = cands.filter((x) => x.editando).sort((a, b) => b.editando - a.editando)[0];
  const ha = s ? Date.now() - s.editando : null;
  if (ha != null && ha < 90000) return { ativo: true, ha, titulo: s?.title || null, motor: "claude" };
  return { ativo: false, ha, titulo: s?.title || null };
}
// App do Claude para desktop: o instalador põe o claude.exe em %LOCALAPPDATA%\AnthropicClaude\app-<versão>\ (e um
// lançador na raiz). Os links claude:// vão direto para ele, como o Windows faria (registro: claude.exe "%1"):
// o explorer.exe perde tudo depois do "?" (a pasta e o pedido) e o rundll32 é vigiado pelo antivírus.
function claudeExe() {
  const base = path.join(process.env.LOCALAPPDATA || path.join(HOME, "AppData", "Local"), "AnthropicClaude");
  const ver = (n) => n.slice(4).split(".").map(Number);
  let versoes = [];
  try { versoes = fs.readdirSync(base).filter((n) => /^app-\d/.test(n) && fs.existsSync(path.join(base, n, "claude.exe"))); } catch {}
  versoes.sort((a, b) => { const x = ver(a), y = ver(b); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((y[i] || 0) !== (x[i] || 0)) return (y[i] || 0) - (x[i] || 0); return 0; });
  if (versoes.length) return path.join(base, versoes[0], "claude.exe");
  if (fs.existsSync(path.join(base, "claude.exe"))) return path.join(base, "claude.exe");
  // versão da Microsoft Store: o exe fica em WindowsApps (fechado para o Node); abre pelo atalho do app, que o
  // fs.existsSync não enxerga (stat dá EACCES), por isso o lstat
  const loja = path.join(process.env.LOCALAPPDATA || path.join(HOME, "AppData", "Local"), "Microsoft", "WindowsApps", "claude-desktop.exe");
  try { fs.lstatSync(loja); return loja; } catch { return null; }
}
const SEM_APP_CLAUDE = "O app do Claude para desktop não está instalado neste computador.";
// abre um link: claude:// pelo claude.exe (devolve false se o app não estiver instalado); http(s) pelo explorer.exe
function openUrl(url) {
  if (/^claude:/i.test(url)) {
    const exe = claudeExe(); if (!exe) return false;
    spawn(exe, [url], { detached: true, windowsHide: true, stdio: "ignore" }).on("error", () => {}).unref(); // direto no app: foi assim que o resume criou a sessão do projeto às 00:08 (21/12/2026)
    return true;
  }
  spawn("explorer.exe", [url], { detached: true, windowsHide: true }).unref();
  return true;
}
// abre o Claude na pasta: sessão o.session (chat do app ou importada da CLI) ou nova com o pedido escrito.
// Projeto em subpasta (11/12/2026): abre na casa (a pasta do vídeo, acima de <pasta>/EditClau), não na subpasta: o
// app mostrava "EditClau" como pasta (parecia a do programa) e a sessão ficava sem as gravações (../). Os pedidos
// continuam citando o caminho da subpasta (MONTAGEM.json, REVISAO.json…), então o Claude acha o projeto.
// preferência do editor (perfil, fora do programa): os pedidos do EditClau abrem no app do Claude (padrão) ou no chat do EditClau
const ARQ_DESTINO = path.join(HOME, ".claude", "editclau-pedidos.json");
const destinoPedidos = () => { try { return JSON.parse(fs.readFileSync(ARQ_DESTINO, "utf8")).destino === "chat" ? "chat" : "app"; } catch { return "app"; } };
const pedidosChat = new Map(); // token -> { dir, prompt, session, em }
// diário de bordo do projeto (22/12/2026): ver diario.js e regras/diario.md
let _diario = null;
const diario = () => (_diario = _diario || require("./diario-vigia")({ appDir: APP, sessionsFor, claudeProjects: CLAUDE_PROJECTS, logErro, listar: () => [...scanProjects(false), ...scanDesign(false)].map((p) => p.dir).filter(Boolean) }));
function abrirAgente(dir, prompt, o = {}) {
  const dirPedido = dir;
  if (!ehProjetoDesign(dir)) dir = casaDoProjeto(dir); // board (17/12/2026): abre na pasta do BOARD.json, porque saidaEm e as referências do pedido são relativos a ela
  const motor = "claude";
  if (!o.forcarApp && destinoPedidos() === "chat" && chat().existe()) { // forcarApp: o editor pediu "no app" de propósito
    const token = require("crypto").randomBytes(12).toString("hex"), agora = Date.now();
    for (const [k, v] of pedidosChat) if (agora - v.em > 10 * 60 * 1000) pedidosChat.delete(k);
    pedidosChat.set(token, { dir, prompt: String(prompt || ""), session: o.session || null, em: agora });
    pedidoPend = { token, em: agora };
    return { ok: true, motor: "chat", url: null };
  }
  let url; const recado = prompt && !o.session ? diario().recado(dirPedido) : "";
  if (o.session) { const c = desktopChats().get(o.session); url = c ? `claude://claude.ai/epitaxy/${c.local}` : `claude://resume?session=${o.session}`; }
  else url = `claude://code/new?folder=${encodeURIComponent(dir)}` + (prompt ? `&q=${encodeURIComponent(String(prompt).slice(0, 4000 - recado.length) + recado)}` : "");
  if (!openUrl(url)) return { ok: false, motor, erro: SEM_APP_CLAUDE, semApp: true };
  if (prompt && !o.session) diario().pedido(dirPedido, prompt, { via: "app" });
  return { ok: true, motor, url };
}
// resposta 409 padrão quando o Claude não abriu (a tela oferece copiar o pedido)
const falhaAgente = (res, r, dir, prompt) => send(res, 409, { erro: r.erro, semApp: !!r.semApp, motor: r.motor, dir, prompt });

// ---------------------------------------------------------------- banco de áudio
// Músicas e efeitos das pastas em "audioRoots" do config. Categoria = primeira subpasta dentro da raiz.
const AUDIO_EXT = [".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac", ".aif", ".aiff", ".opus", ".wma", ".amr", ".ac3", ".caf", ".aifc", ".mka"];
// ---------------------------------------------------------------- banco de encerramentos prontos (13/11/2026)
// Encerramentos já editados das empresas (mp4 fechado ou .mov com fundo transparente), prontos para entrar no fim do vídeo.
// Não é referência de estilo: o arquivo vai como está. O banco só aponta para os arquivos (nada é copiado): pastas
// cadastradas (cada subpasta = uma empresa) e arquivos avulsos. Fica em banco-encerramentos.json (de cada PC, não viaja no pacote).
// Arquivos da mesma empresa com o mesmo título (sem a palavra do formato: 9x16, vertical…) viram um cartão só, com uma versão por formato.
const ENC_DATA = path.join(APP, "banco-encerramentos.json"), ENC_CACHE = path.join(APP, ".encerramentos-cache");
const EXT_ENC = /\.(mp4|mov|m4v|webm)$/i;
const lerEnc = () => { const d = readJson(ENC_DATA, {}); return { pastas: (Array.isArray(d.pastas) ? d.pastas : []).map((p) => typeof p === "string" ? { caminho: p, empresa: "" } : p && typeof p.caminho === "string" ? { caminho: p.caminho, empresa: String(p.empresa || "").slice(0, 60) } : null).filter(Boolean), avulsos: (Array.isArray(d.avulsos) ? d.avulsos : []).filter((a) => a && typeof a.caminho === "string") }; };
const gravarEnc = (d) => fs.writeFileSync(ENC_DATA, JSON.stringify(d, null, 2), "utf8");
const encInfos = new Map(); // caminho|mtime|tamanho -> Promise<info>
const encExtras = new Set(); // arquivos escolhidos só para um vídeo (fora do banco): também têm prévia
let encScan = { t: 0, v: null, p: null };
const encReset = () => { encScan.t = 0; encScan.v = null; };
const formatoDe = (w, h) => { const r = w / h; return r < 0.7 ? "9:16" : r < 0.9 ? "4:5" : r < 1.1 ? "1:1" : r < 1.5 ? "4:3" : "16:9"; };
const FMT_ORDEM = ["9:16", "4:5", "1:1", "4:3", "16:9"];
const TOKEN_FMT = /(^|[\s._-])(9\s*[x:×]\s*16|16\s*[x:×]\s*9|1\s*[x:×]\s*1|4\s*[x:×]\s*5|vertical|horizontal|quadrado|stories|story|reels|feed|fundo\s*transparente|transparente|alfa|alpha)(?=[\s._-]|$)/gi;
const tituloEnc = (nome) => path.parse(nome).name.replace(TOKEN_FMT, " ").replace(/[\s._-]+/g, " ").trim() || path.parse(nome).name;
// Muitos .mov de encerramento têm canal alfa mas o fundo é opaco (ex.: "fundo branco"): só vale como transparente se algum quadro
// amostrado tem alfa abaixo de 250 (amostras a 30%, 60% e 90%: a abertura da animação costuma nascer do transparente mesmo com fundo opaco). As informações ficam em .encerramentos-cache/info.json (a leitura de ProRes é lenta).
let encInfoDisco = null, encInfoSalvarT = 0;
const infoDisco = () => (encInfoDisco ||= readJson(path.join(ENC_CACHE, "info.json"), {}));
const salvarInfoDisco = () => { clearTimeout(encInfoSalvarT); encInfoSalvarT = setTimeout(() => { try { fs.mkdirSync(ENC_CACHE, { recursive: true }); fs.writeFileSync(path.join(ENC_CACHE, "info.json"), JSON.stringify(encInfoDisco)); } catch {} }, 1500); };
function infoEnc(full) {
  let st; try { st = fs.statSync(full); } catch { return Promise.resolve(null); }
  const chave = full.toLowerCase() + "|" + Math.round(st.mtimeMs) + "|" + st.size;
  if (encInfos.has(chave)) return encInfos.get(chave);
  // v4 (16/12/2026): do v3 só se aproveita o que a medida antiga não errava (12 bits dava opaco; WebM com alfa nem era medido)
  const salvo = infoDisco()[chave]; if (salvo?.v === 4 || (salvo?.v === 3 && (salvo.alpha || (!salvo.canalAlfa && !/^vp[89]$/.test(salvo.codec))))) { const p = Promise.resolve({ ...salvo, caminho: full }); encInfos.set(chave, p); return p; }
  const p = new Promise((res) => {
    execFile("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name,pix_fmt,width,height:stream_tags=alpha_mode:format=duration", "-of", "json", full], { windowsHide: true }, async (err, so) => {
      try {
        const j = JSON.parse(so), vi = (j.streams || []).find((s) => s.codec_type === "video"); if (!vi?.width) return res(null);
        const duracao = Math.round((parseFloat(j.format?.duration) || 0) * 100) / 100, canalAlfa = /^(yuva|rgba|argb|bgra|abgr|gbrap|ya)/.test(vi.pix_fmt || "") || Object.entries(vi.tags || {}).some(([k, t]) => /^alpha_mode$/i.test(k) && String(t) === "1");
        const info = { v: 4, caminho: full, nome: path.basename(full), tamanho: st.size, w: vi.width, h: vi.height, formato: formatoDe(vi.width, vi.height), duracao,
          canalAlfa, alpha: canalAlfa ? await alfaReal(full, duracao, { codec: vi.codec_name, pontos: [0.3, 0.6, 0.9] }) : false, audio: (j.streams || []).some((s) => s.codec_type === "audio"), codec: vi.codec_name || "" };
        infoDisco()[chave] = info; salvarInfoDisco(); res(info);
      } catch { res(null); }
    });
  });
  encInfos.set(chave, p); return p;
}
// prévia leve (mp4, 640 px, com o som quando o encerramento tem): o navegador não toca .mov ProRes/alfa. Com fundo transparente, a prévia vai sobre um cinza escuro.
const prevaEncDe = (info) => path.join(ENC_CACHE, require("crypto").createHash("sha1").update(`${info.caminho.toLowerCase()}|${info.tamanho}|${info.duracao}|${info.alpha}|${info.audio}`).digest("hex").slice(0, 16) + ".mp4");
const encFila = [], encNaFila = new Set(); let encRodando = false;
function enfileirarPrevia(info) {
  const dest = prevaEncDe(info);
  if (fs.existsSync(dest) || encNaFila.has(dest)) return;
  encNaFila.add(dest); encFila.push({ info, dest });
  if (encRodando) return;
  encRodando = true;
  (async () => {
    fs.mkdirSync(ENC_CACHE, { recursive: true });
    while (encFila.length) {
      const { info, dest } = encFila.shift(), tmp = dest + ".parcial";
      const args = ["-v", "error", "-y", "-t", "30"];
      if (info.alpha) args.push(...decAlfa(info.codec), "-i", info.caminho, "-filter_complex", `color=c=0x2b3040:s=${info.w}x${info.h}:r=30[bg];[bg][0:v]overlay=shortest=1,scale='min(640,iw)':-2,format=yuv420p[v]`, "-map", "[v]");
      else args.push("-i", info.caminho, "-vf", "scale='min(640,iw)':-2,format=yuv420p", "-map", "0:v:0");
      args.push(...(info.audio ? ["-map", "0:a:0?", "-c:a", "aac", "-b:a", "96k"] : ["-an"]), "-c:v", "libx264", "-preset", "veryfast", "-crf", "27", "-movflags", "+faststart", "-f", "mp4", tmp);
      await new Promise((r) => execFile("ffmpeg", args, { windowsHide: true, maxBuffer: 1 << 24 }, (e) => { try { if (!e) fs.renameSync(tmp, dest); else fs.unlinkSync(tmp); } catch {} r(); }));
      encNaFila.delete(dest);
    }
    encRodando = false;
  })();
}
async function listarEncerramentos(forcar) {
  if (!forcar && encScan.v && Date.now() - encScan.t < 15000) return encScan.v;
  if (encScan.p) return encScan.p;
  encScan.p = (async () => {
    const d = lerEnc(), achados = [], vistos = new Set(), faltando = [];
    const novo = (caminho, empresa, nomeFixo) => { const k = path.resolve(caminho).toLowerCase(); if (!vistos.has(k)) { vistos.add(k); achados.push({ caminho: path.resolve(caminho), empresa: empresa && empresa !== "Sem empresa" ? empresa : "Sem marca", nomeFixo }); } };
    const andar = (dir, prof, empresa) => {
      let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of ents) {
        if (achados.length > 1500) return;
        if (e.isDirectory()) { if (prof < 4 && !e.name.startsWith(".") && !/^(node_modules|\$RECYCLE\.BIN)$/i.test(e.name)) andar(path.join(dir, e.name), prof + 1, empresa || e.name); }
        else if (e.isFile() && EXT_ENC.test(e.name) && !e.name.startsWith(".")) novo(path.join(dir, e.name), empresa);
      }
    };
    // avulsos primeiro: a empresa e o nome que o editor deu valem mesmo que o arquivo também esteja numa pasta cadastrada
    for (const a of d.avulsos) { if (fs.existsSync(a.caminho)) novo(a.caminho, a.empresa, a.nome); else faltando.push({ caminho: a.caminho, empresa: a.empresa && a.empresa !== "Sem empresa" ? a.empresa : "Sem marca", nome: a.nome || path.basename(a.caminho) }); }
    for (const p of d.pastas) andar(p.caminho, 0, p.empresa || "");
    const infos = new Array(achados.length); let i = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { while (i < achados.length) { const k = i++; infos[k] = await infoEnc(achados[k].caminho); } }));
    const grupos = new Map();
    achados.forEach((a, k) => {
      const inf = infos[k]; if (!inf) return;
      const titulo = a.nomeFixo ? tituloEnc(a.nomeFixo + ".x") : tituloEnc(path.basename(a.caminho)), chave = a.empresa.toLowerCase() + "|" + titulo.toLowerCase() + "|" + inf.formato; // um cartão por formato (04/12/2026): vertical e horizontal não se juntam
      if (!grupos.has(chave)) grupos.set(chave, { id: require("crypto").createHash("sha1").update(chave).digest("hex").slice(0, 10), empresa: a.empresa, titulo, versoes: [] });
      enfileirarPrevia(inf);
      grupos.get(chave).versoes.push({ ...inf, avulso: !!a.nomeFixo || d.avulsos.some((x) => path.resolve(x.caminho).toLowerCase() === a.caminho.toLowerCase()), previa: fs.existsSync(prevaEncDe(inf)) ? "/api/encerramentos/previa?f=" + encodeURIComponent(inf.caminho) : null });
    });
    const lista = [...grupos.values()].map((g) => ({ ...g, versoes: g.versoes.sort((a, b) => (FMT_ORDEM.indexOf(a.formato) - FMT_ORDEM.indexOf(b.formato)) || (a.alpha - b.alpha) || a.nome.localeCompare(b.nome)) }))
      .sort((a, b) => a.empresa.localeCompare(b.empresa, "pt") || a.titulo.localeCompare(b.titulo, "pt") || FMT_ORDEM.indexOf(a.versoes[0].formato) - FMT_ORDEM.indexOf(b.versoes[0].formato));
    const res = { pastas: d.pastas.map((p) => ({ caminho: p.caminho, empresa: p.empresa || "", existe: fs.existsSync(p.caminho) })), grupos: lista, empresas: [...new Set(lista.map((g) => g.empresa))], faltando, preparando: lista.reduce((s, g) => s + g.versoes.filter((x) => !x.previa).length, 0) };
    encScan.t = Date.now(); encScan.v = res;
    return res;
  })();
  try { return await encScan.p; } finally { encScan.p = null; }
}
const AUDIO_DATA = path.join(APP, "banco-audio.json"); // { favoritos: [caminho…], info: { caminho: { mtime, dur, peaks } } }
const readAudioData = () => { try { return JSON.parse(fs.readFileSync(AUDIO_DATA, "utf8")); } catch { return { favoritos: [], info: {} }; } };
let audioData = readAudioData(), audioSaveT = null;
// gravação assíncrona: writeFileSync aqui travava o servidor a cada waveform nova
const saveAudioData = () => { clearTimeout(audioSaveT); audioSaveT = setTimeout(() => { fs.promises.writeFile(AUDIO_DATA, JSON.stringify(audioData), "utf8").catch(() => {}); }, 1500); };
const audioRoots = () => (CONFIG.audioRoots || []).map((r) => ({ label: rootLabel(r), path: rootPath(r) }));
// estilos sonoros (04/12/2026): "## S51 · Nome", "**Ref:** Base · quando usar" e itens "- …" do estilos-sonoros.md
function lerEstilosSonoros() {
  let md = ""; try { md = fs.readFileSync(path.join(__dirname, "estilos-sonoros.md"), "utf8").replace(/\r\n/g, "\n"); } catch { return []; }
  return md.split(/\n## /).slice(1).map((b) => {
    const [tit, ...rest] = b.split("\n"), [code, ...nome] = tit.split(" · ");
    const ref = (rest.find((l) => l.startsWith("**Ref:**")) || "").replace(/^\*\*Ref:\*\*\s*(Base\s*·\s*)?/, "");
    const c = code.trim(); let capa = null; // capa: public/estilos-sonoros/<código>.jpg (fotos gratuitas, créditos no CREDITOS.md da pasta)
    try { capa = `/static/estilos-sonoros/${c}.jpg?v=${Math.round(fs.statSync(path.join(__dirname, "public", "estilos-sonoros", c + ".jpg")).mtimeMs)}`; } catch {}
    let audio = null; // exemplo audível: public/estilos-sonoros/<código>.mp3 (trilha + efeitos + voz sintética de exemplo)
    try { audio = `/static/estilos-sonoros/${c}.mp3?v=${Math.round(fs.statSync(path.join(__dirname, "public", "estilos-sonoros", c + ".mp3")).mtimeMs)}`; } catch {}
    return { code: c, name: nome.join(" · ").trim(), tom: ref.trim(), capa, audio, bullets: rest.filter((l) => l.startsWith("- ")).map((l) => l.slice(2).trim()) };
  }).filter((e) => /^S\d+$/.test(e.code));
}
let audioScan = { t: 0, list: [] };
// Arquivo que entra, sai ou muda de nome nas pastas de áudio e dos Meus assets (10/12/2026): o painel do Premiere vê na
// hora. Só vigia enquanto o painel está aberto (ele pede o sinal a cada 2 s), para não segurar pasta à toa.
const vigias = new Map(), mudancas = { audio: 0, assets: 0 };
let vigiaFim = null;
const soltarVigia = (k) => { try { vigias.get(k).close(); } catch {} vigias.delete(k); };
function vigiarPastas() {
  const A = require("./assets.js"), querer = new Map();
  for (const r of audioRoots()) querer.set("audio|" + r.path, ["audio", r.path]);
  for (const p of A.raizes()) querer.set("assets|" + p, ["assets", p]);
  for (const k of [...vigias.keys()]) if (!querer.has(k)) soltarVigia(k);
  for (const [k, [tipo, dir]] of querer) {
    if (vigias.has(k) || !fs.existsSync(dir)) continue;
    const mexeu = () => { mudancas[tipo]++; if (tipo === "audio") audioScan.t = 0; else A.invalidar(); };
    try {
      const w = fs.watch(dir, { recursive: true }, (ev, nome) => { if (ev === "rename" && !/\.(tmp|part|crdownload|pek|cfa|ini|db)$/i.test(String(nome || ""))) mexeu(); });
      w.on("error", () => { soltarVigia(k); mexeu(); }); // a própria pasta saiu
      vigias.set(k, w);
    } catch {} // pasta de rede sem aviso de mudança: fica a releitura de tempos em tempos
  }
  clearTimeout(vigiaFim);
  vigiaFim = setTimeout(() => [...vigias.keys()].forEach(soltarVigia), 30000);
  vigiaFim.unref();
}
function scanAudio(force) {
  if (!force && Date.now() - audioScan.t < 60000) return audioScan.list;
  const out = [];
  audioRoots().forEach((root, ri) => {
    const walk = (d, depth) => {
      if (depth > 8) return;
      let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const e of ents) {
        const full = path.join(d, e.name);
        if (e.isDirectory()) { if (!e.name.startsWith(".")) walk(full, depth + 1); continue; }
        if (!AUDIO_EXT.includes(path.extname(e.name).toLowerCase())) continue;
        const rel = path.relative(root.path, full).replace(/\\/g, "/"), parts = rel.split("/");
        let st; try { st = fs.statSync(full); } catch { continue; }
        out.push({ f: full, root: root.label, cat: parts.length > 1 ? parts[0] : "(raiz)", sub: parts.slice(1, -1).join(" / "), name: e.name.replace(/\.[^.]+$/, ""), ext: path.extname(e.name).slice(1).toLowerCase(), size: st.size, mtime: st.mtimeMs });
      }
    };
    walk(root.path, 0);
  });
  audioScan = { t: Date.now(), list: out };
  return out;
}
const audioAllowed = (f) => { const n = path.resolve(f).toLowerCase(); return audioRoots().some((r) => n.startsWith(path.resolve(r.path).toLowerCase() + path.sep)) && AUDIO_EXT.includes(path.extname(n)); };
let extrairJob = null;
async function extrairSons(pasta, dest, subpastas) {
  const VID = /\.(mp4|mov|m4v|mkv|webm|avi|mts|m2ts|mxf|wmv)$/i, vids = [];
  const walk = (d, depth) => { let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of es) { if (e.name.startsWith(".") || e.name === "node_modules") continue; const f = path.join(d, e.name);
      if (e.isDirectory()) { if (subpastas && depth < 5 && path.resolve(f) !== path.resolve(dest)) walk(f, depth + 1); } else if (VID.test(e.name)) vids.push(f); } };
  walk(pasta, 0);
  vids.sort((a, b) => a.localeCompare(b, "pt", { numeric: true }));
  const job = extrairJob = { estado: "rodando", pasta, dest, total: vids.length, feitos: 0, criados: 0, pulados: 0, semAudio: [], erros: [], atual: "", inicio: new Date().toISOString() };
  for (const v of vids) {
    const rel = path.relative(pasta, v), out = path.join(dest, rel.replace(/\.[^.\\/]+$/, ".mp3"));
    job.atual = rel;
    if (fs.existsSync(out)) { job.pulados++; job.feitos++; continue; }
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const tmp = out + ".parcial"; // sem extensão de áudio: a lista do banco não pega o arquivo pela metade
    const erro = await new Promise((ok) => execFile("ffmpeg", ["-v", "error", "-y", "-i", v, "-vn", "-map", "0:a:0", "-c:a", "libmp3lame", "-q:a", "2", "-f", "mp3", tmp], { windowsHide: true, maxBuffer: 4 << 20 }, (e, so, se) => ok(e ? String(se || e.message) : null)));
    if (erro) { fs.rmSync(tmp, { force: true }); if (/matches no streams|does not contain any stream|Stream map '0:a:0'/i.test(erro)) job.semAudio.push(rel); else job.erros.push(rel + ": " + erro.split(/\r?\n/).filter(Boolean).pop()); }
    else { try { fs.renameSync(tmp, out); job.criados++; } catch (e) { job.erros.push(rel + ": " + e.message); } }
    job.feitos++;
  }
  job.estado = "pronto"; job.atual = ""; job.fim = new Date().toISOString();
  audioScan.t = 0; // a lista do banco relê as pastas
}
// janela nativa do Windows (escolher ou salvar arquivo) num processo à parte: escolher-arquivo.js (FFI, sem PowerShell)
function seletorNativo(args) {
  return new Promise((resolve) => {
    const cp = spawn(process.execPath, [path.join(__dirname, "escolher-arquivo.js"), ...args.map(String)], { cwd: __dirname, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    cp.stdout.on("data", (d) => (out += d));
    cp.stderr.on("data", (d) => (err += d));
    cp.on("close", (code, signal) => {
      const txt = out.trim();
      if (txt) { try { return resolve(JSON.parse(txt)); } catch {} }
      if (signal) return resolve({ path: null, erro: "seletor interrompido (" + signal + ")" });
      if (code !== 0) return resolve({ path: null, erro: err.trim() || ("seletor saiu com código " + code) });
      resolve({ path: null, erro: "resposta inválida do seletor: " + out.slice(0, 200) });
    });
    cp.on("error", (e) => resolve({ path: null, erro: e.message }));
  });
}
function audioDuration(file) {
  return new Promise((res) => execFile("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { windowsHide: true }, (e, so) => res(parseFloat(so) || 0)));
}

// ---------------------------------------------------------------- banco visual
const BANCO = CONFIG.banco;
// Referências completas (R01…) que também aparecem na aba Motion e no "Estilo completo" da Montagem, sem sair de Vídeo › Referências.
// Só uma lista de códigos num arquivo à parte (espelhos-motion.json, na pasta do banco): o catálogo e as fichas não são tocados.
const ESPELHOS_FILE = () => path.join(BANCO, "espelhos-motion.json");
const lerEspelhos = () => { const j = readJson(ESPELHOS_FILE(), {}); return [...new Set((j.refs || []).filter((c) => /^R\d{2}$/.test(c)))].sort(); };
// Fichas do "Meu estilo" (04/12/2026): o editor marca fichas de Vídeo e Motion (e referências R…) como pessoais. A ficha continua
// igual e funcionando; só a lista de códigos vai num arquivo à parte (pessoais.json, na pasta do banco). Serve para separar o que é
// do editor (tirado de projetos pessoais) do que um dia pode ir para a equipe: hoje nada do banco visual sobe para o GitHub.
const PESSOAIS_FILE = () => path.join(BANCO, "pessoais.json");
const lerPessoais = () => { const j = readJson(PESSOAIS_FILE(), {}); return [...new Set((j.fichas || []).filter((c) => /^[A-Z]{1,3}\d{2,3}$/.test(c)))].sort(); };
function bancoIndex() {
  const fichas = [];
  try {
    for (const f of fs.readdirSync(path.join(BANCO, "fichas"))) if (f.endsWith(".md")) fichas.push("fichas/" + f);
  } catch {}
  const extra = ["clientes.md", "preferencias.md", "referencias.md"].filter((f) => fs.existsSync(path.join(BANCO, f)));
  let previews = [];
  try { previews = fs.readdirSync(path.join(BANCO, "previews")).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort(); } catch {}
  // prévias em vídeo por ficha (previews/clips/<código>.mp4): o card toca ao passar o mouse; ?v= muda quando o clipe é refeito
  const clips = {};
  try { for (const f of fs.readdirSync(path.join(BANCO, "previews", "clips"))) { const m = /^([A-Z]{1,3}\d{2,3})\.(mp4|png|jpg)$/.exec(f); if (m) clips[m[1]] = { ext: m[2], v: Math.round(fs.statSync(path.join(BANCO, "previews", "clips", f)).mtimeMs) }; } } catch {}
  // vídeo inteiro (cópia leve) de cada referência R… (previews/refs/<R>.mp4)
  const refVideos = {};
  try { for (const f of fs.readdirSync(path.join(BANCO, "previews", "refs"))) { const m = /^(R\d{2})\.mp4$/.exec(f); if (m) refVideos[m[1]] = Math.round(fs.statSync(path.join(BANCO, "previews", "refs", f)).mtimeMs); } } catch {}
  // prévia REAL por ficha (previews/real/<código>.mp4, 01/12/2026): o resultado feito pelo EditClau numa filmagem real e
  // aprovado (regras/escanear-referencia.md); fica ao lado da prévia da referência (clips). O card toca a real quando existe.
  const reais = {};
  try { for (const f of fs.readdirSync(path.join(BANCO, "previews", "real"))) { const m = /^([A-Z]{1,3}\d{2,3})\.mp4$/.exec(f); if (m) reais[m[1]] = Math.round(fs.statSync(path.join(BANCO, "previews", "real", f)).mtimeMs); } } catch {}
  const novos = readNovos();
  return { arquivos: [...extra, ...fichas], previews, clips, reais, medidas: medidasDasFichas(), recadastros: recadastrosDaTela(), refVideos, menu: CONFIG.bancoMenuUrl, novos, novosArquivo: NOVOS_FILE, datas: bancoFicha.datasFichas(BANCO, novos), conhecimentoN: Object.fromEntries(Object.keys(CONHECIMENTO).map((m) => [m, entradasConhecimento(conhecimentoDoEditor(m))])), espelhos: lerEspelhos(), pessoais: lerPessoais(), skills: skillsDoBanco() };
}
// ABA SKILLS (03/12/2026): skills de criação do programa que aparecem no Banco visual (ferramentas/<skill>/banco.json:
// titulo, resumo, pedido) com o texto da própria skill e os ESTILOS SALVOS dela, que são do perfil do editor:
// banco-visual/skills/<skill>/estilos/<id>/estilo.json (+ estilo.md, previa.png, modelo aprovado). Servidos por /api/banco/skills/…
// CONHECIMENTO por motor do Banco visual (20/12/2026, pedido do editor): a técnica, que vale para qualquer estilo. O da equipe são
// os textos de teoria das skills (ferramentas/<skill>/…, "banco:" = arquivo do banco visual); o do editor mora no perfil, em
// banco-visual/skills/<dono>/conhecimento.md, gravado pela skill dona quando o editor pede "anota no conhecimento de vídeo/motion/arte".
const CONHECIMENTO = {
  video: { dono: "editor-base", titulo: "Seu conhecimento de vídeo", equipe: [["editor-base/teoria-edicao.md", "Teoria de edição"], ["editor-base/texto.md", "Texto e legenda"], ["editor-base/layout.md", "Layout e tipografia"], ["editor-base/audio.md", "Áudio"], ["sonorizador/teoria.md", "Som (sonorizador)"], ["colorista/oficio.md", "Cor (colorista)"], ["diretor/teoria-cinema.md", "Cinema (diretor)"], ["diretor/teoria-redes.md", "Redes (diretor)"], ["banco:fichas/acabamento.md", "Padrão de acabamento"]] },
  motion: { dono: "motion", titulo: "Seu conhecimento de motion", equipe: [["motion/teoria.md", "Teoria de motion"], ["motion/oficio.md", "Ofício do motion"], ["motion/plano-unico.md", "Plano único"]] },
  design: { dono: "analista-de-referencia", titulo: "Seu conhecimento de arte", equipe: [["analista-de-referencia/arte-conhecimento.md", "Conhecimento de arte"], ["designer/teoria.md", "Teoria do designer"]] },
};
const conhecimentoDoEditor = (motor) => { try { return fs.readFileSync(path.join(BANCO, "skills", CONHECIMENTO[motor].dono, "conhecimento.md"), "utf8"); } catch { return ""; } };
const entradasConhecimento = (t) => (String(t).match(/^### /gm) || []).length;
function conhecimentoDoMotor(motor) {
  const c = CONHECIMENTO[motor]; if (!c) return null;
  const ler = (rel) => { try { return fs.readFileSync(rel.startsWith("banco:") ? path.join(BANCO, rel.slice(6)) : path.join(APP, "ferramentas", rel), "utf8"); } catch { return ""; } };
  const seu = conhecimentoDoEditor(motor);
  return { seu: { titulo: c.titulo, arquivo: "banco-visual/skills/" + c.dono + "/conhecimento.md", texto: seu, n: entradasConhecimento(seu) },
    equipe: c.equipe.map(([rel, titulo]) => ({ id: rel, titulo, texto: ler(rel) })).filter((e) => e.texto) };
}
function skillsDoBanco() {
  const out = [], raiz = path.join(APP, "ferramentas");
  let nomes = [];
  try { nomes = fs.readdirSync(raiz).filter((n) => /^[a-z0-9-]+$/.test(n) && fs.existsSync(path.join(raiz, n, "banco.json"))); } catch { return out; }
  for (const nome of nomes) {
    const info = readJson(path.join(raiz, nome, "banco.json"), {});
    let texto = ""; try { texto = fs.readFileSync(path.join(raiz, nome, "SKILL.md"), "utf8").replace(/^---[\s\S]*?---\s*/, ""); } catch {}
    const estilos = [], dirE = path.join(BANCO, "skills", nome, "estilos");
    try {
      for (const id of fs.readdirSync(dirE)) {
        const d = path.join(dirE, id), j = readJson(path.join(d, "estilo.json"), null); if (!j) continue;
        const rel = (f) => (f && fs.existsSync(path.join(d, f)) ? `skills/${nome}/estilos/${id}/${f}` : null);
        const prev = ["previa.png", "previa.jpg"].find((f) => fs.existsSync(path.join(d, f)));
        const video = rel("previa.mp4");
        estilos.push({ ...j, id, pasta: d, video, vv: video ? Math.round(fs.statSync(path.join(d, "previa.mp4")).mtimeMs) : 0, previa: rel(prev), v: prev ? Math.round(fs.statSync(path.join(d, prev)).mtimeMs) : 0, md: rel("estilo.md"), modelo: rel(j.modelo) });
      }
    } catch {}
    estilos.sort((a, b) => String(b.criado || "").localeCompare(String(a.criado || "")));
    // conhecimento de arte: o da equipe vem com a skill; o do editor mora no perfil dele (só o analista tem)
    const ler = (f) => { try { return fs.readFileSync(f, "utf8"); } catch { return ""; } }, eq = ler(path.join(raiz, nome, "arte-conhecimento.md"));
    const conhecimento = eq ? { equipe: eq, editor: ler(path.join(BANCO, "skills", nome, "conhecimento.md")) } : undefined;
    out.push({ conhecimento, nome, titulo: info.titulo || nome, resumo: info.resumo || "", pedido: info.pedido || "", texto, estilos, pastaEstilos: dirE });
  }
  return out;
}
// Estilos de arte (AD01…) citados nos nós de texto do board, pelo código ou pelo nome entre aspas: vão no pedido com os caminhos reais
function estilosDeArte(textos) {
  const t = textos.map((x) => String(x.html || "")).join(" ").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/[“”]/g, '"').replace(/\s+/g, " ").toLowerCase();
  const L = (skillsDoBanco().find((x) => x.nome === "analista-de-referencia") || { estilos: [] }).estilos, cods = new Set((t.match(/\bad\d{2,3}\b/g) || []).map((c) => c.toUpperCase()));
  const achados = L.filter((e) => cods.has(e.codigo) || (e.nome && t.includes(`"${String(e.nome).toLowerCase()}"`)));
  return [...achados.map((e) => ({ codigo: e.codigo, nome: e.nome, marca: e.marca || null, pasta: e.pasta, modelo: e.modelo ? path.join(BANCO, e.modelo) : null })),
    ...[...cods].filter((c) => !L.some((e) => e.codigo === c)).map((codigo) => ({ codigo, faltando: true }))];
}
// Skills e ferramentas (04/12/2026, pedido do editor: "às vezes esqueço o que cada coisa faz"): o panorama que a Configuração
// mostra, tirado dos próprios arquivos (cabeçalho do SKILL.md, 1ª linha de cada regra, comentário do topo de cada script), então
// nunca fica velho. Grupos: papéis da equipe, skills de tarefa (pacote), do perfil do editor, outras instaladas no PC, regras e scripts.
const PAPEIS = ["diretor", "editor-base", "motion", "designer", "sonorizador", "colorista"];
const SCRIPTS_INTERNOS = new Set(["atualizacao-core.js", "perfil-core.js", "banco-cascata.js", "banco-desfazer.js", "banco-ficha.js", "capas.js", "entrega-valida.js", "explorador.js", "escolher-arquivo.js", "escolher-pasta.js", "faixas-core.js", "faixas.js", "ferramentas.js", "github.js", "marcas.js", "motor.js", "previa-arquivo.js", "tocavel.js", "server.js", "timeline.js", "vez.js", "zipper.js", "cenas.js", "cortes.js", "marcas-pasta.js", "chat.js", "ditado.js"]);
function lerSkillMd(dir) {
  let t = ""; try { t = fs.readFileSync(path.join(dir, "SKILL.md"), "utf8"); } catch { return null; }
  const fm = (t.match(/^---\r?\n([\s\S]*?)\r?\n---/) || [])[1] || "";
  const campo = (k) => { const m = fm.match(new RegExp("^" + k + ":\\s*(.*)$", "m")); return m ? m[1].trim().replace(/^["']|["']$/g, "") : ""; };
  return { titulo: campo("name") || path.basename(dir), resumo: campo("description"), texto: t.replace(/^---[\s\S]*?---\s*/, "") };
}
function cabecalhoJs(file) {
  let linhas = []; try { linhas = fs.readFileSync(file, "utf8").split(/\r?\n/).slice(0, 40); } catch { return ""; }
  const i = linhas.findIndex((l) => /^\s*\/\//.test(l)); if (i < 0) return "";
  const out = []; for (const l of linhas.slice(i)) { if (!/^\s*\/\//.test(l)) break; out.push(l.replace(/^\s*\/\/\s?/, "")); }
  return out.join(" ").replace(/\s+/g, " ").trim();
}
function skillsEFerramentas() {
  const raizEq = path.join(APP, "ferramentas"), raizPc = path.join(HOME, ".claude", "skills");
  const daEquipe = fs.existsSync(raizEq) ? fs.readdirSync(raizEq).filter((n) => fs.existsSync(path.join(raizEq, n, "SKILL.md"))) : [];
  const noPc = fs.existsSync(raizPc) ? fs.readdirSync(raizPc).filter((n) => fs.existsSync(path.join(raizPc, n, "SKILL.md"))) : [];
  const estilosDe = Object.fromEntries(skillsDoBanco().map((x) => [x.nome, x]));
  const item = (nome, dir, grupo) => { const k = lerSkillMd(dir); if (!k) return null; const b = estilosDe[nome];
    return { nome, grupo, titulo: (b && b.titulo) || k.titulo, resumo: k.resumo, texto: k.texto, instalada: noPc.includes(nome), pasta: dir, ...(b ? { pedido: b.pedido, estilos: b.estilos, pastaEstilos: b.pastaEstilos } : {}) }; };
  const skills = [];
  for (const n of PAPEIS) if (daEquipe.includes(n)) skills.push(item(n, path.join(raizEq, n), "papel"));
  for (const n of daEquipe) if (!PAPEIS.includes(n)) skills.push(item(n, path.join(raizEq, n), "tarefa"));
  for (const n of noPc) { if (daEquipe.includes(n)) continue; const pessoal = n === "banco-visual" || n.startsWith("editor-"); skills.push(item(n, path.join(raizPc, n), pessoal ? "perfil" : "outra")); }
  const regras = [], dirR = path.join(APP, "regras");
  for (const n of fs.existsSync(dirR) ? fs.readdirSync(dirR).filter((x) => x.endsWith(".md")).sort() : []) {
    let t = ""; try { t = fs.readFileSync(path.join(dirR, n), "utf8"); } catch {}
    const linhas = t.split(/\r?\n/), tit = (linhas.find((l) => /^#\s/.test(l)) || n).replace(/^#+\s*/, "");
    const par = linhas.find((l) => l.trim() && !/^(#|>|\||-{3})/.test(l.trim())) || "";
    regras.push({ nome: n, titulo: tit, resumo: par.replace(/\*\*/g, "").trim(), texto: t });
  }
  const scripts = fs.readdirSync(APP).filter((x) => x.endsWith(".js")).sort().map((n) => ({ nome: n, grupo: SCRIPTS_INTERNOS.has(n) ? "interno" : "ferramenta", resumo: cabecalhoJs(path.join(APP, n)) }));
  return { skills: skills.filter(Boolean), regras, scripts, pastaEquipe: raizEq, pastaPc: raizPc };
}
// RECADASTRO (01/12/2026): ficha refeita pelo método de escaneamento, enviada pelo Claude (recadastro.js) para o editor aprovar no banco.
// banco-visual/recadastros/recadastros.json + recadastros/<id>/ (real.mp4 = prévia real candidata, lado-a-lado.mp4, tira.jpg).
// status: aguardando → (ajuste → aguardando)… → aprovado (a real vai para previews/real/<código>.mp4) | recusado.
const RECAD_DIR = path.join(BANCO, "recadastros"), RECAD_FILE = path.join(RECAD_DIR, "recadastros.json");
const lerRecadastros = () => readJson(RECAD_FILE, []);
const gravarRecadastros = (l) => { fs.mkdirSync(RECAD_DIR, { recursive: true }); fs.writeFileSync(RECAD_FILE, JSON.stringify(l, null, 2), "utf8"); };
// PRIMEIRA VERSÃO (11/12/2026): todo cadastro novo passa por aqui para o editor avaliar. Estilo de arte (tipo "arte") fica
// como rascunho em recadastros/<id>/estilo/ e só vai para os estilos (AD01…) quando aprovado.
const rascunhoDe = (item) => (item.tipo === "arte" && item.estilo ? safeJoin(BANCO, item.estilo) : null);
const recadastrosDaTela = () => lerRecadastros().map((r) => {
  const dir = ["aguardando", "ajuste"].includes(r.status) && rascunhoDe(r); if (!dir) return r;
  const j = readJson(path.join(dir, "estilo.json"), {});
  let texto = ""; try { texto = fs.readFileSync(path.join(dir, "estilo.md"), "utf8"); } catch {}
  return { ...r, nome: j.nome || r.nome, tom: j.tom || "", marca: j.marca || "", cores: j.cores || [], texto };
});
function publicarEstiloDeArte(item) {
  const src = rascunhoDe(item), j = src && readJson(path.join(src, "estilo.json"), null);
  if (!j) return "falta o rascunho do estilo";
  const dirE = path.join(BANCO, "skills", "analista-de-referencia", "estilos"); fs.mkdirSync(dirE, { recursive: true });
  if (fs.readdirSync(dirE).some((n) => readJson(path.join(dirE, n, "estilo.json"), {}).codigo === item.codigo)) return `o código ${item.codigo} já é de outro estilo salvo; peça ao Claude para reenviar com o próximo livre`;
  const nome = String(j.nome || "estilo").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).slice(0, 3).join("-");
  const copiar = (de, para) => { fs.mkdirSync(para, { recursive: true }); for (const e of fs.readdirSync(de, { withFileTypes: true })) e.isDirectory() ? copiar(path.join(de, e.name), path.join(para, e.name)) : fs.copyFileSync(path.join(de, e.name), path.join(para, e.name)); };
  const dest = path.join(dirE, `${item.codigo}-${nome}`), agora = new Date(); copiar(src, dest);
  Object.assign(j, { codigo: item.codigo, aprovado: agora.toLocaleDateString("pt-BR"), criado: j.criado || agora.toISOString() });
  fs.writeFileSync(path.join(dest, "estilo.json"), JSON.stringify(j, null, 2), "utf8");
  return "";
}
// referência aprovada: fica marcada como cadastrada no novos.json (a ficha já é marcada por quem a escreveu)
function marcarCadastrada(item) {
  const lista = readNovos(), d = item.novo && lista.find((x) => x.id === item.novo); if (!d || d.status === "cadastrado") return;
  Object.assign(d, { status: "cadastrado", codigo: item.codigo, cadastrada: new Date().toISOString() }); writeNovos(lista);
}
// fichas escaneadas pelo método (têm o arquivo de medidas citado no bloco "## <código>"): { código: "medidas/R24.md" }
function medidasDasFichas() {
  const out = {};
  try {
    for (const f of fs.readdirSync(path.join(BANCO, "fichas")).filter((x) => x.endsWith(".md"))) {
      const partes = fs.readFileSync(path.join(BANCO, "fichas", f), "utf8").split(/^## (?=[A-Z]{1,3}\d{2,3}\b)/m);
      for (const p of partes) {
        const cod = /^([A-Z]{1,3}\d{2,3})\b/.exec(p), med = /medidas\/[\w.-]+\.md/.exec(p);
        if (cod && med && fs.existsSync(path.join(BANCO, med[0]))) out[cod[1]] = med[0];
      }
    }
  } catch {}
  return out;
}
// recorta o trecho [ini, fim] de um vídeo numa prévia leve (480 px, sem som, no máx. 8 s)
function cutPreview(src, out, ini, fim) {
  const a = Math.max(0, +ini || 0), b = Math.min(a + 8, +fim > a ? +fim : a + 4);
  return new Promise((res) => execFile("ffmpeg", ["-v", "error", "-y", "-ss", String(a), "-to", String(b), "-i", src, "-an", "-vf", "scale='if(gt(iw,ih),640,480)':-2,fps=30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { windowsHide: true }, (e) => res(!e)));
}

// referências novas guardadas pelo EditClau, esperando o Claude cadastrar (novos/novos.json + mídia)
const NOVOS_DIR = path.join(BANCO, "novos");
const NOVOS_FILE = path.join(NOVOS_DIR, "novos.json");
const bancoDesfazer = require("./banco-desfazer");
const bancoFicha = require("./banco-ficha"); // editar uma ficha: o bloco do .md e o card do catalogo.js juntos // desfazer o cadastro de uma referência nova (fichas, catálogo, prévias)
const bancoCascata = require("./banco-cascata"); // ficha apagada sai também de onde é citada (marcas, clientes, outras fichas, novos.json, receitas, Montagem dos projetos)
// tira as citações das fichas apagadas; nunca derruba a exclusão (a ficha já saiu): erro vai junto na resposta
function cascataBanco(codigos, pastaBackup) {
  try {
    const projetos = []; try { for (const p of scanProjects(false).slice(0, 400)) projetos.push({ nome: p.name || path.basename(p.dir), dir: p.dir }); } catch {}
    return bancoCascata.limpar(codigos, { banco: BANCO, receitasFile: RECEITAS_FILE, projetos, montagemFile: MONTAGEM_FILE }, pastaBackup);
  } catch (e) { return { total: 0, erros: [e.message] }; }
}
function readNovos() { try { return JSON.parse(fs.readFileSync(NOVOS_FILE, "utf8")); } catch { return []; } }
function writeNovos(list) { fs.mkdirSync(NOVOS_DIR, { recursive: true }); fs.writeFileSync(NOVOS_FILE, JSON.stringify(list, null, 2), "utf8"); }
const MEDIA_OK = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".mp4", ".mov", ".webm", ".m4v", ".mkv", ".avi", ".mxf", ".mts", ".m2ts", ".wmv", ".flv", ".mpg", ".mpeg", ".3gp", ".ogv", ".avif", ".bmp", ".tif", ".tiff", ".heic", ".heif", ".pdf", ".psd", ".psb", ".ai", ".eps"];
// mídias que a revisão aceita do PC (vídeo, imagem e áudio) e a pasta do projeto onde ficam
const MIDIA_OK = [".mp4", ".mov", ".webm", ".m4v", ".mkv", ".avi", ".mxf", ".mts", ".m2ts", ".wmv", ".flv", ".mpg", ".mpeg", ".3gp", ".ogv", ".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".bmp", ".tif", ".tiff", ".heic", ".heif", ".psd", ".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac", ".aif", ".aiff", ".opus", ".wma", ".amr", ".ac3", ".caf", ".aifc", ".mka"];
const MIDIA_DIR = "revisao-midia";

// ---------------------------------------------------------------- segurança: só o próprio EditClau (localhost)
// O servidor ouve só em 127.0.0.1/::1, mas uma página aberta no navegador do mesmo PC (ou um domínio do atacante
// apontando para 127.0.0.1, "DNS rebinding") poderia mandar requisições para cá. O Host barra o rebinding; o Origin
// barra o CSRF de outra aba nas rotas que gravam. O painel do Premiere vem de file:// (Origin "null"/ausente) e usa
// Host localhost: passa no Host e é exceção do Origin, nas rotas /api/premiere que já liberam CORS de propósito.
const hostLocal = (h) => { const n = String(h || "").toLowerCase().replace(/:\d+$/, "").replace(/^\[|\]$/g, ""); return !h || n === "localhost" || n === "127.0.0.1" || n === "::1"; };
const origemLocal = (o) => !o || /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(o);
// Chave do painel do Premiere (10/12/2026): o painel roda em file:// e por isso /api/premiere libera CORS; sem a chave,
// qualquer site aberto no PC leria as listas e acionaria o painel. Fica num arquivo do usuário, que o painel lê e um
// site não alcança. As telas do EditClau passam por serem da mesma origem.
const ARQ_CHAVE = path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "EditClau", "painel-chave.txt");
function chavePainel() {
  try { const c = fs.readFileSync(ARQ_CHAVE, "utf8").trim(); if (/^[a-f0-9]{48}$/.test(c)) return c; } catch {}
  const c = require("crypto").randomBytes(24).toString("hex");
  try { fs.mkdirSync(path.dirname(ARQ_CHAVE), { recursive: true }); fs.writeFileSync(ARQ_CHAVE, c, "utf8"); } catch (e) { console.log("EditClau: não gravei a chave do painel: " + e.message); }
  return c;
}
const pedidoDoPainel = (req, u) => req.headers["sec-fetch-site"] === "same-origin" || (!!req.headers.origin && origemLocal(req.headers.origin)) || u.searchParams.get("k") === chavePainel();

// Exportar faixas (Premiere/CapCut): a rota do EditClau e o painel do Premiere (POST /api/premiere/exportar) usam este mesmo
// caminho; o painel não abre a pasta no Explorer ao terminar (o editor importa pelo próprio painel). Devolve { code, body }.
function iniciarExportar(id, dir, type, b, abrirPasta = true) {
  const r = (code, body) => ({ code, body });
  // faixas separadas por camada (sem cor) para o Premiere (com XML) ou o CapCut; ao terminar abre a pasta
  const editor = b.editor === "capcut" ? "capcut" : "premiere";
  // exportação parcial: só os itens escolhidos (ids simples), numa pasta própria; vazio = tudo
  const faixas = Array.isArray(b.faixas) ? [...new Set(b.faixas.map(String).filter((x) => /^[a-z0-9-]{1,40}$/.test(x)))] : [];
  if (Array.isArray(b.faixas) && b.faixas.length && !faixas.length) return r(400, { erro: "escolha pelo menos uma faixa para exportar" });
  if (type !== "hyperframes") return r(400, { erro: "a exportação em faixas funciona só em projetos HyperFrames" });
  if (jobs[id]?.state === "rodando") return r(409, { erro: "já tem um render rodando neste projeto" });
  // as faixas saem dos arquivos atuais do projeto: se mudaram depois da prévia, seria exportar algo que ninguém revisou
  if (previaDesatualizada(dir, type, listVideos(dir))) return r(409, { erro: "a prévia está desatualizada: renderize a prévia e confira antes de exportar" });
  runJob(id, "exportar", APP, ["node", path.join(APP, "exportar.js"), dir, editor, ...(faixas.length ? ["--so=" + faixas.join(",")] : []), ...(editor === "premiere" && b.formato === "separado" ? ["--separado"] : [])], (code, job) => {
    const m = code === 0 && job.log.match(/PASTA: (.+)/);
    if (!m) return;
    job.pasta = m[1].trim(); if (abrirPasta) explorador.abrirAoTerminar(job.pasta);
    // registra no REVISAO.json que as faixas saíram (uma entrada por editor): só tag e aviso, sem aprovação
    try {
      const f = path.join(dir, REVIEW_FILE), r = readJson(f, null);
      if (r && faixas.length) { // parcial: não troca a pasta da exportação completa, mas conta como exportado (sai de "em andamento")
        r.exportacao = { ...(r.exportacao || {}), parciais: [...(r.exportacao?.parciais || []).filter((x) => x.editor !== editor), { editor, em: new Date().toISOString(), pasta: job.pasta, itens: faixas }] };
        r.atualizado = new Date().toISOString();
        fs.writeFileSync(f, JSON.stringify(r, null, 2), "utf8");
      } else if (r) {
        const ex = exportacaoDe(r) || { faixas: [] };
        r.exportacao = { ...(r.exportacao || {}), mp4: ex.mp4 || undefined, faixas: [...ex.faixas.filter((x) => x.editor !== editor), { editor, em: new Date().toISOString(), pasta: job.pasta }] };
        if (!r.exportacao.mp4) delete r.exportacao.mp4;
        r.atualizado = new Date().toISOString();
        fs.writeFileSync(f, JSON.stringify(r, null, 2), "utf8");
      }
    } catch (e) { job.log += "\nNão consegui registrar a exportação no REVISAO.json: " + e.message; }
  });
  return r(200, { ok: true, editor });
}

// Exportar o MP4 final direto pelo botão, sem o Claude (17/12/2026): confere a gravação limpa, roda o exportar-mp4.js como
// trabalho "mp4" (fila, porcentagem e cancelar iguais aos outros) e registra o que saiu no REVISAO.json. Devolve { code, body }.
const statusMp4 = (dir) => path.join(dir, "renders", "editclau", "exportar-mp4.json");
function gravarStatusMp4(dir, o) {
  try { fs.mkdirSync(path.dirname(statusMp4(dir)), { recursive: true }); fs.writeFileSync(statusMp4(dir), JSON.stringify({ ...o, atualizado: new Date().toISOString() }, null, 2)); } catch {}
}
function problemasLimpeza(dir) {
  return new Promise((ok) => {
    execFile(process.execPath, [path.join(APP, "limpeza.js"), dir, "--json"], { windowsHide: true, timeout: 60000, maxBuffer: 1 << 24 }, (err, so) => {
      try { ok((JSON.parse(so).erros || []).map((x) => `${x.arquivo}${x.linha ? ":" + x.linha : ""} · ${x.msg}`)); } catch { ok([]); } // sem conferência não se trava a exportação
    });
  });
}
// Durante o Exportar MP4 o HTML em disco aponta para os arquivos puros (exportar-mp4.js), que o navegador pode não tocar
// (CineForm, ProRes): a apresentadora sumia da prévia. Só o que a prévia ao vivo recebe volta às cópias leves; o disco não muda.
function semTrocasDoMp4(base, f, html) {
  const info = readJson(path.join(base, "renders", "editclau", "_exportar-mp4-bak", ".trocas.json"), null);
  const rel = info && Object.keys(info).find((k) => path.resolve(base, k) === path.resolve(f));
  for (const [de, para] of info?.[rel]?.trocas || []) html = html.split(`src="${para}"`).join(`src="${de}"`);
  return html;
}

async function iniciarExportarMp4(id, dir, type, b) {
  const r = (code, body) => ({ code, body });
  if (type !== "hyperframes" || !fs.existsSync(path.join(dir, "index.html"))) return r(400, { erro: "a exportação direta do MP4 funciona só em projetos HyperFrames" });
  if (jobs[id]?.state === "rodando") return r(409, { erro: "já tem um render rodando neste projeto" });
  if (!b.mesmoAssim) {
    const problemas = await problemasLimpeza(dir);
    if (problemas.length) return r(200, { conferir: problemas.slice(0, 12), total: problemas.length });
    if (jobs[id]?.state === "rodando") return r(409, { erro: "já tem um render rodando neste projeto" });
  }
  // exportação pedida antes ao Claude (ou de outra janela) e ainda desenhando: não começa outra por cima
  const s0 = readJson(statusMp4(dir), null);
  let vivo = false; try { if (s0?.estado === "rodando" && s0.pid && Date.now() - Date.parse(s0.atualizado || 0) < 120000) { process.kill(s0.pid, 0); vivo = true; } } catch {}
  if (vivo) return r(409, { erro: "o MP4 deste projeto já está sendo exportado" });
  const entrega = pastaEntrega(dir), t0 = Date.now();
  gravarStatusMp4(dir, { estado: "rodando", pct: 0, etapa: "Começando" });
  const script = path.join(APP, "exportar-mp4.js");
  runJob(id, "mp4", APP, ["node", script, dir, entrega], (code, job) => {
    const s = readJson(statusMp4(dir), null) || {};
    if (job.cancelado) {
      // o taskkill não dá tempo de o script limpar: volta os HTML às cópias leves e tira o arquivo pela metade
      execFile(process.execPath, [script, dir, "--restaurar"], { windowsHide: true }, () => {});
      if (s.arquivo) setTimeout(() => { // o MP4 pela metade e a pasta temporária do HyperFrames ("._<nome>.render.tmp.hf-transaction-…")
        const pasta = path.dirname(s.arquivo), marca = "_" + path.basename(s.arquivo, ".mp4") + ".render.tmp.";
        try { for (const f of fs.readdirSync(pasta)) if (f.startsWith(marca) || f.startsWith("." + marca)) fs.rmSync(path.join(pasta, f), { recursive: true, force: true }); } catch {}
      }, 2500);
      return gravarStatusMp4(dir, { estado: "cancelado" });
    }
    if (code !== 0 || s.estado !== "ok" || !s.arquivo) {
      if (s.estado !== "erro") {
        execFile(process.execPath, [script, dir, "--restaurar"], { windowsHide: true }, () => {});
        gravarStatusMp4(dir, { estado: "erro", pct: s.pct || 0, erro: job.log.replace(/\x1b\[[0-9;]*m/g, "").trim().split(/\r?\n/).filter(Boolean).pop()?.slice(0, 300) || "o render parou sem dizer o motivo" });
      }
      return;
    }
    try {
      const f = path.join(dir, REVIEW_FILE), rev = readJson(f, null) || { fps: 30, rodadas: [] };
      const ex = exportacaoDe(rev) || { faixas: [] };
      rev.exportacao = { ...(rev.exportacao || {}), faixas: ex.faixas, mp4: { em: new Date().toISOString(), arquivo: s.arquivo } };
      delete rev.exportacao.pedido;
      if (rev.aprovacao && !rev.aprovacao.exportado) delete rev.aprovacao.em;
      rev.atualizado = new Date().toISOString();
      fs.writeFileSync(f, JSON.stringify(rev, null, 2), "utf8");
      scanCache.t = 0;
    } catch (e) {
      job.log += "\nNão consegui registrar a exportação no REVISAO.json: " + e.message;
      gravarStatusMp4(dir, { ...s, avisos: [...(s.avisos || []), "o MP4 saiu, mas não consegui marcar o projeto como exportado: " + e.message] });
    }
  });
  return r(200, { ok: true });
}

// resumo de um render/exportação (porcentagem, etapa, erro): a barra de trabalhos do EditClau e o painel do Premiere
function resumoJob(id, j) {
  const log = j.log || "";
  const pcts = [...log.matchAll(/"pct":\s*(\d+)/g)];
  const brutos = [...log.matchAll(/(\d{1,3})%\s/g)];
  let pct = pcts.length ? +pcts[pcts.length - 1][1] : brutos.length ? +brutos[brutos.length - 1][1] : null;
  const et = [...log.matchAll(/ETAPA (\d+)\/(\d+): ([^\r\n]+)/g)].pop();
  if (et) { const i = +et[1], n = +et[2]; const desde = log.lastIndexOf(et[0]); const dentro = [...log.slice(desde).matchAll(/"pct":\s*(\d+)/g)].pop(); pct = Math.round(((i - 1) + (dentro ? +dentro[1] / 100 : 0)) / n * 100); }
  // exportação: a porcentagem geral sai das faixas (cada camada a renderizar pesa 1; cortes e sons, que são rápidos, menos)
  const peso = (it) => it.estado === "reaproveitado" ? 0 : it.id === "cortes" ? 0.4 : it.id === "sons" ? 0.2 : 1;
  const total = (j.itens || []).reduce((s, it) => s + peso(it), 0);
  if (total) pct = Math.round(j.itens.reduce((s, it) => s + peso(it) * (it.estado === "feito" ? 1 : it.estado === "rodando" ? (it.pct || 0) / 100 : 0), 0) / total * 100);
  const nome = j.dir ? `${path.basename(path.dirname(j.dir))} · ${path.basename(j.dir)}` : "";
  // motivo do erro: a última linha não vazia do log (limpa de cor do terminal), para mostrar no card sem abrir o editclau.log
  const erro = j.state === "erro" ? log.replace(/\x1b\[[0-9;]*m/g, "").trim().split(/\r?\n/).filter(Boolean).pop()?.slice(0, 200) : null;
  return { id, kind: j.kind, state: j.state, pct: j.state === "ok" ? 100 : pct, etapa: et ? et[3].trim() : null, nome, started: j.started, itens: j.itens, erro };
}
// ---------------------------------------------------------------- rotas
const server = http.createServer(async (req, res) => {
  explorador.entregar(req, res, String(req.url || ""));
  const u = new URL(req.url, `http://localhost:${PORT}`);
  const seg = u.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  try {
    if (!hostLocal(req.headers.host)) return send(res, 403, { erro: "host não autorizado" });
    // Origin só nas requisições que gravam; o painel do Premiere (/api/premiere) é a exceção (file://)
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && !origemLocal(req.headers.origin) && !(seg[0] === "api" && seg[1] === "premiere"))
      return send(res, 403, { erro: "origem não autorizada" });
    if (TESTES && (u.pathname === "/" || u.pathname === "/index.html")) { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }); return res.end(fs.readFileSync(path.join(APP, "public", "index.html"), "utf8").replace(/<title>[^<]*<\/title>/, "<title>EditClau Testes</title>")); }
    if (u.pathname === "/" || u.pathname === "/index.html") return streamFile(req, res, path.join(APP, "public", "index.html"));
    // EditClau como aplicativo (15/11/2026): manifesto e service worker na raiz (o service worker vale para o que está abaixo dele)
    if (u.pathname === "/manifest.webmanifest") return streamFile(req, res, path.join(APP, "public", "manifest.webmanifest"));
    if (u.pathname === "/sw.js") return streamFile(req, res, path.join(APP, "public", "sw.js"));
    // forma de onda do vídeo de um reprodutor (public/reprodutor.js): ?u= é a URL dele neste servidor; [] = sem som
    if (seg[0] === "api" && seg[1] === "onda" && req.method === "GET") {
      const alvo = u.searchParams.get("u") || "", n = Math.min(1200, Math.max(60, parseInt(u.searchParams.get("n"), 10) || 480));
      if (!alvo.startsWith("/") || alvo.startsWith("//") || alvo.startsWith("/api/onda")) return send(res, 400, { erro: "endereço inválido" });
      const f = await arquivoDaUrl(alvo, req.headers.host);
      const [peaks, inf] = f ? await Promise.all([waveform(f, n), ffprobe(f)]) : [[], null];
      return send(res, 200, { peaks, fps: inf?.fps > 0 && inf.fps <= 120 ? inf.fps : 30 }); // fps: as setas andam 1 quadro (reprodutor.js)
    }
    // vídeo, áudio ou imagem que o navegador não abre (public/tocavel.js): ?u= é a URL que falhou; a resposta é o andamento ou a cópia pronta
    if (seg[0] === "api" && seg[1] === "tocavel" && req.method === "GET") {
      if (seg[2] === "arquivo") { const f = tocavel.arquivo(seg[3]); return f ? streamFile(req, res, f) : send(res, 404, { erro: "arquivo não encontrado" }); }
      const alvo = u.searchParams.get("u") || "";
      if (!alvo.startsWith("/") || alvo.startsWith("//") || /^\/api\/(onda|tocavel(\?|$))/.test(alvo)) return send(res, 400, { erro: "endereço inválido" });
      const f = await arquivoDaUrl(alvo, req.headers.host);
      return send(res, 200, f ? tocavel.pedir(f, u.searchParams.get("modo") || "tocar") : { estado: "nao" });
    }
    if (seg[0] === "static") { const f = safeJoin(path.join(APP, "public"), seg.slice(1).join("/")); return f ? streamFile(req, res, f) : send(res, 403, {}); }
    // ---- revisão ao vivo: o tocador do HyperFrames (versão fixa em vendor/hyperframes) toca o HTML do projeto direto, sem render
    // e sem abrir outro programa. /hf/player.js = o <hyperframes-player>; /aovivo/<id>/runtime.js = o runtime; /aovivo/<id>/composition/…
    // = os arquivos do projeto, com o runtime injetado no começo do <head> dos .html (o mesmo que o "hyperframes play" faz)
    // a regra de faixas também no navegador (o olho da linha do tempo esconde a camada na Prévia rápida), sem cópia dela
    if (seg[0] === "faixas-core.js") {
      res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" });
      return res.end("(() => { const module = { exports: {} }, require = () => ({});\n" + fs.readFileSync(path.join(APP, "faixas-core.js"), "utf8") + "\nwindow.faixasCore = module.exports; })();");
    }
    if (seg[0] === "hf" && seg[1] === "player.js") return streamFile(req, res, path.join(APP, "vendor", "hyperframes", "hyperframes-player.global.js"));
    if (seg[0] === "aovivo" && seg[1]) {
      const dirV = pathOf(seg[1]);
      if (!dirV || !fs.existsSync(path.join(workDir(dirV), "index.html"))) return send(res, 404, { erro: "projeto não encontrado" });
      if (seg[2] === "runtime.js") return streamFile(req, res, path.join(APP, "vendor", "hyperframes", "hyperframe.runtime.iife.js"));
      if (seg[2] === "composition") {
        const rel = decodeURIComponent(seg.slice(3).join("/")) || "index.html", f = safeJoin(workDir(dirV), rel);
        if (!f || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return send(res, 404, { erro: "arquivo não encontrado" });
        if (/\.html?$/i.test(f)) {
          const html = semTrocasDoMp4(workDir(dirV), f, fs.readFileSync(f, "utf8")), tag = `<meta name="hyperframes-studio-preview" content="1"><script src="/aovivo/${seg[1]}/runtime.js"></script>`; // o meta liga no runtime o carregamento só das mídias perto da agulha
          const comRuntime = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + tag) : tag + html;
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
          return res.end(comRuntime);
        }
        return streamFile(req, res, f);
      }
      return send(res, 404, {});
    }

    // renders e exportações em andamento (e os que acabaram há pouco), para a barra de progresso do topo
    if (seg[0] === "api" && seg[1] === "jobs") {
      const agora = Date.now();
      // erro fica visível mais tempo que um "pronta" (30 s): não dá para ler o motivo em 6 s
      return send(res, 200, Object.entries(jobs).filter(([, j]) => j.state === "rodando" || agora - (j.fim || 0) < (j.state === "erro" ? 30000 : 6000)).map(([id, j]) => resumoJob(id, j)));
    }
    if (seg[0] === "api" && seg[1] === "projects" && seg.length === 2) return send(res, 200, comCor(scanProjects(u.searchParams.has("atualizar"))).sort((a, b) => b.updated - a.updated));
    if (seg[0] === "api" && seg[1] === "cor-projeto" && req.method === "POST") {
      const b = await readBody(req);
      if (!/^[A-Za-z0-9_-]{4,600}$/.test(b?.id || "")) return send(res, 400, { erro: "projeto inválido" });
      return send(res, 200, { ok: true, cor: definirCor(b.id, b.cor) });
    }

    // + Novo projeto: raiz + subpasta (grupo) + nome; cria o esqueleto e devolve o id para abrir a Montagem
    // tela Projetos: em quais projetos o Claude está trabalhando agora (uma leitura das sessões para todos os cards)
    // vigia global (faixa "em andamento" e avisos): de quem é a vez em cada projeto de Vídeo + se há sessão do Claude nele agora
    if (seg[0] === "api" && seg[1] === "eventos" && !seg[2] && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache", Connection: "keep-alive" });
      res.write("retry: 5000\n\n"); ouvintesEventos.add(res);
      req.on("close", () => ouvintesEventos.delete(res));
      return;
    }
    if (seg[0] === "api" && seg[1] === "vez" && req.method === "GET") {
      const extras = [], base = { sessoes: claudeSessions(true), chats: desktopChats() }, out = []; // sessões lidas uma vez só por pedido
      try { for (const d of scanDesign(false)) { if (d.rascunho) continue; let ativo = null; try { const r = claudeAtivo(d.dir, base); if (r.ativo) ativo = r.titulo || ""; } catch {} extras.push({ id: d.id, nome: d.name, cor: d.cor, marca: d.marca, vez: d.vez, ativo, lado: "design" }); } } catch {}
      for (const p of (scanCache.list || [])) {
        if (p.type === "design") continue;
        const dir = p.dir; let ativo = null; try { const r = claudeAtivo(dir, base); if (r.ativo) ativo = r.titulo || ""; } catch {}
        if (fs.existsSync(path.join(dir, "TRECHO.json"))) continue; // trecho isolado não é projeto à parte
        const rel = path.relative(rootPath(rootOf(dir)), casaDoProjeto(dir)).split(path.sep).join("/"), parts = rel.split("/");
        const nome = CONFIG.names?.[rel] || (parts.length > 1 ? parts.slice(-2).join(" · ") : parts[0]);
        let cor = null; try { cor = capasMod().cor(rel, nome); } catch {}
        out.push({ id: idOf(dir), nome, cor: cor?.hex, marca: cor?.marca, vez: vezDoProjeto(dir, p.type), ativo });
      }
      return send(res, 200, out.concat(extras));
    }
    // Banco visual: quais referências o Claude está cadastrando ou ajustando agora
    if (seg[0] === "api" && seg[1] === "claude-banco" && req.method === "GET") return send(res, 200, bancoAtivo());
    if (seg[0] === "api" && seg[1] === "claude-ativos" && req.method === "POST") {
      const ids = (await readBody(req)).ids || [], base = { sessoes: claudeSessions(true), chats: desktopChats() }, out = {};
      for (const id of ids.slice(0, 500)) { try { const r = claudeAtivo(pathOf(String(id)), base); if (r.ativo) out[id] = r.titulo; } catch {} }
      return send(res, 200, out);
    }
    if (seg[0] === "api" && seg[1] === "projects" && seg[2] === "novo" && req.method === "POST") {
      const b = await readBody(req), root = CONFIG.roots[+b.root || 0];
      const limpa = (s) => String(s || "").trim().replace(/[<>:"|?*\\/]/g, "").replace(/\s+/g, " ");
      const nome = limpa(b.nome), grupo = limpa(b.grupo);
      if ((!root && !b.pasta) || !nome) return send(res, 400, { erro: "dê um nome ao projeto" });
      let dir;
      try { dir = b.pasta ? destino(b, nome) : path.join(rootPath(root), ...(grupo ? [grupo] : []), nome); } catch (e) { return send(res, e.code || 500, { erro: e.message }); }
      if (!b.pasta && !dentroDasRaizes(dir)) return send(res, 403, { erro: "fora das pastas de projetos" });
      if (fs.existsSync(dir) && fs.readdirSync(dir).length) return send(res, 409, { erro: "já existe uma pasta com esse nome aí" });
      const proj = criarNaSubpasta(dir, nome, b.formato, b.trilho === "animacao" ? "animacao" : ""); registrarAvulso(proj);
      if (b.trilho !== "animacao") { const fm = path.join(proj, "MONTAGEM.json"), m = readJson(fm, null); if (m) { m.briefing = { ...m.briefing, material: notaMaterial("") }; fs.writeFileSync(fm, JSON.stringify(m, null, 2), "utf8"); } }
      scanCache.t = 0;
      return send(res, 200, { id: idOf(proj), dir: proj });
    }


    // ---- ações em lote (09/11/2026): vários projetos (vídeo e/ou board) num .zip só, cada um na pasta dele dentro do zip.
    // POST /api/lote/exportar-zip { itens: [{ lado, id }], modo, brutos, destino, estimar } · GET /api/lote/exportar-zip/status
    if (seg[0] === "api" && seg[1] === "lote" && seg[2] === "exportar-zip") {
      if (seg[3] === "status" && req.method === "GET") return send(res, 200, zipJobs.get("@lote") || { estado: "nenhum" });
      if (req.method !== "POST") return send(res, 404, {});
      const b = await readBody(req);
      const dirs = (Array.isArray(b.itens) ? b.itens : []).map((x) => ({ lado: x.lado === "design" ? "design" : "video", dir: pathOf(String(x.id || "")) }))
        .filter((x) => x.dir && fs.existsSync(x.dir) && (x.lado === "design" ? ehProjetoDesign(x.dir) : !!detectType(x.dir)));
      if (!dirs.length) return send(res, 400, { erro: "nenhum projeto selecionado foi encontrado" });
      // cada projeto vai numa pasta com o nome dele; nomes repetidos ganham (2), (3)…
      const usados = new Set(), itens = [];
      for (const { lado, dir } of dirs) {
        const base = path.basename(casaDoProjeto(dir)); let nome = base;
        for (let i = 2; usados.has(nome.toLowerCase()); i++) nome = `${base} (${i})`;
        usados.add(nome.toLowerCase());
        for (const it of listarParaZip(dir, { modo: b.modo, brutos: b.brutos !== false, design: lado === "design" })) itens.push({ ...it, nome: nome + it.nome.slice(base.length) });
      }
      // sem pasta escolhida: a pasta que contém todos os projetos (ou Documentos)
      const pais = dirs.map((x) => path.dirname(x.dir).split(path.sep));
      let comum = pais[0]; for (const p of pais) { let i = 0; while (i < comum.length && i < p.length && comum[i].toLowerCase() === p[i].toLowerCase()) i++; comum = comum.slice(0, i); }
      const padrao = comum.length > 1 ? comum.join(path.sep) : path.join(HOME, "Documents");
      const pasta = b.destino ? path.resolve(b.destino) : padrao;
      const nomeZip = `Projetos EditClau - ${dirs.length} projeto${dirs.length === 1 ? "" : "s"} - ${new Date().toISOString().slice(0, 10)}`;
      let saida = path.join(pasta, nomeZip + ".zip"); for (let i = 2; fs.existsSync(saida); i++) saida = path.join(pasta, `${nomeZip} (${i}).zip`);
      const bytes = itens.reduce((t, i) => t + i.tamanho, 0);
      if (b.estimar) return send(res, 200, { projetos: dirs.length, arquivos: itens.length, bytes, saida });
      if (zipJobs.get("@lote")?.estado === "rodando") return send(res, 409, { erro: "já tem uma exportação em lote rodando" });
      if (!fs.existsSync(pasta) || !fs.statSync(pasta).isDirectory()) return send(res, 400, { erro: "a pasta de destino não existe" });
      if (dirs.some((x) => dentro(pasta, x.dir))) return send(res, 400, { erro: "escolha uma pasta fora dos projetos para guardar o .zip" });
      if (!itens.length) return send(res, 400, { erro: "os projetos não têm arquivos para exportar" });
      const job = { estado: "rodando", feito: 0, total: bytes, arquivo: "", saida, arquivos: itens.length, projetos: dirs.length, inicio: Date.now() };
      zipJobs.set("@lote", job);
      const parcial = saida + ".part";
      (async () => {
        try {
          const r = await criarZip(parcial, itens, { onProgresso: (p) => { job.feito = p.feito; job.arquivo = p.arquivo; } });
          fs.renameSync(parcial, saida);
          Object.assign(job, { estado: "ok", feito: job.total, tamanho: r.tamanho });
        } catch (e) { fs.rmSync(parcial, { force: true }); Object.assign(job, { estado: "erro", erro: e.code === "ENOSPC" ? "o disco de destino ficou sem espaço" : e.message }); }
      })();
      return send(res, 200, { ok: true, saida, projetos: dirs.length, arquivos: itens.length, bytes });
    }

    if (seg[0] === "api" && seg[1] === "projects" && seg[2]) {
      const dir = pathOf(seg[2]);
      const type = detectType(dir);
      if (!type) return send(res, 404, { erro: "projeto não encontrado" });
      const action = seg[3];

      if (!action) return send(res, 200, projectInfo(dir, type));
      if (action === "capa" && req.method === "GET") return capasMod().servir(req, res, u, dir, type, send, streamFile);
      if (action === "exportar-zip") return rotaExportarZip(req, res, u, dir, seg[4], "video");
      if (type === "montagem" && ["render", "studio"].includes(action)) return send(res, 400, { erro: "ainda em montagem: o Claude cria o projeto ao montar" });
      if (type === "video" && ["render", "studio"].includes(action)) return send(res, 400, { erro: "vídeo importado: não tem timeline nem render (importe a nova versão)" });
      if (action === "ocultar" && req.method === "POST") { // some da lista; nada muda no disco
        CONFIG.ocultos = [...(CONFIG.ocultos || []).filter((o) => !mesmo(o, dir)), dir]; salvarConfig(); scanCache.t = 0;
        return send(res, 200, { ok: true });
      }
      if (action === "pausa" && req.method === "POST") { // marca/desmarca "Pausado" (continuar depois); estado de cada máquina
        const b = await readBody(req);
        CONFIG.pausados = [...(CONFIG.pausados || []).filter((o) => !mesmo(o, dir)), ...(b.pausado ? [dir] : [])];
        salvarConfig(); scanCache.t = 0;
        return send(res, 200, { ok: true, pausado: !!b.pausado });
      }
      if (action === "lixeira" && req.method === "GET") return send(res, 200, { junto: vaiJuntoNaLixeira(dir) }); // para o aviso antes de apagar
      if (action === "lixeira" && req.method === "POST") { // lixeira do EditClau: dá para restaurar
        if (pastaProtegida(dir)) return send(res, 403, { erro: pastaProtegida(dir) });
        if (!dentroDasRaizes(dir) || CONFIG.roots.some((r) => mesmo(rootPath(r), dir))) return send(res, 403, { erro: "só pastas de projeto dentro das pastas monitoradas" });
        if (!(await paraLixeira(dir))) return send(res, 500, { erro: "o Windows não deixou mover a pasta: algum programa está com ela aberta (um terminal ou sessão do Claude aberta nessa pasta, o Studio/preview, o Premiere com mídia dela ou o Explorador dentro dela). Feche e tente de novo" });
        CONFIG.avulsos = (CONFIG.avulsos || []).filter((a) => !mesmo(a, dir)); salvarConfig(); scanCache.t = 0;
        return send(res, 200, { ok: true });
      }
      // projeto antigo de vídeo importado (só revisão) vira HyperFrames: a última versão sai de renders/ para assets/video/ e as notas ficam
      if (action === "virar-hyperframes" && req.method === "POST") {
        if (type !== "video") return send(res, 400, { erro: "só projetos de vídeo importado" });
        const meta = readJson(path.join(dir, "EDITCLAU.json"), { versoes: [] }), ult = (meta.versoes || []).slice(-1)[0];
        const src = ult?.arquivo && path.join(dir, ult.arquivo);
        if (!src || !fs.existsSync(src)) return send(res, 400, { erro: "não achei o vídeo da última versão" });
        await fecharArquivosDe(dir); // o servidor mesmo segura o vídeo que a revisão está tocando
        const r = await importarComoHyperframes(src, dir, readJson(path.join(dir, "meta.json"), {}).name || path.basename(dir), true);
        const m2 = readJson(path.join(dir, "EDITCLAU.json"), { versoes: [] }), novoRel = path.relative(dir, r.video).split(path.sep).join("/");
        for (const v of m2.versoes) if (v.arquivo === ult.arquivo && v !== m2.versoes[m2.versoes.length - 1]) v.movidoPara = novoRel;
        fs.writeFileSync(path.join(dir, "EDITCLAU.json"), JSON.stringify(m2, null, 2), "utf8");
        scanCache.t = 0;
        return send(res, 200, { ok: true });
      }
      if (action === "versao" && req.method === "POST") { // vídeo importado: nova versão para a próxima rodada
        if (type !== "video") return send(res, 400, {});
        const b = await readBody(req);
        if (!b.src || !fs.existsSync(b.src)) return send(res, 400, { erro: "arquivo não encontrado" });
        const out = await importarVideo(b.src, dir); scanCache.t = 0;
        return send(res, 200, { ok: true, arquivo: path.relative(dir, out).replace(/\\/g, "/") });
      }

      // andamento do MP4 final (14/12/2026): o exportar-mp4.js grava renders/editclau/exportar-mp4.json; sem notícia há mais de
      // 2 min enquanto "rodando", o render morreu (janela fechada, PC desligado) e a tela deixa de mostrar a barra
      if (action === "render-mp4" && req.method === "GET") {
        const s = readJson(statusMp4(dir), null), j = jobs[seg[2]];
        if (j?.kind === "mp4" && j.state === "rodando") return send(res, 200, { ...(s?.estado === "rodando" ? s : {}), estado: "rodando", direto: true, ...(!j.proc ? { pct: 0, etapa: "Na fila" } : {}) });
        if (s && s.estado === "rodando" && Date.now() - Date.parse(s.atualizado || 0) > 120000) s.estado = "parado";
        return send(res, 200, s || {});
      }
      if (action === "exportar-mp4" && req.method === "POST") {
        const out = await iniciarExportarMp4(seg[2], dir, type, await readBody(req));
        return send(res, out.code, out.body);
      }
      if (action === "review" && req.method === "GET") {
        const r = readReview(dir) || { fps: 30, rodadas: [] }, ja = u.searchParams.get("atualizado");
        return send(res, 200, ja && r.atualizado === ja ? { mesmo: true } : r);
      }
      if (action === "review" && req.method === "PUT") {
        const body = await readBody(req);
        const rf = path.join(dir, REVIEW_FILE);
        // trava otimista: se o arquivo mudou desde a versão que o cliente carregou (ex.: o Claude gravou uma nota
        // nota a nota nesse meio-tempo), não sobrescreve — devolve a versão atual para o cliente mesclar e tentar de novo
        const atual = readJson(rf, null);
        if (atual && atual.atualizado && body.atualizado && atual.atualizado !== body.atualizado)
          return send(res, 409, { erro: "a revisão mudou desde que você abriu (o Claude pode ter gravado uma nota); recarregue antes de salvar", atual });
        body.projeto = dir;
        body.atualizado = new Date().toISOString();
        fs.writeFileSync(rf, JSON.stringify(body, null, 2), "utf8");
        return send(res, 200, { ok: true, atualizado: body.atualizado });
      }
      // "+ Mídia" da revisão: arquivo do PC (b-roll, imagem, efeito sonoro) copiado para <projeto>/revisao-midia/
      if (action === "midia" && req.method === "POST") {
        const orig = path.basename(u.searchParams.get("nome") || ""), ext = path.extname(orig).toLowerCase();
        if (!MIDIA_OK.includes(ext)) return send(res, 400, { erro: "tipo de arquivo não aceito (" + (ext || "sem extensão") + ")" });
        const pasta = path.join(dir, MIDIA_DIR); fs.mkdirSync(pasta, { recursive: true });
        const base = orig.slice(0, -ext.length).replace(/[^\w\-. À-ÿ]+/g, "_").trim().slice(0, 80) || "midia";
        let nome = base + ext;
        for (let k = 2; fs.existsSync(path.join(pasta, nome)); k++) nome = `${base}-${k}${ext}`; // nunca sobrescreve
        await new Promise((ok, fail) => { const w = fs.createWriteStream(path.join(pasta, nome)); req.pipe(w); w.on("finish", ok); w.on("error", fail); });
        return send(res, 200, { arquivo: MIDIA_DIR + "/" + nome });
      }
      if (action === "midia" && req.method === "DELETE") { // tirou a mídia antes de marcar a nota: só apaga dentro de revisao-midia/
        const f = safeJoin(path.join(dir, MIDIA_DIR), (u.searchParams.get("f") || "").replace(new RegExp("^" + MIDIA_DIR + "/"), ""));
        if (!f) return send(res, 403, {});
        fs.rmSync(f, { force: true });
        return send(res, 200, { ok: true });
      }
      if (action === "videoinfo") {
        const f = mediaPath(dir, u.searchParams.get("file") || "");
        return f ? send(res, 200, await ffprobe(f)) : send(res, 403, {});
      }
      if (action === "waveform") {
        const f = mediaPath(dir, u.searchParams.get("file") || "");
        const n = Math.min(4000, Math.max(100, parseInt(u.searchParams.get("n"), 10) || 1600));
        // ini/dur: só o pedaço do arquivo que um bloco da timeline usa; abs=1: picos em escala real (o volume do bloco aparece)
        const ini = Math.max(0, parseFloat(u.searchParams.get("ini")) || 0), dd = Math.max(0, parseFloat(u.searchParams.get("dur")) || 0);
        return f ? send(res, 200, { peaks: await waveform(f, n, ini || dd ? { ini, dur: Math.min(dd, 7200) } : null, u.searchParams.get("abs") === "1") }) : send(res, 403, {});
      }
      // faixas do projeto para a timeline da revisão (só ver); "desatualizado": o HTML mudou depois do vídeo em revisão
      if (action === "faixas") {
        if (type !== "hyperframes") return send(res, 200, { erro: "as faixas só aparecem em projetos HyperFrames" });
        const r = lerFaixas(dir), f = u.searchParams.get("file") ? mediaPath(dir, u.searchParams.get("file")) : null; // sem arquivo (ao vivo): nunca "desatualizado"
        let vmt = 0; try { vmt = f ? fs.statSync(f).mtimeMs : 0; } catch {}
        return send(res, 200, { ...r, desatualizado: !!(vmt && r.mtime > vmt + 1000) });
      }
      // timeline editável: o editor move, apara, divide e troca de faixa; grava no HTML e registra em AJUSTES-TIMELINE.json
      // (o Claude lê como "feito pelo editor"). Com o Claude editando o projeto agora, recusa: as duas mudanças se atropelariam.
      if (action === "timeline-ajustes" && req.method === "GET") return send(res, 200, timelineEd.lerLog(dir));
      if ((action === "timeline-editar" || action === "timeline-desfazer") && req.method === "POST") {
        if (type !== "hyperframes") return send(res, 400, { erro: "a timeline só é editável em projetos HyperFrames" });
        const b = await readBody(req);
        const ca = claudeAtivo(dir);
        if (ca.ativo && !b.forcar) return send(res, 409, { erro: `o Claude está editando este projeto agora${ca.titulo ? ` ("${ca.titulo}")` : ""}; espere ela terminar para mexer na timeline`, claudeAtivo: true });
        try {
          const r = action === "timeline-editar" ? timelineEd.editar(dir, b) : timelineEd.desfazer(dir);
          scanCache.t = 0;
          return send(res, 200, { ...r, ajustes: timelineEd.lerLog(dir).ajustes.length });
        } catch (e) { return send(res, e.code || 500, { erro: e.message }); }
      }
      if (action === "som-faixa") {
        const f = mediaPath(dir, u.searchParams.get("file") || "");
        if (!f || !fs.existsSync(f)) return send(res, 404, { erro: "arquivo não encontrado" });
        try { return streamFile(req, res, await somDaFaixa(dir, f)); } catch (e) { return send(res, 422, { erro: e.message }); }
      }
      // sessões do Claude para reabrir
      if (action === "sessions") return send(res, 200, sessionsFor(dir));
      // onde parou (diário de bordo): o mesmo resumo do ONDE-PAROU.md, em dados
      if (action === "diario" && req.method === "GET") { const D = require("./diario"); return send(res, 200, { ...D.situacao(dir), texto: D.texto(dir) }); }
      if (action === "claude-ativo") return send(res, 200, claudeAtivo(dir));
      if (action === "claude" && req.method === "POST") {
        // abre o agente: no Claude, a sessão pedida (chat do app ou claude://resume) ou uma nova na pasta do projeto;
        const b = await readBody(req);
        if (b.session && !/^[0-9a-f-]{36}$/i.test(b.session)) return send(res, 400, { erro: "sessão inválida" });
        // pedido que manda conferir quadros ou rabiscos precisa enxergar imagem 
        const tarefa = b.tarefa || (/quadros\.js|marcac|rabisco|\.png|\.jpe?g/i.test(String(b.prompt || "")) ? "imagem" : "codigo");
        const r = abrirAgente(dir, b.prompt, { session: b.session, motor: b.motor, tarefa, forcarApp: !!b.forcarApp });
        if (!r.ok) return falhaAgente(res, r, dir, b.prompt);
        return send(res, 200, r);
      }
      if (action === "media") {
        const f = mediaPath(dir, u.searchParams.get("f") || seg.slice(4).join("/"));
        return f ? streamFile(req, res, f) : send(res, 403, {});
      }
      if (action === "cancelar-job" && req.method === "POST") return send(res, 200, { ok: cancelarJob(seg[2]) });
      // revisão ao vivo: o Claude editou o HTML? (o tocador recarrega)
      if (action === "html-mtime") return send(res, 200, { mtime: mtimeHtml(workDir(dir)) });
      // quadro exato do HTML atual num instante (revisão ao vivo: o rabisco da nota precisa de uma imagem e não há MP4 novo).
      // "hyperframes snapshot --at" abre o Chrome do HyperFrames e fotografa só aquele instante (alguns segundos)
      if (action === "quadro" && req.method === "GET") {
        if (type !== "hyperframes") return send(res, 400, { erro: "só projetos HyperFrames" });
        const tq = Math.max(0, +u.searchParams.get("t") || 0), out = path.join(dir, ".hyperframes", "editclau-quadros");
        const nome = `at-${+tq.toFixed(3)}s.png`, alvo = path.join(out, nome);
        fs.mkdirSync(out, { recursive: true });
        // o snapshot leva ~1 min: o quadro já tirado vale enquanto o HTML do projeto não mudar (a tela pede o quadro ao pausar, antes da nota)
        const mudouDepois = (() => { try { const ref = fs.statSync(alvo).mtimeMs, wd = workDir(dir); const htmls = [path.join(wd, "index.html"), ...(fs.existsSync(path.join(wd, "compositions")) ? fs.readdirSync(path.join(wd, "compositions")).map((f) => path.join(wd, "compositions", f)) : [])]; return htmls.some((f) => { try { return fs.statSync(f).mtimeMs > ref; } catch { return false; } }); } catch { return true; } })();
        if (!mudouDepois) return streamFile(req, res, alvo);
        const chaveQ = alvo;
        if (quadrosEmCurso.has(chaveQ)) { await quadrosEmCurso.get(chaveQ); if (fs.existsSync(alvo)) return streamFile(req, res, alvo); }
        if (Date.now() - quadroTravouEm < QUADRO_PAUSA_MS) return send(res, 503, { erro: AVISO_QUADRO_TRAVOU, travou: true });
        fs.rmSync(alvo, { force: true });
        let fimQ; quadrosEmCurso.set(chaveQ, new Promise((ok) => (fimQ = ok)));
        const r = await new Promise((ok) => {
          const p = spawn("cmd.exe", ["/d", "/s", "/c", "npx", "hyperframes", "snapshot", ".", "--at", String(+tq.toFixed(3)), "--no-end", "--keep", "-o", out], { cwd: workDir(dir), windowsHide: true });
          let log = "", feito = false; const fim = (v) => { if (feito) return; feito = true; clearTimeout(limite); ok(v); };
          // passou do limite: encerra a árvore (cmd → npx → node → Chrome) como o cancelarJob; se o antivírus segura o processo, ao menos a resposta sai
          const limite = setTimeout(() => {
            quadroTravouEm = Date.now(); logErro("QUADRO_TRAVOU", `${dir} t=${tq}`);
            try { spawn(path.join(process.env.SystemRoot || "C:\\Windows", "System32", "taskkill.exe"), ["/pid", String(p.pid), "/t", "/f"], { windowsHide: true, stdio: "ignore" }).on("error", () => {}); } catch {}
            fim({ c: 1, log, travou: true });
          }, QUADRO_LIMITE_MS);
          p.stdout.on("data", (d) => (log += d)); p.stderr.on("data", (d) => (log += d)); p.on("close", (c) => fim({ c, log })); p.on("error", (e) => fim({ c: 1, log: e.message }));
        });
        quadrosEmCurso.delete(chaveQ); fimQ();
        if (r.travou) return send(res, 503, { erro: AVISO_QUADRO_TRAVOU, travou: true });
        if (!fs.existsSync(alvo)) { const achou = fs.readdirSync(out).filter((x) => x.endsWith(".png")).map((x) => path.join(out, x)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]; if (!achou || r.c !== 0) { const fer = require("./ferramentas"); return send(res, 500, { erro: fer.hyperframesBarrado() ? fer.AVISO_HF : "não consegui o quadro: " + r.log.trim().split(/\r?\n/).pop() }); } return streamFile(req, res, achou); }
        return streamFile(req, res, alvo);
      }
      if (action === "render" && req.method === "POST") {
        if (jobs[seg[2]]?.state === "rodando") return send(res, 409, { erro: "já tem um render rodando" });
        if (type !== "hyperframes") return send(res, 400, { erro: "a prévia só renderiza projetos HyperFrames" });
        fs.mkdirSync(path.join(dir, "renders", "editclau"), { recursive: true });
        const wd = workDir(dir), outAbs = path.join(dir, PREVIA_TMP);
        fs.rmSync(outAbs, { force: true });
        const args = ["npx", "hyperframes", "render", ".", "--quality", "draft", ...argsWorkers(wd), "-o", outAbs];
        runJob(seg[2], "render", wd, args, (code, job) => {
          if (code !== 0) return fs.rmSync(outAbs, { force: true });
          // código 0 sem vídeo (21/12/2026): o render interrompido (ex.: antivírus) saía "pronto" e a prévia antiga era apagada
          let tam = 0; try { tam = fs.statSync(outAbs).size; } catch {}
          if (!tam) { fs.rmSync(outAbs, { force: true }); job.state = "erro"; job.log += "\nO render terminou sem gravar o vídeo; a prévia anterior foi mantida."; return; }
          try { trocarPrevia(dir); } catch (e) { job.state = "erro"; job.log += "\nNão consegui substituir a prévia: " + e.message; }
        });
        return send(res, 200, { ok: true, out: PREVIA });
      }
      // o que o projeto tem para exportar (cortes, camadas por faixa, voz/trilha/efeitos sonoros): a janela "Exportar faixas" monta a escolha com isto
      if (action === "exportar-itens" && req.method === "GET") {
        if (type !== "hyperframes") return send(res, 400, { erro: "a exportação em faixas funciona só em projetos HyperFrames" });
        const saida = await new Promise((resolve) => execFile(process.execPath, [path.join(APP, "exportar.js"), dir, "premiere"], { env: { ...process.env, EXPORTAR_LISTAR: "1" }, windowsHide: true, timeout: 30000, maxBuffer: 1 << 24 }, (e, so, se) => resolve({ so: String(so || ""), se: String(se || ""), e })));
        const m = saida.so.match(/@ec-lista (.+)/);
        if (!m) return send(res, 500, { erro: (saida.se.trim().split(/\r?\n/).pop() || "não consegui ler o projeto") });
        return send(res, 200, JSON.parse(m[1]));
      }
      if (action === "exportar" && req.method === "POST") {
        const x = iniciarExportar(seg[2], dir, type, await readBody(req));
        return send(res, x.code, x.body);
      }
      // "Refazer só este trecho": cria trechos/<nome>/ com o pedaço [ini, fim) do vídeo (o vídeo inteiro não muda)
      if (action === "trecho" && req.method === "POST") {
        if (type !== "hyperframes") return send(res, 400, { erro: "trecho isolado só em projetos HyperFrames" });
        if (TRECHOS.lerTrecho(dir)) return send(res, 400, { erro: "isto já é um trecho: marque o trecho novo no vídeo inteiro" });
        const b = await readBody(req);
        try {
          const r = TRECHOS.criarTrecho(dir, { ini: b.ini, fim: b.fim, nome: b.nome, pedido: b.pedido, referencia: b.referencia });
          scanCache.t = 0;
          return send(res, 200, { id: idOf(r.dir), dir: r.dir, info: r.info });
        } catch (e) { return send(res, e.code || 500, { erro: e.message }); }
      }
      if (action === "job") return send(res, 200, jobs[seg[2]] || { state: "nenhum" });
      if (action === "audio") { // checagem de áudio da prévia atual; se faltar, dispara e responde "analisando"
        const videos = listVideos(dir), a = audioDaPrevia(dir, videos, true);
        return send(res, 200, a || { analisando: videos.some((v) => v.playable) });
      }
      if (action === "studio" && req.method === "POST") {
        if (type === "hyperframes") {
          const wd = workDir(dir);
          let url = await studioUrl(wd);
          if (!url) {
            await new Promise((r) => { const p = spawn("cmd.exe", ["/d", "/s", "/c", "npx", "hyperframes", "preview", "--background"], { cwd: wd, windowsHide: true }); p.on("close", r); });
            url = (await studioUrl(wd)) || previewLogUrl();
          }
          if (url && !url.includes("#project")) url = previewLogUrl() || url;
          return send(res, 200, { url });
        }
        return send(res, 400, { erro: "o Studio só abre projetos HyperFrames" });
      }
      if (action === "folder" && req.method === "POST") { explorador.abrir(req, res, casaDoProjeto(dir)); return send(res, 200, { ok: true }); }
      if (action === "abrir-entrega" && req.method === "POST") { // pasta das faixas já exportadas (mesma regra de pasta do exportar.js), ou o MP4 final
        const b = await readBody(req);
        if (b.editor === "final") { // MP4 final exportado: seleciona o arquivo no Explorer (regras/versao-final.md)
          const arq = exportacaoDe(readReview(dir))?.mp4?.arquivo;
          if (!arq || !fs.existsSync(arq)) return send(res, 404, { erro: "o MP4 final não existe mais: exporte de novo" });
          explorador.abrir(req, res, arq, true);
          return send(res, 200, { ok: true });
        }
        const pasta = path.join(pastaEntrega(dir), b.editor === "capcut" ? "Faixas CapCut" : "Faixas Premiere");
        if (!fs.existsSync(pasta)) return send(res, 404, { erro: "a pasta das faixas não existe mais: exporte de novo" });
        explorador.abrir(req, res, pasta);
        return send(res, 200, { ok: true });
      }
      return send(res, 404, { erro: "rota desconhecida" });
    }

    if (seg[0] === "api" && seg[1] === "importar" && seg[2] === "progresso" && req.method === "GET") return send(res, 200, extracoes.get(u.searchParams.get("id")) || {});
    if (seg[0] === "api" && seg[1] === "importar" && req.method === "POST") {
      const b = await readBody(req);
      try {
        if (seg[2] === "video") {
          if (!b.src || !fs.existsSync(b.src)) return send(res, 400, { erro: "vídeo não encontrado" });
          const dir = destino(b, b.nome || path.basename(b.src, path.extname(b.src)));
          fs.mkdirSync(dir, { recursive: true });
          // vira projeto HyperFrames (02/12/2026): o vídeo é a base e o Claude põe animações, legendas e textos por cima
          try { await importarComoHyperframes(b.src, dir, path.basename(dir)); } catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw e; }
          registrarAvulso(dir); scanCache.t = 0;
          return send(res, 200, { id: idOf(dir), dir });
        }
        if (seg[2] === "zip") {
          if (!b.src || !/\.zip$/i.test(b.src) || !fs.existsSync(b.src)) return send(res, 400, { erro: "escolha um arquivo .zip" });
          const dir = destino(b, b.nome || path.basename(b.src, ".zip"));
          fs.mkdirSync(dir, { recursive: true });
          // só extrai (nada do que vem dentro é executado): leitor próprio (nomes UTF-8, ZIP64); se ele não entender o zip, tenta o tar do Windows
          let motivo = "";
          const ac = acompanharExtracao(b.acomp);
          let ok = await extrairZip(b.src, dir, { onProgresso: ac.onProgresso }).then(() => true, (e) => { motivo = e.message; return false; });
          if (!ok) ac.fase("reserva");
          if (!ok) ok = await new Promise((res2) => execFile(TAR, ["-xf", b.src, "-C", dir], { windowsHide: true }, (e) => res2(!e)));
          if (!ok) { fs.rmSync(dir, { recursive: true, force: true }); return send(res, 500, { erro: "não consegui extrair o .zip" + (motivo ? ": " + motivo : "") }); }
          ac.fase("conferindo");
          scanCache.t = 0;
          const achados = projetosEm(dir);
          achados.forEach((p) => registrarAvulso(p.dir)); scanCache.t = 0;
          return send(res, 200, { dir, projetos: achados.map((p) => ({ id: idOf(p.dir), nome: path.basename(casaDoProjeto(p.dir)), type: p.type })) });
        }
        if (seg[2] === "pasta") {
          const src = String(b.src || "");
          if (!src || !fs.existsSync(src) || !fs.statSync(src).isDirectory()) return send(res, 400, { erro: "pasta não encontrada" });
          const type = detectType(src), achados = type ? [{ dir: src, type }] : projetosEm(src);
          if (type || !achados.length) recusarProtegida(src); // com projetos dentro segue para o aviso de "Pastas de projetos"
          if (b.transformar || b.modo === "lugar") recusarProtegida(src);
          if (b.inspecionar) return send(res, 200, { type, nome: path.basename(src), projetos: achados.length, jaMonitorada: dentroDasRaizes(src), material: !achados.length ? await resumoMaterial(src) : null });
          if (b.transformar) { // pasta só com material: vira projeto (no lugar, como avulso, ou copiada para dentro)
            if (type) return send(res, 409, { erro: "essa pasta já é um projeto" });
            if (achados.length) return send(res, 400, { erro: "essa pasta tem projetos dentro: use \"Pastas de projetos\" para monitorá-la" });
            let dir = path.resolve(src);
            if (!dentroDasRaizes(dir)) {
              if (b.modo === "copiar") { dir = destino(b, b.nome || path.basename(src)); await fs.promises.cp(src, dir, { recursive: true, filter: (s) => !/[\\/](node_modules|\.git)([\\/]|$)/i.test(s) }); }
              else { CONFIG.avulsos = [...(CONFIG.avulsos || []), dir]; salvarConfig(); }
            }
            const proj = await transformarEmProjeto(dir, b.formato, b.trilho);
            if ((CONFIG.avulsos || []).includes(dir)) { CONFIG.avulsos = CONFIG.avulsos.map((a) => (a === dir ? proj : a)); salvarConfig(); }
            scanCache.t = 0; novasCache.t = 0;
            return send(res, 200, { id: idOf(proj), dir: proj });
          }
          if (!achados.length) return send(res, 400, { erro: "não achei projeto HyperFrames nessa pasta" });
          if (b.modo === "lugar") { // registra só esse projeto, sem copiar
            if (!type) return send(res, 400, { erro: "essa pasta tem vários projetos: use \"Pastas de projetos\" para monitorá-la" });
            if (dentroDasRaizes(src)) return send(res, 409, { erro: "esse projeto já está numa pasta monitorada" });
            CONFIG.avulsos = [...(CONFIG.avulsos || []), path.resolve(src)]; CONFIG.ocultos = (CONFIG.ocultos || []).filter((o) => !mesmo(o, src));
            salvarConfig(); scanCache.t = 0;
            return send(res, 200, { id: idOf(path.resolve(src)), dir: path.resolve(src) });
          }
          const dir = destino(b, b.nome || path.basename(src));
          if (dentro(dir, src)) return send(res, 400, { erro: "o destino não pode ficar dentro da própria pasta" });
          await fs.promises.cp(src, dir, { recursive: true, filter: (s) => !/[\\/](node_modules|\.git)([\\/]|$)/i.test(s) });
          scanCache.t = 0;
          return send(res, 200, { id: type ? idOf(dir) : null, dir, projetos: projetosEm(dir).length });
        }
      } catch (e) { return send(res, e.code || 500, { erro: e.message }); }
    }
    // Home: projetos recentes dos dois lados (vídeo e design), já misturados e ordenados
    if (seg[0] === "api" && seg[1] === "recentes" && req.method === "GET") {
      const lim = Math.min(60, +u.searchParams.get("n") || 24);
      const videos = scanProjects(false).map((p) => ({
        lado: "video", id: p.id, dir: p.dir, nome: p.name, rel: p.rel, grupo: p.grupo,
        updated: p.updated || 0, sig: p.sig, type: p.type,
        capa: p.videos?.find((v) => v.playable)?.rel || null,
        revisao: p.review?.status || null, montagem: p.montagem?.status || null,
      }));
      const design = scanDesign(false).map((p) => ({
        lado: "design", id: p.id, dir: p.dir, nome: p.name, rel: p.rel, grupo: p.grupo,
        updated: p.atualizado || 0, sig: p.sig, formato: p.formato,
        capa: p.renders?.[0]?.rel || null, slots: p.slots,
        pedido: p.pedido, gerados: p.gerados,
      }));
      return send(res, 200, [...videos, ...design].sort((a, b) => b.updated - a.updated).slice(0, lim));
    }
    if (seg[0] === "api" && seg[1] === "skills-ferramentas" && req.method === "GET") return send(res, 200, skillsEFerramentas());
    if (seg[0] === "api" && seg[1] === "pastas-novas") { // pastas criadas no Explorer, só com material
      if (req.method === "GET") return send(res, 200, pastasNovas(u.searchParams.has("atualizar")));
      const b = await readBody(req);
      if (seg[2] === "dispensar" && req.method === "POST") { CONFIG.dispensadas = [...(CONFIG.dispensadas || []), b.dir]; salvarConfig(); novasCache.t = 0; return send(res, 200, { ok: true }); }
      if (seg[2] === "transformar" && req.method === "POST") {
        if (!dentroDasRaizes(b.dir || "") || detectType(b.dir)) return send(res, 400, { erro: "pasta inválida" });
        if (pastaProtegida(b.dir)) return send(res, 403, { erro: pastaProtegida(b.dir) });
        const proj = await transformarEmProjeto(path.resolve(b.dir), b.formato, b.trilho); scanCache.t = 0; novasCache.t = 0;
        return send(res, 200, { id: idOf(proj), dir: proj });
      }
      if (seg[2] === "resumo" && req.method === "POST") return send(res, 200, dentroDasRaizes(b.dir || "") ? await resumoMaterial(b.dir) : {});
    }
    // atalhos de texto da nota da revisão (08/12/2026): do perfil do editor (pessoal/atalhos-nota.json); null = os padrões do programa
    if (seg[0] === "api" && seg[1] === "atalhos-nota") {
      const ARQ = path.join(APP, "pessoal", "atalhos-nota.json");
      if (req.method === "GET") { let d = null; try { d = JSON.parse(fs.readFileSync(ARQ, "utf8")); } catch {} return send(res, 200, { atalhos: d }); }
      if (req.method === "PUT") {
        const b = await readBody(req);
        if (b.padrao === true) { try { fs.rmSync(ARQ, { force: true }); } catch {} return send(res, 200, { atalhos: null }); }
        const lista = (l) => (Array.isArray(l) ? l : []).slice(0, 60).map((x) => ({ r: String(x?.r || "").trim().slice(0, 60), t: String(x?.t || "").trim().slice(0, 400), cor: /^(atual|#[0-9a-f]{6})$/i.test(x?.cor) ? x.cor : "" })).filter((x) => x.t).map((x) => ({ r: x.r || x.t.slice(0, 40), t: x.t, cor: x.cor }));
        const d = { elementos: lista(b.elementos), acoes: lista(b.acoes) };
        fs.mkdirSync(path.dirname(ARQ), { recursive: true });
        fs.writeFileSync(ARQ, JSON.stringify(d, null, 2), "utf8");
        return send(res, 200, { atalhos: d });
      }
    }

    // teclas da Revisão (14/12/2026): do perfil do editor (pessoal/atalhos-teclado.json); null = as de fábrica (public/atalhos.js)
    if (seg[0] === "api" && seg[1] === "atalhos-teclado") {
      const ARQ = path.join(APP, "pessoal", "atalhos-teclado.json");
      if (req.method === "GET") { let d = null; try { d = JSON.parse(fs.readFileSync(ARQ, "utf8")); } catch {} return send(res, 200, { atalhos: d }); }
      if (req.method === "PUT") {
        const b = await readBody(req);
        if (b.padrao === true) { try { fs.rmSync(ARQ, { force: true }); } catch {} return send(res, 200, { atalhos: null }); }
        const mapa = Object.fromEntries(Object.entries(b.mapa || {}).slice(0, 60).filter(([k, v]) => /^[a-z0-9]{2,8}$/.test(k) && typeof v === "string" && /^(C?S?\|.{1,8})?$/.test(v)));
        const d = { conjunto: b.conjunto === "premiere" ? "premiere" : "editclau", mapa };
        fs.mkdirSync(path.dirname(ARQ), { recursive: true });
        fs.writeFileSync(ARQ, JSON.stringify(d, null, 2), "utf8");
        return send(res, 200, { atalhos: d });
      }
    }

    // atalhos de frase dos comentários da Decupagem (11/12/2026): os que o editor cria vão no perfil dele (pessoal/atalhos-comentario.json,
    // "Meu perfil" leva a pasta pessoal/); as frases padrão vêm no programa (montagem.js). Lista de pares [nome no menu, frase].
    if (seg[0] === "api" && seg[1] === "atalhos-comentario") {
      const ARQ = path.join(APP, "pessoal", "atalhos-comentario.json");
      if (req.method === "GET") { let d = []; try { d = JSON.parse(fs.readFileSync(ARQ, "utf8")); } catch {} return send(res, 200, { atalhos: Array.isArray(d) ? d : [] }); }
      if (req.method === "PUT") {
        const b = await readBody(req);
        const lista = (Array.isArray(b.atalhos) ? b.atalhos : []).slice(0, 40).map((x) => [String(x?.[0] || "").trim().slice(0, 40), String(x?.[1] || "").trim().slice(0, 300)]).filter((x) => x[0] && x[1]);
        if (!lista.length) { try { fs.rmSync(ARQ, { force: true }); } catch {} return send(res, 200, { atalhos: [] }); }
        fs.mkdirSync(path.dirname(ARQ), { recursive: true });
        fs.writeFileSync(ARQ, JSON.stringify(lista, null, 2), "utf8");
        return send(res, 200, { atalhos: lista });
      }
    }

    if (seg[0] === "api" && seg[1] === "ocultos") { // projetos tirados da lista pelo card
      // ?lado=design (GET) ou body.lado === "design" (POST) usa os ocultos do Design; sem isso, os de vídeo (como sempre)
      if (req.method === "GET") {
        const design = u.searchParams.get("lado") === "design";
        return send(res, 200, ((design ? CONFIG.ocultosDesign : CONFIG.ocultos) || []).map((d) => ({ dir: d, nome: path.basename(casaDoProjeto(d)), pai: path.basename(path.dirname(casaDoProjeto(d))), existe: fs.existsSync(d), lado: design ? "design" : "video" })));
      }
      if (req.method === "POST") {
        const b = await readBody(req);
        if (b.lado === "design") { CONFIG.ocultosDesign = (CONFIG.ocultosDesign || []).filter((o) => !mesmo(o, b.dir || "")); salvarConfig(); scanDesignCache.t = 0; }
        else { CONFIG.ocultos = (CONFIG.ocultos || []).filter((o) => !mesmo(o, b.dir || "")); salvarConfig(); scanCache.t = 0; }
        return send(res, 200, { ok: true });
      }
    }

    // configuração para levar a outro PC: baixar o arquivo, ou ler um arquivo (prévia) e aplicar
    // instalação em PC novo e aviso de editor (15/11/2026): estado, conferência e conclusão do assistente Bem-vindo
    if (seg[0] === "api" && seg[1] === "este-pc" && req.method === "GET") return send(res, 200, estePC());
    if (seg[0] === "api" && seg[1] === "instalacao") {
      if (!seg[2] && req.method === "GET") return send(res, 200, estadoInstalacao());
      if (seg[2] === "checar" && req.method === "GET") return send(res, 200, await checagensInstalacao(u.searchParams.get("hf") === "1" ? true : undefined));
      if (seg[2] === "concluir" && req.method === "POST") { const b = await readBody(req).catch(() => ({})); try { return send(res, 200, await concluirInstalacao(b || {})); } catch (e) { return send(res, e.code || 500, { erro: e.message }); } }
      // perfil de outro PC: POST com o arquivo exportado (Configuração → Meu perfil) confere e guarda até o Instalar; DELETE desiste
      if (seg[2] === "perfil" && req.method === "POST") { const b = await readBody(req); try { return send(res, 200, receberPerfil(b)); } catch (e) { return send(res, e.code || 500, { erro: e.message }); } }
      if (seg[2] === "perfil" && req.method === "DELETE") { esquecerPerfil(); return send(res, 200, { ok: true }); }
      // o que o assistente não instala sozinho: abre o Claude na pasta do EditClau com o pedido escrito (regras/instalacao.md)
      if (seg[2] === "claude" && req.method === "POST") {
        const b = await readBody(req), prompt = String(b.prompt || "").slice(0, 4000);
        const r = abrirAgente(APP, prompt, { motor: b.motor });
        if (!r.ok) return falhaAgente(res, r, APP, prompt);
        return send(res, 200, { ok: true, dir: APP, motor: r.motor });
      }
    }
    // atalho duplicado do aplicativo: o cliente chama depois do "appinstalled" (?simular=1 só lista)
    if (TESTES && seg[0] === "api" && ((seg[1] === "aplicativo" && seg[2] === "atalhos") || (seg[1] === "config" && seg[2] === "desinstalar")) && req.method === "POST") return send(res, 403, { erro: "a versão de testes não mexe em atalhos nem desinstala: isso é do EditClau oficial" });
    if (seg[0] === "api" && seg[1] === "aplicativo" && seg[2] === "atalhos" && req.method === "POST") return send(res, 200, limparAtalhoDuplicado(u.searchParams.get("simular") === "1"));
    // desinstalar (15/11/2026): GET mostra o que sai; POST apaga (exige a palavra de confirmação; simular: true só lista)
    if (seg[0] === "api" && seg[1] === "config" && seg[2] === "desinstalar") {
      if (req.method === "GET") return send(res, 200, planoDesinstalar());
      if (req.method === "POST") { const b = await readBody(req); try { return send(res, 200, await executarDesinstalar(b || {})); } catch (e) { return send(res, e.code || 500, { erro: e.message }); } }
    }
    // instalador com ferramentas portáteis (15/11/2026): lista o que dá para levar deste PC, gera em segundo plano
    // (POST, acompanha por status: os .zip das ferramentas podem levar minutos na 1ª vez) e entrega o arquivo (baixar)
    if (seg[0] === "api" && seg[1] === "config" && seg[2] === "instalador" && seg[3]) {
      if (seg[3] === "ferramentas" && req.method === "GET") return send(res, 200, listarFerramentasKit(u.searchParams.get("forcar") === "1"));
      if (seg[3] === "status" && req.method === "GET") return send(res, 200, kitJob ? { ...kitJob, saida: undefined } : { estado: "nenhum" });
      if (seg[3] === "gerar" && req.method === "POST") {
        if (kitJob?.estado === "rodando") return send(res, 409, { erro: "já há um instalador sendo gerado" });
        const b = await readBody(req), ferr = (Array.isArray(b.ferramentas) ? b.ferramentas : []).map(String);
        if (kitJob?.saida) fs.rm(kitJob.saida, { force: true }, () => {});
        const saida = path.join(os.tmpdir(), `editclau-instalador-${Date.now()}.zip`);
        kitJob = { estado: "rodando", etapa: "Começando", feito: 0, total: 0, arquivo: "", saida, inicio: Date.now(), ferramentas: ferr };
        const job = kitJob;
        gerarInstalador(saida, ferr, job).then((r) => Object.assign(job, { estado: "ok", tamanho: r.tamanho, etapa: "Pronto" }))
          .catch((e) => { fs.rm(saida, { force: true }, () => {}); Object.assign(job, { estado: "erro", erro: e.code === "ENOSPC" ? "o disco ficou sem espaço" : e.message }); });
        return send(res, 200, { ok: true });
      }
      if (seg[3] === "baixar" && req.method === "GET") {
        if (kitJob?.estado !== "ok" || !fs.existsSync(kitJob.saida)) return send(res, 404, { erro: "nenhum instalador pronto" });
        const f = kitJob.saida, dia = new Date().toISOString().slice(0, 10);
        res.writeHead(200, { "Content-Type": "application/zip", "Cache-Control": "no-store", "Content-Length": fs.statSync(f).size, "Content-Disposition": `attachment; filename="EditClau-instalador-${dia}.zip"` });
        const rs = fs.createReadStream(f);
        rs.on("close", () => { if (kitJob?.saida === f) { fs.rm(f, { force: true }, () => {}); kitJob = { ...kitJob, estado: "entregue", saida: null }; } });
        res.on("close", () => rs.destroy());
        return rs.pipe(res);
      }
    }
    if (seg[0] === "api" && seg[1] === "config" && seg[2] === "instalador" && req.method === "GET") { // Configuração → Gerar instalador (sem ferramentas)
      // o navegador pergunta onde salvar (showSaveFilePicker) e recebe o .zip por aqui, como o perfil
      const tmpZip = path.join(os.tmpdir(), `editclau-instalador-${Date.now()}.zip`);
      try {
        await gerarInstalador(tmpZip);
        const dia = new Date().toISOString().slice(0, 10);
        res.writeHead(200, { "Content-Type": "application/zip", "Cache-Control": "no-store", "Content-Length": fs.statSync(tmpZip).size, "Content-Disposition": `attachment; filename="EditClau-instalador-${dia}.zip"` });
        const rs = fs.createReadStream(tmpZip);
        const limpar = () => fs.rm(tmpZip, { force: true }, () => {});
        rs.on("close", limpar); res.on("close", () => { rs.destroy(); limpar(); });
        return rs.pipe(res);
      } catch (e) { fs.rm(tmpZip, { force: true }, () => {}); return send(res, 500, { erro: e.message }); }
    }
    if (seg[0] === "api" && seg[1] === "config") {
      if (seg[2] === "tamanhos" && req.method === "GET") return send(res, 200, tamanhosPerfil());
      if (seg[2] === "exportar" && req.method === "GET") {
        const itens = u.searchParams.has("itens") ? u.searchParams.get("itens").split(",").filter((k) => ITENS_PERFIL.includes(k)) : null;
        await prepararLeves(); // 1ª vez com vídeo pesado novo no banco: alguns minutos; depois, na hora
        const escopo = u.searchParams.get("escopo") === "equipe" ? "equipe" : "perfil", ed = editorAtual(), dia = new Date().toISOString().slice(0, 10);
        const nome = (escopo === "equipe" ? `editclau-equipe-${dia}.json` : `editclau-perfil-${slug(ed.nome) || os.hostname()}-${dia}.json`).replace(/[^\w.-]/g, "_");
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Content-Disposition": `attachment; filename="${nome}"` });
        return res.end(JSON.stringify(exportarConfig(escopo, u.searchParams.get("pastas") === "1", itens), null, 2));
      }
      if (seg[2] === "editor") { // editor deste PC: define o que é pessoal no CLAUDE.md, na skill e no perfil
        if (req.method === "GET") { const ed = editorAtual(); return send(res, 200, { ...ed, skillExiste: !!ed.skill && fs.existsSync(path.join(pastaSkill(ed.skill), "SKILL.md")) }); }
        if (req.method === "POST") { const b = await readBody(req); try { return send(res, 200, definirEditor(b.nome)); } catch (e) { return send(res, e.code || 500, { erro: e.message }); } }
      }
      if (seg[2] === "atualizacoes" && req.method === "GET") return send(res, 200, atualizacoes());
      // atualizar pelo GitHub: GET confere a versão (?estado=1 só o andamento; ?forcar=1 sem cache); POST {repositorio} grava o
      // link, POST {} (ou {confirmar: true}) baixa e aplica em segundo plano
      if (seg[2] === "github") {
        if (req.method === "GET") {
          if (u.searchParams.get("estado") === "1") return send(res, 200, estadoAtu());
          if (u.searchParams.get("pub") === "1") return send(res, 200, { ...pub });
          const ferramentas = estadoFerramentas(), git = ligadoGit();
          const publicar = { ligado: git, mudancas: git ? await gitStatus() : null, sugestao: git ? mensagemSugerida() : "", ...pub };
          try { return send(res, 200, { ...(await verificarAtualizacao(u.searchParams.get("forcar") === "1")), ferramentas, publicar, ...estadoAtu() }); }
          catch (e) { return send(res, 200, { erroVerif: e.message, repo: repoAtual(), local: versaoLocal(), ferramentas, publicar, ...estadoAtu() }); }
        }
        if (req.method === "POST") {
          const b = await readBody(req).catch(() => ({})) || {};
          if (b.repositorio !== undefined) {
            const r = github.repoDe(b.repositorio);
            if (!r) return send(res, 400, { erro: "link do GitHub inválido (ex.: https://github.com/dono/editclau)" });
            CONFIG.repositorio = r; salvarConfig(); atu.verif = null; return send(res, 200, { ok: true, repo: r });
          }
          if (b.publicar || b.ligar) {
            if (pub.estado === "rodando") return send(res, 409, { erro: "já está publicando" });
            if (atu.estado === "rodando") return send(res, 409, { erro: "espere a atualização terminar" });
            if (b.ligar) { if (!repoAtual()) return send(res, 400, { erro: "falta o link do GitHub" }); rodarPublicar(["--ligar", repoAtual()]); }
            else {
              if (!ligadoGit()) return send(res, 400, { erro: "este PC ainda não está ligado ao GitHub" });
              // a descrição sai sozinha: as anotações das mexidas desde o último envio, ou a data e quantos arquivos mudaram
              const n = await gitStatus();
              const msg = (String(b.mensagem || "").trim() || mensagemSugerida() || `Atualização de ${new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}${n ? ` (${n} arquivo(s))` : ""}`).slice(0, 4000);
              rodarPublicar([msg]);
            }
            return send(res, 200, { ok: true });
          }
          if (atu.estado === "rodando") return send(res, 409, { erro: "já está atualizando" });
          if (pub.estado === "rodando") return send(res, 409, { erro: "espere a publicação terminar" });
          Object.assign(atu, { estado: "rodando", erro: null, resultado: null, etapa: "Começando", pct: 1 });
          if (b.soFerramentas) baixarSoFerramentas(); else atualizarDoGithub(!!b.confirmar, b.manter);
          return send(res, 200, { ok: true });
        }
      }
      if (seg[2] === "modelos") {
        const m = require("./modelos");
        if (req.method === "GET") return send(res, 200, { itens: m.semUso().map(({ nome, bytes }) => ({ nome, bytes })) });
        if (req.method === "POST") return send(res, 200, m.remover());
      }
      if (seg[2] === "cache" && req.method === "GET") return send(res, 200, infoCache());
      if (seg[2] === "cache" && req.method === "POST") { const b = await readBody(req).catch(() => ({})); try { return send(res, 200, limparCache(b?.itens)); } catch (e) { return send(res, e.code || 500, { erro: e.message }); } }
      if (seg[2] === "mod") { // faixa de consumo do Claude: GET = situação neste PC, POST = instalar e ligar, DELETE = desligar
        if (req.method === "GET") return send(res, 200, statusMod());
        if (req.method === "POST") { try { return send(res, 200, instalarMod()); } catch (e) { return send(res, e.code || 500, { erro: e.message }); } }
        if (req.method === "DELETE") { try { return send(res, 200, desativarMod()); } catch (e) { return send(res, e.code || 500, { erro: e.message }); } }
      }
      // o Claude anota aqui o que fez, para a mexida aparecer descrita no painel de atualizações
      if (seg[2] === "anotar" && req.method === "POST") {
        const b = await readBody(req);
        if (!String(b.texto || "").trim() && !(b.itens || []).length) return send(res, 400, { erro: "mande texto ou itens" });
        return send(res, 200, anotarMudanca(b.texto, b.itens));
      }
      if (seg[2] === "importar" && req.method === "POST") {
        const b = await readBody(req);
        let r;
        try { r = importarConfig(b.dados?.escopo === "equipe" ? null : b.dados, !!b.aplicar, b.pastas === true, false, Array.isArray(b.itens) ? b.itens.filter((k) => ITENS_PERFIL.includes(k)) : null); }
        catch (e) { return send(res, e.code || 500, { erro: e.message }); }
        send(res, 200, r);
        if (r.reiniciar) reiniciarServidor(); // programa novo: o servidor volta em ~2 s e a página recarrega
        return;
      }
    }
    // Marcas (13/11/2026): kits das empresas (logos, ícones, cores, fontes, encerramentos, outros); lógica em marcas.js
    if (seg[0] === "api" && seg[1] === "marcas") {
      if (await marcasMod().tratar(req, res, u, seg)) return;
    }
    // navegador de pastas da página (no lugar da janela do Windows): ?dir=<pasta>&tipo=video|zip|pasta
    // Banco de encerramentos prontos (13/11/2026): GET lista (grupos por empresa e título, uma versão por formato); POST/DELETE pasta e avulso;
    // POST info (um arquivo escolhido no PC, mesmo fora do banco); GET previa (só de arquivo que o banco conhece)
    if (seg[0] === "api" && seg[1] === "encerramentos") {
      try {
        if (!seg[2] && req.method === "GET") return send(res, 200, await listarEncerramentos(u.searchParams.get("novo") === "1"));
        if (seg[2] === "previa" && req.method === "GET") {
          const f = path.resolve(String(u.searchParams.get("f") || ""));
          const conhecido = encExtras.has(f.toLowerCase()) || (encScan.v?.grupos || []).some((g) => g.versoes.some((x) => path.resolve(x.caminho).toLowerCase() === f.toLowerCase()));
          if (!conhecido) return send(res, 403, {});
          const inf = await infoEnc(f); if (!inf) return send(res, 404, {});
          const p = prevaEncDe(inf); return fs.existsSync(p) ? streamFile(req, res, p) : send(res, 404, { erro: "a prévia ainda está sendo preparada" });
        }
        if (seg[2] === "info" && req.method === "POST") {
          const b = await readBody(req), p = path.resolve(String(b.caminho || "x:"));
          if (!EXT_ENC.test(p) || !fs.existsSync(p)) return send(res, 400, { erro: "escolha um vídeo (mp4, mov, m4v ou webm)" });
          const inf = await infoEnc(p); if (!inf) return send(res, 400, { erro: "não consegui ler esse vídeo" });
          encExtras.add(p.toLowerCase()); enfileirarPrevia(inf);
          return send(res, 200, { ...inf, titulo: tituloEnc(inf.nome) });
        }
        if (seg[2] === "pasta" && req.method === "POST") {
          const b = await readBody(req), p = path.resolve(String(b.caminho || ""));
          if (!String(b.caminho || "").trim() || !fs.existsSync(p) || !fs.statSync(p).isDirectory()) return send(res, 400, { erro: "pasta não encontrada" });
          const d = lerEnc(), emp = String(b.empresa || "").trim().slice(0, 60), ja = d.pastas.find((x) => mesmo(x.caminho, p));
          if (ja) { if (b.empresa !== undefined) ja.empresa = emp; } else d.pastas.push({ caminho: p, empresa: emp });
          gravarEnc(d); encReset(); return send(res, 200, await listarEncerramentos(true));
        }
        if (seg[2] === "abrir" && req.method === "POST") { // mostra o arquivo no Explorador (só arquivo que o banco conhece)
          const b = await readBody(req), f = path.resolve(String(b.caminho || "x:"));
          const conhecido = encExtras.has(f.toLowerCase()) || (encScan.v?.grupos || []).some((g) => g.versoes.some((x) => path.resolve(x.caminho).toLowerCase() === f.toLowerCase()));
          if (!conhecido || !fs.existsSync(f)) return send(res, 404, { erro: "arquivo não encontrado" });
          explorador.abrir(req, res, f, true); return send(res, 200, { ok: true });
        }
        if (seg[2] === "vincular" && req.method === "POST") { // arquivo avulso que sumiu: aponta para onde ele está agora
          const b = await readBody(req), de = String(b.de || ""), para = path.resolve(String(b.para || "x:"));
          if (!EXT_ENC.test(para) || !fs.existsSync(para)) return send(res, 400, { erro: "escolha um vídeo (mp4, mov, m4v ou webm)" });
          const d = lerEnc(), a = d.avulsos.find((x) => mesmo(x.caminho, de)); if (!a) return send(res, 404, { erro: "arquivo não está na lista do banco" });
          d.avulsos = d.avulsos.filter((x) => x !== a && !mesmo(x.caminho, para)); d.avulsos.push({ ...a, caminho: para }); gravarEnc(d); encReset();
          return send(res, 200, await listarEncerramentos(true));
        }
        if (seg[2] === "pasta" && req.method === "DELETE") {
          const d = lerEnc(), i = +u.searchParams.get("i"); if (!(i >= 0 && i < d.pastas.length)) return send(res, 400, { erro: "pasta não encontrada" });
          d.pastas.splice(i, 1); gravarEnc(d); encReset(); return send(res, 200, await listarEncerramentos(true));
        }
        if (seg[2] === "avulso" && req.method === "POST") {
          const b = await readBody(req), p = path.resolve(String(b.caminho || "x:"));
          if (!EXT_ENC.test(p) || !fs.existsSync(p)) return send(res, 400, { erro: "vídeo não encontrado" });
          const d = lerEnc(), reg = { caminho: p, empresa: String(b.empresa || "").trim().slice(0, 60) || "Sem marca", nome: String(b.nome || "").trim().slice(0, 80) || tituloEnc(path.basename(p)) };
          d.avulsos = d.avulsos.filter((a) => !mesmo(a.caminho, p)); d.avulsos.push(reg); gravarEnc(d); encReset();
          return send(res, 200, await listarEncerramentos(true));
        }
        if (seg[2] === "avulso" && req.method === "DELETE") {
          const d = lerEnc(), p = String(u.searchParams.get("caminho") || "");
          d.avulsos = d.avulsos.filter((a) => !mesmo(a.caminho, p)); gravarEnc(d); encReset();
          return send(res, 200, await listarEncerramentos(true));
        }
        return send(res, 404, { erro: "rota não encontrada" });
      } catch (e) { return send(res, 500, { erro: e.message }); }
    }
    if (seg[0] === "api" && seg[1] === "navegar" && req.method === "GET") {
      try { return send(res, 200, await navegar(u.searchParams.get("dir") || "", u.searchParams.get("tipo") || "pasta")); }
      catch (e) { return send(res, e.code || 500, { erro: e.message }); }
    }
    // Abre o Explorer do Windows numa pasta (ou na pasta do usuário quando dir não existe).
    // O editor copia o caminho de lá com "Shift + clique direito → Copiar como caminho" e cola na página.
    if (seg[0] === "api" && seg[1] === "abrir-explorer" && req.method === "POST") {
      const b = await readBody(req);
      let dir = String(b.dir || "").trim().replace(/^~/, HOME);
      if (!dir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) dir = process.env.USERPROFILE || process.env.HOME || "";
      try { explorador.abrir(req, res, dir); return send(res, 200, { ok: true, dir }); }
      catch (e) { return send(res, 500, { erro: e.message }); }
    }
    // Abre o Google Drive no navegador padrão, pra o editor arrastar o .zip exportado até lá à mão.
    if (seg[0] === "api" && seg[1] === "abrir-nuvem" && req.method === "POST") {
      try { openUrl("https://drive.google.com/drive/my-drive"); return send(res, 200, { ok: true }); }
      catch (e) { return send(res, 500, { erro: e.message }); }
    }
    // Abre o picker nativo de pastas do Windows direto via FFI (koffi → shell32.dll).
    // Sem powershell/wscript/mshta/rundll32: Node chama a API do Windows na worker thread.
    if (seg[0] === "api" && seg[1] === "escolher-pasta" && req.method === "POST") {
      const b = await readBody(req);
      const titulo = String(b.titulo || "Escolher pasta do projeto"), pastaInicial = String(b.dir || "");
      // Picker nativo roda em child_process (NÃO worker_thread): se o koffi der segfault no FFI,
      // só o filho morre; o servidor continua. Resposta vem no stdout do filho como { path: ... }.
      try {
        const script = path.join(__dirname, "escolher-pasta.js");
        const resultado = await new Promise((resolve) => {
          const cp = spawn(process.execPath, [script, titulo, pastaInicial, b.multi ? "multi" : ""], { cwd: __dirname, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
          let out = "", err = "";
          cp.stdout.on("data", (d) => (out += d));
          cp.stderr.on("data", (d) => (err += d));
          cp.on("close", (code, signal) => {
            // Se o JSON já foi escrito no stdout, aceita mesmo que o filho tenha dado SIGSEGV no cleanup.
            const txt = out.trim();
            if (txt) { try { return resolve(JSON.parse(txt)); } catch {} }
            if (signal) return resolve({ path: null, erro: "picker interrompido (" + signal + ")" });
            if (code !== 0) return resolve({ path: null, erro: err.trim() || ("picker saiu com código " + code) });
            resolve({ path: null, erro: "resposta inválida do picker: " + out.slice(0, 200) });
          });
          cp.on("error", (e) => resolve({ path: null, erro: e.message }));
        });
        if (resultado.erro) return send(res, 500, { erro: resultado.erro });
        return send(res, 200, b.multi ? { paths: resultado.paths || (resultado.path ? [resultado.path] : []), path: resultado.path || null } : { path: resultado.path || null });
      } catch (e) {
        return send(res, 500, { erro: e.message });
      }
    }
    // Abre o seletor nativo de ARQUIVOS do Windows (koffi → comdlg32.dll), mesmo esquema do escolher-pasta.
    // Serve para apontar o roteiro (.docx, .pdf…) sem o editor ter que copiar o caminho na mão.
    // Exportar a configuração pela janela "Salvar como" do Windows (11/11/2026): antes era um link de download do navegador,
    // que salvava calado em Downloads (ou não aparecia nada). nuvem: começa na pasta do Google Drive para computador, se houver,
    // e depois abre o Drive no navegador e o Explorer com o arquivo marcado.
    if (seg[0] === "api" && seg[1] === "config" && seg[2] === "exportar-salvar" && req.method === "POST") {
      const b = await readBody(req), escopo = b.escopo === "equipe" ? "equipe" : "perfil", ed = editorAtual(), dia = new Date().toISOString().slice(0, 10);
      const nome = (escopo === "equipe" ? `editclau-equipe-${dia}.json` : `editclau-perfil-${slug(ed.nome) || os.hostname()}-${dia}.json`).replace(/[^\w.-]/g, "_");
      const casa = os.homedir(), existe = (d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } };
      const drive = ["G:/Meu Drive", "G:/My Drive", path.join(casa, "Google Drive"), path.join(casa, "Meu Drive"), path.join(casa, "My Drive")].find(existe);
      const ini = (b.nuvem ? drive : null) || (existe(CONFIG.exportarDir || "") ? CONFIG.exportarDir : null) || path.join(casa, "Downloads");
      const r = await seletorNativo([b.nuvem ? "Salvar a configuração (escolha a pasta do Google Drive para ir à nuvem)" : "Salvar a configuração do EditClau", ini, JSON.stringify([["Configuração do EditClau (*.json)", "*.json"]]), "salvar", nome]);
      if (r.erro) return send(res, 500, { erro: r.erro });
      if (!r.path) return send(res, 200, { cancelado: true });
      await prepararLeves();
      const destino = /\.json$/i.test(r.path) ? r.path : r.path + ".json";
      fs.writeFileSync(destino, JSON.stringify(exportarConfig(escopo, !!b.pastas), null, 2), "utf8");
      CONFIG.exportarDir = path.dirname(destino); salvarConfig();
      if (b.nuvem) { try { explorador.abrir(req, res, destino, true); } catch {} try { openUrl("https://drive.google.com/drive/my-drive"); } catch {} } // nuvem: sempre abre o Drive no navegador
      return send(res, 200, { path: destino, tamanho: fs.statSync(destino).size, drive: drive || null });
    }
    if (seg[0] === "api" && seg[1] === "escolher-arquivo" && req.method === "POST") {
      const b = await readBody(req);
      const titulo = String(b.titulo || "Escolher arquivo");
      let pasta = String(b.dir || "");
      // a pasta pedida pode não existir mais (arquivo movido): abre na mais próxima que ainda existe
      for (let i = 0; pasta && i < 30 && !fs.existsSync(pasta); i++) { const up = path.dirname(pasta); if (up === pasta) { pasta = ""; break; } pasta = up; }
      const filtro = Array.isArray(b.filtro) ? JSON.stringify(b.filtro.slice(0, 6).map((x) => [String(x?.[0] || "").slice(0, 80), String(x?.[1] || "*.*").slice(0, 300)])) : "";
      try {
        const resultado = await seletorNativo([titulo, pasta, filtro, b.multi ? "multi" : ""]);
        if (resultado.erro) return send(res, 500, { erro: resultado.erro });
        const p = resultado.path || null;
        let info = null;
        if (p) { try { const st = fs.statSync(p); info = { tamanho: st.size, mtime: st.mtimeMs }; } catch {} }
        // multi: o seletor devolve a lista inteira em `paths` (antes a rota só repassava `path` e a tela recebia lista vazia)
        const paths = Array.isArray(resultado.paths) ? resultado.paths.map(String) : undefined;
        return send(res, 200, { path: p, ...(paths ? { paths } : {}), ...(info || {}) });
      } catch (e) {
        return send(res, 500, { erro: e.message });
      }
    }
    // lixeira do EditClau: listar e restaurar
    if (seg[0] === "api" && seg[1] === "lixeira") {
      if (req.method === "GET") { const lado = u.searchParams.get("lado"); const itens = listarLixeira().filter((i) => !lado || i.lado === lado); return send(res, 200, u.searchParams.has("tamanho") ? itens.map((i) => ({ ...i, tamanho: tamanhoDir(i.dir), apagavel: apagavelDaLixeira(i) })) : itens); }
      if (seg[2] === "esvaziar" && req.method === "POST") { const b = await readBody(req); return send(res, 200, await esvaziarLixeira(Array.isArray(b.dirs) ? b.dirs.map(String) : [])); }
      if (seg[2] === "restaurar" && req.method === "POST") {
        const b = await readBody(req);
        try { const origem = await restaurarDaLixeira(String(b.dir || "")); scanCache.t = 0; scanDesignCache.t = 0; return send(res, 200, { ok: true, dir: origem }); }
        catch (e) { return send(res, e.code === "EBUSY" || e.code === "EPERM" ? 500 : e.code || 500, { erro: e.code === "EBUSY" || e.code === "EPERM" ? "algum arquivo está aberto; feche e tente de novo" : e.message }); }
      }
    }

    // pastas de projetos monitoradas (roots do config): listar com subpastas, adicionar, tirar
    if (seg[0] === "api" && seg[1] === "pastas") {
      if (req.method === "GET") {
        const lista = scanProjects(false);
        return send(res, 200, CONFIG.roots.map((r, i) => {
          let subs = [];
          try { subs = fs.readdirSync(rootPath(r), { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith(".") && !(CONFIG.ignore || []).includes(e.name)).map((e) => e.name).sort((a, b) => a.localeCompare(b, "pt")); } catch {}
          const p = rootPath(r).replace(/\\/g, "/").toLowerCase();
          return { i, label: rootLabel(r), path: rootPath(r), existe: fs.existsSync(rootPath(r)), subs, projetos: lista.filter((x) => x.dir.replace(/\\/g, "/").toLowerCase().startsWith(p + "/")).length };
        }));
      }
      if (req.method === "POST") {
        const b = await readBody(req), p = String(b.path || "").trim().replace(/\\/g, "/").replace(/\/+$/, "");
        let st; try { st = fs.statSync(p); } catch { return send(res, 400, { erro: "pasta não encontrada" }); }
        if (!st.isDirectory()) return send(res, 400, { erro: "isso não é uma pasta" });
        if (CONFIG.roots.some((r) => path.resolve(rootPath(r)).toLowerCase() === path.resolve(p).toLowerCase())) return send(res, 409, { erro: "essa pasta já está na lista" });
        CONFIG.roots.push({ label: String(b.label || "").trim() || path.basename(p), path: p });
        salvarConfig(); scanCache.t = 0;
        return send(res, 200, { ok: true });
      }
      if (req.method === "DELETE" && seg[2] != null) {
        if (CONFIG.roots.length <= 1) return send(res, 400, { erro: "precisa ficar pelo menos uma pasta" });
        CONFIG.roots.splice(+seg[2], 1); salvarConfig(); scanCache.t = 0;
        return send(res, 200, { ok: true });
      }
    }

    // =================================================================== EditClau Design (API)
    // Rotas isoladas das de vídeo. Projeto Design = pasta com BOARD.json; raízes em CONFIG.rootsDesign.
    if (seg[0] === "api" && seg[1] === "design") {
      // Lista todos os projetos de design.
      if (seg[2] === "projects" && seg.length === 3 && req.method === "GET") {
        return send(res, 200, comCor(scanDesign(u.searchParams.has("atualizar"))).sort((a, b) => b.atualizado - a.atualizado));
      }
      // Board vazio: abre o canvas já, sem escolher pasta (fica em .rascunhos-design até o editor dizer onde guardar).
      if (seg[2] === "rascunho" && req.method === "POST") {
        const b = await readBody(req), d0 = new Date(), z = (n) => String(n).padStart(2, "0");
        const dir = path.join(DESIGN_RASCUNHOS, `board-${d0.getFullYear()}${z(d0.getMonth() + 1)}${z(d0.getDate())}-${z(d0.getHours())}${z(d0.getMinutes())}${z(d0.getSeconds())}`);
        criarProjetoDesign(dir, "Board sem título", b.formato || "1:1", true);
        scanDesignCache.t = 0;
        return send(res, 200, { id: idOf(dir), dir });
      }
      // Importar um projeto de design compactado (.zip): extrai numa pasta de design (a primeira, ou a que o editor escolher) e registra.
      if (seg[2] === "importar-zip" && req.method === "POST") {
        const b = await readBody(req), src = String(b.src || "");
        if (!/\.zip$/i.test(src) || !fs.existsSync(src)) return send(res, 400, { erro: "escolha um arquivo .zip" });
        let pai;
        if (b.destino) {
          pai = path.resolve(String(b.destino));
          if (!fs.existsSync(pai) || !fs.statSync(pai).isDirectory()) return send(res, 400, { erro: "pasta de destino não encontrada" });
        } else {
          const root = (CONFIG.rootsDesign || [])[+b.root || 0];
          if (!root) return send(res, 409, { erro: "nenhuma pasta do board cadastrada: escolha onde guardar", semPasta: true });
          pai = rootPath(root);
        }
        const tmp = path.join(pai, ".importando-" + Date.now());
        try {
          const ac = acompanharExtracao(b.acomp);
          await extrairZip(src, tmp, { onProgresso: ac.onProgresso });
          ac.fase("conferindo");
          const achados = [];
          const procura = (d, prof) => { if (ehProjetoDesign(d)) { achados.push(d); return; } if (prof >= 3) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) procura(path.join(d, e.name), prof + 1); };
          procura(tmp, 0);
          if (!achados.length) { fs.rmSync(tmp, { recursive: true, force: true }); return send(res, 400, { erro: "não achei projeto do board (BOARD.json) nesse .zip" }); }
          const criados = [];
          for (const a of achados) {
            const nome = limpaNome((achados.length === 1 && b.nome) || (a === tmp ? path.basename(src, ".zip") : path.basename(a))) || "design";
            let destino = path.join(pai, nome); for (let i = 2; fs.existsSync(destino); i++) destino = path.join(pai, `${nome} (${i})`);
            fs.renameSync(a, destino); criados.push(destino);
          }
          fs.rmSync(tmp, { recursive: true, force: true });
          for (const d of criados) if (!dentroDasRaizesDesign(d)) CONFIG.avulsosDesign = [...(CONFIG.avulsosDesign || []), d];
          salvarConfig(); scanDesignCache.t = 0;
          return send(res, 200, { id: idOf(criados[0]), dir: criados[0], ids: criados.map(idOf) });
        } catch (e) { fs.rmSync(tmp, { recursive: true, force: true }); return send(res, 500, { erro: "não consegui importar: " + e.message }); }
      }
      // Novo projeto Design: pasta nova dentro de uma raiz de design + BOARD.json vazio.
      if (seg[2] === "novo" && req.method === "POST") {
        const b = await readBody(req), nome = limpaNome(b.nome);
        if (!nome) return send(res, 400, { erro: "dê um nome ao projeto" });
        let dir;
        if (b.destino) { // a pasta que o editor escolheu no cartão "Salvar em"
          const pai = path.resolve(String(b.destino));
          if (!fs.existsSync(pai) || !fs.statSync(pai).isDirectory()) return send(res, 400, { erro: "pasta de destino não encontrada" });
          dir = path.join(pai, nome);
        } else {
          const roots = CONFIG.rootsDesign || [];
          if (!roots.length) return send(res, 400, { erro: "nenhuma pasta do board cadastrada; cadastre em Pastas do board" });
          const root = roots[+b.root || 0], grupo = limpaNome(b.grupo);
          dir = path.join(rootPath(root), ...(grupo ? [grupo] : []), nome);
          if (!dentroDasRaizesDesign(dir)) return send(res, 403, { erro: "fora das pastas do board" });
        }
        if (fs.existsSync(dir) && fs.readdirSync(dir).length) return send(res, 409, { erro: `já existe "${nome}" nesse lugar` });
        if (pastaProtegida(dir)) return send(res, 403, { erro: pastaProtegida(dir) });
        criarProjetoDesign(dir, nome, b.formato || "1:1");
        if (!dentroDasRaizesDesign(dir)) { CONFIG.avulsosDesign = [...(CONFIG.avulsosDesign || []), dir]; salvarConfig(); }
        scanDesignCache.t = 0;
        return send(res, 200, { id: idOf(dir), dir });
      }
      // Começar projeto Design a partir de uma pasta existente (vinda do picker nativo).
      // Igual ao fluxo "pasta" dos vídeos: inspeciona, transforma (cria BOARD.json) ou registra se já for um.
      if (seg[2] === "importar" && req.method === "POST") {
        const b = await readBody(req), src = String(b.src || "");
        if (!src || !fs.existsSync(src) || !fs.statSync(src).isDirectory()) return send(res, 400, { erro: "pasta não encontrada" });
        if (pastaProtegida(src)) return send(res, 403, { erro: pastaProtegida(src) });
        const existente = boardDaPasta(src), temBoard = !!existente;
        if (b.inspecionar) {
          return send(res, 200, { temBoard, nome: path.basename(src), jaMonitorada: dentroDasRaizesDesign(existente || src), material: !temBoard ? await resumoMaterial(src) : null });
        }
        if (temBoard) {
          registrarBoardAvulso(existente);
          return send(res, 200, { id: idOf(existente), dir: existente });
        }
        // transforma a pasta em projeto Design: o board vai numa subpasta dela
        const casaNova = casaDoProjeto(path.resolve(src));
        let dir;
        try { dir = criarBoardNaSubpasta(casaNova, b.nome || path.basename(casaNova), b.formato || "1:1"); }
        catch (e) { return send(res, e.code === 409 || e.code === 403 ? e.code : 500, { erro: e.message }); }
        registrarBoardAvulso(dir);
        scanDesignCache.t = 0;
        return send(res, 200, { id: idOf(dir), dir });
      }
      // Info individual + leitura e gravação do BOARD.json (trava otimista pelo campo "atualizado")
      if (seg[2] === "projects" && seg[3]) {
        const dir = pathOf(seg[3]), acao = seg[4];
        if (!ehProjetoDesign(dir)) return send(res, 404, { erro: "projeto do board não encontrado" });
        if (!acao) return send(res, 200, projectInfoDesign(dir));
        if (acao === "exportar-zip") return rotaExportarZip(req, res, u, dir, seg[5], "design");
        if (acao === "salvar" && req.method === "POST") { // tira o board do rascunho e guarda (com as referências) na pasta que o editor escolheu
          if (!ehRascunho(dir)) return send(res, 400, { erro: "este board já está guardado numa pasta" });
          const b = await readBody(req), nome = limpaNome(b.nome);
          if (!nome) return send(res, 400, { erro: "dê um nome ao board" });
          let pai;
          if (b.destino) {
            pai = path.resolve(String(b.destino));
            if (!fs.existsSync(pai) || !fs.statSync(pai).isDirectory()) return send(res, 400, { erro: "pasta de destino não encontrada" });
          } else {
            const root = (CONFIG.rootsDesign || [])[+b.root || 0];
            if (!root) return send(res, 400, { erro: "nenhuma pasta do board cadastrada: escolha uma pasta do computador" });
            const grupo = limpaNome(b.grupo);
            pai = path.join(rootPath(root), ...(grupo ? [grupo] : []));
          }
          const novo = path.join(pai, nome);
          if (pastaProtegida(novo)) return send(res, 403, { erro: pastaProtegida(novo) });
          if (fs.existsSync(novo) && fs.readdirSync(novo).length) return send(res, 409, { erro: `já existe "${nome}" nesse lugar` });
          try {
            fs.mkdirSync(pai, { recursive: true });
            if (fs.existsSync(novo)) fs.rmdirSync(novo);
            try { fs.renameSync(dir, novo); } catch { fs.cpSync(dir, novo, { recursive: true }); fs.rmSync(dir, { recursive: true, force: true }); } // outro disco: copia e apaga
            const bf = path.join(novo, BOARD_FILE), board = JSON.parse(fs.readFileSync(bf, "utf8"));
            board.nome = nome; board.atualizado = new Date().toISOString();
            let txt = JSON.stringify(board, null, 2);
            const jsonEsc = (s) => JSON.stringify(s).slice(1, -1); // caminhos antigos que estejam dentro do board passam a apontar para a pasta nova
            for (const [de, para] of [[dir, novo], [dir.replace(/\\/g, "/"), novo.replace(/\\/g, "/")]]) txt = txt.split(jsonEsc(de)).join(jsonEsc(para));
            fs.writeFileSync(bf, txt, "utf8");
            if (!dentroDasRaizesDesign(novo)) { CONFIG.avulsosDesign = [...(CONFIG.avulsosDesign || []), path.resolve(novo)]; salvarConfig(); }
            scanDesignCache.t = 0;
            const troca = await trocarCopiasPorOriginais(novo).catch(() => ({ trocados: 0 }));
            return send(res, 200, { id: idOf(novo), dir: novo, trocados: troca.trocados || 0 });
          } catch (e) { return send(res, 500, { erro: "não consegui mover o board: " + e.message }); }
        }
        if (acao === "descartar" && req.method === "POST") { // rascunho que o editor não quer guardar: vai para a lixeira do EditClau (dá para recuperar)
          if (!ehRascunho(dir)) return send(res, 400, { erro: "só dá para descartar um rascunho" });
          if (pastaProtegida(dir)) return send(res, 403, { erro: pastaProtegida(dir) });
          if (!(await paraLixeira(dir, "design"))) return send(res, 500, { erro: "não consegui mover para a lixeira" });
          scanDesignCache.t = 0;
          return send(res, 200, { ok: true });
        }
        if (acao === "board" && req.method === "GET") {
          try {
            const bf = path.join(dir, BOARD_FILE), board = JSON.parse(fs.readFileSync(bf, "utf8"));
            if (conferirArquivosRef(dir, board)) fs.writeFileSync(bf, JSON.stringify(board, null, 2), "utf8"); // mantém o atualizado: não conflita com o que está aberto
            return send(res, 200, board);
          }
          catch (e) { return send(res, 500, { erro: e.message }); }
        }
        if (acao === "board" && req.method === "PUT") {
          const body = await readBody(req), bf = path.join(dir, BOARD_FILE);
          const atual = readJson(bf, null);
          if (atual && atual.atualizado && body.atualizado && atual.atualizado !== body.atualizado)
            return send(res, 409, { erro: "o board mudou desde que você abriu; recarregue antes de salvar", atual });
          body.atualizado = new Date().toISOString();
          fs.writeFileSync(bf, JSON.stringify(body, null, 2), "utf8"); scanDesignCache.t = 0;
          return send(res, 200, { ok: true, atualizado: body.atualizado });
        }
        if (acao === "media" && req.method === "GET") {
          const q = u.searchParams.get("f") || seg.slice(5).join("/");
          const f = mediaPath(dir, q) || midiaVinculada(dir, q);
          return f ? streamFile(req, res, f) : send(res, 403, {});
        }
        // Vídeo de referência (nó "Vídeo", tipo refvideo): o arquivo vem cru no corpo (sem base64, para caber vídeo grande),
        // vai para referencias/<noId>/<nome> e troca o vídeo do nó. O que o navegador não toca (.mov ProRes, .mkv…) ganha
        // uma cópia leve .mp4 só para a tela (arquivo.previa); o pedido ao Claude usa sempre o original.
        // Antes de enviar: o arquivo solto já existe na pasta do projeto? (nome, tamanho, começo e fim iguais) Então o nó
        // aponta para ele, sem copiar. { achado: false } = o navegador envia a cópia como antes.
        if (acao === "refs-achar" && req.method === "POST") {
          const b = await readBody(req), noId = String(b.noId || "").replace(/[^a-z0-9_-]/gi, ""), nome = path.basename(String(b.nome || "")), tam = +b.tamanho;
          if (!noId || !nome || !(tam > 0)) return send(res, 400, { erro: "arquivo não informado" });
          const c1 = Buffer.from(String(b.cabeca || ""), "base64"), c2 = Buffer.from(String(b.cauda || ""), "base64");
          const achado = acharArquivoIgual(dir, [nome], tam, (f) => { const [x, y] = assinaturaRef(f, tam); return x.equals(c1) && y.equals(c2); });
          if (!achado) return send(res, 200, { achado: false });
          const arquivo = await arquivoRefDeCaminho(dir, noId, achado, { w: +b.w || 0, h: +b.h || 0, mime: b.mime ? String(b.mime).slice(0, 60) : undefined });
          const bf = path.join(dir, BOARD_FILE), board = JSON.parse(fs.readFileSync(bf, "utf8"));
          const no = (board.nos || []).find((q) => q.id === noId);
          if (no) { no.arquivo = arquivo; delete no.arquivos; board.atualizado = new Date().toISOString(); fs.writeFileSync(bf, JSON.stringify(board, null, 2), "utf8"); }
          return send(res, 200, { achado: true, arquivo, atualizado: board.atualizado });
        }
        // Vincular de novo um arquivo que falta (como no Premiere): o editor aponta o arquivo; os outros que faltam e
        // estão na mesma pasta nova (mesmo nome) são vinculados juntos.
        if (acao === "vincular" && req.method === "POST") {
          const b = await readBody(req), noId = String(b.noId || "").replace(/[^a-z0-9_-]/gi, ""), novo = path.resolve(String(b.caminho || ""));
          let st; try { st = fs.statSync(novo); } catch {}
          if (!st?.isFile()) return send(res, 400, { erro: "arquivo não encontrado" });
          const bf = path.join(dir, BOARD_FILE), board = JSON.parse(fs.readFileSync(bf, "utf8"));
          conferirArquivosRef(dir, board);
          const no = (board.nos || []).find((q) => q.id === noId);
          const par = no && arquivosDoNo(no).find(([o, k]) => o[k].rel === b.rel);
          if (!par) return send(res, 404, { erro: "referência não encontrada no board" });
          const [o, k] = par, velho = o[k];
          const ehVid = (a) => !!a.video || EXT_VID_REF.test(a.rel || "");
          if (ehVid(velho) !== EXT_VID_REF.test(novo)) return send(res, 400, { erro: ehVid(velho) ? "esperava um vídeo" : "esperava uma imagem" });
          o[k] = await arquivoRefDeCaminho(dir, no.id, novo, velho);
          let outros = 0;
          const pastaNova = path.dirname(novo);
          for (const n of board.nos || []) for (const [oo, kk] of arquivosDoNo(n)) {
            const a = oo[kk]; if (!a?.falta || a === velho) continue;
            const cand = path.join(pastaNova, a.nome || path.basename(a.caminho || a.rel));
            try { if (!fs.statSync(cand).isFile() || (a.tamanho && fs.statSync(cand).size !== a.tamanho)) continue; } catch { continue; }
            oo[kk] = await arquivoRefDeCaminho(dir, n.id, cand, a); outros++;
          }
          board.atualizado = new Date().toISOString(); fs.writeFileSync(bf, JSON.stringify(board, null, 2), "utf8");
          return send(res, 200, { ok: true, outros, board });
        }
        // boards que já existem: troca as cópias em referencias/ pelos originais iguais da pasta do projeto
        if (acao === "trocar-copias" && req.method === "POST") {
          try { return send(res, 200, await trocarCopiasPorOriginais(dir)); }
          catch (e) { return send(res, 500, { erro: e.message }); }
        }
        if (acao === "refs-video" && req.method === "POST") {
          const noId = String(u.searchParams.get("no") || "").replace(/[^a-z0-9_-]/gi, "");
          const nome = String(u.searchParams.get("nome") || "video.mp4").replace(/[\\/:*?"<>|]+/g, "_").slice(0, 180);
          const ext = path.extname(nome).toLowerCase();
          if (!noId) return send(res, 400, { erro: "nó não informado" });
          if (!EXT_VIDEO.has(ext)) return send(res, 400, { erro: "envie um vídeo (mp4, mov, webm, m4v, mkv…)" });
          const refdir = path.join(dir, "referencias", noId);
          fs.mkdirSync(refdir, { recursive: true });
          let destino = path.join(refdir, nome), base = path.parse(nome).name, n = 2;
          while (fs.existsSync(destino)) { destino = path.join(refdir, `${base} (${n})${ext}`); n++; }
          const tmp = destino + ".parcial", LIMITE = 1024 * 1024 * 1024; // 1 GB
          const ok = await new Promise((r) => {
            let total = 0, falhou = false;
            const ws = fs.createWriteStream(tmp);
            req.on("data", (d) => { total += d.length; if (total > LIMITE && !falhou) { falhou = true; req.unpipe(ws); ws.destroy(); r(false); } });
            ws.on("finish", () => r(!falhou && total > 0)); ws.on("error", () => r(false));
            req.pipe(ws);
          });
          if (!ok) { try { fs.unlinkSync(tmp); } catch {} return send(res, 400, { erro: "o vídeo não chegou inteiro (limite de 1 GB)" }); }
          fs.renameSync(tmp, destino);
          const rel = path.relative(dir, destino).replace(/\\/g, "/");
          const pr = await ffprobe(destino);
          const arquivo = { rel, nome: path.basename(destino), tamanho: fs.statSync(destino).size, video: true, w: pr.width || 0, h: pr.height || 0, duracao: pr.duration ? Math.round(pr.duration * 100) / 100 : 0 };
          if (!NAVEGADOR_TOCA.includes(ext)) {
            const leve = path.join(refdir, ".previa-" + path.parse(destino).name + ".mp4");
            const feito = await new Promise((r) => execFile("ffmpeg", ["-v", "error", "-y", "-i", destino, "-vf", "scale='min(720,iw)':-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", leve], { windowsHide: true, maxBuffer: 1 << 24 }, (e) => r(!e)));
            if (feito) arquivo.previa = path.relative(dir, leve).replace(/\\/g, "/");
          }
          const bf = path.join(dir, BOARD_FILE), board = JSON.parse(fs.readFileSync(bf, "utf8"));
          const no = (board.nos || []).find((q) => q.id === noId);
          if (no) { no.arquivo = arquivo; board.atualizado = new Date().toISOString(); fs.writeFileSync(bf, JSON.stringify(board, null, 2), "utf8"); }
          return send(res, 200, { arquivo, atualizado: board.atualizado });
        }
        // Upload de referências: recebe arquivos em base64 (data URL), salva em referencias/<noId>/<nome>
        // e acrescenta ao nó referência do BOARD.json. Max 25 MB por chamada (limite prático do JSON body).
        if (acao === "refs" && req.method === "POST") {
          const b = await readBody(req);
          const noId = String(b.noId || "ref1").replace(/[^a-z0-9_-]/gi, "");
          if (!Array.isArray(b.arquivos) || !b.arquivos.length) return send(res, 400, { erro: "nenhum arquivo enviado" });
          const refdir = path.join(dir, "referencias", noId);
          fs.mkdirSync(refdir, { recursive: true });
          const salvos = [];
          for (const f of b.arquivos) {
            if (!f.nome || !f.dataUrl) continue;
            const nome = String(f.nome).replace(/[\\/:*?"<>|]+/g, "_").slice(0, 180);
            const m = String(f.dataUrl).match(/^data:([^;]+);base64,(.+)$/);
            if (!m) continue;
            const dados = Buffer.from(m[2], "base64");
            if (dados.length > 25 * 1024 * 1024) continue;
            // Se já existe, acrescenta sufixo numérico (para não sobrescrever)
            let destino = path.join(refdir, nome), base = path.parse(nome).name, ext = path.parse(nome).ext, n = 2;
            while (fs.existsSync(destino)) { destino = path.join(refdir, `${base} (${n})${ext}`); n++; }
            fs.writeFileSync(destino, dados);
            salvos.push({ rel: path.relative(dir, destino).replace(/\\/g, "/"), nome: path.basename(destino), mime: m[1], tamanho: dados.length });
          }
          // atualiza o BOARD.json: "unico" troca a imagem do nó (1 por nó); senão acrescenta à lista
          const bf = path.join(dir, BOARD_FILE), board = JSON.parse(fs.readFileSync(bf, "utf8"));
          const no = (board.nos || []).find((n) => n.id === noId);
          if (no) {
            if (b.unico) { no.arquivo = salvos[0] || null; delete no.arquivos; }
            else no.arquivos = [...(no.arquivos || []), ...salvos];
            board.atualizado = new Date().toISOString(); fs.writeFileSync(bf, JSON.stringify(board, null, 2), "utf8");
          }
          return send(res, 200, { salvos, no });
        }
        // Remove uma referência do nó e do disco.
        if (acao === "refs" && req.method === "DELETE") {
          const noId = String(u.searchParams.get("no") || "ref1").replace(/[^a-z0-9_-]/gi, "");
          const rel = String(u.searchParams.get("f") || "");
          const bf = path.join(dir, BOARD_FILE), board = JSON.parse(fs.readFileSync(bf, "utf8"));
          const no = (board.nos || []).find((n) => n.id === noId);
          const vinc = no && arquivosDoNo(no).some(([o, k]) => o[k].rel === rel && o[k].vinculo);
          if (!vinc) { // cópia do EditClau: sai do disco; vinculado: o original do editor fica onde está
            const alvo = safeJoin(dir, rel); if (!alvo) return send(res, 403, {});
            try { fs.unlinkSync(alvo); } catch {}
          }
          if (no) {
            if (no.arquivo?.rel === rel && no.arquivo.previa) { const lv = safeJoin(dir, no.arquivo.previa); if (lv) try { fs.unlinkSync(lv); } catch {} }
            if (no.arquivo?.rel === rel) no.arquivo = null;
            if (no.arquivos) no.arquivos = no.arquivos.filter((a) => a.rel !== rel);
            board.atualizado = new Date().toISOString(); fs.writeFileSync(bf, JSON.stringify(board, null, 2), "utf8");
          }
          return send(res, 200, { ok: true });
        }
        // Mudar etapa à mão (13/11/2026 → 17/11): só muda o que o card mostra (de quem é a vez); fica num arquivo ao lado, sem mexer no BOARD.json aberto no canvas
        if (acao === "etapa" && req.method === "POST") {
          const b = await readBody(req), f = path.join(dir, ".etapa-board.json");
          if (!b.etapa || b.etapa === "auto") { try { fs.unlinkSync(f); } catch {} }
          else if (["monte", "gerar", "gerando", "escolher", "conferir", "pronto", "entregue", "pausado"].includes(b.etapa)) fs.writeFileSync(f, JSON.stringify({ etapa: b.etapa, em: new Date().toISOString() }), "utf8");
          else return send(res, 400, { erro: "etapa inválida" });
          scanDesignCache.t = 0; return send(res, 200, { ok: true, vez: vezMod().vezBoard(dir, 0) });
        }
        // Marca do board (20/12/2026): escolhida ao criar o projeto e trocada no menu ⋯ do card; grava board.marca (id do kit)
        if (acao === "marca" && req.method === "POST") {
          const b = await readBody(req), bf = path.join(dir, BOARD_FILE), board = readJson(bf, null);
          if (!board) return send(res, 404, { erro: "board não encontrado" });
          const id = String(b.marca || "");
          if (id && !marcasMod().ler().marcas.some((m) => m.id === id)) return send(res, 400, { erro: "marca não encontrada" });
          if (id) board.marca = id; else delete board.marca;
          board.atualizado = new Date().toISOString(); fs.writeFileSync(bf, JSON.stringify(board, null, 2), "utf8");
          scanDesignCache.t = 0; return send(res, 200, { ok: true });
        }
        if (acao === "folder" && req.method === "POST") { explorador.abrir(req, res, casaDoProjeto(dir)); return send(res, 200, { ok: true }); }
        if (acao === "ocultar" && req.method === "POST") { // some da lista; nada muda no disco
          CONFIG.ocultosDesign = [...(CONFIG.ocultosDesign || []).filter((o) => !mesmo(o, dir)), dir]; salvarConfig(); scanDesignCache.t = 0;
          return send(res, 200, { ok: true });
        }
        // Salva as imagens com o rabisco queimado (vêm do cliente em base64) em referencias/marcacoes/
        if (acao === "marcacoes" && req.method === "POST") {
          const b = await readBody(req), out = [];
          const mdir = path.join(dir, "referencias", "marcacoes");
          fs.mkdirSync(mdir, { recursive: true });
          for (const m of b.imagens || []) {
            const mm = String(m.dataUrl || "").match(/^data:image\/(png|jpeg);base64,(.+)$/);
            if (!mm || !m.nome) continue;
            const nome = String(m.nome).replace(/[\\/:*?"<>|]+/g, "_").slice(0, 160);
            const alvo = path.join(mdir, nome);
            fs.writeFileSync(alvo, Buffer.from(mm[2], "base64"));
            out.push(path.relative(dir, alvo).replace(/\\/g, "/"));
          }
          return send(res, 200, { salvos: out });
        }
        // Monta o pedido de geração de um nó de saída e abre o Claude na pasta com o texto pronto.
        // Imagens por IA (nós Personagem e Imagem IA): grava o pedidoIA no BOARD.json e abre o Claude (gerador de IA ligado no PC). Ver regras/ia.md.
        if (acao === "gerar-ia" && req.method === "POST") {
          const b = await readBody(req);
          const bf = path.join(dir, BOARD_FILE), board = JSON.parse(fs.readFileSync(bf, "utf8"));
          const alvo = (board.nos || []).find((n) => n.id === b.no);
          if (!alvo || !["ia", "personagem"].includes(alvo.tipo)) return send(res, 400, { erro: "nó de IA não encontrado" });
          if (board.pedidoIA?.status === "aguardando" && board.pedidoIA.no !== alvo.id) return send(res, 409, { erro: `já há um pedido de IA em andamento no nó "${board.pedidoIA.titulo}"` });
          const feito = montarPedidoIA(board, alvo, dir);
          if (feito.erro) return send(res, 400, { erro: feito.erro });
          board.pedidoIA = feito.pedidoIA;
          board.atualizado = new Date().toISOString();
          fs.writeFileSync(bf, JSON.stringify(board, null, 2), "utf8");
          const msg = `/banco-visual EditClau Design IA: gerar ${feito.pedidoIA.quantidade} ${feito.pedidoIA.quantidade > 1 ? "imagens" : "imagem"} de "${alvo.titulo}"\n${dir}\\${BOARD_FILE}`;
          const ag = abrirAgente(dir, msg, { motor: b.motor, tarefa: "imagem" });
          if (!ag.ok) return falhaAgente(res, ag, dir, msg);
          scanDesignCache.t = 0;
          return send(res, 200, { pedidoIA: board.pedidoIA, atualizado: board.atualizado });
        }
        // Vídeo por IA (nó Vídeo IA): grava o pedidoVideo no BOARD.json e abre o Claude (gerador de IA ligado no PC). Ver regras/ia-video.md.
        if (acao === "gerar-video" && req.method === "POST") {
          const b = await readBody(req);
          const bf = path.join(dir, BOARD_FILE), board = JSON.parse(fs.readFileSync(bf, "utf8"));
          const alvo = (board.nos || []).find((n) => n.id === b.no);
          if (!alvo || alvo.tipo !== "video") return send(res, 400, { erro: "nó de vídeo não encontrado" });
          if (board.pedidoVideo?.status === "aguardando" && board.pedidoVideo.no !== alvo.id) return send(res, 409, { erro: `já há um pedido de vídeo em andamento no nó "${board.pedidoVideo.titulo}"` });
          const feito = montarPedidoVideo(board, alvo, dir);
          if (feito.erro) return send(res, 400, { erro: feito.erro });
          board.pedidoVideo = feito.pedidoVideo;
          board.atualizado = new Date().toISOString();
          fs.writeFileSync(bf, JSON.stringify(board, null, 2), "utf8");
          const msg = `/banco-visual EditClau Design IA: gerar vídeo de "${alvo.titulo}"\n${dir}\\${BOARD_FILE}`;
          const ag = abrirAgente(dir, msg, { motor: b.motor, tarefa: "imagem" });
          if (!ag.ok) return falhaAgente(res, ag, dir, msg);
          scanDesignCache.t = 0;
          return send(res, 200, { pedidoVideo: board.pedidoVideo, atualizado: board.atualizado });
        }
        if (acao === "gerar" && req.method === "POST") {
          const b = await readBody(req);
          const bf = path.join(dir, BOARD_FILE), board = JSON.parse(fs.readFileSync(bf, "utf8"));
          const alvo = (board.nos || []).find((n) => n.id === b.no);
          if (!alvo || !["saida", "saidaUnica"].includes(alvo.tipo)) return send(res, 400, { erro: "nó de saída não encontrado" });

          // Caminha o grafo para trás a partir do nó (e de cada slot dele), juntando referências e textos.
          const chaveNo = (a) => String(a).split("#")[0];
          const vistos = new Set(), refs = [], textos = [];
          const visitar = (alvoId, prof) => {
            if (prof > 8) return;
            for (const l of board.ligacoes || []) {
              const destino = String(l.para);
              const casa = destino === alvoId || (alvoId.indexOf("#") < 0 && chaveNo(destino) === alvoId);
              if (!casa) continue;
              const origem = String(l.de), oid = chaveNo(origem);
              if (vistos.has(origem)) continue;
              vistos.add(origem);
              const no = (board.nos || []).find((n) => n.id === oid);
              if (!no) continue;
              if (no.tipo === "referencia" && no.arquivo) refs.push({ no: no.id, titulo: no.titulo, arquivo: no.arquivo.rel, rabiscada: no.marcacao || null });
              else if (no.tipo === "texto") textos.push({ no: no.id, titulo: no.titulo, html: no.html || "" });
              else if (no.tipo === "saidaUnica" && no.arquivo) refs.push({ no: no.id, titulo: no.titulo, arquivo: no.arquivo, gerada: true, rabiscada: (no.rabisco?.length && no.marcacao) || null });
              else if (no.tipo === "saida") {
                const sid = origem.split("#")[1];
                for (const s of no.slots || []) if ((!sid || s.id === sid) && s.arquivo) refs.push({ no: `${no.id}#${s.id}`, titulo: `${no.titulo} · slide ${s.id.replace(/^s/, "")}`, arquivo: s.arquivo, gerada: true, rabiscada: (s.rabisco?.length && s.marcacao) || null });
              }
              visitar(origem, prof + 1);
            }
          };
          visitar(alvo.id, 0);
          for (const s of alvo.slots || []) visitar(`${alvo.id}#${s.id}`, 0);
          if (!refs.length && !textos.length) return send(res, 400, { erro: "ligue pelo menos um nó de texto ou de imagem na entrada" });

          const quantos = alvo.tipo === "saidaUnica" ? 1 : (alvo.slots || []).length;
          // O que o editor rabiscou nas imagens atuais deste próprio nó: é o ajuste pedido em cada slot.
          const ajustes = alvo.tipo === "saidaUnica"
            ? (alvo.arquivo && alvo.rabisco?.length && alvo.marcacao ? [{ slot: 1, atual: alvo.arquivo, rabiscada: alvo.marcacao }] : [])
            : (alvo.slots || []).map((s, i) => (s.arquivo && s.rabisco?.length && s.marcacao ? { slot: i + 1, atual: s.arquivo, rabiscada: s.marcacao } : null)).filter(Boolean);
          const saidaEm = `renders/editclau/${alvo.id}/`;
          const slidesEm = `slides/${alvo.id}/`;
          fs.mkdirSync(path.join(dir, "renders", "editclau", alvo.id), { recursive: true });
          fs.mkdirSync(path.join(dir, "slides", alvo.id), { recursive: true });
          // proporção, qualidade e formato vêm do próprio nó (cfg); sem cfg, caem no padrão do projeto
          const PROP = { "1:1": [1, 1], "4:5": [4, 5], "9:16": [9, 16], "16:9": [16, 9], "3:4": [3, 4], "2:3": [2, 3], "3:2": [3, 2] };
          const QUAL = { "1k": 1080, "2k": 2048, "4k": 4096 };
          const cfg = { proporcao: alvo.cfg?.proporcao || board.formato || "1:1", formato: alvo.cfg?.formato || "png", qualidade: alvo.cfg?.qualidade || "1k" };
          const [pa, pb] = PROP[cfg.proporcao] || [1, 1], base = QUAL[cfg.qualidade] || 1080;
          const w = pa >= pb ? base : Math.round(base * pa / pb);
          const h = pa >= pb ? Math.round(base * pb / pa) : base;
          board.pedido = {
            no: alvo.id, titulo: alvo.titulo, em: new Date().toISOString(), status: "aguardando",
            proporcao: cfg.proporcao, qualidade: cfg.qualidade, extensao: cfg.formato,
            largura: w, altura: h, quantidade: quantos,
            saidaEm, slidesEm,
            marca: marcaParaPedido(board),
            referencias: refs, textos, ajustes, estilos: estilosDeArte(textos),
            instrucoes: DESIGN_INSTRUCOES,
          };
          board.atualizado = new Date().toISOString();
          fs.writeFileSync(bf, JSON.stringify(board, null, 2), "utf8");

          const prompt = `/banco-visual EditClau Design: gerar "${alvo.titulo}" (${quantos} ${quantos > 1 ? "imagens" : "imagem"}, ${board.formato})\n${dir}\\${BOARD_FILE}`;
          const ag = abrirAgente(dir, prompt, { motor: b.motor, tarefa: "imagem" });
          if (!ag.ok) return falhaAgente(res, ag, dir, prompt);
          scanDesignCache.t = 0;
          return send(res, 200, { ok: true, pedido: board.pedido, prompt });
        }
        // Estado da geração: lista os PNGs já prontos na pasta do nó (para o polling preencher os slots)
        if (acao === "saida" && req.method === "GET") {
          const noId = String(u.searchParams.get("no") || "").replace(/[^a-z0-9_#-]/gi, "");
          const sdir = path.join(dir, "renders", "editclau", noId);
          let arquivos = [];
          try {
            arquivos = fs.readdirSync(sdir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
              .sort((a, b) => a.localeCompare(b, "pt", { numeric: true }))
              .map((f) => ({ rel: `renders/editclau/${noId}/${f}`, mtime: fs.statSync(path.join(sdir, f)).mtimeMs }));
          } catch {}
          const board = readJson(path.join(dir, BOARD_FILE), {});
          // Abandonado = o editor cancelou a sessão que o pedido abriu: só contam sessões desta pasta gravadas depois do
          // pedido. Nenhuma ainda → dá 60 s para ele enviar a mensagem; alguma, mas parada há mais de 2 min (ou
          // arquivada) → foi encerrada.
          let abandonado = false;
          const ped = board.pedido;
          const emMs = Date.parse(ped?.em) || 0;
          const novos = arquivos.filter((a) => a.mtime >= emMs - 2000).length; // gerados depois do pedido (os antigos não contam)
          if (ped?.status === "aguardando" && !novos) {
            const em = emMs, agora = Date.now();
            try {
              const ses = sessionsFor(dir, true).filter((s) => s.score >= 1000 && s.updated >= em - 3000 && !s.archived);
              abandonado = ses.length ? agora - Math.max(...ses.map((s) => s.updated)) > 120000 : agora - em > 60000;
            } catch {}
          }
          return send(res, 200, { arquivos, pedido: board.pedido || null, abandonado, novos });
        }
        if (acao === "lixeira" && req.method === "GET") return send(res, 200, { junto: vaiJuntoNaLixeira(dir) }); // para o aviso antes de apagar
        if (acao === "lixeira" && req.method === "POST") {
          if (!dentroDasRaizesDesign(dir) || (CONFIG.rootsDesign || []).some((r) => mesmo(rootPath(r), dir))) return send(res, 403, { erro: "só pastas de projeto dentro das pastas do board" });
          if (pastaProtegida(dir)) return send(res, 403, { erro: pastaProtegida(dir) });
          if (!(await paraLixeira(dir, "design"))) return send(res, 500, { erro: "não consegui mover para a lixeira" });
          CONFIG.avulsosDesign = (CONFIG.avulsosDesign || []).filter((a) => !mesmo(a, dir)); salvarConfig(); scanDesignCache.t = 0;
          return send(res, 200, { ok: true });
        }
      }
      // Pastas de design (raízes): listar, adicionar, remover.
      if (seg[2] === "pastas") {
        if (req.method === "GET") {
          const lista = scanDesign(false);
          return send(res, 200, (CONFIG.rootsDesign || []).map((r, i) => {
            let subs = []; try { subs = fs.readdirSync(rootPath(r), { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith(".") && !(CONFIG.ignore || []).includes(e.name)).map((e) => e.name).sort((a, b) => a.localeCompare(b, "pt")); } catch {}
            const p = rootPath(r).replace(/\\/g, "/").toLowerCase();
            return { i, label: rootLabel(r), path: rootPath(r), existe: fs.existsSync(rootPath(r)), subs, projetos: lista.filter((x) => x.dir.replace(/\\/g, "/").toLowerCase().startsWith(p + "/")).length };
          }));
        }
        if (req.method === "POST") {
          const b = await readBody(req), p = String(b.path || "").trim().replace(/\\/g, "/").replace(/\/+$/, "");
          let st; try { st = fs.statSync(p); } catch { return send(res, 400, { erro: "pasta não encontrada" }); }
          if (!st.isDirectory()) return send(res, 400, { erro: "isso não é uma pasta" });
          if ((CONFIG.rootsDesign || []).some((r) => path.resolve(rootPath(r)).toLowerCase() === path.resolve(p).toLowerCase())) return send(res, 409, { erro: "essa pasta já está na lista" });
          CONFIG.rootsDesign = [...(CONFIG.rootsDesign || []), { label: String(b.label || "").trim() || path.basename(p), path: p }];
          salvarConfig(); scanDesignCache.t = 0;
          return send(res, 200, { ok: true });
        }
        if (req.method === "DELETE" && seg[3] != null) {
          CONFIG.rootsDesign = (CONFIG.rootsDesign || []).filter((_, i) => i !== +seg[3]);
          salvarConfig(); scanDesignCache.t = 0;
          return send(res, 200, { ok: true });
        }
      }
    }

    if (seg[0] === "api" && seg[1] === "montagem") {
      if (seg[2] === "raizes") return send(res, 200, CONFIG.roots.map((r, i) => ({ i, label: rootLabel(r), path: rootPath(r) })));
      if (seg[2] === "receitas") {
        const list = readJson(RECEITAS_FILE, []);
        if (req.method === "GET") return send(res, 200, list);
        if (req.method === "POST") {
          const b = await readBody(req);
          if (!String(b.nome || "").trim()) return send(res, 400, { erro: "dê um nome para a receita" });
          const item = { id: "r" + Date.now().toString(36), nome: String(b.nome).trim(), descricao: String(b.descricao || ""), etapas: b.etapas || {}, ...(b.trilho === "animacao" ? { trilho: "animacao" } : {}), criada: new Date().toISOString() };
          list.push(item); fs.writeFileSync(RECEITAS_FILE, JSON.stringify(list, null, 2), "utf8");
          return send(res, 200, item);
        }
        if (req.method === "DELETE" && seg[3]) { fs.writeFileSync(RECEITAS_FILE, JSON.stringify(list.filter((r) => r.id !== seg[3]), null, 2), "utf8"); return send(res, 200, { ok: true }); }
      }
      // roteiro criado com o Claude (pedido "EditClau Roteiro"): o Claude grava Roteiro/Roteiro.md na pasta do projeto e a tela do
      // Briefing confere aqui (sem o Claude mexer no MONTAGEM.json, que a tela regrava inteiro). Devolve só se o arquivo existe e seu tamanho.
      if (seg[2] === "roteiro" && req.method === "GET") {
        const rdir = u.searchParams.get("dir") || "";
        if (!dentroDasRaizes(rdir) || !fs.existsSync(rdir)) return send(res, 403, { erro: "pasta fora das raízes do EditClau" });
        const arq = path.join(rdir, "Roteiro", "Roteiro.md");
        try { const st = fs.statSync(arq); return send(res, 200, { existe: st.isFile() && st.size > 0, arquivo: arq, mtime: Math.round(st.mtimeMs), tamanho: st.size }); }
        catch { return send(res, 200, { existe: false, arquivo: arq, mtime: 0, tamanho: 0 }); }
      }
      // material bruto da pasta (vídeos e imagens) para as miniaturas do Briefing; os arquivos saem por /api/projects/:id/media
      if (seg[2] === "material" && req.method === "GET") {
        const mdir = u.searchParams.get("dir") || "";
        if (!dentroDasRaizes(mdir) || !fs.existsSync(mdir)) return send(res, 403, { erro: "pasta fora das raízes do EditClau" });
        const itens = []; let total = 0;
        const walk = (d, depth) => {
          if (depth > 4) return;
          let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
          for (const e of ents.sort((a, b) => a.name.localeCompare(b.name, "pt", { numeric: true }))) {
            if (e.name.startsWith(".") || /^(node_modules|renders|storyboard|revisao-midia|backups)$/i.test(e.name)) continue;
            const full = path.join(d, e.name), rel = path.relative(mdir, full).replace(/\\/g, "/");
            if (e.isDirectory()) { if (/^assets\/previa$/i.test(rel)) continue; walk(full, depth + 1); continue; }
            const ext = path.extname(e.name).toLowerCase(), tipo = EXT_VIDEO.has(ext) ? "video" : EXT_IMAGEM.has(ext) ? "imagem" : null;
            if (!tipo) continue;
            total++;
            if (itens.length < 48) itens.push({ rel, nome: e.name, tipo, pasta: path.dirname(rel) === "." ? "" : path.dirname(rel).replace(/^\.\.\/?/, ""), web: tipo === "video" || /\.(jpe?g|png|webp|gif|svg)$/i.test(ext) });
          }
        };
        walk(casaDoProjeto(mdir), 0);
        return send(res, 200, { itens, total });
      }
      // toca uma trilha de fora do projeto, só se ela estiver listada no MONTAGEM.json deste projeto (etapa Áudio)
      if (seg[2] === "trilha" && req.method === "GET") {
        const tdir = u.searchParams.get("dir") || "", tf = u.searchParams.get("f") || "";
        if (!dentroDasRaizes(tdir)) return send(res, 403, { erro: "pasta fora das raízes do EditClau" });
        const mj = readJson(path.join(tdir, MONTAGEM_FILE), null), norm = (x) => path.resolve(String(x)).toLowerCase();
        const ok = (mj?.etapas?.audio?.itens || []).some((i) => i.externa && i.f && norm(i.f) === norm(tf));
        if (!ok || !/\.(mp3|wav|m4a|aac|ogg|flac|aif|aiff)$/i.test(tf) || !fs.existsSync(tf)) return send(res, 404, { erro: "trilha não encontrada" });
        return streamFile(req, res, tf);
      }
      // etapa "Cortar silêncios": mede o bruto, gera o clipe limpo em assets/cortes/ e registra o mapa no MONTAGEM.json
      if (seg[2] === "silencios") {
        const b = req.method === "POST" ? await readBody(req) : {};
        const sdir = b.dir || u.searchParams.get("dir") || "";
        if (!dentroDasRaizes(sdir)) return send(res, 403, { erro: "pasta fora das raízes do EditClau" });
        // só arquivos dentro da pasta do projeto, ou vídeos brutos de fora dele que o editor adicionou (guardados em brutosExtras no MONTAGEM.json)
        const extrasDe = () => (readJson(mf, {}).brutosExtras || []).map(String);
        const arq = (r) => { r = String(r || ""); if (path.isAbsolute(r)) return extrasDe().some((x) => path.isAbsolute(x) && mesmo(x, r)) ? path.resolve(r) : null; return noProjeto(sdir, r); };
        const mf = path.join(sdir, MONTAGEM_FILE);
        if (seg[3] === undefined && req.method === "GET") { // vídeos do bruto + o que já foi limpo
          const pasta = pastaBrutos(sdir);
          const lista = [], vistos = new Set();
          const somar = async (rel, f, extra) => {
            if (vistos.has(rel.toLowerCase()) || !VIDEO_EXT.includes(path.extname(f).toLowerCase()) || !fs.existsSync(f)) return;
            vistos.add(rel.toLowerCase());
            lista.push({ rel, nome: path.basename(f), dur: await duracaoDe(f), job: silJobs[sdir + "|" + rel] || null, extra });
          };
          // Decupagem: com cenas recortadas e origem "cenas" (padrão), quem aparece são as cenas, no lugar do bruto de onde saíram
          const mC = readJson(mf, {}), cenasUso = (mC.decupagem?.origem || "cenas") === "cenas" ? (mC.cenas || []) : [];
          if (mC.decupagem?.origem === "material") for (const x of mC.material || []) { await somar(x.arquivo, path.join(sdir, x.arquivo), false); const it = lista.find((y) => y.rel === x.arquivo); if (it) it.material = true; }
          for (const c of cenasUso) { await somar(c.arquivo, path.join(sdir, c.arquivo), false); const it = lista.find((x) => x.rel === c.arquivo); if (it) { it.cena = c.nome; it.deBruto = c.origem; } }
          const soMaterial = mC.decupagem?.origem === "material" && (mC.material || []).length > 0;
          const temCenas = (rel) => soMaterial || cenasUso.some((c) => String(c.origem).toLowerCase() === rel.toLowerCase());
          for (const nome of pasta ? fs.readdirSync(path.join(sdir, pasta)).sort() : []) if (!temCenas(pasta + "/" + nome)) await somar(pasta + "/" + nome, path.join(sdir, pasta, nome), false);
          const extras = extrasDe(); // brutos que o editor adicionou à mão (dentro do projeto ou em qualquer pasta do PC)
          for (const rel of extras) if (!temCenas(rel)) await somar(rel, path.isAbsolute(rel) ? rel : path.join(sdir, rel), true);
          const candidatos = lista.length ? [] : acharBrutosSoltos(sdir); // sem Bruto/: sugere os vídeos soltos que achar no projeto
          return send(res, 200, { pasta: pasta || null, videos: lista, silencios: readJson(mf, {}).silencios || [], extras, candidatos });
        }
        if (seg[3] === "brutos" && req.method === "POST") { // adiciona/tira vídeos brutos que não estão em Bruto/ (dentro do projeto ou em qualquer pasta do PC); o arquivo nunca é movido nem alterado
          const m = readJson(mf, null) || { versao: 1, status: "rascunho", briefing: {}, etapas: {} };
          let lista = (m.brutosExtras || []).map(String);
          const norm = (p) => (path.isAbsolute(p) ? path.resolve(p) : p).replace(/\\/g, "/");
          for (const p0 of Array.isArray(b.adicionar) ? b.adicionar : []) {
            const p = norm(String(p0 || "")), f = path.isAbsolute(p) ? p : noProjeto(sdir, p);
            if (!f || !fs.existsSync(f) || !VIDEO_EXT.includes(path.extname(f).toLowerCase())) return send(res, 400, { erro: "não é um vídeo (mp4, mov, webm ou m4v) que exista: " + p0 });
            if (!lista.some((x) => x.toLowerCase() === p.toLowerCase())) lista.push(p);
          }
          if (b.remover) lista = lista.filter((x) => x.toLowerCase() !== norm(String(b.remover)).toLowerCase());
          m.brutosExtras = lista; m.pasta = sdir; m.atualizado = new Date().toISOString();
          fs.writeFileSync(mf, JSON.stringify(m, null, 2), "utf8");
          return send(res, 200, { ok: true, extras: lista });
        }
        if (seg[3] === "analisar" && req.method === "POST") {
          const f = arq(b.arquivo);
          if (!f || !fs.existsSync(f)) return send(res, 404, { erro: "arquivo não encontrado" });
          try {
            const d = await proporCortes(f, { ruido: b.ruido, pausa: b.pausa, sobra: b.sobra, folga: b.folga });
            const tr = readJson(path.join(path.dirname(f), path.basename(f, path.extname(f)) + ".transcript.json"), null);
            d.palavras = Array.isArray(tr) ? tr.filter((w) => w && w.start != null && w.end != null).map((w) => ({ t: String(w.text || ""), s: +w.start, e: +w.end })) : [];
            d.hes = acharHesitacoes(d, d.palavras); // candidatos a "é…"/respiração: só propõe, o editor marca
            return send(res, 200, d);
          } catch (e) { return send(res, 500, { erro: e.message }); }
        }
        if (seg[3] === "aplicar" && req.method === "POST") {
          const f = arq(b.arquivo);
          if (!f || !fs.existsSync(f)) return send(res, 404, { erro: "arquivo não encontrado" });
          const cortes = (Array.isArray(b.cortes) ? b.cortes : []).map((c) => ({ ini: +c.ini, fim: +c.fim, fade: Math.min(500, Math.max(0, +c.fade || 0)), ...(+c.xfade > 0 ? { xfade: Math.min(300, +c.xfade) } : {}), ...(+c.jl ? { jl: Math.max(-0.5, Math.min(0.5, +c.jl)) } : {}) })).filter((c) => c.fim > c.ini && c.ini >= 0);
          if (!cortes.length) return send(res, 400, { erro: "nenhum corte para aplicar" });
          const chave = sdir + "|" + b.arquivo;
          if (silJobs[chave]?.estado === "rodando") return send(res, 409, { erro: "este arquivo já está sendo cortado" });
          // um clipe limpo por bruto: aplicar de novo SUBSTITUI o atual (e apaga versões antigas deste bruto), para não acumular cópias.
          // O nome é o do clipe atual, ou o que o editor digitar; só ganha sufixo se o nome já for de outro arquivo
          const mf0 = readJson(mf, null), mesmos = (mf0?.silencios || []).filter((x) => x.origem === b.arquivo), ultimo = mesmos[mesmos.length - 1];
          const slug = (t) => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 60);
          const base = slug(String(b.saida || "").trim() || (ultimo ? path.basename(ultimo.saida, path.extname(ultimo.saida)) : path.basename(f, path.extname(f)) + (/^assets[\\/]cenas[\\/]/i.test(String(b.arquivo)) ? "-limpo" : ""))) || "corte"; // cena: "-limpo" para a cópia leve não ter o mesmo nome da cópia leve da cena
          const pastaOut = path.join(sdir, "assets", "cortes"), meus = new Set(mesmos.map((x) => path.basename(x.saida).toLowerCase()));
          let nome = base + ".mp4";
          for (let k = 2; fs.existsSync(path.join(pastaOut, nome)) && !meus.has(nome.toLowerCase()); k++) nome = `${base}-${k}.mp4`;
          const tmpNome = ".novo-" + nome; // gerado ao lado; só troca o clipe atual quando termina bem
          const sem = (p) => p.replace(/\.[^.]+$/, ""), lado = [".cortes.json", ".transcript.json"];
          const job = (silJobs[chave] = { estado: "rodando", progresso: 0, saida: "assets/cortes/" + nome, inicio: Date.now(), substitui: mesmos.length > 0 });
          const transc = path.join(path.dirname(f), path.basename(f, path.extname(f)) + ".transcript.json");
          const limparTmp = () => [path.join(pastaOut, tmpNome), ...lado.map((x) => sem(path.join(pastaOut, tmpNome)) + x), path.join(pastaOut, tmpNome) + ".filtro.txt"].forEach((x) => fs.rmSync(x, { force: true }));
          aplicarCortes(f, cortes, path.join(pastaOut, tmpNome), { transcricao: transc, nomeSaida: nome, onProgresso: (p) => { job.progresso = p; } }).then(async (r) => {
            const fin = path.join(pastaOut, nome);
            try {
              for (const x of mesmos) { const o = arq(x.saida); if (o && sem(o).toLowerCase() !== sem(fin).toLowerCase() && /^assets[\\/]cortes[\\/]/i.test(x.saida)) [o, ...lado.map((y) => sem(o) + y)].forEach((y) => fs.rmSync(y, { force: true })); if (o) fs.rmSync(path.join(sdir, "assets", "previa", path.basename(x.saida)), { force: true }); } // versões antigas com outro nome (e a cópia leve delas)
              [fin, ...lado.map((x) => sem(fin) + x), path.join(sdir, "assets", "previa", nome)].forEach((x) => fs.rmSync(x, { force: true })); // a versão atual de mesmo nome (e a cópia leve dela: nunca fica cópia velha)
              fs.renameSync(path.join(pastaOut, tmpNome), fin);
              for (const x of lado) if (fs.existsSync(sem(path.join(pastaOut, tmpNome)) + x)) fs.renameSync(sem(path.join(pastaOut, tmpNome)) + x, sem(fin) + x);
            } catch (e) { limparTmp(); throw new Error("não deu para trocar o clipe atual (está aberto em outro programa?): " + e.message); }
            const m = readJson(mf, null) || { versao: 1, status: "rascunho", briefing: {}, etapas: {} };
            m.silencios = (m.silencios || []).filter((x) => x.origem !== b.arquivo && x.saida !== job.saida).concat([{ origem: b.arquivo, saida: job.saida, mapa: sem(job.saida) + ".cortes.json", transcricao: r.transcricao ? sem(job.saida) + ".transcript.json" : null, palavras: r.transcricao || 0,
              emendas: r.emendas || [], fades: r.fades || 0, fadeMs: r.fadeMs || 0, durOriginal: r.durOriginal, durNova: r.durNova, removido: r.removido, cortes: r.cortes, corIgual: r.corIgual, palavrasEmCorte: r.palavrasEmCorte || [], em: new Date().toISOString() }]);
            m.pasta = sdir; m.atualizado = new Date().toISOString();
            fs.writeFileSync(mf, JSON.stringify(m, null, 2), "utf8");
            // cópia leve para revisar (padrão ligado); se falhar, o clipe limpo fica valendo e o erro vai no relatório
            if (b.previa !== false) {
              job.fase = "previa"; job.progresso = 0;
              try { const pv = await criarPrevia(sdir, job.saida, (p) => { job.progresso = p; }, b.manterCor === true); const e = m.silencios.find((x) => x.saida === job.saida); e.previa = pv.rel; e.previaInfo = { tonemap: pv.r.tonemap, aviso: pv.r.avisoTonemap, fps: pv.r.fps, manterCor: !!pv.r.manterCor }; r.previa = pv.rel; r.previaAviso = pv.r.avisoTonemap; fs.writeFileSync(mf, JSON.stringify(m, null, 2), "utf8"); }
              catch (e) { r.previaErro = e.message; }
            }
            Object.assign(job, { estado: "pronto", progresso: 1, relatorio: r, silencios: m.silencios });
          }).catch((e) => { limparTmp(); Object.assign(job, { estado: "erro", erro: e.message }); });
          return send(res, 200, { ok: true, saida: job.saida });
        }
        // vídeo (com Range, para tocar e pular) e forma de onda do bruto ou do clipe limpo, para a minitimeline da etapa
        if (seg[3] === "miniatura") { // um quadro do vídeo (bruto da pasta, achado solto ou adicionado à mão)
          const f = arq(u.searchParams.get("f") || "");
          if (!f || !fs.existsSync(f) || !VIDEO_EXT.includes(path.extname(f).toLowerCase())) return send(res, 404, { erro: "arquivo não encontrado" });
          const jpg = await miniaturaDe(f);
          if (!jpg) return send(res, 404, { erro: "não deu para tirar um quadro" });
          res.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" });
          return res.end(fs.readFileSync(jpg));
        }
        if (seg[3] === "arquivo" || seg[3] === "onda") {
          const rel = u.searchParams.get("f") || "", f = arq(rel);
          if (!f || !fs.existsSync(f) || !VIDEO_EXT.includes(path.extname(f).toLowerCase())) return send(res, 404, { erro: "arquivo não encontrado" });
          if (seg[3] === "arquivo") return streamFile(req, res, f);
          return send(res, 200, { peaks: await waveform(f, Math.min(16000, Math.max(100, parseInt(u.searchParams.get("n"), 10) || 900))) });
        }
        // só a cópia leve de um clipe limpo que já existe (os gerados antes de haver cópia leve, ou se ela falhou)
        if (seg[3] === "previa" && req.method === "POST") {
          const rel = String(b.saida || ""), m0 = readJson(mf, null), ent = (m0?.silencios || []).find((x) => x.saida === rel), f = arq(rel);
          if (!ent || !f || !fs.existsSync(f)) return send(res, 404, { erro: "clipe limpo não encontrado" });
          const chave = sdir + "|" + ent.origem;
          if (silJobs[chave]?.estado === "rodando") return send(res, 409, { erro: "este arquivo já está em processamento" });
          const job = (silJobs[chave] = { estado: "rodando", fase: "previa", progresso: 0, saida: rel, inicio: Date.now() });
          criarPrevia(sdir, rel, (p) => { job.progresso = p; }, b.manterCor === true).then((pv) => {
            const m = readJson(mf, null) || m0, e = m.silencios.find((x) => x.saida === rel);
            if (e) { e.previa = pv.rel; e.previaInfo = { tonemap: pv.r.tonemap, aviso: pv.r.avisoTonemap, fps: pv.r.fps, manterCor: !!pv.r.manterCor }; }
            m.atualizado = new Date().toISOString(); fs.writeFileSync(mf, JSON.stringify(m, null, 2), "utf8");
            Object.assign(job, { estado: "pronto", progresso: 1, relatorio: { soPrevia: true, previa: pv.rel, previaAviso: pv.r.avisoTonemap }, silencios: m.silencios });
          }).catch((e) => Object.assign(job, { estado: "erro", erro: e.message }));
          return send(res, 200, { ok: true });
        }
        if (seg[3] === "status") return send(res, 200, silJobs[sdir + "|" + (u.searchParams.get("arquivo") || "")] || { estado: "nenhum" });
        if (seg[3] === "desfazer" && req.method === "POST") { // apaga só o clipe limpo e o que veio com ele; o bruto nunca é tocado
          const rel = String(b.saida || ""), f = arq(rel);
          if (!f || !/^assets[\\/]cortes[\\/]/i.test(rel)) return send(res, 403, { erro: "arquivo inválido" });
          const sem = f.replace(/\.[^.]+$/, "");
          [f, sem + ".cortes.json", sem + ".transcript.json", path.join(sdir, "assets", "previa", path.basename(f))].forEach((x) => fs.rmSync(x, { force: true })); // inclui a cópia leve
          const m = readJson(mf, null);
          if (m) { m.silencios = (m.silencios || []).filter((x) => x.saida !== rel); m.atualizado = new Date().toISOString(); fs.writeFileSync(mf, JSON.stringify(m, null, 2), "utf8"); }
          return send(res, 200, { ok: true, silencios: m?.silencios || [] });
        }
        return send(res, 404, { erro: "rota não encontrada" });
      }
      // Decupagem › Recortar cenas (regras/montagem.md "Decupagem"): o primeiro corte. Cada cena vira um arquivo em assets/cenas/
      // (sem recodificar por padrão, com o áudio do bruto), registrada em cenas[] no MONTAGEM.json. decupagem{} guarda a escolha de
      // origem (cenas | brutos), se a decupagem foi pulada e o que voltou do upscale. Só estas rotas escrevem cenas e decupagem.
      if (seg[2] === "cenas") {
        const b = req.method === "POST" ? await readBody(req) : {};
        const cdir = b.dir || u.searchParams.get("dir") || "";
        if (!dentroDasRaizes(cdir)) return send(res, 403, { erro: "pasta fora das raízes do EditClau" });
        const mf = path.join(cdir, MONTAGEM_FILE);
        const extrasDe = () => (readJson(mf, {}).brutosExtras || []).map(String);
        const arq = (r) => { r = String(r || ""); if (path.isAbsolute(r)) return extrasDe().some((x) => path.isAbsolute(x) && mesmo(x, r)) ? path.resolve(r) : null; return noProjeto(cdir, r); };
        const lerM = () => readJson(mf, null) || { versao: 1, status: "rascunho", briefing: {}, etapas: {} };
        const gravarM = (m) => { m.pasta = cdir; m.atualizado = new Date().toISOString(); fs.writeFileSync(mf, JSON.stringify(m, null, 2), "utf8"); };
        const slug = (t) => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 50);
        const PASTA_UP = path.join(cdir, "Decupagem", "Para upscale"), PASTA_VOLTA = path.join(cdir, "Decupagem", "Upscale");
        // o arquivo "atual" de uma cena: o clipe sem silêncios feito a partir dela, se houver; senão a própria cena
        const atualDe = (m, c) => (m.silencios || []).find((x) => x.origem === c.arquivo)?.saida || c.arquivo;
        // foto dos cortes de hoje, cena a cena, em tempo do bruto (18/12/2026): [início, fim, onde começa no clipe que o editor vê].
        // A do envio (antes) com a do fim do pedido (depois) diz o que cada rodada tirou e devolveu, e onde.
        const fotoCortes = (m) => {
          const out = {}, r3 = (v) => +(+v).toFixed(3);
          for (const c of m.cenas || []) {
            const base = +(c.kf ?? c.ini) || 0, sil = (m.silencios || []).find((x) => x.origem === c.arquivo);
            const mapa = sil?.mapa ? readJson(path.join(cdir, sil.mapa), null) : null;
            const partes = mapa?.mantidos?.length ? mapa.mantidos.map((t) => [r3(base + t.ini), r3(base + t.fim), r3(t.novoIni)]) : [[r3(base), r3(base + (+c.dur || c.fim - base)), 0]];
            out[c.arquivo] = { bruto: c.origem, nome: c.nome, ini: c.ini, fim: c.fim, partes };
          }
          return out;
        };
        // cópia leve do material de vídeo: H.264 com o mesmo nome; com transparência, WebM VP9 com alfa (o WebM com alfa já toca: fica sem)
        const leveDoMaterial = (x) => {
          if ((x.tipo || "video") !== "video" || (x.alpha && /\.webm$/i.test(x.arquivo))) return null;
          // cópias leves do mesmo arquivo em fila: trocar o material rápido não deixa duas gerando no mesmo lugar
          const chave = cdir + "|" + x.arquivo, ant = matJobs[chave]?.p, job = (matJobs[chave] = { estado: "rodando", progresso: 0 });
          const em = x.em, prog = (p) => { job.progresso = p; };
          job.p = (ant || Promise.resolve()).catch(() => {}).then(() => (x.alpha ? criarPreviaAlfa(cdir, x.arquivo, prog) : criarPrevia(cdir, x.arquivo, prog, false))).then((pv) => {
            const mm = lerM(), e = (mm.material || []).find((y) => y.arquivo === x.arquivo && y.em === em);
            if (e) { e.previa = pv.rel; gravarM(mm); } else if (!(mm.material || []).some((y) => y.arquivo === x.arquivo)) fs.rmSync(path.join(cdir, pv.rel), { force: true }); // material já saiu: a cópia leve também
            Object.assign(job, { estado: "pronto", progresso: 1 });
          }).catch((e) => Object.assign(job, { estado: "erro", erro: e.message }));
          return job.p;
        };
        const leveDe = (rel, x) => [path.join(cdir, "assets", "previa", path.basename(rel)), ...(/^assets[\\/]previa[\\/][^\\/]+$/i.test(x?.previa || "") ? [path.join(cdir, x.previa)] : [])];
        // material trazido antes da correção do alfa (16/12/2026): refaz o "alpha: false" errado e gera a cópia leve com transparência
        // que faltou. Uma vez por arquivo e por sessão do servidor, em fila, sem segurar a resposta; cópia .webm que já existe é aproveitada
        const conferirMaterial = (m) => {
          for (const x0 of m.material || []) {
            if ((x0.tipo || "video") !== "video" || !/^assets[\\/]material[\\/]/i.test(x0.arquivo)) continue;
            const f = arq(x0.arquivo); let st; try { st = fs.statSync(f); } catch { continue; }
            const k = [f.toLowerCase(), Math.round(st.mtimeMs), st.size].join("|");
            if (matVistos.has(k) || matJobs[cdir + "|" + x0.arquivo]?.estado === "rodando") continue;
            matVistos.add(k);
            matFila = matFila.then(async () => {
              if (!x0.alpha) { const inf = await infoVideo(f); if (!inf.alpha || !(await alfaReal(f, inf.dur, { codec: inf.codec, semLeitura: false }))) return; }
              await matJobs[cdir + "|" + x0.arquivo]?.p;
              const mm = lerM(), e = (mm.material || []).find((y) => y.arquivo === x0.arquivo && y.em === x0.em); if (!e) return;
              const antes = JSON.stringify(e);
              e.alpha = true;
              const pronta = "assets/previa/" + path.basename(e.arquivo, path.extname(e.arquivo)) + ".webm";
              const temLeve = /\.webm$/i.test(e.arquivo) || (/\.webm$/i.test(e.previa || "") && fs.existsSync(path.join(cdir, e.previa)));
              if (!temLeve && fs.existsSync(path.join(cdir, pronta))) e.previa = pronta;
              if (JSON.stringify(e) !== antes) gravarM(mm);
              if (!temLeve && e.previa !== pronta) await leveDoMaterial(e);
            }).catch(() => {});
          }
        };
        const apagarCena = (c) => { const f = arq(c.arquivo); if (!f || !/^assets[\\/]cenas[\\/]/i.test(c.arquivo)) return; [f, f.replace(/\.[^.]+$/, ".transcript.json"), path.join(cdir, "assets", "previa", path.basename(c.arquivo))].forEach((x) => fs.rmSync(x, { force: true })); };
        if (seg[3] === undefined && req.method === "GET") {
          const m = lerM(), pasta = pastaBrutos(cdir);
          conferirMaterial(m);
          const brutos = [], vistos = new Set();
          const somar = async (rel, f, extra) => { if (vistos.has(rel.toLowerCase()) || !VIDEO_EXT.includes(path.extname(f).toLowerCase()) || !fs.existsSync(f)) return; vistos.add(rel.toLowerCase()); brutos.push({ rel, nome: path.basename(f), dur: await duracaoDe(f), extra, job: cenJobs[cdir + "|" + rel] || null }); };
          for (const nome of pasta ? fs.readdirSync(path.join(cdir, pasta)).sort() : []) await somar(pasta + "/" + nome, path.join(cdir, pasta, nome), false);
          for (const rel of extrasDe()) await somar(rel, path.isAbsolute(rel) ? rel : path.join(cdir, rel), true);
          if (!pasta) for (const rel of acharBrutosSoltos(cdir)) { await somar(rel, path.join(cdir, rel), false); const it = brutos.find((x) => x.rel === rel); if (it && !it.extra) it.solto = true; }
          const cenas = (m.cenas || []).map((c) => ({ ...c, atual: atualDe(m, c), existe: !!arq(c.arquivo) && fs.existsSync(arq(c.arquivo)) }));
          let voltas = []; try { voltas = fs.readdirSync(PASTA_VOLTA).filter((n) => VIDEO_EXT.includes(path.extname(n).toLowerCase())); } catch {}
          const hoje = fotoCortes(m);
          { const p = m.pedidoDecupagem; if (p?.status === "pronto" && p.antes && !p.depois) { p.depois = hoje; gravarM(m); } } // o "depois" fica guardado assim que o Claude termina
          return send(res, 200, { pasta: pasta || null, brutos, cenas, decupagem: m.decupagem || {}, pedidoDecupagem: m.pedidoDecupagem || null, cortesHoje: hoje, material: (m.material || []).map((x) => ({ ...x, job: matJobs[cdir + "|" + x.arquivo] || null })), materialObs: m.materialObs || "", pedidoMaterial: m.pedidoMaterial || null, montada: m.status === "montada", voz: m.voz || [], pedidoVoz: m.pedidoVoz || null, silencios: m.silencios || [], paraUpscale: fs.existsSync(PASTA_UP), voltas });
        }
        // material trazido, para ver na Decupagem (miniatura, tocar, mostrar na pasta): só o que está na lista do MONTAGEM.json
        if (seg[3] === "material-ver") {
          const rel = String((req.method === "POST" ? b.f : u.searchParams.get("f")) || ""), x = (lerM().material || []).find((y) => y.arquivo === rel);
          const f = x && arq(x.arquivo);
          if (!f || !fs.existsSync(f)) return send(res, 404, { erro: "Este arquivo não está mais na pasta do projeto." });
          if (req.method === "POST") { explorador.abrir(req, res, f, true); return send(res, 200, { ok: true }); }
          const leve = u.searchParams.get("leve") === "1" && x.previa && arq(x.previa);
          res.setHeader("X-Content-Type-Options", "nosniff");
          if (/\.svg$/i.test(f)) res.setHeader("Content-Security-Policy", "sandbox");
          return streamFile(req, res, leve && fs.existsSync(leve) ? leve : f);
        }
        if (seg[3] === "propor" && req.method === "POST") {
          const f = arq(b.arquivo);
          if (!f || !fs.existsSync(f)) return send(res, 404, { erro: "arquivo não encontrado" });
          try { return send(res, 200, await proporCenas(f, { pausa: b.pausa, ruido: b.ruido, limiarCena: b.limiarCena })); } catch (e) { return send(res, 500, { erro: e.message }); }
        }
        if (seg[3] === "status") return send(res, 200, cenJobs[cdir + "|" + (u.searchParams.get("arquivo") || "")] || { estado: "nenhum" });
        if (seg[3] === "gerar" && req.method === "POST") { // gera (ou refaz) as cenas de UM bruto
          const f = arq(b.arquivo), modo = b.modo === "exato" ? "exato" : "copia";
          if (!f || !fs.existsSync(f)) return send(res, 404, { erro: "arquivo não encontrado" });
          const lista = (Array.isArray(b.cenas) ? b.cenas : []).map((c) => ({ ini: Math.max(0, +c.ini), fim: +c.fim, nome: String(c.nome || "").trim().slice(0, 60), motivo: String(c.motivo || "").trim().slice(0, 400), ...(c.ordem != null && !isNaN(+c.ordem) ? { ordem: +c.ordem } : {}) })).filter((c) => c.fim - c.ini >= 0.2).sort((x, y) => x.ini - y.ini);
          if (!lista.length) return send(res, 400, { erro: "marque pelo menos uma cena (entrada antes da saída)" });
          const chave = cdir + "|" + b.arquivo;
          if (cenJobs[chave]?.estado === "rodando") return send(res, 409, { erro: "as cenas deste bruto já estão sendo geradas" });
          const m0 = lerM(), velhas = (m0.cenas || []).filter((c) => c.origem === b.arquivo);
          // refazer apaga as cenas antigas deste bruto e o que foi feito a partir delas (clipe sem silêncios), para não ficar nada solto
          const derivados = (m0.silencios || []).filter((x) => velhas.some((c) => c.arquivo === x.origem));
          if (derivados.length && b.confirmar !== true) return send(res, 409, { erro: "refazer", derivados: derivados.map((x) => x.saida) });
          const job = (cenJobs[chave] = { estado: "rodando", progresso: 0, inicio: Date.now(), total: lista.length, feitas: 0 });
          (async () => {
            const pastaOut = path.join(cdir, "assets", "cenas"), base = slug(path.basename(f, path.extname(f))) || "bruto";
            const outras = (m0.cenas || []).filter((c) => c.origem !== b.arquivo);
            const usados = new Set(outras.map((c) => path.basename(c.arquivo).toLowerCase()));
            const tmpDir = path.join(pastaOut, ".novo-" + base); fs.rmSync(tmpDir, { recursive: true, force: true }); fs.mkdirSync(tmpDir, { recursive: true });
            const transcBruto = f.replace(/\.[^.]+$/, ".transcript.json"), novas = [];
            try {
              for (let i = 0; i < lista.length; i++) {
                const c = lista[i], n = String(i + 1).padStart(2, "0");
                let nome = `${base}-cena-${n}${c.nome ? "-" + slug(c.nome) : ""}`;
                for (let k = 2; usados.has((nome + ".mp4").toLowerCase()) || usados.has((nome + ".mov").toLowerCase()); k++) nome = `${base}-cena-${n}-${k}`;
                const ext = modo === "exato" ? ".mov" : (path.extname(f).toLowerCase() === ".mov" ? ".mov" : ".mp4");
                job.fase = `cena ${i + 1} de ${lista.length}`;
                const r = await gerarCena(f, c.ini, c.fim, path.join(tmpDir, nome + ext), { modo });
                novas.push({ nome: c.nome || `Cena ${n}`, ...(c.motivo ? { motivo: c.motivo } : {}), ...(c.ordem != null ? { ordem: c.ordem } : {}), ini: +c.ini.toFixed(3), fim: +c.fim.toFixed(3), kf: +r.kf.toFixed(6), entrada: r.entrada, dur: +r.dur.toFixed(3), modo: r.recodificado ? "exato" : "copia", arqTmp: r.arquivo, semAudio: !!r.semAudio });
                job.feitas = i + 1; job.progresso = (i + 1) / lista.length * (b.previa === false ? 1 : 0.5);
              }
              // troca: só agora apaga as antigas e põe as novas no lugar
              for (const x of derivados) { const o = arq(x.saida); if (o && /^assets[\\/]cortes[\\/]/i.test(x.saida)) [o, o.replace(/\.[^.]+$/, ".cortes.json"), o.replace(/\.[^.]+$/, ".transcript.json"), path.join(cdir, "assets", "previa", path.basename(x.saida))].forEach((y) => fs.rmSync(y, { force: true })); }
              velhas.forEach(apagarCena);
              for (const c of novas) {
                const fin = path.join(pastaOut, path.basename(c.arqTmp)); fs.rmSync(fin, { force: true }); fs.renameSync(c.arqTmp, fin);
                c.arquivo = "assets/cenas/" + path.basename(fin); delete c.arqTmp;
                c.transcricao = fs.existsSync(transcBruto) && transcricaoDaCena(transcBruto, c.kf, c.fim, fin.replace(/\.[^.]+$/, ".transcript.json")) ? c.arquivo.replace(/\.[^.]+$/, ".transcript.json") : null;
              }
            } finally { fs.rmSync(tmpDir, { recursive: true, force: true }); }
            const m = lerM(); // relê: outra rota pode ter gravado no meio
            m.cenas = (m.cenas || []).filter((c) => c.origem !== b.arquivo).concat(novas.map((c, i) => ({ id: slug(b.arquivo) + "-" + (i + 1), origem: b.arquivo, ...c, em: new Date().toISOString() })));
            m.silencios = (m.silencios || []).filter((x) => !derivados.some((d) => d.saida === x.saida));
            m.decupagem = { ...(m.decupagem || {}), origem: m.decupagem?.origem || "cenas", pulada: false };
            gravarM(m);
            if (b.previa !== false) { // cópia leve de cada cena, para revisar (mesmo nome em assets/previa/, sempre .mp4)
              for (let i = 0; i < novas.length; i++) {
                job.fase = `cópia leve ${i + 1} de ${novas.length}`;
                try { const rel = m.cenas.find((c) => c.origem === b.arquivo && c.ini === novas[i].ini).arquivo, pv = await criarPrevia(cdir, rel, () => {}, b.manterCor === true);
                  const mm = lerM(), e = (mm.cenas || []).find((c) => c.arquivo === rel); if (e) { e.previa = pv.rel; gravarM(mm); }
                } catch (e) { job.previaErro = e.message; }
                job.progresso = 0.5 + (i + 1) / novas.length * 0.5;
              }
            }
            Object.assign(job, { estado: "pronto", progresso: 1, cenas: lerM().cenas });
          })().catch((e) => Object.assign(job, { estado: "erro", erro: e.message }));
          return send(res, 200, { ok: true });
        }
        if (seg[3] === "desfazer" && req.method === "POST") { // apaga as cenas de um bruto (o bruto nunca é tocado)
          const m = lerM(), velhas = (m.cenas || []).filter((c) => c.origem === b.arquivo);
          if ((m.silencios || []).some((x) => velhas.some((c) => c.arquivo === x.origem))) return send(res, 409, { erro: "há clipes sem silêncios feitos destas cenas: desfaça-os antes, na ferramenta Cortar silêncios" });
          velhas.forEach(apagarCena);
          m.cenas = (m.cenas || []).filter((c) => c.origem !== b.arquivo); gravarM(m);
          return send(res, 200, { ok: true, cenas: m.cenas });
        }
        if (seg[3] === "pedido" && req.method === "POST") { // pedido de decupagem automática (o Claude faz: regras/decupagem.md)
          const m = lerM();
          if (b.cancelar) { if (m.pedidoDecupagem) { m.pedidoDecupagem.status = "cancelado"; m.pedidoDecupagem.fim = new Date().toISOString(); } gravarM(m); return send(res, 200, { ok: true, pedidoDecupagem: m.pedidoDecupagem || null }); }
          const brutos = (Array.isArray(b.brutos) ? b.brutos : []).map(String).filter((r) => { const f = arq(r); return f && fs.existsSync(f); });
          if (!brutos.length) return send(res, 400, { erro: "marque pelo menos um vídeo" });
          const t = { cenas: b.cenas !== false, silencios: b.silencios !== false };
          if (!t.cenas && !t.silencios) return send(res, 400, { erro: "marque pelo menos uma tarefa" });
          { const pastaB = pastaBrutos(cdir), ex = (m.brutosExtras || []).map(String);
            for (const r of brutos) if (!path.isAbsolute(r) && !(pastaB && r.toLowerCase().startsWith(pastaB.toLowerCase() + "/")) && !ex.some((x) => x.toLowerCase() === r.toLowerCase())) ex.push(r);
            m.brutosExtras = ex; }
          // os comentários das rodadas que o Claude já fez seguem junto do pedido novo: a tela os mostra como feitos (16/12/2026)
          const ant = m.pedidoDecupagem, rodadas = [...(ant?.rodadas || [])];
          if (ant?.status === "pronto" && (ant.comentarios?.length || (ant.refazer && ant.obs))) rodadas.push({ em: ant.em, fim: ant.fim || null, comentarios: ant.comentarios || [], obs: ant.refazer ? ant.obs || "" : "", ...(ant.antes ? { antes: ant.antes, depois: ant.depois || fotoCortes(m) } : {}) });
          m.pedidoDecupagem = { status: "aguardando", em: new Date().toISOString(), brutos, tarefas: t,
            obs: String(b.obs || "").slice(0, 4000), refazer: b.refazer === true, roteiro: !!(m.briefing?.roteiro || m.briefing?.roteiroArquivo) };
          if (rodadas.length) m.pedidoDecupagem.rodadas = rodadas.slice(-12);
          if (b.refazer === true) m.pedidoDecupagem.antes = fotoCortes(m);
          { // comentários por cena, cada um com o ponto exato (11/12/2026): regras/decupagem.md, seção "Comentários por cena"
            const num = (x) => (x == null || x === "" || !Number.isFinite(+x) ? null : +(+x).toFixed(3));
            const coms = (Array.isArray(b.comentarios) ? b.comentarios : []).slice(0, 200).map((x) => ({
              cena: String(x?.cena || "").slice(0, 300), nome: String(x?.nome || "").slice(0, 200), clipe: String(x?.clipe || "").slice(0, 300), semSilencios: !!x?.semSilencios,
              bruto: String(x?.bruto || "").slice(0, 300), cenaIni: num(x?.cenaIni), cenaFim: num(x?.cenaFim), t: num(x?.t), texto: String(x?.texto || "").trim().slice(0, 1500) })).filter((x) => x.texto);
            if (coms.length) m.pedidoDecupagem.comentarios = coms; }
          m.decupagem = { ...(m.decupagem || {}), pulada: false, origem: m.decupagem?.origem || "cenas" };
          gravarM(m); return send(res, 200, { ok: true, pedidoDecupagem: m.pedidoDecupagem });
        }
        if (seg[3] === "config" && req.method === "POST") { // origem das próximas ferramentas (cenas | brutos) e pular a decupagem
          const m = lerM(); m.decupagem = { ...(m.decupagem || {}) };
          if (["cenas", "brutos", "material"].includes(b.origem)) m.decupagem.origem = b.origem;
          if (typeof b.pulada === "boolean") m.decupagem.pulada = b.pulada;
          gravarM(m); return send(res, 200, { ok: true, decupagem: m.decupagem });
        }
        // 13/11/2026: escolher quais cenas vão no "Levar para…" (cenas[].levar = false fica de fora; não mexe na montagem)
        if (seg[3] === "levar-marcar" && req.method === "POST") {
          const m = lerM(), c = (m.cenas || []).find((x) => x.arquivo === b.arquivo);
          if (!c) return send(res, 404, { erro: "cena não encontrada" });
          if (b.levar === false) c.levar = false; else delete c.levar;
          gravarM(m); return send(res, 200, { ok: true, levar: c.levar !== false });
        }
        if (seg[3] === "exportar" && req.method === "POST") { // manda o arquivo atual de cada cena para Decupagem/Para upscale (hardlink; cópia se não der)
          const m = lerM(), cenas = m.cenas || [];
          if (!cenas.length) return send(res, 400, { erro: "ainda não há cenas geradas" });
          fs.mkdirSync(PASTA_UP, { recursive: true }); fs.mkdirSync(PASTA_VOLTA, { recursive: true });
          const nomes = [];
          for (const c of cenas) {
            const rel = atualDe(m, c), f = arq(rel); if (!f || !fs.existsSync(f)) continue;
            const alvo = path.join(PASTA_UP, path.basename(f)); fs.rmSync(alvo, { force: true });
            try { fs.linkSync(f, alvo); } catch { fs.copyFileSync(f, alvo); }
            nomes.push(path.basename(f));
          }
          for (const n of fs.readdirSync(PASTA_UP)) if (!nomes.includes(n)) fs.rmSync(path.join(PASTA_UP, n), { force: true }); // sobras de uma exportação anterior
          fs.writeFileSync(path.join(cdir, "Decupagem", "LEIA-ME.md"), `# Decupagem — upscale\n\n1. Faça o upscale dos arquivos de \`Para upscale/\` (${nomes.length}) no CapCut.\n2. Exporte cada um para \`Upscale/\` com o **mesmo nome** do arquivo de origem (pode mudar só a extensão), **mesmo fps** e **sem cortar nada** (a duração precisa ser a mesma).\n3. No EditClau, Montagem › Decupagem › Recortar cenas, clique em **Conferir upscale**. O EditClau liga cada arquivo à cena dele; a montagem e a exportação passam a usar o upscale.\n`, "utf8");
          if (b.abrir !== false) explorador.abrir(req, res, PASTA_UP);
          return send(res, 200, { ok: true, pasta: PASTA_UP, arquivos: nomes });
        }
        // Ida e volta (09/11/2026): "Levar para…" entrega o material em arquivos normais (Premiere com XML da sequência; CapCut numerado)
        // e "Trazer material" registra o que voltou de outro programa como material novo, sem exigir mesmo nome nem mesma duração.
        if (seg[3] === "levar" && req.method === "POST") {
          const m = lerM(), editor = b.editor === "capcut" ? "capcut" : "premiere";
          const vozDe = (rel) => (m.voz || []).find((x) => x.origem === rel && x.usada)?.saida;
          // o que levar: as cenas (na ordem: campo ordem, senão a do registro); sem cenas, os clipes sem silêncios
          const todas = m.cenas || [];
          if (todas.length && todas.every((c) => c.levar === false)) return send(res, 400, { erro: "nenhuma cena marcada para levar: marque pelo menos uma" });
          const cenas = todas.map((c, i) => ({ c, i })).filter(({ c }) => c.levar !== false).sort((x, y) => (x.c.ordem ?? x.i) - (y.c.ordem ?? y.i)).map(({ c }) => ({ rel: atualDe(m, c), nome: c.nome }));
          const lista = cenas.length ? cenas : (m.silencios || []).map((x) => ({ rel: x.saida, nome: path.basename(x.saida).replace(/\.[^.]+$/, "") }));
          if (!lista.length) return send(res, 400, { erro: "ainda não há cenas nem clipes sem silêncios para levar" });
          const pasta = path.join(cdir, "Decupagem", editor === "capcut" ? "Para o CapCut" : "Para o Premiere");
          fs.mkdirSync(pasta, { recursive: true });
          for (const n of fs.readdirSync(pasta)) fs.rmSync(path.join(pasta, n), { recursive: true, force: true }); // a pasta é só desta entrega
          const itens = [], limpaN = (t) => String(t).replace(/[\\/:*?"<>|]+/g, "-").trim().slice(0, 60);
          lista.forEach((x, k) => {
            const f = arq(x.rel); if (!f || !fs.existsSync(f)) return;
            const n = String(k + 1).padStart(2, "0"), alvo = path.join(pasta, `${n} - ${limpaN(x.nome)}${path.extname(f)}`);
            try { fs.linkSync(f, alvo); } catch { fs.copyFileSync(f, alvo); }
            const vz = vozDe(x.rel), fv = vz && arq(vz); let alvoVoz = null;
            if (fv && fs.existsSync(fv)) { alvoVoz = path.join(pasta, `${n} - ${limpaN(x.nome)} - voz limpa.wav`); try { fs.linkSync(fv, alvoVoz); } catch { fs.copyFileSync(fv, alvoVoz); } }
            itens.push({ arq: alvo, voz: alvoVoz, nome: `${n} - ${x.nome}` });
          });
          const projeto = path.basename(casaDoProjeto(cdir));
          if (editor === "premiere") fs.writeFileSync(path.join(pasta, `${projeto} - decupagem.xml`), await xmlSequencia(itens, `${projeto} - decupagem`), "utf8");
          // filmagem HLG/PQ: pelo XML o Premiere cria a sequência sem o mapeamento de tons e ela aparece clara; o passo vai avisado
          let hdr = false;
          if (editor === "premiere") for (const it of itens) if (/arib-std-b67|smpte2084/i.test((await infoVideo(it.arq)).cor.transfer || "")) { hdr = true; break; }
          const passoCor = hdr ? `\n**Cor (filmagem HLG/PQ):** depois de importar, abra **Sequência › Configurações da sequência › Gerenciamento de cores** e escolha **Configuração de cores: Rec. 709 direto (SDR)**. Sem isso a imagem aparece mais clara do que é.\n` : "";
          fs.writeFileSync(path.join(pasta, "LEIA-ME.md"), `# ${projeto} — decupagem para o ${editor === "capcut" ? "CapCut" : "Premiere"}\n\n` + (editor === "premiere"
            ? `No Premiere: **Arquivo › Importar** e escolha \`${projeto} - decupagem.xml\`. A sequência abre com as ${itens.length} cena(s) em ordem na V1, o som original na A1${itens.some((x) => x.voz) ? " (desligado: a voz limpa está na A2, no mesmo tempo)" : ""}.\n${passoCor}`
            : `Ponha os arquivos na timeline na ordem dos números (${itens.length}).${itens.some((x) => x.voz) ? " A voz limpa de cada cena está ao lado dela (\"… - voz limpa.wav\"): use no lugar do som do vídeo." : ""}\n`)
            + `\nOs vídeos saem como estão no EditClau (sem recodificar, cor do bruto). Para voltar ao EditClau depois: exporte **uma faixa só** (o bruto refeito ou já com inserções) e use *Trazer material* na Decupagem.\n`, "utf8");
          if (b.abrir !== false) explorador.abrir(req, res, pasta);
          return send(res, 200, { ok: true, pasta, arquivos: itens.length, hdr });
        }
        if (seg[3] === "material" && req.method === "POST") {
          const m = lerM();
          if (b.rotular) { // dá um nome ao que é o material ("Apresentador", "Apoio - tags na mão"…): sai nos nomes dos arquivos e dos clipes da exportação para o Premiere/CapCut
            const e = (m.material || []).find((x) => x.arquivo === String(b.rotular.arquivo));
            if (!e) return send(res, 404, { erro: "esse material não está na lista" });
            const r = String(b.rotular.rotulo || "").replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 60);
            if (r) e.rotulo = r; else delete e.rotulo;
            gravarM(m); return send(res, 200, { ok: true, arquivo: e.arquivo, rotulo: e.rotulo || "" });
          }
          if (b.remover) { // tira um material da lista (apaga a cópia em assets/material e a cópia leve dela)
            const rel = String(b.remover); if (!/^assets[\\/]material[\\/]/i.test(rel)) return send(res, 403, { erro: "arquivo inválido" });
            await matJobs[cdir + "|" + rel]?.p?.catch(() => {}); // a cópia leve em andamento segura o arquivo (Windows): espera ela terminar
            const f = arq(rel); if (f) [f, ...leveDe(rel, (m.material || []).find((x) => x.arquivo === rel))].forEach((x) => fs.rmSync(x, { force: true }));
            m.material = (m.material || []).filter((x) => x.arquivo !== rel);
            if (!m.material.some((x) => (x.tipo || "video") === "video") && m.decupagem?.origem === "material") m.decupagem.origem = (m.cenas || []).length ? "cenas" : "brutos";
            gravarM(m); return send(res, 200, { ok: true, material: m.material });
          }
          if (b.mover) { // muda a posição de um material na ordem (a montagem segue esta ordem)
            const l = m.material || [], i = l.findIndex((x) => x.arquivo === b.mover), j = i + (+b.passo < 0 ? -1 : 1);
            if (i >= 0 && j >= 0 && j < l.length) { [l[i], l[j]] = [l[j], l[i]]; gravarM(m); }
            return send(res, 200, { ok: true, material: l });
          }
          if (b.cancelar) { if (m.pedidoMaterial) { m.pedidoMaterial.status = "cancelado"; m.pedidoMaterial.fim = new Date().toISOString(); } gravarM(m); return send(res, 200, { ok: true, pedidoMaterial: m.pedidoMaterial || null }); }
          if (b.pedir) { // pede ao Claude para seguir a partir do material (montar sobre ele ou atualizar a montagem já feita)
            if (!(m.material || []).length) return send(res, 400, { erro: "traga o material primeiro" });
            m.pedidoMaterial = { status: "aguardando", em: new Date().toISOString(), arquivos: m.material.map((x) => x.arquivo), tipos: m.material.map((x) => ({ arquivo: x.arquivo, tipo: x.tipo || "video" })), obs: String(b.obs || "").slice(0, 4000), montada: m.status === "montada" }; m.materialObs = m.pedidoMaterial.obs;
            gravarM(m); return send(res, 200, { ok: true, pedidoMaterial: m.pedidoMaterial });
          }
          // trazer: copia (hardlink quando dá) para assets/material/ e faz a cópia leve para revisar
          // 18/11/2026: o material pode ser vídeo, áudio ou imagem (tipo guardado em cada item); trazer sempre soma à lista
          const EXT_V = VIDEO_EXT.concat([".mxf", ".mkv", ".avi", ".mts", ".m2ts", ".wmv", ".flv", ".mpg", ".mpeg", ".3gp", ".ogv"]);
          const tipoMat = (f) => { const e = path.extname(f).toLowerCase(); return EXT_V.includes(e) ? "video" : EXT_AUDIO.has(e) ? "audio" : EXT_IMAGEM.has(e) ? "imagem" : null; };
          const ordemTipo = { video: 0, audio: 1, imagem: 2 };
          const natural = (x, y) => path.basename(x).localeCompare(path.basename(y), "pt", { numeric: true });
          const lista = (Array.isArray(b.arquivos) ? b.arquivos : []).map(String);
          if (b.pasta) { // uma pasta: vídeos, áudios e imagens dela (e das subpastas, se o editor quiser), cada tipo em ordem de nome (01, 02… como o Premiere/CapCut numeram)
            const pd = path.isAbsolute(String(b.pasta)) ? path.resolve(String(b.pasta)) : safeJoin(cdir, String(b.pasta));
            const achados = [], subs = new Set();
            const varrer = (d, nivel) => { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch {} for (const e of es) {
              if (e.name.startsWith(".") || e.name.startsWith("~") || /^(thumbs\.db|desktop\.ini)$/i.test(e.name) || /\.(tmp|part|crdownload|prproj|cap|aep|xml|json|txt)$/i.test(e.name)) continue;
              const full = path.join(d, e.name);
              if (e.isDirectory()) { if (nivel < 3 && !/^(adobe premiere pro auto-save|media cache|cache|proxies|proxy)/i.test(e.name)) varrer(full, nivel + 1); continue; }
              if (!e.isFile() || !tipoMat(full)) continue;
              if (nivel > 0) { if (!b.subpastas) { subs.add(path.relative(pd, d).split(path.sep)[0]); continue; } }
              achados.push(full); } };
            varrer(pd, 0);
            achados.sort((x, y) => ordemTipo[tipoMat(x)] - ordemTipo[tipoMat(y)] || natural(x, y));
            if (b.listar) { const c = { videos: 0, audios: 0, imagens: 0 }; achados.forEach((f) => { c[{ video: "videos", audio: "audios", imagem: "imagens" }[tipoMat(f)]]++; }); return send(res, 200, { ok: true, ...c, total: achados.length, subpastas: [...subs] }); }
            achados.forEach((f) => lista.push(f));
            if (!achados.length) return send(res, 400, { erro: "não achei vídeos, áudios nem imagens nessa pasta" });
          }
          if (!lista.length) return send(res, 400, { erro: "escolha o arquivo que voltou do outro programa" });
          if (lista.length > 200) return send(res, 400, { erro: "arquivos demais de uma vez (máximo 200)" });
          if (!b.pasta && lista.length > 1) lista.sort((x, y) => ordemTipo[tipoMat(x)] - ordemTipo[tipoMat(y)] || natural(x, y));
          // trazer soma à lista; o mesmo arquivo de origem trazido de novo troca só a cópia dele
          for (const p of lista) { const f = path.isAbsolute(p) ? path.resolve(p) : noProjeto(cdir, p); if (!f || !fs.existsSync(f) || !tipoMat(f)) return send(res, 400, { erro: "não é um vídeo, áudio ou imagem que exista: " + p }); } // confere tudo antes de apagar qualquer cópia antiga
          const apagarMat = (x) => { const f0 = arq(x.arquivo); if (f0 && /^assets[\\/]material[\\/]/i.test(x.arquivo)) [f0, ...leveDe(x.arquivo, x)].forEach((y) => fs.rmSync(y, { force: true })); };
          const deDe = (p) => (path.isAbsolute(p) ? path.resolve(p) : p.replace(/\\/g, "/")).toLowerCase();
          const saem = (m.material || []).filter((x) => !b.somar || lista.some((p) => deDe(p) === String(x.de).toLowerCase() || deDe(p) === deDe(path.resolve(cdir, String(x.de)))));
          for (const x of saem) await matJobs[cdir + "|" + x.arquivo]?.p?.catch(() => {}); // a cópia leve em andamento segura o arquivo (Windows): espera ela terminar
          saem.forEach(apagarMat); m.material = (m.material || []).filter((x) => !saem.includes(x));
          const pastaM = path.join(cdir, "assets", "material"); fs.mkdirSync(pastaM, { recursive: true });
          const novos = [];
          for (const p of lista) {
            const f = path.isAbsolute(p) ? path.resolve(p) : noProjeto(cdir, p);
            if (!f || !fs.existsSync(f) || !tipoMat(f)) return send(res, 400, { erro: "não é um vídeo, áudio ou imagem que exista: " + p });
            const tp = tipoMat(f);
            const slugM = slug(path.basename(f, path.extname(f))).replace(/-+/g, "-") || "material";
            let nome = slugM + path.extname(f).toLowerCase();
            for (let k = 2; fs.existsSync(path.join(pastaM, nome)) && !mesmo(path.join(pastaM, nome), f); k++) nome = `${slugM}-${k}${path.extname(f).toLowerCase()}`;
            const alvo = path.join(pastaM, nome);
            if (!mesmo(alvo, f)) { fs.rmSync(alvo, { force: true }); try { fs.linkSync(f, alvo); } catch { await fs.promises.copyFile(f, alvo); } }
            const de = path.isAbsolute(p) ? p : p.replace(/\\/g, "/");
            if (tp === "audio") { novos.push({ arquivo: "assets/material/" + nome, tipo: "audio", de, dur: +(await duracaoDe(alvo)).toFixed(3), w: 0, h: 0, fps: 0, alpha: false, audio: true, em: new Date().toISOString() }); continue; }
            if (tp === "imagem") { let w = 0, h = 0; try { const i = await infoVideo(alvo); w = i.w || 0; h = i.h || 0; } catch {} novos.push({ arquivo: "assets/material/" + nome, tipo: "imagem", de, dur: 0, w, h, fps: 0, alpha: /\.(png|webp|gif|svg)$/i.test(nome), audio: false, em: new Date().toISOString() }); continue; }
            const inf = await infoVideo(alvo);
            if (inf.alpha) inf.alpha = await alfaReal(alvo, inf.dur, { codec: inf.codec });
            // nome relevante já na entrada quando o arquivo diz o que é (apoio, b-roll…); o resto o Claude ou o editor nomeia depois
            const bn = path.basename(f, path.extname(f)), palpite = /apoio|b-?roll|cobertura|inser[cç]/i.test(bn) ? bn.replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) : "";
            novos.push({ arquivo: "assets/material/" + nome, tipo: "video", de, dur: +inf.dur.toFixed(3), w: inf.w, h: inf.h, fps: +inf.fps.toFixed(3), alpha: inf.alpha, audio: inf.audio, em: new Date().toISOString(), ...(palpite ? { rotulo: palpite } : {}) });
          }
          for (const n of novos) { const ant = (m.material || []).find((x) => x.arquivo === n.arquivo); if (ant?.rotulo && !n.rotulo) n.rotulo = ant.rotulo; } // trazer de novo não perde o nome dado
          m.material = [...(m.material || []).filter((x) => !novos.some((n) => n.arquivo === x.arquivo)), ...novos];
          if (m.material.some((x) => (x.tipo || "video") === "video")) m.decupagem = { ...(m.decupagem || {}), origem: "material", pulada: false };
          if (typeof b.obs === "string") m.materialObs = b.obs.slice(0, 4000);
          gravarM(m);
          for (const x of novos) leveDoMaterial(x);
          return send(res, 200, { ok: true, material: m.material, montada: m.status === "montada" });
        }
        if (seg[3] === "upscale" && req.method === "POST") { // confere o que voltou em Decupagem/Upscale e liga à cena (por nome)
          const m = lerM(), cenas = m.cenas || [], semExt = (n) => n.replace(/\.[^.]+$/, "").toLowerCase();
          let voltas = []; try { voltas = fs.readdirSync(PASTA_VOLTA).filter((n) => VIDEO_EXT.includes(path.extname(n).toLowerCase())); } catch {}
          const up = {}, rel = (f) => path.relative(cdir, f).replace(/\\/g, "/"), relatorio = [];
          for (const c of cenas) {
            const atual = atualDe(m, c), fa = arq(atual); if (!fa || !fs.existsSync(fa)) continue;
            const b0 = semExt(path.basename(fa)), achado = voltas.find((n) => semExt(n) === b0) || voltas.find((n) => semExt(n).startsWith(b0));
            if (!achado) { relatorio.push({ cena: c.nome, arquivo: atual, estado: "falta" }); continue; }
            const r = await conferirUpscale(fa, path.join(PASTA_VOLTA, achado));
            up[atual] = { arq: rel(path.join(PASTA_VOLTA, achado)), ok: r.ok, avisos: r.avisos, w: r.w, h: r.h, fps: r.fps, em: new Date().toISOString() };
            relatorio.push({ cena: c.nome, arquivo: atual, upscale: up[atual].arq, estado: r.ok ? "ligado" : "recusado", avisos: r.avisos, w: r.w, h: r.h, de: r.de });
          }
          m.decupagem = { ...(m.decupagem || {}), upscale: up }; gravarM(m);
          return send(res, 200, { ok: true, relatorio, decupagem: m.decupagem });
        }
        return send(res, 404, { erro: "rota não encontrada" });
      }
      const dir = u.searchParams.get("dir") || "";
      if (!dentroDasRaizes(dir)) return send(res, 403, { erro: "pasta fora das raízes do EditClau" });
      const f = path.join(dir, MONTAGEM_FILE);
      if (seg[2] === "historico") {
        if (req.method === "GET") return send(res, 200, listarHistoricoMontagem(dir).map((h) => ({ id: h.id, em: h.em, motivo: h.motivo, status: h.montagem.status, plano: h.montagem.mapa?.status || "pendente", cenas: h.montagem.mapa?.linhas?.length || 0, etapas: Object.values(h.montagem.etapas || {}).filter((e) => e?.itens?.length || e?.modo === "claude" || e?.modo === "pular").length })));
        if (req.method === "POST") {
          const b = await readBody(req), id = String(b.id || "");
          if (!/^[\w-]+\.json$/.test(id)) return send(res, 400, { erro: "versão inválida" });
          const copia = readJson(path.join(dir, MONTAGEM_HIST, id), null);
          if (!copia?.montagem) return send(res, 404, { erro: "esta versão não existe mais" });
          const atual = readJson(f, null), r = copia.montagem;
          guardarMontagem(dir, atual, "Antes de restaurar uma versão"); // o próprio restaurar pode ser desfeito
          // os clipes limpos são os que estão no disco agora; a cópia pode citar arquivos que já foram substituídos
          if (atual?.silencios) r.silencios = atual.silencios;
          if (atual?.brutosExtras) r.brutosExtras = atual.brutosExtras;
          if (atual?.pedidoDecupagem) r.pedidoDecupagem = atual.pedidoDecupagem; else delete r.pedidoDecupagem;
          for (const k of ["material", "materialObs", "pedidoMaterial"]) { if (atual?.[k] !== undefined) r[k] = atual[k]; else delete r[k]; }
          if (atual?.cenas) r.cenas = atual.cenas; else delete r.cenas; if (atual?.decupagem) r.decupagem = atual.decupagem; else delete r.decupagem;
          if (atual?.voz) r.voz = atual.voz; if (atual?.pedidoVoz) r.pedidoVoz = atual.pedidoVoz;
          if (r.status === "enviada") { r.status = "rascunho"; delete r.enviada; }
          r.pasta = dir; r.atualizado = new Date().toISOString();
          fs.writeFileSync(f, JSON.stringify(r, null, 2), "utf8");
          return send(res, 200, { ok: true, montagem: r });
        }
        return send(res, 405, { erro: "método não permitido" });
      }
      if (req.method === "GET") return send(res, 200, readJson(f, null));
      if (req.method === "PUT") {
        const b = await readBody(req);
        const recomecou = b._recomecar === true; delete b._recomecar;
        b.pasta = dir; b.atualizado = new Date().toISOString();
        {
          const velho = readJson(f, null);
          const motivo = recomecou ? "Antes de recomeçar do zero" : b.status === "enviada" && velho?.status !== "enviada" ? "Antes de enviar ao Claude" : b.receita?.id && b.receita.id !== velho?.receita?.id ? "Antes de aplicar uma receita" : "";
          if (motivo) { try { guardarMontagem(dir, velho, motivo); } catch {} }
          if (!b.silencios && velho?.silencios) b.silencios = velho.silencios; if (!b.brutosExtras && velho?.brutosExtras) b.brutosExtras = velho.brutosExtras;
          // etapa Limpar voz: só as rotas de /voz escrevem aqui (e o Claude, no pedido); a cópia da tela nunca sobrescreve
          // Decupagem: cenas e decupagem só são escritas pelas rotas /cenas
          if (velho?.pedidoDecupagem) b.pedidoDecupagem = velho.pedidoDecupagem; else delete b.pedidoDecupagem;
          for (const k of ["material", "materialObs", "pedidoMaterial"]) { if (velho?.[k] !== undefined) b[k] = velho[k]; else delete b[k]; }
          if (velho?.cenas) b.cenas = velho.cenas; else delete b.cenas; if (velho?.decupagem) b.decupagem = velho.decupagem; else delete b.decupagem;
          if (velho?.voz) b.voz = velho.voz; else delete b.voz; if (velho?.pedidoVoz) b.pedidoVoz = velho.pedidoVoz; else delete b.pedidoVoz;
          // a tela pode ter uma cópia antiga: o plano que o Claude gravou só sai quando o editor recomeça de propósito
          if (!recomecou && velho?.mapa) { if (!b.mapa) b.mapa = velho.mapa; else if (velho.mapa.linhas?.length && !b.mapa.linhas?.length) { b.mapa.linhas = velho.mapa.linhas; if ((b.mapa.status || "pendente") === "pendente") b.mapa.status = velho.mapa.status; } }
        } // o que o servidor gravou da etapa Cortar silêncios não se perde
        // o comando de publicar a prévia aponta para o previa.js desta instalação (não para um caminho fixo)
        if (typeof b.instrucoes === "string") b.instrucoes = b.instrucoes.replace("{PREVIA_JS}", path.join(APP, "previa.js").replace(/\\/g, "/"));
        fs.writeFileSync(f, JSON.stringify(b, null, 2), "utf8");
        return send(res, 200, { ok: true, atualizado: b.atualizado });
      }
    }

    // Premiere: o Banco de áudio pede "inserir na agulha" e o painel EditClau dentro do Premiere (premiere/) busca
    // a fila daqui a cada segundo, importa o arquivo e coloca na timeline. Só local; o painel vem de file:// (CORS liberado).
    // ditado das notas (05/12/2026): o navegador manda o áudio gravado e o Whisper local devolve o texto
    // chat do Claude (15/12/2026). Roda o Claude com as permissões do editor: só aceita pedido da própria tela (Origin local)
    if (seg[0] === "api" && seg[1] === "chat") {
      const og = req.headers.origin;
      if (og && !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(og)) return send(res, 403, { erro: "origem não permitida" });
      try {
        const C = chat();
        if (seg[2] === "estado" && req.method === "GET") return send(res, 200, { existe: C.existe(), login: await C.login(), modelos: C.MODELOS, modos: C.MODOS });
        // para onde vão os pedidos dos botões do EditClau (revisão, montagem, decupagem…): app do Claude ou este chat
        if (seg[2] === "destino") {
          if (req.method === "POST") { const b = await readBody(req); try { fs.writeFileSync(ARQ_DESTINO, JSON.stringify({ destino: b.destino === "chat" ? "chat" : "app" }), "utf8"); } catch (e) { return send(res, 500, { erro: "Não consegui guardar a preferência: " + e.message }); } }
          return send(res, 200, { destino: destinoPedidos(), chat: C.existe() });
        }
        // a tela recebeu `chatPedido`: abre a conversa na pasta do pedido e manda o texto (o Claude trabalha como se o botão tivesse aberto o app)
        if (seg[2] === "pedido" && req.method === "POST") {
          const b = await readBody(req), p = pedidosChat.get(String(b.token || ""));
          if (!p) return send(res, 404, { erro: "Esse pedido já foi usado ou expirou. Clique no botão de novo." });
          pedidosChat.delete(b.token);
          if (!fs.existsSync(p.dir)) return send(res, 404, { erro: "A pasta do pedido não existe mais." });
          if (!C.existe()) return send(res, 409, { erro: "O Claude Code não foi encontrado neste computador." });
          let atual = null; try { atual = chatDir(b.pid); } catch {}
          const fora = !atual || segsOf(casaDoProjeto(atual)).join("/") !== segsOf(p.dir).join("/");
          const c = C.abrir({ dir: p.dir, sessao: p.session && /^[0-9a-f-]{36}$/i.test(p.session) ? p.session : null, modelo: "opus", modo: "auto", fora });
          if (c.estado !== "parado") return send(res, 409, { erro: "O Claude ainda está respondendo nesta conversa. Espere terminar ou pare e clique no botão de novo." });
          if (String(p.prompt || "").trim()) C.enviar(c, p.prompt, []); // botão que só abre a sessão (sem pedido): abre a conversa sem mandar mensagem vazia
          return send(res, 200, C.estado(c, 0));
        }
        if (seg[2] === "sessoes" && req.method === "GET") { const todas = u.searchParams.get("todas") === "1", dir = todas ? APP : chatDir(u.searchParams.get("id")); return send(res, 200, C.sessoes(dir, u.searchParams.get("arquivadas") === "1", todas)); }
        // avisos das conversas (terminou, erro, espera autorização): o ícone do chat pergunta em qualquer tela
        if (seg[2] === "avisos" && req.method === "GET") {
          const r = C.avisosDesde(parseInt(u.searchParams.get("desde"), 10) || 0, u.searchParams.get("epoca") || "");
          r.avisos = r.avisos.map(({ dir, cwd, ...a }) => { const alvo = alvoDoChat(dir, cwd); return { ...a, pid: alvo?.pid || (mesmo(dir, APP) ? "geral" : idOf(dir)), projeto: projetoDaPasta(cwd) }; });
          return send(res, 200, r);
        }
        if (seg[2] === "ultima" && req.method === "GET") return send(res, 200, C.ultima(chatDir(u.searchParams.get("id"))));
        // anexos e prints da conversa: miniatura, ver em tamanho grande e mostrar na pasta (só os arquivos que o chat já citou)
        if (seg[2] === "midias" && req.method === "POST") { const b = await readBody(req); return send(res, 200, C.descrever(b.paths)); }
        if (seg[2] === "midia" && seg[3]) {
          const f = C.midia(seg[3]);
          if (!f || !fs.existsSync(f)) return send(res, 404, { erro: "Este arquivo não está mais disponível. Reabra a conversa." });
          if (seg[4] === "mostrar" && req.method === "POST") { explorador.abrir(req, res, f, true); return send(res, 200, { ok: true }); }
          if (seg[4] || req.method !== "GET") return send(res, 405, { erro: "método não permitido" });
          res.setHeader("X-Content-Type-Options", "nosniff"); res.setHeader("Cache-Control", "private, max-age=120");
          if (/\.svg$/i.test(f)) res.setHeader("Content-Security-Policy", "sandbox");
          return streamFile(req, res, f);
        }
        // arquivar / desarquivar / excluir uma conversa do histórico (como no app do Claude)
        if (seg[2] === "sessao" && seg[3] && req.method === "POST") {
          const b = await readBody(req);
          if (seg[4] === "arquivar") return send(res, 200, C.arquivar(seg[3], b.arquivar !== false));
          if (seg[4] === "excluir") return send(res, 200, C.excluir(seg[3]));
          if (seg[4] === "abrir-app") { // abre a conversa no app do Claude (para excluir, renomear ou fixar por lá)
            if (!/^[0-9a-f-]{36}$/i.test(seg[3])) return send(res, 400, { erro: "conversa inválida" });
            // conversa que nasceu no chat do EditClau (ou no terminal) ainda não está na lista do app: o app a retoma pelo id da sessão
            const c = desktopChats().get(seg[3]), conhecida = c && /^local_[0-9a-f-]{36}$/i.test(c.local || "");
            if (!openUrl(conhecida ? `claude://claude.ai/epitaxy/${c.local}` : `claude://resume?session=${seg[3]}`)) return send(res, 409, { erro: SEM_APP_CLAUDE });
            return send(res, 200, { ok: true });
          }
          return send(res, 404, { erro: "rota desconhecida" });
        }
        // entrar na conta do Claude pelo botão (claude auth login): abre o navegador e recebe o código que a página mostra
        // o app do Claude trocou de conta e o chat (login do Claude Code) continua na outra? (19/12/2026)
        if (seg[2] === "conta" && req.method === "GET") return send(res, 200, C.conta());
        if (seg[2] === "entrar") {
          if (req.method === "GET") return send(res, 200, C.estadoEntrar());
          const b = await readBody(req);
          if (seg[3] === "codigo") return send(res, 200, C.enviarCodigo(b.codigo));
          if (seg[3] === "cancelar") { C.cancelarEntrar(); return send(res, 200, C.estadoEntrar()); }
          return send(res, 200, C.entrar());
        }
        if (seg[2] === "comandos" && req.method === "GET") { const dir = chatDir(u.searchParams.get("id")); if (!fs.existsSync(dir)) return send(res, 404, { erro: "projeto não encontrado" }); return send(res, 200, await C.comandos(dir)); }
        // projetos para o botão da pasta do chat (leve: sem ler vídeos nem revisão, só nome e a data do projeto)
        if (seg[2] === "projetos" && req.method === "GET") {
          if (!scanCache.list.length) scanProjects();
          const lista = scanCache.list.filter((p) => !/[\\/]trechos[\\/]/i.test(p.dir)).map((p) => {
            let up = 0; try { up = fs.statSync(path.join(workDir(p.dir), p.type === "hyperframes" ? "index.html" : "package.json")).mtimeMs; } catch {}
            const rel = path.relative(rootPath(rootOf(p.dir)), casaDoProjeto(p.dir)).replace(/\\/g, "/"), parts = rel.split("/");
            return { id: idOf(p.dir), nome: CONFIG.names?.[rel] || (parts.length > 1 ? parts.slice(-2).join(" · ") : parts[0]), grupo: rootLabel(rootOf(p.dir)), updated: up };
          }).sort((a, b) => b.updated - a.updated).slice(0, 40);
          return send(res, 200, lista);
        }
        // imagem ou arquivo colado/arrastado na caixa do chat: grava numa pasta temporária e devolve o caminho
        if (seg[2] === "anexo" && req.method === "POST") {
          const nome = String(u.searchParams.get("nome") || "arquivo").replace(/[^\w.\- ()]/g, "_").slice(-80) || "arquivo";
          const dirA = path.join(os.tmpdir(), "editclau-chat"); fs.mkdirSync(dirA, { recursive: true });
          const partes = []; let total = 0;
          for await (const d of req) { total += d.length; if (total > 50 * 1024 * 1024) return send(res, 413, { erro: "Arquivo grande demais para colar (máximo 50 MB). Use o + para escolher o arquivo." }); partes.push(d); }
          const f = path.join(dirA, Date.now() + "-" + nome); fs.writeFileSync(f, Buffer.concat(partes));
          return send(res, 200, { ...C.descrever([f])[0], nome });
        }
        if (seg[2] === "abrir" && req.method === "POST") {
          const b = await readBody(req);
          if (b.sessao && !/^[0-9a-f-]{36}$/i.test(b.sessao)) return send(res, 400, { erro: "sessão inválida" });
          let dir = chatDir(b.id), fora = false;
          // conversa de outra pasta (histórico de todas as pastas): só abre na pasta em que a própria conversa já trabalhou
          if (b.cwd && b.sessao) {
            const s = claudeSessions(true).find((x) => x.id === b.sessao), alvo = segsOf(b.cwd).join("/");
            const c = s?.cwds.find((w) => segsOf(w).join("/") === alvo);
            if (!c || !fs.existsSync(c)) return send(res, 404, { erro: "A pasta desta conversa não existe mais neste computador." });
            dir = c; fora = true;
          }
          if (!fs.existsSync(dir)) return send(res, 404, { erro: "projeto não encontrado" });
          if (!C.existe()) return send(res, 409, { erro: "O Claude Code não foi encontrado neste computador." });
          return send(res, 200, C.estado(C.abrir({ dir, sessao: b.sessao, modelo: b.modelo, modo: b.modo, fora }), 0));
        }
        const c = C.achar(seg[2] || ""), acao = seg[3];
        if (acao === "eventos" && req.method === "GET") return send(res, 200, C.estado(c, u.searchParams.get("desde")));
        if (req.method !== "POST") return send(res, 405, { erro: "método não permitido" });
        const b = await readBody(req);
        if (acao === "enviar") { C.enviar(c, b.texto, b.anexos); return send(res, 200, C.estado(c, b.desde)); }
        if (acao === "parar") { C.parar(c); return send(res, 200, { ok: true }); }
        if (acao === "permissao") { C.responder(c, String(b.rid || ""), b); return send(res, 200, { ok: true }); }
        if (acao === "config") { C.configurar(c, b); return send(res, 200, C.estado(c, 1e9)); }
        if (acao === "fechar") { C.fechar(c); return send(res, 200, { ok: true }); }
        return send(res, 404, { erro: "rota não encontrada" });
      } catch (e) { return send(res, e.codigo || 500, { erro: String(e.message || e) }); }
    }
    if (seg[0] === "api" && seg[1] === "ditado" && req.method === "GET") return send(res, 200, estadoDitado());
    if (seg[0] === "api" && seg[1] === "ditado" && req.method === "POST") {
      try {
        if (seg[2] === "instalar") { instalarDitado(); return send(res, 200, estadoDitado()); }
        if (seg[2] === "preparar") { ditado().preparar(); return send(res, 200, { ok: true }); }
        const partes = []; let total = 0;
        for await (const d of req) { total += d.length; if (total > 25 * 1024 * 1024) return send(res, 413, { erro: "Gravação longa demais: dite em partes menores" }); partes.push(d); }
        return send(res, 200, await ditado().transcrever(Buffer.concat(partes)));
      } catch (e) { return send(res, 500, { erro: String(e.message || e) }); }
    }
    if (seg[0] === "api" && seg[1] === "premiere") {
      const pr = premiere, cors = (code, body) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" }); res.end(JSON.stringify(body)); };
      const agora = Date.now(), painelAberto = () => agora - pr.visto < 4000;
      pr.fila = pr.fila.filter((x) => agora - x.criado < 20000 || x.resultado);
      if (req.method === "OPTIONS") return cors(204, {});
      if (!pedidoDoPainel(req, u)) return cors(403, { erro: "só o painel do EditClau pode usar esta rota" });
      if (seg[2] === "inserir" && req.method === "POST") {
        const b = await readBody(req);
        if (!audioAllowed(b.f || "")) return cors(403, { erro: "arquivo fora das pastas de áudio" });
        const tr = +b.fim > +b.ini + 0.05; // trecho marcado: o painel corta (na pasta do projeto) e insere só ele
        const item = { id: String(++pr.n), f: path.resolve(b.f), nome: String(b.nome || path.basename(b.f)), dur: tr ? +b.fim - Math.max(0, +b.ini || 0) : +b.dur || 0, ini: tr ? Math.max(0, +b.ini || 0) : null, fim: tr ? +b.fim : null, criado: agora, entregue: false, resultado: null };
        pr.fila.push(item);
        return cors(200, { id: item.id, painel: painelAberto() });
      }
      if (seg[2] === "fila") { pr.visto = agora; pr.versao = u.searchParams.get("v") || pr.versao; const novos = pr.fila.filter((x) => !x.entregue); novos.forEach((x) => (x.entregue = true)); return cors(200, novos.map(({ id, f, nome, dur, ini, fim }) => ({ id, f, nome, dur, ini, fim }))); }
      if (seg[2] === "feito" && req.method === "POST") { const b = await readBody(req), x = pr.fila.find((i) => i.id === String(b.id)); if (x) x.resultado = { ok: !!b.ok, msg: String(b.msg || "") }; return cors(200, { ok: true }); }
      if (seg[2] === "estado") { const x = pr.fila.find((i) => i.id === u.searchParams.get("id")); return cors(200, { painel: painelAberto(), versao: pr.versao, instalado: fs.existsSync(pastaPainelPremiere()), entregue: !!x?.entregue, resultado: x?.resultado || null, sumiu: !x }); }
      // banco de áudio no painel do Premiere (12/11/2026, painel 1.2.0): a lista para arrastar cada som até a timeline
      // (o painel põe o caminho em com.adobe.cep.dnd.file.0 e o Premiere solta onde o mouse estiver) e o som para ouvir
      if (seg[2] === "banco") {
        const fav = new Set(audioData.favoritos);
        const list = scanAudio(u.searchParams.has("atualizar")).map((a) => { const i = audioData.info[a.f]; return { f: a.f, name: a.name, root: a.root, pasta: [a.root, a.cat === "(raiz)" ? "" : a.cat, ...String(a.sub || "").split(" / ")].filter(Boolean).join(" › "), fav: fav.has(a.f), dur: i && i.mtime === a.mtime ? i.dur : null }; });
        return cors(200, { list, playlists: (audioData.playlists || []).map(({ id, nome, itens }) => ({ id, nome, itens })) });
      }
      // o que está esperando na pasta temporária (o painel confere e move o que já entrou no projeto do Premiere)
      if (seg[2] === "temporarios") {
        const dir = pastaRecortesTemp(), arquivos = [];
        try { for (const t of fs.readdirSync(dir)) { try { for (const n of fs.readdirSync(path.join(dir, t))) if (/\.(wav|mp4|mov)$/i.test(n) && !/\.tmp\./i.test(n)) arquivos.push(t + "/" + n); } catch {} } } catch {}
        return cors(200, { dir, arquivos });
      }
      // apaga um recorte que saiu do projeto (ou foi descartado): só arquivo .wav dentro de "Recortes EditClau/<Áudio|Vídeo>" ou da pasta temporária
      if (seg[2] === "recorte-apagar" && req.method === "POST") {
        const b = await readBody(req), f = path.resolve(String(b.f || ""));
        const dentro = f.toLowerCase().startsWith(pastaRecortesTemp().toLowerCase() + path.sep) || new RegExp("[\\\\/]" + PASTA_RECORTES + "[\\\\/](Áudio|Vídeo)[\\\\/][^\\\\/]+$", "i").test(f);
        if (!/\.wav$/i.test(f) || !dentro) return cors(403, { erro: "só recortes do EditClau podem ser apagados" });
        try { fs.unlinkSync(f); return cors(200, { ok: true }); } catch { return cors(200, { ok: false }); }
      }
      // trecho do áudio para arrastar (painel 1.9.0): corta na pasta do projeto do Premiere (ou na fixa, sem projeto)
      if (seg[2] === "recorte" && req.method === "POST") {
        const b = await readBody(req);
        if (!audioAllowed(b.f || "")) return cors(403, { erro: "arquivo fora das pastas de áudio" });
        try { return cors(200, { f: await cortarAudio(path.resolve(b.f), b.ini, b.fim, b.projeto) }); } catch (e) { return cors(400, { erro: e.message }); }
      }
      if (seg[2] === "ouvir") {
        const f = u.searchParams.get("f") || "";
        if (!audioAllowed(f)) return cors(403, { erro: "arquivo fora das pastas de áudio" });
        return streamFile(req, res, path.resolve(f));
      }
      // forma de onda do som que toca no player em faixa do painel (1.3.0): a mesma waveform() do Banco, com cache
      if (seg[2] === "onda") {
        const f = u.searchParams.get("f") || "";
        if (!audioAllowed(f)) return cors(403, { erro: "arquivo fora das pastas de áudio" });
        const n = Math.min(4000, Math.max(100, parseInt(u.searchParams.get("n"), 10) || 800));
        return cors(200, { peaks: await waveform(path.resolve(f), n) });
      }
      // sinal do Banco (1.4.0): muda quando entra ou sai pasta de áudio, playlist ou favorito; o painel confere a cada 2 s e
      // relê a lista só quando muda (pasta nova: relê com varredura nova)
      if (seg[2] === "sinal") {
        const pastas = JSON.stringify(CONFIG.audioRoots || []);
        const resto = JSON.stringify([(audioData.playlists || []).map(({ id, nome, itens }) => [id, nome, itens]), audioData.favoritos || []]);
        const h = (t) => require("crypto").createHash("sha1").update(t).digest("hex").slice(0, 12);
        vigiarPastas();
        return cors(200, { pastas: h(pastas), banco: h(resto), audio: mudancas.audio, assets: h(require("./assets.js").marca() + mudancas.assets) });
      }
      // projetos do EditClau no painel (1.4.0): os em andamento e os com faixas do Premiere prontas (pasta e XML), mais o
      // andamento da exportação de cada um. Só HyperFrames exporta faixas.
      if (seg[2] === "projetos") {
        const lista = scanProjects(u.searchParams.has("atualizar")).filter((p) => !p.trecho && !p.pausado).sort((a, b) => b.updated - a.updated).map((p) => {
          const ex = (p.exportacao?.faixas || []).filter((x) => x.editor === "premiere" && x.pasta && fs.existsSync(x.pasta))
            .sort((a, b) => (a.parcial ? 1 : 0) - (b.parcial ? 1 : 0) || String(b.em).localeCompare(String(a.em)))[0]
            || (() => { // sem registro no REVISAO.json: a pasta "Faixas Premiere…" mais nova da Entrega que tenha XML
              try {
                const base = p.entrega || pastaEntrega(p.dir);
                const ds = fs.readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory() && /^Faixas Premiere/i.test(d.name))
                  .map((d) => path.join(base, d.name)).filter((d) => fs.readdirSync(d).some((n) => /\.xml$/i.test(n)))
                  .map((d) => ({ d, t: fs.statSync(d).mtimeMs })).sort((a, b) => (/seleção/i.test(path.basename(a.d)) ? 1 : 0) - (/seleção/i.test(path.basename(b.d)) ? 1 : 0) || b.t - a.t);
                return ds.length ? { pasta: ds[0].d, em: new Date(ds[0].t).toISOString(), parcial: /seleção/i.test(path.basename(ds[0].d)) } : null;
              } catch { return null; }
            })();
          let xml = null;
          if (ex) try { xml = fs.readdirSync(ex.pasta).filter((n) => /\.xml$/i.test(n)).map((n) => path.join(ex.pasta, n))[0] || null; } catch {}
          const j = jobs[p.id];
          return {
            id: p.id, nome: path.basename(casaDoProjeto(p.dir)), grupo: path.basename(path.dirname(casaDoProjeto(p.dir))), updated: p.updated, tipo: p.type,
            vez: p.vez ? { quem: p.vez.quem, motivo: p.vez.motivo } : null, previaDesatualizada: !!p.previaDesatualizada, capa: p.capa ? { v: p.capa.v } : null,
            faixas: ex ? { pasta: ex.pasta, xml, em: ex.em, parcial: !!ex.parcial, itens: ex.itens || null } : null,
            job: j && (j.state === "rodando" || Date.now() - (j.fim || 0) < 60000) ? resumoJob(p.id, j) : null,
          };
        });
        return cors(200, lista);
      }
      // exportar as faixas do Premiere pelo painel: o mesmo caminho do botão Faixas do EditClau (tudo, sem abrir o Explorer)
      if (seg[2] === "exportar" && req.method === "POST") {
        const b = await readBody(req), id = String(b.id || "");
        let dir; try { dir = pathOf(id); } catch { dir = ""; }
        const type = dir && detectType(dir);
        if (!type) return cors(404, { erro: "projeto não encontrado" });
        const x = iniciarExportar(id, dir, type, { editor: "premiere" }, false);
        return cors(x.code, x.body);
      }
      // Meus assets no painel (1.6.0): a mesma lista da aba do EditClau; miniaturas e arquivos saem pelas rotas /api/assets
      if (seg[2] === "assets") return cors(200, require("./assets.js").lista(u.searchParams.has("atualizar")));
      // o visor do painel: o vídeo de um projeto (?id=, a mesma fonte que a capa mostra) ou de um asset (?f=)
      if (seg[2] === "video" || seg[2] === "asset-video") {
        const A = require("./assets.js");
        let f = "";
        if (seg[2] === "asset-video") { f = u.searchParams.get("f") || ""; if (!A.permitido(f)) return cors(403, { erro: "arquivo fora das pastas dos Meus assets" }); }
        else try {
          const dir = pathOf(u.searchParams.get("id") || ""), type = detectType(dir);
          if (type) {
            const previa = path.join(dir, "renders", "editclau", "previa.mp4");
            f = capasMod().estado(dir, type)?.file || (fs.existsSync(previa) ? previa : "");
            if (!f) { const v = listVideos(dir).find((x) => x.playable); if (v) f = path.join(dir, v.rel); }
          }
        } catch {}
        if (!f || !fs.existsSync(f)) return cors(404, { erro: "sem vídeo" });
        if (u.searchParams.has("webm")) f = await A.leveWebm(path.resolve(f));
        return f ? streamFile(req, res, path.resolve(f)) : cors(422, { erro: "o ffmpeg não conseguiu ler este vídeo" });
      }
      // abrir o projeto no app do EditClau (a janela própria; sem ela, o navegador) a partir do painel
      if (seg[2] === "abrir-editclau" && req.method === "POST") {
        const b = await readBody(req), id = String(b.id || "");
        if (!/^[A-Za-z0-9_-]{1,2000}$/.test(id)) return cors(400, { erro: "projeto inválido" });
        let tela = "p";
        try { const dir = pathOf(id); if (!fs.existsSync(path.join(dir, "renders", "editclau", "previa.mp4")) && montagemResumo(dir)) tela = "montagem"; } catch {}
        const exe = path.join(FERR, "janela", "electron.exe");
        if (PORT == 4000 && fs.existsSync(exe)) spawn(exe, [path.join(APP, "janela"), `--rota=#/${tela}/${id}`], { detached: true, stdio: "ignore" }).unref();
        else spawn("explorer.exe", [`http://localhost:${PORT}/#/${tela}/${id}`], { detached: true }).unref();
        return cors(200, { ok: true });
      }
      // instala o painel na pasta de extensões do Premiere deste usuário (só cópia de arquivos)
      if (seg[2] === "instalar" && req.method === "POST") {
        try { const r = instalarPainelPremiere(true); return cors(200, { ok: true, pasta: r.pasta }); } catch (e) { return cors(500, { erro: e.message }); }
      }
      return cors(404, { erro: "rota desconhecida" });
    }

    if (seg[0] === "api" && seg[1] === "assets") return await require("./assets.js").rotas(req, res, seg, u, { send, readBody, streamFile }); // Meus assets (10/12/2026)

    if (seg[0] === "api" && seg[1] === "audio") {
      if (!seg[2]) {
        const fav = new Set(audioData.favoritos);
        const list = scanAudio(u.searchParams.has("atualizar")).map((a) => { const i = audioData.info[a.f]; return { ...a, fav: fav.has(a.f), dur: i && i.mtime === a.mtime ? i.dur : null }; });
        return send(res, 200, { roots: audioRoots(), list, playlists: audioData.playlists || [] });
      }
      // estilos sonoros (04/12/2026): S50–S59 do estilos-sonoros.md (programa, igual em todo PC), lidos a cada pedido
      if (seg[2] === "estilos" && req.method === "GET") return send(res, 200, { estilos: lerEstilosSonoros() });
      // playlists (11/11/2026): listas nomeadas de áudios do banco, guardadas no banco-audio.json (de cada PC, como os favoritos)
      if (seg[2] === "playlists" && req.method === "POST") {
        const b = await readBody(req), P = (audioData.playlists ||= []), pl = P.find((x) => x.id === b.id), nome = String(b.nome || "").trim().slice(0, 80);
        if (b.f && !audioAllowed(b.f)) return send(res, 403, { erro: "só áudios do Banco de áudio entram numa playlist" });
        if (b.acao === "criar") { if (!nome) return send(res, 400, { erro: "dê um nome à playlist" }); P.push({ id: "pl" + Date.now().toString(36), nome, itens: b.f ? [b.f] : [], criada: new Date().toISOString() }); }
        else if (!pl) return send(res, 404, { erro: "playlist não encontrada" });
        else if (b.acao === "renomear") { if (!nome) return send(res, 400, { erro: "dê um nome à playlist" }); pl.nome = nome; }
        else if (b.acao === "apagar") audioData.playlists = P.filter((x) => x !== pl);
        else if (b.acao === "add" && b.f) { if (!pl.itens.includes(b.f)) pl.itens.push(b.f); }
        else if (b.acao === "tirar" && b.f) pl.itens = pl.itens.filter((x) => x !== b.f);
        else return send(res, 400, { erro: "ação desconhecida" });
        saveAudioData(); return send(res, 200, { playlists: audioData.playlists });
      }
      // extrair o som dos vídeos de uma pasta (11/11/2026): um .mp3 por vídeo em <pasta do banco>/Extraídos de vídeos/<nome da pasta>/,
      // mesma árvore de subpastas; o que já existe é pulado; vídeo sem áudio entra na lista de avisos. Só ffmpeg, um vídeo por vez.
      if (seg[2] === "extrair") {
        if (req.method === "GET") return send(res, 200, extrairJob || { estado: "parado" });
        if (req.method === "POST") {
          if (extrairJob?.estado === "rodando") return send(res, 409, { erro: "já há uma extração rodando" });
          const b = await readBody(req), pasta = String(b.pasta || "").trim(), raiz = audioRoots()[+b.raiz || 0];
          let st; try { st = fs.statSync(pasta); } catch { return send(res, 400, { erro: "pasta não encontrada" }); }
          if (!st.isDirectory()) return send(res, 400, { erro: "isso não é uma pasta" });
          if (!raiz) return send(res, 400, { erro: "acrescente antes uma pasta ao Banco de áudio (é lá que os sons vão ficar)" });
          const dest = path.join(raiz.path, "Extraídos de vídeos", path.basename(path.resolve(pasta)) || "pasta");
          extrairSons(path.resolve(pasta), dest, b.subpastas !== false);
          return send(res, 200, { ok: true, dest });
        }
      }
      // pastas do Banco de áudio (audioRoots): listar, acrescentar, tirar (nada é apagado do disco)
      if (seg[2] === "pastas") {
        // arvore (12/11/2026): subpastas de cada pasta, com quantos áudios há em cada uma (contando as de dentro)
        if (req.method === "GET") {
          const l = scanAudio(u.searchParams.has("atualizar"));
          const arvore = (label) => {
            const raiz = { filhos: new Map() };
            for (const a of l) {
              if (a.root !== label) continue;
              const partes = a.cat === "(raiz)" ? [] : [a.cat, ...String(a.sub || "").split(" / ").filter(Boolean)];
              let n = raiz; for (const pt of partes) { if (!n.filhos.has(pt)) n.filhos.set(pt, { nome: pt, n: 0, filhos: new Map() }); n = n.filhos.get(pt); n.n++; }
            }
            const lista = (m) => [...m.values()].sort((x, y) => x.nome.localeCompare(y.nome, "pt", { numeric: true })).map((x) => ({ nome: x.nome, n: x.n, filhos: lista(x.filhos) }));
            return lista(raiz.filhos);
          };
          return send(res, 200, audioRoots().map((r, i) => ({ i, ...r, existe: fs.existsSync(r.path), audios: l.filter((a) => a.root === r.label).length, arvore: arvore(r.label) })));
        }
        // várias de uma vez (12/11/2026): a tela manda uma por vez; autoNome põe " (2)" se o nome já existe.
        // Pasta dentro de outra já cadastrada: recusa (já aparece como subpasta). Pasta que contém outras cadastradas:
        // entra no lugar delas, que passam a aparecer como subpastas (sem áudio repetido no banco).
        if (req.method === "POST") {
          const b = await readBody(req), p = String(b.path || "").trim().replace(/\\/g, "/").replace(/\/+$/, "");
          let st; try { st = fs.statSync(p); } catch { return send(res, 400, { erro: "pasta não encontrada" }); }
          if (!st.isDirectory()) return send(res, 400, { erro: "isso não é uma pasta" });
          const R = CONFIG.audioRoots || [], norm = (x) => path.resolve(x).toLowerCase().replace(/[\\/]+$/, "");
          const dentro = (filho, pai) => filho.startsWith(pai + path.sep), np = norm(p);
          if (R.some((r) => mesmo(rootPath(r), p))) return send(res, 409, { erro: "essa pasta já está na lista" });
          const pai = R.find((r) => dentro(np, norm(rootPath(r))));
          if (pai) return send(res, 409, { erro: `já está dentro de "${rootLabel(pai)}" e aparece lá como subpasta` });
          const absorvidas = R.filter((r) => dentro(norm(rootPath(r)), np)), ficam = R.filter((r) => !absorvidas.includes(r));
          let label = String(b.label || "").trim() || path.basename(p);
          if (ficam.some((r) => rootLabel(r) === label)) {
            if (!b.autoNome) return send(res, 409, { erro: `já existe uma pasta chamada "${label}": dê outro nome` });
            let k = 2; while (ficam.some((r) => rootLabel(r) === `${label} (${k})`)) k++; label = `${label} (${k})`;
          }
          CONFIG.audioRoots = [...ficam, { label, path: p }]; salvarConfig(); audioScan.t = 0;
          return send(res, 200, { ok: true, label, absorvidas: absorvidas.map(rootLabel) });
        }
        if (req.method === "DELETE" && seg[3] != null) { (CONFIG.audioRoots || []).splice(+seg[3], 1); salvarConfig(); audioScan.t = 0; return send(res, 200, { ok: true }); }
      }
      const f = u.searchParams.get("f") || "";
      if (seg[2] === "fav" && req.method === "POST") {
        const b = await readBody(req);
        if (!audioAllowed(b.f || "")) return send(res, 403, {});
        audioData.favoritos = audioData.favoritos.filter((x) => x !== b.f);
        if (b.on) audioData.favoritos.push(b.f);
        saveAudioData(); return send(res, 200, { ok: true });
      }
      if (seg[2] === "folder" && req.method === "POST") {
        const b = await readBody(req);
        if (!audioAllowed(b.f || "")) return send(res, 403, {});
        explorador.abrir(req, res, b.f, true); return send(res, 200, { ok: true });
      }
      if (!audioAllowed(f)) return send(res, 403, {});
      if (seg[2] === "file") return streamFile(req, res, f);
      if (seg[2] === "info") {
        let st; try { st = fs.statSync(f); } catch { return send(res, 404, {}); }
        let i = audioData.info[f];
        if (!i || i.mtime !== st.mtimeMs) {
          const [dur, peaks] = await Promise.all([audioDuration(f), waveform(f, 160)]);
          i = audioData.info[f] = { mtime: st.mtimeMs, dur, peaks: peaks.map((v) => Math.round(v * 100)) };
          saveAudioData();
        }
        return send(res, 200, { dur: i.dur, peaks: i.peaks.map((v) => v / 100) });
      }
      return send(res, 404, { erro: "rota desconhecida" });
    }

    if (seg[0] === "api" && seg[1] === "banco") {
      if (!seg[2]) return send(res, 200, bancoIndex());
      if (seg[2] === "conhecimento" && req.method === "GET") { const c = conhecimentoDoMotor(u.searchParams.get("motor")); return c ? send(res, 200, c) : send(res, 404, { error: "motor desconhecido" }); }
      // Pedir cadastro (11/12/2026): abre o agente na pasta do EditClau com o pedido; /sessions acha a sessão em que o
      // editor enviou o pedido depois de ?desde= (para o "Abrir a sessão" da janela voltar nela)
      if (seg[2] === "sessions" && req.method === "GET") {
        const desde = Number(u.searchParams.get("desde")) || Date.now(), aqui = segsOf(APP).join("/"), chats = desktopChats();
        return send(res, 200, claudeSessions(true).filter((s) => s.pedido >= desde && s.cwds.some((c) => segsOf(c).join("/") === aqui))
          .map((s) => ({ id: s.id, title: chats.get(s.id)?.title || s.title, pedido: s.pedido, archived: !!chats.get(s.id)?.archived, refs: Object.keys(s.banco?.toques || {}) })));
      }
      if (seg[2] === "claude" && req.method === "POST") {
        const b = await readBody(req), prompt = String(b.prompt || "").slice(0, 4000);
        const r = abrirAgente(APP, prompt, { session: b.session, motor: b.motor, tarefa: "imagem" });
        if (!r.ok) return falhaAgente(res, r, APP, prompt);
        return send(res, 200, { ok: true, dir: APP, motor: r.motor });
      }
      // avaliação (11/12/2026): quadros com o rabisco do editor, um por nota, em recadastros/<id>/avaliacao/ (o Claude abre cada imagem)
      if (seg[2] === "recadastros" && seg[3] && seg[4] === "marcacoes" && req.method === "POST") {
        const b = await readBody(req), item = lerRecadastros().find((x) => x.id === seg[3]);
        if (!item) return send(res, 404, { erro: "recadastro não encontrado" });
        const dir = path.join(RECAD_DIR, path.basename(String(item.id)), "avaliacao"), out = [];
        fs.mkdirSync(dir, { recursive: true });
        for (const m of (b.imagens || []).slice(0, 40)) {
          const mm = String(m.dataUrl || "").match(/^data:image\/(png|jpeg);base64,(.+)$/); if (!mm || !m.nome) continue;
          const nome = String(m.nome).replace(/[^\w.-]+/g, "_").replace(/\.(jpe?g|png)$/i, "").slice(0, 80) + (mm[1] === "png" ? ".png" : ".jpg");
          const alvo = path.join(dir, nome); fs.writeFileSync(alvo, Buffer.from(mm[2], "base64"));
          out.push({ nome: String(m.nome), rel: path.relative(BANCO, alvo).replace(/\\/g, "/"), abs: alvo });
        }
        return send(res, 200, { salvos: out });
      }
      // recadastro: Aprovar (publica a prévia real), Pedir ajuste (guarda a nota; o Claude refaz e reenvia) ou Recusar
      if (seg[2] === "recadastros" && seg[3] && ["aprovar", "ajuste", "recusar", "editar"].includes(seg[4]) && req.method === "POST") {
        const b = await readBody(req), lista = lerRecadastros(), item = lista.find((x) => x.id === seg[3]);
        if (!item) return send(res, 404, { erro: "recadastro não encontrado" });
        if (!["aguardando", "ajuste"].includes(item.status)) return send(res, 409, { erro: "este recadastro já foi " + item.status });
        const agora = new Date().toISOString();
        if (seg[4] === "ajuste") {
          const texto = String(b.texto || "").trim(); if (!texto) return send(res, 400, { erro: "escreva o que ajustar" });
          (item.notas ||= []).push({ texto, em: agora, versao: item.versao || 1, ...(Array.isArray(b.imagens) && b.imagens.length ? { imagens: b.imagens.slice(0, 40).map(String) } : {}) }); item.status = "ajuste"; item.ajustePedido = agora;
        } else if (seg[4] === "editar") { // estilo de arte em avaliação: o editor corrige o cartão antes de aprovar
          const dir = rascunhoDe(item), j = dir && readJson(path.join(dir, "estilo.json"), null);
          if (!j) return send(res, 409, { erro: "só o estilo de arte em avaliação se edita por aqui" });
          for (const k of ["nome", "tom"]) if (typeof b[k] === "string" && (k === "tom" || b[k].trim())) j[k] = item[k] = b[k].trim().slice(0, 300);
          fs.writeFileSync(path.join(dir, "estilo.json"), JSON.stringify(j, null, 2), "utf8");
          if (typeof b.texto === "string") fs.writeFileSync(path.join(dir, "estilo.md"), b.texto.slice(0, 60000), "utf8");
        } else if (seg[4] === "recusar") { item.status = "recusado"; item.recusado = agora; if (String(b.texto || "").trim()) (item.notas ||= []).push({ texto: String(b.texto).trim(), em: agora, versao: item.versao || 1, recusa: true }); }
        else if (item.tipo === "arte") {
          const erro = publicarEstiloDeArte(item); if (erro) return send(res, 409, { erro });
          marcarCadastrada(item); item.status = "aprovado"; item.aprovado = agora;
        } else if (item.primeiro && !item.arquivos?.real) { marcarCadastrada(item); item.status = "aprovado"; item.aprovado = agora; }
        else {
          const real = item.arquivos?.real && safeJoin(BANCO, item.arquivos.real);
          if (!real || !fs.existsSync(real)) return send(res, 409, { erro: "falta a prévia real candidata deste recadastro" });
          const dir = path.join(BANCO, "previews", "real"), dest = path.join(dir, item.codigo + ".mp4"); fs.mkdirSync(dir, { recursive: true });
          if (fs.existsSync(dest)) fs.copyFileSync(dest, path.join(path.dirname(real), "real-anterior.mp4")); // a anterior fica guardada no próprio recadastro
          fs.copyFileSync(real, dest);
          fs.appendFileSync(path.join(dir, "origem.tsv"), [item.codigo, "recadastro " + item.id + " v" + (item.versao || 1), item.filmagem || "", agora.slice(0, 10)].join("\t") + "\n");
          marcarCadastrada(item); item.status = "aprovado"; item.aprovado = agora;
        }
        gravarRecadastros(lista); return send(res, 200, item);
      }
      // espelho no Motion: a referência R… continua onde está e passa a aparecer também na aba Motion
      if (seg[2] === "espelho" && req.method === "POST") {
        const b = await readBody(req), code = String(b.code || "");
        if (!/^R\d{2}$/.test(code)) return send(res, 400, { erro: "código de referência inválido" });
        const lista = lerEspelhos().filter((c) => c !== code); if (b.motion) lista.push(code);
        lista.sort(); fs.writeFileSync(ESPELHOS_FILE(), JSON.stringify({ refs: lista }, null, 2), "utf8");
        return send(res, 200, { ok: true, espelhos: lista });
      }
      // Meu estilo: { codes: ["L05", …], pessoal: true | false } marca ou desmarca várias fichas de uma vez (só a lista; a ficha não muda)
      if (seg[2] === "pessoal" && req.method === "POST") {
        const b = await readBody(req), codes = (Array.isArray(b.codes) ? b.codes : [b.code]).map(String).filter((c) => /^[A-Z]{1,3}\d{2,3}$/.test(c));
        if (!codes.length) return send(res, 400, { erro: "escolha ao menos uma ficha" });
        const lista = new Set(lerPessoais()); for (const c of codes) { if (b.pessoal === false) lista.delete(c); else lista.add(c); }
        const pessoais = [...lista].sort(); fs.writeFileSync(PESSOAIS_FILE(), JSON.stringify({ fichas: pessoais }, null, 2), "utf8");
        return send(res, 200, { ok: true, pessoais });
      }
      // editar uma ficha do banco (texto da ficha no .md e o card do catálogo), com cópia em backups/banco-ficha-…
      if (seg[2] === "ficha" && seg[3] && /^[A-Z]{1,3}\d{2,3}$/.test(seg[3])) {
        try {
          if (seg[4] === "mover" && req.method === "POST") { const b = await readBody(req), stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14); return send(res, 200, bancoFicha.moverFicha(BANCO, seg[3], String(b.cat || ""), path.join(APP, "backups", `banco-mover-${stamp}-${seg[3]}`))); }
          // copiar para outra aba (código novo, mesmo texto e prévia) e excluir (11/11/2026); cópia de antes em backups/banco-…
          if (seg[4] === "copiar" && req.method === "POST") { const b = await readBody(req), stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14); return send(res, 200, bancoFicha.copiarFicha(BANCO, seg[3], String(b.cat || ""), path.join(APP, "backups", `banco-copiar-${stamp}-${seg[3]}`))); }
          if (!seg[4] && req.method === "DELETE") { const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14), bk = path.join(APP, "backups", `banco-excluir-${stamp}-${seg[3]}`); const r = bancoFicha.excluirFicha(BANCO, seg[3], bk); r.citacoes = cascataBanco([seg[3]], bk); return send(res, 200, r); }
          // prévia da ficha (o vídeo que toca no card): recorta [ini, fim] de um vídeo do banco ou do computador em previews/clips/<código>.mp4
          if (seg[4] === "previa" && req.method === "POST") {
            const b = await readBody(req), fonte = String(b.fonte || "").trim(), ini = +b.ini, fim = +b.fim;
            const src = /^novos\//.test(fonte) ? safeJoin(BANCO, fonte) : path.isAbsolute(fonte) ? fonte : null;
            if (!src || !fs.existsSync(src) || !/\.(mp4|mov|webm|m4v|mkv)$/i.test(src)) return send(res, 400, { erro: "escolha um vídeo (mp4, mov, webm, m4v ou mkv)" });
            if (!(ini >= 0) || !(fim > ini)) return send(res, 400, { erro: "o fim precisa vir depois do início" });
            if (fim - ini > 8) return send(res, 400, { erro: "a prévia tem no máximo 8 s" });
            const dirC = path.join(BANCO, "previews", "clips"), out = path.join(dirC, seg[3] + ".mp4"), tmp = path.join(dirC, "." + seg[3] + "-novo.mp4");
            fs.mkdirSync(dirC, { recursive: true });
            if (!(await cutPreview(src, tmp, ini, fim))) { fs.rmSync(tmp, { force: true }); return send(res, 500, { erro: "o ffmpeg não conseguiu recortar esse vídeo" }); }
            const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14), bk = path.join(APP, "backups", `banco-previa-${stamp}-${seg[3]}`);
            for (const ext of ["mp4", "png", "jpg"]) { const o = path.join(dirC, seg[3] + "." + ext); if (fs.existsSync(o)) { fs.mkdirSync(bk, { recursive: true }); fs.copyFileSync(o, path.join(bk, seg[3] + "." + ext)); if (ext !== "mp4") fs.rmSync(o, { force: true }); } }
            fs.renameSync(tmp, out);
            try { // registra o trecho em cortes.tsv (o script clipe-previa.sh usa a mesma lista)
              const tsv = path.join(dirC, "cortes.tsv"), linhas = (fs.existsSync(tsv) ? fs.readFileSync(tsv, "utf8").split(/\r?\n/) : []).filter((l) => l && !l.startsWith(seg[3] + "\t"));
              linhas.push([seg[3], path.basename(src), +ini.toFixed(2), +fim.toFixed(2)].join("\t")); linhas.sort();
              fs.writeFileSync(tsv, linhas.join("\n") + "\n", "utf8");
            } catch {}
            return send(res, 200, { ok: true, v: Math.round(fs.statSync(out).mtimeMs) });
          }
          // tocar um vídeo do computador na janela da prévia (só leitura, só vídeo)
          if (seg[4] === "fonte" && req.method === "GET") { const f = u.searchParams.get("f") || ""; if (!path.isAbsolute(f) || !/\.(mp4|mov|webm|m4v|mkv)$/i.test(f) || !fs.existsSync(f)) return send(res, 404, {}); return streamFile(req, res, f); }
          if (req.method === "GET") return send(res, 200, bancoFicha.lerFicha(BANCO, seg[3]));
          if (req.method === "POST") {
            const b = await readBody(req), stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
            const novo = { ...(typeof b.md === "string" ? { md: b.md } : {}), ...(b.card && typeof b.card === "object" ? { card: b.card } : {}) };
            if (!novo.md && !novo.card) return send(res, 400, { erro: "nada para salvar" });
            return send(res, 200, bancoFicha.gravarFicha(BANCO, seg[3], novo, path.join(APP, "backups", `banco-ficha-${stamp}-${seg[3]}`)));
          }
          return send(res, 405, { erro: "método não permitido" });
        } catch (e) { return send(res, /não encontrada|inválido/.test(e.message) ? 404 : 400, { erro: e.message }); }
      }
      if (seg[2] === "novos" && req.method === "POST" && seg[3] === "upload") {
        // corpo cru do arquivo; nome original só para a extensão
        const ext = path.extname(u.searchParams.get("nome") || "").toLowerCase();
        if (!MEDIA_OK.includes(ext)) return send(res, 400, { erro: "tipo de arquivo não aceito (" + (ext || "sem extensão") + ")" });
        fs.mkdirSync(NOVOS_DIR, { recursive: true });
        const nome = "ref_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6) + ext; // o sorteio evita nome repetido em vários slides seguidos
        await new Promise((ok, fail) => { const w = fs.createWriteStream(path.join(NOVOS_DIR, nome)); req.pipe(w); w.on("finish", ok); w.on("error", fail); });
        return send(res, 200, { arquivo: "novos/" + nome });
      }
      if (seg[2] === "novos" && req.method === "POST" && !seg[3]) {
        const b = await readBody(req);
        // essencial: uma fonte (link/caminho ou arquivo) e o que chamou atenção; nome, categoria, tom, cores e recorte o Claude decide
        if (!String(b.onde || "").trim() && !(Array.isArray(b.arquivos) && b.arquivos.length)) return send(res, 400, { erro: "cole o link (ou o caminho) ou anexe o vídeo/print" });
        if (!String(b.descricao || "").trim()) return send(res, 400, { erro: "diga o que chamou atenção (pode ser curto)" });
        const campos = ["categoria", "nome", "onde", "descricao", "tom", "cores", "tipo", "marca"]; // tipo: Motion e Design; marca: Design e a revisão
        const item = { id: "n" + Date.now().toString(36), status: "pendente", criada: new Date().toISOString() };
        for (const k of campos) item[k] = String(b[k] || "").trim();
        item.categoria ||= "outro";
        item.recorte = b.recorte === true ? true : b.recorte === false ? false : null; // null = o Claude decide
        // guardado pela revisão (o estilo de um vídeo do editor): de qual projeto veio, marca, prévia e a regra a seguir
        if (b.projeto?.dir) {
          item.projeto = { nome: String(b.projeto.nome || ""), dir: String(b.projeto.dir), mp4: String(b.projeto.mp4 || "") };
          item.marca = String(b.marca || "").trim();
          item.previaBanco = b.previaBanco === "neutra" ? "neutra" : "video";
          item.regra = path.join(__dirname, "regras", "guardar-estilo.md");
        }
        if (item.categoria === "design") item.regra = path.join(__dirname, "ferramentas", "analista-de-referencia", "arte.md");
        // pedido de análise pelo vidIQ (só com link público do Instagram/TikTok/YouTube): o Claude faz no cadastro
        if (b.analisar && /^https?:\/\/(www\.|m\.)?(instagram\.com|tiktok\.com|youtube\.com|youtu\.be)\//i.test(item.onde)) item.analisar = true;
        item.arquivos = (Array.isArray(b.arquivos) ? b.arquivos : []).filter((a) => /^novos\/ref_[\w]+\.\w+$/.test(a));
        // trecho do estilo ("0:12" ou "12.5"): já recorta a prévia provisória do vídeo enviado (ou do caminho local em "onde")
        const seg2s = (v) => { const p = String(v || "").trim().replace(",", ".").split(":").map(Number); return p.some(isNaN) || !String(v || "").trim() ? null : p.reduce((a, x) => a * 60 + x, 0); };
        const ini = seg2s(b.trechoIni), fim = seg2s(b.trechoFim);
        if (ini != null) {
          item.trecho = { ini, fim: fim ?? ini + 4 };
          const vid = item.arquivos.find((a) => /\.(mp4|mov|webm|m4v)$/i.test(a));
          const src = vid ? path.join(BANCO, vid) : /\.(mp4|mov|webm|m4v)$/i.test(item.onde) && fs.existsSync(item.onde) ? item.onde : null;
          if (src && (await cutPreview(src, path.join(NOVOS_DIR, item.id + "_previa.mp4"), ini, item.trecho.fim))) item.previa = "novos/" + item.id + "_previa.mp4";
        }
        const list = readNovos(); list.push(item); writeNovos(list);
        return send(res, 200, item);
      }
      // Desfazer o cadastro de uma referência já cadastrada: GET .../impacto mostra o que sairia (e onde a ficha é usada); POST .../desfazer
      // { destino: "pendente" | "remover" } faz (com cópia em backups/banco-…). Só o que o EditClau cadastrou; ficha base nunca.
      if (seg[2] === "novos" && seg[3] && seg[4] === "editar" && req.method === "POST") { // editar uma referência que ainda aguarda cadastro
        const b = await readBody(req), lista = readNovos(), item = lista.find((x) => x.id === seg[3]);
        if (!item) return send(res, 404, { erro: "referência não encontrada" });
        if (item.status === "cadastrado") return send(res, 409, { erro: "já foi cadastrada: use Editar na ficha ou Desfazer cadastro" });
        if (!String(b.descricao || "").trim()) return send(res, 400, { erro: "diga o que chamou atenção (pode ser curto)" });
        for (const k of ["categoria", "nome", "onde", "descricao", "tom", "cores", "tipo", "marca"]) if (k in b) item[k] = String(b[k] || "").trim();
        item.categoria ||= "outro";
        // trocou de aba (Design ou não): a regra do cadastro acompanha
        if (item.categoria === "design") { item.regra = path.join(__dirname, "ferramentas", "analista-de-referencia", "arte.md"); delete item.analisar; }
        else if (item.regra && path.basename(item.regra) === "arte.md") delete item.regra;
        if ("recorte" in b) item.recorte = b.recorte === true ? true : b.recorte === false ? false : null;
        if (item.analisar && !/^https?:\/\/(www\.|m\.)?(instagram\.com|tiktok\.com|youtube\.com|youtu\.be)\//i.test(item.onde)) delete item.analisar;
        const seg2s = (v) => { const p = String(v || "").trim().replace(",", ".").split(":").map(Number); return p.some(isNaN) || !String(v || "").trim() ? null : p.reduce((a, x) => a * 60 + x, 0); };
        const ini = seg2s(b.trechoIni), fim = seg2s(b.trechoFim), antes = JSON.stringify(item.trecho || null);
        if (ini == null) delete item.trecho; else item.trecho = { ini, fim: fim ?? ini + 4 };
        if (JSON.stringify(item.trecho || null) !== antes) { // trecho mudou: refaz a prévia (ou tira a velha)
          if (item.previa) { const f = safeJoin(BANCO, item.previa); if (f) fs.rmSync(f, { force: true }); delete item.previa; }
          if (item.trecho) {
            const vid = (item.arquivos || []).find((a) => /\.(mp4|mov|webm|m4v)$/i.test(a));
            const src = vid ? path.join(BANCO, vid) : /\.(mp4|mov|webm|m4v)$/i.test(item.onde) && fs.existsSync(item.onde) ? item.onde : null;
            if (src && (await cutPreview(src, path.join(NOVOS_DIR, item.id + "_previa.mp4"), item.trecho.ini, item.trecho.fim))) item.previa = "novos/" + item.id + "_previa.mp4";
          }
        }
        item.editada = new Date().toISOString();
        writeNovos(lista);
        return send(res, 200, item);
      }
      if (seg[2] === "novos" && seg[3] && (seg[4] === "impacto" || seg[4] === "desfazer")) {
        const lista = readNovos(), item = lista.find((x) => x.id === seg[3]);
        if (!item) return send(res, 404, { erro: "referência não encontrada" });
        const codesDe = (o) => { const out = new Set(); const rec = (v) => { if (Array.isArray(v)) v.forEach(rec); else if (v && typeof v === "object") { if (typeof v.code === "string") out.add(v.code); Object.values(v).forEach(rec); } }; rec(o); return [...out]; };
        const receitas = (readJson(RECEITAS_FILE, []) || []).map((r) => ({ nome: r.nome || r.id, codes: codesDe(r.etapas) }));
        const projetos = []; try { for (const p of scanProjects(false).slice(0, 400)) { const mj = readJson(path.join(p.dir, MONTAGEM_FILE), null); if (mj?.etapas) projetos.push({ nome: p.name || path.basename(p.dir), codes: codesDe(mj.etapas) }); } } catch {}
        const ctx = { banco: BANCO, outros: lista.filter((x) => x.status === "cadastrado" && x.id !== item.id), receitas, projetos };
        if (seg[4] === "impacto" && req.method === "GET") return send(res, 200, bancoDesfazer.impacto(item, ctx));
        if (seg[4] === "desfazer" && req.method === "POST") {
          const b = await readBody(req), destino = b.destino === "remover" ? "remover" : b.destino === "pendente" ? "pendente" : null;
          if (!destino) return send(res, 400, { erro: "escolha o que fazer com a referência: voltar para aguardando cadastro ou remover de vez" });
          const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
          const bk = path.join(APP, "backups", `banco-${stamp}-${item.id}`);
          try { const r = bancoDesfazer.desfazer(item, ctx, destino, bk); r.citacoes = cascataBanco(r.fichas || [], bk); return send(res, 200, r); }
          catch (e) { return send(res, 500, { erro: e.message }); }
        }
        return send(res, 405, { erro: "método não permitido" });
      }
      if (seg[2] === "novos" && seg[3] && req.method === "DELETE") {
        const list = readNovos(), item = list.find((x) => x.id === seg[3]);
        if (!item) return send(res, 404, { erro: "referência não encontrada" });
        for (const a of [...(item.arquivos || []), item.previa].filter(Boolean)) { const f = safeJoin(BANCO, a); if (f) fs.rmSync(f, { force: true }); }
        writeNovos(list.filter((x) => x !== item));
        return send(res, 200, { ok: true });
      }
      const f = safeJoin(BANCO, seg.slice(2).join("/"));
      return f ? streamFile(req, res, f) : send(res, 403, {});
    }
    send(res, 404, { erro: "não encontrado" });
  } catch (e) {
    send(res, 500, { erro: String(e && e.message || e) });
  }
});

// depois de importar um programa novo, a cópia anterior ainda pode estar saindo: espera a porta liberar (até ~15 s)
let tentativasPorta = 0;
const ouvir = () => server.listen(PORT, "127.0.0.1");
server.once("listening", () => {
  console.log(`EditClau rodando em http://localhost:${PORT}`);
  setTimeout(() => prepararLeves().catch(() => {}), 120000); // cópias leves dos vídeos pesados do banco, para a exportação sair na hora
  try { const m = instalarSkillsFerramentas(); if (m.length) console.log("EditClau: skills da equipe instaladas/atualizadas: " + m.join(", ")); } catch (e) { console.log("EditClau: não instalei as skills da equipe: " + e.message); }
  limparModeloAntigo();
  // a janela própria aberta sem a pasta (atalho que o Electron regrava no menu Iniciar) abre o EditClau, e não a tela do Electron
  if (PORT == 4000) try { if (require("./ferramentas").janelaSemArgumento(FERR)) console.log("EditClau: janela preparada para abrir sem a pasta"); } catch (e) { console.log("EditClau: não preparei a janela para abrir sem a pasta: " + e.message); }
  try { completarSkillPessoal(CONFIG.editor?.skill); } catch (e) { console.log("EditClau: não completei a skill pessoal: " + e.message); }
  chavePainel(); // existe antes de o painel pedir
  try { require("./manual").garantir(); } catch (e) { console.log("EditClau: não gerei o MANUAL.md: " + e.message); }
  diario(); // retoma o acompanhamento dos trabalhos abertos
  if (premiereNestePC()) try { const r = instalarPainelPremiere(); if (r.mudou) console.log("EditClau: painel do Premiere instalado/atualizado em " + r.pasta + " (reabra o Premiere)"); } catch (e) { console.log("EditClau: não instalei o painel do Premiere: " + e.message); }
  // "localhost" resolve primeiro para ::1; sem ouvir ali, cada conexão esperava ~0,2 s antes de cair no 127.0.0.1
  const v6 = http.createServer((req, res) => server.emit("request", req, res));
  let t6 = 0; v6.on("error", (e) => { if (e.code === "EADDRINUSE" && ++t6 < 60) setTimeout(() => v6.listen(PORT, "::1"), 250); });
  v6.listen(PORT, "::1");
});
server.on("error", (e) => {
  if (e.code === "EADDRINUSE" && ++tentativasPorta < 60) return setTimeout(ouvir, 250);
  console.error("EditClau: não consegui abrir a porta " + PORT + ": " + e.message); process.exit(1);
});
ouvir();
