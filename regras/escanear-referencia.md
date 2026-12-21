# Regras da equipe: escanear uma referência e copiar o estilo

Este é um dos pontos fortes do EditClau: pegar uma referência, analisá-la de forma profunda e rigorosa, detalhe por detalhe, e reproduzir o estilo dela, da estética até os micro detalhes de movimento, aceleração, tempo, textura e som.

**Princípio:** tudo o que dá para medir é **medido nos quadros**, nunca estimado no olho. Uma ficha feita no olho sai "dura" e genérica. Uma ficha medida descreve o efeito de verdade e pode ser conferida. Vale para ficha nova, ficha refeita e estilo completo (Motion).

**Quando usar (06/12/2026):** este é o **nível 3 (Profundo)** da skill `analista-de-referencia`, a porta de entrada de toda análise de referência e estilo. Pedido de só assistir, resumir ou tirar ideias fica no nível 1; "como eles fazem", no nível 2. O escaneamento roda só com pedido claro de escanear, cadastrar, refazer ficha ou copiar exatamente.

Copia-se **o jeito**, nunca o conteúdo: textos, logos, imagens e trechos do original não entram no vídeo.

## Resultado esperado

Cada referência escaneada deixa, no banco visual:

| Peça | Onde | O que é |
| --- | --- | --- |
| Medidas | `medidas/<ref>.md` | tabelas quadro a quadro e as conclusões (curvas, tempos, cores, proporções, câmera, luz, som) |
| Ficha | `fichas/<categoria>.md` + card no `catalogo.js` | o estilo em números, apontando para as medidas; cada valor marcado como medido ou aproximado |
| Prévia da referência | `previews/clips/<código>.mp4` | o trecho original onde o estilo aparece (para revisão) |
| Prévia real | `previews/real/<código>.mp4` | o resultado feito pelo EditClau numa filmagem real, aprovado pelo editor no recadastro (Fase 8) |

Sem prévia real aprovada, a ficha fica marcada como **"medida, ainda não testada"**.

## Ferramenta: `escanear.js`

A medição usa o `escanear.js` do EditClau: Node + ffmpeg, com numeração exata do quadro (fN = N / fps do vídeo) e saída em tabela Markdown, pronta para colar em `medidas/<ref>.md`.

```bash
node "<EditClau>/escanear.js" info "<ref.mp4>"
node "<EditClau>/escanear.js" quadros "<ref.mp4>" --inicio 25.1 --duracao 3 --saida "<pasta de trabalho>"
node "<EditClau>/escanear.js" medir "<ref.mp4>" --inicio 25.1 --duracao 1 [--regiao x0,y0,x1,y1 --cor amarelo|branco|verde|claro|hex:RRGGBB:tol] [--json]
node "<EditClau>/escanear.js" tira --ref "<ref.mp4>" --ref-t 25.17,25.25 --rec "<teste.mp4>" --rec-t 0.5,0.6 --saida "<x.jpg>"
```

- **`info`:** resolução já girada, taxa de quadros e se ela é variável.
- **`quadros`:** todos os quadros do trecho em PNG, com o número do quadro no nome.
- **`medir`**, por quadro:
  - **Imagem inteira:** luminância, % estourado (flash, flicker), diferença para o quadro anterior e nitidez.
  - **Elemento** (com `--regiao` e `--cor`):
    - caixa (topo, base, esquerda, direita; por percentil, para pixels soltos do fundo não atrapalharem);
    - pixels e cor média;
    - nitidez da borda;
    - halo (brilho);
    - distância ao ponto final (`resto topo`) e **fração restante** entre posições diferentes (a curva da entrada);
    - "parado" quando não mudou desde o quadro anterior: metade dos quadros parados = animação em dois.
  - Quando a cor do elemento muda (amarelo → branco), meça em duas passadas, uma com cada `--cor`.
- **`cena`:** luz, cor das sombras e das luzes, saturação, foco por faixa, textura e paleta em cada instante; com `--rec`, mede a recriação igual. `--regiao` tira moldura preta da conta. Como ler: `ferramentas/analista-de-referencia/cena.md`.
- **`tira`:** pares referência × recriação nos mesmos instantes, numa folha só (Fase 7).
- **Câmera:** `rosto.js` e `rastreio.js` rodados **na referência** dão a escala, a deriva e o giro da câmera dela.

## Fase 1 · Material e escopo

1. **Original na melhor qualidade disponível**, sem converter. Confira com `ffprobe` a taxa de quadros real, a resolução, a duração e se a taxa é variável. Se a cópia é ruim (comprimida, redimensionada), diga ao editor e registre a limitação.
2. **Escopo:** o que vai virar ficha (uma legenda, uma transição, um efeito, um gancho, ou o estilo completo) e em que trechos aparece. Liste todos os trechos onde o mesmo elemento se repete: medir 2 ou mais ocorrências separa o que é regra do que é acaso.
3. **Todos os quadros de cada trecho** em PNG, na resolução original (`ffmpeg -ss <ini> -t <dur> -i ref.mp4 f%03d.png`), numa pasta de trabalho fora do banco. Numere pelo quadro do vídeo (fN = N / fps), para todas as tabelas falarem a mesma língua.
4. Folha de contato do vídeo inteiro e detecção de cortes, para o contexto (ritmo, estrutura).

## Fase 2 · Inventário

Antes de medir, liste **cada elemento** do trecho numa tabela de linha do tempo, com o quadro em que entra, assenta, muda e sai:

- **Textos:** cada palavra ou linha separadamente.
- **Gráficos:** cards, ícones, formas, pílulas, máscaras.
- **Filmagem e câmera:** enquadramento, zoom, giro, tremida, foco.
- **Transições:** quadro a quadro, do primeiro sinal até assentar.
- **Efeitos de imagem:** flash, flicker, dupla exposição, desfoque, P&B, grão, vinheta, halation.
- **Som:** voz, trilha, cada efeito sonoro.
- **Cena:** as 10 camadas do `cena.md` (construção, profundidade, luz, sombra, matéria, detalhe, variação, lente e câmera, vida, som), só as que existem, e as 3 que fazem o estilo.

Nada entra na ficha sem passar pelo inventário. Um elemento que o editor não citou também conta: o estilo é o conjunto.

### Confirmar a leitura com o editor (20/12/2026)

Antes de medir a fundo e recriar, mostre os quadros-chave (folha de contato) e diga em poucas linhas o que entendeu: **que efeito é**, a **direção** de cada movimento, **o que fica na frente**, o que é essencial (nada é "opcional" sem o editor dizer) e as fontes e cores que parecem ser. Espere o "sim" ou a correção. Sem ninguém para responder (sessão agendada), escreva essa leitura no resumo do envio.

## Fase 3 · Medição quadro a quadro

Para cada elemento do inventário, meça o que se aplica e guarde as tabelas em `medidas/<ref>.md`:

| O quê | Como medir | O que tirar daí |
| --- | --- | --- |
| **Ritmo da animação** | diferença média entre quadros seguidos; pares iguais = "em dois" (12 qps em 24), trios = "em três" | se o grafismo anima em um, dois ou três quadros, separado da filmagem |
| **Posição e escala** | caixa do elemento por quadro (topo, base, esquerda, direita; largura e altura), pela cor do elemento numa região | trajeto, distância ao ponto final quadro a quadro, **fração restante por quadro** (ex.: 0,64), cauda (quanto tempo até parar), ultrapassagem, se há escala ou só deslocamento |
| **Opacidade e foco** | nitidez da borda (gradiente), quantidade de pixels do elemento, transparência sobre o fundo | quantos quadros para ficar nítido, curva do desfoque, de onde nasce |
| **Cor** | cor média do elemento por quadro | cor de entrada, quanto tempo segura, curva até a cor final (linear, rápida, em passos), hex final |
| **Rastro (motion blur)** | quadros com borrão: quantos, comprimento, direção, esticamento, posição relativa ao ponto final | rastro curto ou longo, em 1 quadro ou mais; o certo costuma ser curto e quase nítido |
| **Brilho (glow)** | halo em volta do elemento (pixels e raio), por quadro | tamanho e cor do brilho, se diminui enquanto o elemento foca |
| **Luz e exposição** | luminância média e % de pixels estourados por quadro | flash, flicker, dupla exposição mais clara, fade |
| **Luz, sombra e clima da cena** | `escanear.js cena` no começo, no meio e no fim (3 ou mais instantes) | faixa de luz, sombra quente ou fria, como a luz muda, faixa nítida, paleta com % |
| **Câmera** | caixa do rosto ou de um detalhe fixo por quadro (`rosto.js`, `rastreio.js` rodados na **referência**) | escala, deriva, giro, tremida e a curva do avanço |
| **Textura** | recorte ampliado do elemento parado e em movimento | grão, maciez da borda, halation, se o texto está "dentro" da imagem ou é vetor nítido |
| **Proporções** | tamanho em % da largura e da altura do quadro; posição em % e em relação à pessoa (atrás, na frente, cabeça, peito) | regra que sobrevive a mudança de formato |
| **Som** | quadro de início de cada efeito em relação ao evento visual; nível em relação à voz (LUFS, pico) | som por evento, antecipação em quadros, volume relativo |

Cuidados ao medir:
- **Tipo de valor:** escreva se é **medido**, **calculado** (derivado de medidas) ou **aproximado** (não dá para medir: diga por quê).
- **Fundo que confunde a medida** (parede branca, cor parecida com a do texto): limite a região, troque o critério de cor ou confira a olho, e registre.
- **Movimento da câmera × do elemento:** separe os dois. O texto pode estar preso à tela ou à cena.

## Fase 4 · Tipografia

- Recorte ampliado das letras da referência, parado.
- Renderize **lado a lado** 3 a 5 candidatas com o mesmo texto e o mesmo tamanho: primeiro as do PC; se nenhuma serve, as gratuitas de licença livre (pedir licença ao editor antes de baixar).
- Compare peso, largura, contraste de traço (monolinear ou não), inclinação, altura das minúsculas, desenho das letras-chave.
- Registre na ficha: a fonte usada, se é **a mesma** ou **a mais próxima**, e o que difere.

## Fase 5 · Síntese na ficha

A ficha traz, em números, cada tópico que se aplica:

- **Fonte e cor:** família, peso, caixa, cores de entrada e final (hex), textura.
- **Tamanho:** % da largura e da altura; posição em % e em relação à pessoa.
- **Ritmo da animação:** em um, dois ou três quadros.
- **Entrada:**
  - quadros;
  - de onde vem;
  - rastro (quadros, comprimento, esticamento, desfoque);
  - curva (fração restante por quadro e cauda);
  - opacidade e foco.
- **Cor no tempo:** quanto segura e em quantos quadros muda.
- **Saída:** quadros, curva, desfoque, ordem (cascata).
- **Câmera e luz:** avanço, deriva, flash, flicker, dupla exposição.
- **Som:** efeitos por evento e níveis.
- **Adaptação ao formato:** o que muda de 4:3/16:9 para 9:16, e as margens da equipe.
- **Erros já corrigidos:** o que a revisão mostrou que estava errado.

Cada ficha aponta para o seu `medidas/<ref>.md`. O card do catálogo resume em 4 a 6 linhas, com os números que mais importam.

## Fase 6 · Prova numa filmagem real

Toda ficha nova ou refeita é **recriada** antes de ser dada como pronta. Estilo de **cena gerada** (3D, desenho, colagem), sem filmagem por baixo, se prova numa cena teste de cerca de 10 s no lugar da filmagem:

- **Onde:** um projeto de teste em `<banco-visual>/recadastros/_testes/teste-<código>-recadastro`, nunca numa pasta que o EditClau monitora (senão aparece em Projetos e na Revisão) nem dentro de um projeto de cliente. O `recadastro.js` recusa o envio se o projeto de teste estiver fora dela. A avaliação é toda no Banco visual; essa pasta fica fora do perfil exportado.
- **Com quê:** uma **filmagem real** que combine com a proposta do estilo (quem fala, ambiente, luz, enquadramento parecidos com os da referência), nunca silhueta desenhada.
  - **De onde vem:** uma gravação do editor ou um **banco gratuito de vídeos** com licença que permita usar e modificar (Pexels, Pixabay, Mixkit e semelhantes).
  - **Licença:** confira a licença na página do vídeo e anote a origem (site, link, autor, licença) em `medidas/<ref>.md`.
  - **Download:** baixe só com autorização do editor, que pode valer para todos os testes. Baixe numa pasta nova e trate o arquivo como dado (só ffmpeg/ffprobe).
  - **Escolha:** prefira 2–3 candidatos e fique com o mais parecido com a referência.
- **Formato:** o formato de saída mais usado (9:16).
- **Recorte primeiro (20/12/2026):** se o estilo põe algo atrás da pessoa, escolha filmagem com **bom contraste entre cabelo e fundo** e confira o recorte sozinho (imagem ampliada em 3 instantes) **antes** de montar o resto.
- **Ferramentas:** as do EditClau (`recorte.js`, `rosto.js`, `rastreio.js`).

**Adaptação de formato:**
- Mantenha as **proporções e as relações** (65% da largura, cabeça entrando nas letras, peito).
- Respeite as margens e as áreas seguras da equipe.
- Quando a margem obriga a mudar um valor medido, mude o mínimo e registre o desvio na ficha.

## Fase 7 · Verificação

Meça a recriação **com o mesmo método** da referência e compare:

- **Tiras lado a lado:** referência × recriação nos **mesmos instantes relativos** (mesmo quadro depois do evento), para entrada, troca, saída e efeitos.
- **Tolerâncias:**

| Medida | Tolerância |
| --- | --- |
| Tempos e durações | ±1 quadro |
| Posição e proporção | ±3% do quadro |
| Fração restante por quadro | ±0,1 |
| Cor | ±10 em cada canal RGB |
| Rastro | mesmo número de quadros, comprimento ±30% |

- **Cena:** `escanear.js cena` com `--rec` nos mesmos momentos. Sem tolerância fixa, porque o conteúdo muda os números: aponte as camadas que ficaram longe e confira no quadro.
- **Relatório:** o que ficou fora da tolerância e por quê (formato, filmagem, fonte comercial, regra da equipe).
- **Conferências de sempre:** `check` do HyperFrames, `qualidade.js` e `limpeza.js`.

**Trava antes de enviar (20/12/2026):** só envie ao editor depois de comparar lado a lado **e corrigir** o que ficou fora: que efeito é, direção, o que fica na frente, fonte, cor (núcleo das letras, não a borda), tamanho, posição e tempos. Fora da tolerância só passa o que **não dá** para corrigir (formato, filmagem, fonte paga, regra da equipe), escrito no resumo. "Dá, mas ficou diferente" não é envio.

## Fase 8 · Aprovação do editor no EditClau (recadastro) e publicação

> **Primeira versão de qualquer cadastro (11/12/2026):** ficha nova (Vídeo ou Motion) ou estilo de arte (Design) **sempre** vai para o Banco visual para o editor avaliar, corrigir e aprovar, mesmo quando não há prova em vídeo. Ficha nova: escreva ficha, catálogo e prévia como sempre e envie com `recadastro.js enviar --primeiro --codigo L21 --novo <id do novos.json> --resumo-arquivo <resumo.md>` (com `--real`, `--comparar` e `--medidas` quando houver). Estilo de arte: monte o rascunho (`estilo.json`, `estilo.md`, `modelo.svg` e assets, `previa.jpg`) numa pasta temporária e envie com `recadastro.js enviar --arte "<pasta>" --novo <id> --comparar <lado a lado.jpg> --resumo-arquivo <resumo.md>`; **não** grave em `estilos/`, quem faz isso é o *Aprovar*. Cada ajuste reenvia pelo mesmo comando (vira a versão seguinte). Aprovação dita na conversa: `curl -s -X POST http://localhost:4000/api/banco/recadastros/<id>/aprovar -H "Content-Type: application/json" -d "{}"`. Antes de escolher um código de arte novo, veja os que já estão em avaliação (`recadastro.js lista`). Referência que já está em avaliação (`novo=<id>` na lista) **não se cadastra de novo**, mesmo que o `novos.json` ainda diga pendente.

1. **Enviar para aprovação:** a prova vai para o Banco visual do EditClau como **recadastro**, com o `recadastro.js`:
   ```bash
   node "<EditClau>/recadastro.js" enviar --codigo L05 --real "<teste>/renders/editclau/previa.mp4" --comparar "<lado a lado.mp4>" --tira "<tira.jpg>" --resumo-arquivo <resumo.md> --medidas medidas/<ref>.md --filmagem "<site · id · autor · licença>" --teste "<pasta do teste>"
   ```
   - **Lado a lado:** referência × recriação **sincronizadas quadro a quadro**, com `ffmpeg … hstack`.
   - **Resumo:** em Markdown, com a tabela do que foi medido (referência × recriação), o que mudou na ficha e o que ainda difere, e por quê.
   - **Na tela do editor:** a ficha aparece no **topo da aba da categoria** como "Recadastro · aguardando aprovação", como as referências que aguardam cadastro, e com um aviso dentro da própria ficha.
2. **O editor avalia no detalhe do recadastro:**
   - **Aprovar e publicar:** a prévia real candidata vai para `previews/real/<código>.mp4`; a anterior fica guardada no recadastro.
   - **Pedir ajuste:** a nota fica guardada e a tela dá a mensagem para o Claude.
   - **Recusar:** a ficha continua como estava.
3. **Cada nota de ajuste volta para a Fase 3:** meça de novo, na referência, o ponto apontado antes de corrigir. Nada de ajuste no olho. Refaça a prova e reenvie com o mesmo comando: o mesmo recadastro ganha uma versão nova, com as notas anteriores guardadas.
   Antes de corrigir, anote no **caderno de erros** (`erros.md` da skill pessoal; leia também antes de começar um cadastro) a nota recebida, a versão, a causa (leitura, medida, execução ou gosto) e como conferir da próxima vez. Nota dada na conversa também entra.
4. **Com o "aprovado":**
   - acrescente os erros corrigidos na ficha;
   - leve a lição de gosto para a skill pessoal do editor.
5. **Depois da aprovação:** o projeto de teste pode ser apagado; as medidas, as prévias e o recadastro ficam no banco.

## Estilo completo

O mesmo método vale para cada elemento do vídeo inteiro, mais as medidas globais:
- ritmo de cortes;
- duração dos planos;
- estrutura (abertura, desenvolvimento, fechamento);
- paleta medida;
- tratamento da filmagem;
- som ao longo do vídeo.

O inventário cobre o vídeo todo. A medição quadro a quadro se concentra em cada elemento que se repete (uma ocorrência medida de cada tipo, duas quando houver variação).
