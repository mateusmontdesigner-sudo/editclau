// EditClau - Criado por Mateus Silva, 2026
// Oficina do designer: PhotoCraft (PSD, efeitos de pixel) e VectorCraft (AI, PDF, formas), os portáteis da
// mesma família do EffectCraft. Tudo local, sem créditos e sem abrir janela. O motor da arte continua sendo o arte.js (SVG).
// Quem roda é o Claude (pelo terminal), nunca o server.js. Os arquivos do editor são só lidos.
//
// Uso:
//   node oficina.js ler <arquivo.psd|psb|ai|pdf|eps|svg|cdr> --saida <pasta> [--largura 1600] [--conferir] [--json]
//        PSD: receita.md (camadas, textos e efeitos com os números), receita.json (tudo) e arte.png (a imagem que o Photoshop
//        guardou no arquivo). --conferir monta também a recomposta.png pelo PhotoCraft e mede a diferença (dobra o tempo).
//        AI/PDF e outros vetores: receita.md, <n>.png e <n>.svg de cada prancheta (textos em curvas), cores e fontes.
//   node oficina.js psd <arte.svg> --saida <arte.psd> [--slides N --slide i] [--largura W --altura H] [--fontes <pasta>]
//        Entrega em PSD com camadas: cada elemento com data-camada="Nome" vira uma camada; o que não tem vai na camada "Fundo".
//        <text data-camada="…" data-editavel> vira texto editável quando dá (cor lisa, um estilo só, fonte instalada).
//   node oficina.js foto  <argumentos do photocraft-cli>     ex.: foto commands --filter blur
//   node oficina.js vetor <argumentos do vectorcraft-cli>    ex.: vetor convert logo.svg logo.pdf
// Tempo: cada execução lê todas as fontes do PC antes de começar (num PC com 1.300 fontes, ~50 s no PhotoCraft e ~10 s no
// VectorCraft). Por isso tudo aqui vai numa execução só; nos modos foto e vetor, junte os passos num "run" com vários --cmd.
// Antivírus: só chama photocraft-cli.exe, vectorcraft-cli.exe, ffmpeg, ffprobe, node e o navegador, direto (sem shell).
const fs = require("fs"), os = require("os"), path = require("path");
const { spawnSync, execFileSync } = require("child_process");
const FERR = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "EditClau", "ferramentas");
const sair = (m) => { console.error("ERRO: " + m); process.exit(1); };
const exe = (nome, env) => [process.env[env], path.join(FERR, nome, nome + "-cli.exe")].filter(Boolean).find((c) => fs.existsSync(c))
  || sair(`${nome} não está instalado neste PC: EditClau › Configuração › Atualizar aplicativo (Baixar o que falta)`);
const foto = () => exe("photocraft", "PHOTOCRAFT_CLI"), vetor = () => exe("vectorcraft", "VECTORCRAFT_CLI");
const ENV = { ...process.env, VECTORCRAFT_NO_PREFS: "1" };
const rodar = (cli, args) => {
  const r = spawnSync(cli, args, { encoding: "utf8", windowsHide: true, env: ENV, maxBuffer: 1 << 29, timeout: 15 * 60000 });
  if (r.error) sair(`${path.basename(cli)}: ${r.error.message}`);
  return r;
};
const certo = (cli, args, oque) => { const r = rodar(cli, args); if (r.status !== 0) sair(`${oque}: ${((r.stderr || "") + (r.stdout || "")).trim().slice(-700)}`); return r.stdout; };

const [modo, ...resto] = process.argv.slice(2);
const opt = {}, soltos = [];
if (modo === "ler" || modo === "psd") for (let i = 0; i < resto.length; i++) /^--(json|conferir)$/.test(resto[i]) ? (opt[resto[i].slice(2)] = true) : resto[i].startsWith("--") ? (opt[resto[i].slice(2)] = resto[++i]) : soltos.push(resto[i]);

// diferença entre duas imagens do mesmo tamanho, em RGB sobre branco: % de pixels que mudam mais de 10 níveis
function diferenca(a, b) {
  try {
    const tam = (f) => execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", f], { windowsHide: true }).toString().trim().split(/[\r\n]/)[0];
    const t = tam(a); if (t !== tam(b)) return null;
    const ler = (f) => execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", `color=white:s=${t.replace(",", "x")},format=gbrp`, "-i", f, "-filter_complex", "[1:v]format=gbrap[i];[0:v][i]overlay=format=gbrp,format=rgb24", "-frames:v", "1", "-f", "rawvideo", "-"], { windowsHide: true, maxBuffer: 1 << 30 });
    const x = ler(a), y = ler(b); let n = 0;
    for (let i = 0; i < x.length; i += 3) if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])) > 10) n++;
    return +((n / (x.length / 3)) * 100).toFixed(2);
  } catch { return null; }
}

function lisa(f) { // imagem de uma cor só
  try { const b = execFileSync("ffmpeg", ["-v", "error", "-i", f, "-vf", "scale=64:64,format=rgb24", "-frames:v", "1", "-f", "rawvideo", "-"], { windowsHide: true }); return b.every((v, i) => Math.abs(v - b[i % 3]) < 3); } catch { return true; }
}

// ---------- ler PSD
const hex = (c) => (c && Array.isArray(c.c) && /rgb/i.test(c.mode || "") ? "#" + c.c.slice(0, 3).map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0")).join("") : null);
const num = (v) => (typeof v === "number" ? +v.toFixed(3) : v);
function chato(o, pre = "") { // parâmetros de um efeito numa linha: cor em hex, números curtos
  return Object.entries(o || {}).flatMap(([k, v]) => {
    if (v == null || k === "enabled" || /anti_alias|knocks_out/.test(k)) return [];
    if (hex(v)) return [`${pre}${k} ${hex(v)}`];
    if (k === "common") return chato(v, pre);
    if (Array.isArray(v)) return [`${pre}${k} ${JSON.stringify(v, (_, z) => (hex(z) ? hex(z) : num(z))).slice(0, 300)}`];
    return typeof v === "object" ? chato(v, pre + k + ".") : [`${pre}${k} ${num(v)}`];
  });
}
function lerPsd(arq, saida) {
  const rec = path.join(saida, "recomposta.png"), cli = foto();
  const doc = JSON.parse(certo(cli, ["info", arq, "--detail", "--compact", "--approve-high-memory"], "não consegui ler o PSD"));
  fs.writeFileSync(path.join(saida, "receita.json"), JSON.stringify(doc, null, 1));
  const L = [], avisos = [...(doc.warnings || []).map((w) => (typeof w === "string" ? w : JSON.stringify(w)))], fontes = new Set(); let n = 0;
  const andar = (lista, d) => (lista || []).forEach((l) => {
    n++; const t = "  ".repeat(d), b = l.bounds;
    L.push(`${t}- **${l.name}** (${l.kind})${l.visible ? "" : " OCULTA"} · ${l.blend} ${Math.round(l.opacity * 100)}%${l.fill < 1 ? ` · preenchimento ${Math.round(l.fill * 100)}%` : ""}${l.clipped ? " · recortada na camada de baixo" : ""}${l.hasMask || l.hasVectorMask ? " · máscara" : ""}${b ? ` · x ${b[0]} y ${b[1]} ${b[2]}×${b[3]}` : ""}`);
    if (l.text) {
      L.push(`${t}  - texto: ${JSON.stringify(l.text.text)}`);
      const vistos = new Set();
      for (const r of l.text.runs || []) {
        const s = r.style; fontes.add(s.font_family);
        const px = num((s.size_pt * doc.resolution) / 72), q = `${s.font_family} ${s.font_style || s.weight} · ${num(s.size_pt)} pt (${px} px antes da escala da camada) · ${hex(s.color) || "cor?"} · tracking ${num(s.tracking)}${s.leading_pt ? ` · entrelinha ${num(s.leading_pt)} pt` : ""}`;
        if (!vistos.has(q)) { vistos.add(q); L.push(`${t}  - ${q}`); }
      }
    }
    if (l.effects?.enabled !== false) for (const e of l.effects?.data || []) for (const [nome, p] of Object.entries(e))
      if ((p.enabled ?? p.common?.enabled) !== false) L.push(`${t}  - efeito ${nome}: ${chato(p).join(" · ")}`);
    if (l.smartFiltersEnabled !== false) for (const f of l.smartFilters || []) if (f.visible) {
      const fora = /unsupported/i.test(f.command);
      L.push(`${t}  - filtro ${fora ? f.params?.name + " (só o resultado: os ajustes não são lidos)" : f.command + " " + JSON.stringify(f.params).slice(0, 400)}`);
      if (fora) avisos.push(`"${l.name}": o filtro ${f.params?.name} não tem os ajustes legíveis`);
    }
    if (l.smartSource) L.push(`${t}  - objeto inteligente: ${l.smartSource.fileName || l.smartSource.kind}`);
    andar(l.children || l.layers, d + 1);
  });
  andar(doc.layers, 0);
  // a imagem que o próprio Photoshop guardou no arquivo (Maximizar compatibilidade) é a referência fiel
  const arte = path.join(saida, "arte.png"); let dif = null;
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", arq, "-frames:v", "1", arte], { windowsHide: true });
  const temArte = fs.existsSync(arte) && !lisa(arte); // sem Maximizar compatibilidade o Photoshop grava uma imagem toda branca
  if (!temArte) { fs.rmSync(arte, { force: true }); avisos.push("o PSD não traz a imagem pronta: a recomposta.png é do PhotoCraft; peça ao editor um JPG ou PNG da arte para comparar"); }
  if (opt.conferir || !temArte) { certo(cli, ["convert", arq, rec, "--approve-high-memory"], "não consegui montar a imagem do PSD"); if (temArte) dif = diferenca(arte, rec); }
  if (!temArte || !opt.conferir) {} else if (dif == null) avisos.push("não deu para comparar a recomposição com a imagem do Photoshop");
  else if (dif > 10) avisos.push(`a recomposição difere em ${dif}% dos pixels: olhe as duas imagens e veja o que o PhotoCraft não desenhou`);
  return { tipo: "psd", largura: doc.width, altura: doc.height, resolucao: doc.resolution, modo: doc.mode, camadas: n, fontes: [...fontes], diferenca: dif, avisos,
    md: `Camadas de cima para baixo.${dif == null ? "" : ` Diferença da recomposição para a imagem do Photoshop: ${dif}% dos pixels.`}\n\n${L.join("\n")}` };
}

// ---------- ler AI, PDF e outros vetores
function lerVetor(arq, saida) {
  const cli = vetor(), ext = path.extname(arq).toLowerCase(), avisos = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), "editclau-oficina-"));
  try {
    const info = JSON.parse(certo(cli, ["info", arq], "não consegui abrir o arquivo"));
    let fonte = arq, peloPdf = ext === ".pdf";
    if (ext === ".ai" || ext === ".ait" || ext === ".pdf") {
      // um .ai traz duas versões: os dados de edição do Illustrator (o VectorCraft refaz o texto e pode cortar letra) e a página
      // PDF, que é o desenho fiel. Numa cópia, a chave dos dados de edição muda de nome e sobra só a página.
      const bin = fs.readFileSync(arq).toString("latin1");
      if (bin.slice(0, 1024).includes("%PDF")) {
        fonte = path.join(tmp, "pagina.pdf"); peloPdf = true;
        fs.writeFileSync(fonte, Buffer.from(bin.replace(/\/PieceInfo/g, "/PieceInfX"), "latin1"));
        if (ext !== ".pdf" && !bin.includes("/PieceInfo")) avisos.push("não achei os dados de edição para separar: confira os textos letra por letra");
      } else avisos.push("AI salvo sem 'Criar arquivo compatível com PDF': confira os textos, ou peça para salvar de novo com a opção marcada");
    }
    if (/^\.(cdr|cdt|cmx)$/.test(ext)) avisos.push("CorelDRAW: textos, degradês, padrões e contornos se perdem na leitura. Peça o arquivo exportado em PDF ou SVG");
    const pr = info.artboards || [], total = Math.max(1, pr.length), n = Math.min(total, 30), cores = new Map();
    if (total > n) avisos.push(`o arquivo tem ${total} pranchetas; li as ${n} primeiras`);
    const passos = [], svgs = [];
    for (let i = 0; i < n; i++) {
      const base = path.join(saida, String(i + 1)), alvo = pr.length ? { artboard: i } : {}, lar = pr[i]?.rect?.[2];
      svgs.push(base + ".svg");
      passos.push({ command: "document.export", params: { path: base + ".png", format: "png", ...alvo, scale: lar ? Math.min(64, (+opt.largura || 1600) / lar) : 2 } }, { command: "document.export", params: { path: base + ".svg", format: "svg", ...alvo, svg: { outlineText: true } } });
    }
    const lista = path.join(tmp, "passos.json"); fs.writeFileSync(lista, JSON.stringify(passos));
    for (const l of certo(cli, ["run", "--in", fonte, "--commands", lista], "não consegui exportar as pranchetas").split(/\r?\n/)) {
      let r; try { r = JSON.parse(l).result || {}; } catch { continue; }
      for (const w of [...(r.importWarnings || []), ...(r.warnings || [])]) if (!avisos.includes(w)) avisos.push(w);
    }
    for (const f of svgs) {
      if (!fs.existsSync(f)) sair("não saiu " + f);
      for (const m of fs.readFileSync(f, "utf8").matchAll(/#[0-9a-f]{6}\b/gi)) cores.set(m[0].toLowerCase(), (cores.get(m[0].toLowerCase()) || 0) + 1);
    }
    const cortado = avisos.some((w) => /doesn't fit|don't fit/i.test(w));
    if (cortado) avisos.unshift("TEXTO CORTADO na leitura: não use esta saída sem comparar com a arte original");
    const C = [...cores].sort((a, b) => b[1] - a[1]).slice(0, 24).map((c) => c[0]), F = (info.fonts || []).map((f) => `${f.family} ${f.style || ""}${f.missing ? " (não instalada)" : ""}`.trim());
    return { tipo: "vetor", fiel: peloPdf, pranchetas: n, fontes: F, cores: C, textoCortado: cortado, avisos,
      md: `Lido ${peloPdf ? "pela página PDF (o desenho fiel)" : "pelos dados do arquivo"}. Objetos: ${JSON.stringify(info.kinds || {})}.\n\n${pr.slice(0, n).map((p, i) => `- ${i + 1}. **${p.name}** ${p.rect ? `${num(p.rect[2])}×${num(p.rect[3])}` : ""}`).join("\n")}\n\nCores (pelo uso): ${C.join(" ")}\n\nFontes: ${F.join(", ") || "nenhuma (texto em curvas)"}` };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

function ler() {
  const arq = path.resolve(soltos[0] || ""); if (!soltos[0] || !opt.saida) sair("uso: node oficina.js ler <arquivo> --saida <pasta>");
  if (!fs.existsSync(arq)) sair("não achei " + arq);
  const saida = path.resolve(opt.saida); fs.mkdirSync(saida, { recursive: true });
  const { md, ...r } = /\.(psd|psb|pdd)$/i.test(arq) ? lerPsd(arq, saida) : lerVetor(arq, saida);
  fs.writeFileSync(path.join(saida, "receita.md"), `# ${path.basename(arq)}\n\n${md}\n\n## Avisos\n\n${r.avisos.map((a) => "- " + a).join("\n") || "nenhum"}\n`);
  console.log(JSON.stringify({ ok: true, ...r, saida }, null, opt.json ? 0 : 2));
}

// ---------- entregar em PSD com camadas
function textosDoSvg(svg, nav, tmp) { // posição, cor e fonte calculadas pelo navegador (vale com transform e CSS)
  const js = `const o=[];document.querySelectorAll('text[data-camada][data-editavel]').forEach(t=>{const s=getComputedStyle(t),m=t.getCTM(),r=t.ownerSVGElement.getCTM();
const ts=[...t.querySelectorAll('tspan')],pl=ts.filter(x=>x.hasAttribute('x')||x.hasAttribute('dy')||x.hasAttribute('y')),ig=ts.every(x=>{const c=getComputedStyle(x);return ['fill','fontFamily','fontSize','fontWeight','fontStyle','letterSpacing'].every(k=>c[k]===s[k])});
const p=t.getStartPositionOfChar(0),lin=(pl.length?pl:[t]).map(x=>x.textContent.replace(/\\s+/g,' ').trim()),y2=pl[1]?t.getStartPositionOfChar(t.textContent.indexOf(pl[1].textContent)).y:null;
let efeito=s.mixBlendMode!=='normal'||s.stroke!=='none'||s.textTransform!=='none';for(let e=t;e&&e.ownerSVGElement;e=e.parentElement){const c=getComputedStyle(e);if(c.filter!=='none'||c.maskImage&&c.maskImage!=='none'||c.clipPath!=='none'||+c.opacity<1)efeito=true}
const ax=parseFloat((pl[0]&&pl[0].getAttribute('x'))||t.getAttribute('x')||0);
o.push({nome:t.dataset.camada,lin,ig,efeito,fill:s.fill,op:+s.fillOpacity,fam:s.fontFamily.split(',')[0].replace(/["']/g,''),peso:+s.fontWeight,ital:s.fontStyle==='italic',tam:parseFloat(s.fontSize),esp:parseFloat(s.letterSpacing)||0,anc:s.textAnchor,ax,y:p.y,ent:y2==null?null:y2-p.y,m:[m.a,m.b,m.c,m.d,m.e,m.f]})});
document.body.innerHTML='<pre id="r"></pre>';document.getElementById('r').textContent=JSON.stringify(o)`;
  const hp = path.join(tmp, "t.html"); fs.writeFileSync(hp, `<!doctype html><meta charset="utf-8"><body>${svg}<script>${js}</script></body>`);
  const r = execFileSync(nav, ["--headless=new", "--disable-gpu", "--virtual-time-budget=3000", "--dump-dom", "file:///" + hp.replace(/\\/g, "/")], { windowsHide: true, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 26, timeout: 60000 });
  const m = /<pre id="r">([\s\S]*?)<\/pre>/.exec(r); if (!m) return [];
  return JSON.parse(m[1].replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&"));
}
function psd() {
  const arq = path.resolve(soltos[0] || ""); if (!soltos[0] || !/\.psd$/i.test(opt.saida || "")) sair("uso: node oficina.js psd <arte.svg> --saida <arte.psd> [--slides N --slide i] [--largura W --altura H]");
  const cli = foto(), saida = path.resolve(opt.saida), N = Math.max(1, +opt.slides || 1), slide = Math.min(N, Math.max(1, +opt.slide || 1));
  const svg = fs.readFileSync(arq, "utf8").replace(/^\uFEFF/, "").replace(/<\?xml[^>]*\?>/, ""), vb = /viewBox\s*=\s*["']([^"']+)["']/.exec(svg); if (!vb) sair("o SVG precisa de viewBox");
  const [vx, vy, vw, vh] = vb[1].trim().split(/[\s,]+/).map(Number), sw = vw / N, W = Math.round(+opt.largura || sw), H = Math.round(+opt.altura || vh), ex = W / sw;
  const nomes = [...new Set([...svg.matchAll(/data-camada\s*=\s*["']([^"']+)["']/g)].map((m) => m[1]))];
  if (!nomes.length) sair('nenhum elemento com data-camada="Nome" no SVG: marque as camadas antes (fundo, pessoa, título, acabamento…)');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "editclau-psd-")), lado = path.join(path.dirname(arq), `.camada-${process.pid}.svg`), avisos = [];
  // janela do slide pedido: cada camada é renderizada só nela
  const janela = svg.replace(/viewBox\s*=\s*["'][^"']+["']/, `viewBox="${vx + (slide - 1) * sw} ${vy} ${sw} ${vh}"`);
  const render = (css, nome, transp) => {
    fs.writeFileSync(lado, janela.replace(/<svg\b[^>]*>/, (m) => m + (css ? `<style>${css}</style>` : "")));
    const d = path.join(tmp, nome); execFileSync(process.execPath, [path.join(__dirname, "design", "arte.js"), lado, "--saida", d, "--largura", String(W), "--altura", String(H), ...(transp ? ["--transparente"] : []), ...(opt.fontes ? ["--fontes", opt.fontes] : [])], { windowsHide: true, stdio: "ignore" });
    return path.join(d, "1.png");
  };
  const q = (s) => `[data-camada="${s.replace(/["\\]/g, "\\$&")}"]`;
  try {
    const cheia = render("", "cheia"); let passos = []; const cmd = (id, p) => passos.push("--cmd", id, "--params", JSON.stringify(p));
    let textos = []; if (/data-editavel/.test(svg)) try { textos = textosDoSvg(janela.replace(/<svg\b([^>]*)>/, (m, at) => `<svg${at.replace(/\s(width|height)\s*=\s*["'][^"']*["']/g, "")} width="${W}" height="${H}" preserveAspectRatio="none">`), require("./design/arte").acharNavegador(), tmp); } catch (e) { avisos.push("textos editáveis não lidos: " + e.message.slice(0, 120)); }
    const semFonte = new Set(), prontas = {}, imagem = (css, nome) => (prontas[nome] ||= render(css, nome, true)); // a 2ª volta reaproveita as camadas
    const por = (png, nome) => { cmd("file.placeEmbedded", { path: png, scale: 100, smartObject: false, center: [W / 2, H / 2] }); cmd("layer.renameLayer", { name: nome }); };
    let editaveis = 0;
    const montar = () => { passos = []; editaveis = 0; avisos.length = 0; if (textos.length) cmd("type.fonts", {});
    por(imagem(`[data-camada],[data-camada] *{visibility:hidden!important}`, "base"), "Fundo");
    nomes.forEach((nome, i) => {
      const t = textos.filter((x) => x.nome === nome), x = t[0];
      const cor = x && /^rgb\((\d+), (\d+), (\d+)\)$/.exec(x.fill), porque = !x ? null : t.length > 1 ? "nome de camada repetido" : x.efeito ? "tem efeito, contorno ou transparência" : !x.ig ? "mistura estilos" : !cor || x.op < 1 ? "cor não é lisa" : Math.abs(x.m[1]) + Math.abs(x.m[2]) > 1e-3 || Math.abs(x.m[0] - x.m[3]) > 0.01 ? "está girado ou deformado" : semFonte.has(x.fam.toLowerCase()) ? `a fonte ${x.fam} não está instalada` : null;
      if (x && !porque) {
        const e = x.m[3]; editaveis++;
        cmd("type.create", { x: x.ax * x.m[0] + x.m[4], y: x.y * e + x.m[5], text: x.lin.join("\n"), name: nome, align: { middle: "center", end: "right" }[x.anc] || "left", font: x.fam, weight: x.peso, italic: x.ital, size: x.tam * e, color: "#" + cor.slice(1).map((v) => (+v).toString(16).padStart(2, "0")).join(""), tracking: Math.round((x.esp / x.tam) * 1000), ...(x.ent ? { leading: x.ent * e } : {}) });
        return;
      }
      if (porque) avisos.push(`"${nome}" foi como imagem: ${porque}`);
      por(imagem(`*{visibility:hidden}${q(nome)},${q(nome)} *{visibility:visible!important}${q(nome)} [data-camada]:not(${q(nome)}),${q(nome)} [data-camada]:not(${q(nome)}) *{visibility:hidden!important}`, "c" + i), nome);
    });
    return certo(cli, ["run", "--new", JSON.stringify({ width: W, height: H, background: "transparent", resolution: 72 }), ...passos, "--out", saida], "não consegui montar o PSD"); };
    fs.mkdirSync(path.dirname(saida), { recursive: true });
    const saiu = montar();
    if (editaveis) { // fonte que o PC não tem: refaz com aquele texto em imagem
      const f = saiu.split(/\r?\n/).map((l) => { try { return JSON.parse(l); } catch { return {}; } }).find((l) => l.command === "type.fonts"), tem = new Set((f?.result?.families || []).map((x) => x.toLowerCase()));
      for (const x of textos) if (tem.size && !tem.has(x.fam.toLowerCase())) semFonte.add(x.fam.toLowerCase());
      if (semFonte.size) montar();
    }
    const prova = path.join(tmp, "prova.png"); // a imagem pronta que vai dentro do PSD
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", saida, "-frames:v", "1", prova], { windowsHide: true });
    const dif = diferenca(cheia, prova), vista = saida.replace(/\.psd$/i, ".previa.png"); fs.copyFileSync(prova, vista);
    if (dif == null || dif > 2) avisos.push(`o PSD difere da arte em ${dif ?? "?"}% dos pixels: olhe a prévia.${editaveis ? " Texto editável muda um pouco o espaçamento quando a fonte do PC não é a mesma versão da do Google; para ficar idêntico, tire o data-editavel." : ""} Veja também a ordem das camadas, mistura (mix-blend-mode) e o que ficou sem data-camada`);
    console.log(JSON.stringify({ ok: true, psd: saida, previa: vista, camadas: ["Fundo", ...nomes], textosEditaveis: editaveis, diferenca: dif, avisos }, null, 2));
  } finally { fs.rmSync(lado, { force: true }); fs.rmSync(tmp, { recursive: true, force: true }); }
}

if (modo === "ler") ler();
else if (modo === "psd") psd();
else if (modo === "foto" || modo === "vetor") {
  if (/^(mcp|serve|droplet)$/.test(resto[0] || "") || resto.includes("--in-place")) sair("a oficina não abre servidor nem grava por cima do original");
  const r = spawnSync(modo === "foto" ? foto() : vetor(), resto, { stdio: "inherit", windowsHide: true, env: ENV });
  process.exit(r.status ?? 1);
} else sair("uso: node oficina.js ler | psd | foto | vetor (veja o começo do arquivo)");
