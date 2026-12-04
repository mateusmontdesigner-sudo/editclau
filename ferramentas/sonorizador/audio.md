# Áudio

Núcleo do sonorizador (antes ficava na `editor-base`). Regras da equipe que mandam aqui: entregar voz, trilha e SFX em faixas separadas (nunca só um mix pronto); SFX audível. Movimento × som (whoosh, pop, hit, riser) em `banco-visual/fichas/acabamento.md`, seção Som.

## 1. Loudness (medido, não "no ouvido")

| Destino | Alvo | Pico real |
|---|---|---|
| Redes sociais (YouTube, Reels, TikTok, Shorts) | **−14 LUFS integrado** (consenso de mercado: nenhuma dessas redes publica alvo; o YouTube normaliza perto disso) | **≤ −1 dBTP**; −2 dBTP se o mix passar de −14 (a equipe usa limitador em −3 dB, mais seguro) |
| TV / broadcast (só se o briefing pedir) | **−23 LUFS ±0,5 LU** (EBU R128); peça curta: short-term máximo −18 LUFS (R128 s1); EUA: −24 LKFS (ATSC A/85) | ≤ −1 dBTP (EUA −2) |
| Podcast / áudio puro | −16 a −18 LUFS (AES TD1008: −18 para fala) | ≤ −1 dBTP |

- As redes **abaixam** o que vier mais alto que o alvo e em geral **não sobem** o que vier mais baixo: mix baixo fica baixo.
- **A voz é a âncora** (Netflix e ATSC medem pelo diálogo): meça também o loudness só da faixa `voz`; mix a −14 com voz a −17 está "puxado" pela trilha ou pelos efeitos.
- Em vídeo de menos de 1 min, o LRA não é confiável (EBU R128): controle a dinâmica pelo short-term máximo (≤ alvo + 5 LU).
- Meça com medidor ITU-R BS.1770 (o `audiocheck.js` do EditClau faz) e cite os números na resposta: LUFS, pico, trilha × voz.

## 2. Voz

- A voz manda: tudo se organiza em volta dela.
- **Depoimentos e falas de fontes diferentes no mesmo volume**.
- Sem ruído de fundo forte, estalo ou respiração alta no começo de frase; voz tratada pelo editor (arquivo único) não se mexe sem avisar. Ruído ou música vazando: `separar-voz.js` (`regras/voz.md`).

## 3. Trilha

- Trilha é **decisão de cada vídeo**: proponha e diga qual escolheu e por quê.
- Com fala: o alvo é a **diferença voz × trilha de 10–14 LU durante a fala** (Torcoli et al., AES 2019: ≥ 10 LU, e o público leigo prefere uns 4 LU a mais), por exemplo ≈ −28 LUFS de trilha contra −14 de voz. O ducking (6–10 dB, ataque ~15–20 ms, release 0,6–2 s, sem subir em pausa < 1 s) é o meio: meça a diferença que sobrou. Trilha com vocal cantado sob fala pede ≥ 20 LU ou outra trilha. O estilo e o editor ajustam.
- Sem fala (vinheta, card): a trilha conduz o corte; transições no tempo forte.
- **Batida medida, não no olho:** o `batidas.js` do EditClau dá o BPM, as batidas, o "1" de cada compasso e as viradas da trilha (`regras/montagem.md`, "Trilha no tempo"); o `mapa.js` já as põe no relógio do vídeo e conta quantos cortes e entradas caem a até 2 quadros de uma batida. Com fala, a fala manda e a batida só ajusta o que já cabe.
- Fade só no fim (ou no começo, se a trilha entra no meio); nada de trilha cortada seco.

## 4. Efeitos sonoros (SFX)

Qual som em qual evento, a sincronia e os níveis estão em `banco-visual/fichas/acabamento.md` (seção Som): siga de lá. **Um estilo sonoro por vídeo** (S50–S59, aba *Estilos sonoros* do Banco de áudio, arquivo `estilos-sonoros.md` na pasta do EditClau): ele diz quantos efeitos entram, de que família e em que nível. Aqui ficam só os critérios de escolha:

- **Sincronia (ITU-R BT.1359):** som adiantado à imagem é notado já a ~45 ms; atrasado, só a ~125 ms. O golpe (hit, pop, clique, impacto) cai no quadro do evento ou até 1 f depois, nunca antes; só a subida de whoosh e riser começa antes, com o pico no quadro.
- **Densidade varia** (Murch): no máximo ~2,5 sons da mesma família soando juntos; cada trecho tem um protagonista sonoro (voz, trilha ou efeito). Por padrão, um respiro sem efeito a cada ~10 s, mesmo nos estilos cheios.
- Cada efeito nasce de um evento do mapa (entrada na tela, corte, palavra-chave, virada). O mapa avisa **entrada sem som** e **efeito sem evento por perto** (±0,35 s): os dois pedem decisão, não são erro automático.
- Cliques de texto: por padrão **só nas palavras-chave**, não em todas; bem baixos (o estilo pode pedir clique em toda palavra, ex.: máquina de escrever).
- Tom do som combina com o tema: tecnologia pede som digital/de interface; pop de bolha e chime soam infantis fora de conteúdo infantil.
- Efeito em cima da fala é normal em vídeo falado; o que não pode é cobrir a palavra (fica abaixo da voz) nem amontoar: veja a densidade por 10 s do mapa contra a do estilo.

## 5. O que você não consegue medir

Timbre, emoção da trilha, ruído sutil, sincronia fina de lábio: diga ao editor que ele precisa ouvir e conferir.
