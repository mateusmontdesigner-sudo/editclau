# Regras da equipe: manual único

O `MANUAL.md`, na pasta do EditClau, é o ponto de entrada de **qualquer IA de código**: ordem de trabalho, regras da equipe, gosto do editor e índice das skills, com os caminhos deste PC.

## De onde ele vem

- É **gerado** pelo `manual.js` e se refaz ao ligar o EditClau, a cada pedido e em até 1 minuto depois de uma mudança. Nunca edite o `MANUAL.md`: mude a fonte.
- **Fontes:** as seções "EditClau: …" e "Editor deste PC" do CLAUDE.md, e o `SKILL.md` de cada skill (o nome e a `description` do cabeçalho viram o índice).
- Tem a parte pessoal do editor, então é de cada PC e não vai para o GitHub.

## Como o projeto chega nele

O EditClau põe um bloco no começo do `AGENTS.md` do projeto, entre `<!-- EditClau: inicio` e `<!-- EditClau: fim -->`, a cada pedido e quando uma IA assume o trabalho no diário. Só o bloco é dele; o resto do arquivo fica como está. À mão: `node manual.js "<pasta do projeto>"`.

## Ao escrever regra ou skill

- Escreva o **critério** e o **resultado esperado** de um jeito que sirva a qualquer IA. O que depender de ferramenta só do Claude (`mcp__…`, ToolSearch, troca de modelo) vem com a alternativa ou com "se não tiver, avise o editor".
- Diga o caminho do arquivo a abrir, não só o nome da skill.
- Termo novo que só o Claude entende ganha uma linha na tabela "Se você não é o Claude", no `manual.js`.
- Skill nova da equipe entra na lista `PAPEIS` do `manual.js`.
- No fim, rode `node manual.js --conferir`: ele acusa arquivo ou skill citada que não existe.

## IA em caixa isolada

Algumas IAs (ex.: Codex) rodam numa caixa que só deixa gravar no projeto. Isso é uma proteção: **não desligue para facilitar**. Lá dentro o navegador do HyperFrames não abre, então `quadros.js` avisa e sai.

- A IA aplica a mudança, deixa a nota `pendente` com a resposta começando por "Aplicada, aguardando conferência:" e anota no diário que faltam os quadros. A rodada não vira "aplicada".
- Quem confere é o editor, na revisão ao vivo, ou o Claude: `quadros.js … depois rN`, e só então a nota vira "feito".
- O "antes" não existe nesse caso: o Claude compara com o que a nota pede.
