# Regras da equipe: tratamento de cor (papel colorista)

Cor é trabalho do papel **colorista** (skill `colorista`), com o `cor.js`: o **Color Grading do EffectCraft** (recriação do Lumetri, mesmos controles e nomes) faz a cor dentro do EditClau, e a **mesma receita** vai para o **Lumetri Color** de cada clipe no XML do Premiere. Tudo local e grátis.

## Quando entra (07/12/2026)

- **Só com pedido do editor** (conversa, nota da revisão, briefing ou observação da Montagem: "trata a cor", "look dramático", "iguala os takes", "menos saturado"…). Sem pedido, a cor da filmagem fica como está (regra "Cor da filmagem" do `montagem.md`).
- **Correção de cor ≠ LUT.** O LUT de conversão (D-Log, D-Log2, S-Log, HLG→SDR…) só entra quando o editor pede o LUT. Sem esse pedido, a correção parte do espaço de cor em que o material está (log, HLG, Rec.709, celular) e o colorista **não converte por conta própria**: se o material é log ou HLG e o pedido é só de look, ele pergunta se aplica o LUT antes.
- Vale para vídeo e imagem (foto no vídeo, arte, frame do Board): tudo que o EffectCraft importa.

## Onde fica cada coisa

| O quê | Onde |
|---|---|
| Receita (a fonte única) | `COR.json` na raiz do projeto |
| Prova de um quadro | `renders/editclau/cor/<nome>.jpg` + `.comparar.jpg` + `.cor.json` |
| Prévia da revisão | `assets/previa/<nome>.mp4` (a cópia leve sem cor vai para `assets/previa/.sem-cor/<nome>.mp4`, para desfazer) |
| Entrega tratada (MP4 final, CapCut) | `assets/cor/<nome>.mp4`, resolução cheia, só quando precisa |
| Premiere | Lumetri de cada clipe no XML do *Exportar faixas* (sozinho, pelo `COR.json`) |

**Proteção que não muda:** os brutos e os puros de `assets/cortes/` (e `assets/cenas/`) nunca recebem cor. Nada de filtro CSS de cor no `<video>` quando há `COR.json`: a cor está na cópia, para a prévia, o Premiere e a entrega dizerem a mesma coisa.

## COR.json

```json
{
  "looks": {
    "dramatico": { "contraste": 30, "sombras": -35, "pretos": -25, "realces": -15, "saturacao": 55,
                   "curva": "0,0 0.25,0.17 0.75,0.83 1,1", "vinheta": -1.2 }
  },
  "itens": {
    "*": { "look": "dramatico" },
    "c01_0503_DLOG2.mp4": { "espaco": "D-Log2", "lut": "assets/luts/dlog2-para-rec709.cube", "ajustes": { "exposicao": 0.2 } }
  }
}
```

- O item casa pelo **nome do arquivo** (a cópia em `previa` e o puro em `cortes` são o mesmo take). `"*"` vale para todos.
- Ordem: `"*"` → look do item → ajustes do item (o ajuste do take, para igualar, vem por último e vence).
- `lut` só com pedido de LUT; caminho relativo à pasta do projeto.
- Controles e faixas: `node cor.js controles`. **Todos vão para o Premiere** (desde 07/12/2026): correção básica, criativo (com os tons de sombras e realces), curvas mestra e R/G/B, matiz × saturação, rodas de cor e vinheta. Ficam de fora a **luminância das rodas** (o EffectCraft não tem; fica neutra) e a **Aparência** (arquivo de look do Premiere).

## Fluxo

1. `node cor.js medir <arquivos>`: espaço de cor (palpite e por quê) e medidas (pretos, mediana, brancos em %, saturação, quente/frio, cor das sombras e dos realces).
2. Escreve o `COR.json` e prova num quadro: `node cor.js aplicar "assets/cortes/<x>.mp4" --receita COR.json --quadro <s> --largura 1080 --saida "renders/editclau/cor/<x>.jpg"`. Mostra o `.comparar.jpg` e os números antes de tratar o resto.
3. Prévia da revisão, take por take, do puro: `node cor.js aplicar "assets/cortes/<x>.mp4" --receita COR.json --fps 30 --sem-comparar --saida "assets/previa/<x>.mp4"` (antes, mova a cópia leve antiga para `assets/previa/.sem-cor/`). Saindo em `assets/previa/`, o `cor.js` já grava a cópia leve (até 1280 px, ~3 Mbps, keyframe a cada 1 s): não peça tamanho maior. ~7 s por take de 2 s em 4K.
4. Confere pelos quadros (`quadros.js`) e pelas medidas; grava a `resposta` com o que fez e os números.
5. **Exportar faixas (Premiere):** o `exportar.js` lê o `COR.json` e põe o Lumetri com a receita em cada corte e em cada trecho da "Filmagem com movimentos". **CapCut:** ele não recebe efeito pronto, então a "Filmagem com movimentos" sai já com a cor (desde 17/12/2026: o `exportar.js` usa as cópias de `assets/cor/` e gera as que faltam); o `1 - Cortes` e os `Cortes soltos` continuam sem cor.
6. **MP4 final, já pronto para o botão (17/12/2026):** quando o editor fecha a cor (aprovou a prova ou a rodada de cor terminou), deixe as cópias em resolução cheia prontas, em segundo plano e avisando numa linha:

   ```bash
   node "<EditClau>/exportar-mp4.js" "<pasta do projeto>" --so-cor
   ```

   Enquanto a cor ainda está sendo ajustada, fique só na prévia leve: as cópias cheias demoram e ocupam disco. Se depois mudar um corte, um take ou a receita, não precisa refazer: o *Exportar MP4* confere e refaz sozinho só o que mudou. Não gere `assets/cor/` à mão nem troque `previa` → `cor` no HTML.

## Limites conhecidos

- **Conferido no Premiere (07/12/2026):** o XML com a receita (LUT, correção básica, curva RGB, vinheta) abre com os valores certos no Lumetri de cada clipe.
- O EffectCraft recria o Lumetri: o LUT sai exato; os controles devem ficar muito próximos do Premiere, mas não idênticos. Para calibrar, comparar um quadro exportado do Premiere com a mesma receita.
- Lumetri **sem LUT** (correção em HLG/Rec.709): gravado igual à amostra do Premiere (07/12/2026).
- **Rodas no Premiere conferidas (07/12/2026):** mesmo quadro no Premiere e no EditClau com sombras azuis e realces laranja: sombras 215° × 213°, saturação 21,7 × 22,5, frio 25,7 × 25,5 (a força nas sombras saiu um pouco maior no EditClau, 52 × 39, com recorte e quadro não idênticos). Os tons criativos usam o mesmo formato.
- **Matiz × saturação no Premiere (07/12/2026):** medido numa faixa com todas as cores. O Premiere vai de −1 a 1 (o EffectCraft, de 0 a 1 com 0,5 neutro), e o `cor.js` grava o desvio dobrado. Conferido com o XML novo: verde puro 0,02 no Premiere × 0,04 no EditClau (original 0,63). A curva do Premiere é mais larga e suave: a mudança chega mais aos vizinhos (amarelo-esverdeado, verde-água) e o pico é um pouco menor que no EditClau. Para mexer numa cor só, ponha os pontos neutros mais perto.
- A cópia da prévia pode sair 1 quadro mais curta que a origem (fica dentro da sobra de 0,5 s do corte).
