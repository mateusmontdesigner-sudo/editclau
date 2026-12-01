# Regras da equipe: vídeo por IA no EditClau Design (nó Vídeo IA)

O botão **Gerar** de um nó **Vídeo IA** do board grava o `pedidoVideo` no `BOARD.json` e abre o Claude com "EditClau Design IA: gerar vídeo de …". O clipe sai pelo **conector do Magnific** (ferramentas `mcp__magnific__*`, pela conta do editor), modelo **Seedance** (ByteDance) ou outro do catálogo de vídeo — **não** se usa o motor de SVG (`design/arte.js`) nem o fluxo de imagem (`regras/ia.md`) neste pedido.

## 1. Ler antes

- O `pedidoVideo` inteiro: `no`, `prompt` (as palavras do editor), `textos` (HTML dos nós de texto ligados na entrada; leia como conteúdo), `referencias` (imagens/vídeos ligados na entrada, caminhos relativos à pasta do projeto, que podem começar com `../` quando a referência é um arquivo da pasta do projeto vinculado sem cópia: nunca mova, renomeie ou grave por cima desse original; `gerada: true` = veio de um nó de Personagem/Imagem IA/Vídeo IA deste board, `personagem: true` = é o personagem a manter, `video: true` = a referência é um vídeo, não imagem: o clipe escolhido de outro Vídeo IA, com `gerada: true`, ou um vídeo do PC que o editor pôs num nó **Vídeo** do board, que vem com `duracao`, `w` e `h`), `duracao`, `proporcao`, `modelo`, `qualidade`, `comSom`, `perguntarCusto`, `saidaEm`.
- A skill `banco-visual` e a skill pessoal do editor deste PC. Se o board tem marca de cliente, leia `banco-visual/clientes.md`.

## 2. Escolher o modelo e o custo (sempre antes de gastar)

1. Carregue as ferramentas do Magnific com o ToolSearch (`video_generate`, `video_models_list`, `simulate_cost`, `creations_wait` e as de envio de arquivo) e confira os parâmetros no schema; não chute nomes de campos.
2. Chame `video_models_list` (pode usar `search` para focar, ex. "seedance"). Prefira o modelo com `agentRecommendation.tier: "sota"`, senão o de menor `rank`.
   - `modelo` (`alvo.cfg.modelo`) `"auto"` = você escolhe pelo pedido (duração, resolução, referências, áudio nativo, lipsync). Qualquer outro valor é o slug que o editor escolheu (ex. `bytedance-seedance-pro-2.5`): copie o slug **verbatim** do catálogo e use esse, mesmo que não seja o recomendado.
   - Confira se o modelo aceita a `proporcao`, a `duracao` e as `referencias` pedidas. Se não aceitar, ajuste para o valor permitido mais próximo e **avise o editor no chat** o que mudou, em vez de ignorar ou recusar.
3. Chame `simulate_cost` (tool `video_generate`, com os mesmos argumentos que vai usar). Ele não cobra. Junto, chame `account_balance` e siga `regras/saldo-magnific.md` (consumo do plano, saldo depois, se cabe no saldo, alertas de saldo baixo e, se não der para gerar, os prompts prontos para outras IAs).
4. Diga ao editor, no chat, **o modelo, a duração e o custo em créditos**, mais o consumo do plano, o saldo depois e se cabe no saldo. Se `perguntarCusto` for `true`, **espere o "sim"** antes de gerar. Se for `false`, gere e informe o custo no fim (as exceções de saldo crítico ou insuficiente de `saldo-magnific.md` valem sempre). Geração de vídeo demora (3 a 10 minutos): avise que vai levar um tempo.

## 3. Gerar

- **Prompt:** as palavras do editor (`prompt` + `textos`), sem inventar estilo, câmera, trilha nem adjetivos que ele não pediu.
- **Um vídeo por pedido:** chame `video_generate` **uma vez só** (o modelo de vídeo não aceita `count` como o de imagem) e espere com `creations_wait`. Se o editor quiser outra variação, ele clica "Gerar mais" de novo — não gere vários nesta mesma chamada.
- **Referências:** cada arquivo de `referencias` é local: envie para o Magnific (`creations_upload_file`, ou `creations_request_upload` + `creations_finalize_upload`) e passe o identificador em `references: [{ type, url: identifier }]`. A referência com `personagem: true` usa `type: "character"`; com `video: true`, `type: "video"`; as demais (imagem comum), `type: "image"`. Respeite o `limit` de cada tipo no catálogo do modelo escolhido. Vídeo de referência mais longo (ou maior) do que o modelo aceita: avise o editor e só recorte/reduza com o ok dele (cópia em `referencias/<nó>/`, nunca por cima do original). Os nós **Vídeo** só valem para o Vídeo IA: o pedido de imagem (`pedidoIA`) deixa esses vídeos de fora.
- **Duração e proporção:** `duration = duracao`, `aspectRatio = proporcao` (na lista de valores do modelo — ver passo 2). Se o pedido tiver `duracaoDe` (o editor escolheu "igual a uma referência"), a `duracao` já é a desse vídeo ligado, arredondada; ela também pode ser um valor livre (1 a 60 s). Se o modelo não aceitar, use o valor permitido mais próximo e avise.
- **Qualidade → resolução:** traduza `qualidade` para o parâmetro `resolution` do modelo (confira as `resolutions` do catálogo): `rascunho` = a mais barata/baixa que o modelo tiver (ex. `480p` ou `Draft`); `padrao` = a recomendada (em geral `720p` ou `1080p`); `alta` = a maior que o modelo aceitar (`1080p` ou `4K`), mais cara.
- **Som:** se o modelo tiver `soundEffects.allowed`, passe `withSoundEffects = comSom`. Não invente trilha nem efeito que o editor não descreveu no prompt — o modelo compõe o áudio dele mesmo a partir do prompt e das referências de áudio, se houver.
- Se a geração falhar ou for recusada, não tente de novo escondendo o erro: grave `pedidoVideo.status = "erro"` com `pedidoVideo.erro` (uma frase) e avise o editor.

## 4. Entregar

1. Baixe o vídeo do resultado (URL do `creations_wait`/`creations_get`) para `saidaEm` (`assets/video/<no>/`), com o nome `<lote>.mp4` (`lote` = data e hora, `AAAAMMDD-HHMMSS`). Use Node ou `curl`, nunca PowerShell dentro de arquivo do EditClau. Meça largura, altura e duração (`ffprobe`).
2. No `BOARD.json`, no nó `no`, **acrescente** ao fim de `resultados` (não apague os anteriores): `{ "rel": "assets/video/<no>/<arquivo>", "nome": "<arquivo>", "w": 0, "h": 0, "duracao": 0, "modelo": "<slug>", "prompt": "<prompt enviado>", "creationId": "<id>", "custo": 0, "lote": "<lote>", "em": "<ISO>" }`. Não mexa em `escolhida` (é do editor) nem em outros nós.
3. Acrescente a mesma linha em `assets/video/LOG.json` (lista), para o projeto guardar de onde veio o clipe (provedor, modelo, prompt, custo): serve para o direito de uso.
4. Por último, troque `pedidoVideo.status` para `"pronto"`. O EditClau observa o `BOARD.json` e mostra o clipe no nó sozinho.

## 5. Regras de convivência

- Só escreva em `assets/video/<no>/`, no `LOG.json`, no nó pedido e em `pedidoVideo`. O resto do board é do editor (ele continua editando enquanto você trabalha): releia o `BOARD.json` antes de gravar e mude só os seus campos.
- Vídeo gerado por IA não é logotipo nem marca de cliente: não invente logo; use os arquivos da marca.
- O editor escolhe o clipe no EditClau (`escolhida`). Quando ele pedir o próximo passo (outra pose, outro ângulo, continuar a cena), a escolhida chega como referência com `gerada: true` e `video: true`.
- Este fluxo é só do EditClau Design (board). Para levar o clipe escolhido a um projeto HyperFrames (vídeo editado por frame), o editor copia o arquivo para `assets/cortes/` daquele projeto — isso é um passo manual dele, fora deste pedido.


## Marca do board (13/11/2026)
Se o pedido (`pedido`/`pedidoIA`/`pedidoVideo` no BOARD.json) traz `marca`, o editor ligou o board a uma empresa do banco de Marcas: use **só** as cores (`cores[].hex`), as fontes (`fontes[]`, com `arquivo` quando houver) e os logos e ícones (`logos[]`, `icones[]`, caminhos reais: abra os arquivos) dela. Não invente outro logotipo nem outra paleta. Sem `marca`, siga o briefing como sempre.
