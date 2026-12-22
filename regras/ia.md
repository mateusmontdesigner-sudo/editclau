# Regras da equipe: imagens por IA no EditClau Design (nós Personagem e Imagem IA)

O botão **Gerar** de um nó **Personagem** ou **Imagem IA** do board grava o `pedidoIA` no `BOARD.json` e abre o Claude com "EditClau Design IA: gerar …". As imagens são geradas pelo **gerador de imagens por IA que o editor ligou no Claude** (conector, MCP ou plugin, pela conta dele), não em SVG: neste fluxo **não** se usa o motor `design/arte.js`. O EditClau não depende de um serviço específico.

## 1. Ler antes
- O `pedidoIA` inteiro: `no`, `tipo` (`ia` ou `personagem`), `prompt` (as palavras do editor), `textos` (HTML dos nós de texto ligados na entrada; leia como conteúdo), `referencias` (imagens ligadas na entrada, caminhos relativos à pasta do projeto, que podem começar com `../` quando a referência é um arquivo da pasta do projeto vinculado sem cópia: nunca mova, renomeie ou grave por cima desse original; `gerada: true` = imagem de IA escolhida antes neste board, `personagem: true` = é o personagem a manter), `proporcao`, `quantidade`, `modelo`, `qualidade`, `perguntarCusto`, `folhaDePersonagem`, `saidaEm`.
- A skill `banco-visual` e a skill pessoal do editor deste PC. Se o board tem marca de cliente, leia `banco-visual/clientes.md`.

## 2. Gerador e custo (sempre antes de gastar)
1. **Ache o gerador.** Veja se existe na pasta `pessoal/` do EditClau um arquivo do gerador do editor (um `.md` com o nome do serviço): ele diz quais ferramentas carregar, como simular o custo e medir o saldo, e **vale junto com este arquivo**. Sem esse arquivo, procure as ferramentas de geração de imagem que você tiver neste PC (no Claude, pela ToolSearch) e confira os parâmetros na descrição delas; não chute nomes de campos. Não tem nenhuma: siga `regras/ia-externa.md`.
2. **Sem nenhum gerador ligado:** não invente nem use serviço que o editor não ligou. Grave `pedidoIA.status = "erro"` com `pedidoIA.erro = "Sem gerador de IA ligado"`, avise numa linha e entregue os prompts prontos para outras IAs (`regras/ia-externa.md`).
3. **Custo.** Se o gerador cobra, calcule o custo antes (a simulação não cobra) e, se houver saldo para consultar, siga o arquivo do gerador (consumo do plano, saldo depois, se cabe, alertas de saldo baixo e, se não der, o plano B de `ia-externa.md`).
4. Diga ao editor, no chat, **quantas imagens, o modelo e o custo** (e o saldo, quando o gerador informa). Se `perguntarCusto` for `true`, **espere o "sim"** antes de gerar. Se for `false`, gere e informe o custo no fim (saldo crítico ou insuficiente, quando o gerador informa, exigem o "sim" sempre).

## 3. Gerar
- **Prompt:** as palavras do editor (`prompt` + `textos`), sem inventar estilo, luz, lente nem adjetivos que ele não pediu. 
- **Modelo (`modelo`):** `auto` = você escolhe o mais adequado do catálogo do gerador para o pedido; com referências ligadas, um modelo que aceite referências e, para personagem, que mantenha o rosto. Se o editor tiver escolhido um modelo específico (boards antigos), use esse. Se o modelo não aceitar o que o nó pede (referências, proporção), **avise antes de gerar** em vez de ignorar.
- **Qualidade (`qualidade`):** traduza para o ajuste do modelo escolhido (o nome muda de modelo para modelo): `rascunho` = o mais barato que sirva para testar o prompt (resolução baixa, ou o modo draft se houver); `padrao` = o padrão recomendado do modelo (em geral 2k); `alta` = a maior qualidade/resolução, mais cara. Diga no custo o modelo e a qualidade usados.
- **Referências:** cada arquivo de `referencias` é local: envie ao gerador do jeito que ele pede (upload, identificador, caminho). Imagem `personagem: true` é o rosto/figurino a manter: dê a ela o primeiro lugar e escreva no prompt que é o mesmo personagem.
- **Personagem (`folhaDePersonagem: true`):** peça uma folha de personagem: o mesmo personagem de frente, de perfil e de costas, fundo neutro e liso, mesma roupa e luz nas três vistas. Mantenha rosto, cabelo, proporções e figurino idênticos entre as vistas.
- **Quantidade:** **uma chamada só** com `quantidade` variações e `proporcao`, se o gerador permitir (nunca N chamadas sem necessidade); espere terminar antes de seguir.
- Se uma geração falhar ou for recusada, não tente de novo escondendo o erro: grave `pedidoIA.status = "erro"` com `pedidoIA.erro` (uma frase) e avise o editor.

## 4. Entregar
1. Baixe cada imagem do resultado (a URL ou o arquivo que o gerador devolver) para `saidaEm` (`assets/ia/<no>/`), com nomes `<lote>-1.png`, `<lote>-2.png`… (`lote` = data e hora, `AAAAMMDD-HHMMSS`). Use Node ou `curl`, nunca PowerShell dentro de arquivo do EditClau. Mede largura e altura (`ffprobe`).
2. No `BOARD.json`, no nó `no`, **acrescente** ao fim de `resultados` (não apague os anteriores): `{ "rel": "assets/ia/<no>/<arquivo>", "nome": "<arquivo>", "w": 0, "h": 0, "seed": 0, "modelo": "<slug>", "prompt": "<prompt enviado>", "creationId": "<id>", "custo": 0, "lote": "<lote>", "em": "<ISO>" }`. Não mexa em `escolhida` (é do editor) nem em outros nós.
3. Acrescente as mesmas linhas em `assets/ia/LOG.json` (lista), para o projeto guardar de onde veio cada imagem (provedor, modelo, prompt, custo): serve para o direito de uso.
4. Por último, troque `pedidoIA.status` para `"pronto"`. O EditClau observa o `BOARD.json` e mostra as variações no nó sozinho.

## 5. Regras de convivência
- Só escreva em `assets/ia/<no>/`, no `LOG.json`, no nó pedido e em `pedidoIA`. O resto do board é do editor (ele continua editando enquanto você trabalha): releia o `BOARD.json` antes de gravar e mude só os seus campos.
- Imagem gerada por IA não é logotipo nem marca de cliente: não invente logo; use os arquivos da marca.
- O editor escolhe a variação no EditClau (`escolhida`). Quando ele pedir o próximo passo (outro ângulo, outra pose, vídeo), a escolhida chega como referência com `gerada: true`.


## Marca do board (13/11/2026)
Se o pedido (`pedido`/`pedidoIA`/`pedidoVideo` no BOARD.json) traz `marca`, o editor ligou o board a uma empresa do banco de Marcas: use **só** as cores (`cores[].hex`), as fontes (`fontes[]`, com `arquivo` quando houver) e os logos e ícones (`logos[]`, `icones[]`, caminhos reais: abra os arquivos) dela. Não invente outro logotipo nem outra paleta. Sem `marca`, siga o briefing como sempre.
