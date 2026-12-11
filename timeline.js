// EditClau - Criado por Mateus Silva, 2026
// Timeline editável da revisão: aplica no HTML do projeto (index.html ou a cena) o que o editor faz na timeline do EditClau
// e registra cada mudança em AJUSTES-TIMELINE.json, que o Claude lê como "feito pelo editor, não desfazer" (regras/revisao.md).
//
// Operações (o bloco vem do faixas.js com `ed`: arquivo, posição e impressão digital da tag):
//   mover  { ini }            novo início no vídeo (s)            → data-start
//   inicio { ini }            apara o começo (mídia)              → data-start, data-media-start, data-duration
//   fim    { fim }            apara o fim                         → data-duration
//   cortar { t }              divide a mídia em dois no tempo t   → clona o <audio>/<video>
//   faixa  { faixa }          troca de faixa                      → data-faixa
// Antes de gravar, guarda a versão anterior do arquivo em .editclau-timeline/ para "Desfazer". Só Node (sem shell).
const fs = require("fs");
const path = require("path");
const { attr, num, arvore, normFaixa } = require("./faixas-core");
const { hashTag } = require("./faixas");

const LOG = "AJUSTES-TIMELINE.json";
const PASTA_UNDO = ".editclau-timeline";
const FAIXAS_VISUAIS = ["efeitos", "legendas", "textos", "graficos", "fundos", "textos-graficos"];
const FAIXAS_SOM = ["voz", "trilha", "sfx"];
const NOMES = { efeitos: "Efeitos", legendas: "Legendas", textos: "Textos", graficos: "Gráficos", fundos: "Fundos", "textos-graficos": "Sem marca", voz: "Voz", trilha: "Trilha", sfx: "Efeitos sonoros" };

const r3 = (x) => Math.round(x * 1000) / 1000;
const fmt = (s) => { const m = Math.floor(s / 60), r = s - m * 60; return `${String(m).padStart(2, "0")}:${r.toFixed(2).padStart(5, "0")}`; };
const erro = (msg, code = 400) => Object.assign(new Error(msg), { code });

// troca (ou cria/remove) um atributo numa tag de abertura, sem mexer no resto
function setAttr(tag, nome, valor) {
  const re = new RegExp(`\\s${nome}\\s*=\\s*"[^"]*"`);
  if (valor == null) return tag.replace(re, "");
  const novo = ` ${nome}="${valor}"`;
  return re.test(tag) ? tag.replace(re, novo) : tag.replace(/\s*(\/?)>$/, `${novo}$1>`);
}

function lerLog(dir) {
  try { const j = JSON.parse(fs.readFileSync(path.join(dir, LOG), "utf8")); if (Array.isArray(j.ajustes)) return j; } catch {}
  return { versao: 1, leiaMe: "Mudanças que o EDITOR fez na timeline do EditClau (já aplicadas no HTML). Claude: não desfaça nem refaça nada daqui; mexa só no que as notas do REVISAO.json pedirem. Se uma nota conflitar com um ajuste, avise na resposta.", ajustes: [] };
}
function gravarLog(dir, log) {
  log.atualizado = new Date().toISOString();
  fs.writeFileSync(path.join(dir, LOG), JSON.stringify(log, null, 2), "utf8");
}

// localiza o elemento pela posição e confere a impressão digital: se o arquivo mudou (Claude editou, outra aba), recusa
function achar(html, pos, h) {
  const no = arvore(html).find((n) => n.ini === pos);
  if (!no || hashTag(no.tag) !== h) throw erro("o projeto mudou desde que a timeline foi carregada; recarreguei as faixas, tente de novo", 409);
  return no;
}
// fim do elemento inteiro (<audio …>…</audio>) para clonar; só para audio/video simples
function fimElemento(html, no) {
  const m = html.slice(no.fimTag).match(new RegExp(`^(?:\\s*<source\\b[^>]*>)*\\s*</${no.nome}>`, "i"));
  if (!m) throw erro(`não consegui dividir este ${no.nome} (estrutura diferente da esperada)`);
  return no.fimTag + m[0].length;
}
const idUnico = (html, base) => { let i = 2; while (new RegExp(`\\sid="${base}-${i}"`).test(html)) i++; return `${base}-${i}`; };

function editar(dir, b) {
  const ed = b.ed || {}, op = b.op;
  if (!ed.arq || /(^|[\\/])\.\.([\\/]|$)/.test(ed.arq) || path.isAbsolute(ed.arq)) throw erro("bloco sem arquivo válido");
  if (!(ed.ops || []).includes(op)) throw erro("esta operação não vale para este bloco");
  const arq = path.join(dir, ed.arq);
  if (!fs.existsSync(arq) || !/\.html?$/i.test(arq)) throw erro("arquivo do bloco não existe");
  const antes = fs.readFileSync(arq, "utf8");
  let html = antes, descricao = "", de = {}, para = {};
  const nomeBloco = b.nome || "elemento";
  const trocaTag = (no, tag) => { html = html.slice(0, no.ini) + tag + html.slice(no.fimTag); };

  if (op === "faixa") {
    const alvo = normFaixa(String(b.faixa || ""));
    const no = achar(html, ed.fpos, ed.fh);
    const som = no.nome === "audio";
    if (!(som ? FAIXAS_SOM : FAIXAS_VISUAIS).includes(alvo)) throw erro(som ? "som só vai para Voz, Trilha ou Efeitos sonoros" : "essa faixa não aceita este elemento");
    de = { faixa: b.faixaAtual || normFaixa(attr(no.tag, "data-faixa")) || "" }; para = { faixa: alvo };
    trocaTag(no, setAttr(no.tag, "data-faixa", alvo));
    descricao = `Passou "${nomeBloco}" de ${NOMES[de.faixa] || de.faixa || "sem faixa"} para ${NOMES[alvo]}`;
  } else {
    const no = achar(html, ed.pos, ed.h);
    const off = num(ed.off), ini0 = off + num(attr(no.tag, "data-start")), d0 = attr(no.tag, "data-duration") != null ? num(attr(no.tag, "data-duration")) : num(b.dur);
    const rate = num(attr(no.tag, "data-playback-rate"), 1), ms0 = num(attr(no.tag, "data-media-start"));
    de = { ini: r3(ini0), dur: r3(d0) };
    if (op === "mover") {
      const ini = Math.max(0, num(b.ini));
      trocaTag(no, setAttr(no.tag, "data-start", r3(ini - off)));
      para = { ini: r3(ini), dur: r3(d0) };
      descricao = `Moveu "${nomeBloco}" de ${fmt(ini0)} para ${fmt(ini)}`;
    } else if (op === "fim") {
      const dur = num(b.fim) - ini0;
      if (dur < 0.04) throw erro("ficaria curto demais");
      trocaTag(no, setAttr(no.tag, "data-duration", r3(dur)));
      para = { ini: r3(ini0), dur: r3(dur) };
      descricao = `Aparou o fim de "${nomeBloco}": ${d0.toFixed(2)} s → ${dur.toFixed(2)} s (termina em ${fmt(ini0 + dur)})`;
    } else if (op === "inicio") {
      let ini = num(b.ini), delta = ini - ini0;
      if (ms0 + delta * rate < 0) { delta = -ms0 / rate; ini = ini0 + delta; } // não dá para começar antes do começo do arquivo
      const dur = d0 - delta;
      if (dur < 0.04) throw erro("ficaria curto demais");
      let tag = setAttr(no.tag, "data-start", r3(ini - off));
      tag = setAttr(tag, "data-media-start", r3(ms0 + delta * rate));
      tag = setAttr(tag, "data-duration", r3(dur));
      trocaTag(no, tag);
      para = { ini: r3(ini), dur: r3(dur) };
      descricao = `Aparou o começo de "${nomeBloco}": começa em ${fmt(ini)} (antes ${fmt(ini0)})`;
    } else if (op === "cortar") {
      const t = num(b.t);
      if (t <= ini0 + 0.04 || t >= ini0 + d0 - 0.04) throw erro("ponha o cursor dentro do bloco para dividir");
      const fimEl = fimElemento(html, no), el = html.slice(no.ini, fimEl), resto = el.slice(no.tag.length);
      const som = no.nome === "audio";
      let t1 = setAttr(no.tag, "data-duration", r3(t - ini0));
      if (som) t1 = setAttr(t1, "data-fade-out", "0.015");
      const id0 = attr(no.tag, "id") || no.nome;
      let t2 = setAttr(no.tag, "id", idUnico(html, id0));
      t2 = setAttr(t2, "data-hf-id", null); // id interno do HyperFrames não pode repetir; ele cria outro
      t2 = setAttr(t2, "data-start", r3(t - off));
      t2 = setAttr(t2, "data-media-start", r3(ms0 + (t - ini0) * rate));
      t2 = setAttr(t2, "data-duration", r3(ini0 + d0 - t));
      if (som) t2 = setAttr(t2, "data-fade-in", "0.015");
      html = html.slice(0, no.ini) + t1 + resto + "\n" + t2 + resto + html.slice(fimEl);
      para = { cortadoEm: r3(t) };
      descricao = `Dividiu "${nomeBloco}" em ${fmt(t)} (a segunda parte virou "${attr(t2, "id")}")`;
    } else throw erro("operação desconhecida");
  }

  // guarda a versão anterior para o Desfazer e grava
  const log = lerLog(dir), n = (log.ajustes.reduce((m, a) => Math.max(m, a.n || 0), 0)) + 1;
  const undo = path.join(dir, PASTA_UNDO, String(n));
  fs.mkdirSync(undo, { recursive: true });
  fs.writeFileSync(path.join(undo, "antes.html"), antes, "utf8");
  fs.writeFileSync(arq, html, "utf8");
  log.ajustes.push({ n, em: new Date().toISOString(), op, arquivo: ed.arq, elemento: nomeBloco, faixa: b.faixaAtual || null, de, para, texto: descricao, hashDepois: hashTag(html) });
  gravarLog(dir, log);
  return { ok: true, n, texto: descricao };
}

// desfaz o último ajuste: só se o arquivo continua como o ajuste deixou (senão apagaria o que outra pessoa fez depois)
function desfazer(dir) {
  const log = lerLog(dir), a = log.ajustes[log.ajustes.length - 1];
  if (!a) throw erro("não há ajuste da timeline para desfazer");
  const arq = path.join(dir, a.arquivo), undo = path.join(dir, PASTA_UNDO, String(a.n), "antes.html");
  if (!fs.existsSync(undo)) throw erro("a cópia de antes deste ajuste sumiu; não dá para desfazer");
  if (hashTag(fs.readFileSync(arq, "utf8")) !== a.hashDepois) throw erro("o arquivo mudou depois deste ajuste (o Claude ou outra edição); desfazer agora apagaria essa mudança", 409);
  fs.writeFileSync(arq, fs.readFileSync(undo, "utf8"), "utf8");
  fs.rmSync(path.dirname(undo), { recursive: true, force: true });
  log.ajustes.pop();
  gravarLog(dir, log);
  return { ok: true, texto: a.texto };
}

module.exports = { editar, desfazer, lerLog, LOG, PASTA_UNDO };
