# Saldo do Magnific (antes e depois de toda geração paga)

Vale para todo gasto de créditos do Magnific, que no EditClau existe **só no Board de Nós** (aba Design): imagens (`regras/ia.md`) e vídeo (`regras/ia-video.md`). Fora do board (projetos de vídeo, Montagem, Decupagem, revisão), o EditClau não usa o Magnific (26/11/2026, pedido do editor). Regra de 19/11/2026, pedido do editor: além do custo, sempre dizer o **consumo do plano**, se o **saldo está acabando** e se o **pedido cabe no saldo**.

## 1. Antes de gerar

1. Carregue `account_balance` com o ToolSearch e chame junto com o `simulate_cost` (os dois não cobram). Para um lote (várias imagens, variações, vários clipes), some o custo de tudo.
2. Leia do `account_balance`:
   - `credits.available` (saldo), `credits.spent` e `credits.totalPlan` (consumo do plano), `credits.hasExtraCredits`;
   - `credits.scope`: se for o orçamento de um projeto ou de uma equipe, use `credits.assigned`/`credits.consumed` e diga que o saldo é esse orçamento;
   - `plan.isUnlimitedMode` e `plan.unlimitedAppliesHere`: só trate como ilimitado se **os dois** forem `true`. Se a conta tiver ilimitado mas `unlimitedAppliesHere` for `false`, diga que **por aqui a geração gasta créditos mesmo assim**.
3. Diga ao editor, no chat, numa mensagem curta:
   - **Custo:** o que vai gerar (quantidade, modelo, qualidade/duração) e o custo em créditos;
   - **Consumo do plano:** `spent` de `totalPlan` (% usado) e o saldo atual;
   - **Saldo depois:** saldo − custo;
   - **Cabe no saldo?** sim / não / só em parte.

   Exemplo: "Custo: 4 imagens no Flux 2k = 120 créditos. Plano Plus: 94.719 de 95.000 usados (99,7%), saldo 281. Depois desta geração sobram 161. Cabe no saldo, mas o plano está quase no fim."

## 2. Alertas de saldo

- **Não cabe** (custo > saldo, ou saldo zerado): **não gere**, mesmo com `perguntarCusto: false`. Diga quanto falta e dê as opções: gerar só o que cabe (diga quantos itens), baixar a qualidade/resolução/duração, outro modelo mais barato (com o custo simulado), o editor recarregar créditos, ou **gerar em outra IA com os prompts prontos** (seção 4). A escolha é do editor.
- **Crítico** (saldo depois < 5% do plano, ou não sobra para mais uma geração igual a esta): avise em destaque e **espere o "sim"** do editor, mesmo com `perguntarCusto: false`. Ofereça junto a opção de outra IA (seção 4), para guardar o saldo.
- **Baixo** (saldo depois < 15% do plano): avise junto com o custo ("o saldo do plano está acabando") e siga a regra normal do `perguntarCusto`.
- Se `account_balance` falhar, avise o editor numa linha que não deu para conferir o saldo e pergunte se segue só com o custo simulado.

## 3. Depois de gerar

Chame `account_balance` de novo e informe, junto com o resultado, o **custo real** (diferença do saldo antes/depois; se diferir do simulado, diga) e o **saldo que sobrou**, com o alerta de baixo/crítico se for o caso. Grave no `custo` do registro (`BOARD.json`, `MONTAGEM.json`, `LOG.json`) o custo real.

## 4. Plano B: prompts prontos para outras IAs

Quando o saldo não cobre o pedido (ou está crítico e o editor prefere guardar), **sugira sem esperar que ele peça**: entregar os prompts prontos para gerar em outra IA, com as IAs mais indicadas para essa demanda.

1. **Indique 2 ou 3 IAs** para o tipo de pedido, dizendo em uma linha por que cada uma serve e se tem uso grátis. Ponto de partida (confira se continua valendo antes de recomendar; serviços e planos mudam):

   | Demanda | Mais indicadas |
   |---|---|
   | Imagem realista, produto, cena | Google Gemini (Imagen/Nano Banana, tem uso grátis), ChatGPT (GPT Image), Midjourney (pago, melhor estética) |
   | Imagem com texto legível (placa, embalagem, cartaz) | Ideogram (tem uso grátis), ChatGPT (GPT Image) |
   | Personagem consistente com referência | Gemini (edição com imagem de referência), Midjourney (`--cref`/`--oref`), Leonardo (tem uso grátis) |
   | Vídeo a partir de texto ou imagem | Google Veo (pelo Gemini/Flow), Kling, Hailuo (MiniMax), Seedance pelo Dreamina/CapCut (mesmo motor do Seedance do Magnific), Runway |

   Prefira a que resolve melhor o pedido (realismo, texto na imagem, consistência do personagem, duração do vídeo, áudio nativo) e, entre parecidas, a que tem uso grátis.
2. **Escreva o prompt de cada IA indicada no formato dela**, completo e pronto para colar, com o que veio do pedido (descrição, estilo, `proporcao`, `qualidade`, `duracao`, quantidade de variações): no Midjourney, os parâmetros no fim (`--ar 9:16`, `--v`, `--cref`); nas outras, linguagem natural com a proporção e a duração escritas no texto; prompt negativo só onde a IA aceita. Escreva em inglês quando a IA rende melhor assim, mas mantenha em português os textos que devem aparecer na imagem. Diga quais imagens de referência do nó o editor deve anexar (com o caminho do arquivo).
3. **Mostre no chat** e grave também em `assets/ia/<no>/PROMPTS-externos.md` (vídeo: `assets/video/<no>/`), para o editor copiar depois.
4. **Quando o editor trouxer o arquivo gerado**, coloque na pasta do nó com nome de lote e registre como se fosse do Magnific (passo de entrega de `ia.md`/`ia-video.md`), com `"modelo": "<IA externa>"`, `"custo": 0`, sem `creationId`, e a mesma linha no `LOG.json` (direito de uso: anote a IA e o plano usado).
