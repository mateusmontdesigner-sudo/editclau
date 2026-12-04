# Teoria de motion design para o papel "motion" do EditClau

**Como usar.** Este arquivo é a base teórica (pesquisa de 04/12/2026) por trás dos números do `banco-visual/fichas/acabamento.md`. Ele não substitui o acabamento nem as fichas: quando uma ficha foi medida na referência, ela manda. Use-o para (1) escolher curva e duração quando nada estiver definido, (2) justificar na resposta por que um número foi escolhido e (3) conferir nos quadros estáticos o que dá para conferir sem assistir. Base de conta: 30 fps, **1 f = 33,3 ms** (100 ms ≈ 3 f · 200 ms = 6 f · 300 ms = 9 f · 400 ms = 12 f · 500 ms = 15 f · 700 ms = 21 f). Em 60 fps, dobre os quadros. Etiquetas: **[norma]** = documento oficial; **[critério]** = recomendação sem número; **[mercado]** = consenso de mercado sem norma; **[conta]** = número que eu calculei a partir de fórmula pública (método dito ao lado). A maioria dos guias oficiais é de **interface** (onde o usuário espera a animação); vídeo não tem espera, mas tem leitura: os números de UI valem como piso de velocidade, não como teto.

---

## 1. Os 12 princípios (Thomas & Johnston) traduzidos para motion gráfico

O livro não dá números em milissegundos: dá o raciocínio. Os números abaixo vêm de onde está marcado.

1. **Squash & stretch: volume constante (`scaleX = 1/scaleY`)** — achatar sem compensar faz o objeto "inflar". Em texto e logo, por padrão não usa (deforma marca); em ícone lúdico, até o que a seção 3b do acabamento já diz. [Thomas & Johnston 1981; Wikipedia resume a regra do volume]
2. **Antecipação: um movimento contrário curto antes do principal** — prepara o olho para onde a ação vai. Em gráfico: recuo pequeno antes de sair (o acabamento já tem 3–5% / 3–4 f). Sem número na fonte. [Thomas & Johnston; critério]
3. **Staging: uma ideia por vez, "completamente e inequivocamente clara"** — se dois elementos disputam o mesmo instante, um espera. Fluent pede movimento mais destacado e mais longo só no elemento importante e os secundários agrupados em sincronia. [Thomas & Johnston; Fluent 2]
4. **Pose a pose = keyframes**: defina as poses de início, pico e fim e deixe o GSAP fazer o meio; "straight ahead" (frame a frame) só em partícula/caos com semente. [Thomas & Johnston]
5. **Follow-through e overlap: partes soltas chegam depois e em ritmos diferentes ("drag" de poucos quadros)** — sombra, sublinhado, ícone e segunda linha não param junto com o bloco principal. O acabamento já fixa 2–4 f. [Thomas & Johnston; critério]
6. **Slow in / slow out = easing**: mais quadros perto dos extremos, menos no meio. No código: nada em `linear` salvo movimento contínuo (Fluent: linear só onde a taxa constante é necessária, como rotação). [Thomas & Johnston; Fluent 2]
7. **Arcos: movimento natural é curvo; reto parece mecânico** — deslocamento grande na diagonal ganha uma curva (anime x e y com eases diferentes, ex.: x `power2.out`, y `power3.out`, ou `motionPath`). Quanto mais rápido, mais achatado o arco. [Thomas & Johnston; critério]
8. **Ação secundária: só se não roubar a principal**; durante a ação principal, a secundária fica no começo ou no fim. [Thomas & Johnston]
9. **Timing: o número de quadros define peso e humor** — objeto leve reage mais rápido; pesado demora mais para arrancar e para parar. Na prática: elemento grande/pesado = duração maior e ease mais "longo" (expo/quint); pequeno/leve = curto (quad/cubic). Carbon e Fluent dizem o mesmo: maior distância ou tamanho → mais tempo. [Thomas & Johnston; Carbon; Fluent 2]
10. **Exagero equilibrado entre os elementos da cena** — se um ícone quica, os outros da mesma cena não podem estar duros (e vice-versa). [Thomas & Johnston]
11. **Solid drawing → em motion: profundidade coerente** (uma direção de luz, escala e sombra consistentes). [Thomas & Johnston; critério]
12. **Appeal → forma legível e simples**; complicado de ler perde apelo. [Thomas & Johnston]
13. **Animar "em 2" (cada pose segura 2 quadros)** é escolha de estética (12 desenhos/s em 24 fps), não de qualidade; em gráfico vetorial suave fique em "1" (30 poses/s); "em 2" só quando o estilo for desenho à mão/stop-motion (`steps` ou arredondar o tempo para múltiplos de 2 f). Poucas poses (≈4/s) perdem a ilusão de movimento. [Whitaker & Halas, cap. "Ones or Twos?"; idTech/Toon Boom, secundárias]

## 2. Easing: curvas oficiais e o equivalente GSAP

GSAP: `power1`=quad, `power2`=cubic, `power3`=quart, `power4`=quint; ease padrão de tween = `power1.out` (por isso nunca deixe sem ease: o padrão é fraco). [GSAP docs] Equivalências em cubic-bezier das funções de Penner, pelo easings.net: `power1.out` ≈ `cubic-bezier(0.5,1,0.89,1)` · `power2.out` ≈ `(0.33,1,0.68,1)` · `power3.out` ≈ `(0.25,1,0.5,1)` · `power4.out` ≈ `(0.22,1,0.36,1)` · `expo.out` ≈ `(0.16,1,0.3,1)` · `power2.in` ≈ `(0.32,0,0.67,0)` · `power3.in` ≈ `(0.5,0,0.75,0)` · `expo.inOut` ≈ `(0.87,0,0.13,1)` · `back.out(1.70158)` ≈ `(0.34,1.56,0.64,1)`. Elastic e bounce não têm cubic-bezier. [easings.net; Penner]

| Curva oficial (uso) | cubic-bezier | GSAP mais próximo [conta] |
|---|---|---|
| M3 emphasized decelerate (entrada "de marca") | (0.05, 0.7, 0.1, 1) | ≈ `expo.out` (aprox.; começa ainda mais rápido: 62% do trajeto em 10% do tempo × 50% do expo) |
| M3 standard decelerate (entrada utilitária) | (0, 0, 0, 1) | entre `power3.out` e `power4.out` (aprox.) |
| M3 emphasized accelerate (saída de marca) | (0.3, 0, 0.8, 0.15) | ≈ `power2.in`/`power3.in` (fica entre os dois) |
| M3 standard accelerate · Carbon exit · M1 acceleration | (0.3,0,1,1) · (0.2,0,1,0.9) · (0.4,0,1,1) | mais suave que `power1.in` (≈ `sine.in`) |
| M3 standard / M1 standard (A→B na tela) | (0.2,0,0,1) · (0.4,0,0.2,1) | **sem equivalente** (in-out assimétrico, arranque curto e pouso longo): `CustomEase.create("m3", "0.2,0,0,1")` |
| Carbon productive entrance | (0, 0, 0.38, 0.9) | ≈ `power1.out` (suave) |
| Carbon expressive entrance | (0, 0, 0.3, 1) | entre `power1.out` e `power2.out` |
| Carbon productive / expressive standard | (0.2,0,0.38,0.9) · (0.4,0.14,0.3,1) | sem equivalente direto (CustomEase) |

Método da conta: amostrei cada bezier em 10/25/50% do tempo e comparei com as fórmulas de Penner. CustomEase aceita string de 4 números de cubic-bezier, mas é plugin à parte (confira se o projeto carrega). [GSAP CustomEase]

- **Entrada = desacelera (ease-out); saída definitiva = acelera (ease-in); A→B dentro da tela = standard (in-out)** — o elemento chega "em velocidade" e assenta; quem sai não freia fora da tela. [Material 1, Material 3, Carbon, NN/g]
- **Saída que pode voltar (ou que some no lugar, por fade) → curva standard/"sharp", não ease-in forte** — Material usa "sharp" (0.4,0,0.6,1) para quem sai e pode voltar; Paul Lewis e a NN/g avisam que ease-in parece lento para reagir. [Material 1; web.dev/Lewis; NN/g]
- **Os sistemas usam acelerações de saída suaves (≈ `sine.in`/`power1.in`)**: `power3.in` real (quart) só anda 32% do trajeto em 75% do tempo e parece "hesitar" antes de sair; use-o só em saída que é para ser um "puxão" (whip, zoom-through). [conta sobre M3/Carbon/M1]
- **Produtivo × expressivo**: produtivo = sutil e rápido (UI, dados, legenda); expressivo = visível, para "momentos significativos" (abertura, ação principal, alerta). Por vídeo: legenda e cards de dados = produtivo; gancho, título de impacto, logo = expressivo. [Carbon]
- **Overshoot do `back.out(s)` é % do trajeto, não da escala final**: s=0,8 → 2,3% · 1,2 → 5,3% · 1,4 → 7,1% · 1,6 → 9,0% · 1,70158 (padrão de Penner) → 10,0% · 2 → 13,2% · 2,5 → 18,9% · 3 → 25%. O pico cai em ≈ 58% da duração. [conta, fórmula de Penner]
- **Por isso `back.out` de 0,92→1 quase não aparece** (9% de 0,08 = escala máx. 1,007). Para o "pop" de 1,06–1,10 do acabamento: ou parta de 0–0,5 com `back.out(1.2–1.6)`, ou use keyframes explícitos 0,92 → 1,08 → 1 (2/3 do tempo subindo `power2.out`, 1/3 assentando `power2.inOut`). [conta]
- **Não animar a partir de `scale(0)`**: comece ≥ 0,9 (exemplo 0,93) — nada no mundo real surge do nada; de zero parece "estourar". Exceção: ponto que nasce (pílula/ícone que cresce de um ponto, dito no estilo). [Emil Kowalski]
- **`elastic.out(1, p)` padrão do GSAP (p = 0,3) passa 37% do alvo**: p 0,4 → 28% · 0,5 → 20% · 0,6 → 15% · 0,75 → 10% · 1 → 5%. Para elástico "de marca" use p ≥ 0,6; o 0,3 é desenho animado. [conta, fórmula de Penner usada pelo GSAP; não confirmado na doc]
- **Elastic/bounce/overshoot = personalidade lúdica**; marca séria usa curvas sem overshoot. [Fluent 2 "natural"; UX Collective/Figma sobre marca, critério]
- **Mola (spring)**: Material 3 Expressive passou a usar molas (rigidez + amortecimento; amortecimento 1 = sem overshoot, < 1 = quica). Os valores de token que circulam (ex.: rigidez 380, amortecimento 0,8) vêm de bibliotecas de terceiros e divergem entre si — não use como norma. [M3 Expressive via pacotes Flutter; não confirmado em fonte oficial]
- **"Easy ease" padrão quase nunca é o certo**: desenhe a curva pela velocidade (rápido no começo, pouso longo) em vez de aceitar o in-out simétrico. [School of Motion, graph editor]

## 3. Durações: o que os sistemas dizem e como levar para vídeo

| Fonte | Números |
|---|---|
| NN/g | UI 100–500 ms; feedback simples ≈100 ms; mudança grande 200–300 ms; > 400 ms é "muito lento", 500 ms "arrasta"; entrada 300 ms → saída 200–250 ms |
| Material 1 (celular) | típico 300 ms; tela cheia complexa 375 ms; **entra 225 ms / sai 195 ms**; tablet +30%; > 400 ms "lento demais" |
| Material 3 (tokens) | short 50–200 · medium 250–400 · long 450–600 · extra-long 700–1000 ms; fade: entra 150 / sai 75 ms; container transform 300 / 250 ms |
| Carbon | 70 · 110 · 150 · 240 · 400 · 700 ms (micro → escurecer fundo); escala não linear por distância |
| Emil Kowalski | UI < 300 ms; dica 125 ms |

- **Saída = 50–87% da entrada** (M3 fade 50%, NN/g 67–83%, M1 87%, container 83%); o 60–70% do acabamento está dentro. [NN/g; Material 1/3]
- **Duração cresce com distância e tamanho, de forma não linear** — dobrar a distância não dobra o tempo. Regra prática [mercado, coerente com Carbon]: micro (≤ 10% da tela) 6–9 f; médio (card, título) 9–15 f; tela cheia 15–24 f; nada de UI passa de ~21 f (700 ms, o "escurecer fundo" da Carbon). [Carbon; Fluent; NN/g]
- **Em vídeo, a entrada pode ir ao topo da faixa (12–18 f) porque ninguém espera clicar**, mas acima de ~500 ms (15 f) a NN/g já sente "arrastar": entrada de texto > 18 f precisa de motivo (estilo lento, institucional). [NN/g + mercado]
- **Animação frequente = mais curta e sutil** (legenda que troca a cada 1–2 s é "frequente"; o título de abertura não). [NN/g; Apple HIG]
- **Diferenças de 50 ms se sentem** (250 × 300 ms): ajuste em passos de 1–2 f, não de 5 f. [NN/g]

## 4. Coreografia, hierarquia e tempo de leitura

- **Um foco por vez**: o movimento fica no elemento em foco; o resto parado. [Fluent 2 acessibilidade; Thomas & Johnston "staging"]
- **Cascata quase sempre melhor que tudo junto; offsets curtos; grupos muito grandes entram sem cascata (ou em blocos)** porque a cascata ficaria longa. [Fluent 2]
- **Offset bem menor que a duração de cada item** (não há valor único: depende do número de itens, duração e tom). Regra prática: offset ≈ 1/4 a 1/3 da duração do item; cascata inteira ≤ ~500–700 ms. [Figma help; designhubs 20–50 ms/≤ 500 ms em UI = mercado, fonte fraca]
- **Mesmo grupo = mesma curva e mesma direção**: três ícones que entram igual têm de ter o mesmo ease; ease misturado parece descuido. [mercado, Figma/UX]
- **Direção com significado**: o que entra pela direita "avança", pela esquerda "volta"; quem desce do topo e sai deslizando para o lado quebra a expectativa. [Apple HIG, feedback realista]
- **Leitura**: adulto lê texto corrido em silêncio a ~238 palavras/min (≈ 4 palavras/s), em voz alta ~183. Texto que aparece e some lê mais devagar (achar, focar, ler): legenda PT-BR da Netflix = **17 caracteres/s** no máximo (adulto), 13 (infantil); 42 caracteres/linha; 2 linhas. 17 cps ≈ 3 palavras/s ≈ **0,33 s/palavra**. [Brysbaert 2019; Netflix PT-BR]
- **Ofcom/BBC: 160–180 palavras/min (0,33–0,375 s/palavra)**; o "0,3 s por palavra" atribuído à BBC só aparece em fonte secundária. [BBC R&D blog sobre Ofcom; Clevercast, secundária]
- **Hold = tempo de leitura contado a partir do quadro em que o texto fica legível (fim da entrada, não início)**; só então o próximo movimento. Hold mínimo prático: max(1 s, caracteres ÷ 17). [Netflix + acabamento; critério de Whitaker & Halas "How long to hold?"]
- **Parado não é morto**: em cena gráfica, um "moving hold" (drift lento) evita congelar; mas Apple pede evitar oscilação sustentada perto de **0,2 Hz** (ciclo de ~5 s) em amplitude grande, e dar um quadro de referência que não se mexe. Drift = linear/`sine.inOut` em uma direção só, não vai-e-vem. [Apple HIG visionOS (contexto VR, use como cautela); critério]

## 5. Tipografia cinética e legendas animadas

- **Texto entra sincronizado com a fala, nunca depois**: a norma de sincronia de TV (ITU-R BT.1359) mostra que o som adiantado à imagem é percebido já a **+45 ms (~1,4 f)**, e a imagem adiantada só a **−125 ms (~3,75 f)**; aceitável até +90 / −185 ms. Logo: palavra na tela **0 a 2 f antes** do som é seguro; 2 f depois já pode parecer atrasado. [ITU-R BT.1359-1]
- **Velocidade de leitura manda sobre a velocidade de animação**: a palavra tem de estar legível (opacidade ≥ ~90%, desfoque ≤ ~1 px, em posição final ±2 px) por pelo menos o hold de leitura. [Netflix; critério]
- **Movimento contínuo sobre texto reduz legibilidade**: estudos de tipografia cinética mostram que ela prende atenção, mas a legibilidade cai quando o movimento cresce; não há norma de velocidade. Regra: letra em leitura parada ou com drift ≤ ~1–2 px/f; o movimento acontece na entrada e na saída. [Kuraitytė, Bessemans & Nuyts 2020 (atenção, não compreensão); arXiv 2025 (indireto); critério]
- **Destaque de palavra-chave = 1 propriedade a mais, não 4**: cor OU escala (1,05–1,15) OU peso; sincronize com a sílaba tônica. [mercado]
- **TikTok recomenda exibir 5–10 palavras/s em texto na tela** — isso é 2–3× a leitura média; leia como "texto curto, de impacto", não como meta para legenda que precisa ser lida. [TikTok Ads help]
- **Texto letra a letra (máquina de escrever)**: 16–24 caracteres/s nas fichas (L17/L18) fica perto da leitura (17 cps); mais lento que ~12 cps vira espera. [conta sobre Netflix + fichas]

## 6. Transições, câmera virtual e segurança

- **Motion blur de câmera = obturador 180°** (exposição de meio quadro: 1/60 s a 30 fps). Rastro ≈ **50% do deslocamento por quadro** (40 px/f → ~20 px de rastro); 360° = rastro de 1 quadro inteiro. Fase −90° centraliza o rastro no quadro (padrão do After Effects desde o CS3; fase 0 deixa o rastro "atrasado" e parando seco no keyframe). [Meyer/ProVideo Coalition; StudioBinder]
- **Desfoque direcional no HyperFrames**: comprimento L ≈ 0,5 × px/f; num `feGaussianBlur` (só no eixo do movimento) use `stdDeviation ≈ L/3,5` (conversão de borrão em caixa para gaussiano, L/√12) e zero nos quadros parados. [conta]
- **Amostras do motion blur**: poucas amostras viram "cópias" visíveis em vez de rastro; AE usa até 64 (3D/shape) e 256 (2D adaptativo). Em render de prova, menos amostras; no final, cheio. [Meyer/ProVideo Coalition]
- **Flash: no máximo 3 por segundo** (qualquer janela de 1 s). Um "flash" é ida e volta de luminância ≥ 10% do máximo com o lado escuro < 0,80; só conta se a área somada passar de ~25% de um campo de 10° (na prática: algo grande na tela do celular). **Vermelho saturado** (R/(R+G+B) ≥ 0,8) conta como flash vermelho, com o mesmo limite. [WCAG 2.2, 2.3.1]
- **Gatilhos vestibulares (enjoo/tontura)**: zoom/escala grande, giro/vórtex, parallax e camadas em velocidades/direções diferentes, plano 2,5D inclinado, movimento horizontal na periferia. [WebKit/James Craig; WCAG 2.3.3; MDN]
- **Vídeo não tem `prefers-reduced-motion`**, então a dosagem é do editor: giro de tela cheia (T10), zoom-through (T01) e parallax forte = poucos por vídeo e nunca dois seguidos; durante movimento de câmera, deixe algo fixo (legenda, logo) como referência. [WCAG 2.3.3 C39 + Apple HIG "quadro de referência"; critério]
- **Troca de lugar sem significado → fade, não deslocamento** (o olho segue o que desliza; se o trajeto não informa nada, some e reaparece). [Apple HIG]
- **Corte rápido entre telas → fade rápido, não deslizar tela inteira** (Fluent "top level"); Material: fade through 300 ms com a saída antes da entrada; shared axis 300 ms. [Fluent 2; Material Android]
- **Whip/zoom/match cut**: não há norma com números; o raciocínio é continuidade de movimento (mesma direção e velocidade nos dois lados do corte). Números ficam nas fichas T50+ medidas. [mercado]
- **60 fps** dá movimento rápido mais limpo; em 30 fps, movimento > ~40 px/f sem blur "estroboscopia". [Apple HIG 30–60 fps (jogos); critério]

## 7. Motion em vídeo curto de redes

- **Proposta de valor nos 3 primeiros segundos; gancho prioritário nos 6 primeiros**; o deck "Creative Codes" do TikTok diz que ~90% do impacto de lembrança de anúncio acontece em 6 s. [TikTok Ads help; Creative Codes (relatado por terceiros)]
- **Marca e mensagem principal nos 5 primeiros segundos** → 1,7× mais chance de ficar no top 20% de intenção de compra (Meta). [Meta via Social Media Today, secundária]
- **Use transições, stickers e gráficos para segurar a retenção**, mas com "cara nativa" (espontâneo, humano). [TikTok Ads help e guia de criativo]
- **Movimento constante cansa e pode incomodar fisicamente**: Apple pede não animar por animar e evitar movimento em interações frequentes; Fluent manda limitar ao elemento em foco. Regra: em cada instante, 1 elemento em movimento principal + no máximo 1 secundário. [Apple HIG; Fluent 2; critério]
- **A mensagem funciona sem som** (texto na tela) e **com som** (o TikTok pede som/música). [TikTok; editor-base]
- **Zonas seguras mudam com a interface e as fontes discordam** (ex.: 14% topo / 35% base / 6% lados × 220 px topo / 420 px base): use as do `layout.md` do EditClau e revise a cada 6 meses. [terceiros citando Meta; não confirmado em fonte oficial]

## 8. O que a IA confere em quadro estático (sem assistir)

- Quadro do fim de cada entrada: elemento na posição final, opacidade 1, sem desfoque residual.
- Quadro do pico do `back`/elastic (~58% da duração no `back`): overshoot no tamanho previsto (conta da seção 2) e texto ainda dentro das margens **no pico**, não só no fim.
- Hold: entre o quadro "legível" e o primeiro quadro da saída, ≥ max(1 s, caracteres ÷ 17).
- Sincronia: quadro da palavra = quadro do início da palavra na transcrição, 0 a −2 f.
- Flash: conte quadros com mudança grande de luminância numa janela de 30 f (≤ 3 idas-e-voltas de área grande).
- Cascata: diferença de início entre itens = offset planejado; último item termina dentro do teto.
- Blur: rastro do quadro de pico ≈ 0,5 × deslocamento do quadro.

## O que não dá para medir (o editor assiste)

- Se a curva "tem peso" ou parece "de plástico" (a mesma curva muda de sensação com tamanho, cor e som).
- Se o ritmo das entradas casa com a respiração da fala e com a trilha (sincronia emocional, não só de quadro).
- Se o vídeo inteiro cansa: soma de movimentos, repetição de transições, densidade ao longo de 30–60 s.
- Desconforto vestibular real (zoom, giro, parallax) e legibilidade em movimento numa tela de celular de verdade.
- Se o motion blur esconde ou "suja" o movimento, e se há serrilhado/estroboscopia entre quadros.
- Se o exagero está equilibrado entre os elementos (princípio 10) e se o "appeal" funciona para a marca.
- Os primeiros 3 s prendem? Só teste/olho humano (e métrica da plataforma) dizem.

## Conflitos com o que o EditClau já tem

> **Resolvido em 04/12/2026:** o editor pediu preferência para o conhecimento teórico, e estes pontos já foram corrigidos nas regras e fichas citadas. A seção fica como histórico do porquê. Lembrete: o estilo de cada vídeo continua mandando sobre qualquer número.

1. **`banco-visual/fichas/acabamento.md` §1, tabela de curvas — equivalências GSAP × cubic-bezier erradas em 3 linhas** (power3 = quart, não cubic): "Entrada média `power3.out` = (0.33,1,0.68,1)" → esse bezier é `power2.out`; `power3.out` = (0.25,1,0.5,1). "Saída `power3.in` = (0.32,0,0.67,0)" → é `power2.in`; `power3.in` = (0.5,0,0.75,0). "Assentamento `power4.out` = (0.25,1,0.5,1)" → é `power3.out`; `power4.out` = (0.22,1,0.36,1). Em HyperFrames (GSAP) vale o nome; em CSS/Remotion vale o bezier — hoje os dois motores animam diferente. [easings.net; GSAP docs]
2. **`acabamento.md` §1, overshoot 1,06–1,10 com `back.out(1.6)`** — o overshoot do back é 9% do **trajeto**; de 0,92→1 dá 1,007 (invisível). Para 1,06–1,10, partir de escala baixa ou usar keyframes (seção 2). [conta]
3. **`acabamento.md` §1, "Saída `power3.in`"** — os sistemas (Material, Carbon) usam acelerações de saída suaves (≈ `sine.in`/`power1.in`); NN/g e Paul Lewis dizem que ease-in forte parece lento. `power3.in` só para saída de "puxão" (whip/zoom). [Material; Carbon; NN/g; web.dev]
4. **`acabamento.md` §2 ("começa 1–2 f antes da sílaba") × `legendas.md` cabeçalho ("cada palavra entra no início dela, nunca antes")** — contradição interna. A ITU-R BT.1359 apoia o acabamento: texto 0–2 f antes é imperceptível (limite −125 ms); depois do som é notado a partir de +45 ms. Sugestão: "0 a 2 f antes, nunca depois". [ITU-R BT.1359-1]
5. **`transicoes.md` T19 (rajada de formas brancas de 1 f, silhueta em 1/3 da tela, exposição +40%) e T16 (vidro trincado 2–3 f)** — em sequência dentro de 1 s podem passar de **3 flashes/s** em área grande (WCAG 2.3.1). Conferir a contagem por janela de 30 f; T01 (um flash) está ok. [WCAG 2.2]
6. **`acabamento.md` §5 (parallax e drift "por padrão" em toda cena gráfica) + T10 (giro 90–180° em 6 f) + T01 (zoom 2,5×)** — os três estão na lista de gatilhos vestibulares; a pesquisa não proíbe, mas pede dosar e dar referência fixa. Sugestão: parallax suave (as razões 0,3–1,5× do acabamento já são fortes para tela cheia vertical), giros e zoom-through contados por vídeo. [WebKit; WCAG 2.3.3; Apple HIG]
7. **`acabamento.md` §2, "segurar ≈ 0,3 s por palavra, mínimo 1 s"** — bate com Netflix (17 cps ≈ 0,33 s/palavra) e Ofcom (0,33–0,375); é **um pouco mais rápido** que essas normas. O TikTok (5–10 palavras/s) vai no sentido oposto. Sugestão: 0,33 s/palavra ou caracteres ÷ 17, contado do fim da entrada. [Netflix; BBC/Ofcom; TikTok]
8. **`acabamento.md` §1, elastic "só em emoji ou ícone lúdico"** — correto no uso, mas falta o número: `elastic.out` padrão do GSAP passa 37% do alvo; para marca, período ≥ 0,6 (≤ 15%). [conta]
9. **`acabamento.md` §3, cascata total ≤ 20 f (667 ms)** — mais longa que o consenso de UI (≤ ~500 ms, fonte fraca); em vídeo é aceitável, mas acima de 15 f (500 ms) a NN/g já sente "arrastar". Não é conflito forte. [NN/g; mercado]
10. **`motion-estilos.md` MS01 ("hexágonos e chevrons flutuam devagar o tempo todo")** — ok como estilo medido, mas a Apple pede evitar oscilação sustentada perto de 0,2 Hz em amplitude grande; manter amplitude baixa e direção única. [Apple HIG visionOS]
11. **`acabamento.md` §4 (blur "acima de ~40 px por frame")** — não conflita; falta a regra de comprimento (≈ 0,5 × px/f, obturador 180°, fase centrada). [Meyer; StudioBinder]

## Fontes

- Thomas, F.; Johnston, O. *The Illusion of Life: Disney Animation*. Abbeville (1981), reed. Hyperion (1995). Resumo: "Twelve basic principles of animation", Wikipedia — https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation
- Whitaker, H.; Halas, J. *Timing for Animation*, 2ª ed. Focal Press (2009); 40th Anniversary Ed., CRC (2021) — https://www.oreilly.com/library/view/timing-for-animation/9780240517148/ (só índice consultado)
- Penner, R. *Easing Equations* (BSD/MIT) e capítulo "Tweening" do livro dele (2002) — http://robertpenner.com/easing/
- easings.net, Sitnik, A. — valores cubic-bezier: https://github.com/ai/easings.net (src/easings.yml) e https://easings.net/
- GreenSock. GSAP Eases e CustomEase (2025–2026) — https://gsap.com/docs/v3/Eases/ · https://gsap.com/docs/v3/Eases/CustomEase/
- Google. Material Design 3 — tokens de motion (Android) — https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md ; páginas m3.material.io/styles/motion (não abriram, JS)
- Google. Material Design 1 — Duration & easing (2014–2017) — https://m1.material.io/motion/duration-easing.html
- IBM. Carbon Design System — Motion — https://carbondesignsystem.com/elements/motion/overview/
- Microsoft. Fluent 2 — Motion — https://fluent2.microsoft.design/motion
- Apple. Human Interface Guidelines — Motion (atual. 2025) — https://developer.apple.com/design/human-interface-guidelines/motion
- Nielsen Norman Group. "Executing UX Animations: Duration and Motion Characteristics" (autoria não conferida) — https://www.nngroup.com/articles/animation-duration/
- Lewis, P. "The basics of easing", web.dev — https://web.dev/articles/the-basics-of-easing
- Kowalski, E. "7 practical animation tips" — https://emilkowal.ski/ui/7-practical-animation-tips
- School of Motion. "The MoGraph Secret Weapon: Using the Graph Editor in After Effects" — https://www.schoolofmotion.com/tutorials/graph-editor-after-effects
- W3C. WCAG 2.2 — Understanding 2.3.1 Three Flashes or Below Threshold — https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html
- W3C. WCAG 2.2 — Understanding 2.3.3 Animation from Interactions — https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html
- MDN. prefers-reduced-motion — https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion
- Craig, J. (Apple/WebKit). "Responsive Design for Motion" (2017) — https://webkit.org/blog/7551/responsive-design-for-motion/
- ITU-R. Rec. BT.1359-1, Relative timing of sound and vision for broadcasting (1998) — https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.1359-1-199811-I!!PDF-E.pdf (números confirmados por busca, PDF não aberto)
- Netflix. Brazilian Portuguese Timed Text Style Guide — https://partnerhelp.netflixstudios.com/hc/en-us/articles/215600497-Brazilian-Portuguese-Timed-Text-Style-Guide
- BBC R&D. "How fast should subtitles be?" (2015, cita Ofcom 160–180 wpm) — https://www.bbc.co.uk/rd/blog/2015-09-how-fast-should-subtitles-be (por espelho; bbc.co.uk bloqueado)
- Brysbaert, M. "How many words do we read per minute?", *Journal of Memory and Language* 109 (2019) — https://www.gwern.net/doc/psychology/linguistics/2019-brysbaert.pdf
- Meyer, T.; Meyer, C. "Motion Blur", ProVideo Coalition — https://www.provideocoalition.com/motion_blur/
- StudioBinder. "What is the 180 degree shutter rule" — https://www.studiobinder.com/blog/what-is-the-180-degree-shutter-rule/
- TikTok. Creative best practices for performance ads — https://ads.tiktok.com/help/article/creative-best-practices ; Creative Codes — https://ads.tiktok.com/business/library/Creative_Codes_ENG.pdf (não aberto)
- Social Media Today. "Meta shares Reels tips for marketers" (2024) — https://www.socialmediatoday.com/news/meta-shares-reels-tips-for-marketers/806808/
- Kuraitytė, Bessemans, Nuyts. "Impact of Kinetic Typography on Readers' Attention", *Visible Language* (2020) — https://journals.uc.edu/index.php/vl/article/view/4632
- Figma Help — curvas e stagger em protótipos — https://help.figma.com/hc/en-us/articles/41239278373271
