# Prompts prontos para outras IAs (sem gerador ligado, sem saldo ou por escolha do editor)

Vale para os nós de **imagem por IA** e **vídeo por IA** do Board de Nós (`regras/ia.md` e `regras/ia-video.md`). O EditClau não depende de um serviço de IA específico: o Claude usa o gerador que o editor tiver ligado e, quando **não há nenhum**, quando o **saldo não cobre** o pedido, ou quando o editor **prefere guardar o saldo**, entrega os prompts prontos para ele gerar em outra IA. **Sugira sem esperar que o editor peça.**

## 1. Quando entrar neste plano B

- **Sem gerador ligado:** grave `pedidoIA.status` (ou `pedidoVideo.status`) = `"erro"` com `erro` = "Sem gerador de IA ligado" (assim o nó para de esperar e mostra o motivo), avise numa linha e siga o passo 2. Não invente gerador nem gaste serviço que o editor não ligou.
- **Saldo insuficiente ou crítico:** o arquivo do gerador dele em `pessoal/` diz como medir (custo, saldo). Se não cobre, ofereça este plano B junto com as outras opções (gerar só o que cabe, baixar qualidade, recarregar).

## 2. Entregar

1. **Indique 2 ou 3 IAs** para o tipo de pedido, dizendo em uma linha por que cada uma serve e se tem uso grátis. Ponto de partida (confira se continua valendo antes de recomendar; serviços e planos mudam):

   | Demanda | Mais indicadas |
   |---|---|
   | Imagem realista, produto, cena | Google Gemini (Imagen/Nano Banana, tem uso grátis), ChatGPT (GPT Image), Midjourney (pago, melhor estética) |
   | Imagem com texto legível (placa, embalagem, cartaz) | Ideogram (tem uso grátis), ChatGPT (GPT Image) |
   | Personagem consistente com referência | Gemini (edição com imagem de referência), Midjourney (`--cref`/`--oref`), Leonardo (tem uso grátis) |
   | Vídeo a partir de texto ou imagem | Google Veo (pelo Gemini/Flow), Kling, Hailuo (MiniMax), Seedance pelo Dreamina/CapCut, Runway |

   Prefira a que resolve melhor o pedido (realismo, texto na imagem, consistência do personagem, duração do vídeo, áudio nativo) e, entre parecidas, a que tem uso grátis.
2. **Escreva o prompt de cada IA indicada no formato dela**, completo e pronto para colar, com o que veio do pedido (descrição, estilo, `proporcao`, `qualidade`, `duracao`, quantidade de variações): no Midjourney, os parâmetros no fim (`--ar 9:16`, `--v`, `--cref`); nas outras, linguagem natural com a proporção e a duração escritas no texto; prompt negativo só onde a IA aceita. Escreva em inglês quando a IA rende melhor assim, mas mantenha em português os textos que devem aparecer na imagem. Diga quais imagens de referência do nó o editor deve anexar (com o caminho do arquivo).
3. **Mostre no chat** e grave também em `assets/ia/<no>/PROMPTS-externos.md` (vídeo: `assets/video/<no>/`), para o editor copiar depois.
4. **Quando o editor trouxer o arquivo gerado**, coloque na pasta do nó com nome de lote e registre como nos passos de entrega de `ia.md`/`ia-video.md`, com `"modelo": "<IA externa>"`, `"custo": 0`, sem `creationId`, e a mesma linha no `LOG.json` (direito de uso: anote a IA e o plano usado).
