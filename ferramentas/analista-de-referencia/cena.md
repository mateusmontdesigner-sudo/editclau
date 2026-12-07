# Leitura de cena (10 camadas)

O que faz um quadro parecer ter **profundidade, matéria e clima**. Vale para cena gerada (3D, desenho, colagem, papel), para filmagem e para arte parada. Nasceu de uma cena 3D refeita 12 vezes até o editor aprovar: a primeira análise mediu cor, câmera e foco, mas não explicou por que a cópia parecia sem vida. Faltava ler luz, matéria e vida.

Use os números como **descrição da referência**, nunca como meta de qualidade: cena escura, chapada ou sem textura também é estilo.

## Como usar em cada nível

| Nível | O que fazer |
| --- | --- |
| 1 · Rápido | uma linha: as **2 ou 3 camadas que mais carregam** o visual daquele vídeo |
| 2 · Estilo | passar pelas 10 camadas, escrever só as que existem, rodar `escanear.js cena` e dizer como refazer cada uma |
| 3 · Profundo | o mesmo, medido em 2 ou mais trechos e comparado com a recriação (`--rec`), camada por camada |

Camada que não aparece no vídeo: pule. Não invente leitura para preencher a tabela.

## As 10 camadas

| # | Camada | O que perguntar | Como conferir |
| --- | --- | --- | --- |
| 1 | **Construção** | É foto, 3D de verdade, 2.5D ou desenho plano? As peças têm espessura? | quando a câmera anda, as coisas próximas andam mais que as distantes? a sombra cai sobre outra peça? |
| 2 | **Profundidade** | Quantos planos (frente, meio, fundo)? O que separa um do outro: sobreposição, tamanho, foco, névoa, cor? | quadro parado + dois instantes com a câmera em movimento |
| 3 | **Luz** | De onde vem a principal, é dura ou macia? Há preenchimento, contraluz, luz dentro da cena (janela, poste)? Muda no tempo? | direção das sombras; `cena`: escuro/meio/claro no começo, meio e fim |
| 4 | **Sombra** | Há sombra projetada, de contato e entre camadas? Qual o comprimento e a cor? | `cena`: cor das sombras e R−B (positivo = quente, negativo = fria) |
| 5 | **Matéria** | Do que cada coisa é feita? A textura está na cor, no relevo ou nos dois? Ela segue a forma? | recorte ampliado de 3 materiais; `cena`: textura |
| 6 | **Detalhe** | Quantas peças tem o objeto principal? E os secundários? Onde há respiro? | contar peças no quadro ampliado: herói, secundário, fundo |
| 7 | **Variação** | O que se repete é igual ou cada um é de um jeito? Linhas contínuas ou quebradas? | comparar 5 itens iguais (ondas, árvores, telhas): tamanho, espaço, ângulo, tempo |
| 8 | **Lente e câmera** | Lente aberta ou fechada, altura, foco seletivo? O que a câmera faz em cada momento da história? Dá para ver onde o cenário acaba? | `cena`: foco por faixa; `rastreio.js`; primeiro e último quadro |
| 9 | **Vida** | O que se mexe sem ser o assunto? O personagem tem peso, o pé escorrega? Alguém ou algo reage? | 8 quadros por segundo de um passo; lista de ação → reação |
| 10 | **Som da cena** | Qual o ambiente? Cada coisa que aparece ou toca em outra tem som? Vem do lado certo? | ouvir separado: ambiente, objetos, personagem; tempo do som × evento |

Feche com a **hierarquia**: quais 3 camadas fazem o estilo e, se fossem tiradas, o vídeo deixaria de ser ele. É por elas que a recriação começa.

## Medir

```bash
node "<EditClau>/escanear.js" cena "<ref.mp4>" --t 1,5,9 [--regiao x0,y0,x1,y1] [--rec "<teste.mp4>" --rec-t 1,5,9]
```

| Coluna | O que é | Cuidado |
| --- | --- | --- |
| escuro/meio/claro | luminosidade em 5%, 50% e 95% dos pixels (0–255) | moldura preta e tela dividida estragam: use `--regiao`, em pixels do vídeo original |
| faixa de luz | claro menos escuro: contraste do quadro | flash e fade mudam o valor |
| sombras, luzes (R−B) | cor média dos 20% mais escuros e dos 15% mais claros | objeto preto ou branco entra na conta |
| foco topo→base, esq→dir | nitidez de cada faixa dividida pela maior (1 = a mais nítida) | área lisa (céu, parede) parece desfocada: confira no quadro |
| textura | diferença típica entre pixels vizinhos | grão e compressão também contam; só compare vídeos de resolução parecida |
| paleta | 6 cores e quanto ocupam | aproximada: cores vizinhas são somadas |

O que a ferramenta **não** mede: direção da luz, espessura, peças, variação, vida e reação. Isso é leitura de quadro: escreva "observado".

## Da análise para a recriação

O que o editor costuma dizer quando falta uma camada, e onde mexer:

| Sintoma | Camada que falta | Primeiro ajuste |
| --- | --- | --- |
| "plano", "sem vida", "parece vetor" | 1, 3, 4 | 3D com luz e sombra projetada; em 2D, planos separados, sombra de contato e luz com direção |
| "não parece papel / madeira / tecido" | 5 | fibra na cor **e** no relevo, borda de corte, espessura |
| "parece cerâmica", "sujeira", "não sei o que é isso" | 5, 7 | textura forte ou regular demais: baixar, aumentar a escala, tirar linhas |
| "muito certinho", "linhas contínuas" | 7 | quebrar em peças, variar tamanho, espaço e tempo |
| "muita coisa", "carregado" | 6 | menos itens, em grupos, com respiro; detalhe só no herói |
| "simples demais" (objeto ou pessoa) | 6 | mais peças com função, não mais risco |
| "podia ser mais dramático" | 3, 4 | sol baixo de lado, menos preenchimento, sombra longa e colorida, luz que muda |
| "anda estranho", "rápido demais" | 9 | passo preso à distância, peso, ritmo mais lento, reação do cenário |
| "aparece a borda" | 8 | cenário além do quadro; conferir o primeiro e o último quadro |

Mude **uma ou duas camadas por versão** e guarde a anterior: assim dá para saber o que melhorou. O que já foi aprovado não muda de lugar.
