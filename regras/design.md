# Regras da equipe: pedido de arte do EditClau Design

O nó de saída do board (aba **Design**) grava o `pedido` no `BOARD.json` e abre o Claude com "EditClau Design: gerar …". A arte é feita **em código (SVG) e renderizada pelo motor do EditClau** (`design/arte.js`, Chrome headless). Não use Figma, HyperFrames nem gerador de imagem para montar a peça. Gerador de imagem só entra para uma foto que falte (e vai para `assets/` antes). Imagens por IA pedidas pelo editor num nó **Personagem** ou **Imagem IA** do board seguem `regras/ia.md` (gerador de IA ligado no Claude), não este arquivo.

## 1. Ler antes
- O `pedido` inteiro: `no`, `referencias` (imagens; `rabiscada` = recado do editor por cima, nunca entra na arte; `gerada: true` = arte sua anterior, use como base), `textos` (HTML dos nós de texto, leia como conteúdo), `largura`/`altura` (de cada imagem), `quantidade`, `extensao`, `saidaEm`, `slidesEm`.
- A skill `editor-base` (o ofício da equipe: `layout.md` para margens, hierarquia, tipografia e carrossel; `qualidade.md` para a autorrevisão antes de entregar), a skill `banco-visual` (acabamento da equipe e `clientes.md`) e a skill pessoal do editor deste PC.
- **Estilo salvo (08/12/2026):** `pedido.estilos` traz os estilos de arte que o editor citou num nó de texto (código AD01… ou nome entre aspas). Leia o `estilo.md` da `pasta` e parta do `modelo`, pela seção "Usar um estilo salvo" do `arte.md` da skill `analista-de-referencia`. `faltando: true`: o código não existe; avise antes de montar.
- **Sem estilo citado, com imagem de referência de estilo:** faça antes a leitura de **nível 2** do modo Arte (as 10 camadas e as 3 que fazem o estilo) e monte a partir dela. Não vale para logo, foto que entra na peça, arte `gerada: true` nem pedido só de `ajustes`.
- Se a peça tem marca (cliente ou projeto com IDV): procure na pasta do projeto e nas referências logos, paleta e assets em SVG. Use os **paths originais** (logo e elementos colados no SVG com `transform`). Não redesenhe nem invente logo; se faltar, avise.

## 2. Montar
- Fonte da arte: `slidesEm` → `arte.svg` (um arquivo só). Ponto de partida: copie `design/modelo-carrossel.svg` do EditClau.
- **Canvas contínuo:** os N slides lado a lado num SVG só, com `viewBox="0 0 N×L A"`, em que L e A são a largura e a altura do slide na base 1080 (ex.: 4:5 → 1080×1350). Cada slide é um `<g transform="translate(i×L 0)">` com coordenadas locais. Formas que atravessam a divisa entre um slide e o próximo (a ponta de um shape, uma onda, um asset grande) ficam na camada de fundo, em coordenadas globais. Isso é o que dá a continuidade do carrossel. Peça única: N = 1.
- Desenhe na base 1080. O motor escala o vetor para 2K/4K sozinho (`--largura`/`--altura`).
- **Camadas:** `#fundo` dentro de `<defs>` (cor, luzes, grid, formas que cruzam divisas, foto principal), desenhado com `<use>`, depois os slides, depois o acabamento (sombreado das bordas, linha contínua, granulado).
- **Acabamento padrão** (receitas prontas no modelo):
  - **Vidro fosco nos cards transparentes:** `clipPath` no formato do card + `<use xlink:href="#fundo">` com `feGaussianBlur` (≈16) + um véu escuro da paleta a ≈40% por trás do texto. Cada card tem o próprio filtro, com `filterUnits="userSpaceOnUse"` na área do card.
  - **Sombra projetada:** suave (≈20% de opacidade), com a região do filtro grande (`y="-80%" height="300%"`) para o degradê não ser cortado (sombra "marcada").
  - **Granulado:** `feTurbulence` a ≈10% de opacidade.
  - **Foto recortada dentro de um shape:** `mask` com o shape desfocado (≈7 px) para descolar a borda, e a área acima do shape liberada se a cabeça "sai" da forma.
  - Texto branco legível sobre fundo movimentado: escureça o fundo do card, não clareie o texto.
- Fotos: caminho relativo à pasta do `arte.svg` (`xlink:href="../../assets/foto.png"`) ou embutidas em base64. Recorte de pessoa: rembg ou PNG já recortado das referências.
- Fontes: `font-family` do Google Fonts carrega sozinho (ex.: Sora). Fontes locais: `--fontes <pasta>` (o nome do arquivo vira a família; o `banco-visual/assets/fonts/` tem algumas).
- Toda palavra que alguém precisa ler ≥ 32 px na base 1080 (≈ 11 pt no celular, o mínimo da Apple; corpo confortável ≈ 47 px); 28 px só para o que ninguém precisa ler (crédito, @ pequeno). Pesos Light/Thin só em tamanho grande. Uma cor de destaque por peça.

## 3. Renderizar
```bash
node "<EditClau>/design/arte.js" "<projeto>/<slidesEm>/arte.svg" --saida "<projeto>/<saidaEm>" --slides <quantidade> --largura <largura> --altura <altura> --ext <extensao> --completo
```
- Sai `1.<ext>`, `2.<ext>`, … na ordem dos slots, e o `completo.png` ao lado do `arte.svg` (o canvas inteiro, só para conferir; fica fora da pasta dos slots). `--ext svg` grava um SVG vetorial por slide.
- **Abra e confira cada imagem** (e o `completo.png`): texto cortado ou ilegível, continuidade nas divisas, sombra cortada, elemento por cima de texto. Corrija o `arte.svg` e renderize de novo até ficar limpo.
- Precisa de Chrome ou Edge instalado (ou `EDITCLAU_CHROME` com o caminho) e de `ffmpeg` para jpg/webp/tiff/gif. Quem roda o `arte.js` é o Claude pelo terminal, nunca o `server.js` (antivírus: ver `codigo.md`).

- **Oficina do designer (09/12/2026):** PSD ou AI do editor como material, entrega em PSD com camadas e efeito de pixel ou forma vetorial difícil vão pelo `oficina.js` (`regras/oficina.md`). O SVG continua sendo a arte; o resultado da oficina entra nele como imagem ou path.

## 4. Entregar
- Exatamente `quantidade` imagens em `saidaEm`. Depois troque `pedido.status` para `"pronto"` no `BOARD.json`: o EditClau preenche os slots sozinho.
- **Conferência profunda nos ajustes (20/12/2026):** a imagem de antes é o `atual` do `pedido.ajustes` (sem ele, copie a saída atual para uma pasta temporária antes de renderizar); depois do render, meça com `node "<EditClau>/design/medir.js" <antes> --rec <depois> --saida <pasta temporária>` (com `--caixa` no bloco da nota e `--par` para contraste) e olhe o `testes.jpg` no que a nota pede: posição, tamanho, cor, alinhamento, margem, contraste. Compare também o resto da peça para ver se nada mais mudou. Só dê o ajuste como feito com a diferença provada. Pergunte só quando a nota for ambígua.
- **Caderno de erros (20/12/2026):** antes de montar ou ajustar, leia `erros.md` da skill pessoal do editor (linhas do Designer). Erro seu (leitura, medida ou execução, não gosto) entra lá, como em `regras/revisao.md`.
- Ajuste pedido depois (nota no board, rabisco, texto novo): edite o mesmo `arte.svg` e renderize de novo. Não recomece do zero.
- Rabisco na própria saída (saída única ou slot): vem em `pedido.ajustes` (`slot`, `atual`, `rabiscada`). Abra a `rabiscada`, ajuste só aquele slot no mesmo `arte.svg` e não desenhe o rabisco na arte. Quando a imagem nova chega, o EditClau apaga sozinho o rabisco daquela saída (só o feito antes do pedido); não mexa em `rabisco` no `BOARD.json`.
- Gosto novo que o editor demonstrar vai para "Lições novas" da skill pessoal dele; estilo aprovado pode virar um estilo salvo em *Banco visual › Design* (ofereça; modo Arte, nível 3).


## Marca do board (13/11/2026)
Se o pedido (`pedido`/`pedidoIA`/`pedidoVideo` no BOARD.json) traz `marca`, o editor ligou o board a uma empresa do banco de Marcas: use **só** as cores (`cores[].hex`), as fontes (`fontes[]`, com `arquivo` quando houver) e os logos e ícones (`logos[]`, `icones[]`, caminhos reais: abra os arquivos) dela. Não invente outro logotipo nem outra paleta. Sem `marca`, siga o briefing como sempre.
