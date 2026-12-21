---
name: desenhista
description: Desenho animado de história do EditClau (vídeo vertical de 60 a 90 s com personagens e cenários desenhados em SVG por código e animados no HyperFrames, grátis e local). Use quando o editor pedir "EditClau Desenho: …", "desenho animado", "animação de história", "Short/Reels de história desenhada", citar um estilo salvo da Desenhista (DS01…) ou pedir para salvar um estilo de desenho aprovado.
---

# Desenhista — desenho animado de história (ferramenta da equipe do EditClau)

Esta skill é instalada e atualizada pelo servidor do EditClau (cópia de `EditClau/ferramentas/desenhista/`). Não edite aqui: edite no EditClau, que ele recopia ao ligar. Aparece no EditClau em **Banco visual › Vídeo › Desenho animado** (os estilos salvos) e em **Guia e ajuda › Como funciona** (o que ela faz).

## O que faz

Conta uma história real (ou lenda) num desenho animado vertical: o Claude desenha personagens e cenários em SVG, monta câmera, legenda e som no HyperFrames e entrega o projeto para revisar por frame. Sem banco de imagem nem IA de imagem ou vídeo: custo zero.

## Como funciona

O método completo está em `EditClau/regras/desenho-animado.md`: **leia antes de começar**. Em resumo, 5 paradas, sempre esperando o sim do editor:

1. **Perguntas:** história, duração, legenda ou narração, página.
2. **Roteiro** com fontes conferidas (salvo em `Roteiro/Roteiro.md`).
3. **Visual:** folha de design (`folha-de-design.html`) com personagens, fundos e paleta. Versões novas viram `folha-de-design-v2.html`, `-v3`…; a anterior nunca é apagada.
4. **Planos:** 18 a 22 planos (3 a 5 na cena teste de 10 s), começando em close.
5. **Vídeo** no HyperFrames, conferido pelos quadros (`quadros.js`, `limpeza.js`, `qualidade.js`).

Leia também `editor-base`, `banco-visual`, `hyperframes` e a skill pessoal do editor (as lições de traço dele vencem o padrão).

## Outros jeitos de desenhar (receitas da equipe, nesta pasta)

- `estilo-papel-pop-up.md`: mundo de papel recortado que sobe de dobradiças, em 3D de verdade (Three.js), com luz, sombra, textura, personagem que anda e som. As seções mais novas valem sobre as antigas.
- `explicador-colagem.md`: explicador curto em cartazes de colagem, com roteiro em blocos, aprovação e narração ou legenda.
- A regra de continuidade `plano-unico.md` (skill `motion`) vale para os dois quando as cenas devem nascer umas das outras.

## Estilos salvos

Os estilos aprovados são do **perfil do editor** e ficam no banco visual: `~/.claude/skills/banco-visual/skills/desenhista/estilos/<CÓDIGO-nome>/`, cada um com:

- `estilo.json`: `codigo` (DS01, DS02…), `nome`, `tom`, `cores` (até 8 hex), `modelo`, `origem` (projeto), `aprovado` (data), `criado` (ISO).
- `estilo.md`: a receita com números (traço, volume, textura, luz, profundidade, paleta, legenda, movimento) e o que o editor corrigiu até aprovar.
- `previa.jpg`: a folha aprovada, 1200 px de largura (reserva do card, enquanto não há vídeo).
- `previa.mp4`: 8 a 15 s do vídeo aprovado em 540×960, com som, até ~3 MB (`ffmpeg -vf scale=540:-2 -crf 24 -movflags +faststart`): toca em loop no card do Banco visual. Estilo salvo só com a folha ganha o `previa.mp4` quando o primeiro vídeo for aprovado.
- `modelo.html`: a folha de design aprovada, inteira (os `<defs>` são a receita em código). Em estilo de **cena 3D**, é a cena inteira: copie para o `index.html` do projeto novo e reaproveite as funções, seguindo o `estilo.md`; a "folha de design" da parada 3 vira uma cena teste curta.

**Usar um estilo:** se o pedido cita um estilo (nome ou código) ou o editor escolhe um, leia `estilo.md`, abra o `modelo.html` e reaproveite os filtros, gradientes e clipPaths dele na folha de design da história nova. Mantenha a receita, troque elenco, cenário e a paleta do lugar. Antes da parada 3, se houver estilos salvos e o editor não citou nenhum, pergunte junto com as outras perguntas se a história segue um deles.

**Salvar um estilo:** quando o editor aprovar uma folha de design e pedir para salvar (ou aprovar um vídeo num estilo novo), crie a pasta com o próximo código livre, dê um nome curto e descritivo (2 a 3 palavras), copie a folha aprovada para `modelo.html`, gere a `previa.jpg` (Chrome headless `--screenshot` da folha e `ffmpeg -vf scale=1200:-2`) e escreva `estilo.json` e `estilo.md`. Nada de nome de cliente no nome do estilo. Diga ao editor o código e o nome escolhidos.

## Aprendizado

Nota do editor que mostra gosto novo vira lição na skill pessoal dele ("Lições novas" e `licoes-indice.md`).

**Caderno de erros (20/12/2026):** antes de começar, leia em `erros.md` (skill pessoal do editor) as linhas do Desenhista e confira cada uma. Quando uma nota mostrar um erro seu (leitura, medida ou execução, não gosto), anote lá; com 3 repetições, proponha virar regra.
