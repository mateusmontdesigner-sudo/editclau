# Regras da equipe: Guardar no banco o jeito de um vídeo do editor (pedido "EditClau Estilo: …")

Na revisão, **Guardar no banco** (no topo depois da entrega; no menu ⋯ a qualquer momento) abre a mesma janela do cadastro de referência, já preenchida com o vídeo do projeto. Ao salvar, o editor cria um item pendente no `novos/novos.json` do banco visual e manda este pedido. **Esse clique é o sim para cadastrar este item**, e só isso: não exporta, não aprova e não muda o projeto.

Vale também quando o item é cadastrado junto com outros pendentes ("EditClau: cadastrar as … referência(s) pendente(s)"): item com o campo `projeto` segue esta regra.

## O item

Além dos campos de toda referência (`descricao` = o que chamou atenção, `nome`, `categoria`, `tom`, `cores`, `recorte`, `trecho`, `onde`, `arquivos`), traz:

- `projeto`: nome, pasta e MP4 entregue (vazio quando ainda não há caminho registrado);
- `marca`: preenchida quando o estilo é de um cliente;
- `previaBanco`: `video` (usar o vídeo do editor) ou `neutra` (montar uma prova).

`onde` é o vídeo que o editor está mostrando: o entregue, a prévia ou outro que ele trocou (por exemplo, finalizado no Premiere). Se for outro arquivo, ele manda sobre o código do projeto.

## Antes

Leia a skill `banco-visual`, o `adicionar-referencia.md` dela, a skill pessoal do editor e, com marca informada, `banco-visual/clientes.md` e o arquivo da marca.

Veja se este projeto já tem ficha da mesma categoria (linha **Origem**, abaixo). Se tiver, diga e pergunte se é para atualizar a mesma ou criar outra.

## O que guardar

A categoria e o texto do editor mandam:

- **`estilo` (Estilo completo):** o vídeo todo, uma ficha `MS` em `fichas/motion-estilos.md`, formato da seção **"Estilo completo"** do `adicionar-referencia.md`;
- **legenda, layout, transição, efeito, paleta, ritmo:** só aquele elemento (no `trecho` marcado, se houver), na ficha e na categoria correspondentes do banco;
- **`outro`:** classifique pelo que o editor descreveu.

## De onde tirar

Em projeto HyperFrames, os números estão no código: **não se mede no olho nem se escaneia o MP4 quadro a quadro**.

- `index.html` e composições: curvas (ease), durações em segundos e quadros, cascata, cores, fontes, tamanhos, posições, margens, transições, câmera virtual, efeitos;
- `MONTAGEM.json` (briefing, estilo ou referências usadas) e `REVISAO.json` (o que o editor corrigiu: vale o resultado final, não a primeira tentativa);
- `mapa.js` (ritmo, entradas, cortes, efeitos sonoros no relógio do vídeo) e o `index.html` para os sons e níveis;
- o vídeo, para conferir com quadros. Onde o código e o vídeo discordarem (edição feita por fora, faixas mexidas no Premiere), vale o vídeo: diga isso na ficha.

**Vídeo com gravação:** entram também o ritmo dos cortes e das pausas, zoom e enquadramento, legenda, uso de b-roll e som. A cor da filmagem, o look e os LUTs ficam de fora, a não ser que o editor diga que fazem parte do que quer guardar.

**Vídeo importado** (sem projeto HyperFrames): analise pelo vídeo, como numa referência comum.

Guarde a tabela de números em `banco-visual/medidas/<código>-projeto.md`.

## O que gravar

1. Cópia do `catalogo.js` antes de mexer.
2. **Uma ficha** com o próximo código livre da categoria e o **nome do item** (em branco, dê um). Além dos tópicos do formato, a linha `**Origem:** projeto "<nome da pasta>", em <data>` e o que é essencial (da `descricao`). Com marca, a linha `**Marca:**` e o campo `kit` do item.
3. O item no `catalogo.js` com os mesmos tópicos (no Estilo completo: `motor: "motion"`, `cat: "estilos-m"`, `video: "novos/…"`). Confira que o arquivo continua abrindo (`node -e "global.window={};require('<caminho>/catalogo.js')"`).
4. **Prévia**, conforme `previaBanco`:
   - **video:** *copie* o vídeo de `onde` para `banco-visual/novos/estilo_<código>.mp4` (sem converter nem mexer na cor) e gere o clipe do card com `scripts/clipe-previa.sh`, no `trecho` marcado ou no mais característico;
   - **neutra:** monte uma amostra curta com o mesmo jeito, textos neutros e filmagem de banco gratuito, numa pasta temporária **fora** das pastas de projetos, renderize direto e use o resultado como `video` e clipe.
5. Confira uma tira de quadros da prévia antes de dar por pronto.
6. Marque o item do `novos.json` como cadastrado, como em qualquer referência.

## Peças prontas (Estilo completo de projeto)

Quando o estilo sai de um projeto HyperFrames aprovado, guarde também as **peças** em `banco-visual/pecas/<código>/`, para os próximos vídeos reaproveitarem em vez de recriar:

- o que separar: título, legenda, card, transição, abertura, fecho e efeito próprio do estilo, como funções que o `montar.js` de outro projeto chama (ou o bloco HTML, CSS e GSAP com os campos marcados);
- texto, fotos e vídeos viram **campos**; cores e fontes viram variáveis, para a marca do cliente trocar;
- vão junto as fontes e os efeitos sonoros que as peças usam;
- **ficam fora** o conteúdo e os arquivos do cliente (logo, vinheta, encerramento, fundos, fotos), a filmagem, a voz e a trilha;
- um `LEIAME.md` diz como usar, os campos e o que não virou peça;
- **prova:** monte uma amostra curta com texto neutro, numa pasta temporária fora das pastas de projetos, renderize, compare os quadros com o vídeo de origem e guarde como `amostra.mp4`. Peça que não sai igual não entra;
- a ficha e o item do catálogo dizem que o estilo tem peças e onde.

## Nunca

- Copiar o **conteúdo** para a ficha (textos, falas, logos, rostos, imagens do cliente): é o jeito que se guarda.
- Mexer no projeto, no `REVISAO.json`, na pasta de entrega ou nas outras fichas.
- Publicar o banco: ele é do perfil do editor.

No fim, diga o código e o nome da ficha, o que entrou nela, o que não deu para tirar do projeto e onde ela aparece no Banco visual (o Estilo completo aparece também na Montagem, em **Estilo**).
