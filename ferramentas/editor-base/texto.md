# Texto na tela: legenda, títulos e leitura

## 1. Conteúdo

- **Fiel à fala**, palavra por palavra (não troque "festas" por "eventos"). Grafia e nomes conferidos.
- **Sem legenda redundante**: se os textos de destaque já contam a fala, a legenda corrida sai daquele trecho.
- Frase completa de CTA leva ponto final; nome de produto com inicial maiúscula (ou como a marca escreve).
- Assuma que a maioria assiste **sem som** no feed: a mensagem principal tem que estar no texto.

## 2. Tempo de leitura (números para conferir)

| Medida | Base | Observação |
|---|---|---|
| Velocidade de leitura | **até ~17 caracteres/s** (≈ 200 palavras/min) em português | público infantil: ~13 car/s |
| Duração de um bloco | **mínimo 2–3 s**, máximo 7 s | decisão da equipe (21/11/2026): mais lento que a norma de legendas (⅚ s), para o texto animado ser lido com calma no celular. As palavras entram dentro do bloco |
| Palavra de impacto isolada | ≈ 1,5–2 s | |
| Intervalo entre blocos | ≥ 2 quadros | evita "piscar" |
| Segurar parado depois de entrar | ≈ 0,3 s por palavra, mínimo 1 s (`acabamento.md`) | é o tempo **parado** depois que o texto termina de entrar, antes de qualquer outro movimento. Não confundir com a duração do bloco (2–3 s), que é o tempo total na tela, da entrada à saída |

- A animação da palavra começa 1–2 quadros **antes** da sílaba, nunca depois.
- Nada de grupos de 2–3 palavras trocando a cada 0,5 s.

## 3. Quebra de linha

- **Até 2 linhas** por bloco, por padrão (3 se não cobrir nada importante, ou quando o estilo ou o editor pedirem).
- Legenda fica por causa do som desligado e da acessibilidade, mas em vídeo com muito texto na tela prefira destacar as palavras-chave a repetir blocos longos da fala (princípio da redundância, Mayer).
- ≈ 42 caracteres por linha na **legenda e no texto de vídeo**, por padrão (parágrafo de arte estática segue 45–75 caracteres, skill `designer`); em 16:9, a linha não passa de ~68 % da largura. Título tipográfico de estilo (palavra gigante, kinetic type) segue a ficha.
- **Nunca deixe palavrinha sozinha** numa linha ("de", "a", "o", "e"); nomes compostos no mesmo bloco ("São Paulo", "Rio Grande do Sul").
- Quebre por sentido (sujeito | verbo, antes de conjunção), não só por largura. Frase longa vira dois blocos curtos.
- Linhas equilibradas: evite uma linha longa sobre uma curtíssima.

## 4. Legibilidade

- **Contraste** do texto com o que está atrás: **≥ 4,5:1** para texto normal e **≥ 3:1** para texto grande (WCAG; "grande" no WCAG = ≥ 24 px CSS, ou ≥ 18,66 px em negrito; na arte de 1080 de largura, isso dá ≈ 66 px regular ou ≈ 52 px negrito, e em vídeo 1080 vale a mesma conta). Em vídeo o fundo muda: confira no quadro mais claro e no mais escuro do trecho.
- Para garantir leitura sobre filmagem, prefira **sombra suave nas próprias letras**. Faixa escura atrás da legenda conta como "algo por cima da gravação" (regra da gravação limpa): só se o editor pedir, e só no trecho.
- Destaque sobre pele, mãos ou fundo da mesma cor precisa de halo/sombra para não se misturar.
- Tamanho mínimo em 1080 px de largura: legenda ≈ 48–60 px; texto de apoio e conectivos ≥ 60 px (abaixo disso some no celular).

## 5. Desenho do texto

- **Linhas juntas, mas sem se tocar**: entrelinha ≈ 1,0–1,15 em títulos; acentos e brilhos não invadem a linha de cima.
- **Sequências iguais**: itens de uma mesma lista com o mesmo tamanho, peso e posição.
- **Texto nunca vaza** de pílula, forma ou card: meça pela largura real do texto com a fonte de verdade.
- Centralizado na pílula/forma, com folga igual dos dois lados.
- Sublinhado ou marca-texto com folga da palavra e um pouco mais largo que ela.
- Tipografia cinética: **agrupe** (não anime cada linha separada sem motivo), **desloque pouco** (o olho não corre atrás do texto) e mantenha o fundo calmo enquanto o texto anima.
