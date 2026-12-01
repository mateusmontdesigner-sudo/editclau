# Regras da equipe: trecho isolado (29/10/2026)

Ler ao receber "EditClau: refazer só um TRECHO …".

Quando só um pedaço do vídeo muda (ex.: entrou uma fala nova num ponto), o editor marca I/O na revisão e o EditClau cria `<projeto>/trechos/<nome>/`, um projeto HyperFrames à parte com `TRECHO.json` (`ini`, `fim`, `pedido`, `referencia`).

- Mexa só na pasta do trecho (o 0 dele = `ini` do vídeo inteiro).
- `compositions/` são cópias.
- `assets/` é a pasta do vídeo inteiro ligada por junção: acrescente arquivos novos, nunca altere nem apague os existentes, e nunca apague a pasta do trecho com `rm -r` sem desligar a junção antes.
- Abra a `referencia` antes de mexer.
- Ajuste o `data-duration` do root se a duração mudar.
- Publique com `previa.js "<pasta do trecho>"`.
- **Nunca junte o trecho ao vídeo inteiro** (não grave o trecho no `index.html` do vídeo inteiro nem renderize os dois num arquivo só), nem ofereça. Ele continua sendo entregue sozinho, em faixas, pelo "Exportar faixas" da revisão do trecho.
- **Faixas do vídeo inteiro com o trecho no lugar (09/11/2026, pedido do editor):** "Exportar faixas" completo do vídeo inteiro para o **Premiere** exporta também cada trecho e monta a sequência com ele no lugar: as faixas originais são cortadas no XML no intervalo `ini`–`fim` e as do trecho entram em trilhas próprias ("Trecho nome · …"), com os arquivos em `Trecho - nome/` dentro da entrega (hardlink). Nada é renderizado junto: cada faixa segue separada. CapCut (sem XML) e exportação parcial não fazem isso.

As regras de `regras/montagem.md` valem dentro do trecho também.

**Revisão do vídeo inteiro com trecho (09/11/2026):** a revisão abre o "Vídeo inteiro" sempre com o trecho tocando no lugar dele (a aba "Original", sem o trecho, saiu do fluxo). Em Ao vivo, o trecho também toca ao vivo, direto do código dele, e recarrega sozinho quando ele muda; só em "Último render" o Vídeo inteiro usa o MP4 da prévia do trecho. Nota da revisão do vídeo inteiro que cai entre `ini` e `fim` de um trecho é do **projeto do trecho**: aplique lá (tempo no trecho = tempo da nota − `ini`) e confira com `quadros.js` na pasta do trecho; o `index.html` do vídeo inteiro não aparece nesse pedaço. O pedido da revisão já diz quais notas caem em cada trecho.
