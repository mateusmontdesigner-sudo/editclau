# Regras da equipe: desenho animado de história (pedido "EditClau Desenho: …")

Um desenho animado vertical de 60 a 90 s que conta uma história real (ou lenda) com personagens e cenários **desenhados em SVG por código**, câmera, legenda e som feitos no próprio HyperFrames. Sem banco de imagem e sem gerador de imagem ou vídeo: custo zero, 100% local. Quando o editor pedir "desenho animado", "animação de história", "Short/Reels de história" ou "EditClau Desenho: …", siga isto. É a skill **`desenhista`** (`ferramentas/desenhista/`, aparece em *Configuração › Skills e ferramentas*, com os estilos salvos). Leia antes a skill `desenhista`, a `hyperframes` e a `banco-visual`.

## Uso e estilo

- **Textura é do estilo:** textura de papel, grão, vinheta e contorno irregular valem (é exceção pedida pelo estilo; marque `data-limpeza="ok: estilo desenho"` na raiz, ver `montagem.md`). Se o desenho é para uma marca ou cliente: marca só uma vez, no fim, com identificação de publicidade na legenda do post, e o kit da marca manda em cores e fontes.
- **Estilos salvos:** antes da folha de design, veja os estilos aprovados em `banco-visual/skills/desenhista/estilos/` (como usar e como salvar um novo: skill `desenhista`). Se o pedido cita um estilo (nome ou código DS…), siga o `estilo.md` dele e parta do `modelo.html`; se há estilos e ninguém citou, pergunte na parada 1 se a história segue um deles.
- **Estilo:** o do guia é nanquim antigo (contorno preto grosso de espessura irregular, cor chapada, rosto anguloso, sombra longa, granulado de papel em camada fixa), mas é só o ponto de partida: o editor testa estilos novos o tempo todo. Se ele pedir outro (flat, aquarela, recorte de papel, neon…), o pedido vence; se houver ficha parecida no banco visual, parta dela.
- **Nunca** pessoa viva, nem personagem, traço reconhecível ou marca de série, filme, jogo ou canal existente. Figura histórica antiga pode. Elenco novo a cada história.

## As 5 paradas (espere o "sim" em cada uma; não adiante)

1. **Perguntas** (juntas, numa mensagem): qual a história (fato, lenda ou só tema; tema → 5 ideias com a virada e a fonte de cada uma); duração (60 s, ou cena teste de 10 s); só legenda ou narração; para qual página/nicho. Pule o que o pedido já respondeu.
2. **Roteiro:** busca na web para conferir nomes, datas e lugares, com **link de cada fonte**; fato sem fonte confiável sai e lenda é dita como lenda. Primeira linha **no presente, no momento mais estranho**, sem data nem contexto; depois quem seguimos, o que quer, o que dá errado, a virada, fechamento curto que "conversa" com a abertura (loop). **150 palavras para 60 s** (25 para 10 s), frases curtas com ação desenhável; com narração, marque pausas e os segundos de cada parágrafo. 3 opções de título (até 8 palavras). Quando o editor aprovar, salve em `Roteiro/Roteiro.md` (formato de `regras/roteiro.md`), sem mexer no `MONTAGEM.json`.
3. **Visual:** folha de design (`folha-de-design.html` na pasta do projeto): cada personagem de frente e de lado, 3 fundos, paleta travada de 8 cores em hex (6 base + 2 destaques; texto só com contraste ≥ 4,5:1), cada personagem como `<symbol>` SVG reutilizável com cabeça, braços e boca em grupos separados. Formas grandes e simples: confira reduzindo a janela à largura de um celular.
4. **Planos:** 18 a 22 planos de 2 a 4 s (3 a 5 na cena teste) somando a duração. Cada plano: número, linha do roteiro coberta, enquadramento (aberto, médio, close, close extremo nos olhos), câmera (aproximação lenta, panorâmica, parado) e **uma coisa se mexendo**. Começa em **close**, nunca em plano aberto. Grade de quadros parados numerada para aprovar.
5. **Vídeo:** monte o projeto HyperFrames (item abaixo), confira com os quadros (`quadros.js`) e diga o que conferiu. Só renderize o MP4 quando o editor pedir.

Faça a **cena teste de 10 s primeiro** quando o editor nunca viu o estilo: passa pelas 5 paradas em minutos e evita gastar uma boa história num traço errado.

## Montar em HyperFrames (diferente do guia original, que gravava a tela)

- Projeto novo: `POST /api/projects/novo` (nome, grupo, formato `9:16`) ou a pasta que o editor indicar; o esqueleto já tem `index.html`, `MONTAGEM.json` e `assets/`. Palco 1080×1920.
- **12 quadros por segundo "feito à mão":** o tempo do desenho vem da linha do tempo do GSAP, em degraus (`steps()` ou posições arredondadas a múltiplos de 1/12 s), sem `Math.random`, `Date.now` nem nada que dependa do relógio: o render tem de dar o mesmo quadro sempre (contrato do HyperFrames). Anime só posição, rotação, escala e opacidade; boca e olhos trocando de grupo a cada quadro.
- **Granulado de papel:** camada fixa por cima do palco, desenhada uma vez (filtro de ruído SVG), nunca recalculada por quadro. Não há filmagem por baixo: a textura é do estilo.
- **Legenda:** 2 a 4 palavras por vez, amarelo forte (#F4C543) com contorno preto de ~10 px, 72–84 px, centro a ~1250 px do topo (começo do terço de baixo, acima de onde a rede põe nome e legenda do post), `data-faixa="legenda"`. Marque os outros grupos (`fundos`, `graficos`, `efeitos`) como em `montagem.md` se o editor for finalizar fora.
- **Som:** o HyperFrames renderiza `<audio>` de arquivo, não Web Audio. Gere o tambor de cada corte com ffmpeg (senoide caindo de 150 Hz para 50 Hz em 0,15 s, volume baixo) em `assets/audio/`, um `<audio data-faixa="sfx">` por corte (ou um único WAV com todos os cortes, nos tempos dos planos) e audível (`montagem.md`, SFX). Narração e trilha: `data-faixa="voz"` / `"trilha"`, volumes em `data-volume`. **Música em Short com mais de 1 minuto: só da Biblioteca de áudio do YouTube** (Content ID bloqueia o vídeo no mundo todo).
- **Capa:** quadro em close com 2 a 4 palavras enormes, 9:16, rosto e texto no meio, longe das bordas; `ffmpeg -ss <t> -i video.mp4 -frames:v 1 capa.jpg` ou snapshot do HyperFrames.

## Outros formatos (receitas da equipe)

- **Papel pop-up** e **explicador em colagem:** receitas em `ferramentas/desenhista/estilo-papel-pop-up.md` e `explicador-colagem.md` (a skill `desenhista` as lista). Passam pelas mesmas paradas com o "sim" do editor e começam pela cena teste de 10 s.
- **Cenas que nascem uma da outra (plano único):** `ferramentas/motion/plano-unico.md`.

## Depois

- Fontes no fim da legenda do post; **uso de IA** marcado conforme a regra da plataforma (desenho que não parece real: "não"; música gerada por IA como foco: "sim").
- Em uso comercial, post pago leva identificação de publicidade logo no começo. O resto da parte "dinheiro" do guia original (buscar marcas, pitch com preço) não faz parte do EditClau: só se o editor pedir, como pesquisa à parte.
- Lição de estilo nova do editor (traço, ritmo, legenda) vai para a skill pessoal, nunca para este arquivo.
