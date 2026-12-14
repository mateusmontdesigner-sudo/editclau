# Qualidade: autorrevisão antes de entregar

Rode **sempre**, ao terminar uma montagem, uma rodada de notas ou uma arte, olhando os quadros reais (`quadros.js … depois` em vídeo; os PNGs em arte) e a medição automática:

```bash
node "<pasta do EditClau>/qualidade.js" "<pasta do projeto>"            # completa (com contraste), antes de entregar
node "<pasta do EditClau>/qualidade.js" "<pasta do projeto>" --rapido   # sem contraste; o quadros.js … depois já roda esta
```

Ela mede, com a composição rodando e sem render: tempo de cada bloco de texto na tela, caracteres por segundo, linhas por bloco, palavrinha sozinha, margem lateral de 100 px e áreas seguras do 9:16; o contraste WCAG e o texto vazando (pelo `hyperframes check`); o áudio da última prévia (`audio.json`) e a gravação limpa. **✗ = erro** (corrija); **! = aviso** (padrão da base: confira contra o gosto do editor e o briefing antes de mudar); o que aparecer em "Não medido" vai para a resposta como não conferido. Elemento de propósito passa com `data-qualidade="ok: motivo"`. Limites do gosto do editor podem ir em `qualidade-limites.json` na skill pessoal dele (ex.: `{"linhasMax": 3}`).

Escreva na resposta:

- **Conferi:** o que você viu no quadro ou mediu.
- **Não consegui conferir (precisa ouvir/assistir):** o que depende de som, fluidez ou emoção.

Item que falhar: corrija antes de entregar. Depois desta lista, rode também o checklist da skill pessoal do editor (ele vence onde for mais exigente) e o de `banco-visual/fichas/acabamento.md` (movimento e som).

## Medível (o `qualidade.js` checa sozinho)

- [ ] **Áudio:** voz/mix a −14 LUFS (rede social) com pico ≤ −1 dBTP; trilha abaixo da voz; SFX audíveis e abaixo da voz.
- [ ] **Leitura:** legenda ≤ ~17 caracteres/s; nenhum bloco abaixo de 2 s (o normal é 2–3 s) nem acima de 7 s; ≥ 2 quadros entre blocos.
- [ ] **Linhas:** até 2 por bloco e ≤ ~42 caracteres por linha (padrão; o estilo pode mudar); nenhuma palavrinha sozinha.
- [ ] **Margens:** nada a menos de 100 px das bordas laterais; em 9:16 para rede social, texto importante entre y ≈ 250 e y ≈ 1580.
- [ ] **Contraste:** texto ≥ 4,5:1 (≥ 3:1 só a partir de ≈ 66 px regular ou ≈ 52 px negrito na base 1080) no quadro mais claro e no mais escuro do trecho.
- [ ] **Gravação limpa:** `limpeza.js` sem item ✗ (regra completa em `regras/montagem.md`).

## Visual (conferir nos quadros)

- [ ] Texto = fala, na hora da fala; nada vazando de pílula, forma ou card; sequências iguais.
- [ ] Nada em cima do rosto; uma animação por vez; nenhum resto de animação antes de começar.
- [ ] Hierarquia clara (uma informação principal por tela); duas fontes, por padrão.
- [ ] Ícones lendo como a palavra falada, no mesmo estilo; nenhuma imagem repetida sem propósito; b-roll conversando com a fala.
- [ ] Sem preto e branco e sem borda dura, a não ser que o estilo peça.
- [ ] **Padrão mudado?** Todo número de estilo que você mudou (pelo estilo, briefing, tipo de vídeo ou editor) está dito na resposta, com o motivo. (Curvas, cascata, motion blur, "cara de IA" e som por evento: checklist de `acabamento.md`, seção 9.)

## Corte e estrutura

- [ ] Sem hesitação; pessoa entra falando; palavras curtas da transcrição conferidas no áudio; zero tela preta.
- [ ] Sem respiração nas emendas: nenhum trecho mantido entre a voz e a próxima palavra com ar acima do silêncio da sala e grave fraco (nem pedacinho de ar sobrando entre dois cortes).
- [ ] Rede social: gancho nos primeiros 1–3 s e mensagem que funciona sem som.
- [ ] Abertura ≤ 10 s; sem encerramento que ninguém pediu.

## Entrega

- [ ] Faixas separadas (voz, trilha, SFX, gráficos); filmagem sem cor nem recorte.
- [ ] Resposta com as decisões, os números e o que ficou de fora.
