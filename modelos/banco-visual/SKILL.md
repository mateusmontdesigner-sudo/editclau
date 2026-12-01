---
name: banco-visual
description: Banco de estilos de edição do editor deste PC (legendas dinâmicas, tipografia cinética, layouts, transições, efeitos, b-roll, paletas). Consultar ANTES de definir a estética ou animar qualquer vídeo em HyperFrames ou Remotion, quando o editor pedir "um estilo", "uma legenda", "um efeito", citar uma referência (R01…, E01…, L01…) ou mandar referências novas para cadastrar.
---

# Banco visual

Acervo de estilos do editor deste PC, extraído das referências que ele escolhe. **É do perfil dele**: vai junto no "Meu perfil" para os outros PCs dele e nunca no programa padrão do EditClau (GitHub/instalador). Guarda estilos e marcas de cliente (o gosto do editor fica na skill `editor-<nome>` dele). Serve para os dois motores (HyperFrames e Remotion): as fichas descrevem o estilo em números e comportamento; o código é escrito no motor do projeto.

**Este banco nasceu vazio** (editor novo): as fichas, as referências e as marcas aparecem conforme o editor cadastra (`adicionar-referencia.md`). Enquanto uma categoria estiver vazia, siga o ofício da skill `editor-base` e o gosto da skill pessoal do editor, e ofereça cadastrar a referência que ele mandar.

## Como usar

1. Leia só o arquivo da categoria que o pedido precisa (tabela abaixo). Não carregue tudo.
2. Proponha 2–3 fichas que combinem com o tom e o formato do vídeo, citando o código (ex.: "legenda **L01** + transição **T02**") e a referência de origem. O editor escolhe; não invente estética do zero quando houver ficha que sirva.
3. Ao implementar, respeite os números da ficha (fontes, tamanhos, tempos, cores). O que a ficha não especifica (curvas, cascata, motion blur, textura, som) segue a skill `editor-base` (e `fichas/acabamento.md`, se o editor criar um padrão de acabamento próprio).
4. Combinações: no máximo 1 gancho + 1 estilo de legenda + 1 de tipografia de destaque + 2–3 transições por vídeo.
5. Se o pedido for para um cliente com kit próprio, o kit do cliente manda nas cores e fontes; a ficha manda no comportamento.

## Três motores: Vídeo, Design e Motion

Cada ficha e cada CAT declaram `motor: "video"`, `motor: "design"` ou `motor: "motion"` no `catalogo.js`. Cada motor tem a sua aba, os seus códigos e a sua busca: nada de um motor aparece nos outros.

- **Vídeo**: HyperFrames/Remotion, códigos L/C/T/E/P/G. Reels, Shorts, vinhetas, aberturas.
- **Design** (artes estáticas): arte em código (SVG) renderizada pelo motor do EditClau (`design/arte.js`); método em `regras/design.md` do EditClau. Códigos PD/TD/TXD/ED/CD/KD. Posts, carrosséis, flyers, convites, feed.
- **Motion** (estilos completos): um vídeo inteiro de referência vira uma **ficha de estilo** (código `MS`, `fichas/motion-estilos.md`) que descreve o jeito dele em todas as camadas. Serve para a Montagem seguir o vídeo todo nesse estilo.

No EditClau, o Banco visual mostra "Vídeo | Design | Motion" e, dentro de cada, as abas das categorias desse motor.

## Categorias — Vídeo

| Arquivo | Conteúdo | Códigos |
| --- | --- | --- |
| `fichas/legendas.md` | Legendas dinâmicas e texto falado na tela (L50+ = Base, sem referência) | — |
| `fichas/layouts.md` | Cenas, fundos, mockups, telas divididas, cards (C50+ = Base) | — |
| `fichas/transicoes.md` | Transições e efeitos de corte (T50+ = Base) | — |
| `fichas/efeitos-pdf.md` | Efeitos (E50+ = Base) | — |
| `fichas/ganchos.md` | Ganchos: como abrir o vídeo nos primeiros ~3 s (G50+ = Base) | — |
| `fichas/ritmo-e-broll.md` | Ritmo de corte medido, uso de b-roll, CTA final | — |
| `fichas/paletas-e-fontes.md` | Paletas e pares tipográficos (P50+ = Base, neutras para cliente sem kit) | — |
| `clientes.md` + `marcas/` | Marcas dos clientes deste editor: `clientes.md` é o índice; as diretrizes de cada marca ficam em `marcas/<marca>.md` — ler o arquivo da marca sempre que o vídeo for dela | — |
| `referencias.md` | Catálogo das referências: o que é cada vídeo e onde está | — |
| `adicionar-referencia.md` | Como cadastrar referências novas | — |

Os arquivos de ficha são criados no primeiro cadastro de cada categoria. Ao abrir uma faixa de códigos nova, atualize a coluna "Códigos" acima.

## Categorias — Motion

| Arquivo | Conteúdo | Códigos |
| --- | --- | --- |
| `fichas/motion-estilos.md` | Estilos completos de motion (um vídeo inteiro de referência por ficha) | — |
| `fichas/motion-prompts.md` | Prompts de Motion (motion feito pelo Claude em código, com o resumo do prompt e a prévia) | — |

Como cadastrar um estilo: `adicionar-referencia.md`, seção "Estilo completo (Motion)". Como usar na montagem: etapa **Estilo completo** da Montagem do EditClau (`regras/montagem.md`).

## Categorias — Design

| Arquivo | Conteúdo | Códigos |
| --- | --- | --- |
| `fichas/design-paletas.md` | Paletas para arte estática (fundo, apoio, papel, destaque, acento) | — |
| `fichas/design-tipografia.md` | Tratamentos tipográficos | — |
| `fichas/design-texturas.md` | Fundos e acabamentos | — |
| `fichas/design-elementos.md` | Elementos decorativos SVG | — |
| `fichas/design-composicao.md` | Grids e esqueletos de layout | — |
| `fichas/design-kits.md` | Receitas prontas combinando paleta + textura + composição + tipografia + elementos | — |

Para pedir uma arte "no estilo de" um kit, basta citar o código ("aplicar KD01"). O Claude lê a ficha-kit, carrega as atômicas e aplica os números.

Previews: `previews/<ref>.jpg` (folha de contato de cada referência). Prévias em vídeo por ficha: `previews/clips/<código>.mp4` (3–5 s, 480 px, sem som), que o EditClau toca ao passar o mouse no card (feitas com `scripts/clipe-previa.sh`).

**Prévia real** (`previews/real/<código>.mp4`, `scripts/previa-real.sh`): o resultado feito pelo EditClau numa filmagem real e aprovado pelo editor. O card toca a real quando existe, senão a da referência; o detalhe mostra as duas lado a lado. Toda ficha nova ou refeita segue o método de escaneamento do EditClau (`regras/escanear-referencia.md`): medidas quadro a quadro em `medidas/<ref>.md`, prova numa filmagem real e as duas prévias.

## Regras que valem para tudo

- Todo vídeo segue o checklist de qualidade da skill `editor-base`; quando uma ficha traz números próprios, a ficha manda.
- Vertical 1080×1920 é o padrão (Reels). Texto entre y 168 e 1330; abaixo disso só decoração.
- Texto "atrás da pessoa" e efeitos marcados ✂ exigem recorte da pessoa (`recorte.js` do EditClau). Faça o recorte uma vez por vídeo e reaproveite.
- Toda palavra legível ≥ 28 px em 1080 de largura.
- Uma cor de destaque por vídeo, usada só em palavras que carregam sentido.

## Crescer o banco

Quando o editor mandar referência nova, siga `adicionar-referencia.md`: gerar folha de contato, medir cortes, escrever a ficha no arquivo da categoria, registrar em `referencias.md`, acrescentar no `catalogo.js` e atualizar a tabela de códigos acima. Quando um estilo for usado e aprovado num projeto, anote em "Usado em" na ficha.

**Apagar ficha:** sempre pelo EditClau (Excluir, ou a rota `DELETE /api/banco/ficha/<código>`): a ficha sai também de todo lugar que a cita, com cópia em `backups/`. Nunca apague só o bloco do `.md` à mão.

## Fichas Base (sem referência de estilo)

Elementos neutros para preencher lacunas: definem comportamento e números, nunca cor ou fonte (essas vêm do kit do cliente ou da paleta escolhida). Códigos 50–99 de cada categoria (L50+, C50+, T50+, E50+, P50+), no mesmo arquivo da categoria; na ficha, **Ref:** `Base` + origem (bloco do `hyperframes-registry` ou padrão clássico de edição); no `catalogo.js`, `refs: []`, `base: true` e `src` com a origem. Prefira as fichas autorais (com referência); use Base quando nenhuma servir ou quando o editor pedir.

## Referências novas pelo EditClau

O botão "+ Adicionar referência" do EditClau (http://localhost:4000/#/banco) grava em `novos/novos.json` desta pasta, com prints/vídeos em `novos/ref_*.ext`. Campos: `id`, `categoria`, `nome`, `onde` (link ou caminho local), `descricao` (o que chamou atenção: é o estilo a cadastrar), `tom`, `cores`, `recorte` (`true`/`false` ou `null`), `arquivos`, `trecho` (`{ini, fim}`, opcional), `previa`, `analisar`, `analise`, `status` (`pendente` | `cadastrado`), `criada`. Só a fonte (`onde` ou `arquivos`) e `descricao` são obrigatórios.

Ao receber "EditClau: cadastrar as referências pendentes do banco visual": para cada item `pendente`, siga `adicionar-referencia.md`, escreva a ficha e depois edite o item no JSON com `status: "cadastrado"`, `codigo` e `arquivo` (ficha).

## Montagem pelo EditClau

A aba **Montagem** do EditClau grava `MONTAGEM.json` na pasta do projeto: `briefing` e `etapas` (`ritmo`, `legenda`, `transicoes`, `layouts`, `cores`, `audio`, `fechamento`), cada uma com `modo` (`escolher` | `claude` | `pular`), `itens` e `obs`. Códigos dos itens: L/C/T/E/P = fichas deste banco; `RTn` = linha n da tabela de ritmo (`RITMO` em `catalogo.js`); `CTAn` = linha n da tabela de fechamento (`CTA`); `AUD` = arquivo de áudio (detalhes em `regras/montagem.md` do EditClau).

Ao receber "EditClau: montar o vídeo … conforme a montagem <pasta>\MONTAGEM.json": leia o arquivo e as fichas citadas; etapa `claude` ou sem itens, escolha você e diga o que escolheu; `pular`, não use. Siga `regras/montagem.md` do EditClau (gravação limpa, trilha como `<audio>` próprio, sem render da prévia inteira) e grave no `MONTAGEM.json` `status: "montada"` e a `resposta` de cada etapa.

## Fichas pedidas na revisão

Na revisão do EditClau, o botão "+ Banco" grava os códigos escolhidos no campo `fichas` da nota (`REVISAO.json`). Ao aplicar a rodada, leia a ficha de cada código e aplique com os números dela: transição (T), efeito (E) e layout (C) no frame da nota; gancho (G) na abertura; legenda (L) e paleta (P) no vídeo inteiro. Se a rodada fere as regras de combinação, aplique o possível e diga na `resposta` o que ficou de fora.

## Catálogo

O EditClau lê o catálogo de `catalogo.js` nesta pasta (`REFS`, `CATS`, `ITEMS`, `RITMO`, `CTA`, `BROLL`). Ao criar ou mudar fichas, atualize `catalogo.js` também: é ele que alimenta abas, busca, combinação e fichas em detalhe no EditClau.
