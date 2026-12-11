// EditClau - Criado por Mateus Silva, 2026
// Desfazer o cadastro de uma referência nova do banco visual (09/11/2026).
// Uma referência cadastrada pelo Claude deixa rastros em vários arquivos do banco (skill banco-visual):
//   fichas/<categoria>.md  (blocos "## L18 · …")    catalogo.js  (REFS: R22 e ITEMS: cada ficha)    referencias.md  (linha | R22 |)
//   previews/clips/<código>.mp4|png|jpg  e  previews/<R22>.jpg    novos/novos.json  (o item, com "codigo": "L18, T20, R22")
// impacto() só lê e diz o que sairia; desfazer() guarda uma cópia, apaga tudo isso e devolve a referência para "aguardando
// cadastro" (destino "pendente") ou a remove de vez (destino "remover"). Não renumera nada: o código apagado fica vago.
// Só vale para o que o EditClau cadastrou (status "cadastrado" em novos.json); as fichas base (item.base) nunca saem por aqui.
const fs = require("fs");
const path = require("path");

const CODE = /\b[A-Z]{1,3}\d{2,3}\b/g;
const ehRef = (c) => /^R\d{2}$/.test(c);
const eol = (t) => (t.includes("\r\n") ? "\r\n" : "\n");
const ler = (f) => { try { return fs.readFileSync(f, "utf8"); } catch { return ""; } };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// códigos que ESTA referência criou: o campo "codigo" é texto livre e o que está entre parênteses ("+ R19 em G56, T50") é
// o que ela só mexeu ou citou, nunca criou
function codigosCriados(item) {
  const t = String(item.codigo || "").replace(/\([^)]*\)/g, "");
  return [...new Set(t.match(CODE) || [])];
}

// onde começa e termina cada bloco "## CÓDIGO …" de uma ficha .md (até o próximo "## " ou o fim)
function blocoDe(texto, codigo) {
  const L = texto.split(/\r?\n/), ini = L.findIndex((l) => new RegExp("^## " + codigo + "\\b").test(l));
  if (ini < 0) return null;
  let fim = L.findIndex((l, i) => i > ini && /^#{1,2} /.test(l)); if (fim < 0) fim = L.length; // até o próximo título (## ficha ou # seção)
  return { L, ini, fim };
}
// entrada de ITEMS no catalogo.js: da linha "  { … code: "L18" …" até a linha antes do próximo "  { " (ou do "];")
function itemCatalogo(texto, codigo) {
  const L = texto.split(/\r?\n/), ini = L.findIndex((l) => /^  \{ /.test(l) && new RegExp("\"?code\"?\\s*:\\s*\"" + codigo + "\"").test(l)); // aceita code: "X" e "code":"X" (cards gravados em JSON)
  if (ini < 0) return null;
  let fim = L.findIndex((l, i) => i > ini && (/^  \{ /.test(l) || /^  \/\//.test(l) || /^\];/.test(l))); if (fim < 0) return null; // o próximo item, um comentário de seção ou o fim da lista
  return { L, ini, fim };
}
const linhaRefCatalogo = (texto, r) => { const L = texto.split(/\r?\n/), i = L.findIndex((l) => new RegExp("^  " + r + ": \\{").test(l)); return i < 0 ? null : { L, i }; };

function arquivosFichas(banco) { try { return fs.readdirSync(path.join(banco, "fichas")).filter((f) => f.endsWith(".md")).map((f) => path.join("fichas", f)); } catch { return []; } }

// o que sairia (ou o motivo de não poder). ctx = { banco, outros: [itens cadastrados das outras referências], receitas: [{nome, codes[]}], projetos: [{nome, codes[]}] }
function impacto(item, ctx) {
  const banco = ctx.banco, r = { id: item.id, nome: item.nome || "", podeDesfazer: false, motivo: "", fichas: [], refs: [], mantidas: [], arquivos: [], citadas: [], usos: { receitas: [], projetos: [] }, aviso: [] };
  if (!item || item.status !== "cadastrado") { r.motivo = "Esta referência ainda não foi cadastrada."; return r; }
  if (item.base) { r.motivo = "É uma ficha base do banco (não veio do cadastro de referências): não sai por aqui."; return r; }
  const meus = codigosCriados(item), dosOutros = new Set((ctx.outros || []).flatMap(codigosCriados));
  const catalogo = ler(path.join(banco, "catalogo.js")), refsMd = ler(path.join(banco, "referencias.md"));
  const mds = arquivosFichas(banco).map((a) => ({ a, t: ler(path.join(banco, a)) }));
  const fichaCods = meus.filter((c) => !ehRef(c)), refCods = meus.filter(ehRef);
  for (const c of fichaCods) {
    if (dosOutros.has(c)) { r.mantidas.push({ codigo: c, motivo: "também é de outra referência" }); continue; }
    const md = mds.find((m) => blocoDe(m.t, c)), noCat = !!itemCatalogo(catalogo, c);
    if (!md && !noCat) { r.aviso.push(`${c}: não achei a ficha (já foi apagada?)`); continue; }
    const b = md && blocoDe(md.t, c), titulo = b ? b.L[b.ini].replace(/^## [A-Z]{1,3}\d{2,3}\s*·?\s*/, "").replace(/\s*✂\s*$/, "") : "";
    r.fichas.push({ codigo: c, arquivo: md ? md.a.replace(/\\/g, "/") : null, titulo, noCatalogo: noCat });
  }
  const saem = new Set(r.fichas.map((f) => f.codigo));
  // "Ref: R22" nas outras fichas e refs: ["R22"] no catálogo: só apaga a referência se nenhuma ficha que FICA ainda a usa
  for (const c of refCods) {
    if (dosOutros.has(c)) { r.mantidas.push({ codigo: c, motivo: "também é de outra referência" }); continue; }
    const citam = new Set();
    for (const m of mds) { const L = m.t.split(/\r?\n/); let atual = null; for (const l of L) { const h = /^## ([A-Z]{1,3}\d{2,3})\b/.exec(l); if (h) atual = h[1]; if (atual && !saem.has(atual) && new RegExp("\\b" + c + "\\b").test(l)) citam.add(atual); } }
    const CL = catalogo.split(/\r?\n/); let atualC = null;
    for (const l of CL) { const h = /^  \{ .*"?code"?\s*:\s*"([A-Z]{1,3}\d{2,3})"/.exec(l); if (h) atualC = h[1]; if (atualC && !saem.has(atualC) && new RegExp("\"?refs\"?\\s*:\\s*\\[[^\\]]*\"" + c + "\"").test(l)) citam.add(atualC); }
    if (citam.size) { r.mantidas.push({ codigo: c, motivo: "ainda citada por " + [...citam].join(", ") }); continue; }
    r.refs.push({ codigo: c, noCatalogo: !!linhaRefCatalogo(catalogo, c), emReferencias: new RegExp("^\\| " + c + " ", "m").test(refsMd) });
  }
  // quem fica citando uma ficha que sai (só texto: "como na L16"): avisa, não bloqueia
  for (const c of saem) for (const m of mds) { const L = m.t.split(/\r?\n/); let atual = null; for (const l of L) { const h = /^## ([A-Z]{1,3}\d{2,3})\b/.exec(l); if (h) atual = h[1]; if (atual && !saem.has(atual) && new RegExp("\\b" + c + "\\b").test(l) && !r.citadas.some((x) => x.codigo === c && x.em === atual)) r.citadas.push({ codigo: c, em: atual }); } }
  // arquivos de mídia que saem
  const apaga = (rel) => { if (rel && fs.existsSync(path.join(banco, rel)) && !r.arquivos.includes(rel)) r.arquivos.push(rel); };
  for (const c of saem) for (const e of ["mp4", "png", "jpg"]) apaga(`previews/clips/${c}.${e}`);
  for (const f of r.refs) apaga(`previews/${f.codigo}.jpg`);
  // usos: receitas e projetos que citam uma ficha que sai
  for (const rc of ctx.receitas || []) { const x = rc.codes.filter((c) => saem.has(c)); if (x.length) r.usos.receitas.push({ nome: rc.nome, codigos: x }); }
  for (const p of ctx.projetos || []) { const x = p.codes.filter((c) => saem.has(c)); if (x.length) r.usos.projetos.push({ nome: p.nome, codigos: x }); }
  r.podeDesfazer = r.fichas.length > 0 || r.refs.length > 0;
  if (!r.podeDesfazer) r.motivo = "Não achei nada cadastrado para desfazer (as fichas já foram apagadas ou são de outra referência).";
  r.mediaDaReferencia = [...(item.arquivos || []), item.previa, item.analise].filter(Boolean);
  return r;
}

// aplica. Faz a cópia de segurança em <pastaBackup>, edita os arquivos e valida o catalogo.js; se algo falhar, volta tudo.
// destino: "pendente" (a referência volta a "aguardando cadastro" com o que o editor escreveu) ou "remover" (some de vez).
function desfazer(item, ctx, destino, pastaBackup) {
  const imp = impacto(item, ctx);
  if (!imp.podeDesfazer) throw new Error(imp.motivo || "nada para desfazer");
  const banco = ctx.banco, arqs = new Set(["catalogo.js", "referencias.md", path.join("novos", "novos.json")]);
  for (const f of imp.fichas) if (f.arquivo) arqs.add(f.arquivo);
  fs.mkdirSync(pastaBackup, { recursive: true });
  const guarda = (rel) => { const o = path.join(banco, rel); if (fs.existsSync(o)) { const d = path.join(pastaBackup, rel); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(o, d); } };
  for (const a of arqs) guarda(a);
  for (const a of imp.arquivos) guarda(a); // clipes e prévias que saem (pequenos); o vídeo enviado só sai em "remover"
  fs.writeFileSync(path.join(pastaBackup, "LEIA-ME.md"), `# Cópia antes de desfazer o cadastro de "${imp.nome}" (${item.id})\n\nFichas: ${imp.fichas.map((f) => f.codigo).join(", ") || "—"} · Referências: ${imp.refs.map((f) => f.codigo).join(", ") || "—"}\nDestino: ${destino}\n\nPara voltar: copie estes arquivos de volta para a pasta do banco visual (cada um no mesmo caminho relativo).\n`, "utf8");
  const originais = {}; for (const a of arqs) originais[a] = fs.existsSync(path.join(banco, a)) ? fs.readFileSync(path.join(banco, a)) : null;
  const apagados = [];
  try {
    // 1) fichas .md
    for (const f of imp.fichas) {
      if (!f.arquivo) continue;
      const p = path.join(banco, f.arquivo), t = ler(p), b = blocoDe(t, f.codigo); if (!b) continue;
      const L = b.L.slice(0, b.ini).concat(b.L.slice(b.fim));
      while (L.length && /^(\s*|-{3,})$/.test(L[L.length - 1])) L.pop(); // sobrou "---" solto no fim do arquivo
      fs.writeFileSync(p, L.join(eol(t)) + eol(t), "utf8");
    }
    // 2) catalogo.js e referencias.md
    const pc = path.join(banco, "catalogo.js"); let cat = ler(pc);
    for (const f of imp.fichas) { const it = itemCatalogo(cat, f.codigo); if (it) cat = it.L.slice(0, it.ini).concat(it.L.slice(it.fim)).join(eol(cat)); }
    for (const f of imp.refs) { const rl = linhaRefCatalogo(cat, f.codigo); if (rl) cat = rl.L.filter((_, i) => i !== rl.i).join(eol(cat)); }
    new (require("vm").Script)(cat, { filename: "catalogo.js" }); // se o resultado não for JavaScript válido, para aqui e volta tudo
    fs.writeFileSync(pc, cat, "utf8");
    const pr = path.join(banco, "referencias.md"), rt = ler(pr);
    if (rt) fs.writeFileSync(pr, rt.split(/\r?\n/).filter((l) => !imp.refs.some((f) => new RegExp("^\\| " + f.codigo + " ").test(l))).join(eol(rt)), "utf8");
    // 3) mídia
    for (const rel of imp.arquivos) { fs.rmSync(path.join(banco, rel), { force: true }); apagados.push(rel); }
    if (destino === "remover") for (const rel of imp.mediaDaReferencia) { const f = path.join(banco, rel); if (rel.startsWith("novos/") && fs.existsSync(f)) { fs.rmSync(f, { force: true }); apagados.push(rel); } }
    // 4) novos.json
    const pn = path.join(banco, "novos", "novos.json"), lista = JSON.parse(ler(pn) || "[]");
    const nova = destino === "remover" ? lista.filter((x) => x.id !== item.id) : lista.map((x) => {
      if (x.id !== item.id) return x;
      const y = { ...x, status: "pendente" }; for (const k of ["codigo", "arquivo", "cadastrada", "destino", "paleta"]) delete y[k];
      return y;
    });
    fs.writeFileSync(pn, JSON.stringify(nova, null, 2), "utf8");
  } catch (e) {
    for (const [a, buf] of Object.entries(originais)) { try { if (buf) fs.writeFileSync(path.join(banco, a), buf); } catch {} }
    throw new Error("não consegui desfazer (nada foi alterado): " + e.message);
  }
  return { ok: true, fichas: imp.fichas.map((f) => f.codigo), refs: imp.refs.map((f) => f.codigo), apagados, backup: pastaBackup, mantidas: imp.mantidas };
}

module.exports = { impacto, desfazer, codigosCriados };
