# Regras da equipe: recortar a pessoa (texto atrás de quem fala)

`recorte.js` recorta a pessoa de um trecho da gravação e entrega um **WebM VP9 com fundo transparente**. No HyperFrames ele vai **por cima** da filmagem, e o que fica entre os dois (título, gráfico, forma) aparece **atrás** da pessoa. Tudo local e grátis: EffectCraft portátil (recorte por IA com o SAM 2.1 da Meta) + ffmpeg. Não usa gerador de IA externo nem serviço pago.

## Quando usar

- Título, palavra-chave ou gráfico que passa atrás da cabeça ou do corpo de quem fala.
- Só no trecho do efeito pedido (regra da gravação limpa): o recorte tem o tempo exato do trecho, nunca o vídeo inteiro.
- Até 600 quadros por vez (20 s a 30 fps). Trecho maior: faça em partes com `--inicio`/`--duracao`.

## Reserva: recorte do HyperFrames

Se o EffectCraft não estiver no PC ou o antivírus barrar o `effectcraft-cli.exe`: `npx hyperframes remove-background "<trecho>.mp4" -o "<projeto>/assets/recorte-<nome>.webm" --quality best` (modelo u2net_human_seg, quadro a quadro, só pessoa, sem ponto nem caixa; baixa o modelo na primeira vez, peça licença). Avise o editor que a borda tende a tremer mais. O EffectCraft continua sendo o padrão (escolhido pelo editor em 29/11/2026, sem teste lado a lado).

## Passo a passo (Claude)

1. **Teste rápido** (≈12 s), sem gastar o recorte longo:
   ```bash
   node "<EditClau>/recorte.js" "<gravação>" --saida "<projeto>/assets/recorte-<nome>.webm" --inicio <s> --duracao <s> --so-teste
   ```
   Abra o `<saída>.teste.png` (o que ficou visível sobre rosa, com grade de 100 px) e confira: **cabeça, cabelo, braços e mãos vieram? o fundo ficou de fora?** A conta do script só pega erro grosso (pegou o fundo, vazio, cheio demais); braço faltando só se vê olhando.
2. Se não ficou bom: `--quadro` grava `<saída>.quadro.png` (1º quadro com grade: branco a cada 100 px, amarelo a cada 500 px, já na largura de trabalho, padrão 1080) para escolher:
   - `--ponto x,y`: um ponto **em cima da pessoa** (o peito costuma ser o mais seguro);
   - `--caixa x0,y0,x1,y1`: a caixa em volta da pessoa **inteira**, braços incluídos, e **até a borda de baixo** quando ela sai por baixo do quadro.
   Rode o `--so-teste` de novo com eles até o teste ficar bom.
3. **Recorte** (≈2 min para 3 s neste notebook): o mesmo comando sem `--so-teste`. Grava `<saída>.webm`, `<saída>.webm.json` (trecho, ponto, caixa, modelo, cobertura, tempos) e mantém o `<saída>.teste.png`.
4. **No HyperFrames**: três camadas no mesmo tempo do trecho: filmagem (`z-index` 1) → o que vai atrás (2) → `<video class="clip" src="assets/recorte-<nome>.webm" muted playsinline>` (3). O `data-start` do recorte é o tempo do trecho na composição, que corresponde ao `--inicio` na gravação. O texto atrás leva `data-layout-allow-occlusion` (é de propósito); o `check` então só informa `text_occluded`.
5. Confira pelos quadros (`hyperframes snapshot --at …`) que a borda não deixa halo e que o texto continua legível com a cabeça na frente; diga ao editor o que conferiu.

## Padrões e limites (medidos em 29/11/2026, vídeo de teste, uma pessoa falando, i5 de 8 GB)

- Sem `--ponto`/`--caixa`: ponto no centro, a 70% da altura; caixa de 4–96% da largura, de 20% da altura até a borda de baixo. Serve para quem fala de frente para a câmera. Caixa do quadro inteiro faz o SAM pegar **a parede** (o script barra); caixa estreita (12–88%) **cortou os braços**.
- Tempo: teste ~12 s; recorte de 90 quadros ~55 s; exportar 90 quadros ~50 s (2 em paralelo, `--workers`); total ~2 min 10 s para 3 s. WebM de ~1,5 MB.
- Qualidade: borda firme sem tremer; fios soltos de cabelo se perdem e pode ficar um fio claro da parede numa parte da borda; vãos pequenos (entre braço e corpo) podem guardar um pedaço do fundo. Bom para rede social; close de cabelo solto ainda não.
- Não testado: fundo movimentado, pessoa andando, duas pessoas, plano aberto.

## Por dentro

- `recorte.js` corta o trecho com o ffmpeg (largura 1080, sem som; o original nunca é tocado), roda no EffectCraft `roto.model.select` → `file.import` → `objectMatte.apply` (ponto + caixa) → `objectMatte.propagate` → `objectMatte.freeze`, renderiza cada quadro com `render-frame --transparent` e junta os PNGs em VP9 `yuva420p` com o ffmpeg. Pasta temporária `.recorte-tmp-*` ao lado da saída, apagada no fim (`--manter` guarda).
- **Defeito do EffectCraft 0.25.1:** o render completo (`effectcraft-cli render`, em WebM, ProRes ou PNG) sai **100% transparente** quando a camada tem Object Matte; o `render-frame` sai certo. Por isso o script exporta quadro a quadro. Numa versão nova, teste o `render` direto antes de trocar.
- No teste do 1º quadro, `track:false` não calcula a máscara antes de salvar (sai vazio); o script acompanha 2 quadros.
- Antivírus: o script só chama `effectcraft-cli.exe`, `ffmpeg` e `ffprobe` direto (spawn, sem shell).

## Instalar num PC

**Pelo kit (em teste, 29/11/2026):** em Configuração → Gerar instalador, marque *EffectCraft com os modelos SAM 2.1 e MediaPipe (em teste)* (vem desmarcado; ~271 MB, só o `effectcraft-cli.exe` e os modelos, copiados deste PC, sem baixar nada). O `Instalar EditClau.cmd` descompacta em `%LOCALAPPDATA%\EditClau\ferramentas\effectcraft\` com o `tar.exe`. Num PC da empresa, confira primeiro com o `--so-teste` se o antivírus deixa o `effectcraft-cli.exe` rodar.

**À mão** (PC que já tem o EditClau, sem kit novo):

1. Baixe `effectcraft-0.25.1-windows-x64-portable.zip` (94 MB) em github.com/storytold/effectcraft/releases (versão estável v0.25.1), confira o SHA256 com o `SHA256SUMS.txt` da mesma página e descompacte em `%LOCALAPPDATA%\EditClau\ferramentas\effectcraft\` (os `.exe` direto nessa pasta, junto do `portable.txt`). Sem instalar nada no Windows.
2. Modelo SAM 2.1 Tiny (156 MB, Apache-2.0): o app não baixa sozinho. Baixe `https://huggingface.co/facebook/sam2.1-hiera-tiny/resolve/de431c4043854a71d8101e17995dfe596bf101a5/model.safetensors`, confira o SHA256 `48c14467e5cf9e51870511feb72c89688e82dd74523142c0538b663e193ac2a7` e instale:
   ```bash
   "%LOCALAPPDATA%/EditClau/ferramentas/effectcraft/effectcraft-cli.exe" --empty exec roto.model.install --params '{"path":"<caminho do model.safetensors>","id":"sam2.1-hiera-tiny","wait":true}'
   ```
   O modelo fica em `effectcraft\EffectCraftData\models\`.
3. Antes de baixar, peça licença ao editor (nome, origem e tamanho de cada arquivo). Outro lugar do executável: variável `EFFECTCRAFT_CLI`.
