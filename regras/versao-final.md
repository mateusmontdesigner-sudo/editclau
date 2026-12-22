# Regras da equipe: exportar o MP4 final

**Em projeto HyperFrames o botão "Exportar MP4" exporta sozinho, sem o Claude** (17/12/2026): o EditClau confere a gravação limpa, roda o `exportar-mp4.js` (cor incluída), mostra a barra com o ✕ para cancelar e registra o `exportacao.mp4`. O Claude só recebe o pedido abaixo quando o projeto não é HyperFrames, quando o editor clica em **Pedir ajuda ao Claude** numa exportação que falhou (a mensagem traz o motivo: resolva a causa primeiro) ou quando pede a exportação na conversa.

Ler ao receber "EditClau: exportar o MP4 final do projeto …" (mensagens antigas dizem "versão final APROVADA", tratar igual). **Exportar não aprova nem finaliza o vídeo** (09/11/2026): o editor costuma continuar em outro programa; fica só a tag "Exportado" e o aviso. O `REVISAO.json` pode ter `exportacao.pedido` (ou o `aprovacao` antigo).

1. Não altere nada no projeto nem publique prévia nova: exporte a prévia atual como está. Antes, rode `node "<EditClau>/limpeza.js" "<pasta>"` (gravação limpa, 15/11/2026): se acusar item ✗ (grão, vinheta, véu, grade de cor ou HUD por cima da filmagem fora do trecho do efeito), pare e avise o editor numa linha com a lista, perguntando se limpa antes ou exporta assim mesmo.
2. Exporte o arquivo final em qualidade máxima **pelo `exportar-mp4.js`** (14/12/2026), em segundo plano e avisando o editor que o andamento aparece no botão *Exportar MP4* da revisão (vira barra com a porcentagem):

   ```bash
   node "<EditClau>/exportar-mp4.js" "<pasta do projeto>" "<pasta de entrega>"
   ```

   Ele troca `previa` → puros (`cortes`, `cenas` ou `material`, e o upscale conferido) só durante o render, roda o `npx hyperframes render`, volta os HTML (também se falhar ou for interrompido) e grava o MP4 na raiz da entrega com o nome do projeto (o de mesmo nome vira `-v1`…). Com `COR.json` ou `<video data-lut>` ele mesmo usa (e gera, se faltarem) as cópias com cor de `assets/cor/`. Só faça à mão (troca `previa` → `cortes` e `npx hyperframes render`) se o script não servir, e aí diga na resposta que o editor ficou sem a barra. O destino é a **pasta de entrega que a mensagem do EditClau informa** (linha `Pasta de entrega:`). **Tudo o que é entrega da versão aprovada mora nessa pasta `Entrega`, que é exclusiva disso** (29/10/2026): o MP4 final na raiz dela (`Entrega/<nome>.mp4`) e as faixas em `Entrega/Faixas Premiere/` e `Entrega/Faixas CapCut/`. Não pergunte onde salvar, não invente outra pasta e nunca use `exportar/`; se a pasta não existir, crie. Se já existir um arquivo com o mesmo nome, renomeie o antigo com sufixo de versão (`-v1`, `-v2`…) em vez de apagar. Mensagem antiga, sem essa linha: use a `Entrega` ao lado da pasta do projeto se ela já existir (peça com várias composições, ex.: `02 Encerramento …/Entrega` + `02 Encerramento …/card-final`), senão `Entrega` dentro da pasta do projeto.
3. Confira o arquivo (duração, resolução, áudio; leia a linha "Som:" ou "⚠ Som:" do log do `exportar-mp4.js`: ele confere o volume contra trechos curtos e corrige sozinho quando o filme inteiro sai mais baixo por igual; com "⚠ Som:", avise o editor antes de dar como pronto) e registre no `REVISAO.json`: `exportacao.mp4 = { em: <ISO>, arquivo: <caminho completo> }` (mantenha o resto de `exportacao`) e atualize `atualizado`. O EditClau passa a mostrar "Exportado ✓" e avisa na revisão.

"Exportar faixas" (Premiere/CapCut) é feito pelo próprio EditClau, não aprova nada e não manda mensagem ao Claude.

**Projeto com cor do colorista (07/12/2026; automático desde 17/12/2026):** com `COR.json` na pasta, o render final não sai dos puros sem cor. O `exportar-mp4.js` confere a cópia em resolução cheia de cada take em `assets/cor/`, aproveita as que valem, refaz só as que ficaram velhas (receita, LUT ou take mudou) e troca `previa` → `cor` durante o render. Não gere nem troque à mão.

**Decupagem (09/11/2026):** cena sem silêncios cortados tem o puro em `assets/cenas/` (não em `cortes`): troque `previa` → `cenas` nesse caso. Se `decupagem.upscale` no `MONTAGEM.json` tiver o arquivo com `ok: true`, o render final usa o arquivo de upscale (`arq`, em `Decupagem/Upscale/`) no lugar do puro.

**Sem o HyperFrames: render de reserva pela janela (22/12/2026).** Só quando o `npx hyperframes` estiver barrado (antivírus acusando o `hyperframes.mjs`, render que cai em 1 s ou sai sem vídeo, `hyperframesBarrado()` verdadeiro) e o editor precisar do MP4: avise numa linha que vai pelo caminho de reserva e rode

```bash
node "<EditClau>/render-janela.js" "<pasta do projeto>"            # grava na pasta de entrega, como o exportar-mp4.js
node "<EditClau>/render-janela.js" "<pasta>" --conferir 3.5,60,163  # antes, se quiser: só PNGs desses tempos
```

A janela do EditClau (o `electron.exe` das ferramentas) desenha quadro a quadro com o runtime de `vendor/hyperframes` (o mesmo da revisão ao vivo) e o ffmpeg codifica; não abre o programa do HyperFrames nem mexe no HTML. Os vídeos que o navegador não toca viram cópias (dos puros; com cor, das de `assets/cor/`) num cache em `%LOCALAPPDATA%\EditClau\render-janela`. A primeira vez leva uns 3 min de cópias; depois, ~2,5 s por segundo de vídeo com 3 partes. Confira e registre como no passo 3 (diga na resposta que saiu pela janela e que o editor ficou sem a barra). Imagem igual ao render do HyperFrames (SSIM 0,998 num projeto de aula). Não faz a régua de volume do exportar-mp4.js (o som é mixado direto, sem o defeito que ela corrige). Projeto com cor e sem as cópias de `assets/cor/`: ele para e pede `node exportar-mp4.js "<pasta>" --so-cor` antes. Se o antivírus acusar a janela também, pare e avise: não há outra saída escondida.
