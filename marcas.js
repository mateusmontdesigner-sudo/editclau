// EditClau - Criado por Mateus Silva, 2026
// marcas.js — banco de MARCAS (kits das empresas): logos, ícones, cores, fontes, encerramentos e outros arquivos.
// Cada marca é um kit que o editor monta ESCOLHENDO os arquivos (clicando em "Adicionar" ou arrastando para a seção); nada é
// escaneado. Arquivo escolhido pelo seletor do Windows é só apontado (o original fica onde está). Arquivo arrastado do Explorer
// chega sem caminho (o navegador não informa), então é copiado para .marcas-arquivos/ (pasta escondida, fora do pacote).
// Encerramentos: guardados em banco-encerramentos.json (a etapa Fechamento da Montagem escolhe deles); desde 01/12/2026 não
// têm tela própria, ficam na seção Encerramentos do kit (os da empresa com o mesmo nome da marca).
// Dados em banco-marcas.json (de cada PC, não viaja no pacote).
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto"), { execFile } = require("child_process");

const { previa: previaArq, EXT_PREVIA } = require("./previa-arquivo"); // miniatura de AI, EPS, PDF, PSD e TIFF (01/12/2026)
const SECOES = { logos: "Logos", icones: "Ícones e elementos", outros: "Outros arquivos" };
const EXT_IMG = /\.(png|jpe?g|webp|gif|svg|avif|bmp)$/i;
const EXT_SECAO = {
  logos: /\.(png|jpe?g|webp|gif|svg|avif|bmp|ai|eps|pdf|psd|psb|fig|sketch|cdr|tiff?)$/i,
  icones: /\.(png|jpe?g|webp|gif|svg|avif|bmp|ai|eps|pdf|psd|psb|fig|sketch|cdr|tiff?)$/i,
  outros: /^(?!.*\.(exe|bat|cmd|ps1|vbs|js|jse|msi|scr|com|lnk|dll)$).+/i,
};
const EXT_FONTE = /\.(ttf|otf|woff2?|ttc)$/i;
const LIMITE_COPIA = 80 * 2 ** 20;
const id = () => crypto.randomBytes(5).toString("hex");
const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
const hexOk = (h) => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(h || "").trim()); if (!m) return null; let x = m[1].toLowerCase(); if (x.length === 3) x = x.split("").map((c) => c + c).join(""); return "#" + x; };

module.exports = function criar(ctx) {
  const { APP, readJson, send, readBody, streamFile, listarEncerramentos, lerEnc, gravarEnc, encReset, mesmo, abrirAgente, falhaAgente } = ctx;
  const DADOS = path.join(APP, "banco-marcas.json"), LOJA = path.join(APP, ".marcas-arquivos");
  const ler = () => { const d = readJson(DADOS, {}); return { marcas: Array.isArray(d.marcas) ? d.marcas : [] }; };
  const gravar = (d) => fs.writeFileSync(DADOS, JSON.stringify(d, null, 2), "utf8");
  const garantir = (m) => { m.itens = Array.isArray(m.itens) ? m.itens : []; m.cores = Array.isArray(m.cores) ? m.cores : []; m.fontes = Array.isArray(m.fontes) ? m.fontes : []; return m; };
  const achar = (d, mid) => { const m = d.marcas.find((x) => x.id === mid); return m ? garantir(m) : null; };

  // migração: cada empresa que já tem encerramentos vira uma marca (uma vez; a marca é do editor depois disso)
  async function migrar() {
    let enc; try { enc = await listarEncerramentos(); } catch { return; }
    const d = ler(); let mudou = false;
    for (const emp of enc.empresas || []) {
      if (!emp || emp === "Sem marca" || emp === "Sem empresa") continue;
      if (!d.marcas.some((m) => norm(m.nome) === norm(emp))) { d.marcas.push(garantir({ id: id(), nome: emp, criada: new Date().toISOString(), auto: true })); mudou = true; }
    }
    if (mudou) gravar(d);
  }

  const infoArq = (it, mid) => {
    let st = null; try { st = fs.statSync(it.caminho); } catch {}
    const ext = path.extname(it.caminho).slice(1).toLowerCase();
    return { id: it.id, secao: it.secao, nome: it.nome, arquivo: path.basename(it.caminho), caminho: it.caminho, copia: !!it.copia, ext, existe: !!st, tamanho: st ? st.size : 0, imagem: EXT_IMG.test(it.caminho), url: st ? `/api/marcas/${mid}/arquivo/${it.id}?v=${Math.round(st.mtimeMs)}` : null, previa: st && EXT_PREVIA.test(it.caminho) ? `/api/marcas/${mid}/previa/${it.id}?v=${Math.round(st.mtimeMs)}` : null };
  };
  const fonteInfo = (f, mid) => { let ok = false; if (f.caminho) try { ok = fs.statSync(f.caminho).isFile(); } catch {} return { ...f, existe: f.caminho ? ok : null, url: f.caminho && ok ? `/api/marcas/${mid}/fonte/${f.id}` : null }; };

  async function encerramentosDe(m, enc) {
    return (enc.grupos || []).filter((g) => norm(g.empresa) === norm(m.nome)).map((g) => ({ id: g.id, titulo: g.titulo, empresa: g.empresa, versoes: g.versoes })); // versões completas: o kit mostra o cartão e o visualizador iguais aos da Montagem
  }
  async function resumo(m, enc) {
    garantir(m);
    const escolhida = m.capa && m.itens.find((i) => i.id === m.capa && (EXT_IMG.test(i.caminho) || EXT_PREVIA.test(i.caminho)) && fs.existsSync(i.caminho)); // capa escolhida pelo editor (04/12/2026)
    const capa = escolhida || m.itens.find((i) => i.secao === "logos" && EXT_IMG.test(i.caminho) && fs.existsSync(i.caminho)) || m.itens.find((i) => EXT_IMG.test(i.caminho) && fs.existsSync(i.caminho))
      || m.itens.find((i) => i.secao === "logos" && EXT_PREVIA.test(i.caminho) && fs.existsSync(i.caminho)) || m.itens.find((i) => EXT_PREVIA.test(i.caminho) && fs.existsSync(i.caminho));
    const encs = await encerramentosDe(m, enc);
    return { id: m.id, nome: m.nome, capa: capa ? (EXT_IMG.test(capa.caminho) ? infoArq(capa, m.id).url : infoArq(capa, m.id).previa) : null, cores: m.cores.slice(0, 8).map((c) => c.hex), n: { logos: m.itens.filter((i) => i.secao === "logos").length, icones: m.itens.filter((i) => i.secao === "icones").length, cores: m.cores.length, fontes: m.fontes.length, encerramentos: encs.length, outros: m.itens.filter((i) => i.secao === "outros").length } };
  }
  async function completo(m) {
    garantir(m);
    const enc = await listarEncerramentos();
    return { id: m.id, nome: m.nome, capa: m.capa || null, itens: m.itens.map((i) => infoArq(i, m.id)), cores: m.cores, fontes: m.fontes.map((f) => fonteInfo(f, m.id)), encerramentos: await encerramentosDe(m, enc),
      encFaltando: (enc.faltando || []).filter((f) => norm(f.empresa) === norm(m.nome)), encPastas: (enc.pastas || []).filter((p) => norm(p.empresa) === norm(m.nome)), encPreparando: enc.preparando || 0, secoes: SECOES };
  }

  // cores dominantes de uma imagem (para o editor só confirmar): reduz a 48 px, ignora o transparente, agrupa por cor aproximada
  function extrairCores(arquivo) {
    return new Promise((res) => {
      execFile("ffmpeg", ["-v", "error", "-i", arquivo, "-vf", "scale=48:48:flags=area,format=rgba", "-frames:v", "1", "-f", "rawvideo", "-"], { encoding: "buffer", maxBuffer: 1 << 22, windowsHide: true }, (e, so) => {
        if (e || !so || so.length < 4) return res(null);
        const baldes = new Map();
        for (let i = 0; i + 3 < so.length; i += 4) {
          const [r, g, b, a] = [so[i], so[i + 1], so[i + 2], so[i + 3]]; if (a < 200) continue;
          const k = (r >> 4) + "," + (g >> 4) + "," + (b >> 4), x = baldes.get(k) || { n: 0, r: 0, g: 0, b: 0 }; x.n++; x.r += r; x.g += g; x.b += b; baldes.set(k, x);
        }
        const lista = [...baldes.values()].sort((p, q) => q.n - p.n).map((x) => [Math.round(x.r / x.n), Math.round(x.g / x.n), Math.round(x.b / x.n), x.n]);
        const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), out = [];
        for (const c of lista) { if (out.length >= 6) break; if (out.every((o) => dist(o, c) > 48)) out.push(c); }
        res(out.map((c) => "#" + c.slice(0, 3).map((v) => v.toString(16).padStart(2, "0")).join("")));
      });
    });
  }

  const nomeLivre = (pasta, nome) => { const p = path.parse(nome.replace(/[\\/:*?"<>|]+/g, "-")); let n = p.base, i = 1; while (fs.existsSync(path.join(pasta, n))) n = `${p.name} (${++i})${p.ext}`; return n; };
  const lerCorpoBruto = (req) => new Promise((r, rej) => { const partes = []; let t = 0; req.on("data", (c) => { t += c.length; if (t > LIMITE_COPIA) { rej(new Error("grande")); req.destroy(); return; } partes.push(c); }); req.on("end", () => r(Buffer.concat(partes))); req.on("error", rej); });

  // montar a marca a partir de uma pasta (04/12/2026, marcas-pasta.js): cria a marca ou junta numa que já tem esse nome
  async function criarOuAcharMarca({ nome, itens, cores, fontes, encerramentos, capa }) {
    const d = ler(); let m = d.marcas.find((x) => norm(x.nome) === norm(nome)), juntou = !!m;
    if (m) garantir(m); else { m = garantir({ id: id(), nome, criada: new Date().toISOString() }); d.marcas.push(m); }
    for (const it of itens) { const re = EXT_SECAO[it.secao]; if (!re || !re.test(it.caminho) || !fs.existsSync(it.caminho)) continue; if (m.itens.some((x) => x.secao === it.secao && mesmo(x.caminho, it.caminho))) continue; m.itens.push({ id: id(), secao: it.secao, caminho: it.caminho, nome: String(it.nome || path.parse(it.caminho).name).slice(0, 80) }); }
    for (const c of cores) { const hex = hexOk(c.hex); if (hex && !m.cores.some((x) => x.hex === hex)) m.cores.push({ id: id(), hex, nome: String(c.nome || "").slice(0, 40), uso: String(c.uso || "").slice(0, 40) }); }
    for (const f of fontes) { if (m.fontes.some((x) => norm(x.familia) === norm(f.familia) && norm(x.peso) === norm(f.peso))) continue; m.fontes.push({ id: id(), familia: f.familia, peso: f.peso || "", uso: f.uso || "", caminho: f.caminho && EXT_FONTE.test(f.caminho) ? f.caminho : "" }); }
    if (capa) { const c = m.itens.find((x) => mesmo(x.caminho, capa)); if (c) m.capa = c.id; } // capa escolhida na tela da pasta
    gravar(d);
    if (encerramentos.length) { const e = lerEnc(); for (const v of encerramentos) { if (!fs.existsSync(v.caminho)) continue; e.avulsos = e.avulsos.filter((a) => !mesmo(a.caminho, v.caminho)); e.avulsos.push({ caminho: v.caminho, empresa: nome, nome: String(v.nome || "").slice(0, 80) }); } gravarEnc(e); encReset(); }
    return { id: m.id, juntou };
  }
  let pastaMod = null;
  const pasta = () => (pastaMod ||= require("./marcas-pasta")({ APP, send, readBody, streamFile, previaArq, EXT_PREVIA, extrairCores, criarOuAcharMarca, abrirAgente, falhaAgente }));

  // devolve true se tratou a rota
  async function tratar(req, res, u, seg) {
    if (seg[0] !== "api" || seg[1] !== "marcas") return false;
    try {
      if (seg[2] === "varrer" || seg[2] === "proposta") { await pasta().tratar(req, res, u, seg); return true; }
      const d = ler(), metodo = req.method;
      if (!seg[2] && metodo === "GET") {
        await migrar();
        const d2 = ler(), enc = await listarEncerramentos();
        const lista = []; for (const m of d2.marcas) lista.push(await resumo(m, enc));
        lista.sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
        const nomes = new Set(d2.marcas.map((m) => norm(m.nome))), semMarca = (enc.grupos || []).filter((g) => !nomes.has(norm(g.empresa))); // "Sem marca" ou marca excluída
        send(res, 200, { marcas: lista, empresasEnc: enc.empresas || [], encSemMarca: semMarca }); return true;
      }
      if (!seg[2] && metodo === "POST") {
        const b = await readBody(req), nome = String(b.nome || "").trim().slice(0, 60);
        if (!nome) { send(res, 400, { erro: "dê um nome à marca" }); return true; }
        if (d.marcas.some((m) => norm(m.nome) === norm(nome))) { send(res, 409, { erro: "já existe uma marca com esse nome" }); return true; }
        const m = garantir({ id: id(), nome, criada: new Date().toISOString() }); d.marcas.push(m); gravar(d); send(res, 200, await completo(m)); return true;
      }
      const m = achar(d, seg[2]);
      if (!m) { send(res, 404, { erro: "marca não encontrada" }); return true; }
      if (!seg[3] && metodo === "GET") { send(res, 200, await completo(m)); return true; }
      if (!seg[3] && metodo === "PATCH") {
        const b = await readBody(req), nome = String(b.nome || "").trim().slice(0, 60);
        if (!nome) { send(res, 400, { erro: "dê um nome à marca" }); return true; }
        if (d.marcas.some((x) => x !== m && norm(x.nome) === norm(nome))) { send(res, 409, { erro: "já existe uma marca com esse nome" }); return true; }
        const antigo = m.nome; m.nome = nome; m.auto = false; gravar(d);
        // os encerramentos acompanham: avulsos e pastas com a empresa antiga passam para a nova
        try { const e = lerEnc(); let mu = false; for (const a of e.avulsos) if (norm(a.empresa) === norm(antigo)) { a.empresa = nome; mu = true; } for (const p of e.pastas) if (norm(p.empresa) === norm(antigo)) { p.empresa = nome; mu = true; } if (mu) { gravarEnc(e); encReset(); } } catch {}
        send(res, 200, await completo(m)); return true;
      }
      if (!seg[3] && metodo === "DELETE") {
        for (const i of m.itens) if (i.copia) try { fs.rmSync(i.caminho, { force: true }); } catch {}
        try { fs.rmSync(path.join(LOJA, m.id), { recursive: true, force: true }); } catch {}
        d.marcas = d.marcas.filter((x) => x !== m); gravar(d); send(res, 200, { ok: true }); return true;
      }
      // ---- arquivos (logos, ícones, outros): só apontam para o original
      if (seg[3] === "itens" && !seg[4] && metodo === "POST") {
        const b = await readBody(req), secao = String(b.secao || ""), re = EXT_SECAO[secao];
        if (!re) { send(res, 400, { erro: "seção inválida" }); return true; }
        const novos = [], recusados = [];
        for (const c of Array.isArray(b.caminhos) ? b.caminhos : []) {
          const p = path.resolve(String(c || "x:"));
          if (!fs.existsSync(p) || !fs.statSync(p).isFile()) { recusados.push(path.basename(p) + " (não encontrado)"); continue; }
          if (!re.test(p)) { recusados.push(path.basename(p) + " (tipo não vale nesta seção)"); continue; }
          if (m.itens.some((i) => i.secao === secao && mesmo(i.caminho, p))) continue;
          const it = { id: id(), secao, caminho: p, nome: path.parse(p).name }; m.itens.push(it); novos.push(it.id);
        }
        gravar(d); send(res, 200, { ...(await completo(m)), novos, recusados }); return true;
      }
      // arquivo arrastado: o navegador não informa o caminho, então o corpo é o arquivo e ele é copiado para a loja da marca
      if (seg[3] === "upload" && metodo === "POST") {
        const secao = String(u.searchParams.get("secao") || ""), nome = String(u.searchParams.get("nome") || "arquivo"), re = EXT_SECAO[secao];
        if (!re || !re.test(nome)) { send(res, 400, { erro: re ? `${nome}: tipo não vale nesta seção` : "seção inválida" }); return true; }
        let corpo; try { corpo = await lerCorpoBruto(req); } catch { send(res, 413, { erro: `${nome} passa de 80 MB: use "Adicionar arquivos…" (aponta para o original, sem copiar)` }); return true; }
        const pasta = path.join(LOJA, m.id, secao); fs.mkdirSync(pasta, { recursive: true });
        const arq = path.join(pasta, nomeLivre(pasta, nome)); fs.writeFileSync(arq, corpo);
        const it = { id: id(), secao, caminho: arq, nome: path.parse(nome).name, copia: true }; m.itens.push(it); gravar(d);
        send(res, 200, { ...(await completo(m)), novos: [it.id] }); return true;
      }
      if (seg[3] === "itens" && seg[4] && metodo === "PATCH") {
        const it = m.itens.find((x) => x.id === seg[4]); if (!it) { send(res, 404, { erro: "arquivo não está no kit" }); return true; }
        const b = await readBody(req); if (b.nome != null) it.nome = String(b.nome).trim().slice(0, 80) || it.nome;
        if (b.secao && EXT_SECAO[b.secao] && EXT_SECAO[b.secao].test(it.caminho)) it.secao = b.secao;
        if (b.capa === true && (EXT_IMG.test(it.caminho) || EXT_PREVIA.test(it.caminho))) m.capa = it.id; else if (b.capa === false && m.capa === it.id) delete m.capa;
        gravar(d); send(res, 200, await completo(m)); return true;
      }
      if (seg[3] === "itens" && seg[4] && metodo === "DELETE") {
        const it = m.itens.find((x) => x.id === seg[4]); if (!it) { send(res, 404, { erro: "arquivo não está no kit" }); return true; }
        if (it.copia) try { fs.rmSync(it.caminho, { force: true }); } catch {}
        m.itens = m.itens.filter((x) => x !== it); gravar(d); send(res, 200, await completo(m)); return true;
      }
      if (seg[3] === "itens" && seg[4] && seg[5] === "vincular" && metodo === "POST") {
        const it = m.itens.find((x) => x.id === seg[4]), b = await readBody(req), p = path.resolve(String(b.para || "x:"));
        if (!it || !fs.existsSync(p) || !EXT_SECAO[it.secao].test(p)) { send(res, 400, { erro: "escolha o arquivo no lugar novo" }); return true; }
        it.caminho = p; it.copia = false; gravar(d); send(res, 200, await completo(m)); return true;
      }
      if (seg[3] === "arquivo" && seg[4] && metodo === "GET") { // só arquivo que está no kit
        const it = m.itens.find((x) => x.id === seg[4]); if (!it || !fs.existsSync(it.caminho)) { send(res, 404, {}); return true; }
        streamFile(req, res, it.caminho); return true;
      }
      if (seg[3] === "previa" && seg[4] && metodo === "GET") { // miniatura PNG de AI/EPS/PDF/PSD/TIFF (gerada uma vez, guardada no cache)
        const it = m.itens.find((x) => x.id === seg[4]); if (!it || !fs.existsSync(it.caminho)) { send(res, 404, {}); return true; }
        const png = await previaArq(it.caminho); if (!png) { send(res, 404, { erro: "sem prévia para este arquivo" }); return true; }
        streamFile(req, res, png); return true;
      }
      if (seg[3] === "abrir" && metodo === "POST") {
        const b = await readBody(req), it = m.itens.find((x) => x.id === b.item), f = it ? it.caminho : (m.fontes.find((x) => x.id === b.fonte) || {}).caminho;
        if (!f || !fs.existsSync(f)) { send(res, 404, { erro: "arquivo não encontrado" }); return true; }
        require("child_process").spawn("explorer.exe", ["/select,", f], { detached: true }).unref(); send(res, 200, { ok: true }); return true;
      }
      // ---- cores
      if (seg[3] === "cores" && !seg[4] && metodo === "POST") {
        const b = await readBody(req), lista = Array.isArray(b.cores) ? b.cores : [b], novas = [];
        for (const c of lista) { const hex = hexOk(c.hex); if (!hex) continue; if (m.cores.some((x) => x.hex === hex)) continue; const n = { id: id(), hex, nome: String(c.nome || "").trim().slice(0, 40), uso: String(c.uso || "").trim().slice(0, 40) }; m.cores.push(n); novas.push(n.id); }
        if (!novas.length) { send(res, 400, { erro: "cor inválida ou já está na paleta (use o formato #RRGGBB)" }); return true; }
        gravar(d); send(res, 200, await completo(m)); return true;
      }
      if (seg[3] === "cores" && seg[4] === "extrair" && metodo === "POST") {
        const b = await readBody(req), it = m.itens.find((x) => x.id === b.item);
        if (!it || !fs.existsSync(it.caminho)) { send(res, 404, { erro: "arquivo não encontrado" }); return true; }
        const cores = await extrairCores(EXT_IMG.test(it.caminho) ? it.caminho : (await previaArq(it.caminho)) || it.caminho);
        if (!cores) { send(res, 400, { erro: "não consegui ler as cores desse arquivo (funciona com PNG, JPG, WEBP e com a prévia de AI, EPS, PDF e PSD; SVG não)" }); return true; }
        send(res, 200, { cores }); return true;
      }
      if (seg[3] === "cores" && seg[4] && metodo === "PATCH") {
        const c = m.cores.find((x) => x.id === seg[4]); if (!c) { send(res, 404, { erro: "cor não encontrada" }); return true; }
        const b = await readBody(req); if (b.hex != null) { const h = hexOk(b.hex); if (!h) { send(res, 400, { erro: "cor inválida" }); return true; } c.hex = h; }
        if (b.nome != null) c.nome = String(b.nome).trim().slice(0, 40); if (b.uso != null) c.uso = String(b.uso).trim().slice(0, 40);
        gravar(d); send(res, 200, await completo(m)); return true;
      }
      if (seg[3] === "cores" && seg[4] && metodo === "DELETE") { m.cores = m.cores.filter((x) => x.id !== seg[4]); gravar(d); send(res, 200, await completo(m)); return true; }
      // ---- fontes: nome da família (obrigatório), peso, uso e, se quiser, o arquivo (.ttf/.otf) para a prévia e para o Design
      if (seg[3] === "fontes" && !seg[4] && metodo === "POST") {
        const b = await readBody(req), familia = String(b.familia || "").trim().slice(0, 60);
        let caminho = ""; if (b.caminho) { const p = path.resolve(String(b.caminho)); if (fs.existsSync(p) && EXT_FONTE.test(p)) caminho = p; }
        if (!familia && caminho) { /* nome vem do arquivo */ }
        const nome = familia || (caminho ? path.parse(caminho).name : "");
        if (!nome) { send(res, 400, { erro: "diga o nome da fonte ou escolha o arquivo dela" }); return true; }
        m.fontes.push({ id: id(), familia: nome, peso: String(b.peso || "").trim().slice(0, 30), uso: String(b.uso || "").trim().slice(0, 40), caminho });
        gravar(d); send(res, 200, await completo(m)); return true;
      }
      if (seg[3] === "fontes" && seg[4] && metodo === "PATCH") {
        const f = m.fontes.find((x) => x.id === seg[4]); if (!f) { send(res, 404, { erro: "fonte não encontrada" }); return true; }
        const b = await readBody(req); for (const k of ["familia", "peso", "uso"]) if (b[k] != null) f[k] = String(b[k]).trim().slice(0, 60) || (k === "familia" ? f.familia : "");
        if (b.caminho != null) { const p = b.caminho ? path.resolve(String(b.caminho)) : ""; if (!p || (fs.existsSync(p) && EXT_FONTE.test(p))) f.caminho = p; }
        gravar(d); send(res, 200, await completo(m)); return true;
      }
      if (seg[3] === "fontes" && seg[4] && metodo === "DELETE") { m.fontes = m.fontes.filter((x) => x.id !== seg[4]); gravar(d); send(res, 200, await completo(m)); return true; }
      if (seg[3] === "fontes" && seg[4] && seg[5] === "instalar" && metodo === "POST") { // abre o arquivo no visualizador de fontes do Windows (botão Instalar dele)
        const f = m.fontes.find((x) => x.id === seg[4]); if (!f || !f.caminho || !fs.existsSync(f.caminho)) { send(res, 404, { erro: "a fonte não tem arquivo" }); return true; }
        require("child_process").spawn("explorer.exe", [f.caminho], { detached: true }).unref(); send(res, 200, { ok: true }); return true;
      }
      if (seg[3] === "fonte" && seg[4] && metodo === "GET") { // arquivo da fonte (para @font-face)
        const f = m.fontes.find((x) => x.id === seg[4]); if (!f || !f.caminho || !fs.existsSync(f.caminho)) { send(res, 404, {}); return true; }
        streamFile(req, res, f.caminho); return true;
      }
      send(res, 404, { erro: "rota não encontrada" }); return true;
    } catch (e) { send(res, 500, { erro: e.message }); return true; }
  }
  return { tratar, ler, SECOES, EXT_SECAO, EXT_FONTE, instaladaNoPC: (f, p) => pasta().instaladaNoPC(f, p) };
};
