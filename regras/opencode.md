# Regras da equipe: quando o trabalho roda no OpenCode (motor secundário)

O EditClau tem dois motores (26/11/2026): o **Claude Code** é o principal e o **OpenCode** é o secundário. O editor escolhe na Configuração (caixa *Motor do agente*, com confirmação), ou abre no OpenCode quando o Claude não abre. Este arquivo vale para você **se estiver rodando no OpenCode**. No Claude Code nada daqui muda o fluxo.

## O que é igual

- As regras são as mesmas: o `CLAUDE.md` global (seções "EditClau: …" e "Editor deste PC"), o `.claude/CLAUDE.md` do EditClau e os arquivos de `regras/`. Leia o arquivo de `regras/` indicado para a tarefa antes de começar, como no Claude.
- **Skills:** ficam em `C:/Users/<usuário>/.claude/skills/<nome>/SKILL.md`. "Leia a skill X" quer dizer abrir esse arquivo inteiro e os arquivos que ele mandar ler. Antes de montar, revisar ou exportar, leia `editor-base`, `banco-visual` e a skill pessoal do editor (o nome está em "Editor deste PC").
- Os scripts são os mesmos (`quadros.js`, `qualidade.js`, `limpeza.js`, `previa.js`, `exportar.js`): rode com `node`, como diz cada regra.
- **O estado fica nos arquivos.** Grave o `REVISAO.json`, o `BOARD.json` (`pedido`, `pedidoIA`, `pedidoVideo`, `resultados`) e o que a regra mandar **a cada passo**, nunca só no fim. É isso que deixa o editor trocar de motor no meio e o outro continuar de onde parou.

## O pedido chega por arquivo

O EditClau grava o pedido inteiro em `.opencode-editclau/pedidos/<data>.md`, dentro da pasta do EditClau, e manda você ler esse arquivo. Leia-o inteiro antes de agir. Um pedido que começa com "Antes de tudo, leia a skill …" substitui o comando `/banco-visual` do Claude Code.

## O que não existe aqui

- **Troca para o Opus:** não se aplica. Ignore a regra de modelo do `CLAUDE.md` e siga no modelo que o editor escolheu.
- Ferramentas do app do Claude (`mcp__ccd_*`, lista de tarefas, caixa de próximo passo, troca de sessão): não existem. Mostre o andamento em mensagens curtas e termine com um resumo em português.
- **Conectores (Magnific, que o EditClau só usa no Board de Nós; vidIQ):** só existem se foram ligados no OpenCode. Se o pedido precisar de um que você não tem (geração paga de imagem ou vídeo no board), **pare antes de gerar**, diga ao editor numa linha que esse pedido precisa do Claude Code (ou do conector configurado no OpenCode) e deixe o pedido como estava no JSON, sem marcar erro nem pronto.

## Imagens

**Uma nota só vira "feito" depois de você abrir o quadro "depois" dela e ver a mudança na imagem.** O código mudado não basta: outra camada pode cobrir o que você mexeu (um fundo de composição por cima do `body`, por exemplo), e só o quadro mostra isso. Se o `quadros.js` falhar, se não sair imagem ou se você não conseguir abri-la, a nota **fica "pendente"**, com a resposta dizendo o que mudou no código e que não foi conferido no quadro. Nunca troque essa conferência pelo `limpeza.js`, pelo `qualidade.js` ou pela leitura do HTML.

Conferir quadros, rabiscos e arte depende de **ver a imagem**. Abra os PNG/JPG com a ferramenta de leitura de arquivo. Se o modelo em uso não conseguir ver imagem (a ferramenta não mostra o conteúdo ou dá erro), **não marque nada como feito pelo quadro**: diga ao editor que o modelo atual não enxerga imagem e sugira o modelo de imagem do OpenCode (Configuração → *Motor do agente* → *Modelos do OpenCode…*) ou o Claude Code.

## Avisar sempre

A regra de avisar na hora vale igual: erro, demora fora do normal, ferramenta que falta, modelo que não dá conta. Uma linha ao editor, com as opções (esperar, trocar de motor, cancelar).
