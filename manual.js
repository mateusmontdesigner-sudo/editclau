// EditClau - Criado por Mateus Silva, 2026
// Manual único (22/12/2026): as regras da equipe, a parte do editor deste PC e o índice das skills num arquivo só, MANUAL.md na
// pasta do EditClau, para qualquer IA de código. É GERADO: a fonte continua sendo o CLAUDE.md e as skills do perfil, então não
// há segunda cópia para manter. O MANUAL.md é de cada PC (tem a parte pessoal) e não vai para o GitHub. Regra: regras/manual.md.
//   node manual.js                 gera o MANUAL.md e mostra onde ficou
//   node manual.js --conferir      confere se todo caminho citado existe
//   node manual.js "<projeto>"     põe no AGENTS.md do projeto o bloco que aponta para o manual
// Só Node, nenhum programa externo (regra do antivírus).
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const APP = __dirname, ARQ = path.join(APP, "MANUAL.md");
const ler = (f) => { try { return fs.readFileSync(f, "utf8").replace(/^\uFEFF/, ""); } catch { return ""; } };
const CONFIG = (() => { try { return JSON.parse(ler(path.join(APP, "editclau.config.json"))); } catch { return {}; } })();
const TESTES = CONFIG.testes === true, PERFIL = TESTES ? path.join(APP, "perfil-testes") : os.homedir();
const barra = (p) => p.split(path.sep).join("/");
const SKILLS = path.join(PERFIL, ".claude", "skills");
const banco = () => CONFIG.banco || path.join(SKILLS, "banco-visual");
const SO_CLAUDE = new Set(["publicar-editclau", "atualizar-editclau"]); // manutenção do programa
const PAPEIS = ["editor-base", "banco-visual", "diretor", "motion", "designer", "sonorizador", "colorista", "desenhista", "analista-de-referencia", "assistir-video"];
const VIDEO = ["hyperframes", "hyperframes-cli", "hyperframes-registry", "media-use"]; // do próprio HyperFrames: ficam na pasta comum das IAs

function gravar(f, t, marca) { // só grava se mudou, e troca de uma vez
  if (marca) t = "\uFEFF" + t; // com a marca no começo, o PowerShell do Windows acerta os acentos
  let a = null; try { a = fs.readFileSync(f, "utf8"); } catch {}
  if (a === t) return false;
  const tmp = f + ".tmp-editclau"; fs.writeFileSync(tmp, t, "utf8"); fs.renameSync(tmp, f); return true;
}
function descricao(md) {
  const cab = (md.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---/) || [])[1] || "", m = cab.match(/^description:[ \t]*([>|][+-]?[ \t]*\n(?:[ \t]+.*\n?)+|.*)/m);
  const d = m ? m[1].replace(/^[>|][+-]?\s*/, "").replace(/\s+/g, " ").trim().replace(/^(["'])(.*)\1$/, "$2") : "";
  return d.replace(/\|/g, "/");
}
function skills() {
  const out = [], tem = new Set(), soma = (nome, pasta, grupo) => { const f = path.join(pasta, "SKILL.md"), t = ler(f); if (t && !tem.has(nome)) { tem.add(nome); out.push({ nome, arquivo: barra(f), grupo, texto: descricao(t) }); } };
  const pessoal = CONFIG.editor?.skill;
  let noPc = []; try { noPc = fs.readdirSync(SKILLS); } catch {}
  for (const n of PAPEIS) soma(n, n === "banco-visual" ? banco() : path.join(SKILLS, n), "equipe");
  for (const n of noPc.filter((x) => (pessoal ? x === pessoal : /^editor-(?!base$)/.test(x)))) soma(n, path.join(SKILLS, n), "editor");
  for (const n of VIDEO) for (const r of [path.join(os.homedir(), ".agents", "skills"), SKILLS, path.join(os.homedir(), ".claude", "skills")]) soma(n, path.join(r, n), "video");
  return out;
}
// o que é do editor mora na skill pessoal ou no banco, mas os papéis citam só o nome do arquivo
function citados(lista) {
  const p = lista.find((s) => s.grupo === "editor"), out = [];
  if (p) { const d = path.dirname(p.arquivo); out.push(["`erros.md` (caderno de erros, todos os papéis leem)", path.join(d, "erros.md")], ["`licoes-indice.md` (lições das revisões)", path.join(d, "licoes-indice.md")]); }
  out.push(["`clientes.md` (marca de cada cliente)", path.join(banco(), "clientes.md")]);
  for (const [d, n] of [["editor-base", "vídeo"], ["motion", "motion"], ["analista-de-referencia", "arte"]]) out.push([`\`conhecimento.md\` de ${n} (o que o editor ensinou)`, path.join(banco(), "skills", d, "conhecimento.md")]);
  return out.filter(([, f]) => fs.existsSync(f));
}
function texto() {
  const L = [], app = barra(APP), claude = barra(path.join(PERFIL, ".claude")), lista = skills();
  const regras = ler(path.join(PERFIL, ".claude", "CLAUDE.md")).replace(/\r\n/g, "\n").split(/\n(?=## )/).map((s) => s.trim()).filter((s) => /^## (EditClau:|Editor deste PC)/i.test(s));
  const linha = (s) => `| \`${s.nome}\` | ${s.texto || "sem descrição"} | \`${s.arquivo}\` |`, tab = (g) => lista.filter((s) => s.grupo === g).map(linha);
  L.push(`# Manual do EditClau${TESTES ? " (versão de testes)" : ""}`, "", "> Gerado pelo EditClau. Não edite aqui (seria apagado): ver `regras/manual.md`.", "");
  L.push("Para **qualquer IA de código** que trabalhe num projeto do EditClau. Os vídeos são projetos em HTML (HyperFrames); o editor revisa por quadro no EditClau e você aplica o que ele pede nos arquivos do projeto.", "");
  L.push("## Ordem de trabalho", "", "1. Na pasta do projeto, leia `ONDE-PAROU.md` (se existir) e assuma o trabalho no diário: `regras/diario.md`.", "2. Ache a tarefa na tabela de \"EditClau: regras da equipe\", abaixo, e leia o arquivo de `regras/` indicado, inteiro.", "3. **Não pule:** antes de montar, revisar ou exportar, abra os `SKILL.md` de `editor-base`, `banco-visual` e da skill pessoal do editor, mais o do papel que a tarefa toca (nota de som: `sonorizador`; de animação: `motion`; de arte: `designer`). Os caminhos estão no índice abaixo. É ali que está o critério; as regras só dizem o procedimento.", "4. Trabalhe só na pasta do projeto, confira pelo que a regra manda medir e anote cada passo concluído.", "");
  L.push("## Onde ficam as coisas neste PC", "", `- **Programa EditClau** (\`<EditClau>\` nas regras; \`regras/…\` e os scripts \`*.js\` são daqui): \`${app}\``, `- **Pasta das skills:** \`${claude}/skills\`. Onde uma regra disser \`~/.claude/…\`, é \`${claude}/…\`.`, `- **Banco visual:** \`${barra(banco())}\``, `- **Servidor:** http://localhost:${CONFIG.port || 4000}`, "");
  const cit = citados(lista); if (cit.length) L.push("Arquivos que as skills citam só pelo nome:", "", ...cit.map(([n, f]) => `- ${n}: \`${barra(f)}\``), "");
  L.push("## Se você não é o Claude", "", "As regras nasceram para o Claude. O critério de edição vale igual para você; muda só o jeito de fazer:", "",
    "| A regra diz | Você faz |", "|---|---|",
    "| \"leia/carregue a skill X\" | Abra o arquivo da skill X no índice abaixo e siga. Os arquivos que ela cita ficam na mesma pasta, fora os da lista \"Arquivos que as skills citam só pelo nome\" |",
    "| `/banco-visual EditClau: …` ou outra `/skill` no começo do pedido | Não é comando do terminal: leia aquela skill e faça o pedido que vem depois |",
    "| Trocar para Opus, Sonnet ou Haiku; `set_session_model`; ToolSearch | Ignore. Use o seu melhor modelo |",
    "| Ferramenta que começa com `mcp__`, conector ou gerador de IA ligado no Claude | Se você não tem essa ligação, não improvise: entregue os prompts prontos ao editor e diga o que faltou |",
    "| Navegador interno, prévia do app do Claude | Use os scripts de quadro (`quadros.js`) e abra as imagens |",
    "| `quadros.js` avisa que não abre na sua proteção | Aplique a mudança, deixe a nota `pendente` com a resposta começando por \"Aplicada, aguardando conferência:\" e siga. Não peça para desligar a proteção |",
    "| Você não consegue abrir imagens | Diga isso ao editor antes de começar. Não marque nota visual como feita sem ver o quadro |",
    "| Botões de pergunta | Pergunte por escrito, na conversa, e espere |", "",
    "**Limites que valem para você:**", "",
    `- **Não mexa no programa:** nada em \`${app}\` (código, \`regras/\`, \`modelos/\`), nem publicar, atualizar, commit ou push. A manutenção é do Claude. Rodar os scripts que as regras mandam pode.`,
    "- **Um projeto, uma IA por vez.** Se o diário avisar que outra está trabalhando, pare e pergunte.",
    "- **Lição ou erro novo** na skill pessoal: só acrescente, no lugar que a regra diz, e assine com o seu nome. Não reescreva nem apague o que já está lá.", "");
  L.push("## Índice das skills", "", "Cada skill é um guia em texto. Leia o `SKILL.md`; ele diz quais outros arquivos abrir e quando.", "");
  for (const [g, t] of [["equipe", "Papéis e ofício da equipe"], ["editor", "O gosto do editor deste PC"], ["video", "HyperFrames (como o vídeo é escrito e renderizado)"]]) if (tab(g).length) L.push(`### ${t}`, "", "| Skill | Para quê | Arquivo |", "|---|---|---|", ...tab(g), "");
  L.push("---", "", ...(regras.length ? [regras.join("\n\n")] : ["## EditClau: regras da equipe", "", `As regras deste PC não foram encontradas em \`${claude}/CLAUDE.md\`. Avise o editor e use os arquivos de \`${app}/regras/\`.`]), "");
  return L.join("\n");
}
const garantir = () => { gravar(ARQ, texto(), true); return barra(ARQ); };

// ------------------------------------------------------------ o bloco nos projetos
const INI = "<!-- EditClau: inicio (gerado; não edite este bloco) -->", FIM = "<!-- EditClau: fim -->";
function bloco(dir) {
  const app = barra(APP), d = barra(dir), sk = skills(), arq = (n) => sk.find((s) => s.nome === n)?.arquivo, ed = sk.find((s) => s.grupo === "editor")?.arquivo;
  const cmd = (a) => `node "${app}/diario.js" "${d}" ${a} --motor <sua IA>`;
  return [INI, "# Projeto do EditClau", "", "Este vídeo ou arte é revisado no EditClau. Responda em português do Brasil. **Antes de mexer em qualquer arquivo**, faça nesta ordem:", "",
    "1. Leia `ONDE-PAROU.md`, nesta pasta, se existir: o que já foi feito e o que falta.",
    "2. Assuma o trabalho (se avisar que outra IA está aqui, pare e pergunte ao editor):", "", "   ```", "   " + cmd('abrir "o que vou fazer"'), "   ```", "",
    `3. Leia o manual, \`${barra(ARQ)}\`, e o arquivo de \`${app}/regras/\` que ele indica para a tarefa. São longos: leia um arquivo por comando, em partes, sem limite curto de saída. Leitura cortada não vale como lida.`,
    "   O `abrir` do passo 2 mostra o passo a passo da rodada, quando há notas pendentes: siga-o.",
    "4. Leia as skills (guias em texto, com o critério de edição):", ...[arq("editor-base"), arq("banco-visual"), ed].filter(Boolean).map((f) => `   - \`${f}\``), "",
    "A cada passo concluído, e no fim (o que faltar vai em `proximo`):", "", "```", cmd('passo "o que ficou pronto"'), cmd('fim "resumo"'), "```", "",
    "- No PowerShell, leia os textos com `Get-Content -Encoding UTF8`, senão os acentos quebram. Para gravar, use a sua ferramenta de edição ou o Node, nunca `Set-Content`: ele troca o formato do arquivo inteiro. Mude só as linhas necessárias.",
    "- **Os arquivos desta pasta são para você editar.** Se uma gravação falhar, mostre o erro exato ao editor; não diga que falta acesso sem ter tentado.",
    "- Se você roda numa caixa isolada, não rode comandos `hyperframes` (`check`, `snapshot`, `render`): não abrem lá. Diga o que ficou sem conferir.",
    "- O manual vence o texto abaixo deste bloco quando os dois discordarem. **Não renderize o vídeo** ao terminar (nada de `npm run render`); só quando o editor pedir.",
    ...(TESTES ? [`- Este projeto é da **versão de testes**: use as regras e os scripts de \`${app}\`, mesmo que as regras gerais do PC apontem para outra pasta do EditClau.`] : []), FIM].join("\n");
}
function porBloco(f, dir) {
  const t = ler(f), nl = t.includes("\r\n") ? "\r\n" : "\n", b = bloco(dir).split("\n").join(nl), i = t.indexOf(INI), j = t.indexOf(FIM, i);
  if (i >= 0 && j < 0) return false; // bloco quebrado à mão: não arrisca apagar o que vem depois
  return gravar(f, i >= 0 ? t.slice(0, i) + b + t.slice(j + FIM.length) : b + (t ? nl + nl + t : nl));
}
// AGENTS.md é o que as outras IAs leem; no modo testes o CLAUDE.md do projeto também ganha o bloco (o Claude lê as regras gerais do PC, que são da oficial)
function apontar(dir) { garantir(); porBloco(path.join(dir, "AGENTS.md"), dir); if (TESTES) porBloco(path.join(dir, "CLAUDE.md"), dir); }

// ------------------------------------------------------------ conferência
function conferir() {
  const t = texto(), faltam = [], vistos = new Set();
  const ve = (rotulo, f) => { if (!vistos.has(f)) { vistos.add(f); if (!fs.existsSync(f)) faltam.push(rotulo); } };
  for (const m of t.matchAll(/`([A-Za-z]:\/[^`<>*…]+)`/g)) ve(m[1], m[1]);
  for (const m of t.matchAll(/`((?:regras|pessoal)\/[\w.\/-]+)`/g)) ve(m[1], path.join(APP, m[1]));
  const nomes = new Set(skills().map((s) => s.nome));
  for (const m of t.matchAll(/skills? (?:pessoal: )?\**`([a-z][\w-]+)`/g)) if (!nomes.has(m[1]) && !SO_CLAUDE.has(m[1])) faltam.push("skill " + m[1]);
  return { vistos: vistos.size, skills: nomes.size, faltam: [...new Set(faltam)] };
}
module.exports = { ARQ, TESTES, PERFIL, texto, garantir, apontar, conferir, skills, INI, FIM };

if (require.main === module) {
  const a = process.argv[2];
  if (a === "--conferir") { const r = conferir(); console.log(`${r.vistos} caminhos, ${r.skills} skills`); if (r.faltam.length) { console.error("✖ não existe:\n  " + r.faltam.join("\n  ")); process.exit(1); } console.log("✔ tudo existe"); }
  else if (a) { const dir = require("./diario").projetoDe(a); if (!dir) { console.error("✖ não achei um projeto do EditClau em " + a); process.exit(2); } apontar(dir); console.log("✔ AGENTS.md aponta para " + barra(ARQ)); }
  else console.log("✔ " + garantir());
}
