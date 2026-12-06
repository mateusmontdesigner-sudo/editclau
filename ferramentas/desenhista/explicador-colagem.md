# Explicador em colagem (formato da desenhista e do diretor)

Vídeo explicativo curto (30 a 90 s, vertical) em que **cada ideia é um cartaz de recortes de papel**, com narração, legenda forte e música baixa. Grátis e local: os recortes são feitos em SVG e CSS pela desenhista (ou fotos do editor), a narração é gravada pelo editor ou o vídeo vai só com legenda, e tudo é montado no HyperFrames. Nada de API paga nem gerador de imagem ou de vídeo. É padrão, não lei; o pedido, a marca e o editor mandam.

## 1. Estrutura (o diretor decide, a desenhista executa)

- **Gancho em até 3 s:** uma pergunta ou afirmação estranha, já com o primeiro cartaz em cena.
- **5 a 8 blocos ("beats"):** cada um explica **uma** ideia, com uma frase de narração (até 18 palavras; ≈ 2,5 palavras por segundo) e um cartaz.
- **Virada e fechamento:** o penúltimo bloco traz a surpresa; o último fecha com uma frase que conversa com a abertura (loop) e, se houver, o CTA.
- Fonte de cada fato: link no roteiro e no fim da legenda do post. Fato sem fonte confiável sai; lenda é dita como lenda.

## 2. As paradas (espere o "sim" em cada uma)

1. **Tema e ângulo:** o que o público precisa entender, para quem, em que plataforma, quantos segundos; narração ou só legenda.
2. **Roteiro em blocos**, com fontes: a tabela abaixo preenchida, 3 opções de título (até 8 palavras).
3. **Visual:** a folha de design (`folha-de-design.html`): paleta travada de 8 cores, o jeito do recorte (borda rasgada, fita, sombra), uma fonte de título e uma de apoio, 3 cartazes de exemplo.
4. **Storyboard:** uma grade de quadros parados, um por bloco, numerada; aprove antes de animar.
5. **Vídeo** no HyperFrames, conferido pelos quadros; só renderiza o MP4 quando o editor pedir.

Tabela de blocos (a mesma que serve de roteiro do movimento do `motion`):

| # | Tempo | Narração (≤ 18 palavras) | Cartaz (o recorte principal) | Texto na tela (2 a 5 palavras) | Entrada | Fonte |
|---|---|---|---|---|---|---|

## 3. O cartaz de colagem (receita em SVG/CSS)

- **Papel rasgado:** a borda de cada recorte é a forma com `feTurbulence` (`baseFrequency` 0,03 a 0,06, `seed` fixo) + `feDisplacementMap` (escala 6 a 14 px). Uma segunda cópia branca, 4 a 6 px maior, dá a margem do recorte.
- **Fita e grampo:** retângulos semitransparentes inclinados 3 a 8°, duas por cartaz no máximo.
- **Sombra suave de colagem** (blur 8–16 px, 20–30 %), tom escuro da paleta; textura de papel fixa por cima (desenhada uma vez, nunca por quadro).
- **Foto:** só do editor, do cliente ou de banco gratuito com licença registrada no projeto; recortada em forma de papel, em tons que combinem com a paleta (camada separável, nunca gravada na filmagem). Sem pessoa viva reconhecível sem autorização.
- **Texto grande:** 2 a 5 palavras por cartaz, fonte de título grossa (≥ 96 px a 1080 de largura), contraste ≥ 4,5:1, dentro das áreas seguras da plataforma. A palavra-chave num recorte de destaque.
- Para um mundo todo em papel dobrável (peças que sobem do chão), use o estilo `estilo-papel-pop-up.md`.

## 4. Movimento e continuidade

- Cada cartaz **entra em 0,3 a 0,5 s** (escorrega com leve giro de 2 a 4° e assenta com overshoot curto) e a palavra-chave aparece de 0 a 2 quadros **antes** do som dela (`mapa.js`).
- Os cartazes não só se substituem: o recorte principal de um bloco **vira ou se afasta para dentro do bloco seguinte** (regra de `motion/plano-unico.md`), com pelo menos uma emenda que atravessa tudo.
- Ritmo: rápido, rápido, pausa, lento. Um bloco por ideia; nada de dois movimentos disputando o olho.

## 5. Som e legenda

- Narração: o editor grava (ou a desenhista deixa só legenda). Para sincronizar, transcreva com `node transcrever.js "<áudio>"` e coloque cada bloco no tempo da palavra dele.
- Legenda: 2 a 4 palavras por vez, destaque forte, no terço de baixo e acima da área da rede; `data-faixa="legenda"`.
- Trilha baixa com abaixamento (ducking) durante a fala e efeitos curtos nas entradas (`sonorizador`). Música em Short com mais de 1 minuto: só da Biblioteca de áudio do YouTube.

## 6. Entrega

`limpeza.js` e `qualidade.js` rodados; fontes no fim da legenda do post; uso de IA marcado conforme a regra da plataforma (colagem em código não parece real: "não"); lição de estilo nova do editor vai para a skill pessoal, nunca para este arquivo.
