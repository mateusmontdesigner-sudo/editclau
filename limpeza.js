// EditClau - Criado por Mateus Silva, 2026
// Confere se a gravação original sai limpa: nada por cima da filmagem fora do trecho em que um efeito
// ou gráfico pedido aparece. Pega grão, vinheta, escurecimento, overlays, HUD de cantos, filtros e
// blends que ficam ligados o vídeo inteiro (ou quase), que é o que suja o vídeo e obriga o editor a
// limpar no Premiere. Análise do código do projeto, sem render.
//
// Uso:  node limpeza.js "<pasta do projeto>" [--json]
// Sai com código 1 se houver problema. Um elemento de propósito (ex.: ficha que pede o vídeo inteiro
// em P&B, ou o editor pediu) passa com o atributo data-limpeza="ok: motivo" no próprio elemento.
const fs = require("fs");
const path = require("path");

const dir = path.resolve(process.argv[2] || process.cwd()).replace(/[\\/]+$/, "");
const comoJson = process.argv.includes("--json");

const VAZIOS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const EFEITO_NOME = /(grain|grao|gr[aã]o|noise|ruido|vign|vinheta|escur|dark|shade|overlay|film|dust|poeira|scan|crt|leak|luz|light|glow|bloom|haze|nevoa|fog|tint|wash|color|cor-|textur|paper|halftone|retic|vhs|lut|grade|flare|bokeh|particle|partic|sparkle)/i;
const HUD_NOME = /(hud|timecode|\btc\b|\brec\b|corner|canto|cantoneira|bracket|crop-?mark|frame-?mark|moldura|meta(dados)?|viewfinder|visor|safe-?area|ruler|regua|grid-?over|guide)/i;
const FILTRO_COR = /\b(grayscale|sepia|saturate|hue-rotate|brightness|contrast|invert)\s*\(/i;
const LIMITE_QUASE_TODO = 0.85; // efeito em mais de 85% do vídeo conta como "vídeo inteiro"

// ---------- leitura do HTML (parser simples com pilha, suficiente para os projetos HyperFrames)
function lerAttrs(s) {
  const a = {};
  for (const m of s.matchAll(/([\w:@.-]+)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) a[m[1].toLowerCase()] = m[3] ?? m[4] ?? m[5] ?? "";
  return a;
}
function parse(html) {
  const els = [];
  const pilha = [];
  const linhaDe = (i) => html.slice(0, i).split("\n").length;
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|<style[^>]*>([\s\S]*?)<\/style>/g;
  let m;
  const estilos = [];
  // estilos primeiro (o regex geral não entra no conteúdo do <style>)
  for (const s of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) estilos.push({ css: s[1], linha: linhaDe(s.index) });
  const semEstilo = html.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, (x) => x.replace(/[^\n]/g, " ")).replace(/<script[^>]*>[\s\S]*?<\/script>/gi, (x) => x.replace(/[^\n]/g, " "));
  while ((m = re.exec(semEstilo))) {
    if (m[0].startsWith("<!--") || !m[2]) continue;
    const tag = m[2].toLowerCase();
    if (m[1]) { // fecha
      for (let k = pilha.length - 1; k >= 0; k--) if (pilha[k].tag === tag) { pilha.length = k; break; }
      continue;
    }
    const attrs = lerAttrs(m[3] || "");
    const el = { tag, attrs, id: attrs.id || "", classes: (attrs.class || "").split(/\s+/).filter(Boolean), linha: linhaDe(m.index), pai: pilha[pilha.length - 1] || null, filhos: 0, texto: false };
    if (el.pai) el.pai.filhos++;
    els.push(el);
    const auto = /\/\s*$/.test(m[3] || "") || VAZIOS.has(tag);
    if (!auto) pilha.push(el);
    // texto direto logo depois da tag de abertura
    const depois = semEstilo.slice(re.lastIndex, re.lastIndex + 200);
    if (/^\s*[^<\s]/.test(depois)) el.texto = true;
  }
  const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map((s) => s[1]).join("\n");
  return { els, estilos, scripts };
}

// ---------- CSS: regras simples (seletor → declarações), achatando @media
function lerCss(css) {
  const regras = [];
  const limpo = css.replace(/\/\*[\s\S]*?\*\//g, "");
  // remove @keyframes (o conteúdo não é seletor)
  const semKf = limpo.replace(/@(-webkit-)?keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
  for (const m of semKf.replace(/@media[^{]*\{/g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const decl = {};
    for (const d of m[2].split(";")) { const i = d.indexOf(":"); if (i > 0) decl[d.slice(0, i).trim().toLowerCase()] = d.slice(i + 1).trim(); }
    for (const sel of m[1].split(",")) { const s = sel.trim(); if (s) regras.push({ sel: s, decl }); }
  }
  return regras;
}
// casa só a última parte do seletor (aproximação boa para os projetos)
function casa(sel, el) {
  const pseudo = /::?(before|after)\s*$/i.test(sel) ? sel.match(/::?(before|after)\s*$/i)[1].toLowerCase() : null;
  const ult = sel.replace(/::?[\w-]+(\([^)]*\))?/g, "").trim().split(/[\s>+~]+/).pop() || "";
  if (!ult || ult === "*") return false;
  const tag = (ult.match(/^[a-zA-Z][\w-]*/) || [""])[0].toLowerCase();
  const ids = [...ult.matchAll(/#([\w-]+)/g)].map((x) => x[1]);
  const cls = [...ult.matchAll(/\.([\w-]+)/g)].map((x) => x[1]);
  const attrs = [...ult.matchAll(/\[([\w-]+)(?:[~|^$*]?=["']?([^"'\]]*)["']?)?\]/g)];
  if (tag && tag !== el.tag) return false;
  if (ids.some((i) => i !== el.id)) return false;
  if (cls.some((c) => !el.classes.includes(c))) return false;
  if (attrs.some(([, n, v]) => !(n in el.attrs) || (v !== undefined && v !== "" && !String(el.attrs[n]).includes(v)))) return false;
  if (!tag && !ids.length && !cls.length && !attrs.length) return false;
  return pseudo || true;
}

// ---------- análise
const num = (v) => (v === undefined || v === "" ? null : Number(v));
function janela(el) {
  for (let e = el; e; e = e.pai) {
    const s = num(e.attrs["data-start"]), d = num(e.attrs["data-duration"]);
    if (s !== null && d !== null && !Number.isNaN(s) && !Number.isNaN(d)) return { ini: s, fim: s + d, de: e === el ? "próprio" : (e.id ? "#" + e.id : e.tag) };
  }
  return null;
}
const nomeEl = (el) => `<${el.tag}${el.id ? ` id="${el.id}"` : ""}${el.classes.length ? ` class="${el.classes.join(" ")}"` : ""}>`;
const liberado = (el) => { for (let e = el; e; e = e.pai) if (/^ok/i.test(e.attrs["data-limpeza"] || "")) return e.attrs["data-limpeza"]; return null; };

function telaCheia(d) {
  const pos = /absolute|fixed/.test(d.position || "");
  const inset = d.inset !== undefined && /^-?\d|^0/.test(d.inset);
  const cheio = (/100%|100v[wh]/.test(d.width || "") && /100%|100v[wh]/.test(d.height || "")) || (d.top !== undefined && d.left !== undefined && d.right !== undefined && d.bottom !== undefined);
  return pos && (inset || cheio);
}
function pinta(d) {
  const bg = (d.background || "") + " " + (d["background-image"] || "") + " " + (d["background-color"] || "");
  const motivos = [];
  if (/gradient|url\(|rgba?\(|hsla?\(|#[0-9a-f]{3,8}\b|black|white/i.test(bg) && !/^\s*(transparent|none)\s*$/i.test(bg.trim())) motivos.push(/feTurbulence|noise/i.test(bg) ? "ruído/grão" : /radial-gradient/i.test(bg) ? "vinheta/escurecimento" : "camada de cor");
  if (d["mix-blend-mode"] && !/normal/.test(d["mix-blend-mode"])) motivos.push(`blend ${d["mix-blend-mode"]}`);
  if (d["backdrop-filter"] && !/none/.test(d["backdrop-filter"])) motivos.push(`backdrop-filter ${d["backdrop-filter"]}`);
  if (/inset/.test(d["box-shadow"] || "")) motivos.push("sombra interna");
  if (d.filter && !/none/.test(d.filter)) motivos.push(`filter ${d.filter}`);
  return motivos;
}

// sobreGravacao: false = arquivo sem gravação por baixo (motion puro, ou composição sem <video> montada com
// tempo próprio no index): aí só os avisos de HUD valem, porque o tempo da composição já limita o efeito.
function analisar(arq, html, total, sobreGravacao) {
  const { els, estilos, scripts } = parse(html);
  // camada que a animação deixa invisível fora do momento dela (ex.: flash com opacity 0 e só um pico)
  const escondidaPorJs = (el) => {
    const alvos = [el.id && "#" + el.id, ...el.classes.map((c) => "." + c)].filter(Boolean).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    return alvos.some((a) => new RegExp(`["'\`]${a}["'\`]\\s*,\\s*\\{[^}]*\\b(opacity|autoAlpha)\\s*:\\s*0\\b`).test(scripts));
  };
  const contemVideo = (el) => els.some((v) => { if (v.tag !== "video") return false; for (let e = v.pai; e; e = e.pai) if (e === el) return true; return false; });
  const gradeAtiva = (v) => { if (!v) return false; try { const g = JSON.parse(v); return !!g.preset || Object.values(g.adjust || {}).some((x) => Number(x) !== 0); } catch { return v.trim() !== "" && v.trim() !== "{}"; } };
  const regras = estilos.flatMap((e) => lerCss(e.css));
  const probs = [];
  const add = (el, tipo, msg, sev = "erro") => {
    if (!sobreGravacao && tipo !== "HUD/cantos") return;
    if (!sobreGravacao) sev = "aviso";
    const lib = liberado(el);
    probs.push({ arquivo: arq, linha: el.linha, elemento: nomeEl(el), tipo, msg, sev: lib ? "liberado" : sev, liberado: lib || undefined });
  };
  const efetivo = (el, pseudo) => {
    const d = {};
    for (const r of regras) { const c = casa(r.sel, el); if (c && (pseudo ? c === pseudo : c === true)) Object.assign(d, r.decl); }
    if (!pseudo && el.attrs.style) for (const p of el.attrs.style.split(";")) { const i = p.indexOf(":"); if (i > 0) d[p.slice(0, i).trim().toLowerCase()] = p.slice(i + 1).trim(); }
    return d;
  };
  const filmagens = els.filter((e) => e.tag === "video");
  for (const el of els) {
    if (["html", "head", "body", "script", "style", "audio", "source", "link", "meta", "title"].includes(el.tag)) continue;
    const j = janela(el);
    const quaseTodo = j && total > 0 && (Math.min(j.fim, total) - Math.max(j.ini, 0)) / total >= LIMITE_QUASE_TODO;
    const semTempo = !j || quaseTodo;
    const nome = `${el.id} ${el.classes.join(" ")}`;
    const d = efetivo(el, null);
    const ehFilmagem = el.tag === "video";

    // 0) grade de cor e shaders do HyperFrames (data-color-grading, data-vfx-chain) na gravação
    if (gradeAtiva(el.attrs["data-color-grading"]) && (ehFilmagem || contemVideo(el)))
      add(el, "grade de cor na gravação", `data-color-grading muda exposição/contraste/cor da filmagem. Cor só como efeito de ficha, no trecho dela e em camada separável (regras/montagem.md).`);
    if ((el.attrs["data-vfx-chain"] || el.attrs["data-vfx-for"]) && semTempo && (ehFilmagem || contemVideo(el) || el.attrs["data-vfx-for"]))
      add(el, "efeito de shader na gravação", "data-vfx-chain/data-vfx-for aplica efeito nos pixels da filmagem sem limite de tempo. Dê ao efeito o tempo do trecho.");

    // 1) filtro de cor/opacidade na própria filmagem
    if (ehFilmagem) {
      if (d.filter && FILTRO_COR.test(d.filter)) add(el, "filtro na filmagem", `filtro de cor na gravação (${d.filter}). Cor só como efeito de ficha, no trecho dela e em camada separável (regras/montagem.md).`);
      if (d["mix-blend-mode"] && !/normal/.test(d["mix-blend-mode"])) add(el, "filtro na filmagem", `blend ${d["mix-blend-mode"]} na gravação.`);
      if (d.opacity !== undefined && Number(d.opacity) < 1 && Number(d.opacity) > 0) add(el, "filtro na filmagem", `gravação com opacidade ${d.opacity} (fica lavada/escura).`, "aviso");
      continue;
    }

    // 2) camada pintada em tela cheia por cima, sem tempo (ou no vídeo quase inteiro)
    const folha = el.filhos === 0 && !el.texto;
    const marcadoEfeito = (el.attrs["data-faixa"] || "") === "efeitos" || EFEITO_NOME.test(nome);
    const motivos = pinta(d);
    if (semTempo && telaCheia(d) && motivos.length && (folha || marcadoEfeito)) {
      if (d.opacity !== undefined && Number(d.opacity) === 0 || escondidaPorJs(el)) {
        add(el, "camada escondida pela animação", `${motivos.join(", ")} em tela cheia no vídeo inteiro, deixada invisível pela animação fora do momento dela. Funciona, mas é frágil: prefira data-start/data-duration só no pico do efeito.`, "aviso");
        continue;
      }
      add(el, quaseTodo ? "efeito no vídeo quase inteiro" : "camada no vídeo inteiro", `${motivos.join(", ")} em tela cheia ${quaseTodo ? `de ${j.ini}s a ${j.fim}s (≥ 85% do vídeo)` : "sem data-start/data-duration (fica do primeiro ao último quadro)"}. Dê a ele o tempo do trecho em que o efeito aparece.`);
      continue;
    }
    // efeito marcado sem tempo, mesmo sem ver a pintura no CSS (pode vir de JS)
    if (!j && (el.attrs["data-faixa"] || "") === "efeitos" && folha) add(el, "efeito sem tempo", "marcado como efeito, mas sem data-start/data-duration: se pintar algo, fica no vídeo inteiro.", "aviso");

    // 3) pseudo-elementos ::before/::after pintando por cima
    for (const ps of ["before", "after"]) {
      const dp = efetivo(el, ps);
      if (Object.keys(dp).length && semTempo && telaCheia(dp) && pinta(dp).length && (el.filhos > 0 || filmagens.some((v) => { for (let e = v; e; e = e.pai) if (e === el) return true; return false; })))
        add(el, "camada no vídeo inteiro", `::${ps} pinta ${pinta(dp).join(", ")} em tela cheia sobre o conteúdo, sem tempo.`);
    }

    // 4) HUD, cantoneiras, metadados e réguas sem tempo ("cara de IA")
    if (semTempo && HUD_NOME.test(nome) && !/cap|legenda|caption/i.test(nome)) add(el, "HUD/cantos", "moldura, metadados ou marcas de canto ligados o vídeo inteiro. Só se a ficha pedir, e no trecho dela.");

    // 5) filtro aplicado num contêiner que tem a filmagem dentro
    if (d.filter && FILTRO_COR.test(d.filter) && filmagens.some((v) => { for (let e = v.pai; e; e = e.pai) if (e === el) return true; return false; }) && semTempo)
      add(el, "filtro na filmagem", `filtro de cor (${d.filter}) num contêiner que tem a gravação dentro, sem tempo.`);
  }
  // 6) html/body/raiz com filtro
  for (const r of regras) if (/^(html|body|:root)\b/.test(r.sel) && ((r.decl.filter && FILTRO_COR.test(r.decl.filter)) || (r.decl["backdrop-filter"]))) probs.push({ arquivo: arq, linha: 0, elemento: r.sel, tipo: "filtro na filmagem", msg: `filtro na página inteira (${r.decl.filter || r.decl["backdrop-filter"]}).`, sev: "erro" });
  return probs;
}

function duracaoTotal(html) {
  let t = 0;
  const raiz = html.match(/data-composition-id[^>]*data-duration="([\d.]+)"|data-duration="([\d.]+)"[^>]*data-composition-id/);
  if (raiz) t = Number(raiz[1] || raiz[2]);
  for (const m of html.matchAll(/data-start="([\d.]+)"[^>]*?data-duration="([\d.]+)"/g)) t = Math.max(t, Number(m[1]) + Number(m[2]));
  return t;
}

function main() {
  const idx = path.join(dir, "index.html");
  if (!fs.existsSync(idx)) { console.error("Sem index.html em " + dir); process.exit(2); }
  const htmlIdx = fs.readFileSync(idx, "utf8");
  const total = duracaoTotal(htmlIdx);
  const arquivos = [["index.html", htmlIdx]];
  const comp = path.join(dir, "compositions");
  if (fs.existsSync(comp)) for (const f of fs.readdirSync(comp)) if (f.endsWith(".html") && !f.startsWith("_")) arquivos.push(["compositions/" + f, fs.readFileSync(path.join(comp, f), "utf8")]);
  // trilho de animação (04/12/2026): projeto sem bruto (briefing.trilho "animacao" no MONTAGEM.json ou data-trilho="animacao"
  // no index.html). Os <video> dele são clipes de animação ou de IA, não gravação: vale como motion puro (só os avisos de HUD).
  let montagem = null; try { montagem = JSON.parse(fs.readFileSync(path.join(dir, "MONTAGEM.json"), "utf8")); } catch {}
  const animacao = /data-trilho\s*=\s*["']animacao["']/i.test(htmlIdx) || montagem?.briefing?.trilho === "animacao" || (!montagem?.briefing?.trilho && montagem?.briefing?.tipo === "animacao");
  const temVideo = (h) => !animacao && /<video\b/i.test(h.replace(/<!--[\s\S]*?-->/g, ""));
  const temGravacao = arquivos.some(([, h]) => temVideo(h));
  const probs = arquivos.flatMap(([a, h]) => analisar(a, h, a === "index.html" ? total : duracaoTotal(h), a === "index.html" ? temGravacao : temVideo(h)));
  const erros = probs.filter((p) => p.sev === "erro"), avisos = probs.filter((p) => p.sev === "aviso"), libs = probs.filter((p) => p.sev === "liberado");
  if (comoJson) { console.log(JSON.stringify({ projeto: dir, duracao: total, limpo: !erros.length, erros, avisos, liberados: libs }, null, 1)); }
  else {
    console.log(`Limpeza da gravação · ${path.basename(dir)} · ${total.toFixed(1)} s${temGravacao ? "" : animacao ? " · trilho de animação (sem bruto): só os avisos de HUD valem" : " · sem gravação (motion puro): só os avisos de HUD valem"}`);
    if (!probs.length) console.log("OK: nada por cima da gravação fora dos trechos dos efeitos.");
    for (const p of [...erros, ...avisos, ...libs]) console.log(`${p.sev === "erro" ? "✗" : p.sev === "aviso" ? "!" : "·"} ${p.arquivo}:${p.linha} ${p.elemento} — ${p.tipo}: ${p.msg}${p.liberado ? ` [liberado: ${p.liberado}]` : ""}`);
    if (erros.length) console.log(`\n${erros.length} problema(s): corrija antes de entregar (regras/montagem.md › Gravação limpa).`);
  }
  process.exit(erros.length ? 1 : 0);
}
main();
