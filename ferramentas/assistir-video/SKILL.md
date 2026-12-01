---
name: assistir-video
description: Assistir um vídeo de qualquer link (Instagram, Reels, YouTube, Shorts, TikTok, Facebook, X, Vimeo e outros) sem gastar créditos, tudo local (yt-dlp + ffmpeg + faster-whisper). Use SEMPRE que o editor mandar um link de vídeo e pedir para assistir, analisar, resumir, transcrever, comentar ou usar como referência, em vez do vidIQ, Magnific ou outro serviço pago.
---

# Assistir vídeo (grátis, local) — ferramenta da equipe do EditClau

Esta skill é instalada e atualizada pelo servidor do EditClau (cópia de `EditClau/ferramentas/assistir-video/`). Não edite aqui: edite no EditClau, que ele recopia ao ligar. Regra completa: `EditClau/regras/assistir-video.md`.

Não use `vidiq_watch_shortform_content`, `vidiq_video_watch`, `video_analyze` do Magnific nem outro serviço que gasta crédito para assistir vídeo. Só recorra a um pago se este script falhar e o editor autorizar.

## 1. Primeiro uso no PC: conferir o que falta

**Qual Python:** se existir `%LOCALAPPDATA%/EditClau/ferramentas/python/python.exe` (o Python portátil do instalador do EditClau, já com os pacotes, usado nos PCs da empresa sem administrador), use esse caminho no lugar de `python` em todos os comandos abaixo, inclusive no `pip`. Senão, `python`.

```bash
python "$HOME/.claude/skills/assistir-video/assistir.py" --verificar
```

- `OK` → siga para o passo 2.
- `FALTA` com itens `pip:` → avise o editor numa linha o que vai instalar (yt-dlp ~3 MB, faster-whisper ~100 MB; o modelo de transcrição baixa ~470 MB sozinho na primeira transcrição) e, com o sim dele, rode o comando `Instalar:` que o script imprimiu.
- `python` não encontrado → peça ao editor para instalar o Python 3.12 (python.org, marcando "Add python.exe to PATH") e tente de novo. Se o `python` abrir a Microsoft Store, é o atalho falso do Windows: o Python não está instalado.
- Falta `ffmpeg` → é requisito do EditClau; avise o editor.

## 2. Assistir

```bash
python "$HOME/.claude/skills/assistir-video/assistir.py" "<link>"
```

Opções: `--quadros 36` (máximo de quadros; suba para vídeos longos ou com muito detalhe), `--modelo small` (whisper: `tiny`/`base` mais rápidos, `medium`/`large-v3` mais precisos), `--navegador edge` (login do navegador), `--saida <pasta>`.

Rode em segundo plano se o vídeo passar de ~5 min (transcrição local demora). A última linha imprime `PASTA=<caminho>`.

## 3. O que ler depois

1. `resumo.md`: título, autor, duração, legenda/descrição do post e a transcrição com tempos.
2. `folhas/folha##.jpg`: folhas de contato 3x3 (9 quadros cada, na ordem, da esquerda para a direita e de cima para baixo). Leia todas as folhas com o Read: é o jeito barato de "ver" o vídeo.
3. `quadros/q###_MM-SS.jpg`: quadros soltos em 480 px, para ampliar um momento (texto pequeno na tela, código, detalhe de interface).

A transcrição do whisper erra nomes próprios e termos técnicos (ex.: "Tox Spotify" = "toca Spotify"); corrija pelo contexto e pelos quadros.

## Problemas comuns

- **Pede login (Instagram/Facebook privado, idade, "login required")**: o script já tenta sozinho com o login do Chrome, Edge e Firefox. O Chrome novo costuma bloquear a leitura dos cookies; se falhar, peça ao editor para entrar no site pelo Edge ou Firefox e rode com `--navegador edge`.
- **Site mudou e o yt-dlp quebrou**: `python -m pip install -U yt-dlp` e tente de novo.
- **Antivírus bloqueou** o download ou o Python: avise o editor na hora, com a mensagem, e não insista.
- **Vídeo sem fala**: a transcrição sai vazia; analise só pelos quadros e pela descrição.
- Avise o editor na hora se baixar ou transcrever travar ou demorar fora do normal.

Os arquivos ficam na pasta temporária do Windows (`%TEMP%/assistir-video/`); não são entrega de nenhum projeto e não vão para `renders/editclau/`.
