// EditClau - Criado por Mateus Silva, 2026
// Apagar uma ficha do banco apaga também o que cita a ficha fora dela (19/11/2026, pedido do editor: "sempre que eu
// apagar um cadastro do banco ele deve deixar de existir em outros locais").
// Vale para Excluir (banco-ficha.excluirFicha) e Desfazer cadastro (banco-desfazer.desfazer). Depois da ficha sair:
//   texto:    marcas/*.md, clientes.md, referencias.md e as outras fichas (fichas/*.md): o código sai da lista em que está
//             ("MS01/MS02", "L12, L15", "(MS02, 4 rodadas…)"); se ele é o assunto da frase, a frase sai; item de lista vazio sai
//   novos.json: o código sai do campo "codigo"; a referência que só tinha gerado fichas apagadas sai do banco (com a mídia)
//   receitas do EditClau e MONTAGEM.json dos projetos: o item com esse código sai das etapas
// Não mexe em SKILL.md, adicionar-referencia.md e acabamento.md (exemplos e faixas de código, ex. "L01–L19") nem nas
// lições da skill pessoal do editor (histórico). Tudo o que muda é copiado antes para <pastaBackup>/citacoes/.
// Só usa fs/path (regra do antivírus em regras/codigo.md).
const fs = require("fs");
const path = require("path");

const ler = (f) => { try { return fs.readFileSync(f, "utf8"); } catch { return null; } };
const eol = (t) => (t.includes("\r\n") ? "\r\n" : "\n");
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const CODE = /\b[A-Z]{1,3}\d{2,3}\b/g;
const NAO_MEXER = new Set(["SKILL.md", "adicionar-referencia.md", "fichas/acabamento.md"]);

// o código como palavra solta, fora de faixa ("L01–L19") e de nome de arquivo ("MS01.mp4")
const ANTES = "(?<![A-Za-z0-9_.–-])(?<![a-z_.-]/)"; // "/" só conta como separador depois de outro código ("MS01/MS02"), nunca em caminho ("clips/MS01")
const rx = (c, flags = "") => new RegExp(ANTES + esc(c) + "(?![A-Za-z0-9_–-]|\\.(?:mp4|png|jpg|webm)\\b)", flags);

// tira um código de uma linha de texto. Devolve a linha nova (null = a linha toda sai) ou a mesma linha.
function limparLinha(linha, c) {
  if (!rx(c).test(linha)) return linha;
  if (new RegExp("^#{1,6} " + esc(c) + "\\b").test(linha)) return linha; // título de ficha: quem tira é a exclusão da ficha
  const C = ANTES + esc(c) + "(?![A-Za-z0-9_–-])", OUTRO = "[A-Z]{1,3}\\d{2,3}";
  let s = linha, antes;
  do {
    antes = s;
    // 1) dentro de uma lista de códigos ou de um parêntese: sai só ele e o separador
    s = s.replace(new RegExp("\\s*\\(\\s*" + C + "\\s*\\)"), "")         // " (MS02)"
         .replace(new RegExp(C + "\\s*/\\s*(?=" + OUTRO + ")"), "")       // "MS01/" em "MS01/MS02"
         .replace(new RegExp("(" + OUTRO + ")\\s*/\\s*" + C), "$1")         // "/MS02" em "MS01/MS02"
         .replace(new RegExp(C + "\\s*,\\s*"), "")                       // "MS02, " em "(MS02, 4 rodadas)"
         .replace(new RegExp(",\\s*" + C), "")                           // ", L15"
         .replace(new RegExp(C + "\\s*\\+\\s*"), "")                     // "L12 + "
         .replace(new RegExp("\\s*\\+\\s*" + C), "")                     // " + L12"
         .replace(new RegExp("\\s+(?:e|ou)\\s+" + C), "");               // " e T20"
  } while (s !== antes && rx(c).test(s));
  if (rx(c).test(s)) {
    // 2) o código é o assunto: sai a frase em que ele está (numa célula de tabela, só naquela célula)
    const tirarFrase = (t) => {
      const partes = t.split(/(?<=[.!?;])\s+(?=\S)/);
      const fica = partes.filter((p) => !rx(c).test(p));
      return fica.join(" ");
    };
    if (/^\s*\|/.test(s)) {
      const cel = s.split("|");
      if (cel.length > 2 && rx(c).test(cel[1]) && cel[1].trim().replace(/\*/g, "") === c) return null; // linha da tabela é do próprio código
      s = cel.map((x, i) => (i === 0 || i === cel.length - 1 || !rx(c).test(x) ? x : " " + tirarFrase(x.trim()) + " ")).join("|");
    } else {
      const m = /^(\s*(?:[-*+]|\d+\.)\s+(?:\[[ x]\]\s+)?)?(.*)$/.exec(s);
      const resto = tirarFrase(m[2]);
      if (!resto.replace(/[*_`\s—–·:,.-]/g, "")) return null; // item ou parágrafo ficou vazio
      s = (m[1] || "") + resto;
    }
  }
  // arrumação do que sobrou
  s = s.replace(/\*\*\s*\*\*/g, "").replace(/`\s*`/g, "").replace(/\(\s*\)/g, "").replace(/\(\s*,\s*/g, "(").replace(/,\s*\)/g, ")")
       .replace(/[ \t]{2,}/g, " ").replace(/\s+([,.;:)])/g, "$1").replace(/\(\s+/g, "(").trimEnd();
  if (/^\s*(?:[-*+]|\d+\.)\s*$/.test(s)) return null;
  return s;
}

function limparTexto(texto, codigos) {
  const L = texto.split(/\r?\n/), out = [], mudou = [];
  for (const l of L) {
    let s = l;
    for (const c of codigos) { if (s == null) break; s = limparLinha(s, c); }
    if (s !== l) mudou.push({ antes: l, depois: s });
    if (s != null) out.push(s);
  }
  return { texto: out.join(eol(texto)), mudou };
}

// em qualquer lista do JSON, tira os objetos cujo "code" (ou "codigo") é um dos apagados; devolve quantos saíram
function tirarDoJson(v, set) {
  let n = 0;
  const rec = (x) => {
    if (Array.isArray(x)) {
      for (let i = x.length - 1; i >= 0; i--) {
        const o = x[i];
        if (o && typeof o === "object" && !Array.isArray(o) && (set.has(o.code) || set.has(o.codigo))) { x.splice(i, 1); n++; } else rec(o);
      }
    } else if (x && typeof x === "object") Object.values(x).forEach(rec);
  };
  rec(v);
  return n;
}

function textosDoBanco(banco) {
  const lista = [];
  const add = (rel) => { if (!NAO_MEXER.has(rel) && fs.existsSync(path.join(banco, rel))) lista.push(rel); };
  add("clientes.md"); add("referencias.md");
  for (const d of ["marcas", "fichas"]) { try { for (const f of fs.readdirSync(path.join(banco, d))) if (f.endsWith(".md")) add(d + "/" + f); } catch {} }
  return lista;
}

// ctx = { banco, receitasFile, projetos: [{ nome, dir }], montagemFile } · pastaBackup = a da exclusão (citações vão para /citacoes)
function limpar(codigos, ctx, pastaBackup) {
  codigos = [...new Set(codigos)].filter((c) => /^[A-Z]{1,3}\d{2,3}$/.test(c));
  const r = { textos: [], novos: { tirados: [], removidas: [] }, receitas: 0, projetos: [], erros: [], total: 0 };
  if (!codigos.length) return r;
  const set = new Set(codigos), bk = path.join(pastaBackup, "citacoes");
  const guardar = (abs, rel) => { try { const d = path.join(bk, rel); fs.mkdirSync(path.dirname(d), { recursive: true }); if (!fs.existsSync(d)) fs.copyFileSync(abs, d); } catch {} };
  const banco = ctx.banco;

  // 1) textos do banco
  for (const rel of textosDoBanco(banco)) {
    try {
      const abs = path.join(banco, rel), t = ler(abs); if (t == null || !codigos.some((c) => rx(c).test(t))) continue;
      const { texto, mudou } = limparTexto(t, codigos);
      if (!mudou.length) continue;
      guardar(abs, "banco/" + rel);
      fs.writeFileSync(abs, texto, "utf8");
      r.textos.push({ arquivo: rel, linhas: mudou.length, mudou });
    } catch (e) { r.erros.push(rel + ": " + e.message); }
  }

  // 2) novos.json: o código sai do "codigo"; a referência sem nenhuma ficha viva sai do banco (com a mídia dela)
  try {
    const pn = path.join(banco, "novos", "novos.json"), t = ler(pn);
    if (t) {
      const lista = JSON.parse(t); let mexeu = false;
      const fica = [];
      for (const it of lista) {
        const cod = String(it.codigo || "");
        if (!it.codigo || !codigos.some((c) => rx(c).test(cod))) { fica.push(it); continue; }
        mexeu = true;
        let novo = cod; for (const c of codigos) novo = limparLinha(novo, c) ?? "";
        const vivos = novo.replace(/\([^)]*\)/g, "").match(CODE) || [];
        if (vivos.length) { it.codigo = novo.trim(); fica.push(it); r.novos.tirados.push(it.id); continue; }
        if (it.base) { delete it.codigo; delete it.arquivo; it.status = "pendente"; fica.push(it); r.novos.tirados.push(it.id); continue; } // candidata base volta a aguardar
        for (const a of [...(it.arquivos || []), it.previa, it.analise].filter(Boolean)) {
          const abs = path.join(banco, a); if (!a.startsWith("novos/") || !fs.existsSync(abs)) continue;
          guardar(abs, "banco/" + a); fs.rmSync(abs, { force: true });
        }
        r.novos.removidas.push({ id: it.id, nome: it.nome || "" });
      }
      if (mexeu) { guardar(pn, "banco/novos/novos.json"); fs.writeFileSync(pn, JSON.stringify(fica, null, 2), "utf8"); }
    }
  } catch (e) { r.erros.push("novos.json: " + e.message); }

  // 3) receitas do EditClau
  try {
    const t = ctx.receitasFile && ler(ctx.receitasFile);
    if (t && codigos.some((c) => t.includes('"' + c + '"'))) {
      const j = JSON.parse(t), n = tirarDoJson(j, set);
      if (n) { guardar(ctx.receitasFile, "editclau/receitas.json"); fs.writeFileSync(ctx.receitasFile, JSON.stringify(j, null, 2), "utf8"); r.receitas = n; }
    }
  } catch (e) { r.erros.push("receitas: " + e.message); }

  // 4) MONTAGEM.json dos projetos (só as escolhas das etapas)
  for (const p of ctx.projetos || []) {
    try {
      const f = path.join(p.dir, ctx.montagemFile || "MONTAGEM.json"), t = ler(f);
      if (!t || !codigos.some((c) => t.includes('"' + c + '"'))) continue;
      const j = JSON.parse(t); if (!j.etapas) continue;
      // a observação que o editor escreveu no item ("como usar aqui") não se perde: vai para a obs da etapa
      let n = 0;
      for (const et of Object.values(j.etapas)) {
        if (!et || !Array.isArray(et.itens)) continue;
        const fora = et.itens.filter((o) => o && (set.has(o.code) || set.has(o.codigo)));
        if (!fora.length) continue;
        et.itens = et.itens.filter((o) => !fora.includes(o));
        const notas = fora.map((o) => String(o.obs || "").trim()).filter(Boolean);
        if (notas.length) et.obs = [String(et.obs || "").trim(), ...notas].filter(Boolean).join("\n");
        n += fora.length;
      }
      n += tirarDoJson(j.etapas, set); if (!n) continue;
      guardar(f, "projetos/" + String(p.nome || path.basename(p.dir)).replace(/[<>:"/\\|?*]/g, "_") + "/" + path.basename(f));
      fs.writeFileSync(f, JSON.stringify(j, null, 2), "utf8");
      r.projetos.push({ nome: p.nome || path.basename(p.dir), itens: n });
    } catch (e) { r.erros.push((p.nome || p.dir) + ": " + e.message); }
  }

  r.total = r.textos.reduce((a, x) => a + x.linhas, 0) + r.novos.tirados.length + r.novos.removidas.length + r.receitas + r.projetos.reduce((a, x) => a + x.itens, 0);
  if (r.total) {
    const linhas = [`# Citações tiradas junto com ${codigos.join(", ")}`, "", "Para voltar: copie os arquivos desta pasta de volta (banco/ = pasta do banco visual; editclau/ = pasta do EditClau; projetos/ = a pasta do projeto).", ""];
    for (const x of r.textos) { linhas.push(`## ${x.arquivo}`); for (const m of x.mudou) { linhas.push("- antes: " + m.antes); linhas.push("  depois: " + (m.depois == null ? "(linha removida)" : m.depois)); } linhas.push(""); }
    if (r.novos.removidas.length) linhas.push("Referências removidas do banco: " + r.novos.removidas.map((x) => `${x.nome || x.id} (${x.id})`).join(", "));
    if (r.receitas) linhas.push(`Receitas: ${r.receitas} item(ns) tirado(s).`);
    for (const p of r.projetos) linhas.push(`Projeto ${p.nome}: ${p.itens} item(ns) tirado(s) da Montagem.`);
    try { fs.mkdirSync(bk, { recursive: true }); fs.writeFileSync(path.join(bk, "LEIA-ME.md"), linhas.join("\n") + "\n", "utf8"); } catch {}
  }
  return r;
}

module.exports = { limpar, limparTexto, limparLinha };
