# EditClau

Central de edição de vídeo com o Claude: você decide e revisa por frame, o Claude edita (HyperFrames), e o EditClau organiza o pedido, mostra o resultado e entrega as faixas para o Premiere ou o CapCut. Roda no próprio PC (Windows), em `http://localhost:4000`.

Este repositório é o **programa padrão**, igual para todos: não traz nada de nenhum editor. O gosto, as lições, o banco visual e as marcas de cada um ficam no **perfil** dele (*Configuração → Meu perfil*).

## Requisitos do PC

| | Mínimo | Recomendado | O que muda |
|---|---|---|---|
| Sistema | Windows 10 ou 11, 64 bits | Windows 11 | não roda em Mac |
| Memória | 8 GB | 16 GB | acima de 12 GB o render usa vários processos em paralelo |
| Processador | 4 núcleos (i5 ou Ryzen 5) | 8 núcleos | velocidade do render e da transcrição |
| Disco livre | 10 GB | 30 GB ou mais, em SSD | ferramentas e modelos, fora as gravações |
| Placa de vídeo | não precisa | NVIDIA | só o separador de voz exige (mais 4,4 GB de download) |
| Conta | app do Claude com o Claude Code, e internet | | é o Claude que edita |

PC no mínimo roda, só demora mais: num i5-11300H com 8 GB, a prévia de um vídeo de 92 s levou cerca de 5 minutos. O assistente de boas-vindas mede o PC e mostra o resultado no cartão **Este PC** (depois, em *Configuração → Manutenção*).

## Instalar num PC novo

Precisa do Windows 10 ou 11 e do app do Claude para desktop. Nada pede administrador: o que faltar entra como versão portátil em `%LOCALAPPDATA%\EditClau\ferramentas`.

**Pelo Claude:** cole o link deste repositório numa sessão do Claude Code e peça "instale o EditClau deste link". O Claude segue os passos abaixo.

**À mão:**

1. Baixe o zip do repositório (botão **Code → Download ZIP**, ou `<link do repositório>/archive/refs/heads/main.zip`) e descompacte numa pasta de trabalho (ex.: Downloads). Não descompacte em `Documentos\EditClau`.
2. Dentro da pasta descompactada, rode a instalação dizendo de onde ela veio (o `dono/nome` do link do GitHub), para o botão de atualizar saber onde procurar:

   ```
   "instalador\Instalar EditClau.cmd" /github dono/nome
   ```

   Ela usa o Node que o PC tiver (ou baixa o portátil de nodejs.org), copia o programa para `Documentos\EditClau`, cria os atalhos e abre o EditClau no navegador.
3. No assistente de boas-vindas: escreva o seu nome (ou traga o seu perfil de outro PC) e, na Conferência, clique em **Baixar o que falta**. FFmpeg, Git, Python com os pacotes de transcrição e o modelo de transcrição vêm sozinhos.
4. Abra o app do Claude uma vez depois do assistente: ele instala as skills do HyperFrames.

## Atualizar

*Configuração → Atualizar aplicativo*: confere a versão mais nova daqui, mostra o que muda e aplica com um clique (o EditClau reinicia sozinho). Também baixa as ferramentas que faltarem no PC, incluindo o EffectCraft. Projetos, pastas e o perfil do editor não mudam.

## Para quem programa o EditClau

- Regras de código: `regras/codigo.md` (antivírus, o que é local de cada PC, como reiniciar o servidor).
- Publicar uma versão: `node publicar.js "o que mudou"`. Ele confere todos os arquivos e não envia se achar nome de editor, usuário do Windows, marca ou e-mail.
- Programar em outro PC (instalado pelo GitHub): *Atualizar aplicativo* uma vez e depois `node publicar.js --ligar dono/nome`. Daí em diante o PC também publica (o primeiro envio pede o login do GitHub). Rotina: atualizar antes de mexer, mexer, publicar. Mudanças de outro PC vêm sozinhas no envio; se os dois PCs mexeram no mesmo arquivo, o envio para e diz qual.
- Ferramentas que o EditClau baixa: `ferramentas.json`. Os pacotes próprios (Python com os pacotes, EffectCraft com os modelos) ficam no Release `ferramentas-N` deste repositório.

## Licenças das ferramentas baixadas

FFmpeg (LGPL/GPL, build de gyan.dev), Git for Windows (GPL), Node.js (MIT), Python (PSF) com yt-dlp (Unlicense), faster-whisper (MIT) e numpy (BSD), modelo faster-whisper-medium (MIT), EffectCraft (MIT/Apache-2.0) com SAM 2.1 (Apache-2.0) e MediaPipe Face Landmarker (Apache-2.0). Cada uma é baixada da fonte oficial ou do Release deste repositório, com os avisos de licença junto.
