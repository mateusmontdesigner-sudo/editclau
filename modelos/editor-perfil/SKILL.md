---
name: {{skill}}
description: O critério de edição de {{nome}} — o gosto pessoal de {{nome}}, aprendido nas revisões do EditClau. Ler ANTES de montar, revisar ou exportar qualquer vídeo ou arte de {{nome}}, junto com a editor-base e o banco-visual. Ao aplicar uma rodada de revisão, registrar aqui as lições novas.
---

# Editor {{nome}} — critério pessoal

Esta skill é **pessoal**: vale só nos PCs de {{nome}} e nunca vai no programa padrão (só no "Meu perfil"). Ela começa quase vazia e aprende com as revisões. O ofício geral (corte, áudio, legenda, layout, qualidade) já está na skill `editor-base`; aqui fica só o que é **gosto de {{nome}}** e o que {{nome}} pede **mais exigente** que a base.

## Quem manda quando há conflito

1. Regras da equipe (CLAUDE.md e `regras/` do EditClau).
2. Marca do cliente e briefing.
3. **Este critério** (o gosto de {{nome}}: o *como*).
4. `editor-base` e fichas do `banco-visual`.

## Como trabalha

O fluxo padrão (entrega separável, filmagem intocada, perguntar o encerramento, decidir e explicar, IA paga só com aprovação) já vem na `editor-base`. Aqui entram só as **exceções** que {{nome}} pedir (ex.: "pode criar o encerramento sem perguntar", "IA até R$ 5 sem perguntar") e o que aparecer nas conversas: tipo de vídeo que mais entrega e programa em que finaliza.

## Gosto aprendido

(Seções criadas conforme as lições confirmadas aparecerem: Fala e corte · Texto na tela · Movimento · Ícones e imagens · Som · Estrutura · Arte.)

## Antes de publicar a prévia

**Autorrevisão obrigatória:** rode o checklist de `editor-base/qualidade.md` e depois esta lista, olhando os quadros reais, e escreva na resposta o que conferiu e o que só dá para ouvir. Priorize as lições com mais ocorrências no `licoes-indice.md`. Se {{nome}} pedir de forma fixa um número diferente da base (ex.: 3 linhas de legenda, blocos de 2,5 s), registre-o também em `qualidade-limites.json` nesta pasta (ex.: `{"linhasMax": 3}`), para o `qualidade.js` medir pelo gosto de {{nome}}.

- [ ] (itens entram aqui quando uma lição de {{nome}} vira regra)

## Lições novas (o cérebro aprende)

Ao aplicar uma rodada do `REVISAO.json`, se uma nota trouxer um gosto que não está acima, anote aqui com data, projeto e rodada. **Todas** as lições entram também no `licoes-indice.md` (categoria, vezes, status): com 3 ou mais ocorrências, **proponha** subir para a seção certa acima (só sobe com o "sim" de {{nome}}). Se {{nome}} disser "em todos os vídeos", suba direto. Nota com lição **visual** clara vira par antes/depois em `exemplos/`. Lição que é ofício (qualquer profissional corrigiria) já está na `editor-base`: não duplique. Não apague nem mude regra existente sem perguntar.

Erro de leitura, medida ou execução (não gosto) vai para o [erros.md](erros.md): leia as linhas do seu papel antes de começar.

- **{{data}} · criação** — Skill criada a partir do modelo do EditClau.
