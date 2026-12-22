// EditClau - Criado por Mateus Silva, 2026
// Diário de bordo do projeto (22/12/2026): o que foi pedido, o que já foi feito, o que falta e que IA trabalhou, para outra
// IA de código (ou outra sessão) continuar de onde a anterior parou. Regra: regras/diario.md.
//
// Dois arquivos na pasta do projeto:
//   DIARIO.jsonl     uma linha por acontecimento; só cresce (parada brusca não estraga o que já foi escrito)
//   ONDE-PAROU.md    o resumo pronto para ler, refeito a cada acontecimento (serve para IA que só lê arquivo)
// Quem escreve: o servidor do EditClau (pedido, arquivos mudados, notas concluídas, fim ou limite), sem depender da IA; e a
// própria IA, pela linha de comando, com o que só ela sabe (o que concluiu, o que falta, o que foi decidido).
//
//   node diario.js "<pasta>"                          mostra onde parou
//   node diario.js "<pasta>" abrir "<o que vai fazer>" --motor <ia>   começa ou continua (avisa se outra IA está no projeto)
//   node diario.js "<pasta>" passo|proximo|decisao "<texto>" --motor <ia>
//   node diario.js "<pasta>" fim "<resumo>" --motor <ia>              terminou o pedido
// Só Node, nenhum programa externo (regra do antivírus).
"use strict";
const fs = require("fs"), path = require("path");
const DIARIO = "DIARIO.jsonl", RESUMO = "ONDE-PAROU.md", OCULTA = ".editclau-diario";
const NOMES = { claude: "Claude", codex: "Codex", antigravity: "Antigravity", opencode: "OpenCode", muse: "Muse", gemini: "Gemini", copilot: "Copilot" };
const nomeMotor = (m) => NOMES[String(m || "").toLowerCase()] || (m ? String(m) : "IA não informada");
const TIPOS = new Set(["pedido", "passo", "proximo", "decisao", "mudou", "nota", "fim"]);
const PARADO_MS = 10 * 60000; // sem nenhum sinal por este tempo, o trabalho aberto conta como parado
const lerJson = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
const cortar = (t, n) => { t = String(t ?? "").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
const ms = (e) => Date.parse(e?.em) || 0;

// a pasta do projeto: a própria, ou a subpasta EditClau quando a sessão abre na pasta do vídeo. null = não é projeto
const SINAIS = ["MONTAGEM.json", "REVISAO.json", "BOARD.json", "hyperframes.json", "EDITCLAU.json"];
function projetoDe(dir) {
  const tem = (d) => SINAIS.some((n) => fs.existsSync(path.join(d, n)));
  dir = path.resolve(String(dir || ""));
  if (fs.existsSync(path.join(dir, "server.js")) && fs.existsSync(path.join(dir, "regras"))) return null; // a pasta do programa
  if (tem(dir)) return dir;
  const subs = ["EditClau", "EditClau Vídeo", "EditClau Board"].map((n) => path.join(dir, n)).filter(tem);
  return subs.length === 1 ? subs[0] : null; // com vídeo e board juntos não dá para adivinhar de qual é
}

// ------------------------------------------------------------ ler e escrever
function ler(dir) {
  let t = ""; try { t = fs.readFileSync(path.join(dir, DIARIO), "utf8"); } catch { return []; }
  const out = [];
  for (const l of t.split(/\r?\n/)) {
    if (!l.trim()) continue;
    let j = null; try { j = JSON.parse(l); } catch {}
    if (j && TIPOS.has(j.tipo)) out.push(j);
    else if (!/^\s*[{\[]/.test(l)) out.push({ em: out[out.length - 1]?.em || null, tipo: "passo", texto: cortar(l, 600) }); // IA sem terminal escreveu uma linha à mão
    // linha começada em { que não fecha: escrita cortada no meio; as outras valem
  }
  return out;
}
function anotar(dir, e) {
  if (!TIPOS.has(e.tipo)) throw new Error("tipo desconhecido: " + e.tipo);
  const f = path.join(dir, DIARIO), linha = { em: new Date().toISOString(), ...e };
  // a última linha pode ter ficado sem o fim (queda no meio): começa noutra
  let quebra = ""; try { const s = fs.statSync(f).size; if (s) { const h = fs.openSync(f, "r"), b = Buffer.alloc(1); fs.readSync(h, b, 0, 1, s - 1); fs.closeSync(h); if (b[0] !== 10) quebra = "\n"; } } catch {}
  fs.appendFileSync(f, quebra + JSON.stringify(linha) + "\n", "utf8");
  return linha;
}

// ------------------------------------------------------------ o que mudou no projeto (sem depender da IA)
const FORA = new Set(["node_modules", "renders", "entrega", "previa", "backups", "snaps", "revisao-midia", "out"]);
const MEUS = new Set(["agents.md", "claude.md", DIARIO.toLowerCase(), RESUMO.toLowerCase(), "revisao.json", "montagem.json", "board.json"]); // estes três entram pelo estado(), não como arquivo mudado
function foto(dir) {
  const f = {};
  const andar = (d, rel, n) => {
    if (n > 5) return;
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const baixo = e.name.toLowerCase();
      if (e.name.startsWith(".") || MEUS.has(baixo) || /\.(tmp|part|parcial|log|bak)$/i.test(baixo)) continue;
      const r = rel ? rel + "/" + e.name : e.name;
      if (e.isDirectory()) { if (!FORA.has(baixo)) andar(path.join(d, e.name), r, n + 1); }
      else if (e.isFile()) { try { const s = fs.statSync(path.join(d, e.name)); f[r] = s.size + ":" + Math.round(s.mtimeMs); } catch {} }
    }
  };
  andar(dir, "", 0);
  return f;
}
// notas da revisão, status da montagem e do board: o avanço que já fica gravado nos arquivos do projeto
function estado(dir) {
  const rev = lerJson(path.join(dir, "REVISAO.json")), mg = lerJson(path.join(dir, "MONTAGEM.json")), bd = lerJson(path.join(dir, "BOARD.json"));
  const rod = rev?.rodadas?.[rev.rodadas.length - 1] || null, notas = {};
  for (const n of rod?.notas || []) notas[rod.id + "/" + n.id] = n.status || "pendente";
  return { rodada: rod ? { id: rod.id, status: rod.status || null, notas: rod.notas || [] } : null, notas, montagem: mg?.status || null,
    pedidos: bd ? ["pedido", "pedidoIA", "pedidoVideo"].filter((k) => bd[k]?.status).map((k) => ({ tipo: k, status: bd[k].status })) : [] };
}
const arqFoto = (dir) => path.join(dir, OCULTA, "foto.json");
function gravarFoto(dir, f, notas) {
  const alvo = arqFoto(dir), tmp = alvo + ".tmp"; fs.mkdirSync(path.dirname(alvo), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify({ arquivos: f, notas })); fs.renameSync(tmp, alvo);
}
// compara com a foto anterior e anota a diferença; a primeira foto só marca o ponto de partida
function conferir(dir) {
  const antes = lerJson(arqFoto(dir)), agora = foto(dir), est = estado(dir);
  if (!antes?.arquivos) { gravarFoto(dir, agora, est.notas); return []; }
  const novos = [], mud = [], sai = [];
  for (const k of Object.keys(agora)) if (!(k in antes.arquivos)) novos.push(k); else if (antes.arquivos[k] !== agora[k]) mud.push(k);
  for (const k of Object.keys(antes.arquivos)) if (!(k in agora)) sai.push(k);
  const notas = Object.keys(est.notas).filter((k) => est.notas[k] !== (antes.notas || {})[k]);
  if (!novos.length && !mud.length && !sai.length && !notas.length) return [];
  gravarFoto(dir, agora, est.notas); // antes de anotar: se cair aqui no meio, perde uma linha em vez de repetir para sempre
  const out = [];
  for (const k of notas) if (est.notas[k] === "feito") {
    const n = est.rodada.notas.find((x) => est.rodada.id + "/" + x.id === k);
    out.push(anotar(dir, { tipo: "nota", rodada: est.rodada.id, nota: n.id, tc: n.tc || null, texto: cortar(n.texto, 200), resposta: cortar(n.resposta, 200) }));
  }
  const lim = (a) => a.length > 25 ? [...a.slice(0, 25), `… e mais ${a.length - 25}`] : a;
  if (novos.length || mud.length || sai.length) out.push(anotar(dir, { tipo: "mudou", ...(mud.length ? { mudados: lim(mud) } : {}), ...(novos.length ? { novos: lim(novos) } : {}), ...(sai.length ? { apagados: lim(sai) } : {}) }));
  return out;
}

// ------------------------------------------------------------ onde parou
function situacao(dir) {
  const d = ler(dir), est = estado(dir);
  const iP = d.findLastIndex((e) => e.tipo === "pedido"), pedido = iP >= 0 ? d[iP] : null, desde = iP >= 0 ? d.slice(iP + 1) : d;
  // o pedido que manda é o primeiro do trabalho aberto: "continue" ou uma IA que retomou não apagam o que foi pedido antes
  let iO = iP; while (iO > 0) { const k = d.slice(0, iO).findLastIndex((e) => e.tipo === "pedido"); if (k < 0 || d.slice(k + 1, iO).some((e) => e.tipo === "fim" && e.estado === "ok") || (d.slice(k + 1, iO).some((e) => e.tipo === "fim" && e.estado === "vez") && ms(d[iO]) - ms(d[iO - 1]) > 6 * 3600000)) break; iO = k; }
  const trabalho = iO >= 0 ? d.slice(iO) : [];
  const fim = desde.findLast((e) => e.tipo === "fim") || null, ult = d[d.length - 1] || null;
  const sinal = Math.max(ms(ult), 0), parado = Date.now() - sinal > PARADO_MS;
  const st = !pedido ? "sem-pedido" : fim ? (fim.estado || "ok") : parado ? "parou" : "andamento";
  const pend = est.rodada && est.rodada.status !== "aplicada" ? est.rodada.notas.filter((n) => n.status !== "feito") : [];
  const passos = trabalho.filter((e) => e.tipo === "passo" || e.tipo === "nota"), prox = trabalho.findLast((e) => e.tipo === "proximo") || null;
  const iU = trabalho.findLastIndex((e) => e.tipo === "passo" || e.tipo === "nota" || (e.tipo === "fim" && ["ok", "vez"].includes(e.estado)));
  const soltos = [...new Set(trabalho.slice(iU + 1).filter((e) => e.tipo === "mudou").flatMap((e) => [...(e.mudados || []), ...(e.novos || [])]))];
  return { estado: st, pedido, pedidos: trabalho.filter((e) => e.tipo === "pedido"), passos, proximo: prox, decisoes: d.filter((e) => e.tipo === "decisao").slice(-12), fim,
    mudados: [...new Set(trabalho.filter((e) => e.tipo === "mudou").flatMap((e) => [...(e.mudados || []), ...(e.novos || [])]))],
    soltos: st === "ok" ? [] : soltos, motor: desde.findLast((e) => e.motor)?.motor || pedido?.motor || null, ultimo: ult?.em || null, rodada: est.rodada, pendentes: pend, montagem: est.montagem, board: est.pedidos,
    historico: d.filter((e) => e.tipo === "pedido").slice(-6) };
}
const quando = (em) => { const x = new Date(em); return isNaN(x) ? "sem data" : x.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); };
const DIZ = { "sem-pedido": "Nenhum pedido registrado ainda.", andamento: "EM ANDAMENTO", parou: "PAROU NO MEIO (sem sinal há mais de 10 minutos)", ok: "TERMINADO", vez: "A IA respondeu e está esperando o editor", limite: "PAROU NO MEIO: o limite de uso da IA acabou", erro: "PAROU NO MEIO: a IA deu erro", interrompido: "PAROU NO MEIO: o editor interrompeu" };
function texto(dir, s = situacao(dir)) {
  const L = [], app = __dirname.split(path.sep).join("/");
  L.push(`# Onde parou: ${path.basename(dir)}`, "", "> Gerado pelo EditClau a cada acontecimento. Não edite aqui (seria apagado). O registro fica em `DIARIO.jsonl`.", "");
  L.push(`**Situação:** ${s.estado === "andamento" ? `${DIZ.andamento} com ${nomeMotor(s.motor)}` : DIZ[s.estado] || s.estado}${s.ultimo ? ` · último sinal em ${quando(s.ultimo)}` : ""}${s.motor && s.estado !== "andamento" ? ` · última IA: ${nomeMotor(s.motor)}` : ""}`, "");
  if (s.fim?.texto) L.push(`${s.estado === "ok" ? "Resumo" : s.estado === "vez" ? "Última resposta" : "Motivo"}: ${s.fim.texto}`, "");
  if (s.pedidos.length) {
    L.push("## O que foi pedido", "");
    s.pedidos.slice(0, 1).concat(s.pedidos.slice(1).slice(-5)).forEach((p) => L.push(`**${quando(p.em)}, ${nomeMotor(p.motor)}:**`, "", ...cortar(p.texto, 4000).split("\n").map((l) => "> " + l), ""));
  }
  if (s.passos.length) {
    L.push("## O que já foi feito", "");
    for (const p of s.passos.slice(-40)) L.push(p.tipo === "nota" ? `- ✔ Nota ${p.tc || p.nota} (${p.rodada}): ${p.texto}${p.resposta ? ` → ${p.resposta}` : ""}` : `- ✔ ${p.texto}${p.motor ? ` (${nomeMotor(p.motor)})` : ""}`);
    L.push("");
  }
  if (s.soltos.length) L.push("## Confira antes de continuar", "", "Estes arquivos mudaram **depois do último passo concluído**: a mudança pode estar pela metade. Abra cada um antes de seguir.", "", ...s.soltos.slice(0, 30).map((a) => `- \`${a}\``), "");
  if (s.estado !== "ok" || s.pendentes.length) {
    const p = [];
    if (s.proximo && s.estado !== "ok") p.push(`- ${s.proximo.texto}`);
    for (const n of s.pendentes) p.push(`- Nota pendente ${n.tc || n.id} (${s.rodada.id}): ${cortar(n.texto, 300)}`);
    if (s.montagem && !["montada", "pronta"].includes(s.montagem)) p.push(`- Montagem com status "${s.montagem}" no MONTAGEM.json`);
    for (const b of s.board) if (!["pronto", "erro"].includes(b.status)) p.push(`- Board: ${b.tipo} está "${b.status}" no BOARD.json`);
    if (p.length) L.push("## O que falta", "", ...p, "");
    else if (s.pedido) L.push("## O que falta", "", "A IA anterior não deixou o próximo passo. Compare o pedido com o que já foi feito.", "");
  }
  if (s.decisoes.length) L.push("## Decisões que valem", "", ...s.decisoes.map((x) => `- ${x.texto} (${quando(x.em)})`), "");
  L.push("## Para continuar", "", `1. Leia o manual, \`${app}/MANUAL.md\`, e o arquivo de \`${app}/regras/\` que ele indica para a tarefa (o diário é o \`regras/diario.md\`).`, `2. Avise que assumiu: \`node "${app}/diario.js" "${dir.split(path.sep).join("/")}" abrir "o que vou fazer" --motor <sua IA>\` (o nome em minúsculas: ${Object.keys(NOMES).join(", ")}; outra IA, o nome dela). Use o mesmo \`--motor\` em todas as anotações.`, "3. Registre cada passo concluído e, no fim, o que falta. Não refaça o que está em \"já foi feito\".", "");
  return L.join("\n");
}
function publicar(dir) {
  const f = path.join(dir, RESUMO), t = texto(dir); let a = null; try { a = fs.readFileSync(f, "utf8"); } catch {}
  if (a !== "\uFEFF" + t) { const tmp = path.join(dir, OCULTA, "resumo.tmp"); fs.mkdirSync(path.dirname(tmp), { recursive: true }); fs.writeFileSync(tmp, "\uFEFF" + t, "utf8"); fs.renameSync(tmp, f); } // a marca no começo faz o PowerShell acertar os acentos
  return t;
}
// outra IA com trabalho aberto e sinal recente neste projeto
function ocupado(dir, motor) { const s = situacao(dir); return s.estado === "andamento" && s.motor && s.motor !== motor ? s : null; }
function registrar(dir, e) { conferir(dir); const l = anotar(dir, e); publicar(dir); return l; }

// passo a passo curto de uma rodada de notas, para IA que lê pouco dos guias longos (o Codex viu 200 de 35 mil tokens e desistiu, 22/12/2026)
function receita(dir, app, m, s) {
  const d = dir.split(path.sep).join("/"), c = (x) => `node "${app}/diario.js" "${d}" ${x} --motor ${m}`;
  return ["## Passo a passo desta rodada (" + s.rodada.id + ")", "",
    "Os guias são longos: leia **um arquivo por comando**, em partes, sem limite curto de saída. Se a leitura vier cortada, leia o resto antes de seguir.", "",
    `1. Leia ${app}/regras/revisao.md inteiro. Em nota de texto, movimento, arte ou som, leia também a skill que o manual indica.`,
    `2. Ache no HTML do projeto o que a nota cita e mude só isso. Os arquivos de ${d} são para você editar. Se uma gravação falhar, copie o erro exato na resposta; não diga que falta acesso sem ter tentado.`,
    `3. Rode: node "${app}/quadros.js" "${d}" depois ${s.rodada.id}. Se avisar que não abre na sua proteção, siga sem ele.`,
    "4. No REVISAO.json, em cada nota da rodada, grave a \"resposta\" (uma frase) e o \"status\": \"feito\" só se você viu a mudança no quadro; sem ver o quadro, \"pendente\", com a resposta começando por \"Aplicada, aguardando conferência:\". Não mexa nas outras rodadas.",
    "5. " + c('passo "o que mudou"'),
    "6. " + c('fim "resumo"') + "  (ele recusa se alguma nota estiver sem resposta)", ""].join("\n");
}

module.exports = { projetoDe, ler, anotar, registrar, conferir, situacao, texto, publicar, ocupado, nomeMotor, DIARIO, RESUMO, PARADO_MS };

// ------------------------------------------------------------ linha de comando
if (require.main === module) {
  const a = process.argv.slice(2), iM = a.indexOf("--motor"), forcar = a.includes("--forcar");
  const motor = (iM >= 0 ? a.splice(iM, 2)[1] : process.env.CLAUDECODE ? "claude" : "") || null;
  const [pasta, acao, ...resto] = a.filter((x) => x !== "--forcar"), txt = resto.join(" ").trim();
  const sair = (t, c = 1) => { console.error("✖ " + t); process.exit(c); };
  if (!pasta) sair('uso: node diario.js "<pasta do projeto>" [abrir|passo|proximo|decisao|fim "<texto>"] [--motor <ia>]', 2);
  const dir = projetoDe(pasta); if (!dir) sair("não achei um projeto do EditClau em " + pasta, 2);
  if (!acao) { if (fs.existsSync(path.join(dir, DIARIO))) conferir(dir); console.log(fs.existsSync(path.join(dir, DIARIO)) ? publicar(dir) : texto(dir)); process.exit(0); }
  if (!["abrir", "passo", "proximo", "decisao", "fim"].includes(acao)) sair("ação desconhecida: " + acao, 2);
  if (!txt) sair("falta o texto", 2);
  if (!motor) sair("diga qual IA você é: --motor claude|codex|antigravity|opencode|…", 2);
  const m = motor.toLowerCase();
  if (acao === "abrir") {
    conferir(dir);
    try { require("./manual").apontar(dir); } catch (e) { console.error("aviso: não atualizei o manual: " + e.message); }
    const o = ocupado(dir, m);
    if (o && !forcar) sair(`${nomeMotor(o.motor)} está trabalhando neste projeto (último sinal em ${quando(o.ultimo)}). Pare e pergunte ao editor. Só com o sim dele: repita com --forcar.`, 3);
    const s = situacao(dir); // o pedido desta IA já veio pelo EditClau: o "abrir" vira o plano dela
    if (s.estado === "andamento" && s.motor === m) registrar(dir, { tipo: "proximo", motor: m, texto: cortar(txt, 1000) });
    else registrar(dir, { tipo: "pedido", motor: m, via: "ia", texto: cortar(txt, 4000) });
    const app = __dirname.split(path.sep).join("/");
    // a IA lia "em andamento com <ela mesma>" como se fosse outra (22/12/2026): dizer com todas as letras
    console.log(`✔ Trabalho assumido por você (${nomeMotor(m)}). Nenhuma outra IA está neste projeto: pode trabalhar. "Em andamento com ${nomeMotor(m)}", abaixo, é você.\nAgora leia ${app}/MANUAL.md e o arquivo de ${app}/regras/ da tarefa (notas de revisão: revisao.md), um por vez.\n`);
    if (m !== "claude" && s.pendentes.length) console.log(receita(dir, app, m, s));
    console.log(texto(dir)); process.exit(0);
  }
  if (acao === "fim") { // pedido de revisão só termina com cada nota respondida no REVISAO.json (o Codex encerrou sem responder, 22/12/2026)
    const s = situacao(dir), mudas = /rodada|nota|revis/i.test(s.pedidos.map((p) => p.texto).join(" ")) ? s.pendentes.filter((n) => !String(n.resposta || "").trim()) : [];
    if (mudas.length) sair(`ainda não terminou: ${mudas.length} nota(s) da rodada ${s.rodada.id} sem resposta no REVISAO.json (${mudas.map((n) => n.id).join(", ")}).\nRode: node "${__dirname.split(path.sep).join("/")}/quadros.js" "${dir.split(path.sep).join("/")}" depois ${s.rodada.id}\nDepois grave em cada nota a "resposta" (uma frase) e o "status": "feito" só se você viu a mudança no quadro; se os quadros não abrirem para você, "pendente" com a resposta começando por "Aplicada, aguardando conferência:". Então repita o fim.`, 4);
  }
  registrar(dir, { tipo: acao, motor: m, texto: cortar(txt, 1000), ...(acao === "fim" ? { estado: "ok" } : {}) });
  console.log("✔ anotado no diário: " + acao);
}
