// EditClau - Criado por Mateus Silva, 2026
// Editar uma ficha do banco visual (10/11/2026). Uma ficha mora em dois lugares que precisam andar juntos:
//   fichas/<categoria>.md   o bloco "## CÓDIGO · Nome" com as regras completas (é o que o Claude lê para montar)
//   catalogo.js (ITEMS)     o card resumido que o EditClau mostra (name, tom, cores, fontes, tipo, bullets…)
// lerFicha() devolve os dois; gravarFicha() troca o que vier (texto do bloco e/ou campos do card), guardando uma cópia antes,
// validando o catalogo.js e voltando tudo se algo falhar. Campos do card que não são editáveis (refs, cut, colors, src…) ficam.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const eol = (t) => (t.includes("\r\n") ? "\r\n" : "\n");
const ler = (f) => { try { return fs.readFileSync(f, "utf8"); } catch { return ""; } };
const CODIGO = /^[A-Z]{1,3}\d{2,3}$/;
const CAMPOS = ["name", "tom", "cores", "fontes", "tipo", "bullets"];

function blocoDe(texto, codigo) {
  const L = texto.split(/\r?\n/), ini = L.findIndex((l) => new RegExp("^## " + codigo + "\\b").test(l));
  if (ini < 0) return null;
  let fim = L.findIndex((l, i) => i > ini && /^#{1,2} /.test(l)); if (fim < 0) fim = L.length;
  return { L, ini, fim };
}
function itemCatalogo(texto, codigo) {
  const L = texto.split(/\r?\n/), ini = L.findIndex((l) => /^  \{ /.test(l) && new RegExp("\"?code\"?\\s*:\\s*\"" + codigo + "\"").test(l)); // aceita code: "X" e "code":"X" (cards gravados em JSON)
  if (ini < 0) return null;
  const fim = L.findIndex((l, i) => i > ini && (/^  \{ /.test(l) || /^  \/\//.test(l) || /^\];/.test(l))); if (fim < 0) return null;
  return { L, ini, fim };
}
const carregar = (texto) => vm.runInNewContext(texto + "\n;window.BANCO", { window: {} }, { timeout: 2000 });
const chave = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k));
// o item no mesmo jeito do arquivo: uma linha com os campos e, se houver, os bullets um por linha
function serializar(o) {
  const partes = Object.entries(o).filter(([k, v]) => k !== "bullets" && v !== undefined).map(([k, v]) => `${chave(k)}: ${JSON.stringify(v)}`);
  if (!Array.isArray(o.bullets) || !o.bullets.length) return [`  { ${partes.join(", ")} },`];
  return [`  { ${partes.join(", ")}, bullets: [`, ...o.bullets.map((b, i) => `    ${JSON.stringify(b)}${i < o.bullets.length - 1 ? "," : "] },"}`)];
}
function arquivosFichas(banco) { try { return fs.readdirSync(path.join(banco, "fichas")).filter((f) => f.endsWith(".md")).map((f) => "fichas/" + f); } catch { return []; } }

function lerFicha(banco, codigo) {
  if (!CODIGO.test(codigo)) throw new Error("código inválido");
  let md = null;
  for (const a of arquivosFichas(banco)) { const t = ler(path.join(banco, a)), b = blocoDe(t, codigo); if (b) { md = { arquivo: a, texto: b.L.slice(b.ini, b.fim).join("\n").replace(/\s+$/, "").replace(/\n+-{3,}$/, "") + "\n" }; break; } } // texto sem o "---" que separa da próxima ficha
  const cat = ler(path.join(banco, "catalogo.js")), item = (carregar(cat).ITEMS || []).find((i) => i.code === codigo) || null;
  if (!md && !item) throw new Error("ficha não encontrada");
  return { codigo, md, card: item ? Object.fromEntries(CAMPOS.filter((k) => k in item || k !== "tipo").map((k) => [k, item[k] ?? (k === "bullets" ? [] : "")])) : null, motor: item?.motor || "video", cat: item?.cat || null };
}

// novo = { md?: "texto do bloco", card?: { name, tom, cores, fontes, tipo, bullets[] } }
function gravarFicha(banco, codigo, novo, pastaBackup) {
  const atual = lerFicha(banco, codigo), mudou = [];
  const arqs = ["catalogo.js", ...(atual.md ? [atual.md.arquivo] : [])];
  fs.mkdirSync(pastaBackup, { recursive: true });
  for (const a of arqs) { const o = path.join(banco, a); if (fs.existsSync(o)) { const d = path.join(pastaBackup, a); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(o, d); } }
  fs.writeFileSync(path.join(pastaBackup, "LEIA-ME.md"), `# Cópia antes de editar a ficha ${codigo}\n\nPara voltar: copie estes arquivos de volta para a pasta do banco visual (mesmo caminho relativo).\n`, "utf8");
  const originais = Object.fromEntries(arqs.map((a) => [a, fs.readFileSync(path.join(banco, a))]));
  try {
    if (typeof novo.md === "string" && atual.md) {
      let txt = novo.md.replace(/\r\n/g, "\n").replace(/\s+$/, "");
      const cab = txt.split("\n")[0];
      if (!new RegExp("^## " + codigo + "\\b").test(cab)) throw new Error(`a primeira linha precisa começar com "## ${codigo}" (é ela que marca a ficha)`);
      if (txt.split("\n").slice(1).some((l) => /^#{1,2} /.test(l))) throw new Error("o texto tem outro título (# ou ##) no meio: uma ficha por vez");
      const p = path.join(banco, atual.md.arquivo), t = ler(p), b = blocoDe(t, codigo), e = eol(t);
      const resto = b.L.slice(b.fim), fecha = resto.length ? ["", "---", ""] : [""]; // separador antes da próxima ficha, como nas outras
      const semSep = txt.replace(/\n+-{3,}\s*$/, "");
      const L = [...b.L.slice(0, b.ini), ...semSep.split("\n"), ...fecha, ...resto];
      fs.writeFileSync(p, L.join(e).replace(new RegExp("(" + e + "){3,}", "g"), e + e), "utf8");
      mudou.push(atual.md.arquivo);
    }
    if (novo.card && atual.card) {
      const pc = path.join(banco, "catalogo.js"), t = ler(pc), e = eol(t), it = itemCatalogo(t, codigo);
      if (!it) throw new Error("não achei o card desta ficha no catalogo.js");
      const obj = { ...(carregar(t).ITEMS || []).find((i) => i.code === codigo) };
      for (const k of CAMPOS) {
        if (!(k in novo.card)) continue;
        if (k === "bullets") { const b = (Array.isArray(novo.card.bullets) ? novo.card.bullets : []).map((x) => String(x).trim()).filter(Boolean); if (b.length) obj.bullets = b; else delete obj.bullets; continue; }
        const v = String(novo.card[k] ?? "").trim();
        if (k === "name" && !v) throw new Error("o nome não pode ficar vazio");
        if (v) obj[k] = v; else delete obj[k];
      }
      const novoTxt = [...it.L.slice(0, it.ini), ...serializar(obj), ...it.L.slice(it.fim)].join(e);
      const conf = (carregar(novoTxt).ITEMS || []).find((i) => i.code === codigo);
      if (!conf || conf.name !== obj.name) throw new Error("o catálogo ficou inconsistente depois da troca");
      fs.writeFileSync(pc, novoTxt, "utf8");
      mudou.push("catalogo.js");
    }
  } catch (err) {
    for (const [a, buf] of Object.entries(originais)) { try { fs.writeFileSync(path.join(banco, a), buf); } catch {} }
    throw new Error("não salvei (nada foi alterado): " + err.message);
  }
  return { ok: true, mudou, backup: pastaBackup };
}

// Mover uma ficha de aba (de Vídeo para Motion, por exemplo): o bloco sai do .md da categoria atual e vai para o fim do .md
// da categoria nova, e o card no catálogo troca de motor e de categoria. O CÓDIGO NÃO MUDA (projetos e receitas que já usam a
// ficha continuam achando). Mesma segurança da edição: cópia antes, validação do catálogo, volta tudo se falhar.
const NAO_MOVE = new Set(["referencias", "novos", "ritmo"]);
function moverFicha(banco, codigo, catNova, pastaBackup) {
  const pc = path.join(banco, "catalogo.js"), cat0 = ler(pc), BANCO = carregar(cat0);
  const destino = (BANCO.CATS || []).find((c) => c.key === catNova);
  if (!destino || NAO_MOVE.has(catNova) || !destino.file || !/^fichas\/.+\.md$/.test(destino.file)) throw new Error("categoria de destino inválida");
  const item = (BANCO.ITEMS || []).find((i) => i.code === codigo);
  if (!item) throw new Error("ficha não encontrada no catálogo");
  if (item.cat === catNova) throw new Error("a ficha já está nessa categoria");
  const atual = lerFicha(banco, codigo);
  const arqs = ["catalogo.js", destino.file, ...(atual.md ? [atual.md.arquivo] : [])];
  fs.mkdirSync(pastaBackup, { recursive: true });
  for (const a of new Set(arqs)) { const o = path.join(banco, a); if (fs.existsSync(o)) { const d = path.join(pastaBackup, a); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(o, d); } }
  fs.writeFileSync(path.join(pastaBackup, "LEIA-ME.md"), `# Cópia antes de mover a ficha ${codigo} (${item.cat} -> ${catNova})\n\nPara voltar: copie estes arquivos de volta para a pasta do banco visual (mesmo caminho relativo).\n`, "utf8");
  const originais = {}; for (const a of new Set(arqs)) { const o = path.join(banco, a); originais[a] = fs.existsSync(o) ? fs.readFileSync(o) : null; }
  try {
    // 1) texto da ficha: sai do arquivo atual e entra no fim do novo (se os dois forem o mesmo arquivo, fica onde está)
    if (atual.md && atual.md.arquivo !== destino.file) {
      const po = path.join(banco, atual.md.arquivo), to = ler(po), eo = eol(to), b = blocoDe(to, codigo);
      const L = b.L.slice(0, b.ini).concat(b.L.slice(b.fim)); while (L.length && /^(\s*|-{3,})$/.test(L[L.length - 1])) L.pop();
      fs.writeFileSync(po, L.join(eo) + eo, "utf8");
      const pd = path.join(banco, destino.file), td = ler(pd), ed = td ? eol(td) : "\n";
      const limpo = td.replace(/\r\n/g, "\n").replace(/\n\(Nenhum estilo cadastrado ainda[^\n]*\)\s*$/, "\n").replace(/\s+$/, "");
      const novo = (limpo ? limpo + "\n\n---\n\n" : "") + atual.md.texto.replace(/\s+$/, "") + "\n";
      fs.mkdirSync(path.dirname(pd), { recursive: true });
      fs.writeFileSync(pd, ed === "\r\n" ? novo.replace(/\n/g, "\r\n") : novo, "utf8");
    }
    // 2) card: troca motor e categoria, mantém o resto
    const e = eol(cat0), it = itemCatalogo(cat0, codigo);
    if (!it) throw new Error("não achei o card desta ficha no catalogo.js");
    const obj = { ...item }; delete obj.motor; delete obj.cat;
    const novoObj = { motor: destino.motor || "video", cat: catNova, ...obj };
    const novoTxt = [...it.L.slice(0, it.ini), ...serializar(novoObj), ...it.L.slice(it.fim)].join(e);
    const conf = (carregar(novoTxt).ITEMS || []).find((i) => i.code === codigo);
    if (!conf || conf.cat !== catNova) throw new Error("o catálogo ficou inconsistente depois da troca");
    fs.writeFileSync(pc, novoTxt, "utf8");
  } catch (err) {
    for (const [a, buf] of Object.entries(originais)) { try { const p = path.join(banco, a); if (buf) fs.writeFileSync(p, buf); else fs.rmSync(p, { force: true }); } catch {} }
    throw new Error("não movi (nada foi alterado): " + err.message);
  }
  return { ok: true, de: item.cat, para: catNova, motor: destino.motor || "video", arquivo: destino.file, backup: pastaBackup };
}

// ---- excluir e copiar (11/11/2026): mesma segurança (cópia antes, validação do catálogo, volta tudo se falhar)
function guardar(banco, arqs, pastaBackup, titulo) {
  fs.mkdirSync(pastaBackup, { recursive: true });
  const originais = {};
  for (const a of new Set(arqs)) {
    const o = path.join(banco, a), existe = fs.existsSync(o);
    originais[a] = existe ? fs.readFileSync(o) : null;
    if (existe) { const d = path.join(pastaBackup, a); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(o, d); }
  }
  fs.writeFileSync(path.join(pastaBackup, "LEIA-ME.md"), `# ${titulo}\n\nPara voltar: copie estes arquivos de volta para a pasta do banco visual (mesmo caminho relativo).\n`, "utf8");
  return originais;
}
function voltar(banco, originais) { for (const [a, buf] of Object.entries(originais)) { try { const p = path.join(banco, a); if (buf) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, buf); } else fs.rmSync(p, { force: true }); } catch {} } }
const clipesDe = (banco, codigo) => { try { return fs.readdirSync(path.join(banco, "previews", "clips")).filter((f) => new RegExp("^" + codigo + "\\.(mp4|png|jpg|webm)$").test(f)).map((f) => "previews/clips/" + f); } catch { return []; } };
// tira o bloco "## CÓDIGO" do .md (e o "---" que sobra) e devolve o texto novo
function semBloco(texto, codigo) {
  const b = blocoDe(texto, codigo); if (!b) return null;
  const L = b.L.slice(0, b.ini).concat(b.L.slice(b.fim));
  // separador duplicado onde a ficha estava, e separador solto no fim
  const out = []; for (const l of L) { if (/^-{3,}\s*$/.test(l) && out.length && /^-{3,}\s*$/.test(out.filter((x) => x.trim()).slice(-1)[0] || "")) continue; out.push(l); }
  while (out.length && /^(\s*|-{3,})$/.test(out[out.length - 1])) out.pop();
  return out.join(eol(texto)) + eol(texto);
}

function excluirFicha(banco, codigo, pastaBackup) {
  if (!CODIGO.test(codigo)) throw new Error("código inválido");
  const pc = path.join(banco, "catalogo.js"), cat0 = ler(pc), item = (carregar(cat0).ITEMS || []).find((i) => i.code === codigo);
  let md = null; for (const a of arquivosFichas(banco)) if (blocoDe(ler(path.join(banco, a)), codigo)) { md = a; break; }
  if (!item && !md) throw new Error("ficha não encontrada");
  const clipes = clipesDe(banco, codigo), tsv = "previews/clips/cortes.tsv";
  const originais = guardar(banco, ["catalogo.js", ...(md ? [md] : []), ...clipes, ...(fs.existsSync(path.join(banco, tsv)) ? [tsv] : [])], pastaBackup, `Cópia antes de excluir a ficha ${codigo}`);
  try {
    if (originais[tsv]) { const t = originais[tsv].toString("utf8"); fs.writeFileSync(path.join(banco, tsv), t.split(/\r?\n/).filter((l) => !l.startsWith(codigo + "\t")).join("\n"), "utf8"); }
    if (md) fs.writeFileSync(path.join(banco, md), semBloco(ler(path.join(banco, md)), codigo), "utf8");
    if (item) {
      const it = itemCatalogo(cat0, codigo); if (!it) throw new Error("não achei o card desta ficha no catalogo.js");
      const novoTxt = [...it.L.slice(0, it.ini), ...it.L.slice(it.fim)].join(eol(cat0));
      if ((carregar(novoTxt).ITEMS || []).some((i) => i.code === codigo)) throw new Error("o catálogo ficou inconsistente depois da troca");
      fs.writeFileSync(pc, novoTxt, "utf8");
    }
    for (const c of clipes) fs.rmSync(path.join(banco, c), { force: true });
  } catch (err) { voltar(banco, originais); throw new Error("não excluí (nada foi alterado): " + err.message); }
  return { ok: true, codigo, backup: pastaBackup };
}

// prefixo dos códigos de cada categoria (para categoria ainda vazia); com fichas, vale o prefixo que elas já usam
const PREFIXO = { legendas: "L", layouts: "C", transicoes: "T", efeitos: "E", paletas: "P", ganchos: "G", "estilos-m": "MS", "prompts-m": "PM", "paletas-d": "PD", "tipografia-d": "TD", "texturas-d": "TXD", "elementos-d": "ED", "composicao-d": "CD", "kits-d": "KD" };
function proximoCodigo(BANCO, cat) {
  const cods = (BANCO.ITEMS || []).filter((i) => i.cat === cat).map((i) => /^([A-Z]{1,3})(\d{2,3})$/.exec(i.code)).filter(Boolean);
  const conta = {}; for (const m of cods) conta[m[1]] = (conta[m[1]] || 0) + 1;
  const pre = Object.entries(conta).sort((a, b) => b[1] - a[1])[0]?.[0] || PREFIXO[cat];
  if (!pre) throw new Error("não sei o prefixo dos códigos desta categoria");
  const usados = new Set((BANCO.ITEMS || []).map((i) => i.code));
  // série de 3 dígitos (ex.: PM001–PM240): o próximo vem depois do maior, com 3 dígitos (19/11/2026)
  const tres = (BANCO.ITEMS || []).map((i) => new RegExp("^" + pre + "(\\d{3})$").exec(i.code)).filter(Boolean).map((m) => +m[1]);
  if (tres.length) { for (let n = Math.max(...tres) + 1; n < 1000; n++) { const c = pre + String(n).padStart(3, "0"); if (!usados.has(c)) return c; } throw new Error("acabaram os códigos livres de " + pre); }
  const nums = (BANCO.ITEMS || []).map((i) => new RegExp("^" + pre + "(\\d{2})$").exec(i.code)).filter(Boolean).map((m) => +m[1]);
  const autorais = nums.filter((n) => n < 50); // 50+ é a faixa das fichas Base: a cópia é autoral, fica abaixo de 50 enquanto couber
  for (let n = (autorais.length ? Math.max(...autorais) : 0) + 1; n < 50; n++) { const c = pre + String(n).padStart(2, "0"); if (!usados.has(c)) return c; }
  for (let n = 1; n < 100; n++) { const c = pre + String(n).padStart(2, "0"); if (!usados.has(c)) return c; }
  throw new Error("acabaram os códigos livres de " + pre);
}
function copiarFicha(banco, codigo, catNova, pastaBackup) {
  const pc = path.join(banco, "catalogo.js"), cat0 = ler(pc), BANCO = carregar(cat0);
  const destino = (BANCO.CATS || []).find((c) => c.key === catNova);
  if (!destino || NAO_MOVE.has(catNova) || !destino.file || !/^fichas\/.+\.md$/.test(destino.file)) throw new Error("categoria de destino inválida");
  const item = (BANCO.ITEMS || []).find((i) => i.code === codigo);
  if (!item) throw new Error("ficha não encontrada no catálogo");
  const novo = proximoCodigo(BANCO, catNova), atual = lerFicha(banco, codigo), clipes = clipesDe(banco, codigo);
  const destClipes = clipes.map((c) => c.replace(new RegExp("/" + codigo + "\\."), "/" + novo + "."));
  const originais = guardar(banco, ["catalogo.js", destino.file, ...destClipes], pastaBackup, `Cópia antes de copiar a ficha ${codigo} para ${catNova} (${novo})`);
  try {
    if (atual.md) { // o texto vai para o fim do .md da aba de destino, com o código novo no título
      const pd = path.join(banco, destino.file), td = ler(pd), ed = td ? eol(td) : "\n";
      const L = atual.md.texto.replace(/\s+$/, "").split("\n");
      L[0] = L[0].replace(new RegExp("^## " + codigo + "\\b"), "## " + novo);
      L.splice(1, 0, "", `*Cópia de ${codigo} (${new Date().toLocaleDateString("pt-BR")}).*`);
      const limpo = td.replace(/\r\n/g, "\n").replace(/\n\(Nenhum estilo cadastrado ainda[^\n]*\)\s*$/, "\n").replace(/\s+$/, "");
      const txt = (limpo ? limpo + "\n\n---\n\n" : "") + L.join("\n") + "\n";
      fs.mkdirSync(path.dirname(pd), { recursive: true });
      fs.writeFileSync(pd, ed === "\r\n" ? txt.replace(/\n/g, "\r\n") : txt, "utf8");
    }
    // card: logo depois do último card da categoria de destino (ou no fim de ITEMS)
    const t = ler(pc), e = eol(t), L = t.split(/\r?\n/), o = { ...item }; delete o.motor; delete o.cat; delete o.code;
    const novoObj = { motor: destino.motor || "video", cat: catNova, code: novo, ...o, copiaDe: codigo, cadastrada: new Date().toISOString() };
    const ITENS = carregar(t).ITEMS || [], ultimo = [...ITENS].reverse().find((i) => i.cat === catNova);
    let pos;
    if (ultimo) { const it = itemCatalogo(t, ultimo.code); pos = it.fim; }
    else { const ini = L.findIndex((l) => /^const ITEMS\s*=\s*\[/.test(l)); pos = L.findIndex((l, i) => i > ini && /^\];/.test(l)); }
    if (pos < 0) throw new Error("não achei onde pôr o card no catalogo.js");
    const novoTxt = [...L.slice(0, pos), ...serializar(novoObj), ...L.slice(pos)].join(e);
    const conf = (carregar(novoTxt).ITEMS || []).find((i) => i.code === novo);
    if (!conf || conf.cat !== catNova || !(carregar(novoTxt).ITEMS || []).some((i) => i.code === codigo)) throw new Error("o catálogo ficou inconsistente depois da cópia");
    fs.writeFileSync(pc, novoTxt, "utf8");
    clipes.forEach((c, k) => fs.copyFileSync(path.join(banco, c), path.join(banco, destClipes[k])));
  } catch (err) { voltar(banco, originais); throw new Error("não copiei (nada foi alterado): " + err.message); }
  return { ok: true, de: codigo, codigo: novo, cat: catNova, motor: destino.motor || "video", backup: pastaBackup };
}

// data de cadastro de cada ficha (para ordenar): o campo cadastrada do card, a data do novos.json, ou a criação do clipe de prévia
function datasFichas(banco, novos) {
  const out = {};
  try { for (const f of fs.readdirSync(path.join(banco, "previews", "clips"))) { const m = /^([A-Z]{1,3}\d{2,3})\.\w+$/.exec(f); if (m) { const st = fs.statSync(path.join(banco, "previews", "clips", f)); const t = Math.min(st.birthtimeMs || Infinity, st.mtimeMs); out[m[1]] = Math.min(out[m[1]] || Infinity, t); } } } catch {}
  for (const d of novos || []) { const t = Date.parse(d.cadastrada || ""); if (d.status !== "cadastrado" || !t) continue; for (const c of String(d.codigo || "").replace(/\([^)]*\)/g, "").match(/\b[A-Z]{1,3}\d{2,3}\b/g) || []) out[c] = t; }
  try { for (const i of carregar(ler(path.join(banco, "catalogo.js"))).ITEMS || []) { const t = Date.parse(i.cadastrada || ""); if (t) out[i.code] = t; } } catch {}
  return out;
}

module.exports = { lerFicha, gravarFicha, moverFicha, excluirFicha, copiarFicha, datasFichas, blocoDe, itemCatalogo };
