// EditClau - Criado por Mateus Silva, 2026
// Publicar o programa padrão no GitHub (30/11/2026), no PC onde se programa o EditClau.
//   node publicar.js "mensagem do commit"     gera os modelos, confere, faz o commit e envia (git push)
//   node publicar.js --teste                  só gera os modelos e confere (não mexe no git)
// Antes de enviar:
//   1. modelos/claude-equipe.md   = as seções "## EditClau: …" do CLAUDE.md deste PC, com a pasta do EditClau e a do
//      usuário trocadas por {{EDITCLAU}} e {{HOME/}} (o atualizador dos outros PCs aplica com os caminhos de lá)
//   2. modelos/banco-visual/      = o banco visual VAZIO para editor novo: como usar, como cadastrar e os scripts;
//      nenhuma ficha, referência, marca ou cliente (isso é do perfil de cada editor)
//   3. confere tudo o que vai subir: nome do editor, usuário do Windows, marcas do banco e e-mails param o envio
//   4. confere o código (01/12/2026): sintaxe de todo .js que muda (node --check), linhas novas que chamam programa que
//      o antivírus vigia, e sessão do Claude mexendo no EditClau nos últimos 3 min (fora a que está publicando)
// Vários PCs programando (01/12/2026):
//   node publicar.js --ligar [dono/nome]      liga ao GitHub uma pasta instalada pelo zip/instalador (sem mexer nos
//                                             arquivos); depois disso este PC também publica (login do GitHub no 1º envio)
//   Antes de enviar, confere se o GitHub tem versão mais nova (de outro PC). Se este PC já recebeu essa versão pelo
//   Atualizar aplicativo, segue; se não recebeu (ou os dois PCs mexeram no mesmo arquivo), para e diz o que fazer.
// Só Node e git (regra do antivírus: nada de shell do Windows além do git; o node --check roda o próprio Node).
const fs = require("fs"), path = require("path"), os = require("os"), { spawnSync } = require("child_process");
const APP = __dirname, HOME = os.homedir();
const CONFIG = JSON.parse(fs.readFileSync(path.join(APP, "editclau.config.json"), "utf8"));
// Cada versão envia só para o ramo dela (22/12/2026): a de testes ("testes": true na configuração) para "testes", o oficial para "main"
const TESTES = CONFIG.testes === true, RAMO = TESTES ? "testes" : "main", REMOTO = "origin/" + RAMO;
const PERFIL = TESTES ? path.join(APP, "perfil-testes") : HOME; // onde estão o CLAUDE.md e as skills desta versão
const args = process.argv.slice(2), teste = args.includes("--teste"), ligar = args.includes("--ligar");
const msg = args.filter((a) => !a.startsWith("--")).join(" ").trim();
// Git portátil do EditClau (PC da empresa) quando o git não está no PATH
{ const g = path.join(process.env.LOCALAPPDATA || path.join(HOME, "AppData", "Local"), "EditClau", "ferramentas", "git", "cmd");
  if (fs.existsSync(path.join(g, "git.exe"))) process.env.PATH = g + path.delimiter + (process.env.PATH || ""); }
// a diferença de um arquivo grande passa fácil do 1 MB que o Node aceita por padrão
const GRANDE = 256 * 1048576;
const git = (...a) => { const r = spawnSync("git", a, { cwd: APP, encoding: "utf8", maxBuffer: GRANDE }); if (r.error) throw new Error(r.error.code === "ENOENT" ? "o Git não está neste PC (Configuração → Atualizar aplicativo baixa o portátil)" : r.error.code === "ENOBUFS" ? `git ${a[0]}: a resposta passou de ${GRANDE / 1048576} MB (confira se algum arquivo mudou inteiro, como o fim de linha)` : `git ${a[0]}: ${r.error.message}`); if (r.status !== 0) throw new Error(`git ${a[0]}: ${(r.stderr || r.stdout || "").trim()}`); return r.stdout; };
const blob = (ref, rel) => { const r = spawnSync("git", ["show", `${ref}:${rel}`], { cwd: APP, maxBuffer: GRANDE }); return r.status === 0 ? r.stdout : null; };
const sair = (t) => { console.error("✖ " + t); process.exit(1); };
// arquivos que começam com "." (.gitignore, .gitattributes, .claude/CLAUDE.md) não vêm na instalação nem no Atualizar:
// faltando aqui, voltam do git (senão o envio os apagaria do GitHub, e sem o .gitignore subiria a configuração do PC)
const restaurarOcultos = () => { const l = git("ls-files", "--deleted").split("\n").filter((r) => r && /(^|\/)\./.test(r)); if (l.length) git("checkout", "--", ...l); return l; };
const repoCfg = () => { const m = String(args.find((a) => /\//.test(a) && !a.startsWith("--")) || CONFIG.repositorio || "").match(/(?:github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/); return m ? `${m[1]}/${m[2]}` : ""; };
try {
  if (ligar) {
    const repo = repoCfg(); if (!repo) sair("diga o repositório: node publicar.js --ligar dono/nome");
    if (fs.existsSync(path.join(APP, ".git"))) { console.log("Esta pasta já está ligada ao GitHub."); process.exit(0); }
    // liga na versão que esta pasta TEM (gravada pelo Atualizar aplicativo), não na mais nova: senão o que veio depois
    // pareceria "mudança daqui" e um envio desfaria o trabalho do outro PC
    let base = null; try { const v = JSON.parse(fs.readFileSync(path.join(APP, "editclau-versao.json"), "utf8")); if (v.repo === repo) base = v.sha; } catch {}
    if (!base) sair("não sei de que versão do GitHub esta pasta é. Faça antes Configuração → Atualizar aplicativo (ele grava a versão) e rode o --ligar de novo.");
    git("init", "-q", "-b", RAMO);
    git("remote", "add", "origin", `https://${repo.split("/")[0]}@github.com/${repo}.git`); // o dono no link escolhe a conta certa no login
    git("config", "user.name", "EditClau"); git("config", "user.email", "editclau@users.noreply.github.com"); // nada pessoal no histórico público
    git("fetch", "-q", "origin", RAMO);
    git("reset", "-q", "--mixed", base); // só o índice do git: os arquivos desta pasta ficam como estão
    restaurarOcultos();
    const dif = git("status", "--porcelain").split("\n").filter(Boolean);
    console.log(`✔ Ligada ao GitHub (${repo}). ${dif.length ? dif.length + " arquivo(s) daqui diferem da versão do GitHub (entram no próximo envio)." : "Igual à versão do GitHub."}`);
    process.exit(0);
  }
  if (!fs.existsSync(path.join(APP, ".git"))) sair("esta pasta ainda não está ligada ao GitHub. Rode antes: node publicar.js --ligar dono/nome");
  // trava: a pasta tem que estar no ramo da versão dela (testes nunca vai para o oficial, nem o contrário)
  const ramoAqui = git("rev-parse", "--abbrev-ref", "HEAD").trim();
  if (ramoAqui !== RAMO) sair(`esta é a versão ${TESTES ? "de testes" : "oficial"} e só envia para o ramo "${RAMO}", mas a pasta está no ramo "${ramoAqui}". Nada foi enviado.`);
  // versão mais nova no GitHub (outro PC publicou)?
  git("fetch", "-q", "origin", RAMO);
  restaurarOcultos(); // antes da conferência: faltando aqui, eles pareceriam "apagados por este PC"
  if (+git("rev-list", "--count", "HEAD.." + REMOTO).trim()) {
    const velhos = [], ambos = [];
    for (const rel of git("diff", "--name-only", "HEAD", REMOTO).split("\n").filter(Boolean)) {
      const f = path.join(APP, rel), aqui = fs.existsSync(f) ? fs.readFileSync(f) : null, la = blob(REMOTO, rel), antes = blob("HEAD", rel);
      const igual = (a, b) => (a == null ? b == null : b != null && a.equals(b));
      if (igual(aqui, la)) continue;                                   // este PC já tem a versão nova
      if (igual(aqui, antes)) velhos.push([rel, f, la]);              // só o outro PC mexeu: dá para trazer
      else ambos.push(rel);                                            // os dois mexeram: conflito
    }
    if (ambos.length) sair(`o GitHub tem mudanças de outro PC nos mesmos arquivos que você mexeu aqui:\n  ${ambos.join("\n  ")}\nNada foi enviado nem trocado. Peça ao Claude para juntar as duas versões desses arquivos (a do outro PC: git show ${REMOTO}:<arquivo>) e publique de novo.`);
    // arquivos que só o outro PC mudou: traz a versão dele (este PC não tinha mexido neles)
    for (const [, f, la] of velhos) { if (la == null) fs.rmSync(f, { force: true }); else { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, la); } }
    if (velhos.length) console.log(`↓ Trazidos do GitHub (mudanças de outro PC): ${velhos.length} arquivo(s): ${velhos.slice(0, 6).map((v) => v[0]).join(", ")}${velhos.length > 6 ? "…" : ""}. Reinicie o servidor do EditClau depois do envio.`);
    git("reset", "-q", "--mixed", REMOTO); // o envio sai por cima da versão do outro PC
  }
  restaurarOcultos();
} catch (e) { sair(e.message); }
const barra = (p) => p.split(path.sep).join("/");
const appB = barra(APP), homeB = barra(HOME);
const portatil = (t) => [...(TESTES ? [[barra(PERFIL), "{{HOME/}}"], ["localhost:" + (CONFIG.port || 4000), "localhost:4000"]] : []), [appB, "{{EDITCLAU}}"], [appB.split("/").join("\\"), "{{EDITCLAU}}"], [homeB, "{{HOME/}}"], [homeB.split("/").join("\\"), "{{HOME-WIN}}"]].reduce((s, [de, para]) => s.split(de).join(para), t);
const escreve = (rel, txt) => { const f = path.join(APP, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, txt, "utf8"); };

// 1. regras gerais
const md = fs.readFileSync(path.join(PERFIL, ".claude", "CLAUDE.md"), "utf8").replace(/\r\n/g, "\n");
const equipe = md.split(/\n(?=## )/).filter((p) => /^## EditClau:/i.test(p)).map((p) => p.replace(/\s+$/, ""));
if (!equipe.length) { console.error("✖ O CLAUDE.md deste PC não tem seções \"## EditClau: …\"."); process.exit(1); }
escreve("modelos/claude-equipe.md", portatil(equipe.join("\n\n") + "\n"));

// 2. banco visual vazio
const banco = CONFIG.banco || path.join(PERFIL, ".claude", "skills", "banco-visual"), dest = path.join(APP, "modelos", "banco-visual");
// o SKILL.md do modelo é escrito à mão (o daqui descreve as fichas deste editor); vêm daqui só o guia de cadastro e os scripts
if (!fs.existsSync(path.join(dest, "SKILL.md"))) { console.error("✖ Falta modelos/banco-visual/SKILL.md (modelo do banco vazio)."); process.exit(1); }
fs.rmSync(path.join(dest, "scripts"), { recursive: true, force: true });
// o motor Design saiu do banco visual em 03/12/2026: o banco de quem ainda tem fichas de Design não leva a parte dele para o modelo
const semDesign = (t) => {
  const r = t.replace(/\r\n/g, "\n").replace(/## Design \(arte estática\)\n[\s\S]*?(?=\n\*\*Novos por motor\*\*|\n## |$)/, "").replace(/\n{3,}/g, "\n\n");
  return t.includes("\r\n") ? r.replace(/\n/g, "\r\n") : r; // mantém o fim de linha do arquivo
};
for (const rel of ["adicionar-referencia.md"]) if (fs.existsSync(path.join(banco, rel))) escreve(path.join("modelos/banco-visual", rel), portatil(semDesign(fs.readFileSync(path.join(banco, rel), "utf8"))));
if (fs.existsSync(path.join(banco, "scripts"))) for (const f of fs.readdirSync(path.join(banco, "scripts"))) escreve(path.join("modelos/banco-visual/scripts", f), portatil(fs.readFileSync(path.join(banco, "scripts", f), "utf8")));
let cats = "const CATS = [];";
try { const m = fs.readFileSync(path.join(banco, "catalogo.js"), "utf8").match(/const CATS = \[[\s\S]*?\n\];/); if (m) cats = m[0].replace(/\r\n/g, "\n").split("\n").filter((l) => !/motor:\s*"design"/.test(l)).join("\n"); } catch {}
escreve("modelos/banco-visual/catalogo.js", `// Catálogo do banco visual (fichas resumidas para o EditClau e o menu visual).\n// Ao criar ou mudar fichas, atualize ITEMS / REFS / RITMO / CTA / BROLL aqui.\nconst REFS = {};\n\n${cats}\n\nconst ITEMS = [];\nconst RITMO = [];\nconst CTA = [];\nconst BROLL = [];\nwindow.BANCO = { REFS, CATS, ITEMS, RITMO, CTA, BROLL };\n`);
escreve("modelos/banco-visual/referencias.md", "# Catálogo de referências\n\nReferências de estilo cadastradas por este editor (vídeos que ele mandou como exemplo). Cada linha leva o id, o formato, a duração, o que é e as fichas que nasceram dela.\n\n| Ref | Id do arquivo | Formato | Duração | Cortes | O que é | Fichas |\n| --- | --- | --- | --- | --- | --- | --- |\n");
escreve("modelos/banco-visual/clientes.md", "# Clientes (marcas)\n\nRegras de marca e de entrega dos clientes com que este editor trabalha. Fazem parte do **perfil do editor** (vão no \"Meu perfil\", nunca no programa padrão). O gosto do editor fica na skill pessoal dele (`editor-<nome>`).\n\n**Cada marca tem o seu arquivo em `marcas/`** com as diretrizes visuais dela (paleta, tipografia, textos, ícones, posições, movimento, som, entrega e o que foi aprendido nas revisões). **Antes de montar, revisar ou exportar um vídeo de uma marca, leia o arquivo dela inteiro.**\n\n| Marca | Arquivo | Situação |\n| --- | --- | --- |\n\n## Como manter\n\n- **Regra nova de marca** (o editor diz \"para a marca X…\", ou a mesma correção aparece em dois vídeos da mesma marca): registre no arquivo da marca, na seção certa, com data e projeto. Gosto que é só do editor continua na skill pessoal dele.\n- **Marca nova:** crie `marcas/<nome>.md` (kit, estilo e fichas, regras, aprendido nas revisões, entrega) e acrescente uma linha na tabela acima. Até o kit ser confirmado, proponha fichas e deixe o editor escolher.\n- O **banco de Marcas** do EditClau (`banco-marcas.json`, de cada PC) guarda os arquivos do kit (logos, ícones, fontes, cores); estes arquivos `.md` guardam as **diretrizes**. Quando os dois divergirem, pergunte ao editor.\n");
fs.mkdirSync(path.join(dest, "fichas"), { recursive: true }); fs.mkdirSync(path.join(dest, "marcas"), { recursive: true });
escreve("modelos/banco-visual/fichas/LEIA-ME.md", "# Fichas\n\nAs fichas de estilo deste editor (legendas, layouts, transições, efeitos, paletas, ganchos, ritmo, design e motion) nascem aqui conforme ele cadastra referências (ver `../adicionar-referencia.md`).\n");
escreve("modelos/banco-visual/marcas/LEIA-ME.md", "# Marcas\n\nUm arquivo `<marca>.md` por cliente deste editor (ver `../clientes.md`).\n");

// 3. conferência: nada de editor, usuário, marca ou e-mail no que vai subir
const ASSINATURA = "Criado por Mateus Silva, 2026";
const termos = new Set();
const soma = (t) => { t = String(t || "").trim(); if (t.length >= 4) termos.add(t.toLowerCase()); };
for (const p of String(CONFIG.editor?.nome || "").split(/\s+/)) soma(p);
soma(CONFIG.editor?.nome); soma(os.userInfo().username); soma(path.basename(HOME));
try { for (const f of fs.readdirSync(path.join(banco, "marcas"))) { const n = f.replace(/\.md$/i, ""); soma(n.replace(/-/g, " ")); soma(n); } } catch {}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const proibido = new RegExp(`\\b(?:${[...termos].map(esc).join("|")})\\b|[\\w.+-]+@(?:gmail|hotmail|outlook|yahoo|icloud|live)\\.`, "i");
git("add", "-A");
const lista = git("ls-files", "-z").split("\0").filter(Boolean), achados = [];
for (const rel of lista) {
  let t; try { t = fs.readFileSync(path.join(APP, rel)); } catch { continue; }
  if (t.includes(0)) continue; // binário
  const linhas = t.toString("utf8").split("\n");
  linhas.forEach((l, i) => { const m = l.split(ASSINATURA).join("").match(proibido); if (m) achados.push(`${rel}:${i + 1}  «${m[0]}»`); }); // a assinatura de autoria é a única menção permitida
  if (proibido.test(rel)) achados.push(`${rel} (nome do arquivo)`);
}
if (achados.length) {
  git("reset", "-q");
  console.error(`✖ Não enviado: ${achados.length} menção(ões) pessoal(is) no que ia subir:\n  ` + achados.slice(0, 40).join("\n  "));
  process.exit(1);
}
const mudou = git("diff", "--cached", "--name-only").split("\n").filter(Boolean);

// 4. conferências do código (01/12/2026): o que vai subir funciona, não traz comando que o antivírus barra e nenhuma
// sessão do Claude está no meio de um trabalho no EditClau. Qualquer uma para o envio e diz o motivo (o botão mostra).
const parar = (titulo, itens) => { git("reset", "-q"); console.error(`✖ Não enviado: ${titulo}\n  ` + itens.slice(0, 30).join("\n  ")); process.exit(1); };
const novosOuMudados = git("diff", "--cached", "--name-only", "--diff-filter=ACMR").split("\n").filter(Boolean);
// 4a. sintaxe de todo .js que muda (um erro de digitação derrubaria o EditClau em todos os PCs)
const sintaxe = [];
for (const rel of novosOuMudados.filter((r) => /\.js$/i.test(r))) {
  const r = spawnSync(process.execPath, ["--check", path.join(APP, rel)], { encoding: "utf8", windowsHide: true });
  if (r.status !== 0) {
    const err = String(r.stderr || ""), lin = (/:(\d+)\r?\n/.exec(err) || [])[1];
    sintaxe.push(`${rel}${lin ? ", linha " + lin : ""}: ${(err.split(/\r?\n/).find((l) => /Error/.test(l)) || "erro de sintaxe").trim()}`);
  }
}
if (sintaxe.length) parar(`erro de sintaxe em ${sintaxe.length} arquivo(s) (o EditClau não abriria nos outros PCs):`, sintaxe);
// 4b. antivírus: linhas NOVAS dos .js que chamam o que o Kaspersky vigia (regras/codigo.md). Só as novas: as exceções
// já testadas (o previa.js religando pelo wscript, o desinstalador que escreve um .cmd) ficam como estão.
const VIGIADOS = /["'`](?:powershell|pwsh|rundll32|mshta|cscript|wscript|reg|regsvr32|certutil|bitsadmin)(?:\.exe)?(?=["'`\s])/i;
const antivirus = [];
{
  let arq = null, n = 0;
  for (const l of git("diff", "--cached", "-U0", "--", "*.js").split("\n")) {
    if (l.startsWith("+++ ")) { arq = l.slice(6); continue; }
    const h = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(l); if (h) { n = +h[1]; continue; }
    if (!l.startsWith("+") || !arq) continue;
    const linha = l.slice(1), m = linha.trim().startsWith("//") ? null : linha.match(VIGIADOS);
    if (m) antivirus.push(`${arq}:${n}  «${m[0].slice(1)}»`);
    n++;
  }
}
if (antivirus.length) parar(`${antivirus.length} linha(s) nova(s) chamam programa que o antivírus vigia (o Kaspersky derrubaria o EditClau; veja regras/codigo.md):`, antivirus);
// 4c. sessão do Claude trabalhando no EditClau agora (editou ou rodou comando na pasta nos últimos 3 min): o envio
// levaria o trabalho dela pela metade. A sessão que está publicando (CLAUDE_CODE_SESSION_ID) não conta.
const ocupadas = [];
{
  const raiz = path.join(HOME, ".claude", "projects"), agora = Date.now(), JANELA = 3 * 60000, propria = process.env.CLAUDE_CODE_SESSION_ID || "";
  const appN = appB.toLowerCase(), toca = (s) => String(s || "").split("\\").join("/").toLowerCase().includes(appN);
  let pastas = []; try { pastas = fs.readdirSync(raiz, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch {}
  for (const d of pastas) {
    let arqs = []; try { arqs = fs.readdirSync(path.join(raiz, d.name)).filter((f) => /^[0-9a-f-]{36}\.jsonl$/i.test(f) && !f.startsWith(propria || "\0")); } catch { continue; }
    for (const f of arqs) {
      const full = path.join(raiz, d.name, f); let st; try { st = fs.statSync(full); } catch { continue; }
      if (agora - st.mtimeMs > JANELA) continue;
      let txt = ""; try { const fd = fs.openSync(full, "r"), tam = Math.min(st.size, 600000), b = Buffer.alloc(tam); fs.readSync(fd, b, 0, tam, st.size - tam); fs.closeSync(fd); txt = b.toString("utf8"); } catch { continue; }
      let ultima = 0, oque = "", titulo = "";
      for (const linha of txt.split("\n")) {
        if (!linha.includes('"tool_use"') && !linha.includes("customTitle")) continue;
        let j; try { j = JSON.parse(linha); } catch { continue; }
        if (j.customTitle) titulo = j.customTitle;
        const t = Date.parse(j.timestamp || 0); if (!(agora - t < JANELA)) continue;
        for (const c of j.message?.content || []) {
          if (c.type !== "tool_use") continue;
          const alvo = c.input?.file_path || c.input?.notebook_path || c.input?.command || "";
          if (toca(alvo) && t > ultima) { ultima = t; oque = c.input?.file_path ? path.basename(c.input.file_path) : "comando na pasta"; }
        }
      }
      if (ultima) ocupadas.push(`sessão «${titulo || "sem título"}»: mexeu há ${Math.round((agora - ultima) / 1000)} s (${oque})`);
    }
  }
}
if (ocupadas.length) parar(`${ocupadas.length === 1 ? "uma sessão do Claude está" : ocupadas.length + " sessões do Claude estão"} trabalhando no EditClau agora. Espere terminar e publique de novo (o envio levaria o trabalho pela metade):`, ocupadas);

console.log(`✔ Conferido: ${lista.length} arquivo(s), nenhuma menção de editor, usuário, marca ou e-mail. ${mudou.length} mudam.`);
console.log(`✔ Código: sintaxe ok em ${novosOuMudados.filter((r) => /\.js$/i.test(r)).length} .js, nada que o antivírus vigia, nenhuma sessão do Claude mexendo agora.`);
if (teste) { git("reset", "-q"); process.exit(0); }
if (!mudou.length) { console.log("Nada novo para enviar."); process.exit(0); }
if (!msg) { git("reset", "-q"); console.error("✖ Falta a mensagem: node publicar.js \"o que mudou\""); process.exit(1); }
git("commit", "-q", "-m", msg);
git("push", "-q", "origin", "HEAD:refs/heads/" + RAMO);
const sha = git("rev-parse", "HEAD").trim(), data = git("log", "-1", "--format=%cI").trim();
const repo = (git("remote", "get-url", "origin").match(/github\.com[/:]([^/]+\/[^/.]+)/) || [])[1] || CONFIG.repositorio || "";
fs.writeFileSync(path.join(APP, "editclau-versao.json"), JSON.stringify({ repo, sha, data, mensagem: msg.split("\n")[0], em: new Date().toISOString() }, null, 2));
console.log(`✔ Enviado ao GitHub: ${sha.slice(0, 7)} (${mudou.length} arquivo(s)).`);
