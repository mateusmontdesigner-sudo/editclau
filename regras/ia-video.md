# Regras da equipe: vídeo por IA no EditClau Design (nó Vídeo IA)

O botão **Gerar** de um nó **Vídeo IA** do board grava o `pedidoVideo` no `BOARD.json` e abre o Claude com "EditClau Design IA: gerar vídeo de …". O clipe sai pelo **gerador de vídeo por IA que o editor ligou no Claude** (conector, MCP ou plugin, pela conta dele) — **não** se usa o motor de SVG (`design/arte.js`) nem o fluxo de imagem (`regras/ia.md`) neste pedido. O EditClau não depende de um serviço específico.

## 1. Ler antes

- O `pedidoVideo` inteiro: `no`, `prompt` (as palavras do editor), `textos` (HTML dos nós de texto ligados na entrada; leia como conteúdo), `referencias` (imagens/vídeos ligados na entrada, caminhos relativos à pasta do projeto, que podem começar com `../` quando a referência é um arquivo da pasta do projeto vinculado sem cópia: nunca mova, renomeie ou grave por cima desse original; `gerada: true` = veio de um nó de Personagem/Imagem IA/Vídeo IA deste board, `personagem: true` = é o personagem a manter, `video: true` = a referência é um vídeo, não imagem: o clipe escolhido de outro Vídeo IA, com `gerada: true`, ou um vídeo do PC que o editor pôs num nó **Vídeo** do board, que vem com `duracao`, `w` e `h`), `duracao`, `proporcao`, `modelo`, `qualidade`, `comSom`, `perguntarCusto`, `saidaEm`.
- A skill `banco-visual` e a skill pessoal do editor deste PC. Se o board tem marca de cliente, leia `banco-visual/clientes.md`.

## 2. Gerador, modelo e custo (sempre antes de gastar)

1. **Ache o gerador.** Veja se existe na pasta `pessoal/` do EditClau um arquivo do gerador do editor (um `.md` com o nome do serviço): ele diz quais ferramentas carregar, como listar modelos, simular o custo e medir o saldo, e **vale junto com este arquivo**. Sem esse arquivo, procure as ferramentas de geração de vídeo que você tiver neste PC (no Claude, pela ToolSearch) e confira os parâmetros na descrição delas; não chute nomes de campos. Não tem nenhuma: siga `regras/ia-externa.md`.
2. **Sem nenhum gerador ligado:** não invente nem use serviço que o editor não ligou. Grave `pedidoVideo.status = "erro"` com `pedidoVideo.erro = "Sem gerador de IA ligado"`, avise numa linha e entregue os prompts prontos para outras IAs (`regras/ia-externa.md`).
3. **Modelo.** `modelo` (`alvo.cfg.modelo`) `"auto"` = você escolhe o mais adequado do catálogo do gerador (duração, resolução, referências, áudio nativo, lipsync), preferindo o recomendado. Qualquer outro valor (boards antigos) é o modelo que o editor escolheu: use esse. Confira se o modelo aceita a `proporcao`, a `duracao` e as `referencias` pedidas. Se não aceitar, ajuste para o valor permitido mais próximo e **avise o editor no chat** o que mudou.
4. **Custo.** Se o gerador cobra, calcule o custo antes (a simulação não cobra) e, se houver saldo para consultar, siga o arquivo do gerador (consumo do plano, saldo depois, se cabe, alertas de saldo baixo e, se não der, o plano B de `ia-externa.md`).
5. Diga ao editor, no chat, **o modelo, a duração e o custo** (e o saldo, quando o gerador informa). Se `perguntarCusto` for `true`, **espere o "sim"** antes de gerar. Se for `false`, gere e informe o custo no fim (saldo crítico ou insuficiente, quando o gerador informa, exigem o "sim" sempre). Geração de vídeo demora (3 a 10 minutos): avise que vai levar um tempo.

## 3. Gerar

- **Prompt:** as palavras do editor (`prompt` + `textos`), sem inventar estilo, câmera, trilha nem adjetivos que ele não pediu.
- **Um vídeo por pedido:** gere **um só** (o modelo de vídeo não aceita várias variações como o de imagem) e espere terminar. Se o editor quiser outra variação, ele clica "Gerar mais" de novo — não gere vários nesta mesma chamada.
- **Referências:** cada arquivo de `referencias` é local: envie ao gerador do jeito que ele pede (upload, identificador, caminho). A referência com `personagem: true` entra como personagem; com `video: true`, como vídeo; as demais (imagem comum), como imagem. Respeite o limite de cada tipo do modelo escolhido. Vídeo de referência mais longo (ou maior) do que o modelo aceita: avise o editor e só recorte/reduza com o ok dele (cópia em `referencias/<nó>/`, nunca por cima do original). Os nós **Vídeo** só valem para o Vídeo IA: o pedido de imagem (`pedidoIA`) deixa esses vídeos de fora.
- **Duração e proporção:** duração = `duracao`, proporção = `proporcao` (dentro do que o modelo aceita — ver passo 3). Se o pedido tiver `duracaoDe` (o editor escolheu "igual a uma referência"), a `duracao` já é a desse vídeo ligado, arredondada; ela também pode ser um valor livre (1 a 60 s). Se o modelo não aceitar, use o valor permitido mais próximo e avise.
- **Qualidade → resolução:** traduza `qualidade` para a resolução do modelo: `rascunho` = a mais barata/baixa que o modelo tiver (ex. `480p` ou `Draft`); `padrao` = a recomendada (em geral `720p` ou `1080p`); `alta` = a maior que o modelo aceitar (`1080p` ou `4K`), mais cara.
- **Som:** se o modelo gerar áudio, use `comSom`. Não invente trilha nem efeito que o editor não descreveu no prompt — o modelo compõe o áudio dele mesmo a partir do prompt e das referências de áudio, se houver.
- Se a geração falhar ou for recusada, não tente de novo escondendo o erro: grave `pedidoVideo.status = "erro"` com `pedidoVideo.erro` (uma frase) e avise o editor.

## 4. Entregar

1. Baixe o vídeo do resultado (a URL ou o arquivo que o gerador devolver) para `saidaEm` (`assets/video/<no>/`), com o nome `<lote>.mp4` (`lote` = data e hora, `AAAAMMDD-HHMMSS`). Use Node ou `curl`, nunca PowerShell dentro de arquivo do EditClau. Meça largura, altura e duração (`ffprobe`).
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
