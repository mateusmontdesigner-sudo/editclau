# Ofício do colorista: técnica com números

Os números são das medidas do `cor.js` (quadro reduzido, RGB 8 bits): **pretos** = 1% mais escuro, **brancos** = 99%, **mediana** = 50%, em % da escala; **saturação** = média HSV (0–100) dos pixels não pretos; **quente** = (R − B) dos meios-tons em % (negativo = frio); **sombras/realces** = matiz (graus, 0 vermelho, 120 verde, 240 azul) e força do desvio de cor nos 20% mais escuros e mais claros. Rótulos de peso como nas outras teorias: *norma*, *consenso*, *critério* (da equipe, ajustável).

## 1. Ordem de trabalho (consenso)

1. **Normalizar**: material em log ou HLG vira Rec.709 pelo LUT da câmera, **só se o editor pediu o LUT**. Sem LUT, trabalhe sobre o que existe.
2. **Corrigir** (Correção básica): exposição e branco primeiro, depois contraste, realces/sombras, brancos/pretos, saturação. Objetivo: imagem "neutra e certa".
3. **Igualar** os takes da mesma cena (ajuste por item no `COR.json`).
4. **Look** (Criativo, Curvas, Rodas, Vinheta), igual para todos, no item `"*"`.
5. **Conferir** por medida e no olho.

Look em cima de imagem não corrigida multiplica o erro: corrija antes.

## 2. Alvos de uma imagem corrigida em Rec.709 (critério, para vídeo de redes)

| Medida | Alvo | Fora disso |
|---|---|---|
| pretos | 2–6% | 0% = preto esmagado (perde detalhe; ok só em look de contraste forte); > 10% = lavado |
| brancos | 85–95% | ≥ 99% em área grande = estourado; < 75% = apagado |
| mediana | 35–55% (rosto na luz ~45–65%) | fora: exposição errada para o assunto |
| saturação | 18–35 natural; 10–18 dessaturado; > 40 forte | log sem LUT fica em 5–12 |
| quente | −10 a +10 neutro | além de ±20 é tom intencional ou branco errado |
| sombras/realces força | < 10 neutro | > 25 = tom visível (ok se o look pede) |

Faixas de broadcast (16–235, *norma* ITU-R BT.709) não valem para redes sociais (0–255), mas preto e branco a 0% e 100% em área grande ficam feios no celular: evite.

## 3. Pele (consenso)

- A pele tem matiz por volta de **15–35°** (laranja) em qualquer etnia; muda o brilho, não o matiz. Se a pele foge para magenta (< 10°) ou para verde/amarelo (> 45°), corrija a tonalidade ou a temperatura antes do look.
- Look frio: esfrie sombras e fundo (roda de sombras ~200–220°), **não** a pele. Look "teal & orange": sombras ~200°, realces ~30–40°, força baixa (0,1–0,25), saturação da pele preservada.
- Saturação de look abaixo de 60 deixa a pele cinza; para "dessaturado" com gente, prefira 60–75 + vibração negativa leve.

## 4. Igualar takes (critério)

Takes vizinhos da mesma cena devem ficar, depois da correção: mediana ±4 pontos, pretos ±2, brancos ±4, saturação ±4, quente ±6. Corrija o desvio no item do take (`exposicao` em passos de 0,1–0,3; `temperatura` em passos de 3–8; `saturacao` em passos de 5). Takes de câmeras ou espaços de cor diferentes (D-Log × D-Log2, câmera × celular) são os que mais pedem ajuste.

## 5. Receitas de look (ponto de partida, ajuste pela medida)

| Look | Receita base |
|---|---|
| Dramático, sombras fortes, pouco saturado | contraste 25–35, sombras −30 a −40, pretos −20 a −30, realces −10 a −20, saturação 55–70, curva em S suave, vinheta −1 a −1,5, roda de sombras fria (~215°, força 0,15–0,25) |
| Limpo e claro (corporativo, produto) | exposição +0,1 a +0,3, contraste 10, sombras +10, brancos +10, saturação 105–110, vibração +10 |
| Filme suave | filme desbotado 15–30, contraste −5 a 5, saturação 85–95, realces quentes (~35°, 0,1), curva com pretos levantados ("0,0.04 …") |
| Quente e acolhedor | temperatura +8 a +15, realces quentes, saturação 100–110 |
| Frio e técnico | temperatura −8 a −15, sombras azuladas, saturação 80–90 |
| Preto e branco | saturação 0, contraste 20–30, curva em S; filtro de cor pela temperatura antes de tirar a cor |

Interações: **contraste aumenta a saturação percebida** (no teste, +30 de contraste com saturação 60 não reduziu a cor medida); ao subir o contraste, baixe a saturação mais do que parece. Vinheta acima de −2 já aparece em tela de celular.

## 6. Armadilhas

- Look sobre log sem LUT: lavado e sem cor certa. Pergunte pelo LUT.
- HLG tratado como Rec.709: cores e contraste errados. A conversão HLG→SDR só nas cópias e só com pedido.
- Esmagar pretos em todos os takes para "dar drama": perde detalhe no celular, que já escurece.
- Igualar pela média do quadro inteiro quando o assunto é pequeno: meça também o rosto (corte o quadro com o ffmpeg se precisar) e iguale pelo assunto.
- Matiz × saturação no Premiere é mais larga e suave que no EditClau: para mexer numa cor só, ponha os pontos neutros perto dela e avise que os vizinhos mudam um pouco lá. A luminância das rodas não existe no EffectCraft (fica neutra).
