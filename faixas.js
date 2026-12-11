// EditClau - Criado por Mateus Silva, 2026
// Faixas do projeto para a timeline da revisão (só visualização): cada corte, som e elemento com tempo próprio vira um
// bloco na faixa dele, como no Premiere. Mesma regra de faixas do exportar.js (data-faixa, herdada do ancestral;
// <video> é filmagem, ou recorte se tiver alfa; sons por data-faixa ou pelo nome do arquivo).
// Uso no servidor: lerFaixas(dir) -> { total, faixas: [{ id, nome, tipo, blocos: [{ ini, dur, nome, det }] }], mtime }
// Linha de comando: node faixas.js "<pasta do projeto>"
const fs = require("fs");
const path = require("path");
const { attr, num, normFaixa, ehAlpha, catSom, arvore, comoLegenda, tagLegenda } = require("./faixas-core"); // fonte única da regra de faixas

// ordem = de cima para baixo na timeline (imagem em cima, som embaixo)
const FAIXAS = [
  { id: "efeitos", nome: "Efeitos", tipo: "video" },
  { id: "legendas", nome: "Legendas", tipo: "video" },
  { id: "textos", nome: "Textos", tipo: "video" },
  { id: "graficos", nome: "Gráficos", tipo: "video" },
  { id: "recortes", nome: "Recortes", tipo: "video" },
  { id: "textos-graficos", nome: "Sem marca", tipo: "video" },
  { id: "cortes", nome: "Filmagem", tipo: "video" },
  { id: "fundos", nome: "Fundos", tipo: "video" },
  { id: "voz", nome: "Voz", tipo: "audio" },
  { id: "trilha", nome: "Trilha", tipo: "audio" },
  { id: "sfx", nome: "Efeitos sonoros", tipo: "audio" },
];
// attr/num/normFaixa/ehAlpha/catSom/arvore vêm do faixas-core (fonte única)
const ehRaiz = (tag) => /\sid="root"|data-composition-id="main"/.test(tag);
const temTempo = (tag) => attr(tag, "data-start") != null;
const temTempoAbaixo = (no) => no.filhos.some((c) => (temTempo(c.tag) && !ehRaiz(c.tag)) || temTempoAbaixo(c));
// impressão digital de uma tag: a timeline editável manda junto e o servidor confere que o elemento ainda é o mesmo
const hashTag = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const nomeDe = (tag, nome) => attr(tag, "id") || (attr(tag, "class") || "").split(/\s+/).find((c) => c && c !== "clip") || nome;

function lerFaixas(dir) {
  const indexPath = [path.join(dir, "index.html"), path.join(dir, "public", "index.html")].find((f) => fs.existsSync(f));
  if (!indexPath) return { erro: "só projetos HyperFrames (não achei o index.html)" };
  const base = path.dirname(indexPath), index = fs.readFileSync(indexPath, "utf8");
  const rootTag = index.match(/<[a-z]+\b[^>]*data-composition-id="main"[^>]*>/) || index.match(/<[a-z]+\b[^>]*id="root"[^>]*>/);
  const total = num(rootTag && attr(rootTag[0], "data-duration"), 0);
  const blocos = Object.fromEntries(FAIXAS.map((f) => [f.id, []]));
  let mtime = fs.statSync(indexPath).mtimeMs;
  // som: src (relativo ao projeto), início no arquivo, volume, fades e velocidade, para o mixer da revisão tocar a faixa
  const add = (faixa, ini, dur, nome, det, som, ed) => { if (blocos[faixa] && dur > 0.001) blocos[faixa].push({ ini: +ini.toFixed(3), dur: +dur.toFixed(3), nome, det, ...(som ? { som } : {}), ...(ed ? { ed } : {}) }); };

  // percorre um HTML (o index ou uma cena): offset = onde ele começa no vídeo, fim = até onde vai, faixaHerdada = marca da cena
  // rel = caminho do arquivo (relativo ao projeto), para a timeline editável saber onde gravar
  function percorrer(html, offset, fim, faixaHerdada, prof, rel) {
    let blocosAqui = 0;
    const faixaDe0 = (no) => { for (let n = no; n && n.tag; n = n.pai) { const f = normFaixa(attr(n.tag, "data-faixa")); if (f) return f; } return faixaHerdada || "textos-graficos"; };
    // dentro de uma cena de legenda (faixaHerdada "legendas") ou de um elemento de legenda, o texto é legenda
    const faixaDe = (no) => { const f = comoLegenda(faixaDe0(no), no); return faixaHerdada === "legendas" && ["textos", "graficos", "textos-graficos"].includes(f) ? "legendas" : f; };
    // tempo de um elemento: o próprio data-start/duration ou o do ancestral com tempo mais próximo (senão, a cena toda)
    const tempoDe = (no) => {
      for (let n = no; n && n.tag; n = n.pai) {
        if (!temTempo(n.tag) || (ehRaiz(n.tag) && n !== no)) continue;
        const ini = offset + num(attr(n.tag, "data-start")), d = attr(n.tag, "data-duration");
        return { ini, dur: Math.min(d != null ? num(d) : fim - ini, fim - ini), no: n };
      }
      return { ini: offset, dur: fim - offset, no: null };
    };
    // o que a timeline pode editar neste bloco (ver timeline.js): mover, inicio (aparar o começo), fim (aparar o fim),
    // cortar (dividir em dois) e faixa (trocar de faixa). Elemento animado não se move nem apara o começo: a animação está
    // num script com tempos absolutos e não acompanharia.
    const edDe = (no, t, ops) => (t.no || ops.includes("faixa")) && ops.length ? { arq: rel, off: +offset.toFixed(3), ops,
      ...(t.no ? { pos: t.no.ini, h: hashTag(t.no.tag) } : {}), fpos: no.ini, fh: hashTag(no.tag) } : null;
    for (const no of arvore(html)) {
      if (ehRaiz(no.tag)) continue;
      const src = attr(no.tag, "src") || "", id = attr(no.tag, "id") || "", arq = path.basename(src);
      const host = attr(no.tag, "data-composition-src");
      if (host && prof < 4) { // cena em outro arquivo: os blocos dela entram no tempo dela
        const f = path.join(base, host), t = tempoDe(no);
        if (!fs.existsSync(f)) continue;
        mtime = Math.max(mtime, fs.statSync(f).mtimeMs);
        const n = percorrer(fs.readFileSync(f, "utf8"), t.ini, t.ini + t.dur, (tagLegenda(no.tag) ? "legendas" : null) || normFaixa(attr(no.tag, "data-faixa")) || faixaDe(no), prof + 1, path.relative(dir, f).replace(/\\/g, "/"));
        if (!n) add(faixaDe(no), t.ini, t.dur, id || host, `cena ${host}`, null, edDe(no, t, t.no === no ? ["mover", "fim"] : []));
        blocosAqui += n || 1;
        continue;
      }
      if (no.nome === "audio" || no.nome === "video") {
        const t = tempoDe(no), media = num(attr(no.tag, "data-media-start")), vol = num(attr(no.tag, "data-volume"), 1);
        const det = `${src}${media ? ` · desde ${media.toFixed(2)} s do arquivo` : ""}`;
        const proprio = t.no === no, opsMidia = proprio ? ["mover", "inicio", "fim", "cortar"] : [];
        if (no.nome === "video") { add(ehAlpha(src, id, base) ? "recortes" : "cortes", t.ini, t.dur, id || arq, det, null, edDe(no, t, opsMidia)); blocosAqui++; }
        const comSom = no.nome === "audio" || attr(no.tag, "data-has-audio") === "true";
        if (comSom && !/\smuted[\s>=]/.test(no.tag)) {
          const fades = [attr(no.tag, "data-fade-in") && `entra em ${attr(no.tag, "data-fade-in")} s`, attr(no.tag, "data-fade-out") && `sai em ${attr(no.tag, "data-fade-out")} s`].filter(Boolean).join(", ");
          const som = { src: path.relative(dir, path.resolve(base, src)).replace(/\\/g, "/"), media, vol, rate: num(attr(no.tag, "data-playback-rate"), 1),
            fi: num(attr(no.tag, "data-fade-in")), fo: num(attr(no.tag, "data-fade-out")) };
          // o som de um <video> anda junto com a imagem: editável só pelo bloco da filmagem
          add(catSom(no.tag, src, id), t.ini, t.dur, id || arq, `${det} · volume ${Math.round(vol * 100)}%${fades ? ` · ${fades}` : ""}`, som, no.nome === "audio" ? edDe(no, t, [...opsMidia, "faixa"]) : null); blocosAqui++;
        }
        continue;
      }
      if (["script", "style", "html", "head", "body", "meta", "title", "link"].includes(no.nome)) continue;
      // elementos visuais: os que têm tempo próprio, ou marca de faixa sem nada com tempo dentro (aí valem pelo pai)
      if (temTempo(no.tag) ? temTempoAbaixo(no) && !attr(no.tag, "data-faixa") : !(attr(no.tag, "data-faixa") && !temTempoAbaixo(no))) continue;
      const t = tempoDe(no);
      add(faixaDe(no), t.ini, t.dur, nomeDe(no.tag, no.nome), `<${no.nome}>${attr(no.tag, "class") ? ` .${attr(no.tag, "class").split(/\s+/).join(".")}` : ""}`, null,
        edDe(no, t, t.no === no ? ["fim", "faixa"] : ["faixa"]));
      blocosAqui++;
    }
    return blocosAqui;
  }
  percorrer(index, 0, total || 1e9, null, 0, path.relative(dir, indexPath).replace(/\\/g, "/"));

  // contêiner marcado que também tem filhos com tempo vira um bloco por cima dos filhos: some se for igual a eles
  const faixas = FAIXAS.map((f) => ({ ...f, blocos: blocos[f.id].sort((a, b) => a.ini - b.ini || b.dur - a.dur) }))
    .filter((f) => f.blocos.length)
    .map((f) => ({ ...f, blocos: f.blocos.filter((b, i, l) => !l.some((o, j) => j < i && o.ini === b.ini && o.dur === b.dur && o.nome === b.nome)) }));
  return { total, faixas, mtime };
}

module.exports = { lerFaixas, hashTag, FAIXAS };

if (require.main === module) { // node faixas.js "<pasta>"
  const r = lerFaixas(path.resolve(process.argv[2] || process.cwd()));
  if (r.erro) { console.error(r.erro); process.exit(1); }
  console.log(`Duração: ${r.total} s`);
  for (const f of r.faixas) console.log(`${f.nome.padEnd(16)} ${String(f.blocos.length).padStart(4)} blocos  ${f.blocos.slice(0, 3).map((b) => `${b.nome}@${b.ini}`).join(", ")}${f.blocos.length > 3 ? "…" : ""}`);
}
