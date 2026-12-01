# Regras da equipe: rastrear um ponto (elemento que acompanha o movimento)

`rastreio.js` segue um detalhe da gravação (rosto, mão, objeto) quadro a quadro e entrega o **caminho em JSON**. No HyperFrames, uma etiqueta, seta, ícone ou círculo usa esse caminho para acompanhar o movimento. O EffectCraft só calcula o caminho: não sai vídeo dele e a gravação não é tocada. Tudo local e grátis (EffectCraft portátil + ffmpeg). Instalação do EffectCraft: `regras/recorte.md` → "Instalar num PC".

## Quando usar

- Etiqueta com o nome presa ao lado da cabeça de quem fala.
- Seta, círculo ou destaque que segue um objeto ou a mão.
- Só no trecho do efeito pedido. Gravação limpa: o elemento é gráfico do trecho, nunca camada por cima do vídeo todo.
- Até 1800 quadros por vez (60 s a 30 fps); trecho maior, em partes.

## Passo a passo (Claude)

1. **Escolher o ponto:**
   ```bash
   node "<EditClau>/rastreio.js" "<gravação>" --saida "<projeto>/assets/rastreio-<nome>.json" --inicio <s> --duracao <s> --quadro
   ```
   Abra o `<saída>.quadro.png` (grade branca a cada 100 px, amarela a cada 500 px, na largura de trabalho, padrão 1080) e escolha **um detalhe com contraste que não some nem muda de forma**: base do nariz, canto do olho, botão, logotipo, relógio. Parede lisa, cabelo e roupa listrada não servem.
2. **Rastrear** (~15 s para 4 s de vídeo neste notebook): o mesmo comando com `--ponto x,y` no lugar de `--quadro`. Movimento rápido: `--busca 300`. Detalhe grande: `--tamanho 100`.
3. **Conferir:** abra o `<saída>.conferir.jpg`, que mostra 4 quadros do trecho com um quadrado vermelho onde o rastreio está. O quadrado tem que ficar **em cima do mesmo detalhe** nos 4 quadros. Leia os avisos: **pulo** grande entre dois quadros é o sinal de que escorregou. A **confiança** sozinha não pega isso: no teste com um ponto na parede lisa ela ficou em 0,88 e o pulo de 163 px é que denunciou. Se deu errado, troque o ponto e rode de novo.
4. **No HyperFrames:** um invólucro `#segue` (posição absoluta, `left:0; top:0`) leva o elemento, que é desenhado com deslocamento em relação ao ponto (por exemplo, a etiqueta 150 px à direita e 200 px acima). O caminho vai inline no script da composição (não use `fetch`, regra do HyperFrames):
   ```js
   const P = /* "pontos" do JSON: [t, x, y, conf] */;
   const T0 = 12.4;  // data-start do trecho na composição (onde entra o --inicio da gravação)
   tl.set("#segue", { x: P[0][1], y: P[0][2] }, T0);
   for (let i = 1; i < P.length; i++)
     tl.to("#segue", { x: P[i][1], y: P[i][2], duration: P[i][0] - P[i-1][0], ease: "none" }, T0 + P[i-1][0]);
   ```
   As coordenadas estão em pixels do quadro `largura × altura` do JSON. Se a filmagem ocupa a composição inteira com a mesma proporção, multiplique por `larguraDaComposicao / largura` (rode com `--largura` igual à da composição e não precisa). Se a filmagem tem zoom ou recorte na composição, aplique a mesma escala e o mesmo deslocamento.
5. Confira pelos quadros (`hyperframes snapshot --at …`) que o elemento acompanha sem atrasar, e diga ao editor o que conferiu.

## Medido em 29/11/2026 (vídeo de teste, uma pessoa falando, i5 de 8 GB)

- Base do nariz, 4 s (120 quadros): rastreio em 12 s, confiança mínima 0,94, maior pulo 4 px; o quadrado ficou no nariz nos 4 quadros e a etiqueta acompanhou a cabeça no vídeo de teste.
- Ponto na parede lisa: pulo de 163 px logo no 2º quadro (aviso certo).
- Não testado: movimento rápido, algo passando na frente do ponto, pessoa saindo do quadro, rotação ou escala (o script segue só a posição).

## Por dentro

- `rastreio.js` corta o trecho com o ffmpeg (largura 1080, sem som), roda no EffectCraft `file.import` → `track.new` (transform, posição) → `track.setPoint` → `track.analyze` e lê os quadros-chave `featureCenter` e `confidence` do rastreador por um script no modelo de objetos do After Effects (`effectcraft-cli script`). A confiança vem em % no EffectCraft 0.25.1; o JSON guarda de 0 a 1.
- Pasta temporária `.rastreio-tmp-*` ao lado da saída, apagada no fim (`--manter` guarda).
- Antivírus: só chama `effectcraft-cli.exe`, `ffmpeg` e `ffprobe` direto (spawn, sem shell).
