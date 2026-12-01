// Ferramentas portáteis que faltam no PC (30/11/2026): baixa cada item de ferramentas.json (fonte oficial ou Release do
// repositório do EditClau), confere o SHA256 quando há, e descompacta em <ferramentas>\<destino> sem administrador.
// Execução externa: só o tar.exe do Windows (liberado na regra do antivírus), para o .tar.bz2 do Git; o resto é Node
// (https, zipper.js). Nada daqui roda instalador. Uso no server.js; teste: node ferramentas.js <id> <pasta destino>
const fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto");
const { spawn } = require("child_process");
const github = require("./github");
const { extrairZip } = require("./zipper");

const lerManifesto = (app) => JSON.parse(fs.readFileSync(path.join(app, "ferramentas.json"), "utf8")).itens || [];
const hubHF = (home) => process.env.HF_HUB_CACHE || path.join(process.env.HF_HOME || path.join(home, ".cache", "huggingface"), "hub");
const sha256 = (f) => new Promise((ok, no) => { const h = crypto.createHash("sha256"); fs.createReadStream(f).on("data", (d) => h.update(d)).on("end", () => ok(h.digest("hex"))).on("error", no); });
const tarExe = () => path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe");
// excluir: pastas que o Windows não cria (o .tar.bz2 do Git traz /dev com atalhos Unix); conferir: arquivo que prova que
// o essencial saiu (o tar.exe sai com erro por qualquer atalho que não conseguiu criar, mesmo com o resto inteiro)
const rodarTar = (arq, dest, excluir = [], conferir = null) => new Promise((ok, no) => {
  const p = spawn(tarExe(), ["-xf", arq, "-C", dest, ...excluir.flatMap((e) => ["--exclude", e, "--exclude", "./" + e])], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
  let err = ""; p.stderr.on("data", (d) => { if (err.length < 2000) err += d; });
  p.on("close", (c) => (c === 0 || (conferir && fs.existsSync(path.join(raizUnica(dest), conferir))) ? ok() : no(new Error("não consegui descompactar (o antivírus pode ter barrado): " + err.trim().slice(0, 200)))));
  p.on("error", (e) => no(new Error("tar.exe do Windows não abriu: " + e.message)));
});
// acha um arquivo pelo nome em qualquer nível de uma pasta
const acharNome = (dir, nome) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isFile() && e.name.toLowerCase() === nome.toLowerCase()) return f; if (e.isDirectory()) { const r = acharNome(f, nome); if (r) return r; } } return null; };
// pasta com um único diretório dentro (zip com pasta-raiz) → esse diretório
const mover = (de, para) => { try { fs.renameSync(de, para); } catch (e) { if (e.code !== "EXDEV") throw e; fs.cpSync(de, para, { recursive: true }); fs.rmSync(de, { recursive: true, force: true }); } };
const raizUnica = (dir) => { const l = fs.readdirSync(dir, { withFileTypes: true }); return l.length === 1 && l[0].isDirectory() ? path.join(dir, l[0].name) : dir; };

// item: um de ferramentas.json; ctx: { ferr, home, repo ("dono/nome"), tmp, onProgresso(texto, fração 0–1) }
async function instalar(item, ctx) {
  const avisa = (t, f) => ctx.onProgresso && ctx.onProgresso(t, f);
  const tmp = path.join(ctx.tmp || ctx.ferr, ".baixando-" + item.id); // na mesma unidade do destino (renomear é instantâneo)
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const mb = (n) => (n / 1048576).toFixed(0);
  const baixar = async (url, destino, rotulo) => {
    await github.pegar(url, { destino, tempo: 180000, onProgresso: (b, t) => avisa(`${rotulo}: baixando ${mb(b)}${t ? " de " + mb(t) : ""} MB`, t ? b / t : 0) });
    return destino;
  };
  try {
    if (item.formato === "huggingface") {
      const { repo, rev, arquivos } = item.hf, base = path.join(hubHF(ctx.home), "models--" + repo.replace("/", "--"));
      const snapTmp = path.join(tmp, rev);
      for (const [i, a] of arquivos.entries()) await baixar(`https://huggingface.co/${repo}/resolve/${rev}/${a}`, path.join(snapTmp, a), `${item.nome} (${i + 1}/${arquivos.length})`);
      const snap = path.join(base, "snapshots", rev);
      fs.mkdirSync(path.join(base, "refs"), { recursive: true }); fs.rmSync(snap, { recursive: true, force: true });
      fs.mkdirSync(path.dirname(snap), { recursive: true }); mover(snapTmp, snap);
      fs.writeFileSync(path.join(base, "refs", "main"), rev);
      return snap;
    }
    let url = item.url;
    if (item.githubUltimo) {
      const r = await github.pegar(`https://api.github.com/repos/${item.githubUltimo.repo}/releases/latest`);
      const re = new RegExp(item.githubUltimo.arquivo), a = (r.assets || []).find((x) => re.test(x.name));
      if (!a) throw new Error("o arquivo não está mais na página oficial de " + item.githubUltimo.repo);
      url = a.browser_download_url;
    }
    if (!url) throw new Error("item sem endereço de download");
    if (url.includes("{repositorio}")) { if (!ctx.repo) throw new Error("falta o link do GitHub do EditClau"); url = url.replace("{repositorio}", "https://github.com/" + ctx.repo); }
    const arq = await baixar(url, path.join(tmp, "pacote" + (item.formato === "tar" ? ".tar" : ".zip")), item.nome);
    if (item.sha256) { avisa(`${item.nome}: conferindo`, 1); if ((await sha256(arq)) !== item.sha256) throw new Error("o arquivo baixado não confere (download incompleto ou trocado)"); }
    const x = path.join(tmp, "x"); fs.mkdirSync(x, { recursive: true });
    avisa(`${item.nome}: descompactando`, 1);
    if (item.formato === "tar") await rodarTar(arq, x, item.excluir || [], item.conferir);
    else await extrairZip(arq, x, { onProgresso: (p) => avisa(`${item.nome}: descompactando`, p.total ? p.feito / p.total : 1) });
    fs.rmSync(arq, { force: true });
    const destino = path.join(ctx.ferr, item.destino), novo = destino + ".novo";
    fs.rmSync(novo, { recursive: true, force: true });
    if (item.pegar) {
      fs.mkdirSync(novo, { recursive: true });
      for (const n of item.pegar) { const f = acharNome(x, n); if (!f) throw new Error(`${n} não veio no pacote`); fs.copyFileSync(f, path.join(novo, n)); }
    } else fs.renameSync(raizUnica(x), novo);
    // troca: a pasta antiga (se houver, incompleta) sai; a nova entra no lugar
    if (fs.existsSync(destino)) fs.renameSync(destino, destino + ".velho-" + Date.now());
    fs.renameSync(novo, destino);
    for (const v of fs.readdirSync(ctx.ferr)) if (v.startsWith(item.destino + ".velho-")) fs.rmSync(path.join(ctx.ferr, v), { recursive: true, force: true });
    return destino;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

module.exports = { lerManifesto, instalar, hubHF };

if (require.main === module) {
  const [id, dest] = process.argv.slice(2), it = lerManifesto(__dirname).find((i) => i.id === id);
  if (!it || !dest) { console.error("uso: node ferramentas.js <id> <pasta destino> [dono/repo]"); process.exit(1); }
  fs.mkdirSync(dest, { recursive: true });
  let ult = 0;
  instalar(it, { ferr: dest, home: os.homedir(), repo: process.argv[4], onProgresso: (t) => { if (Date.now() - ult > 3000) { ult = Date.now(); console.log(t); } } })
    .then((d) => console.log("ok:", d)).catch((e) => { console.error("falhou:", e.message); process.exit(1); });
}
