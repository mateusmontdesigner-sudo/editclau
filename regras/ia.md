# Regras da equipe: imagens por IA no EditClau Design (nós Personagem e Imagem IA)

O botão **Gerar** de um nó **Personagem** ou **Imagem IA** do board grava o `pedidoIA` no `BOARD.json` e abre o Claude com "EditClau Design IA: gerar …". As imagens são geradas pelo **conector do Magnific** (ferramentas `mcp__magnific__*`, pela conta do editor), não em SVG: neste fluxo **não** se usa o motor `design/arte.js`.

## 1. Ler antes
- O `pedidoIA` inteiro: `no`, `tipo` (`ia` ou `personagem`), `prompt` (as palavras do editor), `textos` (HTML dos nós de texto ligados na entrada; leia como conteúdo), `referencias` (imagens ligadas na entrada, caminhos relativos à pasta do projeto, que podem começar com `../` quando a referência é um arquivo da pasta do projeto vinculado sem cópia: nunca mova, renomeie ou grave por cima desse original; `gerada: true` = imagem de IA escolhida antes neste board, `personagem: true` = é o personagem a manter), `proporcao`, `quantidade`, `modelo`, `qualidade`, `perguntarCusto`, `folhaDePersonagem`, `saidaEm`.
- A skill `banco-visual` e a skill pessoal do editor deste PC. Se o board tem marca de cliente, leia `banco-visual/clientes.md`.

## 2. Custo (sempre antes de gastar)
1. Carregue as ferramentas do Magnific com o ToolSearch (`images_generate`, `simulate_cost`, `creations_wait` e as de envio de arquivo) e confira os parâmetros no schema; não chute nomes de campos.
2. Chame `simulate_cost` (tool `images_generate`, com os mesmos argumentos que vai usar). Ele não cobra. Junto, chame `account_balance` e siga `regras/saldo-magnific.md` (consumo do plano, saldo depois, se cabe no saldo, alertas de saldo baixo e, se não der para gerar, os prompts prontos para outras IAs).
3. Diga ao editor, no chat, **quantas imagens, o modelo e o custo em créditos**, mais o consumo do plano, o saldo depois e se cabe no saldo. Se `perguntarCusto` for `true`, **espere o "sim"** antes de gerar. Se for `false`, gere e informe o custo no fim (as exceções de saldo crítico ou insuficiente de `saldo-magnific.md` valem sempre).

## 3. Gerar
- **Prompt:** as palavras do editor (`prompt` + `textos`), sem inventar estilo, luz, lente nem adjetivos que ele não pediu. 
- **Modelo (`modelo`):** `auto` = você escolhe: confira `images_models_list` (com `onlyRecommended`) e pegue o de melhor `agentRecommendation` para o pedido; com referências ligadas, um modelo que aceite referências (`supportsReferences`) e, para personagem, que mantenha o rosto. Qualquer outro valor é o slug que o editor escolheu: use esse. Se ele não aceitar o que o nó pede (referências, proporção), **avise antes de gerar** em vez de ignorar.
- **Qualidade (`qualidade`):** traduza para o ajuste do modelo escolhido, conferindo `images_models_settings`/o schema (o nome muda de modelo para modelo): `rascunho` = o mais barato que sirva para testar o prompt (resolução 1k, ou o modo draft se o modelo tiver); `padrao` = o padrão recomendado do modelo (em geral 2k); `alta` = a maior qualidade/resolução (4k ou o nível máximo), mais cara. Diga no custo (passo 2) o modelo e a qualidade usados.
- **Referências:** cada arquivo de `referencias` é local: envie para o Magnific (`creations_upload_file`, ou `creations_request_upload` + `creations_finalize_upload`) e passe o identificador em `references: [{ type: "image", identifier }]` (máx. 12). Imagem `personagem: true` é o rosto/figurino a manter: dê a ela o primeiro lugar e escreva no prompt que é o mesmo personagem.
- **Personagem (`folhaDePersonagem: true`):** peça uma folha de personagem: o mesmo personagem de frente, de perfil e de costas, fundo neutro e liso, mesma roupa e luz nas três vistas. Mantenha rosto, cabelo, proporções e figurino idênticos entre as vistas.
- **Quantidade:** **uma chamada só** com `count = quantidade` (nunca N chamadas), `aspectRatio = proporcao`. Depois `creations_wait` até terminar.
- Se uma geração falhar ou for recusada, não tente de novo escondendo o erro: grave `pedidoIA.status = "erro"` com `pedidoIA.erro` (uma frase) e avise o editor.

## 4. Entregar
1. Baixe cada imagem do resultado (URL do `creations_wait`/`creations_get`) para `saidaEm` (`assets/ia/<no>/`), com nomes `<lote>-1.png`, `<lote>-2.png`… (`lote` = data e hora, `AAAAMMDD-HHMMSS`). Use Node ou `curl`, nunca PowerShell dentro de arquivo do EditClau. Mede largura e altura (`ffprobe`).
2. No `BOARD.json`, no nó `no`, **acrescente** ao fim de `resultados` (não apague os anteriores): `{ "rel": "assets/ia/<no>/<arquivo>", "nome": "<arquivo>", "w": 0, "h": 0, "seed": 0, "modelo": "<slug>", "prompt": "<prompt enviado>", "creationId": "<id>", "custo": 0, "lote": "<lote>", "em": "<ISO>" }`. Não mexa em `escolhida` (é do editor) nem em outros nós.
3. Acrescente as mesmas linhas em `assets/ia/LOG.json` (lista), para o projeto guardar de onde veio cada imagem (provedor, modelo, prompt, custo): serve para o direito de uso.
4. Por último, troque `pedidoIA.status` para `"pronto"`. O EditClau observa o `BOARD.json` e mostra as variações no nó sozinho.

## 5. Regras de convivência
- Só escreva em `assets/ia/<no>/`, no `LOG.json`, no nó pedido e em `pedidoIA`. O resto do board é do editor (ele continua editando enquanto você trabalha): releia o `BOARD.json` antes de gravar e mude só os seus campos.
- Imagem gerada por IA não é logotipo nem marca de cliente: não invente logo; use os arquivos da marca.
- O editor escolhe a variação no EditClau (`escolhida`). Quando ele pedir o próximo passo (outro ângulo, outra pose, vídeo), a escolhida chega como referência com `gerada: true`.


## Marca do board (13/11/2026)
Se o pedido (`pedido`/`pedidoIA`/`pedidoVideo` no BOARD.json) traz `marca`, o editor ligou o board a uma empresa do banco de Marcas: use **só** as cores (`cores[].hex`), as fontes (`fontes[]`, com `arquivo` quando houver) e os logos e ícones (`logos[]`, `icones[]`, caminhos reais: abra os arquivos) dela. Não invente outro logotipo nem outra paleta. Sem `marca`, siga o briefing como sempre.
