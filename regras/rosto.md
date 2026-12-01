# Regras da equipe: rastrear o rosto (desfoque, elemento preso ao rosto, reação à fala)

`rosto.js` segue o rosto de quem fala quadro a quadro e entrega em JSON os **26 pontos do rosto**, as **medidas** (tamanho e giro da cabeça, abertura dos olhos e da boca), o **contorno** e dois atalhos prontos para o HyperFrames: **`olhos`** (centro, ângulo, distância entre as pupilas) e **`oval`** (elipse do rosto). O EffectCraft só calcula: não sai vídeo dele e a gravação não é tocada. Tudo local e grátis (EffectCraft portátil + modelo MediaPipe Face Landmarker + ffmpeg).

Diferença para o `rastreio.js`: o rastreio segue **um ponto** (só posição); o rosto dá o rosto inteiro, **gira e cresce junto** com a cabeça e sabe quando a pessoa pisca ou abre a boca. Rosto → `rosto.js`; mão, objeto ou qualquer outra coisa → `rastreio.js`.

## Quando usar

- **Desfocar ou tampar um rosto** (privacidade): elipse `oval` sobre uma cópia desfocada do trecho.
- **Prender ao rosto** óculos, chapéu, adesivo, etiqueta ou seta, girando e crescendo com a cabeça (`olhos`).
- **Reagir ao rosto:** um elemento que pulsa quando a boca abre (`medidas.bocaAbertura`), um efeito na piscada (`piscadas`), sobrancelha levantada (`medidas.sobrancelhaEsq/Dir`).
- **Zoom que segue o rosto:** centrar o enquadramento em `oval` num punch-in.
- Até 1800 quadros por vez (60 s a 30 fps); trecho maior, em partes.

## Passo a passo (Claude)

1. **Rastrear** (~25 s para 4 s de vídeo neste notebook):
   ```bash
   node "<EditClau>/rosto.js" "<gravação>" --saida "<projeto>/assets/rosto-<nome>.json" --inicio <s> --duracao <s>
   ```
   Sem `--caixa` ele procura o rosto no quadro inteiro. **Duas ou mais pessoas:** rode antes com `--quadro` (grava `<saída>.quadro.png` com grade de 100 px) e passe `--caixa x0,y0,x1,y1` em volta do rosto que interessa.
2. **Conferir:** abra o `<saída>.conferir.jpg` (4 quadros recortados em volta do rosto): pontos **vermelhos** nos olhos, sobrancelhas, nariz, boca e mandíbula; **oval verde** em volta do rosto. Leia os avisos: rosto perdido no meio do trecho, ou **pulo do nariz** grande (pode ter trocado de rosto ou errado num quadro).
3. **No HyperFrames:** o JSON vai inline no script da composição (sem `fetch`). Cada lista tem um valor por quadro, no mesmo índice de `tempos`. `T0` é o `data-start` do trecho na composição (onde entra o `--inicio` da gravação).
   - **Preso aos olhos** (óculos desenhados com 128 px entre as lentes, centrados no invólucro `#oc`, `left:0; top:0`):
     ```js
     const R = /* JSON do rosto.js */, T0 = 12.4, O = R.olhos, T = R.tempos;
     const f = (o) => ({ x: o[0], y: o[1], rotation: o[2], scale: o[3] / 128 });
     tl.set("#oc", f(O[0]), T0);
     for (let i = 1; i < O.length; i++) tl.to("#oc", { ...f(O[i]), duration: T[i] - T[i-1], ease: "none" }, T0 + T[i-1]);
     ```
   - **Desfoque do rosto:** um segundo `<video>` do mesmo trecho, desfocado, por cima da filmagem, com `clipPath` animado em `ellipse(rx ry at x y)` a partir de `R.oval` (mesmo laço). Para entrega, a cópia desfocada sai melhor pelo `npx hyperframes media-treatment` ou ffmpeg (`gblur`) do que pelo `filter` do CSS.
   - **Reagir à boca:** `R.medidas.bocaAbertura[i]` vai de ~0 (fechada) a ~35 (bem aberta) neste rosto; normalize pelo maior valor do trecho.
   - Coordenadas em pixels do quadro `largura × altura` do JSON; rode com `--largura` igual à da composição. Se a filmagem tem zoom ou recorte na composição, aplique a mesma escala e o mesmo deslocamento.
4. Confira pelos quadros (`hyperframes snapshot --at …`) que o elemento acompanha sem atrasar, e diga ao editor o que conferiu.

## O JSON

- `tempos[i]`: segundos no trecho (0 = `--inicio`).
- `olhos[i]` = `[centro x, centro y, ângulo°, distância entre as pupilas px]`; `oval[i]` = `[centro x, centro y, raio x, raio y]` (já com folga de 12%).
- `pontos.<nome>[i]` = `[x, y]`: `pupilaEsq/Dir`, `olhoEsq/DirInterno/Externo/Cima/Baixo`, `sobrancelhaEsq/Dir Interna/Meio/Externa`, `pontaNariz`, `narinaEsq/Dir`, `bocaEsq/Dir/Cima/Baixo`, `queixo`, `mandibulaEsq/Dir`. **Esquerda/direita = lado da imagem**, não da pessoa.
- `medidas.<nome>[i]`: `cabecaX/Y`, `cabecaEscala` (%), `giroX/Y/Z` (graus), `olhoEsq/DirAbertura`, `sobrancelhaEsq/Dir`, `bocaAbertura`, `bocaLargura`, `bocaDesvioX/Y` (em % do tamanho do rosto).
- `contorno[i]`: 16 pontos `[x, y]` em volta do rosto, da testa ao queixo.
- `piscadas`: tempos em que os dois olhos fecharam (abertura < 5).

## Medido em 29/11/2026 (vídeo de teste, uma pessoa falando, i5 de 8 GB)

- 4 s (120 quadros): rosto em todos os quadros, 22 s de rastreio (28 s no total), maior pulo do nariz 6 px, 3 piscadas detectadas. Pontos certos nos 4 quadros da conferência; no vídeo de teste, os óculos giraram e cresceram com a cabeça e o desfoque oval acompanhou o rosto.
- O modelo **clássico** que vem no EffectCraft **não achou o rosto** nesse mesmo trecho (de frente e bem iluminado), sem dar erro: por isso o script exige o MediaPipe.
- Não testado: rosto de perfil, mão ou objeto na frente do rosto, duas pessoas, rosto pequeno em plano aberto, óculos de verdade.

## Instalar

O modelo MediaPipe Face Landmarker (`face_landmarker.task`, 3,8 MB, Google, Apache-2.0) não vem no EffectCraft. Vai junto no kit (opção do EffectCraft em Configuração → Gerar instalador). À mão, **com licença do editor**:
```bash
"%LOCALAPPDATA%/EditClau/ferramentas/effectcraft/effectcraft-cli.exe" --empty exec face.model.download --params '{"id":"mediapipe-face","wait":true}'
```
O EffectCraft baixa do site do Google e confere o SHA-256. Sem o modelo, o `rosto.js` para e diz o comando. EffectCraft em si: `regras/recorte.md` → "Instalar num PC".

## Por dentro

- `rosto.js` corta o trecho com o ffmpeg (largura 1080, sem som), roda no EffectCraft `face.model.select` (mediapipe-face) → `file.import` → `mask.new` (caixa ou quadro inteiro) → `track.mask` com o método `faceDetailed` → `track.extractFaceMeasurements`, e lê o efeito *Face Track Points*, o *Face Measurements* e as chaves da máscara (contorno) por um script no modelo de objetos do After Effects (`effectcraft-cli script`).
- Pasta temporária `.rosto-tmp-*` ao lado da saída, apagada no fim (`--manter` guarda).
- Antivírus: só chama `effectcraft-cli.exe`, `ffmpeg` e `ffprobe` direto (spawn, sem shell).
