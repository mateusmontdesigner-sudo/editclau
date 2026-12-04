# Teoria de design gráfico estático para o papel "designer" do EditClau

**Como usar.** Este arquivo é a base teórica do designer (posts, carrosséis, capas, thumbnails, cards e telas finais feitos em SVG no Board de Nós, e telas de UI quando houver). Cada item segue o formato "regra (número) — por quê. [Fonte]". Os números servem para **medir** no SVG e no PNG renderizado; onde a fonte não dá número, o item diz **critério** (decisão de olho, com uma faixa de quem usa) ou **consenso de mercado** (prática sem norma). Ele complementa, e não repete, `editor-base/layout.md` e `texto.md`, as fichas `design-*.md` do banco visual e `regras/design.md`: as divergências estão na seção 9. Kit de marca e pedido do editor vencem qualquer padrão daqui, exceto contraste mínimo de texto e as proteções da equipe.

**Conversão usada em todo o arquivo (para medir arte de rede social).** Uma arte de 1080 px de largura aparece no celular com cerca de 375–430 pt de largura (iPhones comuns; consenso). Use **1 pt ≈ 2,8 px na base 1080** (1080 ÷ 390). Assim, um mínimo dado em pt de interface vira px de arte multiplicando por ~2,8. Isso é uma aproximação: confira sempre a imagem reduzida à largura real do celular.

## 1. Grade e composição

- **Toda peça começa por uma grade escrita no SVG** (margens, colunas, medianiz e linhas de base), e todo elemento encosta numa linha dela — grade é o que dá ordem, leitura e consistência entre peças de uma série. [Müller-Brockmann, *Grid Systems*, 1981]
- **Grade de campos:** divida a área útil em campos iguais (Müller-Brockmann trabalha de 8 a 32 campos), separados por um intervalo constante; texto e imagem ocupam um número inteiro de campos — imagem e texto "conversam" porque têm as mesmas bordas. [Müller-Brockmann, 1981]
- **Ponto de partida para 1080 px (critério):** margem lateral de 100 px (regra da equipe) + 6 colunas de ~120 px com medianiz de 32 px (6×120 + 5×32 = 880 px úteis). Para 1280×720 (thumb): 12 colunas na área entre 64 px de cada lado. — dá colunas que somam exatamente a área útil. [critério; números derivados da margem da equipe]
- **Escala de espaçamento em múltiplos de 8** (8, 16, 24, 32, 48, 64, 96…), com passos de 4 só para ajuste fino de texto e ícone — poucos valores repetidos dão ritmo e são fáceis de conferir no código. [Material Design, "Spacing methods": grade de 8 dp, 4 dp para ícones e tipo]
- **Espaço dentro do grupo < espaço entre grupos** (critério: o de dentro com no máximo metade do de fora; ex.: título→subtítulo 24 px, bloco→bloco 64 px) — o olho agrupa pelo que está perto, e a proximidade pesa mais que cor ou forma. [NN/g, "Proximity Principle in Visual Design"; Gestalt]
- **Título mais perto do texto dele do que do bloco anterior** — senão o título "pertence" ao bloco errado. [NN/g, Proximity]
- **Semelhança:** itens do mesmo tipo com a mesma forma, cor, peso e tamanho; o que é diferente tem que parecer **bem** diferente (não 10 %) — diferença pequena parece erro. [Gestalt; Williams, *The Non-Designer's Design Book*, contraste]
- **Continuidade:** alinhe elementos ao longo de uma linha ou eixo que o olho segue (sequência de slides, seta, linha que atravessa a divisa) — o olho prefere seguir caminhos contínuos. [Gestalt, Wertheimer 1923]
- **Figura-fundo:** o título e o sujeito precisam se separar do fundo por valor (claro/escuro), não só por matiz; teste em escala de cinza — se some no cinza, a figura está fraca. [Gestalt; NN/g, Visual Hierarchy: contraste de valor e saturação]
- **Hierarquia: no máximo 3 tamanhos de texto e no máximo 2 elementos grandes por tela** — mais que isso, nada se destaca. [NN/g, "Visual Hierarchy in UX"]
- **Teste do borrão:** desfoque a arte ~5–10 px (estrutura deve aparecer) e ~20 px (o que ainda chama atenção é o que vai ser visto primeiro; se não for o título/sujeito, refaça). [NN/g, Visual Hierarchy]
- **Terços x centro:** sujeito e foco nas linhas/pontos dos terços (x = 360/720 em 1080) dão movimento; centro dá estabilidade e simetria (celebração, institucional, citação). Escolha um dos dois por peça, não um meio-termo de ~40 %. [YouTube Help, boas práticas de thumbnail cita regra dos terços; critério]
- **Espaço negativo é elemento:** reserve ≥ 30–40 % da área sem texto nem ornamento em capa e thumbnail (consenso de mercado) — o vazio é o que faz o título parecer grande.
- **Alinhamento: um eixo principal por peça** (tudo à esquerda, ou tudo centrado); misturar centrado com esquerda sem grade é o erro mais comum de amador. [Williams, princípio de alinhamento]

## 2. Áreas seguras e formatos (medir em px)

- **Feed 4:5 = 1080×1350; quadrado 1080×1080; story/reels 1080×1920; carrossel até 20 itens** (desde ago/2024). [Instagram, anúncio de 08/08/2024, via MacRumors/PetaPixel; guias de mercado para os tamanhos]
- **Grade do perfil do Instagram em 3:4:** o post 4:5 aparece no perfil cortado ao centro em 1012×1350 (perde ~34 px de cada lado; a margem de 100 px já cobre); a capa de reels 1080×1920 vira 1080×1440 (perde **240 px em cima e embaixo**): título da capa entre y = 240 e y = 1680. [Buffer, Kapwing, Planoly — guias de mercado 2025–26; Instagram não publicou página oficial que eu tenha achado]
- **Anúncio em Reels (Meta):** deixar livre 14 % em cima (~269 px), 35 % embaixo (~672 px) e 6 % nos lados (~65 px) em 1080×1920. Vale para **anúncio**; o orgânico segue a tabela da equipe. [Meta Ads Guide, citado por Sirency, Socialync, Inro — página da Meta não aberta]
- **TikTok:** não publica px; dá um gabarito que muda com o tamanho da legenda. Medições de mercado: ~65 px esquerda, ~150 px direita, ~190 px topo, ~540 px base em 1080×1920. [TikTok Ads Help (gabarito em zip), via AdManage.ai e ManyPixels]
- **Thumbnail YouTube:** 16:9, mínimo 640 px de largura, recomendado 3840×2160 (entregue 1280×720 só se o editor pedir; o motor escala o vetor), JPG/PNG, até 50 MB. [YouTube Help 72431]
- **Thumbnail: canto inferior direito ocupado pela duração do vídeo** (~ os últimos 15 % de largura × 15 % de altura; consenso de mercado) — nada importante ali.
- **Thumbnail tem que ler pequena:** confira a imagem reduzida a ~320 px de largura (lista no celular) e a ~170 px (sugestões ao lado) — o YouTube pede imagem "o mais grande possível" e design simples porque ela aparece em tamanhos diferentes. [YouTube Help 12340300; larguras de teste: critério]

## 3. Tipografia

- **Tamanho mínimo de texto que alguém precisa ler: 11 pt na tela ≈ 31 px na base 1080; corpo confortável 17 pt ≈ 47 px** (Apple: iOS padrão 17 pt, mínimo 11 pt; pesos finos pedem mais). [Apple HIG, Typography e Accessibility]
- **Evite pesos Light, Thin e Ultralight em texto pequeno** — somem na tela; use Regular a Bold. [Apple HIG, Typography]
- **Poucas famílias:** minimize o número de fontes; mais famílias escondem a hierarquia. [Apple HIG; Bringhurst]
- **Escala modular:** escolha uma razão e derive todos os tamanhos dela a partir do corpo (e, se quiser, de um "número importante" como o título). Razões usuais: 1,25 (terça maior, peças com muito texto), 1,333 (quarta), 1,5 (quinta), 1,618 (áurea, capas de impacto). Ex. 1,333 a partir de 48 px: 48 · 64 · 85 · 114 · 152 · 202. [Tim Brown, "More Meaningful Typography", A List Apart, 2011; nomes das razões: modularscale.com]
- **Comprimento de linha de texto corrido: 45–75 caracteres (ideal ~66); em várias colunas, 40–50.** Em carrossel com parágrafo, conte os caracteres por linha no SVG. [Bringhurst, *The Elements of Typographic Style*, cap. 2; Butterick usa 45–90]
- **Entrelinha do corpo: 120–145 % do tamanho** (line-height 1,2–1,45). Títulos podem fechar mais (ver seção 9). [Butterick, *Practical Typography*, "Line spacing"]
- **Caixa-alta e versalete: +5 % a +12 % de espaçamento entre letras** (0,05–0,12 em) em tamanho de texto; não espace minúscula; títulos grandes em minúscula costumam **fechar** o espaçamento. [Butterick, "Letterspacing"]
- **Rótulos e tags em caixa-alta pequena** (pílula, sobretítulo): use o espaçamento positivo acima; o título display grande em caixa-alta pode ficar em 0 a -0,02 em (critério, ver seção 9).
- **Pareamento:** contraste claro entre as duas famílias (serifa + sem serifa, ou display + texto neutro); duas fontes parecidas demais parecem engano. [Williams, princípio de contraste aplicado a tipos; Bringhurst]
- **Números em tabela ou lista comparativa com algarismos tabulares** (font-feature-settings "tnum") — alinham em coluna. [Bringhurst; Butterick]
- **Aspas e travessão tipográficos** (" " ' ' —), não as retas do teclado. [Butterick, "Straight and curly quotes"; Bringhurst]

## 4. Cor e contraste

- **Texto ≥ 4,5:1; texto grande ≥ 3:1; o cálculo não arredonda** (4,499 reprova). Grande = ≥ 24 px CSS (18 pt) ou ≥ 18,66 px CSS (14 pt) negrito. [W3C, WCAG 2.2, SC 1.4.3]
- **"Grande" na arte 1080 vira ≈ 66 px regular ou ≈ 52 px negrito** (24 e 18,66 px × 2,8). Texto abaixo disso precisa de 4,5:1, mesmo sendo "título". [WCAG 2.2 + conversão deste arquivo]
- **Elementos gráficos que carregam informação** (ícone sem rótulo, seta, borda de botão, barra de gráfico) **≥ 3:1 contra a cor vizinha.** [W3C, WCAG 2.2, SC 1.4.11]
- **Logo e texto de logo estão isentos** de contraste quando a cor é exigência da marca — mas o resto da peça não. [WCAG 2.2, 1.4.3 e 1.4.11]
- **Texto sobre foto ou degradê: meça no pior pixel** atrás das letras (o mais claro para texto claro); fontes finas e serrilhado pedem margem acima do mínimo. [WCAG 2.2, 1.4.3, nota sobre anti-aliasing]
- **APCA como segunda leitura (não é norma ainda):** Lc 90 preferido para corpo; Lc 75 mínimo para corpo; Lc 60 para texto de leitura curta; Lc 45 para títulos (≥ 36 px regular ou 24 px negrito, em px CSS); Lc 30 mínimo absoluto; Lc 15 = invisível. Use nos casos de fundo escuro, onde o WCAG 2 é otimista. [APCA in a Nutshell, Myndex; candidato ao WCAG 3]
- **Nunca use só a cor para dizer algo** (certo/errado, positivo/negativo): some também um ícone, rótulo ou forma — ~1 em 12 homens tem deficiência de visão de cor (vermelho-verde é a mais comum). [WCAG 2.2, SC 1.4.1; National Eye Institute]
- **Vermelho × verde com o mesmo valor é o par proibido**; se precisar dos dois, separe por claro/escuro e por símbolo. [NEI; consenso]
- **Proporção de cor 60-30-10** (dominante, secundária, destaque): útil como ponto de partida, mas é convenção de decoração de interiores sem origem documentada — trate como critério. [consenso de mercado; Homes & Gardens, Apartment Therapy]
- **Cor saturada e quente reservada ao que importa** (CTA, número, alerta); ~2 cores principais + 2 de apoio em peça simples. [NN/g, Visual Hierarchy]
- **Harmonias** (análoga, complementar, tríade) definem a paleta quando não há marca; com marca, a paleta é a do kit e só se criam **tons** dela (mais claro/escuro) para fundo e texto. [consenso; regra da equipe em `design.md`]
- **Cor de marca reprovada em contraste:** mantenha a cor exata em áreas grandes, logo e formas; para texto, use preto/branco ou um tom mais escuro/claro da mesma cor e registre o desvio. [WCAG 2.2 isenção só para logo; consenso]

## 5. Peças para redes sociais

- **Uma ideia por tela** (post, slide, thumbnail) — combina com o limite de 3 tamanhos e 2 elementos grandes. [NN/g, Visual Hierarchy; regra da equipe]
- **Capa do carrossel = gancho:** título curto (consenso: ≤ 6–8 palavras), promessa clara, e sinal de que continua; os slides seguintes desenvolvem um ponto cada; o último tem CTA. [consenso de mercado; sem número oficial]
- **Leitura em F em texto sem estrutura:** as primeiras palavras de cada linha e as primeiras linhas recebem quase toda a atenção. Comece títulos e itens pela palavra mais informativa, use lista, negrito em palavras-chave e blocos visuais. [NN/g, "F-Shaped Pattern", 2006/2017, revisto em 2026]
- **Leitura em Z em peça com pouco texto** (título → imagem → CTA): coloque entrada no alto à esquerda e saída embaixo à direita, **respeitando as áreas ocupadas** (seção 2 e 9). [consenso de mercado]
- **Thumbnail:** rosto/emoção ou ação reconhecível, texto curto e legível, marca discreta e consistente, nada complexo; 90 % dos vídeos de melhor desempenho usam thumbnail personalizada. Texto da thumb (consenso): ≤ 3–5 palavras e altura de letra ≥ ~10 % da altura da imagem (≥ 72 px em 720). [YouTube Help 12340300; números de texto: consenso]
- **Thumbnail fiel ao vídeo** (sem prometer o que não tem): política do YouTube e CTR que cai depois. [YouTube Help]
- **Série consistente:** mesma grade, margens, escala de tipos e posição da marca em todos os posts — repetição é o que faz o perfil parecer de uma marca. [Williams, repetição]
- **Números de mercado (taxa de clique, curtidas por formato) só com fonte**; sem fonte, não entram na peça nem no argumento.

## 6. UI e web (quando fizer telas)

- **Alvo de toque: 44×44 pt (Apple) / 48×48 dp (Android/Material), com ≥ 8 dp entre alvos.** Mínimo absoluto no iOS: 28×28 pt. Web: WCAG 2.2 AA pede ≥ 24×24 px CSS (ou espaço equivalente); 44×44 é o nível reforçado. [Apple HIG Accessibility; Android Developers, Accessibility; Material, Spacing methods; WCAG 2.2 SC 2.5.8 e 2.5.5]
- **Espaço em volta de controles:** ~12 pt quando o controle tem borda/fundo, ~24 pt quando não tem. [Apple HIG Accessibility]
- **Texto de interface:** corpo 17 pt no iOS, mínimo 11 pt; permitir ampliar até 200 %. Web: corpo 15–25 px (Butterick) ou 14–16 px com títulos até ~32 px (NN/g). [Apple HIG; Butterick, "Point size"; NN/g]
- **Grade de 8 dp, 4 dp para ícones e tipo; margens de 16 dp em telas compactas (< 600 dp) e 24 dp em médias (600–840 dp).** [Material, Spacing methods; Android Developers, window size classes; margens 16/24: guias que citam o M3, página M3 não aberta]
- **Hierarquia de botões:** um botão primário (preenchido, cor de destaque) por tela ou bloco; secundário em contorno ou tom; terciário como texto. Dois primários disputam a ação. [Material 3, Buttons — critério consolidado; Apple HIG]
- **Estados obrigatórios de todo controle:** normal, foco, pressionado/ativo, desabilitado, e erro em campos; o indicador de foco precisa ter ≥ 3:1. [WCAG 2.2 SC 1.4.11; Material States]
- **Modo escuro:** confira o contraste nos dois temas. [Apple HIG Accessibility]

## 7. Uso de marca

- **Logo sempre do arquivo oficial, nunca redesenhado, distorcido (escala só proporcional), recolorido fora das versões do manual, com sombra, contorno ou efeito.** [regra da equipe; consenso de manuais de marca]
- **Área de proteção:** espaço livre em volta do logo definido no manual (em geral medido por um elemento do próprio logo, como a altura de uma letra ou do símbolo); sem manual, use no mínimo a altura do símbolo/da letra maiúscula do logotipo nos quatro lados (consenso). — o logo precisa respirar para ser reconhecido.
- **Tamanho mínimo:** o do manual; sem manual, critério de ≥ ~ 120 px de largura na base 1080 para logotipo com texto (legibilidade do nome). [critério]
- **Versão certa para o fundo:** positiva no claro, negativa no escuro; sobre foto, só em área calma ou numa versão monocromática prevista no manual. [consenso]
- **Cores exatas do kit em hex**; nada de "parecida". Fontes do kit; se faltar o arquivo, avise em vez de trocar escondido. [regra da equipe, `design.md`]

## 8. Crítica e checklist profissional (CRAP + medidas)

1. **Contraste (Williams):** a hierarquia é óbvia em 1 s? Teste do borrão ok? Contraste de texto medido (4,5:1 / 3:1) e de ícone (3:1)?
2. **Repetição:** mesma escala de tipos, mesmas cores, mesmo estilo de ícone e mesma posição de marca em todos os slides?
3. **Alinhamento:** cada elemento cai numa linha da grade? Um eixo principal? Margens iguais (medir: diferenças > 2 px entre slides = erro)?
4. **Proximidade:** grupos claros, espaço de dentro < espaço de fora, título colado ao próprio bloco?
5. **Tipografia:** ≤ 3 tamanhos por tela, tamanhos tirados da escala, linha de corpo em 45–75 caracteres, entrelinha 1,2–1,45 no corpo, caixa-alta pequena com espaçamento positivo, nenhuma palavra < 31 px na base 1080?
6. **Áreas seguras** do formato e do corte do perfil (3:4) conferidas?
7. **Marca:** arquivo oficial, proporção, área de proteção, cores exatas?
8. **Leitura em miniatura:** imagem reduzida a ~25–30 % ainda comunica a ideia?
9. **Daltonismo:** a peça em escala de cinza mantém a informação?
10. **Uma ideia por tela, um CTA por peça.**

## O que não dá para medir (o editor olha)

- Se a ideia/gancho é boa e se a peça tem "cara" da marca e do público (tom, ousadia, humor).
- Se a foto escolhida tem a emoção certa, se o rosto está bom, se a pose combina com o texto.
- Pareamento de fontes "bonito" versus apenas correto; ritmo e tensão da composição; quando quebrar a grade de propósito.
- Se a cor transmite o clima pedido (sério, festivo, premium) e se o destaque está "na dose".
- Se a peça se destaca no feed real, entre os concorrentes, e se a série está ficando repetitiva.
- APCA, 60-30-10, larguras de teste da thumbnail e limites de palavras são apoio: o editor decide quando contrariar.

## 9. Conflitos com o que o EditClau já tem

> **Resolvido em 04/12/2026:** o editor pediu preferência para o conhecimento teórico, e estes pontos já foram corrigidos nas regras e fichas citadas. A seção fica como histórico do porquê. Lembrete: o estilo de cada vídeo continua mandando sobre qualquer número.

| Arquivo | Assunto | O que a pesquisa diz |
|---|---|---|
| `regras/design.md` | "Toda palavra legível ≥ 28 px na base 1080" | 28 px ≈ 10 pt no celular, abaixo do mínimo de 11 pt da Apple (≈ 31 px). Sugere subir para **≥ 32 px** (múltiplo de 8) e reservar 28 px para texto que ninguém precisa ler (crédito, @ pequeno). |
| `editor-base/texto.md` × `regras/design.md` | Mínimo de texto 60 px (vídeo) × 28 px (arte) | Não é erro (vídeo passa rápido, arte pode ser lida com calma), mas a diferença precisa estar escrita; a pesquisa sustenta 31–47 px para arte parada (11–17 pt). |
| `editor-base/layout.md` e `qualidade.md` | "Contraste ≥ 3:1 em título grande" | "Grande" no WCAG é ≥ 24 px CSS (≈ 66 px na arte) ou 18,66 px negrito (≈ 52 px). Título de 40–60 px regular precisa de 4,5:1. O texto não diz a partir de que tamanho vale 3:1. |
| `design-composicao.md` | Hierarquia título 120–220 px, subtítulo 1/3, corpo 1/5, microcopy 1/8 | Saltos de 3× entre níveis não são escala modular (1,25–1,618) e 1/8 de 120 px = 15 px, ilegível. NN/g: no máximo 3 tamanhos. Sugere tirar os tamanhos de uma razão fixa, como o próprio `layout.md` manda. |
| `design-composicao.md` | "Logo sempre na saída do Z (canto inferior direito)" | Na thumbnail, esse canto é da duração do vídeo; no reels, a coluna direita é dos botões e a base é da legenda (até 35 % em anúncio). Logo vai à saída só em post de feed; nos outros formatos, mudar de lugar. |
| `design-tipografia.md` × `editor-base/layout.md` | Entrelinha de display 0,85–0,95 (TD04: 0,88) × títulos 1,0–1,15 | Butterick só dá norma para corpo (1,2–1,45). Display apertado é prática de mercado e depende da fonte (ascendentes/acentos). Unificar: 0,85–1,15 conforme a fonte, conferindo que acentos não toquem a linha de cima (`texto.md`). |
| `design-tipografia.md` | TD01: caixa-alta com espaçamento -0,01 em | Butterick: caixa-alta em tamanho de texto pede +5–12 %. Em display muito grande, fechar é aceito. Deixar claro: negativo só em título ≥ ~120 px; pílula/rótulo em caixa-alta usa +0,05 a +0,12 em. |
| `editor-base/layout.md` | Áreas seguras 9:16 (base ≈ 340 px) | Para **anúncio** em Reels a Meta pede 35 % (≈ 672 px) livres na base e TikTok mede ~540 px; o número da equipe vale só para orgânico. Faltam também o corte 3:4 da grade do perfil (240 px em cima e embaixo na capa de reels) e a margem da thumbnail. |
| `editor-base/texto.md` | ≈ 42 caracteres por linha | Correto para legenda de vídeo, mas texto corrido de carrossel segue 45–75 (Bringhurst). Não aplicar o 42 a parágrafos de arte. |
| `design-paletas.md` | "Hierarquia por peso antes de tamanho" | NN/g põe escala (tamanho) como o recurso principal e limita a 3 tamanhos; Apple e WCAG mostram que peso fino derruba a legibilidade. Não é contradição forte, mas a frase pode levar a títulos do mesmo tamanho do corpo. |

## Fontes

- *Grid Systems in Graphic Design* — Josef Müller-Brockmann, Niggli, 1981 (livro; não lido na íntegra, só o sumário e resumos). https://www.niggli.ch
- *The Elements of Typographic Style* — Robert Bringhurst, Hartley & Marks, 4ª ed. 2012 (medida 45–75/66 conferida por citações). https://webtypography.net/2.1.2
- *Practical Typography* — Matthew Butterick, 2010–atual. Line length: https://practicaltypography.com/line-length.html · Line spacing: https://practicaltypography.com/line-spacing.html · Letterspacing: https://practicaltypography.com/letterspacing.html · Point size: https://practicaltypography.com/point-size.html
- "More Meaningful Typography" — Tim Brown, A List Apart, 2011. https://alistapart.com/article/more-meaningful-typography/
- *The Non-Designer's Design Book*, 4ª ed. — Robin Williams, Peachpit, 2014 (não aberto; princípios por resumos e editora). https://www.pearson.com/store/p/non-designer-s-design-book-the/P200000000691
- WCAG 2.2, Understanding 1.4.3 Contrast (Minimum) — W3C, 2023. https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
- WCAG 2.2, Understanding 1.4.11 Non-text Contrast — W3C, 2023. https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
- WCAG 2.2, Understanding 2.5.8 Target Size (Minimum) — W3C, 2023. https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- WCAG 2.2, 1.4.1 Use of Color — W3C, 2023. https://www.w3.org/TR/WCAG22/#use-of-color
- APCA in a Nutshell — Andrew Somers / Myndex. https://git.apcacontrast.com/documentation/APCA_in_a_Nutshell.html
- Human Interface Guidelines: Accessibility e Typography — Apple, consultado em 12/2026. https://developer.apple.com/design/human-interface-guidelines/accessibility · https://developer.apple.com/design/human-interface-guidelines/typography
- Make apps more accessible — Android Developers (Google). https://developer.android.com/guide/topics/ui/accessibility/apps
- Spacing methods — Material Design (Google, M2). https://m2.material.io/design/layout/spacing-methods.html
- Use window size classes — Android Developers. https://developer.android.com/develop/ui/compose/layouts/adaptive/window-size-classes
- Visual Hierarchy in UX — Nielsen Norman Group. https://www.nngroup.com/articles/visual-hierarchy-ux-definition/
- Proximity Principle in Visual Design — Nielsen Norman Group. https://www.nngroup.com/articles/gestalt-proximity/
- F-Shaped Pattern of Reading on the Web — Nielsen Norman Group, 2006/2017 (revisto 2026). https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/
- Add video thumbnails — YouTube Help. https://support.google.com/youtube/answer/72431
- Thumbnail best practices — YouTube Help. https://support.google.com/youtube/answer/12340300
- Instagram carrossel com 20 itens — MacRumors, 08/08/2024. https://www.macrumors.com/2024/08/08/instagram-20-photos-carousel-posts/
- Grade do Instagram em 3:4 — Buffer, 2025. https://buffer.com/resources/instagram-grid/
- Áreas seguras Meta Reels (14/35/6 %) — Socialync e Sirency, citando o Meta Ads Guide. https://www.socialync.io/tools/safe-zones/instagram-reels · https://www.sirency.com/blog/instagram-reels-safe-zone
- Áreas seguras TikTok medidas — AdManage.ai e ManyPixels. https://admanage.ai/tiktok-safe-zone · https://www.manypixels.co/blog/social-media-design/tiktok-ad-specs
- Color Blindness — National Eye Institute (NIH). https://www.nei.nih.gov/eye-health-information/eye-conditions-and-diseases/color-blindness
- Regra 60-30-10 (convenção de decoração) — Homes & Gardens. https://www.homesandgardens.com/uk/advice/60-30-10-rule
