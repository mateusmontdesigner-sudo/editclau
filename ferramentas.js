// EditClau - Criado por Mateus Silva, 2026
// Ferramentas portáteis que faltam no PC (30/11/2026): baixa cada item de ferramentas.json (fonte oficial ou Release do
// repositório do EditClau), confere o SHA256 quando há, e descompacta em <ferramentas>\<destino> sem administrador.
// Execução externa: só o tar.exe do Windows (liberado na regra do antivírus), para o .tar.bz2 do Git; o resto é Node
// (https, zipper.js). Nada daqui roda instalador. O formato "pip" chama o python.exe (venv + pip) e o nvidia-smi.exe. Uso no server.js; teste: node ferramentas.js <id> <pasta destino>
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

// ---------- formato "pip" (01/12/2026): ambiente Python próprio montado das fontes oficiais (PyPI, download.pytorch.org),
// para pacotes grandes demais para um Release (o separador de voz: torch com CUDA ~2,7 GB + modelos ~1,7 GB).
// Placa NVIDIA: lida pelo nvidia-smi (vem com o driver). O "cuda" do item diz qual índice do torch usar por versão de CUDA.
function placaNvidia() {
  const exe = ["nvidia-smi.exe", path.join(process.env.SystemRoot || "C:\\Windows", "System32", "nvidia-smi.exe")];
  for (const e of exe) {
    try {
      const r = require("child_process").spawnSync(e, [], { encoding: "utf8", windowsHide: true, timeout: 15000 });
      const m = /CUDA (?:UMD )?Version:\s*([\d.]+)/i.exec(r.stdout || "");
      if (r.status === 0 && m) return { cuda: parseFloat(m[1]), nome: (/\|\s+\d+\s+(NVIDIA[^|]*?)\s{2,}/.exec(r.stdout) || [])[1] || "NVIDIA" };
    } catch {}
  }
  return null;
}
// roda um programa e devolve a saída; cada linha nova vai para aoLer (progresso)
const rodarProg = (exe, args, { cwd, aoLer, env } = {}) => new Promise((ok, no) => {
  const p = spawn(exe, args, { cwd, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: "utf-8", PIP_DISABLE_PIP_VERSION_CHECK: "1", ...env } });
  let txt = "";
  const pega = (d) => { const s = String(d); txt = (txt + s).slice(-6000); if (aoLer) for (const l of s.split(/\r?\n/)) if (l.trim()) aoLer(l.trim()); };
  p.stdout.on("data", pega); p.stderr.on("data", pega);
  p.on("close", (c) => (c === 0 ? ok(txt) : no(new Error(`${path.basename(exe)} saiu com erro: ${txt.trim().split(/\r?\n/).slice(-3).join(" | ").slice(0, 300)}`))));
  p.on("error", (e) => no(new Error(`${path.basename(exe)} não abriu (o antivírus pode ter barrado): ${e.message}`)));
});
const versaoPip = (ferr, item) => { try { return JSON.parse(fs.readFileSync(path.join(ferr, item.destino, "editclau-versao.json"), "utf8")); } catch { return null; } };
// instalado e na versão do manifesto, com os modelos baixados
function temPip(item, ferr) {
  const v = versaoPip(ferr, item);
  if (!v || v.versao !== item.versao || !fs.existsSync(path.join(ferr, item.destino, "Scripts", "python.exe"))) return false;
  const md = path.join(ferr, item.modelosDestino || item.destino + "-modelos");
  return (item.modelos || []).every((m) => fs.existsSync(path.join(md, m)));
}
// Python "embutido" (o do EditClau, sem o módulo venv, 02/12/2026): o ambiente vira uma cópia dele em <novo>/Scripts.
// O ._pth aponta "Lib\site-packages" a partir do python.exe e o pip instala em sys.prefix\Lib\site-packages (a pasta do
// exe), então os pacotes ficam dentro do ambiente. O pip vem copiado do Python base (nada a baixar).
function ambienteEmbutido(py, novo) {
  const base = path.dirname(py), scr = path.join(novo, "Scripts"), sp = path.join(scr, "Lib", "site-packages");
  fs.rmSync(novo, { recursive: true, force: true }); fs.mkdirSync(sp, { recursive: true });
  for (const d of fs.readdirSync(base, { withFileTypes: true })) if (d.isFile()) fs.copyFileSync(path.join(base, d.name), path.join(scr, d.name));
  for (const n of fs.readdirSync(path.join(base, "Lib", "site-packages")).filter((n) => /^pip(-[\d.]+\.dist-info)?$/i.test(n)))
    fs.cpSync(path.join(base, "Lib", "site-packages", n), path.join(sp, n), { recursive: true });
  if (!fs.existsSync(path.join(sp, "pip"))) throw new Error("o Python do EditClau está sem o pip; reinstale o item Python");
}
async function instalarPip(item, ctx, avisa) {
  const py = [path.join(ctx.ferr, "python", "python.exe"), ctx.python].find((p) => p && fs.existsSync(p));
  if (!py) throw new Error("precisa do Python do EditClau antes (item python)");
  const placa = placaNvidia();
  if (item.so === "nvidia" && !placa) throw new Error("este PC não tem placa NVIDIA");
  const idx = placa ? (item.pip.cuda || []).find((c) => placa.cuda >= c.min) : null;
  const indice = "https://download.pytorch.org/whl/" + (idx ? idx.indice : "cpu");
  const destino = path.join(ctx.ferr, item.destino), novo = destino + ".novo";
  fs.rmSync(novo, { recursive: true, force: true });
  // o venv nasce na pasta .novo e só troca no fim. Os .exe de Scripts guardam o caminho de onde nasceram, por isso
  // quem usa o ambiente chama sempre o python.exe dele (que se acha pelo pyvenv.cfg) e nunca os outros .exe.
  avisa(`${item.nome}: criando o ambiente`, 0.02);
  try { await rodarProg(py, ["-m", "venv", novo]); }
  catch (e) { if (!/No module named venv/i.test(e.message)) throw e; ambienteEmbutido(py, novo); }
  const vpy = path.join(novo, "Scripts", "python.exe");
  let ult = 0;
  const linha = (fase, f0, f1) => (l) => {
    const m = /^(?:Downloading|Collecting)\s+(\S+)/.exec(l); if (!m || Date.now() - ult < 1500) return; ult = Date.now();
    avisa(`${item.nome}: ${fase} (${path.basename(m[1]).slice(0, 60)})`, f0 + (f1 - f0) * 0.5);
  };
  avisa(`${item.nome}: baixando o PyTorch ${idx ? "para a placa (" + idx.indice + ")" : "(processador)"}`, 0.05);
  await rodarProg(vpy, ["-m", "pip", "install", "--no-input", ...item.pip.torch, "--index-url", indice], { aoLer: linha("baixando o PyTorch", 0.05, 0.55) });
  avisa(`${item.nome}: instalando os pacotes`, 0.55);
  const pac = item.pip.pacotes.map((p) => p.replace("{placa}", placa ? "gpu" : "cpu"));
  await rodarProg(vpy, ["-m", "pip", "install", "--no-input", ...pac], { aoLer: linha("instalando os pacotes", 0.55, 0.7) });
  // modelos numa pasta à parte: atualizar o ambiente não baixa de novo os modelos que já estão aqui
  const md = path.join(ctx.ferr, item.modelosDestino || item.destino + "-modelos"); fs.mkdirSync(md, { recursive: true });
  for (const [i, m] of (item.modelos || []).entries()) {
    if (fs.existsSync(path.join(md, m))) continue;
    avisa(`${item.nome}: baixando o modelo ${i + 1} de ${item.modelos.length}`, 0.7 + 0.28 * (i / item.modelos.length));
    // o baixador não informa andamento: mede o que já chegou na pasta (inclui o .partial)
    const medir = () => {
      let b = 0; try { for (const f of fs.readdirSync(md)) b += fs.statSync(path.join(md, f)).size; } catch {}
      const mb = Math.round(b / 1048576), total = item.modelosMb || 0;
      avisa(`${item.nome}: baixando o modelo ${i + 1} de ${item.modelos.length} (${mb}${total ? " de ~" + total : ""} MB)`, 0.7 + 0.28 * (total ? Math.min(1, mb / total) : i / item.modelos.length));
    };
    const relogio = setInterval(medir, 2000);
    try { await rodarProg(vpy, ["-c", item.pip.baixarModelo, "--download_model_only", "-m", m, "--model_file_dir", md]); }
    finally { clearInterval(relogio); }
    if (!fs.existsSync(path.join(md, m))) throw new Error(`o modelo ${m} não baixou`);
  }
  fs.writeFileSync(path.join(novo, "editclau-versao.json"), JSON.stringify({ versao: item.versao, indice: idx ? idx.indice : "cpu", placa: placa?.nome || null, em: new Date().toISOString() }, null, 2));
  if (fs.existsSync(destino)) fs.renameSync(destino, destino + ".velho-" + Date.now());
  fs.renameSync(novo, destino);
  for (const v of fs.readdirSync(ctx.ferr)) if (v.startsWith(item.destino + ".velho-")) fs.rmSync(path.join(ctx.ferr, v), { recursive: true, force: true });
  return destino;
}

// ---------- nome e ícone da janela (21/12/2026, pedido do editor): o electron.exe baixado é o do Electron puro, e o Windows
// (Gerenciador de Tarefas, mixer de volume, barra de tarefas) mostrava "Electron" com o ícone dele. O rcedit (oficial do
// Electron, item "marcajanela") grava no executável o ícone public/editclau.ico e o nome EditClau. O original fica ao lado
// como electron-original.exe. A janela aberta não impede: um .exe em uso não se sobrescreve, mas se renomeia.
const MARCA = "EditClau";
const _marca = new Map();
// a marca está no fim do executável (recursos): lê só os últimos 4 MB, uma vez por versão do arquivo
function janelaMarcada(ferr) {
  const exe = path.join(ferr, "janela", "electron.exe");
  let st; try { st = fs.statSync(exe); } catch { return true; } // sem a janela, não há o que marcar
  const k = st.size + ":" + st.mtimeMs, c = _marca.get(exe); if (c && c.k === k) return c.ok;
  let ok = false;
  try {
    const n = Math.min(st.size, 4 * 2 ** 20), b = Buffer.alloc(n), fd = fs.openSync(exe, "r");
    try { fs.readSync(fd, b, 0, n, st.size - n); } finally { fs.closeSync(fd); }
    const i = b.indexOf(Buffer.from("FileDescription", "utf16le"));
    ok = i >= 0 && b.subarray(i, i + 200).indexOf(Buffer.from(MARCA, "utf16le")) >= 0;
  } catch {}
  _marca.set(exe, { k, ok });
  return ok;
}
async function marcarJanela(ferr, rcedit, avisa) {
  const J = path.join(ferr, "janela"), exe = path.join(J, "electron.exe"), novo = path.join(J, "electron-novo.exe");
  if (!fs.existsSync(exe)) return;
  if (janelaMarcada(ferr)) return void janelaSemArgumento(ferr);
  avisa && avisa("Janela do EditClau: nome e ícone", 1);
  fs.copyFileSync(exe, novo);
  const args = [novo, "--set-icon", path.join(__dirname, "public", "editclau.ico"),
    ...["FileDescription", "ProductName", "CompanyName", "InternalName"].flatMap((k) => ["--set-version-string", k, MARCA]),
    "--set-version-string", "OriginalFilename", MARCA + ".exe"];
  try {
    await new Promise((ok, no) => {
      const p = spawn(rcedit, args, { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
      let err = ""; p.stderr.on("data", (d) => (err += d));
      p.on("error", no); p.on("close", (c) => (c === 0 ? ok() : no(new Error("rcedit: " + (err.trim() || "código " + c)))));
    });
  } catch (e) { fs.rmSync(novo, { force: true }); throw e; }
  const orig = path.join(J, "electron-original.exe");
  try { fs.rmSync(orig, { force: true }); } catch {} // em uso (janela aberta por ele): fica, e o original novo ganha outro nome
  const guarda = fs.existsSync(orig) ? path.join(J, `electron-original-${Date.now()}.exe`) : orig;
  fs.renameSync(exe, guarda);
  try { fs.renameSync(novo, exe); } catch (e) { fs.renameSync(guarda, exe); throw e; }
  _marca.delete(exe);
  janelaSemArgumento(ferr);
}

// ---------- electron.exe aberto sem a pasta (21/12/2026): a cada notificação o Electron regrava no menu Iniciar um atalho com
// o nome do executável apontando para o electron.exe SEM argumento (não há opção para desligar isso). Com o executável marcado
// "EditClau", esse atalho é o próprio EditClau.lnk, e abrir por ele dava a tela padrão do Electron. Aqui o Electron ganha um
// app próprio (resources/app) que carrega o janela/main.js do EditClau: sem argumento ele abre o EditClau. Com a pasta no
// argumento (EditClau.vbs, server.js) dá no mesmo: com resources/app o Electron sempre roda esse app.
// O "name" é o do janela/package.json: ele define a pasta de dados da janela (posição, localStorage).
function janelaSemArgumentoTexto() {
  const pasta = path.join(__dirname, "janela");
  return {
    "package.json": JSON.stringify({ name: "editclau-janela", version: "1.0.0", private: true, main: "index.js" }, null, 1) + "\n",
    "index.js": `// EditClau: gerado pelo ferramentas.js (janelaSemArgumento). Abre a janela do EditClau mesmo quando o electron.exe
// é aberto sem a pasta (atalho que o próprio Electron regrava no menu Iniciar). Refeito pelo servidor ao ligar.
const fs = require("fs"), path = require("path");
const gravada = ${JSON.stringify(pasta)};
const temMain = (p) => { try { return fs.statSync(path.join(p, "main.js")).isFile(); } catch { return false; } };
const doArg = process.argv.slice(1).find((a) => !a.startsWith("-") && path.basename(a).toLowerCase() === "janela" && temMain(a));
const pasta = doArg || (temMain(gravada) ? gravada : null);
if (pasta) require(path.join(pasta, "main.js"));
else {
  const { app, dialog } = require("electron");
  app.whenReady().then(() => { dialog.showErrorBox("EditClau", "Não achei a pasta do EditClau. Abra pelo atalho EditClau da área de trabalho."); app.quit(); });
}
`,
  };
}
// true quando o resources/app já está lá e aponta para este EditClau (ou quando não há janela instalada)
function janelaAbreSemArgumento(ferr) {
  const J = path.join(ferr, "janela"); if (!fs.existsSync(path.join(J, "electron.exe"))) return true;
  const D = path.join(J, "resources", "app");
  try { return Object.entries(janelaSemArgumentoTexto()).every(([n, t]) => fs.readFileSync(path.join(D, n), "utf8") === t); } catch { return false; }
}
function janelaSemArgumento(ferr) {
  if (janelaAbreSemArgumento(ferr)) return false;
  const D = path.join(ferr, "janela", "resources", "app"); fs.mkdirSync(D, { recursive: true });
  for (const [n, t] of Object.entries(janelaSemArgumentoTexto())) fs.writeFileSync(path.join(D, n), t);
  return true;
}

// ---------- HyperFrames barrado pelo antivírus (21/12/2026): um antivírus pode acusar o render (falso positivo) e apagar o
// bin/hyperframes.mjs do cache do npx no meio do trabalho; o npx então falha em 1 s ou o render sai sem vídeo. Aqui só se
// confere e se avisa: nada reinstala sozinho nem tenta escapar do antivírus (quem reinstala é o Claude, a pedido do editor).
const AVISO_HF = "O antivírus barrou o HyperFrames e apagou o programa dele. Peça ao Claude para reinstalar o HyperFrames.";
function hyperframesBarrado() {
  // a pasta que o npx usa para "npx hyperframes" (sem versão, como o EditClau chama): o nome é o sha512 do pedido, 16 letras
  // (libnpmexec). Outras pastas (versões fixas, testes, as renomeadas à mão) não contam: quebradas, ficariam acusando para sempre
  const pasta = crypto.createHash("sha512").update("hyperframes").digest("hex").slice(0, 16);
  const hf = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "npm-cache", "_npx", pasta, "node_modules", "hyperframes");
  return fs.existsSync(path.join(hf, "package.json")) && !fs.existsSync(path.join(hf, "bin", "hyperframes.mjs"));
}

// item: um de ferramentas.json; ctx: { ferr, home, repo ("dono/nome"), python, tmp, onProgresso(texto, fração 0–1) }
async function instalar(item, ctx) {
  if (item.formato === "pip") return instalarPip(item, ctx, (t, f) => ctx.onProgresso && ctx.onProgresso(t, f));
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
    // formato "exe" (21/12/2026): um programa avulso, sem descompactar (o rcedit); "aplicar" diz o que fazer com ele depois
    if (item.formato === "exe") {
      const destino = path.join(ctx.ferr, item.destino), final = path.join(destino, path.basename(new URL(item.url).pathname));
      if (!(fs.existsSync(final) && item.sha256 && (await sha256(final)) === item.sha256)) {
        const arq = await baixar(item.url, path.join(tmp, path.basename(final)), item.nome);
        if (item.sha256 && (await sha256(arq)) !== item.sha256) throw new Error("o arquivo baixado não confere (download incompleto ou trocado)");
        fs.mkdirSync(destino, { recursive: true }); fs.copyFileSync(arq, final);
      }
      if (item.aplicar === "marca-janela") await marcarJanela(ctx.ferr, final, avisa);
      return destino;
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

module.exports = { lerManifesto, instalar, hubHF, placaNvidia, temPip, rodarProg, janelaMarcada, janelaAbreSemArgumento, janelaSemArgumento, hyperframesBarrado, AVISO_HF };

if (require.main === module) {
  const [id, dest] = process.argv.slice(2), it = lerManifesto(__dirname).find((i) => i.id === id);
  if (!it || !dest) { console.error("uso: node ferramentas.js <id> <pasta destino> [dono/repo]"); process.exit(1); }
  fs.mkdirSync(dest, { recursive: true });
  let ult = 0;
  instalar(it, { ferr: dest, home: os.homedir(), repo: process.argv[4], onProgresso: (t) => { if (Date.now() - ult > 3000) { ult = Date.now(); console.log(t); } } })
    .then((d) => console.log("ok:", d)).catch((e) => { console.error("falhou:", e.message); process.exit(1); });
}
