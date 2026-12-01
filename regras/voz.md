# Regras da equipe: separar a voz (tirar música de fundo e ruído)

`separar-voz.js` tira de um vídeo ou áudio a música de fundo e o ruído do lugar (rua, trânsito, posto, ar-condicionado, gente conversando ao fundo) e entrega um **WAV só com a fala**, no mesmo tempo do original. Ele usa modelos abertos de separação (Roformer, pelo `audio-separator`), roda no PC e não gasta créditos. Com placa NVIDIA, roda na placa. O original nunca é tocado.

A limpeza antiga (`afftdn` do ffmpeg) só tira chiado **constante**. Barulho que varia, como carro passando ou música, ela praticamente não muda: no teste, tirou 4 dB contra uns 24 dB do separador.

## Quando usar

- O editor pedir para "limpar a voz", "tirar o ruído", "tirar a música de fundo" ou "deixar só a fala", ou isso vier nas instruções (`obs`) da Decupagem.
- Gravação com barulho de lugar ou música vazando no microfone.
- **Não use** num trecho sem fala clara (só conversa ao fundo, plateia): o modelo não acha voz para separar. O script avisa.
- **Não é para tratar a voz** (equalizar, comprimir, tirar eco). Ele só separa a voz do resto.

## Passo a passo (Claude)

1. **Separar.** Mande o resultado para `assets/audio/` do projeto, nunca por cima do bruto.
   ```bash
   node "<EditClau>/separar-voz.js" "<gravação>" --saida "<projeto>/assets/audio/<nome>-voz.wav" --conferir
   ```
   - `--inicio <s> --duracao <s>`: separa só um trecho. Faça um trecho de 30 a 60 s primeiro numa gravação longa e mostre ao editor antes de separar tudo.
   - `--modo limpo` (padrão): Roformer *bleedless* + UVR-DeNoise, 2 passadas. É o escolhido pelo editor em 01/12/2026.
   - `--modo rapido`: BS-Roformer, 1 passada. Use se o limpo der problema.
   - `--conferir`: transcreve o que foi **tirado** e avisa se saiu fala junto.
2. **Conferir.**
   - Leia os avisos e o `<saída>.json`:
     - `niveis.antes/depois`: piso entre as palavras e nível da fala, em dB;
     - `conferencia.textoTirado`: a transcrição do que saiu.
   - A fala não pode cair mais de 3 dB, e o que foi tirado não pode ter frase reconhecível.
   - Mande ao editor, para ouvir, a voz e o `<nome>-voz.tirado.wav`. Os números não mostram voz "metálica" ou "de lata"; isso só ouvindo.
3. **Na composição.**
   - Entre com o WAV como a faixa de **voz** (`data-faixa="voz"`), no mesmo tempo da gravação. Com `--inicio`, comece o WAV no mesmo segundo do trecho.
   - Silencie o áudio do `<video>` só naquele trecho.
   - **Guarde o original:** a regra de nunca entregar mix pronto como único áudio continua valendo, e o editor pode querer voltar atrás.
4. **Avise o editor:**
   - qual trecho foi separado e em qual modo;
   - quantos dB de fundo saíram;
   - o que você conferiu.

## Medido em 01/12/2026 (RTX 4060 Ti)

Teste num Short do YouTube (37 s): fala quase sem pausa, gravada num posto de gasolina, com trânsito e música de fundo. O áudio já era a mixagem final comprimida, um caso mais difícil que um bruto de microfone.

| Versão | Fundo entre as palavras | Fala |
|---|---|---|
| Original | −21,5 dB | −6,3 dB |
| `afftdn` (limpeza antiga) | −25,8 dB | −6,6 dB |
| Demucs `htdemucs` | −36,8 dB | −7,5 dB |
| Roformer BS (`--modo rapido`) | −44,8 dB | −8,3 dB |
| Roformer bleedless + DeNoise (`--modo limpo`) | −45,7 dB | −8,4 dB |

- **Fala intacta:** a transcrição da voz separada saiu igual à do original. O que foi tirado foi reconhecido como "Música", sem palavras.
- **Modelos de ruído:** o Roformer de ruído e o DeepFilterNet não adiantaram. O primeiro não tirou nada audível; o segundo não instala no Python 3.12 sem o Rust.
- **Tempo na placa (RTX 4060 Ti, modo limpo, meia precisão):**
  - Short de 37 s: 29 s no total, quase tudo carregando os modelos.
  - 3 min da Live: cerca de 1,5 min, ou seja, uns 0,5 s por segundo de áudio. Uma aula de 20 min leva por volta de 10 min.
- **Tempo no processador:** cerca de 7 min para 37 s. Sem placa NVIDIA, só serve para trechos curtos.

## Instalar e atualizar num PC (pelo GitHub)

O separador vem pelo **GitHub**, como as outras ferramentas: está no `ferramentas.json` como o item `voz`. Em PC com placa NVIDIA, *Configuração → Atualizar aplicativo* ou **Baixar o que falta** instala o separador quando falta. PC sem placa NVIDIA não mostra nem baixa o item, porque no processador ele é lento demais para ser útil.

- **O que baixa (~4,4 GB na primeira vez):**
  - o PyTorch da placa, de download.pytorch.org, no índice CUDA que o driver aceita (`nvidia-smi`);
  - o `audio-separator`, do PyPI;
  - os 3 modelos, cerca de 1,7 GB.
  É grande demais para um Release do GitHub, por isso vem das fontes oficiais.
- **Onde fica:**
  - o ambiente, em `%LOCALAPPDATA%EditClauerramentasoz`, um venv do Python do EditClau (precisa do item `python` antes);
  - os modelos, em `ferramentasoz-modelos`, à parte do ambiente.
- **Atualizar em todos os PCs:**
  1. Troque o que for preciso no item `voz` do `ferramentas.json` (versão do `audio-separator`, modelos).
  2. Suba o número de `versao` e publique.
  3. No próximo *Atualizar aplicativo*, cada PC monta o ambiente de novo. Os modelos que já estão lá não baixam outra vez.
- **Pedido "EditClau Instalação":** mande o editor clicar em **Baixar o que falta**. Para instalar sem o servidor, rode `node "<EditClau>/ferramentas.js" voz "%LOCALAPPDATA%/EditClau/ferramentas"` (em segundo plano: demora). Avise antes o tamanho.
- **Conferir:** existe `vozeditclau-versao.json` (versão, índice CUDA, placa), e `"<voz>/Scripts/python" -c "import torch;print(torch.cuda.is_available())"` dá `True`.
- **Antivírus:** se barrar o download ou o Python, avise o editor na hora e não insista.

## Por dentro

- **Áudio de entrada:** o original (ou o trecho) é tirado em 44,1 kHz estéreo e passa pelas passadas do modo.
- **Saída:** a voz volta à taxa e aos canais do original, em PCM 24 bits.
- **O que foi tirado:** é a soma das faixas que cada modelo descartou (música e ruído). Não é o original menos a voz: o modelo mexe um pouco no nível e na fase da fala, e a subtração deixaria um eco de voz que parece fala perdida sem ser.
- **Placa:** o `audio-separator` usa a placa sozinho quando o `torch` tem CUDA. Com placa, liga a meia precisão (`--use_autocast`): 40% mais rápido, e a diferença ficou 71 dB abaixo da voz. O `.json` diz em qual rodou.
- **Como chama o separador:** sempre pelo `python.exe` do ambiente, nunca pelo `audio-separator.exe`. Os `.exe` de `Scripts` guardam o caminho onde o ambiente nasceu (a pasta `.novo` da instalação) e quebram depois da troca.
- **Antivírus:** o script só chama ffmpeg, ffprobe e o `python.exe` dos ambientes portáteis, sem shell.
