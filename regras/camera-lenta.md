# Regras da equipe: câmera lenta suave

`camera-lenta.js` deixa um trecho da gravação mais lento. Em vez de repetir quadros, ele **inventa os quadros que faltam** com o *Pixel Motion* (fluxo óptico) do EffectCraft e entrega um **MP4 novo do trecho, sem som**, para entrar na composição. É tudo local e grátis (EffectCraft portátil + ffmpeg). O vídeo original não é tocado.

O HyperFrames, quando desacelera um `<video>`, só repete quadros: a 25%, cada quadro aparece 4 vezes e a imagem "engasga".

## Gravação limpa e cor

- **Cor:** não muda. O vídeo sai em bt709, como entrou.
- **Por cima:** nada é posto por cima da gravação.
- **Quadros inventados:** os intermediários não existem na filmagem. **Confira sempre** antes de entregar.

## Quando usar

- Momento de impacto: um gesto, um pulo, um objeto caindo, uma virada de cabeça.
- Trecho original curto, de 0,5 a 3 s. O MP4 final tem até 3600 quadros (2 min a 30 fps).
- **Evite** estes casos, porque o Pixel Motion "derrete":
  - mão ou objeto passando na frente do rosto;
  - coisas finas se cruzando (grade, cabelo solto ao vento);
  - corte de cena dentro do trecho.

  Nesses casos, use `--mistura`, que deixa rastro mas não deforma, ou um trecho mais curto.

## Passo a passo (Claude)

1. **Gerar.** Neste notebook leva uns 30 s para 1,5 s a 25% em 720×1280.
   ```bash
   node "<EditClau>/camera-lenta.js" "<gravação>" --saida "<projeto>/assets/cortes/<nome>-lenta.mp4" --inicio <s> --duracao <s> --velocidade 25
   ```
   - `--velocidade 5–99`: % da velocidade original. 50 = metade, 25 = 4 vezes mais lento. O MP4 dura `duracao × 100 / velocidade`.
   - `--mistura`: troca o Pixel Motion pela mistura de quadros (Frame Mix).
   - `--largura`: padrão, a da gravação.
2. **Conferir.**
   - Abra o `<saída>.comparar.mp4`: à esquerda o quadro repetido, à direita a câmera lenta suave.
   - Procure mão, braço, rosto ou borda que derretem ou duplicam.
   - Se precisar, amplie os quadros com o ffmpeg (`select` + `crop`).
   - O `<saída>.json` traz quantos quadros saíram iguais ao anterior. Muitos iguais (aviso acima de 25%) indicam que o Pixel Motion não agiu.
3. **Na composição.**
   - Entre com o MP4 lento no lugar do trecho, com o `data-duration` da nova duração.
   - Ele vem **sem som**:
     - som de ambiente desacelerado soa estranho, então use trilha, SFX (whoosh, impacto) ou silêncio;
     - fala nunca entra em câmera lenta.
   - Guarde a cópia leve em `assets/previa/` com o mesmo nome.
4. **Avise o editor:**
   - o trecho e a velocidade usados;
   - o que você conferiu nos quadros inventados.

## Medido em 29/11/2026 (i5 de 8 GB)

Trecho de corrida: Short do YouTube, 720×1280, selfie correndo, 1,5 s a 25%.

| Versão | Quadros iguais ao anterior | Tempo | Quadros inventados |
|---|---|---|---|
| Repetir quadro (como o HyperFrames) | 132 de 179 | na hora | — |
| ffmpeg `minterpolate` | 7 de 172 | 56 s | Borrados, rosto e cabeça entortam, fantasma na árvore |
| EffectCraft Pixel Motion | 11 de 175 | 18–29 s | Nítidos, com pontinhos na borda do ombro em 2 quadros, só visíveis ampliando |

**Não testado:** mão na frente do rosto, objeto rápido cruzando o quadro, 1080×1920 por mais de 1,5 s.

## Por dentro

- Passos do `camera-lenta.js`:
  1. corta o trecho com o ffmpeg (CRF 12, sem som);
  2. no EffectCraft, roda tudo numa execução só: `file.import` → `layer.timeStretch` (percent = 10000 / velocidade) → `comp.settings` (duração nova) → `layer.frameBlending` (`pixelMotion` ou `frameMix`) → `renderQueue.add`/`render`;
  3. remuxa o resultado com faststart e mede os quadros repetidos (`tblend` + `signalstats`).
- Pasta temporária `.lenta-tmp-*` ao lado da saída, apagada no fim. Com `--manter`, ela fica, junto com o `effectcraft.log`.
- Antivírus: só chama `effectcraft-cli.exe`, `ffmpeg` e `ffprobe` direto (spawn, sem shell).
- Instalar o EffectCraft: `regras/recorte.md` → "Instalar num PC". Não precisa de modelo extra.
