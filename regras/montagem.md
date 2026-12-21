# Regras da equipe: montagem de vídeo (HyperFrames)

Ler antes de montar, cortar ou mexer em filmagem, fala ou som de qualquer vídeo. Valem também na revisão, na versão final e nas faixas exportadas. Caminhos de comando: pasta do EditClau (ver CLAUDE.md global).

**Padrão × proteção (04/12/2026).** O que aqui é de estilo (cor e look por cima da filmagem, gravação limpa, tamanho das pausas da fala) é **padrão**: muda sem perguntar quando o estilo escolhido, o briefing, o tipo de vídeo ou o editor pedem, dizendo na `resposta` o que mudou e por quê. O que é **proteção** continua firme e só muda com pedido explícito do editor: faixas e sons separados (nunca só o mix), nada gravado no bruto nem nos cortes de `assets/`, exportação do arquivo puro, SFX audível, sem tela preta acidental. Detalhe na skill `editor-base`, "Padrão × proteção".

## Direção do vídeo (07/12/2026)

Ao **montar um vídeo novo** (pedido "EditClau: montar o vídeo …", ou montagem a partir de material ainda não montado), leia a skill `diretor` **antes de cortar** e siga o fluxo dela:

1. **Frase de direção** em uma linha, tirada do briefing e do estilo escolhido. O que faltar no briefing, **proponha e siga**: não é mais uma parada para aprovar (só pergunte se não der para montar sem a resposta). Ponha a frase no começo da `resposta`.
2. **Cada papel** recebe o seu pedido: corte (`editor-base`), movimento (`motion`), peças paradas (`designer`) e som (`sonorizador`).
3. **Revisão de direção** antes de entregar, dizendo o que foi conferido e o que só o editor julga, assistindo.

O briefing, o estilo, a marca e o gosto do editor continuam mandando: o diretor só preenche o que faltar. Os arquivos de teoria dele (`teoria-redes.md`, `teoria-cinema.md`) são lidos quando o vídeo pedir, como diz a própria skill. **Rodada de notas, trecho e exportação não chamam o diretor**, a não ser que a nota mude a direção do vídeo (objetivo, formato, estrutura, estilo ou duração).

## Uso de cada som da etapa Áudio (13/11/2026)

Cada item `AUD` do `MONTAGEM.json` tem `uso`: é o que o editor marcou para o som e diz **onde ele entra**. Ponha o som no frame do evento (2–4 frames antes do pico visual, como no `acabamento.md`), sempre como `<audio data-faixa="sfx">` próprio, e a trilha como `data-faixa="trilha"`.

| `uso` | Onde entra |
| --- | --- |
| `trilha` | Música de fundo do vídeo inteiro (ou o trecho que a observação disser). |
| `abertura`, `fechamento` | Vinheta sonora do começo e do encerramento. Não é a trilha (o exportador separa em "Som da abertura e do encerramento"). |
| `transição de cena` | No corte entre dois planos ou cenas (whoosh, swish). |
| `transição de elemento` | Na troca de um elemento dentro do mesmo plano (um título dá lugar a outro, um card troca por outro). |
| `entrada de texto`, `saída de texto` | Quando um título ou texto aparece / some. |
| `impacto na legenda` | Na palavra de destaque da legenda ou no texto que "bate" na tela. |
| `entrada de b-roll`, `saída de b-roll` | Quando o b-roll ou a imagem de apoio entra / sai. |
| `entrada de animação`, `saída de animação` | Quando uma animação (card, ícone, motion) aparece / sai. |
| `sfx de impacto` | Hit, batida ou golpe em ênfase que não é legenda (zoom seco, número que aparece). |
| `sfx de efeito` | Som de efeito visual: glitch, brilho, riser, partículas. |
| `clique / interface` | Cliques, pops, notificações, digitação: elementos de tela. |
| `ambiente` | Ambiência sob a cena. |
| `efeito sonoro`, `transição` | Usos antigos, sem detalhe: decida pelo contexto (e `transição` entre cena e elemento). |

Um mesmo som pode servir a vários momentos do mesmo tipo (um whoosh de `entrada de texto` vale para todo título); varie entre os sons marcados com o mesmo uso para não repetir sempre o mesmo. Sem nenhum som para um momento, não invente: siga a regra de SFX do `acabamento.md`.

## Mapa do vídeo e sonorizador (04/12/2026)

Todo o som do vídeo (voz, trilha, efeitos, níveis) é trabalho do papel **sonorizador**: leia a skill `sonorizador` antes de pôr ou mexer em qualquer som. Ele trabalha em cima do **mapa do vídeo**, a linha do tempo comum a todos os papéis:

```bash
node "C:/…/EditClau/mapa.js" "<pasta do projeto>"              # grava renders/editclau/mapa/mapa.json e mapa.md
node "C:/…/EditClau/mapa.js" "<pasta do projeto>" --sem-fala   # sem transcrever (mais rápido)
```

O mapa junta, no relógio do vídeo: a fala palavra por palavra e as pausas (faster-whisper medium local, guardada até o arquivo de voz mudar; toda transcrição do EditClau é por ele: `node "<EditClau>/transcrever.js" "<arquivo>"`, nunca `hyperframes transcribe`), os cortes (emendas e trocas de plano medidas), cada elemento que entra na tela (pelas mesmas faixas da timeline), a batida da trilha (`batidas.js`) e os efeitos já colocados. Por cima, confere a sincronia: entrada na tela sem som, efeito sem evento por perto (±0,35 s), densidade de efeitos por 10 s e cortes a até 2 quadros de uma batida. Rode antes de sonorizar e de novo depois, e cite os números. Limite: a entrada é o `data-start` do elemento; o pico da animação dentro do GSAP ainda não é lido (confira pelos quadros).

## Estilo sonoro (04/12/2026)

O som de um vídeo segue **um estilo sonoro só**, como a paleta: um estilo **S** do Banco de áudio (aba *Estilos sonoros*; arquivo `estilos-sonoros.md` na pasta do EditClau: S50 Discreto corporativo, S51 Reels dinâmico, S52 Tech e interface, S53 Cinematográfico, S54 Tutorial calmo, S55 Varejo e promoção, S56 Documental narrado, S57 Cartoon, S58 Minimal só trilha, S59 Podcast e corte de live). O estilo diz a densidade de efeitos, as famílias de som, os níveis contra a voz e a trilha; os números de base (sincronia, −14 LUFS, faixas separadas) continuam no `acabamento.md` seção 7 e no `audio.md` da skill `sonorizador`.

- **Onde se escolhe:** na etapa Áudio da Montagem (*Estilo sonoro*, grava `etapas.audio.som = { code, name }`) ou numa nota da revisão (o editor escreve, por exemplo, "som no estilo S53": vale para o vídeo inteiro). Não é etapa própria: ajuste de som na revisão é nota como qualquer outra. Não fica no banco visual (som não é visual): fica no Banco de áudio.
- **Quem manda:** o estilo sonoro escolhido é ajuste do Estilo (troca só o som). Sem escolha, o som segue a parte de áudio do estilo do vídeo (ficha MS); sem isso, escolha um estilo S pelo briefing e diga na resposta qual seguiu.
- **Família que falta no Banco de áudio:** avise o editor (qual família e para que momento) em vez de trocar por outra que muda o estilo.

## Trilha no tempo (04/12/2026)

Corte, transição e revelação que caem na batida da música são o que mais separa uma sonorização profissional de uma amadora. O `batidas.js` mede isso de graça e local (Node + ffmpeg, menos de 1 s por trilha):

```bash
node "C:/…/EditClau/batidas.js" "<pasta do projeto>"           # trilhas do index.html (data-faixa="trilha"); sem nenhuma, as do MONTAGEM.json
node "C:/…/EditClau/batidas.js" "<arquivo de áudio>" --json     # um arquivo só
node "C:/…/EditClau/batidas.js" "<pasta>" --bpm 99.4            # força o andamento quando o resumo disser "ambíguo"
```

Grava `renders/editclau/batidas/<trilha>.json` com `bpm`, `confianca` (alta, media, baixa), `batidas` e `compassos` (o "1" de cada compasso de 4) em segundos do arquivo, `viradas` (`sobe`/`cai`: compasso com ≥ 4 dB a mais ou a menos que os 2 anteriores, como entrada de refrão, drop ou respiro) e `noVideo` (os mesmos tempos já no relógio do vídeo, com `data-start` e `data-media-start` da tag). Rode de novo sempre que mudar o começo da trilha no vídeo.

- **Como usar:** troca de cena, transição e entrada de título numa batida (±2 quadros); mudança grande de bloco no começo de compasso; revelação, título principal ou CTA na virada `sobe`; o vídeo termina no fim de um compasso (encurte a trilha cortando de "1" a "1", fade só nos últimos 0,5–1 s). Para acertar a trilha com o vídeo, pode adiantar ou atrasar a entrada dela (`data-media-start`).
- **A fala manda:** com voz, a batida só ajusta o que já cabe (corte que cai a até ~3 quadros de uma batida vai para ela); nunca corte palavra, estique pausa ou mude a Decupagem para acertar a batida. Sem voz (vinheta, motion, S58), a batida conduz tudo.
- **Confiança baixa** (ambiente, piano livre, sem percussão): corte pelas frases da música, não pela batida. **Andamento ambíguo** (o resumo mostra o outro andamento possível): escolha o que casa com o ritmo de corte do vídeo e diga ao editor qual usou, para ele conferir de ouvido.
- O estilo sonoro diz o quanto seguir a batida: S58 e S51 seguem sempre; S50, S52 e S55 nas trocas de bloco; S54, S56 e S59 quase nunca.
- Precisão medida: 23 de 24 trilhas do banco deram o mesmo andamento do librosa (referência em Python); batidas a menos de 10 ms do golpe em cliques de teste. Quem confere o resultado de ouvido é o editor.

## Montar já separado para "Exportar faixas" (26/10/2026)

O editor mexe em tudo no Premiere/CapCut. Em todo projeto HyperFrames:

- marque cada grupo visual com `data-faixa`: `textos`, `graficos` (animações, ícones, cards, imagens), `fundos` (fundos desenhados), `efeitos` (transições, glitch, flashes, grão, vinheta, escurecimentos) ou `recortes`; filhos herdam, e um filho pode ter outra marca. Contêineres neutros ficam sem marca. **Legenda (a fala transcrita na tela) é `data-faixa="legenda"`** (23/11/2026): sai em faixa própria "Legendas" no Premiere e no CapCut, separada dos outros textos; a pílula/fundo da legenda vai junto. O exportador também reconhece a cena de legenda por `data-track-kind="captions"` ou id/`data-composition-id` "legendas", mas marque assim mesmo.
- cada corte de filmagem é um `<video>` próprio vindo de um arquivo puro em `assets/` (corte do bruto, sem cor); desfoque, zoom, enquadramento e escurecimento ficam no HTML, nunca embutidos no arquivo.
- **Organização das faixas (06/11/2026, exportador v5):** a marca própria (`data-faixa`) sempre vale. Elemento sem marca dentro de um contêiner `graficos` (ou sem marca nenhuma) que tem **texto próprio** sai em `textos`, e o que tem `glitch|flash|grain|vinheta|overlay|transition|wipe…` na classe ou no id sai em `efeitos`; para forçar outra faixa, marque o próprio elemento. O contêiner pai que só carrega o movimento fica sem a pintura dele (fundo, borda, sombra) nas camadas dos filhos de outra faixa, e camada sem nenhum pixel visível não é exportada (sem faixa vazia). Código: `faixaEfetiva` no `faixas-core.js`, `exp-caminho` e `camadaVazia` no `exportar.js`.
- cada som é um `<audio>` próprio com `data-faixa="voz|trilha|sfx"` e o volume em `data-volume` (fades em `data-fade-in/out`); nunca entregue um mix pronto como único áudio.
- o exportador (`EditClau/exportar.js`, v4) entrega cada corte isolado no seu tempo, uma camada com transparência por faixa e voz/trilha/efeitos sonoros separados; no Premiere cada corte e cada som vira um clipe do XML. No CapCut a filmagem sai também em `1 - Cortes`, com a duração do vídeo, para todas as faixas entrarem em 00:00 alinhadas; os cortes trazem o som do bruto, e o som separado continua sendo a entrega de áudio.

## Cor da filmagem: intocada por padrão; efeito de cor de ficha liberado (26/10/2026, revisto em 14/11/2026 e 04/12/2026)

Em montagem, revisão, versão final e faixas exportadas: corte direto do bruto mantendo o espaço de cor original (HLG continua HLG), sem conversão HLG→SDR/tone mapping, LUT, grade, correção ou look geral, inclusive nos vídeos que você gerar em `assets/`. Desfoque e recorte podem; escurecer o fundo, só com camada por cima (não embutido no vídeo). O editor aplica upscale e cor depois. Cortes "puros" para outro editor saem no mesmo codec/espaço de cor, fps e resolução do bruto.

**Exceção (14/11/2026): efeito de cor que faz parte de uma ficha.** Quando uma ficha do banco visual usada no vídeo traz um efeito de cor como parte do estilo (o P&B do close do G01, cena dessaturada com só um objeto em cor, grade fria → quente que acompanha o argumento, halftone P&B, etc.), o efeito entra junto com a ficha, sem pedido extra. Condições:
- só no trecho ou plano que a ficha pede, nunca como look do vídeo inteiro (a não ser que a ficha seja justamente isso);
- em camada separável: filtro no elemento do HTML (`filter: grayscale()`, `saturate()`…) ou camada por cima; nunca gravado no arquivo de `assets/cortes/` nem no bruto;
- nas faixas exportadas o corte sai puro e o efeito de cor vai aplicado na "Filmagem com movimentos" (Premiere e CapCut); diga na `resposta` da montagem/nota qual trecho leva o efeito e qual.
- **camada por cima que muda a cor da filmagem** (véu com `mix-blend-mode`, `backdrop-filter` de cor, grade quente/fria em camada) leva o atributo `data-efeito-cor`: sem ele o *Exportar faixas* a separaria numa faixa com transparência, onde o efeito se perde (o exportador só reconhece sozinho `mix-blend-mode: color|hue|saturation` e `backdrop-filter` de cor escritos no `style` do elemento). Grão, vinheta, flash e light leak não levam: continuam na faixa de efeitos.
**Exceção também por pedido (04/12/2026):** o briefing, o roteiro, a observação da Montagem ou o editor (nota ou conversa) também liberam cor e look por cima da filmagem (P&B, look de filme, grade quente/fria, vídeo pessoal com estilo), no trecho ou no vídeo inteiro, conforme o pedido. As mesmas condições de cima valem: camada separável no HTML, corte puro em `assets/` e nas faixas, e a `resposta` diz o que foi aplicado e onde. Proteção que não muda: a cor nunca é gravada no bruto nem nos cortes.
**Tratamento de cor pedido (07/12/2026):** correção, igualar takes ou look pedidos pelo editor são do papel **colorista** (`regras/cor.md`): a cor vai nas cópias de `assets/previa/` pelo `cor.js` (Color Grading do EffectCraft) e no Lumetri do XML, com a receita em `COR.json`; não use filtro CSS de cor no `<video>` para isso. Sem ficha nem pedido, a regra de cima continua: nada de corrigir ou "melhorar" a cor da filmagem por conta própria. O filtro da ficha vai num elemento com o `data-start`/`data-duration` do trecho (o clipe do próprio plano ou um contêiner só daquele trecho), nunca no `<video>` que dura o vídeo todo; se o `limpeza.js` acusar mesmo assim, marque o elemento com `data-limpeza="ok: ficha G01, trecho 1,3–2,4 s"`.

### Camadas de LUT por espaço de cor, só com pedido (07/12/2026)

Filmagem em log (ex.: D-Log e D-Log2 da DJI) **não** ganha camadas de LUT por padrão. Só quando o editor pedir (conversa, nota, briefing ou observação da Montagem: "camadas de LUT", "LUT do D-Log/D-Log2", "ajuste por espaço de cor"):
- cada `<video>` da filmagem leva `data-espaco-cor="<nome>"` e `data-lut="assets/luts/<arquivo>.cube"` (o .cube copiado para `assets/luts/` do projeto);
- o LUT entra só nas cópias leves de `assets/previa/` (para a revisão ficar com cor certa); os puros de `assets/cortes/` continuam em log, intocados;
- no *Exportar faixas*, o `exportar.js` copia os .cube para `LUTs/` da entrega e o LEIA-ME ganha a tabela "LUT por espaço de cor" (trecho em time code, LUT, espaço de cor e planos), juntando planos seguidos do mesmo LUT;
- **Premiere:** no XML, cada corte e cada trecho da "Filmagem com movimentos" (dividida nos trechos de cada espaço de cor) já vêm com **Lumetri Color › LUT de entrada** do seu LUT, efeito no clipe (separável). Camada de ajuste no XML não dá: o FCP XML não tem esse item e o Premiere a grava como "Vídeo preto". **CapCut:** a "Filmagem com movimentos" já vem com o LUT aplicado (cópias de `assets/cor/`), e a tabela fica para o editor pôr um Ajuste com o LUT por trecho se montar em cima dos cortes. O *Exportar MP4* também aplica o `data-lut`, com ou sem `COR.json`.
Sem pedido, nenhum `data-lut` entra e nada disso acontece. **Correção de cor ≠ LUT (07/12/2026):** um pedido de tratamento de cor (look, contraste, saturação…) não traz LUT junto. O LUT de conversão (D-Log, D-Log2 ou outro) só entra quando o editor pede o LUT; a correção vale para material em qualquer espaço de cor (log, HLG, Rec.709, celular) e parte do espaço em que o material está, sem converter por conta própria.

## Gravação limpa: nada por cima da filmagem fora do trecho do efeito (15/11/2026, revista em 02/12/2026)

O editor recebe a gravação como ela é e só vê efeito onde pediu. Antes, grão, vinheta e outras "finalizações" ficavam ligadas do primeiro ao último quadro e ele precisava cortar os resquícios no Premiere. Por isso o **padrão** é a gravação limpa, em montagem, revisão, trecho e versão final.

**É um padrão com exceções, não uma regra rígida (02/12/2026).** Textura, grão, vinheta, cor e visual carregado são bem-vindos quando o vídeo pede. A gravação limpa só vale quando ninguém pediu o contrário, e **abre exceção sozinha**, sem perguntar e sem esperar liberação, quando:
- **o estilo exige:** a ficha do banco visual, o Estilo completo, a referência ou o vídeo avulso escolhidos têm textura, grão, vinheta, cor, HUD etc. como parte do jeito (inclusive o vídeo inteiro);
- **a demanda pede:** o briefing, o roteiro, a observação ou o pedido do editor falam em textura, grão, look, "mais sujo", "mais cinema", estilo novo, teste de visual;
- **o editor pede numa nota** ou na conversa, em qualquer momento (vale a partir dali).
Nesses casos aplique o efeito no tempo que o estilo ou pedido definir (o vídeo inteiro, se for o caso), marque o elemento com `data-limpeza="ok: motivo"` (num elemento, ou no contêiner raiz para valer ao vídeo todo) e diga na `resposta` qual exceção usou e por quê, para o editor refazer no Premiere/CapCut se quiser. `limpeza.js` mostra isso como "liberado", não como erro. Na dúvida se o pedido cobre o efeito, aplique e diga; é melhor que travar o estilo. Fora dessas situações, o padrão limpo continua: não suje a filmagem por conta própria.

Valia assim, no padrão:

- **Fora do trecho de um efeito ou gráfico pedido, o pixel sobre a filmagem é a filmagem.** Sem camada de grão ou ruído, vinheta, escurecimento, véu de cor, gradiente, light leak, poeira, partículas, scanline, glow, desfoque de fundo (`backdrop-filter`), `mix-blend-mode`, sombra interna, moldura, cantoneiras, régua, timecode, "REC" ou metadados nos cantos ligados o vídeo inteiro.
- **Todo efeito tem tempo.** Vinheta, transição, flash, glitch, escurecimento por trás de um título, grão de uma cena gráfica: cada um é um elemento com `data-start`/`data-duration` do trecho em que aparece (entrada + segura + saída), e some quando o trecho acaba. Nada de deixar a camada no vídeo inteiro com opacidade baixa nem "escondida" pela animação.
- **Sem cor na gravação:** nada de `data-color-grading` (ajuste de exposição, contraste, temperatura…), `filter` de cor, `data-vfx-chain` ou shader nos `<video>` da filmagem. Única exceção: efeito de cor de ficha, no trecho dela (seção acima).
- **Sem "cara de IA":** HUD de cantos, cantoneiras de câmera, linhas de régua, códigos e legendas técnicas pequenas não entram, nem no trecho, a não ser que a ficha escolhida ou o editor peçam.
- **Cena gráfica de tela cheia** (abertura, card, encerramento, tela de motion que cobre a filmagem) pode ter textura, grão e vinheta próprios, porque ali não há gravação por baixo; eles nascem e morrem com a cena.
- **Conferir sempre:** `node "<EditClau>/limpeza.js" "<pasta>"` antes de entregar a montagem, ao fim de cada rodada (o `quadros.js … depois` já roda e mostra o resultado) e antes da versão final. Item ✗ = corrija antes de dizer que terminou, **ou** reconheça que uma exceção se aplica (estilo, demanda ou pedido do editor) e marque `data-limpeza="ok: motivo"`, com o motivo na `resposta`. Nunca deixe o ✗ pendente nem tire uma textura que o estilo pede só para o conferidor ficar verde.

## Cópia leve só para revisar; exportação sempre do arquivo sem conversão (27/10/2026)

Para a prévia ficar rápida, a montagem e a revisão podem usar cópias leves convertidas (ex.: HLG→SDR, 30 fps), sempre numa pasta `previa` (ex.: `assets/previa/fala_01.mp4`) com o puro numa pasta `cortes` ao lado e o **mesmo nome** (`assets/cortes/fala_01.mp4`). "Exportar faixas" usa o puro sozinho (o `exportar.js` troca `previa` → `cortes` e avisa no LEIA-ME da entrega se não achar). O MP4 final aprovado também sai dos puros: troque os caminhos para `cortes` só para esse render e volte para `previa` depois.

## Corte de fala (27/10/2026)

Em todo vídeo com fala:

- remova todo silêncio maior que 0,2 s (sobra no máximo 0,2 s em cada pausa). É o padrão para Reels e vídeo rápido; em depoimento, institucional, aula e documentário o padrão é em dois níveis, 0,15–0,25 s dentro da ideia e 0,3–0,5 s na troca de ideia (`regras/decupagem.md`, passo 4); o estilo ou o editor mudam (diga na `resposta` o tamanho usado). Nunca corte "silêncio" entre sílabas da mesma palavra (fechamento de p, t, k, b, d, g);
- remova o "é…" de hesitação (vício de linguagem); o "é" que é verbo da frase fica;
- o áudio começa exatamente na primeira palavra (fade curto, ≈15 ms), sem resto da palavra anterior;
- nada de tela preta, nem 1 quadro, a não ser que seja necessário: confira com `ffmpeg … -vf blackdetect` depois do render (em HyperFrames, deixe o plano de baixo durar 1 quadro a mais que o seguinte);
- a transição entre falas entra logo que a fala acaba, sem respiro morto antes;
- não corte o fim das palavras na emenda (o fim é fraco no medidor de energia): transcreva o áudio da prévia e, se a palavra mudar (ex.: "2035" virou "2030"), trate como corte.

## Efeitos sonoros audíveis, nunca escondidos (28/10/2026)

Todos os vídeos, montagem e exportação: comece em `data-volume` 0,8–1,0; efeito discreto por natureza (clique, whoosh leve, pop) vai a 1,0 e, se o próprio arquivo for fraco, normalize uma cópia em `assets/audio/` (pico ≈ −6 dBFS, `ffmpeg … -af loudnorm` ou ganho) em vez de deixá-lo inaudível. Alvo: o pico de cada SFX fica de 3 a 8 dB abaixo do pico da voz naquele trecho, nunca mais de 10 dB abaixo (0,35–0,4 já se mostrou baixo demais). Para conferir, ponha **S** só nos Efeitos sonoros na timeline da revisão e diga na resposta que a pessoa precisa ouvir.

## Cortar silêncios do bruto antes de montar (30/10/2026)

A tela Montagem tem a etapa **Cortar silêncios** (opcional): o EditClau mede o bruto com `silencedetect` do ffmpeg (`cortes.js`, sem IA), aplica a regra "corte de fala" (pausa maior que 0,2 s fica com 0,2 s) e gera o clipe limpo em `assets/cortes/`, no mesmo codec, espaço de cor, fps e resolução do bruto (HLG continua HLG; conferido com `ffprobe` ao gerar). O bruto nunca é alterado. Junto saem `<nome>.cortes.json` (mapa dos tempos) e `<nome>.transcript.json` (transcrição remapeada, se o bruto tinha `*.transcript.json`). Tudo fica registrado em `silencios` no `MONTAGEM.json`.

Ao montar com `silencios` preenchido:

- use o clipe limpo (`saida`) como corte de filmagem e **não corte pausas de novo**; legendas saem da transcrição remapeada (`transcricao`);
- palavras com `emCorte: true` caem num corte (o horário da transcrição é folgado): confira o áudio nessa emenda, porque o fim fraco da palavra pode ter sido comido; se a palavra mudou, trate como corte;
- a cópia leve de revisão, se precisar, vai em `assets/previa/` com o mesmo nome;
- o "é…" de hesitação continua sendo tirado por você (precisa de contexto): a ferramenta só corta silêncio.

Num projeto já montado não se aplica corte de silêncio automático: o `index.html` tem tempos escritos à mão no GSAP e nas legendas, e deslocá-los por código não é seguro.

**Fades de áudio nas emendas (30/10/2026):** a etapa pode pôr um fade de saída antes de cada corte e um de entrada depois (padrão 15 ms, ligado; a duração vale para todos e cada emenda pode ter a sua ou ficar sem). Fica gravado no `.cortes.json` do clipe limpo (`fadeIn`/`fadeOut` em cada trecho mantido e `fadeMs` em cada corte aplicado). O clipe limpo já sai com os fades no áudio: não aplique outro fade nas emendas.

**Ritmo × silêncios (30/10/2026):** a etapa *Ritmo de corte* define a estrutura (duração por plano, B-roll, punch-in); as pausas da fala saem só na etapa *Cortar silêncios*. Com clipe limpo em `silencios`, o ritmo escolhido vale sobre ele (takes já sem pausas): conte os planos a partir do clipe limpo e não corte pausa de novo para chegar no ritmo.

**Um clipe limpo por bruto (30/10/2026):** aplicar cortes de novo num bruto SUBSTITUI o clipe limpo atual (mesmo nome, e as versões antigas deste bruto são apagadas), para não acumular `-2`, `-3`. A etapa alerta quando os cortes tiram mais de 25% do vídeo (mais de 50% = alerta forte; o normal é 5–20%) ou quando mais de 10% das palavras da transcrição caem dentro de cortes (o normal é ~5%): quase sempre é limiar alto demais cortando fala. Ao montar, desconfie de um clipe limpo com esses sinais.

**Cópia leve automática e hesitações (30/10/2026):** ao aplicar os cortes, a etapa *Cortar silêncios* também gera a cópia leve em `assets/previa/` com o mesmo nome do clipe limpo (H.264 yuv420p, 30 fps constante, até 1280 px, keyframe a cada 1 s; HLG/PQ vira SDR bt709 por tonemap). O puro em `assets/cortes/` nunca é convertido. **Exceção por escolha do editor (06/11/2026):** na etapa há a caixa "manter a cor original (HLG) na cópia leve" (desligada por padrão, para quem revisa em monitor HDR). Marcada, a cópia leve de um bruto HLG/PQ **não** passa por tonemap: reduz resolução e fps e leva as mesmas etiquetas de cor do bruto (`previaInfo.manterCor: true`). Ao reutilizar essa cópia leve, **não converta nem regere em SDR** sem o editor pedir; se a prévia parecer lavada, avise que dá para gerar de novo convertendo. O item em `silencios` traz `previa` (caminho) e `previaInfo`: se existir, use-a na prévia e não gere outra. Há botão "Gerar cópia leve" para clipes feitos antes. Na análise, a ferramenta também *propõe* hesitações: palavra "é…/hum" comprida na transcrição ou som sem palavra (respiração, "éééé"), em laranja e sempre desmarcadas; o editor marca o que quer cortar. O "é" verbo da frase não é candidato.

## Sem storyboard (09/11/2026)

O storyboard (quadros a 1 fps para aprovar) foi **removido** do EditClau: não rode `storyboard.js`, não gere `STORYBOARD.json` nem `storyboard/sN/`. Terminou de montar: grave `status: "montada"` e `montada: <ISO>` no `MONTAGEM.json`; o editor revisa **ao vivo** direto da montagem, sem aprovar quadros e sem render. Se a pasta de um projeto antigo ainda tiver `STORYBOARD.json` ou `storyboard/`, ignore. A versão com storyboard está guardada em `backups/com-storyboard-20261109/` (para reutilizar, ver `LEIA-ME-BACKUP.txt` lá).

## Tipo de vídeo na Montagem (04/11/2026)

**Tipo de vídeo** (`briefing.tipo` no `MONTAGEM.json`). **Desde 04/12/2026 a escolha saiu do Briefing** (pedido do editor: pouca influência); só projetos antigos ainda trazem o campo, e o trilho de animação grava `animacao`. Quando houver: `falado`, `animacao`, `tutorial`, `produto` ou `institucional`. Vazio = decida pelo material.

- `animacao`: sem fala nem pessoa filmada. Não corte silêncio, não use layouts com ✂ (recorte); o ritmo vem do motion e da trilha, não de cortes de takes. Todas as regras de faixas (`data-faixa`), áudio separado e SFX audível continuam.
- `tutorial`: narração + gravação de tela. A regra de corte de fala vale na voz; sem recortes de pessoa; destaque cliques, zooms e textos guia.
- `falado`: vale tudo de "Corte de fala".
- `produto`: planos curtos do produto, b-roll e texto na tela; silêncio só se houver fala.
- `institucional`: tom sóbrio, poucas transições; se o cliente tem kit, o kit manda em cores e fontes.
- O tipo orienta, não substitui o que o editor escolheu nas etapas: escolha explícita do editor vence.

## Trilho de animação (04/12/2026)

O projeto escolhe o **trilho** ao nascer e **não muda depois** (*Tipo de vídeo* no + Novo projeto, na mini-caixa *Começar* de uma pasta, em Transformar em projeto e no Importar pasta): **Com gravação** (o caminho de sempre) ou **Animação (sem bruto)**. Fica em `briefing.trilho` (`"animacao"`; vazio = gravação). Projeto antigo com `briefing.tipo: "animacao"` e sem trilho conta como animação. Na animação, `tipo` também é gravado como `animacao` (a regra do item acima continua valendo).

- **Etapas da animação (07/12/2026):** **Roteiro** → **Voz e tempo** → **Visual e cenas** → Estilo (ajustes: Ritmo e movimento, Texto na tela, Transições, Cenas e efeitos, Cores e fontes) → Trilha e efeitos → Fechamento → Resumo → Andamento. **Não há Decupagem**: não recorte cenas, não corte silêncio, não procure brutos.
- **Arquivos que entram** (`animacao.arquivos`, caminhos no PC): copie para `assets/` sem mexer no original e use no vídeo. `briefing.material`, se houver, é só observação sobre eles.
- **Voz e tempo** e **Visual e cenas** (`animacao` no `MONTAGEM.json`): `subtipo` (`motion`, `desenho`, `ia`), `tempo` (`locucao` com `locucaoArquivo`, `locucao-ia`, `trilha`, `texto`), `visual` (lista: `svg`, `icones`, `texto`, `graficos`, `fotos`, `ia`, `marca`), `elementos` e `cenas` (ideia de cenas do editor, uma por linha: siga a ordem). Vazio = decida pelo roteiro.
- **O roteiro manda.** Sem filmagem, é ele que diz o que aparece; a locução ou a trilha dão os tempos (o corte de cena cai na frase ou na batida, nunca no meio de uma palavra). Sem roteiro nenhum, proponha um curto antes de montar.
- `subtipo: "desenho"` = siga `regras/desenho-animado.md` (skill `desenhista`), com as paradas dela. `subtipo: "ia"` = imagens e clipes gerados no board de Design (`regras/ia.md`, `regras/ia-video.md`, `regras/ia-externa.md`: custo antes de gerar e plano B sem gerador). `motion` = banco visual e blocos do HyperFrames (`hyperframes-registry`).
- `tempo: "locucao-ia"`: a voz gerada é um `<audio data-faixa="voz">` próprio, como a gravada.
- **Gravação limpa não se aplica:** marque a raiz do `index.html` com `data-trilho="animacao"`. O `limpeza.js` lê isso (ou o `MONTAGEM.json`) e trata o projeto como motion puro, mesmo com clipes `<video>` de IA (só os avisos de HUD valem). Textura, grão e vinheta são escolha de estilo. Faixas (`data-faixa`), som separado, SFX audível, texto dentro da tela e nada de tela preta continuam valendo.
- Do **Andamento** em diante é igual à gravação: revisão ao vivo, `quadros.js`, `REVISAO.json`, prévia e exportação (faixa vazia, como a de filmagem, não se exporta).

**Sem plano de cenas (08/11/2026):** o antigo "Mapa de motion" / plano de cenas (`mapa.linhas` para o editor aprovar antes de montar) **saiu do fluxo**. Caminho único: Resumo → **Enviar ao Claude** → etapa **Andamento**, que mostra o passo atual (Montagem, Revisão) e um botão só; confere o `MONTAGEM.json` a cada 3 s. Para o Claude: monte direto (não grave nem espere `mapa`; se existir um `mapa` antigo no arquivo, ignore). Ao terminar, grave `status: "montada"` e `montada: <ISO>`. Não rode o `previa.js` nem renderize: o editor revisa ao vivo e renderiza o MP4 quando for aprovar ou exportar.

## Decupagem (09/11/2026)

Na Montagem, **Decupagem** é uma etapa opcional com duas tarefas: recortar cenas e cortar silêncios (Limpar voz saiu em 26/11/2026). Dá para pedir só uma delas (atalhos *Só cenas* / *Só silêncios*) ou pular a etapa (`decupagem.pulada: true` no `MONTAGEM.json`: monte direto dos brutos).

**Decupagem é um pedido ao Claude (09/11/2026):** o editor marca os vídeos e as tarefas e o Claude faz tudo seguindo `regras/decupagem.md` (pedido em `pedidoDecupagem`). Não há ferramenta à mão na Montagem: as etapas *Cortar silêncios (à mão)* e *Limpar voz (à mão)* saíram em 26/11/2026 (pedido do editor). Silêncios e voz são feitos só pelo Claude, na Decupagem.

**Cenas** (`cenas.js`; rotas `/api/montagem/cenas`): cada cena é um arquivo em `assets/cenas/<bruto>-cena-NN[-nome].mp4`, registrado em `cenas[]` (`origem` = bruto, `ini`/`fim` no bruto, `kf`, `entrada`, `dur`, `modo`, `motivo`, `previa`, `transcricao`).

- Sem recodificar: mesmo codec, cor, fps, resolução e o áudio do bruto. A cópia começa no keyframe anterior, então o arquivo começa `entrada` s **antes** do ponto marcado: o trecho escolhido vai de `entrada` até `entrada + (fim − ini)` dentro da cena. (O modo `exato`, ProRes 422 HQ, existe na rota mas não na tela.)
- A cópia leve da cena fica em `assets/previa/` com o mesmo nome, e a transcrição do bruto, se existir, sai recortada em `<cena>.transcript.json` (tempos da cena).
- `decupagem.origem` (`cenas`, o padrão, ou `brutos`) decide o que as ferramentas seguintes e a montagem usam. Com `cenas`, a cena entra **no lugar** do bruto de onde saiu (brutos sem cenas continuam inteiros); nunca use a cena e o bruto dela ao mesmo tempo. Silêncios cortados numa cena geram `assets/cortes/<cena>-limpo.mp4` (com `origem` = arquivo da cena): esse clipe substitui a cena.
- `decupagem.origem = "material"`: o vídeo é o arquivo que voltou de outro programa (`material[]`, em `assets/material/`): monte sobre ele e não use brutos nem cenas (detalhe em `regras/decupagem.md`, seção Material de outro programa).
- Ao montar: a ordem das cenas é a do roteiro (vários brutos possíveis); use o arquivo atual de cada cena (o clipe sem silêncios, se houver) e a regra do puro × cópia leve continua igual.

**Upscale** (fora do EditClau, no CapCut): *Exportar para upscale* põe o arquivo atual de cada cena em `Decupagem/Para upscale/`; o editor salva o resultado em `Decupagem/Upscale/` com o **mesmo nome**; *Conferir upscale* liga cada arquivo à cena só se a duração (±0,15 s) e o fps baterem, e grava em `decupagem.upscale` (chave = o arquivo da cena ou do clipe limpo). A revisão continua com a cópia leve; a **exportação de faixas e o vídeo final saem do upscale** (o `exportar.js` faz isso sozinho em `fontePura`). Upscale recusado (fps ou duração diferente) não entra: avise o editor.

## Estilo completo (10/11/2026)

**Um estilo só (04/12/2026, pedido do editor):** o **Estilo** voltou a ser **etapa principal** (depois da Decupagem, ou de Voz e visual na animação) e saiu do Briefing. Ritmo, Legendas/Texto na tela, Transições, Layouts/Cenas e efeitos e Cores e fontes ficam no grupo recolhido **Ajustes do estilo (opcional)**. Regra para montar: o estilo manda no vídeo inteiro; item escolhido num ajuste é **exceção pontual** daquela parte (adapte-o ao estilo, não é um segundo estilo). Estilo vazio = escolha você **um** estilo do banco (de preferência Motion) que combine com o briefing e a marca, siga-o no vídeo todo e diga qual escolheu. Nunca monte juntando fichas de estilos diferentes sem um estilo que as una. Receitas antigas (fichas soltas) entram como ajustes.

O Estilo grava em `etapas.estilo`:

- **um estilo do banco** (`itens[0].code`, código `MS` do motor Motion): leia a ficha em `fichas/motion-estilos.md` da skill `banco-visual` e **assista o vídeo dela** (campo `video` do item no `catalogo.js`, em `novos/`; folha de contato com `scripts/folha-contato.sh` e quadros extras nos momentos-chave);
- ou **uma referência completa de Vídeo espelhada no Motion** (`itens[0].code` `R` + número, `motor: "motion"`, às vezes `referencia: true`): o editor marcou a referência com "+ Também em Motion" no banco; ela continua em Vídeo › Referências. Leia a linha dela em `REFS` do `catalogo.js` (e `referencias.md`), assista o vídeo inteiro (`id`/`arquivo`, ou `novos/ref_….mp4`; folha de contato em `previews/R….jpg`) e as fichas citadas em `fichas`, e siga o jeito do vídeo todo como um estilo completo;
- ou **uma ficha de Vídeo** como referência do vídeo inteiro (`itens[0].code` L/C/T/E/P/G…, `itens[0].motor: "video"`): leia a ficha no arquivo da categoria, veja a prévia e a referência dela (`refs`, folha de contato) e estenda o jeito dela a todas as camadas, preenchendo o que a ficha não diz com o `fichas/acabamento.md`;
- ou **as referências do próprio editor** (07/12/2026, `referencias`: `[{ tipo, ref, pegar, obs, principal }]`, aba *Minhas referências*; link ou arquivo, valem só neste projeto e **não entram no banco**): assista cada uma (link: skill `assistir-video`) e analise no **nível 2 (Estilo)** da skill `analista-de-referencia`, com os mesmos tópicos da ficha (paleta, tipografia, movimento, ritmo, transições, legendas, layouts, takes, áudio, estrutura). `pegar` diz o que sai de cada uma (`tudo` ou `ritmo`, `texto`, `transicoes`, `cores`, `movimento`, `som`). Sem item do banco, a `principal` manda e as outras completam; **com item do banco, ele manda** e cada referência entra só no que está em `pegar`. Link que não abrir: avise e siga com as outras. Projeto antigo pode ter `avulso.arquivo` (um vídeo só): vale como a principal;
- `modo: "claude"`: escolha você um estilo do motor Motion que combine com o briefing e diga qual; `modo: "pular"` ou nada escolhido: o vídeo é montado por partes, como antes.

Com estilo, o **vídeo todo** segue o estilo. Prioridade: o que o editor escolheu numa etapa (itens) **substitui** o estilo naquela parte; etapas sem itens ou em `modo: "claude"` seguem o estilo; `pular` não usa. O `obs` do item (ou da referência) diz o que seguir ou deixar de fora ("só o ritmo e as transições"). Os limites do banco de Vídeo (1 gancho, 1 legenda, 2–3 transições) não valem dentro de um estilo: ele define o próprio conjunto.

**Peças prontas:** se existir `pecas/<código>/` no banco visual para o estilo escolhido, leia o `LEIAME.md` de lá, copie a pasta (menos `amostra.mp4`) para `assets/pecas/` do projeto e **use as peças** (título, legenda, transições…); crie só o que faltar. O projeto fica com a cópia dele, então mudar o estilo depois não altera vídeos antigos.

O estilo pode ser de vídeo só de motion e locução, de motion com takes gravados ou misto (campo **Tipo** da ficha): adapte ao material do projeto (se o estilo é com takes e o projeto só tem locução, a parte de takes vira cena de motion no mesmo jeito, e vice-versa). Copie **o jeito**, nunca o conteúdo: textos, logos, imagens e trechos do vídeo de referência não entram no vídeo. Todas as regras de faixas (`data-faixa`), cor da filmagem, áudio separado e SFX audível continuam valendo.

## Encerramento pronto (13/11/2026)

Na etapa **Fechamento / CTA** o editor pode incluir um **encerramento pronto**: um vídeo de encerramento já editado de uma empresa (de cada empresa cliente), vindo do **banco de encerramentos** do EditClau (pastas por empresa, no `banco-encerramentos.json` do PC) ou de um arquivo avulso do computador. **Não é referência de estilo:** o arquivo entra no fim do vídeo **como está**. Nunca recrie, refaça logo ou texto dele, nem mexa na cor.

Fica em `etapas.fechamento.encerramento` e só vale com `etapas.fechamento.modo: "escolher"`:

`{ caminho, nome, empresa, titulo, formato, w, h, duracao, alpha, audio, entrada, obs }`

- **Arquivo:** copie o arquivo de `caminho` byte a byte para `assets/encerramento/` (sem recodificar; o original fica onde está). Se o `caminho` não existir mais, diga ao editor e não invente outro.
- **Posição:** no **fim** do vídeo, depois do último plano e dos CTAn que o editor tenha escolhido junto. A `duracao` do encerramento **soma** ao tempo total do vídeo (ajuste a duração da composição).
- **`entrada`:** `"corte"` = corte seco; `"transicao"` = transição curta (até 0,3 s), a mesma família das transições escolhidas para o vídeo. O `obs` do editor vale ("sem trilha por cima", "entra depois do botão").
- **`alpha: false` (mp4 fechado, tela cheia):** um `<video>` próprio, `data-faixa="graficos"`. Se `audio: true`, deixe o `<video>` mudo e extraia o som para um `<audio>` próprio (`assets/encerramento/…-som.wav`, `id="som-encerramento"`, `data-faixa="trilha"`: o exportador reconhece "encerramento" e põe na faixa *Som da abertura e do encerramento*). A trilha de fundo do vídeo não toca por cima do som do encerramento, a não ser que o `obs` peça.
- **`alpha` é transparência de verdade:** o EditClau amostra o canal alfa (30%, 60% e 90% do vídeo). Muitos .mov (QuickTime Animation, `qtrle` argb) têm canal alfa mas o fundo é opaco (ex.: "Fundo Branco"): esses vêm com `alpha: false` e são **tela cheia**, como o mp4 fechado; para a prévia no HTML, faça uma cópia leve H.264 em `assets/previa/` e use o original no render. Só `alpha: true` entra por cima.
- **`alpha: true` (.mov com fundo transparente):** ele entra **por cima** do último plano, que continua por baixo durante o tempo do encerramento (não corte para preto). O navegador não toca ProRes com alfa: para a prévia ao vivo, faça uma cópia leve **WebM VP9 com alfa** (`yuva420p`) em `assets/previa/` (como os cortes) e use o original no render/exportação. Se não conseguir, avise o editor.
- **`formato` diferente do vídeo** (`w`/`h` não batem com o formato do briefing): não estique nem corte a imagem. Monte o resto, avise o editor e proponha o que fazer (outra versão do mesmo encerramento, se o banco tiver, ou fundo da paleta em volta).
- Vale a regra de sempre: sem mexer na cor, faixas separadas, nada de mix pronto como único áudio.

- **Ofício e autorrevisão (21/11/2026):** monte seguindo a skill `editor-base` (corte, ritmo, áudio, texto, layout, estrutura por formato) junto com o banco visual e a skill pessoal do editor. Ao terminar, antes de dizer que está pronta, rode `node "<EditClau>/qualidade.js" "<pasta>"` e a autorrevisão de `editor-base/qualidade.md` (e a lista própria da skill pessoal, se houver) sobre os quadros reais e escreva na resposta o que conferiu e o que só dá para ouvir. Corrija o que falhar antes de entregar.
**Origem de cada corte (09/12/2026):** ao cortar um trecho de um bruto para `assets/cortes/`, marque no `<video>` de onde ele veio: `data-bruto="<arquivo original, relativo à pasta do projeto>"` e `data-bruto-ini="<s em que o corte começa no original>"`. A prévia não muda; na entrega do Premiere o plano aponta para o original inteiro, e o editor consegue estender o corte. Foto que virou vídeo parado: gere com folga (10 s), porque ela não tem original em vídeo.
- Projeto cuja pasta se chama `EditClau` (subpasta, 10/12/2026): as gravações e os arquivos do editor ficam na pasta de cima (`../`). Só leia de lá; os cortes vão para `assets/`.

**Sempre 1080 (19/12/2026, pedido do editor):** o vídeo é 1080 no lado menor (1080×1920, 1920×1080, 1080×1080), mesmo com bruto em 4K. Nunca crie composição maior. O bruto fica intacto (serve de folga para zoom); quem reduz é a cópia da prévia e o MP4 final.
