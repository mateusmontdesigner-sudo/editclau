# Regras da equipe: arte presa à cena (rastreador de câmera 3D)

`camera3d.js` prende uma **arte (PNG)** ou um **texto** a uma superfície da cena filmada, como chão, parede, mesa ou fachada. A arte fica parada no lugar, com perspectiva, enquanto a câmera anda.

O script entrega **só a arte**, num vídeo com **fundo transparente** (WebM VP9 com alfa). O HyperFrames põe esse vídeo por cima da filmagem, que não é tocada. Tudo é local e grátis (EffectCraft portátil + ffmpeg).

**Gravação limpa:** a arte é o efeito do trecho, uma camada separada por cima. Não mexe na cor e não fica gravada na filmagem.

## Quando usar

- Título, placa, seta ou logo **deitado no chão** ou **colado na parede** num plano em que a câmera se move: andando, passando de lado, drone.
- A câmera **precisa se deslocar**. Com câmera parada ou só girando no tripé, não há profundidade para resolver: use o `rastreio.js`.
- Até 1800 quadros por vez (60 s a 30 fps).
- **Não funciona bem com:**
  - superfície lisa sem textura (parede branca);
  - gente ou objeto passando na frente, porque a arte fica **por cima** deles;
  - texto ou interface já gravados na imagem.

## Passo a passo (Claude)

1. **Primeira rodada.** A análise da câmera leva ~1 min para 3 s em 720 px neste notebook.
   ```bash
   node "<EditClau>/camera3d.js" "<gravação>" --saida "<projeto>/assets/camera3d/<nome>.webm" --inicio <s> --duracao <s> --arte "<arte.png>" --quando <s>
   ```
   - `--arte` (PNG, de preferência feito no EditClau) ou `--texto "..."`. O texto sai na fonte padrão do EffectCraft; para estilo de marca, use um PNG.
   - `--quando`: o instante do trecho em que se escolhe a superfície. Padrão: o meio.
   - `--largura`: padrão, a da gravação. Para ir mais rápido, use 720 e escale na composição.
2. **Escolher a superfície.** Abra o `<saída>.pontos.jpg`, o quadro do `--quando` com os pontos que a câmera resolveu:
   - **verdes** = bons; vermelhos = com erro;
   - grade de 100 px;
   - a área atual aparece em **amarelo**.

   Rode de novo com `--area x0,y0,x1,y1` em volta dos pontos verdes da superfície e `--tamanho` (% da área; padrão 100). **A análise é reaproveitada**, então cada ajuste leva ~15–45 s. `--refazer` força uma análise nova.
   - **Só pontos de uma superfície.** Na parede, a área não pode pegar o chão (nem o contrário): com pontos dos dois, o plano sai torto e grande demais.
   - **Orientação automática.** O script mede para que lado a arte aparece e a deixa em pé e legível sozinho (na parede ela costuma sair girada 90° ou vista por trás, espelhada). A linha "orientação da arte" do log e o `.json` dizem o que foi feito. Se mesmo assim sair errada, force com `--girar 90|-90|180` (e `--espelhar`).
3. **Conferir.** Abra o `<saída>.composto.mp4`, que mostra a filmagem com a arte. A arte tem que ficar **parada no lugar**, sem escorregar nem tremer.

   Leia os avisos:
   - câmera resolvida em menos de 85% dos quadros;
   - erro médio acima de 1 px;
   - WebM sem alfa.
4. **Na composição.** Um `<video>` do `.webm` (com `muted`) por cima do `<video>` da filmagem, com o mesmo `data-start` e o mesmo enquadramento: mesma posição, tamanho e escala. O arquivo já começa no `--inicio` da gravação.

   Para Premiere/CapCut, use `--mov`, que grava também um `.mov` em ProRes 4444 com alfa.
5. **Avise o editor:**
   - o trecho e a superfície usados;
   - o que você conferiu no composto.

## Medido em 29/11/2026 (i5 de 8 GB)

Trecho de calçada: Short do YouTube, 720×700, câmera do celular a 0,5× andando para a frente, 3,4 s.

| Etapa | Resultado |
|---|---|
| Análise padrão (automática) | Tratou como "tripé girando": 84 de 101 quadros, modelo errado. "Típico" ou "plano" resolveram só 14 a 18 |
| `ângulo de visão variável` + lente, o que o script usa | 92 a 101 de 101 quadros, erro médio 0,43 px, em ~46–60 s |
| Prender a arte e renderizar | ~12 s com a análise reaproveitada |
| Placa PNG "OLHA AQUI" e texto | Deitados na calçada, crescendo conforme a câmera passa |
| WebM com alfa no `hyperframes snapshot` | A placa apareceu por cima da filmagem com o fundo transparente |

**Parede (29/11/2026):** clipe grátis do Pexels, beco com parede de tijolo grafitada vista bem de lado, câmera andando para a frente, 720×1280 a 60 fps, 3 s.

| Etapa | Resultado |
|---|---|
| Análise | 180 de 180 quadros, erro médio 0,23 px, ~70 s |
| Área pegando parede e chão | Plano torto, placa enorme e espelhada: **escolha só pontos da parede** |
| Área só na parede, sem orientação automática | Placa na perspectiva da parede, mas girada 90° |
| Com a orientação automática | Giro −90° medido sozinho: placa em pé, legível, presa à parede; ~43 s com a análise reaproveitada |
| Texto no chão (conferência) | Giro 0°: o automático não mexe no que já está certo |

**Não testado:**
- drone;
- câmera passando de lado;
- pessoa na frente da arte;
- 1080×1920 por mais de 3 s.

## Por dentro

1. **Análise.** `camera3d.js` corta o trecho com o ffmpeg e roda no EffectCraft `file.import` → `track.camera` (`shotType: variable`, `lensDistortion`, `detailed`). Guarda `<saída>.solucao.ecproj`, `.solucao.mp4` e `.solucao.json` (a chave do trecho) para reaproveitar. Diferente do Warp Stabilizer, **a solução da câmera sobrevive** ao projeto salvo.
2. **Pontos.** `camera.points` no `--quando` → filtra os pontos na `--area` com erro < 1 (mínimo 6).
3. **Arte.**
   - `camera.createFromSolve` (kind null) cria um null no plano e a câmera.
   - PNG: `file.import` + `layer.addItem` + `layer.setSwitch threeD` + `layer.setParent` (null) + `prop.set` (posição 0 e escala = tamanho do plano × `--tamanho` / largura do PNG).
   - Texto: `layer.newText` (branco, 100 px) filho do mesmo null, com `layer.centerAnchor`.
   - **Orientação:** uma sonda (PNG do tamanho da arte, alto-esquerdo vermelho, alto-direito verde, baixo azul) também filha do null. O script esconde filmagem e arte, faz `render-frame` no `--quando`, acha onde ficam as cores e calcula se a arte está em pé e se está espelhada; testa giros de 0, 90, −90 e 180° (com escala X negativa se espelhada) até ficar em pé, aplica na arte e esconde a sonda.
4. **Render.** Primeiro o composto (H.264). Depois `layer.setSwitch video false` na filmagem e o render WebM VP9 RGBA (e ProRes 4444 com `--mov`).
5. **Limpeza e antivírus.**
   - Pasta temporária `.camera3d-tmp-*`, apagada no fim; `--manter` guarda os logs.
   - Só chama `effectcraft-cli.exe`, `ffmpeg` e `ffprobe` direto (spawn, sem shell).
- **Ao usar `run --project`**, não passe `layer: 1` para os comandos da câmera: com projeto aberto, isso dá "no 3D Camera Tracker found". Sem `layer`, ele acha o rastreador sozinho.
- **Instalar o EffectCraft:** `regras/recorte.md` → "Instalar num PC". Não precisa de modelo extra.
