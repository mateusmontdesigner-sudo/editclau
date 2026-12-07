# Estilo "papel pop-up" (receita da equipe, para a desenhista e o designer)

Um mundo que parece feito de papel cartão recortado: peças planas com espessura, presas ao chão por dobradiças, que **sobem e assentam** com sombra macia. Tudo em SVG, CSS e GSAP dentro do HyperFrames: grátis, local, sem gerador de imagem. É **ponto de partida, não lei**: o pedido, a marca e as notas do editor vencem os números daqui. Método escrito pela equipe, inspirado no que se conhece de livros pop-up e em skills abertas de papercraft (licença MIT); nenhum texto ou código foi copiado.

> **Comece pela seção 9.** O caminho aprovado é o 3D de verdade (Three.js), seções 9 a 16; onde duas seções discordam, **vale a mais nova**. As seções 2 a 8 são a versão plana (SVG/CSS), só para quando o pedido for simples. Para ler a referência antes de montar, use as 10 camadas de `ferramentas/analista-de-referencia/cena.md`.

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

## 6. Armadilhas do primeiro teste (cena de 10 s, 07/12/2026)

- **Peça que sai da folha some:** o `<svg>` corta o que passa da borda dele. Se uma peça voa para fora do mundo (um avião sobre a mesa), ponha `overflow: visible` no `<svg>`.
- **Peça "deitada" aparece como risco fino:** com `scaleY` perto de 0 ela vira uma linha no meio do céu. Peça do céu ou de cena futura fica com `opacity: 0` até o quadro em que começa a subir (`tl.set(... opacity 1 ...)`). Peças do chão podem aparecer deitadas, como folha dobrada.
- **Dobradiça em SVG:** para subir presa à base e depois se mover, use `transformOrigin: "50% 100%"` (relativo à própria peça), não `svgOrigin` (ponto fixo do desenho, que faz a peça "escorregar" quando muda de lugar).
- **O que vem de baixo de outra peça** (sol atrás da nuvem) começa **fora da área visível** da peça da frente (deslocamento de 700 px ou mais), senão aparece antes da hora.
- **Resultado medido do teste:** 10 s, 1080×1920, render de rascunho em 42 s, 0 corte duro, SFX com pico de -8 dB, `check` sem erro, sem tela preta nem quadro parado.

## 7. Versão 2.5D (CSS 3D) — o que funcionou no segundo teste

- **Câmera em cadeia**: `#palco{perspective:1800px}` > `#cz` (translateZ = aproximar/afastar) > `#crx` (inclinação, 49–57°) > `#crz` (giro) > `#ctr` (x, y = -foco). Uma função `cam(t, dur, ease, x, y, tilt, giro, z)` anima as 4 juntas; as chamadas **não podem se sobrepor** no tempo (o `check` acusa `overlapping_gsap_tweens`).
- **Peça em pé = dobradiça**: embrulho `.pw` + `.card` com `transform-origin: 50% 100%`; `rotationX -90` em pé, `0` deitada. Telhado: origem `50% 0`, `rotationX -α` e `z`.
- **`scaleZ` não funciona no GSAP**: levante com `scaleY` por peça e tween de `z`.
- **Id repetido some peça**: wrapper e `<symbol>` com o mesmo id escondem o casco; dê ids distintos.
- **Referência medida (Short de demonstração, 360×640)**: paleta quente âmbar, desfoque tilt-shift (faixa nítida no meio), vista de cima inclinada, peças com impressão de papel, rasgo no caminho. Ainda falta: a referência é 3D de verdade; o nosso fica mais vetorial e com contorno grosso. Telhado grande em primeiro plano sai desfocado: afaste a câmera ou reduza a casa herói.
- **Arquivos extras na pasta do projeto** com `data-composition-id` (backup da versão 1) dão erro `multiple_root_compositions`: guarde fora ou como `.txt`.

## 8. Números medidos na referência (nível 3, 06/12/2026)

Medido quadro a quadro num Short de demonstração do Papercraft (1080×1920 a 30 qps; método do `escanear-referencia.md`). Comparado com o nosso teste v2 pelo mesmo método:

| O quê | Referência (medido) | Nosso v2 (medido) | Ajuste |
|---|---|---|---|
| Foco nas bordas (nitidez da faixa mais externa ÷ pico) | 0,12–0,7; nunca zero | 0,001–0,02 (topo e base quase borrados) | desfoque tilt-shift **muito mais fraco**: borda ≥ 0,1 do pico |
| Câmera | desliza o tempo todo, 1–5 px/quadro (a 380 px de largura), sem parada | 0,0–0,5 na maior parte, **0 no barco** | deriva lenta contínua (≈ 0,5–1 % da largura por segundo) mesmo nos planos parados |
| Cor dominante | ocre/âmbar #c49e53, #b66e2a, #884312, creme #ebc68a; vermelho só em detalhe | marrom escuro #2a1709 em 24–36 % do quadro, vermelho vivo #bc4a23 em 15–21 %, verde frio | fundo claro cor de papel; vermelho só em telhados; tirar o marrom-escuro |
| Luminosidade média | 106–181 (de 255) | 99–120 | mundo mais claro |
| Enquadramento | janela arredondada de 91 % × 56 % sobre preto (é layout do vídeo de demonstração, não do papel) | tela cheia | opcional |

Limites: valores medidos só nos trechos escolhidos; curva da subida, som e espessura das peças ficaram no olho. Sem prova numa filmagem real: o estilo é cena gerada.

## 9. Para parecer de verdade, use Three.js (teste v4, 06/12/2026)

CSS 3D com SVG (seções 6 a 8) ficou **plano e sem vida**: sem luz de verdade, sem sombra projetada, sem textura. O editor reprovou duas vezes. O que resolveu foi um mundo em **Three.js** dentro do HyperFrames (`three@0.158.0/build/three.min.js`, desenhando no `hf-seek`, sem `requestAnimationFrame`):

- **Luz:** sol quente rasante com sombra suave (`PCFSoftShadowMap`, mapa 4096), hemisfério claro, luz de preenchimento sem sombra e um contraluz frio. Sem isso não há profundidade.
- **Peças:** cartas finas (plano com `alphaTest` desenhado em canvas, mais um verso 0,07 atrás, mais escuro) presas pela base e giradas de `-90°` a `0` com `back.out`; casas de volume (caixa + telhado em prisma + empena) que crescem em `scale.y`; janelas com `emissiveMap`.
- **Chão:** textura de canvas com fibras, rio, caminho rasgado com sombra de camada e fio claro no corte, mais `bumpMap` de fibras.
- **Foco e cor:** renderizar para `WebGLRenderTarget` (meia precisão, 4 amostras) e passar um sombreador próprio: desfoque tilt-shift de 28 amostras (raio máx. 9 px, faixa nítida em y ≈ 0,47), ACES, saturação 1,06, vinheta e grão fixo. Saturação 1,25 e contraste extra deixaram mostarda e vermelho neon: não passar de ~1,1.
- **Câmera:** caminho contínuo por Catmull-Rom entre pontos (alvo, giro, elevação, distância), lente de 34°. Nunca para (a referência mede 1–5 px/quadro).
- **Vida:** gente andando, barco balançando, folhas caindo, tudo função do tempo. Muitas peças pequenas e densas pelo caminho da câmera: mundo vazio parece morto.
- **Custo:** render draft de 10 s em 1080×1920 levou ~40 s; funciona sem placa dedicada.

## 10. Papel de verdade e sem peças entrando umas nas outras (v5, 06/12/2026)

O editor apontou: barco atravessando a ponte, ponte fora do lugar sobre o rio e pouca "característica de papel". O que corrigiu:

- **Uma fonte de verdade para o mapa:** o rio (`RZ(X)`), o caminho (`pathX(Z)`, `pathW(Z)`) e a ponte saem das mesmas funções que posicionam as peças. Ponte onde o caminho cruza o rio, com o caminho **reto perto dela** (mistura suave) para alinhar as pontas.
- **Rio recortado de verdade:** duas folhas de terra extrudadas (norte e sul, 0,3 de espessura) com a margem do rio cortada; a água é uma camada mais baixa. Dá parede de papel e sombra na margem. Caminho (0,1) e manchas de grama (duas camadas de 0,12) são camadas extrudadas por cima, com lado creme.
- **Ponte em arco:** tábuas e corrimãos seguem uma curva `sin`, as pontas pousam nas margens (cobrir o rio + 1,1 de cada lado).
- **Sem colisão:** cada árvore, sebe e poste passa por `achar(x, z, raio)`: fora do rio, fora do caminho, fora das casas e das outras peças; se não cabe, procura a posição mais próxima em espiral. O barco só navega no trecho do rio livre da ponte (`RZ(x)` para seguir a margem).
- **Cara de papel:** cada carta tem frente impressa, **dois miolos cremes** (silhueta cheia, 0,035 de passo) e verso mais escuro, então a borda aparece creme de lado; leve curvatura por carta, fibras e manchas só sobre a tinta (`source-atop`), sombra de contato e aba de colagem pequena na base (0,55 da largura, tom kraft: grande e branca parece adesivo). Árvores em 3 camadas de copa afastadas 0,07 em profundidade, em cruz.
- **Medido (v5):** 0 cortes duros, sem quadro preto ou parado, câmera 1,4–2 px por quadro na vertical, borda ÷ pico de nitidez 0,07–0,12 (referência 0,12–0,7).

## 11. Vegetação, casas e lago (v6 e v7, 06/12/2026)

- **Nada caindo:** folhas soltas no ar e pontinhos coloridos no chão foram lidos como confete. Não usar por padrão (vale sobre o "folhas caindo" da seção 9).
- **Vegetação:** copa feita de folhas recortadas uma a uma, com veio e tom variado (5 camadas por árvore, 3 por arbusto); pinheiro em andares de serra; flores com pétalas em cruz. Escurecer a base de cada carta (~26%) e usar relevo de fibra (`bumpMap`) em todas.
- **Casas:** base de pedra, vigas, postigos, peitoril, floreira, degrau e cumeeira, com mapa de relevo próprio da parede. Variar com prédio e torre.
- **Lago:** água plana com riscos brancos parece morta. Usar **8 tiras sobrepostas como telhas** (passo 0,8) sobre um leito escuro: fundo baixo, frente erguida (~0,36), crista em arcos `|sin|^0,65`, fio creme de espessura. Terra com 0,6 de altura para caber o relevo.
- **Sombra entre as tiras:** escurecer por cor de vértice o trecho logo à frente da crista anterior (0,3 → 1 em ~0,3 de distância); só a luz não mostra essa sombra no ângulo da câmera.
- **Ondas menos iguais:** comprimento, velocidade (0,75–1,25/s) e altura diferentes por tira; largura da espuma (0,03–0,20) e brilho variam ao longo da tira. Com espuma de largura fixa, vira listra.
- **Vida na água:** espuma da margem que avança e recua, esteira atrás do barco e o casco atrás das tiras da frente. Tudo é função do tempo, refeito a cada quadro (draft de 10 s em ~50 s).

## 12. O tratamento do lago em tudo, luz que cai e som por elemento (v8, 06/12/2026)

- **Chão:** ~19 folhas sobrepostas (areia, ocre, oliva) que acompanham a margem perto do rio e viram colina longe dele; frente erguida 0,2, fio creme e sombra na folha de baixo. As peças pousam pela função de altura do chão, senão ficam enterradas.
- **Telhado:** fileiras de telhas recortadas em malha de verdade, meia telha de desencontro. **Parede:** tábuas de papel com sombra sob cada uma e borda creme.
- **Vinco:** facetas (Voronoi periódico, 16 grandes + 60 pequenas fracas) com quina clara e escura fina. Soma de ondas virou mancha de sujeira; quina forte virou piso de pedra.
- **Árvores:** três lâminas a 60°, dobras em leque e sombra leve da camada de cima (até 40%; com 60% a copa fica marrom). Verso claro, senão a peça vista por trás parece apagada. Balanço de vento pequeno (0,02 rad).
- **Luz de cinema:** sol baixo de lado e um pouco de frente, descendo durante o plano; céu e preenchimento caem pela metade e esfriam; postes e janelas acendem. Halo do poste em sprite (o brilho por amostras no pós deixou círculos repetidos).
- **Som (sem fala):** faixas separadas de mar, vento, paisagem, papel, casas e madeira. Cada peça visível soa na abertura e no encaixe (~37% da duração no `back.out`), no lado da tela em que está; peça fora do quadro fica muda ou baixa. O mar pode ser sintetizado (ruído grave que cresce + chiado que recua). Mix em −14 LUFS.

## 13. Chão natural (v9, 06/12/2026; vale sobre o chão da seção 12)

- **Sem linhas nem facetas no chão:** o fio creme das folhas sobrepostas foi lido como "linhas que não sei o que são", e o vinco em facetas, como cerâmica. Folhas com fio ficam só na água e no telhado.
- **Terra:** malha contínua com ondulação macia (até 0,3) e cor misturada por ruído (areia na margem com ondinhas, terra clara, verde). Textura sem emenda de torrão macio, grão, pontinhos e fibra de papel. Terra bege, não laranja: a luz do fim de tarde já esquenta.
- **Trilha:** a mesma terra, mais clara, quase no nível do chão, sem borda creme.
- **Elementos:** tufos de grama de papel com dobra no meio (em grupos, mexendo com o vento), pedras de poucas faces em grupinhos e pedrinhas na beira da trilha, tudo em `InstancedMesh`. Poucos e agrupados, com respiro.
- **Grão do pós:** o ruído `fract(sin())` desenha riscos diagonais no escuro; usar um hash sem seno.

## 14. Lago com ondas de desenho animado (v10, 06/12/2026; vale sobre as tiras do lago da seção 11)

- **Nada de tira contínua na água:** 8 cristas paralelas com espuma foram lidas como linhas retas, coladas e com riscos brancos por cima. A onda é uma peça solta.
- **Água:** uma folha contínua que ondula macio, clara no raso e escura no meio, com a fibra do papel.
- **Ondas:** recortes com miolo creme em 3 formas (crista que enrola, corcova, marola dupla), espuma grossa na crista que some nas pontas. Sete fileiras desencontradas, espaço de 2,3 a 4, um terço sem espuma. Espuma fina parece folha ou peixe.
- **Ângulo:** deitar a peça para a câmera (`rotation.x` −0,82) e girar só 45% da inclinação do rio; mais que isso o rolo deixa de ser reconhecido.
- **Camadas entre elas:** marolas baixas sem espuma (metade da altura), bem mais juntas. Sem elas a água vira degradê liso e perde o papel.
- **Sombra:** cada onda projeta sombra e tem uma mancha escura macia no pé.
- **Movimento:** cada onda nasce, cresce, corre e afunda no próprio tempo (4 a 6,6 s); abaixa perto do barco. Esteira de ondinhas pequenas, não borrão. Espuma da margem em manchas. Deixar folga na margem de trás, senão a onda sobe na areia.

## 15. Lago calmo, barco com peças e personagem que anda (v11, 07/12/2026; vale sobre a quantidade e a altura das ondas da seção 14)

- **Lago:** mistura das tiras com as ondas soltas. Dobras largas de papel (2,9 a 4,8 de comprimento, só 0,23 de altura), beirada ondulada, mais claras na crista, pontas que somem; metade sem espuma. Espaço de 5,4 a 8,2 por fileira. Por cima, poucas cristas enroladas, deitadas (−0,95) e com metade da altura. Fio creme na beirada volta a parecer risco branco: espuma só onde tem largura.
- **Barco:** montado em volume, não em carta: casco de 6 tábuas sobrepostas com borda creme, convés em ripas, cabine com vigias acesas, velas em gomos com barriga de vento, cordas, bandeira, boia, defensas, caixote, barril, lanterna e barqueiro.
- **Personagem:** tubos facetados de papel (`flatShading`, fibra, barras creme) com quadril, joelho, tornozelo, ombro e cotovelo. Mochila, cachecol e chapéu dão leitura de costas e de cima.
- **Caminhada:** pernas por IK com o ciclo preso à distância andada (dois passos = 1,16 para pernas de 0,84; pé no chão em 60% do ciclo), assim o pé não escorrega. Calcanhar toca primeiro, braço oposto à perna, quadril e tronco giram ao contrário. Ritmo de passeio: ~1,1 por segundo para 2,1 de altura.
- **Interação:** poucas e legíveis: tábua cede sob o passo, passarinho voa quando a pessoa chega, ela apoia a mão no corrimão, acena e o barqueiro responde. A câmera chega perto nesse momento. Aceno com vaivém de lado para a câmera; virado para ela, o braço some atrás do chapéu.
- **Som:** passo no instante em que o pé toca o chão (terra na trilha, madeira na ponte), calculado pela mesma fórmula da caminhada.

## 16. Cenário sem borda (v12, 07/12/2026)

- **A câmera nunca mostra onde o mundo acaba:** chão e trilha seguem bem além do quadro (aqui, 84 × 116 para uma vila de 44 × 60), com casas, árvores e grama nos arredores. Mostrar a mesa em volta só se o editor pedir.
- Conferir o **primeiro e o último quadro**, os mais abertos: a trilha também pode acabar dentro do quadro.
- Aumentar a área de sombra do sol junto, com mapa maior (6144), para manter a nitidez. Itens novos depois dos antigos no sorteio, senão o que já foi aprovado muda de lugar.
