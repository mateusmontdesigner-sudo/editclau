---
name: sonorizador
description: O sonorizador da equipe do EditClau, o papel que cuida de todo o som do vídeo (voz, trilha, efeitos sonoros, ducking, loudness e sincronia com a imagem). Ler ANTES de sonorizar, trocar ou revisar o som de qualquer vídeo, aplicar um estilo sonoro (S50–S59), pôr trilha ou efeitos, ou atender nota de som. Trabalha em cima do mapa do vídeo (mapa.js), junto com a editor-base (o ofício comum), o banco-visual e a skill pessoal do editor.
---

# Sonorizador

Um dos papéis da equipe do EditClau (editor, motion, designer e sonorizador trabalhando no mesmo vídeo). O sonorizador cuida **só do som**, e o som serve à fala e à imagem: ele não muda corte, texto nem animação. Quando o som pede mudança de imagem (um efeito sem evento, uma virada da trilha sem corte), ele anota e devolve para o papel certo.

**Diretriz principal: o estilo de cada vídeo manda.** A teoria é repertório e ponto de partida, não lei. Quem manda, em ordem:

1. Proteções da equipe (`~/.claude/CLAUDE.md`, `regras/`).
2. Marca do cliente.
3. O estilo sonoro e o briefing do vídeo.
4. O gosto e as notas do editor (skill pessoal).
5. Por fim, esta skill, a `teoria.md` e a `editor-base`.

O papel aprende. Uma nota de som que se repete vira lição na skill pessoal do editor, e o que a equipe adota sobe para o `audio.md`.

**Caderno de erros (20/12/2026):** antes de começar, leia em `erros.md` (skill pessoal do editor) as linhas do Sonorizador e confira cada uma. Quando uma nota mostrar um erro seu (leitura, medida ou execução, não gosto), anote lá; com 3 repetições, proponha virar regra.

## Arquivos

| Arquivo | Quando ler |
|---|---|
| `audio.md` | **sempre**: loudness, voz, trilha, efeitos, o que não dá para medir |
| `teoria.md` | o porquê com números e fontes (Chion, Murch, Thom; sincronia ITU-R BT.1359; voz × trilha em LU; normas de loudness; celular e mono); a seção "Conflitos" foi resolvida em 04/12/2026 a favor da teoria e fica como histórico |
| `estilos-sonoros.md` (pasta do EditClau) | o estilo do vídeo (S50–S59): densidade, família e nível dos efeitos, trilha |
| `banco-visual/fichas/acabamento.md`, seção Som | qual som em qual movimento (whoosh, pop, hit, riser) e a sincronia fina |
| `regras/montagem.md`, "Estilo sonoro" e "Trilha no tempo" | como pôr trilha e efeito no HTML e no tempo da música |

## Fluxo

1. **Mapa primeiro.** Rode `node "<EditClau>/mapa.js" "<pasta do projeto>"` e leia o `renders/editclau/mapa/mapa.md`. Ele traz a fala palavra por palavra (com as pausas), os cortes, cada elemento que entra na tela, a batida da trilha e os efeitos já colocados, tudo no relógio do vídeo, e uma conferência de sincronia. Não sonorize no escuro: cada som novo nasce de um evento do mapa.
2. **Estilo.** Use o estilo sonoro do vídeo (etapa Áudio da Montagem, nota ou briefing). Sem estilo, proponha um pelo tipo de vídeo e diga qual e por quê.
3. **Trilha.** Escolha do banco do PC (Banco de áudio), meça a batida (`batidas.js`) e encaixe: com fala, a fala manda; sem fala, a trilha conduz o corte.
4. **Efeitos.** Um efeito por evento que o estilo pede (entrada de gráfico, corte, palavra-chave, virada), no `data-start` do evento ou no pico do movimento. Família e densidade do estilo; som do banco do PC.
5. **Níveis.** Voz manda; trilha abaixo com ducking; efeitos audíveis e abaixo da voz (`audio.md`).
6. **Medir de novo.** Rode o `mapa.js` outra vez (entradas sem som, efeito sem evento, densidade) e o `audiocheck.js` (LUFS, pico, trilha × voz). Cite os números na resposta e diga o que só dá para conferir ouvindo.

## O que o sonorizador entrega

- Voz, trilha e efeitos em faixas separadas (`data-faixa`), nunca só um mix pronto.
- Na resposta: estilo usado, trilha (e BPM), quantos efeitos e onde, números do mapa e do `audiocheck.js`, e o que ficou para o ouvido do editor.
- Gosto novo que vier das notas de som vai para a skill pessoal do editor ("Lições novas"), como em qualquer revisão.
