# Plano único: cada cena nasce da anterior (regra de continuidade do motion)

Para filme de produto, lançamento, explicador animado e vinheta feitos só de gráfico. A ideia: o que se desenha é a **emenda entre duas cenas**, não as cenas. Em toda emenda, **algo que já está na tela sobrevive e vira a cena seguinte**. É padrão, não lei: com fala em filmagem, o corte do editor manda, e o estilo escolhido ou o editor podem pedir corte seco.

## 1. O que conta como "carregar" a cena

Escolha **um** jeito por emenda (e varie entre emendas):

| Jeito | Exemplo |
|---|---|
| **Forma vira forma** | a barra vira linha; a linha vira a borda do próximo cartão |
| **Cresce até ser a cena** | o cartão aumenta até ocupar a tela e vira o fundo da cena seguinte |
| **Câmera atravessa** | a câmera avança por dentro de um elemento até ele ser a cena |
| **Causa e efeito** | o que um elemento faz (cai, bate, acende) é o que dispara o próximo |
| **Escala** | afasta ou aproxima até o detalhe virar o todo (e o contrário) |
| **Fio condutor** | um ponto, linha ou halo discreto passa de elemento em elemento |

Fade cruzado e corte seco **não carregam nada**. Só valem como pausa escolhida (e diga que é pausa).

## 2. Planilha de emendas (faça antes de animar)

Uma linha por emenda, junto do roteiro do movimento (`oficio.md`, seção 1):

| Emenda | Tempo | O que sobrevive | Como vira o próximo | Duração |
|---|---|---|---|---|
| 1→2 | 2,4 s | a barra de busca | encolhe em linha e cruza a tela | 0,6 s |

Emenda sem "o que sobrevive" é problema a resolver, não detalhe.

## 3. Uma câmera para tudo

- Monte um **mundo grande** no HyperFrames: as cenas lado a lado (ou em camadas de profundidade) dentro de um grupo `#mundo`; a **câmera é o movimento e a escala desse grupo** numa timeline GSAP só, calculada pelo tempo.
- A câmera **segue o assunto com um pequeno atraso e aponta onde a próxima coisa vai aparecer** (chega um pouco antes). Movimento flutuante sutil; tremida só em impacto, curta e pequena.
- **Pausas de verdade:** depois de um movimento forte, 0,3 a 0,8 s de câmera parada. O movimento só pesa se existir parada.
- Cena fora da tela fica `visibility: hidden` ou fora do enquadramento; não deixe 20 cenas pesadas desenhando ao mesmo tempo.
- Motion blur por velocidade e curvas seguem o `oficio.md`; zoom grande e giro entram dosados, com algo fixo na tela (segurança contra tontura).

## 4. Conferir (sem render do vídeo inteiro)

1. Com `quadros.js`, tire 3 quadros por emenda: 0,2 s antes, no meio e 0,2 s depois. Nos três deve haver **pelo menos um elemento reconhecível em comum** (mesma forma, cor ou posição relativa). Se o quadro do meio é "tudo novo", virou corte.
2. Em trecho ou prévia já renderizados, detecte corte duro com ffmpeg: `ffmpeg -i previa.mp4 -vf "select='gt(scene,0.35)',showinfo" -f null -`. Cada tempo listado dentro de uma emenda é um corte escondido; só pode haver nas pausas escolhidas.
3. Confira o ritmo (rápido, rápido, pausa, lento) no mapa do vídeo (`mapa.js`) e no hold de leitura do texto.
4. Diga na resposta quantas emendas há, qual o jeito de cada uma e quais são pausas.

## 5. Quando não usar

Vídeo de fala com filmagem, depoimento e corte de montagem; tutorial em tela onde cada passo é um corte útil; quando a marca ou o estilo pedem corte seco. Nesses casos, o editor e o `acabamento.md` mandam.
