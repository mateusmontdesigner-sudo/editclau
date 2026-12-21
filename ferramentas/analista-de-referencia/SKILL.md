---
name: analista-de-referencia
description: O analista de referências e de estilo do EditClau, a skill oficial para QUALQUER pedido de analisar uma referência ou um estilo, de vídeo ou de arte parada (post, carrossel, capa, thumbnail, cartaz, tela), não só do banco visual. Tem modo Vídeo e modo Arte, os dois em 3 níveis, escolhidos pelo pedido. Nível 1, Rápido (o padrão): assistir, resumir, tirar ideias. Nível 2, Estilo: inventário de cada elemento, leitura da cena (profundidade, luz, sombra, textura, câmera, vida) e o que copiar. Nível 3, Profundo: escaneamento quadro a quadro pelo escanear.js, ficha, prova numa filmagem real e recadastro. No modo Arte, o nível 3 mede pelo design/medir.js, recria em SVG e salva o estilo no banco de Design (AD01…). Use quando o editor pedir para "analisar", "ver", "assistir", "escanear", "estudar", "destrinchar", "copiar o estilo", "fazer igual", "cadastrar referência", "refazer ficha", "estilo completo", "EditClau Arte: …", "guarda esse estilo de arte" ou "anota no conhecimento de arte", ou quando citar um vídeo ou uma arte como referência para Motion, Design, montagem ou banco visual.
---

# Analista de referência — ferramenta da equipe do EditClau

Esta skill é instalada e atualizada pelo servidor do EditClau (cópia de `EditClau/ferramentas/analista-de-referencia/`). Não edite aqui: edite no EditClau, que ele recopia ao ligar.

É a porta de entrada de toda análise de referência e de estilo, para o banco visual, Motion, Design, uma montagem ou só para tirar ideias. Ela decide **quão fundo** ir e chama as ferramentas certas:

| Ferramenta | Para quê |
| --- | --- |
| skill `assistir-video` | baixar de um link, tirar quadros em folhas de contato e transcrever (grátis, local) |
| `cena.md` (nesta pasta) + `escanear.js cena` | ler a cena em 10 camadas: construção, profundidade, luz, sombra, matéria, detalhe, variação, lente e câmera, vida e som |
| `escanear.js` + `regras/escanear-referencia.md` | medir quadro a quadro e cadastrar a ficha (nível 3) |
| `rosto.js` / `rastreio.js` | câmera da referência: escala, deriva, giro (nível 3) |
| `recadastro.js` | mandar a prova para o editor aprovar (nível 3) |
| skill `banco-visual` | onde a ficha mora, e o lado mecânico do cadastro (`adicionar-referencia.md`) |

Nunca use serviço pago para assistir (`vidiq_*_watch*`, `video_analyze` de gerador de IA): só se as ferramentas locais falharem e o editor autorizar, sabendo o custo.

## 0. Escolher o modo

| Modo | Quando | Siga |
| --- | --- | --- |
| **Vídeo** | vídeo, reel, animação, GIF | as seções 1 a 6 deste arquivo |
| **Arte** | imagem parada: post, carrossel, capa, thumbnail, cartaz, banner, marca, tela, referência do Board de Nós | **`arte.md`** (nesta pasta), com `arte-conhecimento.md`; daqui vale só a escolha do nível |

Quadro de um vídeo estudado como composição (capa, card, tela final): modo Arte para o quadro. Pedido com os dois: um modo para cada, na mesma resposta.

## 1. Escolher o nível

| Nível | Quando (palavras do pedido) | Entrega | Custo |
| --- | --- | --- | --- |
| **1 · Rápido** (padrão) | "assiste", "vê esse vídeo", "resume", "tira ideias", "o que esse vídeo faz", "me inspira", link solto sem pedido | resumo, estrutura, gancho, ideias aproveitáveis e o estilo em linhas gerais | minutos, grátis |
| **2 · Estilo** | "analisa o estilo", "como eles fazem X", "quero algo parecido", "que efeito é esse", "destrincha", referência para Motion, Design ou uma montagem | nível 1 + inventário de cada elemento, ritmo de cortes, paleta, fontes candidatas, câmera, som e uma lista "como refazer no EditClau" | pouco |
| **3 · Profundo** | "escaneia", "cadastra (a referência)", "refaz a ficha", "estilo completo", "copia exatamente", "igual, quadro a quadro" | o método inteiro de `regras/escanear-referencia.md`: medidas, ficha, prova numa filmagem real, recadastro | alto |

- **Na dúvida, nível 1**, e no fim ofereça subir ("quer a análise de estilo?" / "quer que eu escaneie a fundo e cadastre?").
- **O nível 3 nunca dispara sozinho.** Só com pedido claro de escanear, cadastrar ou copiar exatamente. O nível 2 que achar algo digno do banco **sugere** o cadastro, não faz.
- O editor pode pedir o nível pelo número ("nível 2", "análise rápida", "escaneamento profundo"): isso manda.
- Diga na primeira linha da resposta qual nível usou e por quê, numa frase.
- Vários vídeos de uma vez: o mesmo nível para todos, e uma comparação no fim (o que se repete entre eles é o estilo; o que aparece num só é acaso).

## 2. Pegar o vídeo

- **Link:** rode a skill `assistir-video` (leia a `SKILL.md` dela; primeiro uso no PC: `--verificar`). Nível 1: `--quadros 36` serve. Nível 2: suba para `--quadros 72` ou mais em vídeo com muito movimento ou cortes rápidos.
- **Arquivo no PC** (o `assistir.py` só aceita link): trate o arquivo como dado e trabalhe numa pasta nova em `%TEMP%/analista-referencia/<nome>/`:
  - `node "<EditClau>/escanear.js" info "<arquivo>"` (resolução, taxa de quadros, duração);
  - quadros e folha de contato com o ffmpeg: `ffmpeg -i "<arquivo>" -vf "fps=<N/duração>,scale=480:-2" q%03d.jpg` e `-vf "fps=…,scale=320:-2,tile=3x3"` para as folhas;
  - fala: o mesmo faster-whisper (modelo `medium`) da `assistir-video`, pelo Python dela (o portátil em `%LOCALAPPDATA%/EditClau/ferramentas/python/python.exe`, quando existe).
- Nível 3 precisa do **original na melhor qualidade**, sem converter (fase 1 da regra). A cópia de 480 px das folhas não serve para medir.
- Nada disso vai para `renders/editclau/` nem para a pasta de um projeto de cliente.

## 3. Nível 1 · Rápido

Leia o `resumo.md` (ou a transcrição) e **todas** as folhas de contato. Entregue, curto:

1. **Do que se trata:** uma ou duas frases, mais formato, duração e plataforma.
2. **Estrutura:** gancho (o que acontece nos primeiros 1–3 s), desenvolvimento, fechamento ou CTA, com os tempos.
3. **Por que funciona:** 2 a 4 pontos (gancho, ritmo, promessa, prova, humor…).
4. **Estilo em linhas gerais:** legenda, cor, tipo de corte, motion e som, uma linha cada. Mais uma linha com as 2 ou 3 camadas da cena que mais carregam o visual (`cena.md`: luz, sombra, textura, profundidade…).
5. **Ideias para usar:** 3 a 5, concretas, ligadas ao que o editor faz.
6. **Para ir além:** uma linha oferecendo o nível 2 ou 3, se fizer sentido.

Marque o estilo como **"no olho, não medido"**.

## 4. Nível 2 · Estilo

Tudo do nível 1, mais:

1. **Inventário** (fase 2 da regra de escanear, sem medir): tabela de linha do tempo com cada elemento, ou seja, textos e legendas, gráficos, filmagem e câmera, transições, efeitos de imagem e som, com o tempo aproximado de entrada e saída.
2. **Leitura de cena:** leia `cena.md`, passe pelas 10 camadas (só as que existem no vídeo), rode `escanear.js cena` em 3 ou mais instantes e feche com as 3 camadas que fazem o estilo.
3. **Ritmo:** duração média dos planos e quantos cortes por 10 s. Conte nos quadros ou use `ffmpeg -vf "select='gt(scene,0.3)',showinfo"` para achar os cortes.
4. **Paleta:** 3 a 6 cores, com quanto cada uma ocupa (`escanear.js cena` já dá as duas coisas).
5. **Tipografia:** família provável, peso, caixa e 2–3 fontes candidatas do PC ou gratuitas.
6. **Motion:** como entra e sai (de onde, rápido ou lento, com ou sem ultrapassagem, rastro), descrito em palavras e com a curva GSAP provável (veja a skill `motion`).
7. **Som:** trilha (tipo, BPM aproximado), efeitos por evento, voz.
8. **Como refazer no EditClau:** passo a passo curto, começando pelas 3 camadas que fazem o estilo (fichas do banco visual que se parecem, `rosto.js`/`rastreio.js`/`recorte.js` se precisar, o que vai no HyperFrames).
9. **Marca de honestidade:** cada valor marcado como **medido** (quando você mediu de fato) ou **estimado**. Nada de número inventado com cara de medido.

Achou algo que merece ficha? Feche oferecendo o nível 3.

## 5. Nível 3 · Profundo

Leia e siga **inteira** a `regras/escanear-referencia.md` do EditClau (a fonte do método; esta skill não repete os passos). Em resumo, as 8 fases: material e escopo → inventário → medição quadro a quadro com o `escanear.js` → tipografia → ficha → prova numa filmagem real → verificação pelas tolerâncias → recadastro e aprovação do editor. Para a parte mecânica do banco (arquivos, catálogo, prévias), siga a skill `banco-visual` (`adicionar-referencia.md`).

- Avise o editor antes de começar: o nível 3 leva tempo e baixa uma filmagem de teste (de banco gratuito, com o sim dele).
- A leitura de cena (`cena.md`) entra nas fases 2, 3 e 7: inventário, medidas e comparação camada por camada com `--rec`.
- Cena gerada (3D, desenho, colagem) se prova numa **cena teste curta**, não numa filmagem.
- Copia-se **o jeito**, nunca o conteúdo da referência.
- Avise na hora qualquer trava: download que falha, render pendurado, antivírus.

## Caderno de erros e conferência na revisão (20/12/2026)

- Antes de começar, leia `erros.md` da skill pessoal do editor (linhas do Analista). Erro seu (leitura, medida ou execução) entra lá, além do gosto nas "Lições novas".
- A conferência quadro a quadro das **rodadas de revisão** segue `regras/revisao.md` (Conferência profunda): mede como no nível 3, mas **não** refaz ficha nem prova. Recriar é só do cadastro.

## 6. Depois

- Nível 1 e 2 são **resposta na conversa**, não geram arquivo no banco. Se o editor quiser guardar, ofereça cadastrar (nível 3) ou salvar as anotações onde ele indicar.
- Gosto novo que o editor disser durante a análise ("isso eu gosto", "isso nunca") vai para as "Lições novas" da skill pessoal dele, como em qualquer revisão.
