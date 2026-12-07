# Regras da equipe: efeitos do motion pelo EffectCraft (`efeito.js`)

O HyperFrames monta o vídeo. O `efeito.js` é a **oficina de efeitos** do papel motion: monta no EffectCraft portátil o que o HTML não faz bem e entrega só o elemento, pronto para entrar na composição. Tudo local e grátis.

## Quando usar cada um

| Fica no HyperFrames | Vai para o `efeito.js` |
|---|---|
| títulos, legendas, cards, gráficos, interface | partículas, estilhaços, pó, pedaços caindo |
| animação que se ajusta nota a nota, texto que muda | brilho forte, luz, queima de filme, distorção |
| transições de corte, máscara, deslize, zoom | transição de luz ou de efeito entre dois takes |
| câmera virtual 2D e parallax | 3D de verdade: extrusão, luz, sombra e câmera |

Na dúvida, HyperFrames: o que sai do `efeito.js` é vídeo pronto. Mudar texto, cor ou tempo pede render de novo, e no Premiere ele chega como uma camada só.

## Como usar (Claude)

1. Veja as receitas: `node "<EditClau>/efeito.js" --lista`.
2. **Rascunho primeiro** (metade da resolução, segundos):
   ```bash
   node "<EditClau>/efeito.js" <receita> --saida "<projeto>/assets/efeitos/<nome>" --<parâmetro> valor … --rascunho [--fundo "<filmagem>" --fundo-inicio <s>]
   ```
   Use o mesmo tamanho e fps da composição (`--largura --altura --fps`; padrão 1920×1080, 30).
3. Abra o `<nome>.quadros.jpg` e confira como em qualquer animação do motion: o meio dos movimentos, o tempo de leitura, as margens e as áreas seguras, rosto sem texto e sem luz estourada.
4. **Final:** o mesmo comando sem `--rascunho`. Com `--mov`, sai também o ProRes 4444 com alfa para Premiere/CapCut.
5. **No HyperFrames:** o `.webm` transparente entra como `<video class="clip" src="assets/efeitos/<nome>.webm" muted playsinline>` por cima, no tempo do efeito. O `.mp4` de transição entra no lugar dos dois takes **só no trecho da troca**, com o som dos takes continuando nas suas faixas.
6. Diga ao editor qual receita usou, os parâmetros, o tempo de render e o que conferiu nos quadros.

## Saída

`<saída>.webm` (transparente) ou `<saída>.mp4` (efeito com filmagem). Junto:

- `.composto.mp4`: a prévia sobre o fundo;
- `.quadros.jpg`: a tira com o tempo escrito;
- `.ecproj`: o projeto, que abre no EffectCraft para um ajuste à mão;
- `.json`: receita, parâmetros, entradas e tempos.

A ferramenta **para com erro** se alguma expressão da receita falhar, porque no EffectCraft uma expressão quebrada não avisa: só deixa a propriedade parada.

## Receitas (`efeitos/`)

Cada receita é um `.js` com `descricao`, `alfa` (sai transparente?), `params` (padrão, tipo `num|cor|ponto|video|texto`, descrição) e `montar(p, c)`, que devolve `duracao`, `quadros` e `passos` (comandos do `effectcraft-cli`). O `c` traz:

- `W`, `H`, `FPS`;
- as curvas no relógio do vídeo, iguais às do papel motion: `out3` (entrada), `in2` (saída), `inOut2` e `inOut3` (A→B);
- `rgb(hex)`;
- `video(arq, inicio)`: importa o vídeo como está, cobre o quadro e grava a escala em `c.escala`.

| Receita | O que faz | Render (este PC, 1920×1080) |
|---|---|---|
| `titulo-explode` | título entra, fica parado para leitura e se desfaz em pedaços brilhantes; transparente | ~35 s para 3,4 s |
| `luz-entre-takes` | anel de luz abre de um ponto do take A e revela o B, um brilho só no pico | ~10 s para 3 s |
| `titulo-3d` | título extrudado, luz com sombra na parede, câmera que se aproxima e para | ~4 min para 4,5 s (rascunho ~10 s) |

Receita nova: comece pelo `effectcraft-cli commands` e pelo `effect.list` (efeitos e parâmetros), prove num projeto de teste fora das pastas de projetos e só então grave em `efeitos/`. Receita que o editor aprovar num vídeo e quiser repetir com o jeito dele vai para o banco visual dele (perfil), não para `efeitos/`.

## Proteções

- Vídeos de entrada são lidos direto pelo EffectCraft; o original nunca é alterado.
- Transição que mexe na imagem dos takes vale **só no trecho da troca** (gravação limpa).
- Nada de cor, LUT ou look na filmagem por aqui: isso é do `cor.js`, só com pedido. Em take HLG/log, confira nos quadros que a transição não mudou a cor da filmagem antes e depois da troca.
- Flash: no máximo 3 por segundo em área grande. As receitas têm um brilho só.

## Limites conhecidos (EffectCraft 0.25.1, 07/12/2026)

- **Particle Emitter 2D** (CC Particle Systems II) quase não desenhou partículas no teste; por isso o pó do `titulo-explode` vem do *Pixel Shatter*. Teste de novo numa versão nova.
- O 3D usa o renderizador *Advanced 3D*: lento (~50 s por segundo de vídeo). Serve para abertura e vinheta, não para efeito repetido no vídeo todo. Rode o final em segundo plano e avise o editor do tempo.
- Expressões: escreva a conta em linha (`var p=…;var e=…;e*100`), sem `function` sem `return`.
- PC sem EffectCraft: resolva no HyperFrames e avise o editor. Instalar: `regras/recorte.md` → "Instalar num PC".

## Por dentro

`efeito.js` grava os passos num JSON, roda `effectcraft-cli --empty --save-as <saída>.ecproj run --commands`, confere as expressões por `script --eval`, renderiza com `render` (WebM VP9 RGBA ou H.264, `--audio off`; `--rascunho` = `--resolution half --quality draft`), compõe a prévia e a tira com o ffmpeg. Pasta temporária `.efeito-tmp-*` ao lado da saída, apagada no fim (`--manter` guarda os logs). Antivírus: só chama `effectcraft-cli.exe`, `ffmpeg` e `ffprobe` direto (spawn, sem shell).
