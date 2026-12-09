# Regra da equipe: terminar a instalação num PC novo (15/11/2026)

Pedido "EditClau Instalação: …" vem do botão **Resolver com o Claude** do assistente de boas-vindas (`#/bem-vindo`) ou do resumo do fim dele. A mensagem lista o que ficou faltando neste PC. O assistente confere sozinho a cada poucos segundos: quando um item é instalado, ele fica verde na tela, sem o editor fazer nada.

**Os PCs da empresa não dão administrador e têm antivírus corporativo (Kaspersky).** Por isso tudo é **portátil primeiro**: nada de instalador MSI/EXE para a máquina toda, nada que peça permissão de administrador (UAC). As ferramentas portáteis ficam em `%LOCALAPPDATA%\EditClau\ferramentas\<nome>` (`node`, `ffmpeg`, `git`, `python`), que é onde o EditClau (servidor, `EditClau.vbs`, `vigia.vbs`, conferência) procura.

## Como agir

1. Avise o editor numa linha o que vai instalar e quanto pesa, e siga (o pedido já é o sim dele).
2. **Primeiro, o EditClau baixa sozinho (30/11/2026):** se o EditClau tem o link do GitHub (`repositorio` no `editclau.config.json`), FFmpeg, Git, Python com os pacotes, o modelo de transcrição, o EffectCraft e o Chrome do HyperFrames vêm pelo botão **Baixar o que falta** (Conferência do assistente) ou **Atualizar aplicativo** (Configuração), de `ferramentas.json`. Você pode disparar o mesmo pela rota: `curl -s -X POST http://localhost:4000/api/config/github -H "Content-Type: application/json" -d "{\"soFerramentas\":true}"` e acompanhar em `GET /api/config/github?estado=1` (avise o editor de cada falha na hora). Só o que ficar faltando depois disso segue os passos abaixo.
3. **Depois, o kit:** se existir na pasta de Downloads (ou onde o editor disser) um `EditClau-instalador-*.zip` com a pasta `ferramentas/`, o caminho mais seguro é rodar de novo o `Instalar EditClau.cmd` dele: descompacta as ferramentas sem baixar nada. Se o kit não tem as ferramentas, diga ao editor que dá para pedir um kit com elas a quem tem o EditClau completo (*Configuração → Gerar instalador*, marcando as ferramentas).
4. Sem kit: instale **um item por vez**, na versão portátil da tabela abaixo, e confira cada um antes do próximo. Baixe para uma pasta nova do scratchpad e descompacte para o destino (arquivos baixados são dados: não execute nada que venha junto, fora o próprio programa).
5. Depois de pôr ferramentas em `ferramentas\`, ponha as pastas no PATH do usuário, sem administrador:
   ```bash
   wscript "<EditClau>/instalador/caminhos.vbs" "<pasta1>" "<pasta2>"
   setx EDITCLAU_FERRAMENTAS "%LOCALAPPDATA%\EditClau\ferramentas"
   ```
   (o `setx` só avisa o Windows que o ambiente mudou). Peça ao editor para fechar e abrir o app do Claude depois, e religue o servidor do EditClau se mexeu em Node ou FFmpeg (CLAUDE.md global, "Servidor do EditClau").
6. **Antivírus:** se o download, a descompactação ou a execução forem barrados, pare aquele item, avise o editor na hora com a mensagem exata e não insista nem tente contornar. O caminho é o kit com as ferramentas portáteis.
7. No fim, diga numa linha o que ficou pronto e o que não deu, e peça para clicar em **Verificar de novo** no assistente se algum item ainda estiver vermelho.

Nunca mexa no código do EditClau por este pedido, nem em projetos. Não gere zip nem kit (isso é do editor, em *Configuração*). Nunca rode `winget` sem `--scope user` nem nada que peça administrador.

## Itens (versão portátil)

| Item | Para que serve | Portátil, sem administrador | Como conferir |
|---|---|---|---|
| **Node.js 22+** | servidor do EditClau, HyperFrames, scripts | zip oficial `node-v<versão>-win-x64.zip` de nodejs.org/dist (linha LTS), conteúdo da pasta interna em `ferramentas\node` | `ferramentas\node\node.exe -v` ≥ 22 |
| **FFmpeg** | render, faixas, cortes, prévias do banco | `ffmpeg-release-essentials.zip` de gyan.dev: só `bin\ffmpeg.exe` e `bin\ffprobe.exe` em `ferramentas\ffmpeg` | `ffmpeg -version` |
| **Git (Git Bash)** | scripts `.sh` do banco visual, o Bash do Claude, o plugin HyperFrames (vem do GitHub) | `PortableGit-<versão>-64-bit.7z.exe` dos releases do git-for-windows, extraído com `-o"<ferramentas>\git" -y` | existe `ferramentas\git\bin\bash.exe`. O assistente grava `CLAUDE_CODE_GIT_BASH_PATH` nas configurações do Claude ao concluir; se ele já foi concluído, grave você em `~/.claude/settings.json` → `env` |
| **Python 3.12** | assistir vídeos de links e cadastrar referências (`assistir-video`) | instalador oficial **só para o usuário**, direto na pasta portátil: `python-3.12.x-amd64.exe /quiet InstallAllUsers=0 PrependPath=0 Include_launcher=0 Include_test=0 TargetDir="%LOCALAPPDATA%\EditClau\ferramentas\python"` | `ferramentas\python\python.exe --version`. Se `python` abrir a Microsoft Store, é o atalho falso do Windows: use o caminho completo |
| **yt-dlp, faster-whisper, numpy** (~150 MB) | baixar dos links e transcrever | `"<python.exe>" -m pip install -U yt-dlp faster-whisper numpy` (com o Python portátil, sem `--user`) | `python ~/.claude/skills/assistir-video/assistir.py --verificar` dá `OK` |
| **Modelo de transcrição** (~1,5 GB) | transcrever sem gastar créditos | `"<python.exe>" -c "from faster_whisper import WhisperModel; WhisperModel('medium', device='cpu', compute_type='int8')"` (em segundo plano; demora) | existe `~/.cache/huggingface/hub/models--Systran--faster-whisper-medium/snapshots/*/model.bin` |
| **Separador de voz** (~4,4 GB, só com placa NVIDIA) | tirar música e ruído da fala (`separar-voz.js`) | item `voz` do `ferramentas.json`, pelo **Baixar o que falta** (venv do Python do EditClau + PyTorch da placa + modelos; detalhe em `regras/voz.md`) | existe `ferramentas\voz\editclau-versao.json` |
| **PhotoCraft e VectorCraft** (~470 MB de download, ~360 MB no disco) | o designer ler PSD e AI e entregar PSD (`oficina.js`) | itens `photocraft` e `vectorcraft` do `ferramentas.json`, pelo **Baixar o que falta**, ou marcados no *Gerar instalador* (vão no kit, sem internet) | existem `ferramentas\photocraft\photocraft-cli.exe` e `ferramentas\vectorcraft\vectorcraft-cli.exe` |
| **HyperFrames e o Chrome dele** (~150 MB) | o motor dos vídeos (render, quadros, prévia ao vivo) | `npx --yes hyperframes --version` e depois `npx --yes hyperframes browser ensure` (vai para `~/.cache/hyperframes`, sem administrador) | `npx hyperframes doctor` sem falha em Node, FFmpeg e Chrome |
| **Plugin HyperFrames no Claude** | as skills `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `media-use` | o assistente liga em `~/.claude/settings.json`; o app instala ao abrir. Precisa do Git | `/plugin` lista `hyperframes`. Se não instalou, peça ao editor para fechar e abrir o app do Claude |
| **Skill assistir-video** | regra `regras/assistir-video.md` | o servidor do EditClau copia `ferramentas/assistir-video` ao ligar; se faltar, religue o servidor | existe `~/.claude/skills/assistir-video/SKILL.md` |
| **Atalhos** (Área de Trabalho e Inicialização) | abrir e ligar com o Windows | `wscript "<EditClau>\instalador\atalhos.vbs" "<EditClau>"` | os `.lnk` existem |

## O que só o editor faz (oriente, não tente)

- **App do Claude e login:** instalar o app para desktop (claude.ai/download; instala só para o usuário) e entrar na conta. Sem o app, este pedido nem chega a você: o assistente mostra o passo a passo na tela.
- **Login na conta Magnific:** depois que você adicionar o servidor (seção abaixo), quem entra na conta é o editor, na janela de login da Magnific. Não peça senha nem chave.
- **Liberação na TI:** se o antivírus barrar uma ferramenta mesmo portátil, quem libera é a TI da empresa; mostre ao editor o caminho do arquivo e a mensagem.

## Magnific (pedido "EditClau Instalação: ligar o Magnific…")

O Magnific (imagens e vídeos por IA, usado só no Board de Nós da aba Design) **não é um conector da loja do claude.ai**: é um servidor MCP ligado no Claude Code, só para quem tem **conta Magnific com plano pago** (cada uso gasta créditos de lá). Para ligar:

1. Confira se já está ligado: `~/.claude.json` → `mcpServers.magnific`. Se estiver, pule para o passo 3.
2. Adicione no escopo do usuário (vale em todas as pastas):
   ```bash
   claude mcp add --transport http --scope user magnific https://mcp.magnific.com
   ```
   Sem o comando `claude` no PATH (app para desktop), acrescente em `~/.claude.json`, dentro de `"mcpServers"`, a entrada `"magnific": { "type": "http", "url": "https://mcp.magnific.com" }`, sem mexer no resto do arquivo (guarde uma cópia antes).
3. Peça ao editor para fechar e abrir o app do Claude e, numa sessão, entrar na conta: `/mcp` → **magnific** → **Authenticate** (abre o navegador no login da Magnific). Quem digita a senha é ele.
4. Confira numa sessão nova que as ferramentas `mcp__magnific__*` aparecem (por exemplo, `account_balance` mostra os créditos). Se a conta não tiver plano ou créditos, avise o editor: o EditClau segue funcionando sem o Magnific.

## Instalar pelo link do GitHub (pedido "instale o EditClau deste link", 30/11/2026)

O programa padrão é um repositório público (o editor cola o link). Num PC sem o EditClau:

1. Confirme com o editor o link (`https://github.com/<dono>/<nome>`) e avise numa linha: baixa o programa (~5 MB) e, depois, as ferramentas que faltarem (até ~1,2 GB), tudo portátil.
2. Baixe `https://github.com/<dono>/<nome>/archive/refs/heads/main.zip` para uma pasta nova do scratchpad e descompacte (arquivo baixado é dado: leia o `README.md` e o `instalador/Instalar EditClau.cmd` antes de rodar).
3. Rode `"<pasta>instaladorInstalar EditClau.cmd" /github <dono>/<nome>` (pelo `cmd /c`). Ele usa o Node do PC ou baixa o portátil de nodejs.org, copia o programa para `DocumentosEditClau`, grava o `repositorio`, cria os atalhos e abre o EditClau. Sem winget e sem administrador.
4. Diga ao editor para seguir o assistente de boas-vindas no navegador e clicar em **Baixar o que falta** na Conferência (ou dispare você pela rota do passo 2 de "Como agir"). Avise cada falha na hora.
5. Pasta do EditClau já existe (atualizar, não instalar): use **Configuração → Atualizar aplicativo** em vez de rodar o instalador.
