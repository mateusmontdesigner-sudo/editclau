# Estilo "papel pop-up" (receita da equipe, para a desenhista e o designer)

Um mundo que parece feito de papel cartão recortado: peças planas com espessura, presas ao chão por dobradiças, que **sobem e assentam** com sombra macia. Tudo em SVG, CSS e GSAP dentro do HyperFrames: grátis, local, sem gerador de imagem. É **ponto de partida, não lei**: o pedido, a marca e as notas do editor vencem os números daqui. Método escrito pela equipe, inspirado no que se conhece de livros pop-up e em skills abertas de papercraft (licença MIT); nenhum texto ou código foi copiado.

## 1. O que faz parecer papel (confira em toda peça)

1. **Peça plana com espessura.** Nada de volume esculpido: a forma vem de recorte, dobra e camada. Espessura aparente de 1,5 a 3 % da altura da peça (uma cópia mais escura da forma, deslocada 3 a 6 px para baixo e para o lado oposto à luz). Sem espessura vira adesivo; grossa demais vira isopor.
2. **Borda de corte.** Contorno fino e escuro (1,5 a 2 px a 1080 de largura), mais um fio claro só do lado da luz. Contorno de espessura uniforme parece vetor, não papel.
3. **Impressão em camadas.** A arte de cada peça é uma pequena colagem: fundo chapado, 2 ou 3 formas por cima, um detalhe de contraste (o destaque da paleta). Cor chapada com um leve degradê de 4 a 8 % de luminosidade, nunca degradê forte.
4. **Textura de papel fixa.** Um `feTurbulence` com `seed` fixo, desenhado uma vez numa camada por cima ou aplicado como padrão (`mix-blend-mode: multiply`, 6 a 12 % de opacidade). Nunca recalculada por quadro (contrato do HyperFrames: o mesmo quadro sempre).
5. **Duas sombras por peça.** Uma curta e firme de contato (blur 2–4 px, 35–45 % de opacidade) e uma longa e difusa (blur 14–28 px, 15–25 %). **Colorida pelo mundo** (um tom escuro da paleta), nunca preto puro.
6. **Chão impresso.** O chão é a primeira peça: uma folha grande com a arte do mundo, onde as outras se prendem. Sem chão, as peças flutuam.
7. **Muita peça, bem grande e simples.** Mundo denso de formas largas; detalhe fino some na tela do celular. Confira reduzindo a janela à largura de um celular.

## 2. Montar no HyperFrames

- **Palco** 1080×1920 (9:16) ou o formato do pedido. Estrutura: `chao` → `peças` (de trás para a frente) → `sombras` junto de cada peça → `textura` fixa → `luz` (degradê suave por cima, `multiply`). Marque o conjunto `data-limpeza="ok: estilo papel"` (textura é do estilo) e use `data-faixa` nos grupos para o editor finalizar fora.
- **Cada peça é um `<symbol>`** reutilizável com a forma, a espessura e a borda; a sombra é um `filter` reaproveitado (`feDropShadow` duas vezes ou duas cópias com blur). Troque só a arte, não a receita.
- **Luz:** uma direção para o vídeo todo (por exemplo, de cima à esquerda). Sombra e fio claro seguem essa direção em todas as peças.
- **Foco de lente (tilt-shift falso):** duas faixas de blur (1,5 a 3 px) no topo e na base do palco, fixas, com o centro nítido. Blur só em camada fixa, nunca animado por quadro.

## 3. Movimento de papel

- **Subir da dobradiça:** a peça nasce deitada (`scaleY` perto de 0.05, `transform-origin` na base) e levanta até 1 com *overshoot* curto (`back.out(1.4)`), 0,5 a 0,8 s, e assenta sem tremer. A sombra encurta e escurece enquanto sobe.
- **Ordem:** do chão para a frente, uma peça a cada 0,08–0,15 s (cascata), as maiores primeiro. Peça que importa para a história sobe por último, sozinha, com 0,3 s de pausa antes.
- **Respiro:** peças vivas (bandeira, folha, fumaça) balançam 1 a 3° com período de 2 a 4 s, fases diferentes; nada se mexe junto.
- **Câmera:** aproximação lenta (1,00 → 1,06 em 4 s) e panorâmica curta; parada é permitida e vale mais que mexer sem motivo.
- **Taxa de quadros:** movimento suave (30 fps, tempo contínuo do GSAP). Diferente do desenho à mão em 12 por segundo da desenhista: papel não "treme".
- **Som:** sons curtos e baixos de papel (roçar, assentar) gerados com ffmpeg a partir de ruído filtrado (passa-banda 1–4 kHz, 80–200 ms), um por peça importante, sem competir com a fala; seguem as regras de SFX audível de `montagem.md`.

## 4. Paleta e cena

- Paleta travada de 8 cores em hex (6 de base + 2 de destaque), com o mundo decidindo o clima (quente de dia, azulada à noite). Texto sempre com contraste ≥ 4,5:1.
- Para marca ou cliente, o kit da marca manda em cores e fontes; o papel entra só na textura, na sombra e no movimento.
- Nunca imitar traço, personagem ou obra reconhecível de terceiros. Elenco e mundo novos a cada vídeo.

## 5. Provar antes de gastar

1. Cena teste de 10 s (3 a 5 planos) para o editor aprovar o jeito do papel.
2. Conferir pelos quadros (`quadros.js`) no meio das subidas: espessura visível, sombra encurtando, overshoot dentro da margem.
3. Rodar `limpeza.js` e `qualidade.js`; dizer na resposta o que foi medido.
4. Aprovado, salvar como estilo da desenhista (próximo código DS livre) com `estilo.md` trazendo os números que o editor aceitou.
