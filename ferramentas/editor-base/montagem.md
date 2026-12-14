# Montagem: corte, ritmo e estrutura

Regras de corte de fala da equipe (pausa ≤ 0,2 s por padrão, sem "é…", fim de palavra inteiro, zero tela preta) estão em `regras/montagem.md` e mandam sobre este arquivo. Os números de ritmo e estrutura abaixo são **padrão**: o estilo, o briefing, o tipo de vídeo ou o editor mudam (ver "Padrão × proteção" no `SKILL.md`).

## 1. Como decidir um corte

Ordem de prioridade (Walter Murch): **emoção > história > ritmo > direção do olhar > plano da tela > espaço 3D**. Se o corte não satisfaz tudo, abra mão do fim da lista primeiro; nunca da emoção nem da história. Logo depois de um corte o olho volta para o centro (Smith 2012; Cutting): no primeiro ~0,5 s do plano novo, o que importa fica perto do centro, e texto de canto entra um pouco depois. Teoria completa em `teoria-edicao.md`.

## 2. Fala

- **Hesitações saem**: "é…", "hum", vogal arrastada, palavra repetida, "é" antes de conjunção, voz de fundo antes da fala.
- **Corte no vale**: meça a energia em janelas de ~20 ms e corte no ponto mais baixo entre palavras, sem comer o fim fraco da palavra (s, r, m finais).
- **A pessoa entra falando**: nunca de boca aberta ou respirando antes da primeira palavra.
- **Micro-respirações saem na decupagem (padrão, 14/12/2026)**: todas, inclusive nas pausas curtas entre frases; a pausa que fica é só o silêncio da sala. Meça o silêncio da sala no bruto (o volume mais baixo que se repete, em geral −38 a −42 dB) e trate como ar o que não é voz e fica acima dele (~3 dB a mais). **Ar × voz pelo grave** (filtro < 300 Hz): na voz o grave fica forte (−10 a −20 dB); no ar fica fraco (−35 a −42 dB), mesmo quando o volume total chega a −23/−25 dB, o que o limiar de voz (−25 dB) sozinho lê como fala. Também não é ar a sibilante do fim da palavra (agudo quase igual ao volume total): ela fica. O corte começa no início do ar (fim real da voz + 0,03 s quando o ar vem colado) e termina ~0,04 s antes da próxima palavra. Se entre dois cortes sobrar um pedacinho que é só ar, junte os dois num corte só. Estilo ou editor que peça respiração (depoimento mais solto, por exemplo) muda este padrão.
- **Começo do áudio com fade curto** (≈ 0,1–0,2 s) e fim sem corte seco no meio de um som. Isso vale para o começo e o fim do arquivo; nas emendas internas da fala o fade é de milissegundos (microfade de 5–20 ms, como o `fade: 15` da decupagem), para não embolar as sílabas.
- **Transcrição erra palavras curtas**: confira no áudio antes de cortar ou legendar ("e a"/"é uma", "mas"/"mais").
- **Jump cut só de propósito** (tirar tempo morto); entre dois planos da mesma pessoa, mude ≥ 30° ou o tamanho do plano, ou cubra com b-roll/zoom, para não parecer erro.

## 3. Ritmo

- O ritmo vem da fala e da trilha: corte no fim de ideia, transição no tempo forte da música quando não há voz.
- **Variação** mantém a atenção (plano, zoom suave, b-roll, gráfico), mas sem virar "ritmo frenético": nada trocando a cada 0,5 s só para ter movimento.
- **J-cut** (o som do próximo plano entra antes da imagem) para puxar a cena seguinte; **L-cut** (o som continua sobre a imagem nova) para deixar um momento respirar. Use os dois.
- **Corte na ação**: cortar no meio de um movimento esconde o corte.
- **Regra dos 180°**: quem está à esquerda continua à esquerda; quebre só de propósito.

## 4. B-roll e imagens de apoio

- **B-roll conversa com a fala** daquele momento; apoio que não conversa sai e a pessoa fica.
- **Não repetir** a mesma imagem ou b-roll no mesmo vídeo, nem entre vídeos da mesma série, a não ser de propósito (retomada, vinheta fixa da série, pedido do editor).
- Sem câmera lenta gratuita; imagem com presença (nada lavado ou pixelado).
- Quando a fala dá a deixa, **ideia visual literal** ("se complementam" = peças que se encaixam).

## 5. Transições

- Transição tem **propósito** (mudar de assunto, de lugar, de tempo); corte seco é o padrão entre falas do mesmo assunto.
- Movimento com motivo (punch-in, zoom com desfoque, whip) e som (whoosh) sincronizado — números em `banco-visual/fichas/acabamento.md`.
- Por padrão, nada de borda dura: transições e contagens com difusão/desfoque (corte seco e borda dura entram quando o estilo pede, ex.: gráfico, colagem, retrô).

## 6. Estrutura por formato

| Formato | Estrutura |
|---|---|
| **Reels / TikTok / Shorts (9:16)** | Gancho nos **primeiros 1–3 s** (abrir na ação ou no resultado, não na preparação; gancho de imagem, som ou texto, ou combinados) → conteúdo em blocos curtos → CTA ou fecho claro. A mensagem principal precisa funcionar **sem som**. |
| **Aula / vídeo explicativo (16:9)** | Abertura curta → um conceito por vez, cada um com um card ou gráfico (um de cada vez, alternando os lados) → resumo. Texto de apoio reforça a fala, não a repete inteira. |
| **Institucional / depoimento** | Tom vem do briefing; trilha por baixo da fala do começo ao fim, sem disputar com a voz; depoimentos de fontes diferentes no mesmo volume. |
| **Série** | Mesmo kit visual e som entre episódios; nada de b-roll repetido de um episódio no outro. |

- **Abertura curta**: no 9:16 a promessa entra até 3 s e o gancho fecha até 6 s (TikTok, Meta); abertura de 5–8 s vale para 16:9 longo e institucional, e passar de 10 s só quando o formato ou o briefing pedirem (aula longa, filme de marca). A marca entra integrada cedo (2–6 s: produto, logo discreto, fala), nunca como vinheta no quadro 0.
- **Encerramento: pergunte antes de criar.** Sem pedido, termine no CTA ou na última fala, com saída limpa.
