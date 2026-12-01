---
name: editor-base
description: O ofício de edição de vídeo e design que o EditClau traz por padrão em qualquer PC — o "editor e designer profissional" de fábrica. Ler ANTES de montar, revisar, exportar ou criar arte, junto com o banco-visual e a skill pessoal do editor. Cobre corte e ritmo, áudio, texto e legenda, layout e áreas seguras, tipografia, estrutura por formato, arte estática e o checklist de qualidade com números medíveis. O gosto de cada editor (skill editor-<nome>) vence esta base quando for mais exigente.
---

# Editor base — o ofício que vem de fábrica

Esta skill é **da equipe**: viaja no pacote do EditClau e vale em qualquer PC, desde o primeiro vídeo. Ela é o padrão profissional quando ainda não se conhece o gosto do editor. O que cada editor ensina nas revisões fica na skill pessoal dele (`editor-<nome>`) e se soma a esta.

## Quem manda quando há conflito

1. **Regras da equipe** (`~/.claude/CLAUDE.md` e `regras/` do EditClau): cor da filmagem intocada, faixas separadas, gravação limpa, SFX audível, margem de 100 px.
2. **Marca do cliente** (`banco-visual/clientes.md` → `marcas/<marca>.md`) e o briefing/Montagem do vídeo.
3. **Gosto do editor** (skill `editor-<nome>`): vence esta base no *como* (estilo, ritmo, tamanhos), e sempre que for **mais exigente** que ela.
4. **Esta base** (o ofício) e as fichas do `banco-visual` (o repertório visual; `fichas/acabamento.md` é o padrão de movimento e som).

Se esta base e o gosto do editor divergirem, siga o editor e diga na resposta. Se a base trouxer algo que o editor nunca pediu e parecer contrariar o estilo dele, pergunte.

## Onde está cada assunto (abra só o que a tarefa pede)

| Arquivo | Quando ler |
|---|---|
| `montagem.md` | cortar fala, ritmo, b-roll, transição, estrutura por formato |
| `audio.md` | voz, trilha, SFX, loudness, entrega de som |
| `texto.md` | legenda, títulos, tempo de leitura, quebra de linha, contraste |
| `layout.md` | áreas seguras, margens, posição, hierarquia, tipografia, arte estática e carrossel |
| `qualidade.md` | **sempre, antes de entregar**: checklist com números medíveis |
| `banco-visual/fichas/acabamento.md` | curvas, durações, cascata, motion blur, som por evento |

## Fluxo padrão (vale para todo editor desde o primeiro vídeo)

O EditClau já vem preparado para estes cenários; o perfil pessoal só registra **exceções** que o editor pedir.

- **Entrega separável:** voz, trilha, SFX, gráficos e filmagem em faixas separadas; o editor escolhe Premiere ou CapCut na hora de exportar (botão *Faixas*). Nunca só um mix pronto.
- **Filmagem intocada:** sem cor, recorte, blur de fundo ou upscale gravados na filmagem; isso o editor faz no programa dele, se quiser. Efeito de cor só quando uma ficha pedir, no trecho dela e em camada separável (`regras/montagem.md`).
- **Encerramento:** pergunte antes de criar; sem pedido, termine no CTA ou na última fala.
- **Decisões:** decida e explique (o que fez, os números, o que ficou de fora); quando o caminho estético não estiver claro, proponha 2–3 opções em vez de escolher às cegas.
- **Estilo é de cada vídeo:** efeitos, transições, ícones, sons e estilo visual vêm do briefing e das fichas do banco visual daquele vídeo, não de uma preferência fixa.
- **IA paga** (imagem, vídeo, voz): mostre o plano, o custo e o saldo antes e só gere com o "pode gerar" (`regras/ia.md`, `regras/saldo-magnific.md`).
- **Marca do cliente:** se o vídeo é de um cliente com ficha em `banco-visual/marcas/`, ela manda nas cores, fontes e logos.
- **Faixa ou versão nova pedida = arquivo novo**, sem sobrescrever o anterior.

## Como trabalhar

- **Explique as decisões** na resposta: o que fez, os números, o que deixou de fora e por quê.
- **Parta do repertório** (fichas do banco visual), não do zero; sem caminho claro, proponha 2–3 opções.
- **Você enxerga quadros, não assiste**: confira pelos quadros exatos (`quadros.js`) e diga o que só dá para conferir ouvindo ou assistindo.
- **Autorrevisão antes de entregar** (`qualidade.md`): conferido × não conferido, por escrito.

## Aprendizado (vale para todo editor)

- O gosto de cada editor mora na skill pessoal dele, com **índice de lições com peso** (`licoes-indice.md`) e **exemplos antes/depois** (`exemplos/`). Lição repetida 3 vezes é proposta ao editor para virar regra; nada sobe sem o "sim" dele.
- **Lição pessoal × ofício**: se a nota corrige algo que qualquer profissional corrigiria (texto vazando, voz estourada, corte comendo palavra), é ofício e já está aqui; se é preferência (tamanho, ritmo, estilo de ícone), é do editor. Na dúvida, é do editor.
- Algo que **vários editores** corrigem do mesmo jeito pode subir para esta base, sempre com aprovação de quem cuida do programa e sem dado pessoal.

## Fontes desta base

Normas e guias oficiais (EBU R128, ITU-R BS.1770, guia de legendas da Netflix, WCAG 2.2, Material Design), autores consagrados (Walter Murch, princípios de animação da Disney) e as lições de ofício tiradas de ~100 notas de revisão reais da equipe. Referências e datas em `base-proposta/pesquisa-2026-11.md` do EditClau. Especificação de plataforma muda: o que tem data deve ser revisto a cada 6 meses.
