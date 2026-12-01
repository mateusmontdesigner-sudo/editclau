# Regras da equipe: estabilizar uma filmagem tremida

`estabilizar.js` passa um trecho tremido pelo **Warp Stabilizer** do EffectCraft e entrega um **MP4 novo do trecho**, já com o som original, para entrar no lugar da filmagem tremida na composição. O vídeo original fica intacto. Tudo é local e grátis (EffectCraft portátil + ffmpeg).

## Mexe na gravação: só com exceção do editor

O resultado é uma filmagem nova: a imagem é movida quadro a quadro e ganha **zoom** (em geral 110–120%) para esconder as bordas. Pela regra da equipe ("gravação limpa", não mexer na filmagem), isso **só pode ser usado quando o editor do PC abriu a exceção**. A exceção fica na seção "Editor deste PC" do `CLAUDE.md` global. Sem ela, proponha ao editor e espere o sim.

- A cor não muda: o render do EffectCraft sem estabilizar deu PSNR 54 dB contra o original (praticamente idêntico), e o vídeo sai em bt709, como entrou.

## Quando usar

- Câmera na mão, celular andando ou tripé balançando, num trecho que vai para a entrega.
- Até 1800 quadros por vez (60 s a 30 fps). Trecho maior: faça em partes, cortando nos cortes da montagem.
- Não serve para: movimento muito forte (corrida, chicote de câmera) nem desfoque de movimento, porque o borrão do quadro continua lá.

## Passo a passo (Claude)

1. **Estabilizar.** Neste notebook leva uns 20 s para 3 s em 1080×1920.
   ```bash
   node "<EditClau>/estabilizar.js" "<gravação>" --saida "<projeto>/assets/cortes/<nome>-estavel.mp4" --inicio <s> --duracao <s>
   ```
   - `--suavidade 0–200` (padrão 50): quanto mais alto, mais liso e mais zoom.
   - `--parado`: tira todo o movimento, como um tripé; pede mais zoom.
   - `--metodo warp|perspectiva|rotacao|posicao` (padrão warp). Se a pessoa **entortar ou ondular** no resultado, rode de novo com `perspectiva` ou `rotacao`.
   - `--zoom-max` (padrão 150) e `--largura` (padrão: a da gravação).
2. **Conferir.** Abra o `<saída>.comparar.mp4`, que mostra o antes e o depois lado a lado.
   - O movimento ficou liso?
   - A pessoa entortou?
   - Algo importante saiu do quadro por causa do zoom?

   Leia também os avisos:
   - **zoom > 125%:** enquadramento justo e perda de nitidez;
   - **zoom no limite:** pode sobrar borda ou tremor;
   - **área válida < 70%:** movimento forte demais para este trecho.

   Os números ficam no `<saída>.json`.
3. **Na composição.** Troque o `src` do `<video>` desse trecho pelo MP4 estabilizado. O arquivo começa no `--inicio` da gravação: ajuste o `data-media-start` (ou equivalente) para 0. Se o trecho estava com `data-has-audio`, o som dele já vem junto. Guarde a cópia leve em `assets/previa/` com o mesmo nome, como as outras filmagens.
4. **Avise o editor:**
   - qual trecho foi estabilizado;
   - o zoom usado;
   - o que você conferiu.

## Medido em 29/11/2026 (vídeo de teste, uma pessoa falando, tremor artificial, i5 de 8 GB)

| Teste | Resultado |
|---|---|
| Padrão (warp, suavidade 50), 540×960 | O tremor do nariz caiu de 13 px para 2,7 px em média; o maior salto, de 14 para 4 px; zoom de 116% |
| 1080×1920, 4 s | 35 s no total |
| `--parado --metodo rotacao` | O zoom bateu em 150% e só 67% da área ficou válida (aviso certo) |

**Filmagem real (29/11/2026, Short do YouTube "como gravar vídeos correndo", 720×1280, celular na mão correndo):**

| Trecho | Resultado |
|---|---|
| Selfie de lado, 9,5 s | 66 s; zoom de 139%. O balanço ficou bem mais liso, mas o texto que já vinha gravado na imagem passou a se mexer e saiu pelo topo |
| Câmera frontal colada no rosto, 7 s | Zoom no limite de 150% e só 67% de área válida, mesmo com `--suavidade 15`. O rosto ficou cortado e o borrão de movimento continuou. **Não serve** |

**Lições:**
- Use sempre a **filmagem bruta**. Texto, interface ou legenda que já vêm gravados na imagem tremem e são cortados junto.
- Corrida com o celular colado no corpo fica perto do limite. Caminhada e câmera na mão parada são o caso bom.

## Por dentro

- `estabilizar.js` faz assim:
  1. corta o trecho com o ffmpeg (CRF 12, sem som);
  2. roda no EffectCraft `file.import` → `track.warpStabilizer` → `prop.set` (suavidade, resultado, zoom máximo e, se for outro método, `warp.analyze` de novo) → `warp.status` → `renderQueue.add`/`render`;
  3. junta o áudio original do trecho com o ffmpeg, sem reprocessar o vídeo.
- **Analisar e renderizar na mesma execução** do `effectcraft-cli run`. Salvar o projeto e renderizar depois perde a análise, e o vídeo sai igual ao tremido (testado no 0.25.1).
- Pasta temporária `.estabilizar-tmp-*` ao lado da saída, apagada no fim (`--manter` guarda, com o `effectcraft.log`).
- Antivírus: só chama `effectcraft-cli.exe`, `ffmpeg` e `ffprobe` direto (spawn, sem shell).
- Instalar o EffectCraft: `regras/recorte.md` → "Instalar num PC" (não precisa de modelo extra).
