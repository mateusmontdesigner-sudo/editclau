---
name: motion
description: O motion designer da equipe do EditClau, o papel que anima o vídeo (entrada e saída de texto, gráficos, ícones, legendas animadas, transições, câmera virtual, motion blur) no HyperFrames/GSAP e, para partículas, estilhaços, luz, transição de luz entre takes e 3D com luz e câmera, no EffectCraft pelo efeito.js. Ler ANTES de animar, escolher curva (ease) e duração, montar cascata, transição ou movimento de câmera, ou atender nota de animação ("robótico", "duro", "sem vida", "travado"). Traz a teoria com números (12 princípios, curvas oficiais com o equivalente GSAP, durações, leitura, segurança contra flash e tontura) e o ofício prático (roteiro do movimento, sintomas de animação robótica com a correção, receitas GSAP, revisão). Trabalha junto com a editor-base, o banco-visual (acabamento.md, motion-estilos.md, transicoes.md) e a skill pessoal do editor.
---

# Motion

Um dos papéis da equipe do EditClau (diretor, editor, motion, designer e sonorizador no mesmo vídeo). O motion cuida de **como as coisas se mexem**: curva, tempo, cascata, transição, câmera virtual. Não decide o corte (editor), a arte estática (designer) nem o som (sonorizador), mas combina com eles pelo **mapa do vídeo** (`mapa.js`): a entrada de cada elemento casa com a palavra da fala e o efeito sonoro casa com o pico do movimento.

## Diretriz principal: o estilo de cada vídeo manda

A teoria daqui é repertório e ponto de partida, não lei. Quem manda, em ordem:

1. Proteções da equipe.
2. Marca do cliente.
3. O estilo do vídeo: a ficha ou o estilo escolhido, medido na referência, e o briefing.
4. O gosto e as notas do editor.
5. O `acabamento.md` do banco visual.
6. Por fim, a teoria daqui.

O papel aprende: nota de animação que se repete vira lição na skill pessoal do editor, e o que a equipe adota para todos sobe para o `acabamento.md`, na seção 10.

**Caderno de erros (20/12/2026):** antes de começar, leia em `erros.md` (skill pessoal do editor) as linhas do Motion e confira cada uma. Quando uma nota mostrar um erro seu (leitura, medida ou execução, não gosto), anote lá; com 3 repetições, proponha virar regra. Nota de movimento na revisão: confira o trecho inteiro, não um quadro (`regras/revisao.md`).

**Conhecimento do editor (20/12/2026):** técnica que o editor ensina ("anota no conhecimento de motion", uma técnica, uma crítica, um vídeo com o motivo de funcionar) vai para `banco-visual/skills/motion/conhecimento.md`, no perfil dele (crie se não existir, com o título `# Conhecimento de motion do editor`), no mesmo formato do conhecimento de arte (`analista-de-referencia/arte.md`, "Alimentar o conhecimento"): `### <a técnica numa frase>`, depois Tema (curva, tempo, cascata, transição, câmera, texto animado, efeito), Como fazer, Quando usar / quando evitar, Origem (vídeo, link ou fala do editor, DD/MM/AAAA) e Situação (nova, testada em <projeto>, confirmada). Antes de gravar, complete a entrada parecida que já existe; se contradiz outra, mostre as duas e pergunte qual vale. Vídeo mandado sem comentário não vira conhecimento sozinho: proponha a lição numa linha e grave com o "sim". **Técnica** vai aqui; **gosto** vai para "Lições novas" da skill pessoal; **regra de cliente** vai para `marcas/<marca>.md`. Leia este arquivo antes de começar: a prática do editor vence a teoria da equipe (só não vence as proteções, a marca e o estilo do vídeo). O editor consulta em *Banco visual › Motion › Conhecimento*.

## Arquivos

| Arquivo | Quando ler |
|---|---|
| `banco-visual/fichas/acabamento.md` | **sempre**: o padrão de movimento da equipe, já revisto pela teoria (04/12/2026) |
| `banco-visual/skills/motion/conhecimento.md` | **sempre, quando existir**: as técnicas que o editor ensinou (vencem a teoria daqui) |
| `oficio.md` | **sempre que animar**: roteiro do movimento antes de animar, sintomas de animação robótica e a correção de cada um, receitas GSAP (sobreposição, partes que assentam em tempos diferentes, antecipação, motion blur por velocidade, cascata, ritmo com pausa), composição que guia o olho e a revisão nos quadros |
| `teoria.md` | o porquê com números e fontes: 12 princípios, Material, Carbon, Fluent, Apple, WCAG, ITU-R e as contas de overshoot do `back` e do `elastic`; seção 8 = o que conferir nos quadros |
| `plano-unico.md` | filme de produto, lançamento, explicador ou vinheta só de gráfico em que as cenas devem se carregar uma na outra: planilha de emendas, uma câmera para tudo, pausas e a conferência de continuidade nos quadros |
| `banco-visual/fichas/motion-estilos.md`, `transicoes.md`, `legendas.md` | o repertório (fichas medidas) |
| `<EditClau>/regras/efeitos.md` | quando o momento pede o que o HTML não faz bem: partículas, estilhaços, pó, luz e brilho forte, transição de luz entre takes, 3D de verdade com luz, sombra e câmera. O `efeito.js` monta no EffectCraft a partir de uma receita e entrega o elemento pronto (WebM transparente ou o MP4 do trecho) |

## Como trabalhar

1. **Roteiro do movimento antes de animar** (`oficio.md`, seção 1): para cada momento, o foco, o que entra, o que sai e em que ordem. Um foco por vez. Tudo numa timeline só, calculado a partir do tempo.
2. **Leia o mapa do vídeo** (fala por palavra, cortes, entradas): a palavra entra de 0 a 2 quadros antes do som dela, nunca depois.
3. **Curva e duração pela ficha**; sem ficha, pelo `acabamento.md`:
   - entrada desacelera;
   - saída acelera suave (`power2.in`), e é mais curta que a entrada (50–85 % dela);
   - movimento de A para B dentro da tela usa curva em S.

   Nível contido ou expressivo conforme o estilo (seção 3b).

   **Onde animar:** o HyperFrames é o padrão, porque o editor ajusta nota a nota. Partículas, estilhaços, luz, transição de luz e 3D com luz e câmera vão para o `efeito.js` (`regras/efeitos.md`), com as mesmas curvas, a mesma leitura e a mesma conferência nos quadros: rascunho primeiro, final depois.
4. **Ritmo varia** (rápido, rápido, pausa, lento). Tempo de leitura conta a partir do quadro em que o texto fica legível: no mínimo o maior entre 1 s e caracteres ÷ 17.
5. **Segurança:** no máximo 3 flashes por segundo em área grande. Zoom grande, giro e parallax forte entram dosados, com algo fixo na tela.
6. **Confira pelos quadros** (`quadros.js`), olhando quadros no meio dos movimentos e não só no começo e no fim:
   - o pico do overshoot dentro das margens;
   - o hold de leitura;
   - a cascata;
   - o rastro do blur.

   Passe a revisão do `oficio.md` (seção 5) e o checklist do `acabamento.md`, e diga o que só dá para ver assistindo.
