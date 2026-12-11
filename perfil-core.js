// EditClau - Criado por Mateus Silva, 2026
// Juntar o perfil de outro PC com o daqui (05/12/2026). O arquivo de perfil só leva o que é do editor; ao importar, nada é
// trocado por algo mais antigo: arquivo novo entra, lições dos dois lados se somam e, nos demais, fica o mais recente.
const norm = (t) => String(t || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
const chave = (s) => String(s).toLowerCase().replace(/[^a-z0-9à-ú]+/g, "").slice(0, 80);
const TEXTO = /\.(md|js|json|sh|txt|tsv|html|css|py|svg)$/i;
const iguais = (rel, a, b) => (TEXTO.test(rel) ? norm(a.toString("utf8")) === norm(b.toString("utf8")) : a.equals(b));

// linha de tabela: mesma lição = mesmas duas primeiras colunas (a contagem e a data mudam)
const chaveLinha = (l) => (l.startsWith("|") ? chave(l.split("|").slice(1, 3).join("")) : chave(l));
const secoes = (t) => norm(t).split(/\n(?=## )/);
const tituloDe = (s) => (s.match(/^## (.*)/) || [])[1] || "";

// os arquivos de lições: base = o mais novo; do outro vem só o que não está nele
function somarMd(nome, base, outro) {
  let t = norm(base); const o = norm(outro);
  const tem = new Set(t.split("\n").map((l) => chaveLinha(l.trim())));
  const faltam = (linhas) => linhas.filter((l) => l.trim() && !/\(vazio\)/.test(l) && !tem.has(chaveLinha(l.trim())));
  if (nome === "SKILL.md") {
    // seções inteiras que só um lado tem, e os itens da seção de Lições
    const titulos = new Set(secoes(t).map((s) => chave(tituloDe(s))));
    const licoes = (x) => secoes(x).find((s) => /Liç[õo]es/i.test(tituloDe(s)));
    const sb = licoes(t), so = licoes(o);
    if (sb && so) {
      const novos = faltam(so.split("\n").filter((l) => /^\s*-\s/.test(l)));
      if (novos.length) t = t.replace(sb, () => sb.replace(/^\s*-\s*\*\(vazio\)\*\s*$/m, "").replace(/\s*$/, "") + "\n" + novos.join("\n") + "\n");
    }
    const novas = secoes(o).filter((s) => tituloDe(s) && !titulos.has(chave(tituloDe(s))));
    if (novas.length) t = t.replace(/\s*$/, "") + "\n\n" + novas.map((s) => s.trim()).join("\n\n") + "\n";
    return t;
  }
  if (/indice/i.test(nome)) {
    const novos = faltam(o.split("\n").filter((l) => l.startsWith("|")));
    if (!novos.length) return t;
    const linhas = t.split("\n"); let i = linhas.length - 1; while (i >= 0 && !linhas[i].startsWith("|")) i--;
    linhas.splice(i < 0 ? linhas.length : i + 1, 0, ...novos);
    return linhas.join("\n");
  }
  const novos = faltam(o.split("\n").filter((l) => /^\s*-\s/.test(l)));
  return novos.length ? t.replace(/\s*$/, "") + "\n" + novos.join("\n") + "\n" : t;
}
const ehDeLicoes = (rel) => /(^|\/)(SKILL\.md|licoes[^/]*\.md|exemplos\.md)$/i.test(rel);

// um arquivo: aqui e vindo são Buffer (aqui = null quando não existe). licoes = arquivo da skill pessoal;
// intocado = o daqui ainda é o modelo de fábrica (PC novo): vale o do arquivo.
function decidir({ rel, aqui, vindo, dataAqui, dataVindo, licoes, intocado }) {
  if (!aqui) return { acao: "novo", buf: vindo, data: dataVindo };
  if (iguais(rel, aqui, vindo)) return { acao: "igual" };
  if (intocado) return { acao: "atualiza", buf: vindo, data: dataVindo };
  const arquivoMaisNovo = dataVindo > dataAqui + 2000;
  if (licoes && ehDeLicoes(rel)) {
    const nome = rel.split("/").pop();
    const t = arquivoMaisNovo ? somarMd(nome, vindo.toString("utf8"), aqui.toString("utf8")) : somarMd(nome, aqui.toString("utf8"), vindo.toString("utf8"));
    const buf = Buffer.from(t, "utf8");
    return iguais(rel, aqui, buf) ? { acao: "fica" } : { acao: "soma", buf };
  }
  return arquivoMaisNovo ? { acao: "atualiza", buf: vindo, data: dataVindo } : { acao: "fica" };
}

// receitas: junta por id; na mesma receita vale a salva mais recentemente (sem data própria, a do arquivo)
function juntarReceitas(aqui, vindas, dataAqui, dataVindo) {
  const lista = [...(aqui || [])], r = { lista, novas: [], atualizadas: [], ficam: [] };
  const quando = (x, d) => Date.parse(x.atualizado || "") || d;
  const sem = (x) => JSON.stringify({ ...x, atualizado: undefined });
  for (const v of vindas || []) {
    if (!v?.id) continue;
    const i = lista.findIndex((x) => x.id === v.id);
    if (i < 0) { lista.push(v); r.novas.push(v.nome || v.id); }
    else if (sem(lista[i]) !== sem(v)) {
      if (quando(v, dataVindo) > quando(lista[i], dataAqui)) { lista[i] = v; r.atualizadas.push(v.nome || v.id); }
      else r.ficam.push(v.nome || v.id);
    }
  }
  return r;
}

// seção "Editor deste PC" do CLAUDE.md: a daqui continua e ganha os itens que só o arquivo tem
// (item = "- **Título…" pelo título; sem título, pelo começo da frase)
function somarSecao(aqui, vindo) {
  const id = (l) => chave((l.match(/^\s*-\s*\*\*(.+?)\*\*/) || [])[1] || l.slice(0, 50));
  const itens = (t) => norm(t).split("\n").filter((l) => /^-\s/.test(l));
  const tem = new Set(itens(aqui).map(id));
  const novos = itens(vindo).filter((l) => !tem.has(id(l)));
  return novos.length ? norm(aqui).replace(/\s*$/, "") + "\n" + novos.join("\n") : norm(aqui);
}

module.exports = { decidir, somarMd, somarSecao, juntarReceitas, iguais };
