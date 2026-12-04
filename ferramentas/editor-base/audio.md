# Áudio

Regras da equipe que mandam aqui: entregar voz, trilha e SFX em faixas separadas (nunca só um mix pronto); SFX audível. Movimento × som (whoosh, pop, hit, riser) em `banco-visual/fichas/acabamento.md`, seção Som.

## 1. Loudness (medido, não "no ouvido")

| Destino | Alvo | Pico real |
|---|---|---|
| Redes sociais (YouTube, Reels, TikTok, Shorts) | **−14 LUFS integrado** | **≤ −1 dBTP** (a equipe usa limitador em −3 dB, mais seguro) |
| TV / broadcast (só se o briefing pedir) | **−23 LUFS ±0,5 LU** (EBU R128) | ≤ −1 dBTP |
| Podcast / áudio puro | ≈ −16 LUFS | ≤ −1 dBTP |

- As plataformas **abaixam** o que vier mais alto que o alvo e **não sobem** o que vier mais baixo: mix baixo fica baixo.
- Meça com medidor ITU-R BS.1770 (o `audiocheck.js` do EditClau faz) e cite os números na resposta: LUFS, pico, trilha × voz.

## 2. Voz

- A voz manda: tudo se organiza em volta dela.
- **Depoimentos e falas de fontes diferentes no mesmo volume**.
- Sem ruído de fundo forte, estalo ou respiração alta no começo de frase; voz tratada pelo editor (arquivo único) não se mexe sem avisar.

## 3. Trilha

- Trilha é **decisão de cada vídeo**: proponha e diga qual escolheu e por quê.
- Com fala: trilha bem abaixo da voz (ducking de 6–10 dB enquanto há fala; em média ≈ −28 LUFS de trilha contra −14 de voz, ajustando ao gosto do editor).
- Sem fala (vinheta, card): a trilha conduz o corte; transições no tempo forte.
- Fade só no fim (ou no começo, se a trilha entra no meio); nada de trilha cortada seco.

## 4. Efeitos sonoros (SFX)

Qual som em qual evento, a sincronia e os níveis estão em `banco-visual/fichas/acabamento.md` (seção Som): siga de lá. Aqui ficam só os critérios de escolha:

- Cliques de texto: por padrão **só nas palavras-chave**, não em todas; bem baixos (o estilo pode pedir clique em toda palavra, ex.: máquina de escrever).
- Tom do som combina com o tema: tecnologia pede som digital/de interface; pop de bolha e chime soam infantis fora de conteúdo infantil.

## 5. O que você não consegue medir

Timbre, emoção da trilha, ruído sutil, sincronia fina de lábio: diga ao editor que ele precisa ouvir e conferir.
