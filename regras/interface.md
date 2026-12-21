# Regras da equipe: padrão visual da interface do EditClau

Vale para **toda tela, botão, aviso ou ferramenta nova ou mexida** no EditClau. Antes de escrever qualquer HTML ou CSS de tela, leia este arquivo, siga o fluxo abaixo (propor antes de codar) e **monte com as peças prontas**. Estilo inventado na hora, "só para esta tela", é o que deixa a ferramenta genérica.

## Objetivo: um só jeito de ser, em todas as telas

O editor quer que **nenhuma tela, botão, aviso ou elemento pareça de outra ferramenta**: mesmas peças, mesmas cores, mesmo comportamento, textos no mesmo tom. A consistência vale mais que a novidade. Se uma tela nova parece "outro visual", ela está errada, mesmo que bonita.

## Como trabalhar: propor antes de codar

Vale para **tela nova, ferramenta nova ou mudança de layout, botão ou fluxo visual**. Ajuste pequeno (texto, margem, cor de uma etiqueta) não precisa.

1. **Releia as peças** (tabela abaixo) e a vitrine escondida: abra `http://localhost:4000/#/vitrine` (não há botão; é só para conferir).
2. **Proponha 2 ou 3 opções** ao editor, cada uma dizendo **em qual peça ou tela existente se baseia** ("blocos, como na importação do perfil"; "cartão de destaque com botão principal"). Mande uma **prévia visual** no chat (mockup com `show_widget`, usando as cores e a forma das peças; avise que é aproximação das cores do app).
3. **Espere a escolha.** Só então construa, com as peças. Não comece a codar visual sem o "sim".
4. Não existe peça que sirva? Diga isso na proposta, crie a peça nova no `app.css` (seção "Peças da interface") com nome genérico e **acrescente-a na vitrine** (`public/visual.js`) e na tabela abaixo na mesma mexida.
5. Cores e sombras só pelas variáveis (`--ink`, `--mute`, `--line`, `--c1`, `--panel`, `--grad`, `--mono`). Cada função tem **uma cor**: erro `--err`, pronto `--ok`, atenção `--warn`, destaque `--c1`, Claude trabalhando `--roxo`, favorito `--fav` (texto colorido: `--err-t`, `--ok-t`, `--warn-t`). Para texto branco em cima, escureça: `color-mix(in srgb, var(--err) 74%, #000)`. **Nunca** cor fixa: há vários temas. Só ficam fixas as cores que são informação (faixas da timeline, cor do projeto, rabisco, marca) e preto/branco em cima do vídeo.
   **Cantos: só três** (opção B do editor, 19/12/2026): `--rs` 4 px em detalhe (caixa de marcar, código, atalho), `--rm` 8 px em botão, campo e item, `--rg` 12 px em cartão, painel, menu e janela. Pílula (`999px`) só em etiqueta de estado e contador; círculo em bolinha e botão de tocar. Peça dentro de peça: canto de fora menos a folga. Nunca `border-radius` com número solto.
   **Nunca o ✓ nem o ✕/× genéricos (20/12/2026, pedido do editor):** em tela nenhuma vai o caractere ✓ ✔ ✕ ✖ ×, nem um "check" ou "x" desenhado à mão. Feito/ok é `ic("ok")` e fechar/tirar é `ic("x")`, os dois do `icons.js` (selo redondo cheio com o sinal vazado); texto com símbolo passa por `simb()`. Estado "feito" em CSS: mostre o ícone, não `content: "✓"`. **Botão de fechar/tirar e de feito (21/12/2026, B2):** o botão é um círculo só, com o desenho de linha dentro: `ic("fechar")` para fechar/tirar e `ic("visto")` para feito (o CSS em `apple.css` deixa redondo todo botão que só tem o `ic("fechar")`). Nada de um círculo dentro de um quadradinho. O selo cheio `ic("ok")`/`ic("x")` fica para estado (selo de nota feita na timeline, erro, pronto), não para botão.
   **Ícones: três tamanhos, um traço** (opção B do editor, 19/12/2026): `--ic-p` 14 px em etiqueta, texto e botão pequeno (26 px); `--ic-m` 16 px em botão de 32 ou 40 px; `--ic-g` 20 px na barra lateral e em título. Traço `--ic-t` (1,8; no Prata 2,2), sempre da coleção do `icons.js`. Exceções: `--ic-mini` 12 px só dentro de bolinha ou selo; desenho grande de capa ou tela vazia (26 px ou mais) é ilustração, não ícone. Marca de "ok" pode ter traço mais grosso. **Cada ação tem um ícone só** (tabela "Qual ícone para cada ação"). Botão só com ícone: apenas para ação conhecida (fechar, atualizar, mais ações) e **sempre com `title`**.
   **Camadas** (opção B, 19/12/2026; temas comuns sólidos, opção A do editor, 20/12/2026): cartão e painel usam `--panel`; menu, janela e barra solta usam `--cam-menu` com `--fosco-menu`; controle em cima de vídeo ou foto usa `--cam-video` com `--fosco-video`. **Original, Escuro, Grafite e Misto são sólidos**: nessas variáveis eles não têm transparência, desfoque nem reflexo (`--brilho: none`); só o controle em cima do vídeo fica semitransparente, sem desfoque. **Transparência, desfoque e reflexo são só do Vidro e do Prata** (Vidro: `--panel` 3% e menus com desfoque forte; Prata: `--panel` 72% e menus 86%), pelos valores dessas mesmas variáveis. Então nunca escreva `backdrop-filter: blur(…)`, porcentagem de transparência nem `rgba` de fundo na tela: use a variável e o tema decide. Menu e janela entram só deslizando, sem esmaecer.
   **Opacidade:** desativado é sempre `--desl` (45%). Texto secundário usa a cor `--mute`, nunca `opacity`. Fora isso, opacidade só em animação, alça de arrastar e elemento que aparece ao passar o mouse.
6. Ao terminar, confira a tela real em dois temas e numa janela estreita, pela vitrine e pela própria tela.

## Peças prontas

| Peça | Classes | Quando usar |
|---|---|---|
| Cartão | `.box` (`.cfg-box` na Configuração) | agrupar um assunto |
| Botões | `.bt-g` 40 px, `.bt-m` 32 px, `.bt-p` 26 px + `.primary`, `.ghost`, `.ico` (só ícone) | grande na ação principal, médio no topo, caixas e janelas, pequeno em barras e cartões; um principal por tela |
| Abas de seção | `.abas` (`.peq` em painel, `.larga` divide a largura); ativo `.on` | trocar o assunto da tela ou da janela; linha na cor de destaque |
| Seletor de modo | `.seg` (`.peq`, `.larga`); ativo `.on` ou rádio dentro de `label` | trocar o modo de ver ou o tipo (Grade/Lista, Vídeo/Motion); cápsula |
| Etiquetas | `.pi-chip.novo/.troca/.soma/.nada`, `.chip` | estado e quantidade de relance |
| Caixas de marcar | `input` checkbox (várias) ou radio (só uma), sem classe nem `style`; em lista, `label.linha-cx > input + span` | escolher itens; a linha marcada acende. Ligar algo que vale na hora é a chave |
| Ícones | `ic(nome)`, `rot(nome, texto)` (`icons.js`); `--ic-p`, `--ic-m`, `--ic-g` | o botão já escolhe o tamanho; fora dele, a variável |
| Camadas | `--panel`, `--cam-menu` + `--fosco-menu`, `--cam-video` + `--fosco-video`, `--desl` | cartão, menu ou janela, controle sobre vídeo, desativado (sólidos nos temas comuns; transparência só no Vidro e no Prata) |
| Chave liga/desliga | `.sw-card > label.sw-linha > .sw-txt + input.sw` | opção que vale na hora |
| Recomendado primeiro | `.pr-rec` (`.pr-txt`, `.pr-bot`) | há um caminho que serve para quase todos |
| Blocos para escolher | `.pb-grade > label.pb` (`.off`, `.aberto`) | escolher entre poucos itens |
| Painel de resultado | `.rs` (`.rs-cab`, `.rs-nums`, `.rs-lista`, `.rs-pe`) | depois de uma ação grande |
| Ficha com prévia fixa | `fichaJanela`, `fichaTopicos`, `fichaTopicosHtml` (`ficha.js`; `.fx*`) | consultar um item com prévia e muito texto (ficha, estilo): prévia parada, abas, tópicos e setas |
| Alça de arrastar (barrinha) | `.grip`, `.sbp-grip`, `#chat-larg` | mudar uma janela de lugar ou a largura de um painel: fica na borda ou no vão, nunca sobre o texto |
| Avisos | `avisoUi(tom, título, texto, botões)` (`icons.js`; tom vazio é atenção, ou `erro`, `ok`, `info`, `claude` para "o Claude está trabalhando", com Cancelar à direita) | o que houve no título, o que fazer no texto, o botão que resolve à direita; nunca escrever o HTML à mão |
| Janela (modal) | `.modal > .in`, cabeçalho `.ex-cab` (`.ex-ic` + `h3` + subtítulo curto), rodapé `.row.ex-acoes` (Cancelar à esquerda); escolha de destino em cartões `.fmt-escolha > .fmt-ops > label.fmt-op` | toda janela. Basta pôr `data-ico="ícone"` no `<h3>` (e `data-perigo` para apagar): `padronizarJanela` (`app.js`) monta o cabeçalho e o rodapé sozinha |
| Janela em passos | `form.in.refform.ref-passos[data-passo]`: abas `.abas.larga.ref-nav` (`[data-pn]`, linha de baixo deslizante), seções `[data-p="1..3"]`, rodapé Cancelar / Voltar / Próximo / Guardar (só no último) | formulário longo (cadastro de referência, Guardar no banco): um assunto por vez, sem rolar; Enter avança; a validação é manual (`novalidate`) |
| Lista suspensa | todo `<select>` da tela (janela, barra, nó do Board) vira campo com menu marcado (`selectEmMenu`, `app.js`: `.sel-bt` + `menuEm` com `.cl-menu-esc`; o `vigiarListas` pega os que surgirem depois). Em barra apertada, ajuste o `.sel-bt` no CSS (compacto, sem `min-width`); `data-nativo` mantém o nativo | escolher um entre vários; poucos itens com explicação: cartões ou `.seg` |
| Estado vazio | `vazioUi(ícone, título, texto, botões, "mini" ou "solto")`; busca sem resultado: `vazioBusca(título, "#campo,[limpar-filtros]")` | quando ainda não há nada; `mini` dentro de um bloco, `solto` em painel estreito. "Carregando…" continua `.empty` simples |
| Botão dividido | `.bt-dv > button.bt-m.ghost + button.bt-m.ghost.ico` | uma ação principal com a seta ao lado para escolher o destino ou a variação (Claude no chat ou no app); a seta só com ícone e `title`, o menu por `menuEm` |
| Aviso flutuante que age | `.aviso-versao` (`.vn-cab`, `.vn-ic`, `.vn-tit`, `.vn-lista`, `.vn-msg`, `.vn-bt`; tons `.vn-ok`, `.vn-erro`, `.vn-atencao`) | algo que pede decisão e depois mostra andamento e resultado no mesmo cartão (versão nova). **Escolha com risco de perder trabalho:** o caminho seguro é o botão principal; o arriscado vai num `.bt-p.ghost.perigo-btn` à esquerda e abre a janela de perigo (`data-perigo`, lista do que sai, caixa "Entendo…" que libera o botão), como em `confirmarPorCima` |

## Qual ícone para cada ação

Regra da equipe (19/12/2026): **a mesma ação usa o mesmo desenho em toda tela, e um desenho não serve para duas ações.** Emoji e símbolo de texto (✔ ✖ ★ ✂ ⏳ ⚠ ▶ ✎ 📁) **nunca** vão para a tela: cada computador desenha de um jeito. Em HTML use `ic(nome)`; em aviso rápido (`toast`) ou texto que já tem o símbolo, `simb(texto já escapado)` troca pelo ícone.

| Ação | Ícone | Não confundir com |
|---|---|---|
| Enviar ou pedir ao Claude, finalizar a rodada | `enviar` (seta para cima) | `exportar` (sai do programa) |
| Abrir a sessão ou o chat do Claude | `claude` | `enviar` |
| Criar, adicionar | `novo` (+) | `mais` (três pontos: mais ações) |
| Atualizar a lista, tentar de novo | `atualizar` | `render` (só renderizar) |
| Centralizar o board | `centralizar` | `atualizar` |
| Apagar | `lixo` | `x` (fechar, tirar da seleção) |
| Desfazer o último passo | `desfazer` | `historico` (restaurar versão guardada) |
| Tocar, pausar, parar o Claude | `play`, `pause`, `parar` | |
| Um quadro para trás ou para a frente | `fprev`, `fnext` | `aoInicio`, `aoFim` |
| Em andamento, esperando | `relogio` | |
| Pronto, erro, atenção, informação | `ok`, `x`, `aviso`, `info` | |
| Favorito | `estrelacheia` | |
| Recorte da pessoa, refazer trecho | `tesoura` | |
| Editar | `editar` | |
| Projeto de vídeo | `filme` | `clipe` (anexo) |
| Pasta, arquivo de texto | `pasta`, `nota` | |
| Mudar a ordem de uma lista | `ordenar` (setas para cima e para baixo) | `baixo` (abrir menu) |
| Zoom da timeline ou da imagem | `zoommais`, `zoommenos` | `busca` (procurar) |
| Altura das faixas da timeline | `altura` (setas entre duas linhas) | `ordenar` |

Ação nova que não está aqui: procure na coleção, escolha **um** ícone e acrescente a linha. Desenho novo entra no `icons.js` em grade de 24, só linha, sem repetir um que já existe com outro nome.

## Comportamento (o que torna a tela intuitiva)

- **Caminho recomendado primeiro.** Se quase todo mundo faz a mesma coisa, ela é um botão principal; o resto fica em "Personalizar" ou recolhido. Nada de lista longa de caixinhas na cara do editor.
- **Alvo grande.** A linha ou o bloco inteiro é clicável, nunca só a caixinha. Mínimo de 32 px de altura em controles; 26 px só nos botões pequenos de barras e cartões.
- **O resultado mostra números e o próximo passo.** Depois de uma ação: o que aconteceu (contadores), onde ficou a cópia de segurança, um botão para abrir. Frase verde solta não basta.
- **Mostre o estado sem pedir para abrir.** Etiqueta colorida com a quantidade, item sem mudança apagado e travado, botão que conta ("Aplicar 3 de 5 itens") e trava quando nada está marcado.
- **Detalhe recolhido.** Lista de arquivos, caminhos e explicações longas ficam atrás de "Ver arquivos" / "Ver detalhes".
- **Cor tem significado.** Verde novo/ok, laranja trocou/atenção, azul somou/informação, vermelho erro, cinza sem mudança. Nunca cor só de enfeite.
- **Resposta imediata.** Toda ação mostra, na hora, que foi recebida (botão muda para "Aplicando…", barra, aviso). Nada de tela parada.
- **Textos:** português do Brasil, frase curta, verbo no começo nos botões ("Aplicar tudo", "Abrir cópia"), sem ponto final em rótulos, sem "por favor" nem "com sucesso". Erro diz o que houve e o que fazer.
- **Nada de aviso que atrapalha:** o aviso nunca cobre texto, botão ou a pílula do Claude; o layout se adapta a janela estreita (a grade quebra em colunas, não corta).

## Conferir antes de entregar

- [ ] só peças da tabela (ou peça nova já na vitrine e aqui)
- [ ] nenhuma cor fixa; vi em dois temas
- [ ] ícones em 14, 16 ou 20 px; transparência só pelas camadas (e nenhuma nos temas comuns); desativado em `--desl`
- [ ] cada ação com o ícone da tabela; nenhum emoji ou símbolo solto
- [ ] toda variável usada existe no tema; texto com contraste de pelo menos 4,5 (medido, não no olho)
- [ ] janela estreita sem texto cortado nem sobreposto
- [ ] um botão principal só
- [ ] o que é secundário está recolhido
- [ ] a ação mostra resultado com números ou próximo passo
- [ ] Guia (`ajuda.js`, `tutoriais.js`) atualizada se a tela mudou
