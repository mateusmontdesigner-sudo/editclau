# Ofício do motion: do roteiro à animação viva

O lado prático do papel motion: o que fazer antes de abrir o código, como reconhecer e corrigir animação "robótica", receitas prontas em GSAP (HyperFrames) e a revisão antes de entregar. Os números e as fontes estão em `teoria.md`; o padrão da equipe, no `acabamento.md` do banco visual. **O estilo do vídeo manda**: tudo aqui é ponto de partida.

## 1. Roteiro do movimento (antes de animar)

Escreva uma tabela curta, uma linha por momento do vídeo, antes de qualquer `gsap.to`:

| Tempo | Foco (para onde o olho vai) | Entra | Sai | Ordem e motivo |
|---|---|---|---|---|
| 0,0–1,2 s | palavra "LUCRO" | título, depois ícone | — | título primeiro: é a promessa |
| 1,2–2,4 s | número 37 % | card com o número | ícone | o número prova o título |

Regras do roteiro:
- **Um foco por vez.** Se duas coisas pedem o olho ao mesmo tempo, uma delas espera (ou fica parada e menor).
- **O que entra tem motivo de fala ou de ritmo.** Tire o tempo do mapa do vídeo (`mapa.js`): a palavra entra de 0 a 2 quadros antes do som dela.
- **O que sai abre espaço para o próximo foco.** A saída do anterior começa antes da entrada do seguinte terminar (sobreposição, ver 3.1).
- **Uma timeline só**, com tudo posicionado a partir do tempo do roteiro. Nada de `setTimeout` nem animação solta fora da timeline.

## 2. Sintomas de animação "robótica" e a correção

| Sintoma (o que o editor diz ou o que se vê) | Causa mais comum | Correção |
|---|---|---|
| "Duro", "mecânico" | curva linear ou a mesma curva em tudo | entrada desacelera (`power3.out`), saída acelera suave (`power2.in`), A→B dentro da tela em S (`power2.inOut`) |
| "Tudo chega junto" | elementos com o mesmo início | cascata: 40–80 ms entre itens, na ordem de leitura |
| "Sem peso" | objeto para de uma vez | pequeno passo além do alvo e volta (`back.out(1.2–1.6)`), só onde o estilo permite |
| "Sem vida" depois que entra | tudo para no mesmo quadro | partes terminam em tempos diferentes: o detalhe (sombra, sublinhado, ícone) chega 2–4 quadros depois do corpo |
| "Do nada" | movimento sem preparo | antecipação curta: 2–4 quadros na direção contrária, ou escala 0,96 antes de crescer |
| "Pisca", "pula" | movimento grande em poucos quadros sem rastro | motion blur proporcional à velocidade (3.4) ou mais 2–4 quadros de duração |
| "Cansativo" | tudo se mexe o tempo todo | ritmo com pausas: rápido, rápido, parado, lento; o que já foi lido fica parado |
| "Não deu para ler" | hold curto | segurar no mínimo o maior entre 1 s e caracteres ÷ 17, contado do quadro em que fica legível |
| "Saída arrastada" | saída tão longa quanto a entrada | saída com 50–85 % da duração da entrada |

## 3. Receitas em GSAP

Todas pensadas para a timeline do HyperFrames (`tl` pausada, tempos em segundos a partir do roteiro). Ajuste curvas e tempos pela ficha do estilo.

### 3.1 Sobreposição (a saída de um e a entrada do outro se cruzam)

```js
// o card A sai enquanto o B já está entrando: o olho passa de um para o outro sem vazio
tl.to("#cardA", { y: -40, opacity: 0, duration: 0.25, ease: "power2.in" }, 2.0)
  .fromTo("#cardB", { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "power3.out" }, 2.1);
```

Sobreposição típica: a entrada seguinte começa quando a saída anterior está entre 30 % e 60 %.

### 3.2 Partes que terminam em tempos diferentes

```js
// corpo chega, detalhe chega depois: o conjunto "assenta" em vez de travar
tl.fromTo("#titulo", { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: "power3.out" }, 1.0)
  .fromTo("#sublinhado", { scaleX: 0 }, { scaleX: 1, transformOrigin: "left center", duration: 0.35, ease: "power2.out" }, 1.15)
  .fromTo("#sombra", { opacity: 0 }, { opacity: 0.35, duration: 0.3 }, 1.2);
```

### 3.3 Antecipação

```js
// recua um pouco antes de crescer: o movimento ganha intenção
tl.to("#icone", { scale: 0.94, duration: 0.08, ease: "power1.in" }, 3.0)
  .to("#icone", { scale: 1, duration: 0.35, ease: "back.out(1.4)" }, 3.08);
```

### 3.4 Motion blur por velocidade (SVG)

```html
<svg width="0" height="0"><filter id="mb"><feGaussianBlur id="mbx" stdDeviation="0 0" /></filter></svg>
```

```js
// rastro ≈ 0,5 × pixels por quadro; stdDeviation ≈ rastro ÷ 3,5 (acabamento.md)
// o blur segue a mesma curva do movimento: forte no começo (mais rápido) e zero quando para
document.querySelector("#faixa").style.filter = "url(#mb)";
tl.fromTo("#faixa", { x: -900 }, { x: 0, duration: 0.3, ease: "power3.out" }, 4.0)
  .fromTo("#mbx", { attr: { stdDeviation: "12 0" } }, { attr: { stdDeviation: "0 0" }, duration: 0.3, ease: "power3.out" }, 4.0);
```

O blur anda junto do movimento, com a mesma duração e a mesma curva: depende só da timeline, então renderiza igual quadro a quadro. Blur horizontal ("x 0") para movimento horizontal; troque para "0 y" no vertical. Tire o filtro depois que o elemento parar se ele ficar muito tempo na tela.

### 3.5 Cascata na ordem de leitura

```js
tl.fromTo(".item", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: "power3.out", stagger: 0.06 }, 5.0);
```

Lista de 3–5 itens: 40–80 ms entre eles. Mais de 6 itens: agrupe ou encurte o intervalo para o total não passar de ~0,5 s.

### 3.6 Ritmo com pausa

```js
// rápido, rápido, parado (leitura), lento: o contraste é o que dá ritmo
tl.from("#a", { x: -80, opacity: 0, duration: 0.25, ease: "power3.out" }, 6.0)
  .from("#b", { x: -80, opacity: 0, duration: 0.25, ease: "power3.out" }, 6.2)
  // 6,45–7,8 s: nada se mexe, o texto é lido
  .to("#c", { scale: 1.04, duration: 1.4, ease: "sine.inOut" }, 7.8);
```

## 4. Composição que guia o olho

- O olho vai primeiro para o que **se mexe**, depois para o que tem **mais contraste**, depois para o **maior**. Use isso a favor do foco do roteiro e contra a distração.
- Movimento **para dentro** do quadro puxa atenção para o centro; movimento **para fora** fecha o assunto.
- A direção dos movimentos de um bloco é **uma só** (todos entram da esquerda, por exemplo). Trocar de direção marca troca de assunto.
- Depois de um corte, o olho volta ao centro: o primeiro elemento novo entra perto do centro ou do rosto, não no canto.

## 5. Revisão antes de entregar (nos quadros, com `quadros.js`)

Olhe quadros **no meio** dos movimentos, não só no começo e no fim:

- [ ] O roteiro do movimento existe e cada momento tem um foco só.
- [ ] Nenhuma curva linear em entrada ou saída (só em giro contínuo, barra de progresso ou relógio).
- [ ] Entradas desaceleram, saídas aceleram e são mais curtas que as entradas.
- [ ] Itens em lista entram em cascata, na ordem de leitura.
- [ ] Nada para tudo no mesmo quadro: o detalhe assenta depois do corpo.
- [ ] O pico do overshoot fica dentro das margens (texto dentro da tela e da forma).
- [ ] O hold de cada texto cumpre o tempo de leitura.
- [ ] Movimento rápido tem rastro, e o rastro some quando para.
- [ ] Há pausas: em algum momento a tela fica parada para ler.
- [ ] No máximo 3 flashes por segundo em área grande; zoom, giro e parallax fortes dosados, com algo fixo na tela.

Diga na resposta o que foi conferido nos quadros e o que só o editor vê assistindo (fluidez, peso, sensação de ritmo).
