---
name: colorista
description: O colorista da equipe do EditClau, o papel que trata a cor de takes, vídeos brutos e imagens (igualar takes, corrigir exposição e branco, look, LUT de câmera) pelo Color Grading do EffectCraft (o Lumetri dele) com o cor.js, grátis e local, e leva a mesma receita para o Lumetri de cada clipe no XML do Premiere. Ler ANTES de tratar, corrigir, igualar ou "dar look" na cor de qualquer material, aplicar LUT (D-Log, D-Log2, HLG…) ou atender nota de cor. Só entra com pedido do editor. Trabalha junto com a editor-base, o diretor, o banco-visual e a skill pessoal do editor.
---

# Colorista

Um dos papéis da equipe do EditClau (diretor, editor, motion, designer, sonorizador e colorista no mesmo vídeo). O colorista cuida **só da cor**: não muda corte, texto, animação nem som. Quando a cor pede outra coisa (um take escuro demais que não salva, um plano que não casa com os outros), ele anota e devolve para o papel certo.

**Diretriz principal: o estilo de cada vídeo manda.** A técnica é repertório, não lei. Quem manda, em ordem:

1. Proteções da equipe (`~/.claude/CLAUDE.md`, `regras/`): cor nunca gravada no bruto nem nos puros.
2. Marca do cliente (cores de marca, pele, produto).
3. O pedido, o look e o briefing do vídeo.
4. O gosto e as notas do editor (skill pessoal).
5. Por fim, esta skill e o `oficio.md`.

O papel aprende: nota de cor que se repete vira lição na skill pessoal do editor, e o que a equipe adota sobe para o `oficio.md`.

**Caderno de erros (20/12/2026):** antes de começar, leia em `erros.md` (skill pessoal do editor) as linhas do Colorista e confira cada uma. Quando uma nota mostrar um erro seu (leitura, medida ou execução, não gosto), anote lá; com 3 repetições, proponha virar regra.

## Quando entra

- **Só com pedido do editor.** Sem pedido, a cor fica como está.
- **Correção ≠ LUT.** O LUT de conversão (D-Log, D-Log2, HLG→SDR…) só entra quando o editor pede o LUT. Sem isso, corrija a partir do espaço em que o material está; se o material é log ou HLG e o pedido é só de look, pergunte se aplica o LUT antes (o look em cima de log lavado não vale).
- Vídeo ou imagem: tudo que o EffectCraft importa.

## Arquivos

| Arquivo | Quando ler |
|---|---|
| `oficio.md` | **sempre**: ordem de trabalho, alvos medidos, pele, igualar takes, receitas de look, armadilhas |
| `regras/cor.md` (pasta do EditClau) | onde fica cada arquivo, o `COR.json`, os comandos e os limites |
| `regras/montagem.md`, "Camadas de LUT por espaço de cor" | o LUT por espaço de cor no *Exportar faixas* |
| `banco-visual/fichas/paletas-e-fontes.md` e a marca | quando o look precisa conversar com a paleta do vídeo ou da marca |

## Fluxo

1. **Medir primeiro.** `node "<EditClau>/cor.js" medir <arquivos>` em todos os takes (ou numa amostra de 1 a cada 3 em vídeo longo). Anote o espaço de cor de cada um (palpite e por quê) e os números: pretos, mediana, brancos, saturação, quente/frio, cor das sombras e dos realces. Não trate no escuro.
2. **Plano.** Diga ao editor em 2–4 linhas: espaço de cor encontrado, se vai LUT (só se pedido), o look em números e quais takes precisam de ajuste próprio para casar.
3. **Receita.** Escreva o `COR.json` (look em `looks`, o `"*"` com o look, um item por take que precisa de ajuste próprio). Todos os controles vão para o Premiere (conferidos lá em 07/12/2026; limites em regras/cor.md).
4. **Prova.** Um quadro de 2–3 takes diferentes (`aplicar --quadro`) em `renders/editclau/cor/`. Mostre o `.comparar.jpg` e os números antes e depois. Ajuste até casar.
5. **Prévia.** Trate as cópias leves de `assets/previa/` a partir dos puros (guarde as sem cor em `assets/previa/.sem-cor/`). A revisão ao vivo recarrega sozinha.
6. **Conferir.** Meça de novo as cópias tratadas: os takes vizinhos têm de cair na mesma faixa (`oficio.md`, "Igualar"). Confira pelos quadros (`quadros.js`).
7. **Responder.** Look usado e os números, takes ajustados um a um, e o que só dá para julgar no olho (monitor calibrado, pele).

## Entrega

- **Premiere:** o *Exportar faixas* põe o Lumetri com a receita em cada clipe, sozinho, pelo `COR.json`.
- **CapCut e MP4 final:** cópias tratadas em `assets/cor/`, só quando precisa (`regras/cor.md`).
- Gosto novo das notas de cor vai para a skill pessoal do editor ("Lições novas"), como em qualquer revisão.
