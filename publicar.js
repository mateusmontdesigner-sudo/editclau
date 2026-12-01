// Publicar o programa padrão no GitHub (30/11/2026), no PC onde se programa o EditClau.
//   node publicar.js "mensagem do commit"     gera os modelos, confere, faz o commit e envia (git push)
//   node publicar.js --teste                  só gera os modelos e confere (não mexe no git)
// Antes de enviar:
//   1. modelos/claude-equipe.md   = as seções "## EditClau: …" do CLAUDE.md deste PC, com a pasta do EditClau e a do
//      usuário trocadas por {{EDITCLAU}} e {{HOME/}} (o atualizador dos outros PCs aplica com os caminhos de lá)
//   2. modelos/banco-visual/      = o banco visual VAZIO para editor novo: como usar, como cadastrar e os scripts;
//      nenhuma ficha, referência, marca ou cliente (isso é do perfil de cada editor)
//   3. confere tudo o que vai subir: nome do editor, usuário do Windows, marcas do banco e e-mails param o envio
// Só Node e git (regra do antivírus: nada de shell do Windows além do git).
const fs = require("fs"), path = require("path"), os = require("os"), { spawnSync } = require("child_process");
const APP = __dirname, HOME = os.homedir();
const CONFIG = JSON.parse(fs.readFileSync(path.join(APP, "editclau.config.json"), "utf8"));
const teste = process.argv.includes("--teste"), msg = process.argv.slice(2).filter((a) => a !== "--teste").join(" ").trim();
const barra = (p) => p.split(path.sep).join("/");
const appB = barra(APP), homeB = barra(HOME);
const portatil = (t) => [[appB, "{{EDITCLAU}}"], [appB.split("/").join("\\"), "{{EDITCLAU}}"], [homeB, "{{HOME/}}"], [homeB.split("/").join("\\"), "{{HOME-WIN}}"]].reduce((s, [de, para]) => s.split(de).join(para), t);
const escreve = (rel, txt) => { const f = path.join(APP, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, txt, "utf8"); };

// 1. regras gerais
const md = fs.readFileSync(path.join(HOME, ".claude", "CLAUDE.md"), "utf8").replace(/\r\n/g, "\n");
const equipe = md.split(/\n(?=## )/).filter((p) => /^## EditClau:/i.test(p)).map((p) => p.replace(/\s+$/, ""));
if (!equipe.length) { console.error("✖ O CLAUDE.md deste PC não tem seções \"## EditClau: …\"."); process.exit(1); }
escreve("modelos/claude-equipe.md", portatil(equipe.join("\n\n") + "\n"));

// 2. banco visual vazio
const banco = CONFIG.banco || path.join(HOME, ".claude", "skills", "banco-visual"), dest = path.join(APP, "modelos", "banco-visual");
// o SKILL.md do modelo é escrito à mão (o daqui descreve as fichas deste editor); vêm daqui só o guia de cadastro e os scripts
if (!fs.existsSync(path.join(dest, "SKILL.md"))) { console.error("✖ Falta modelos/banco-visual/SKILL.md (modelo do banco vazio)."); process.exit(1); }
fs.rmSync(path.join(dest, "scripts"), { recursive: true, force: true });
for (const rel of ["adicionar-referencia.md"]) if (fs.existsSync(path.join(banco, rel))) escreve(path.join("modelos/banco-visual", rel), portatil(fs.readFileSync(path.join(banco, rel), "utf8")));
if (fs.existsSync(path.join(banco, "scripts"))) for (const f of fs.readdirSync(path.join(banco, "scripts"))) escreve(path.join("modelos/banco-visual/scripts", f), portatil(fs.readFileSync(path.join(banco, "scripts", f), "utf8")));
let cats = "const CATS = [];";
try { const m = fs.readFileSync(path.join(banco, "catalogo.js"), "utf8").match(/const CATS = \[[\s\S]*?\n\];/); if (m) cats = m[0]; } catch {}
escreve("modelos/banco-visual/catalogo.js", `// Catálogo do banco visual (fichas resumidas para o EditClau e o menu visual).\n// Ao criar ou mudar fichas, atualize ITEMS / REFS / RITMO / CTA / BROLL aqui.\nconst REFS = {};\n\n${cats}\n\nconst ITEMS = [];\nconst RITMO = [];\nconst CTA = [];\nconst BROLL = [];\nwindow.BANCO = { REFS, CATS, ITEMS, RITMO, CTA, BROLL };\n`);
escreve("modelos/banco-visual/referencias.md", "# Catálogo de referências\n\nReferências de estilo cadastradas por este editor (vídeos que ele mandou como exemplo). Cada linha leva o id, o formato, a duração, o que é e as fichas que nasceram dela.\n\n| Ref | Id do arquivo | Formato | Duração | Cortes | O que é | Fichas |\n| --- | --- | --- | --- | --- | --- | --- |\n");
escreve("modelos/banco-visual/clientes.md", "# Clientes (marcas)\n\nRegras de marca e de entrega dos clientes com que este editor trabalha. Fazem parte do **perfil do editor** (vão no \"Meu perfil\", nunca no programa padrão). O gosto do editor fica na skill pessoal dele (`editor-<nome>`).\n\n**Cada marca tem o seu arquivo em `marcas/`** com as diretrizes visuais dela (paleta, tipografia, textos, ícones, posições, movimento, som, entrega e o que foi aprendido nas revisões). **Antes de montar, revisar ou exportar um vídeo de uma marca, leia o arquivo dela inteiro.**\n\n| Marca | Arquivo | Situação |\n| --- | --- | --- |\n\n## Como manter\n\n- **Regra nova de marca** (o editor diz \"para a marca X…\", ou a mesma correção aparece em dois vídeos da mesma marca): registre no arquivo da marca, na seção certa, com data e projeto. Gosto que é só do editor continua na skill pessoal dele.\n- **Marca nova:** crie `marcas/<nome>.md` (kit, estilo e fichas, regras, aprendido nas revisões, entrega) e acrescente uma linha na tabela acima. Até o kit ser confirmado, proponha fichas e deixe o editor escolher.\n- O **banco de Marcas** do EditClau (`banco-marcas.json`, de cada PC) guarda os arquivos do kit (logos, ícones, fontes, cores); estes arquivos `.md` guardam as **diretrizes**. Quando os dois divergirem, pergunte ao editor.\n");
fs.mkdirSync(path.join(dest, "fichas"), { recursive: true }); fs.mkdirSync(path.join(dest, "marcas"), { recursive: true });
escreve("modelos/banco-visual/fichas/LEIA-ME.md", "# Fichas\n\nAs fichas de estilo deste editor (legendas, layouts, transições, efeitos, paletas, ganchos, ritmo, design e motion) nascem aqui conforme ele cadastra referências (ver `../adicionar-referencia.md`).\n");
escreve("modelos/banco-visual/marcas/LEIA-ME.md", "# Marcas\n\nUm arquivo `<marca>.md` por cliente deste editor (ver `../clientes.md`).\n");

// 3. conferência: nada de editor, usuário, marca ou e-mail no que vai subir
const termos = new Set();
const soma = (t) => { t = String(t || "").trim(); if (t.length >= 4) termos.add(t.toLowerCase()); };
for (const p of String(CONFIG.editor?.nome || "").split(/\s+/)) soma(p);
soma(CONFIG.editor?.nome); soma(os.userInfo().username); soma(path.basename(HOME));
try { for (const f of fs.readdirSync(path.join(banco, "marcas"))) { const n = f.replace(/\.md$/i, ""); soma(n.replace(/-/g, " ")); soma(n); } } catch {}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const proibido = new RegExp(`\\b(?:${[...termos].map(esc).join("|")})\\b|[\\w.+-]+@(?:gmail|hotmail|outlook|yahoo|icloud|live)\\.`, "i");
const git = (...a) => { const r = spawnSync("git", a, { cwd: APP, encoding: "utf8" }); if (r.status !== 0) throw new Error(`git ${a[0]}: ${(r.stderr || r.stdout || "").trim()}`); return r.stdout; };
git("add", "-A");
const lista = git("ls-files", "-z").split("\0").filter(Boolean), achados = [];
for (const rel of lista) {
  let t; try { t = fs.readFileSync(path.join(APP, rel)); } catch { continue; }
  if (t.includes(0)) continue; // binário
  const linhas = t.toString("utf8").split("\n");
  linhas.forEach((l, i) => { const m = l.match(proibido); if (m) achados.push(`${rel}:${i + 1}  «${m[0]}»`); });
  if (proibido.test(rel)) achados.push(`${rel} (nome do arquivo)`);
}
if (achados.length) {
  git("reset", "-q");
  console.error(`✖ Não enviado: ${achados.length} menção(ões) pessoal(is) no que ia subir:\n  ` + achados.slice(0, 40).join("\n  "));
  process.exit(1);
}
const mudou = git("diff", "--cached", "--name-only").split("\n").filter(Boolean);
console.log(`✔ Conferido: ${lista.length} arquivo(s), nenhuma menção de editor, usuário, marca ou e-mail. ${mudou.length} mudam.`);
if (teste) { git("reset", "-q"); process.exit(0); }
if (!mudou.length) { console.log("Nada novo para enviar."); process.exit(0); }
if (!msg) { git("reset", "-q"); console.error("✖ Falta a mensagem: node publicar.js \"o que mudou\""); process.exit(1); }
git("commit", "-q", "-m", msg);
git("push", "-q", "origin", "HEAD");
const sha = git("rev-parse", "HEAD").trim(), data = git("log", "-1", "--format=%cI").trim();
const repo = (git("remote", "get-url", "origin").match(/github\.com[/:]([^/]+\/[^/.]+)/) || [])[1] || CONFIG.repositorio || "";
fs.writeFileSync(path.join(APP, "editclau-versao.json"), JSON.stringify({ repo, sha, data, mensagem: msg.split("\n")[0], em: new Date().toISOString() }, null, 2));
console.log(`✔ Enviado ao GitHub: ${sha.slice(0, 7)} (${mudou.length} arquivo(s)).`);
