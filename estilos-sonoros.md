# Estilos sonoros (Banco de áudio)

O **jeito do som** de um vídeo inteiro: quantos efeitos entram, de que família, em que nível, que trilha e como ela conversa com os cortes. Escolha **um por vídeo**, como a paleta: misturar o S51 (Reels) com o S56 (documental) dá um vídeo sem identidade. Aparecem na aba *Estilos sonoros* do Banco de áudio e na etapa Áudio da Montagem (o EditClau lê este arquivo: mantenha o formato `## Sxx · Nome`, `**Ref:** Base · quando usar` e os itens com `- `). A capa de cada um é `public/estilos-sonoros/<código>.jpg` (foto gratuita 16:9; créditos no `CREDITOS.md` da pasta): estilo novo pede capa nova de banco gratuito. O exemplo audível é `public/estilos-sonoros/<código>.mp3` (10–20 s, −14 LUFS, seguindo as regras do estilo; voz de locutor de IA só de exemplo; trilha e efeitos do banco gratuito): sem ele, o cartão aparece sem o botão ▶.

Como usar:

- **Quem manda:** se o vídeo segue um estilo completo (MS do banco visual) que já descreve o áudio, ele manda; o estilo sonoro escolhido na Montagem (ou pedido numa nota da revisão) é um **ajuste** que troca só o som. Sem estilo sonoro escolhido, decida pelo briefing e diga qual seguiu.
- **Os números de base** (golpe do efeito no quadro do evento ou até 1 f depois, nunca antes; só a subida de whoosh e riser vem antes, com o pico no quadro; efeitos ≈ −20 a −12 dB abaixo da voz no mesmo trecho; trilha 10–14 LU abaixo da voz durante a fala; −14 LUFS para redes; faixas separadas) ficam no `acabamento.md` seção 7 do banco visual e no `audio.md` da skill `sonorizador` (o papel que aplica estes estilos, em cima do mapa do vídeo, `mapa.js`); o estilo diz **o que muda**.
- **Trilha no tempo:** sempre que o estilo pede corte na batida, rode `node "<EditClau>/batidas.js" "<pasta do projeto>"` e use os tempos do `renders/editclau/batidas/<trilha>.json` (detalhe em `regras/montagem.md`, "Trilha no tempo").
- **Os sons vêm do Banco de áudio** do editor: o estilo diz a família (whoosh, pop, hit, riser, clique de UI, foley); procure pelo nome e pela pasta. Faltando a família, avise o editor em vez de trocar por outra.
- Densidade = quantos efeitos por segundo de vídeo, contando só SFX (não a trilha).

---

## S50 · Discreto corporativo

**Ref:** Base · Institucional, B2B, depoimento sério, apresentação de empresa

- Densidade: no máximo 1 efeito a cada 8–10 s; som só nas trocas de bloco e no logo.
- Família: whoosh suave e curto (≤ 0,4 s, sem grave), impacto leve com cauda no logo. Nada de pop, clique de texto, boing ou riser longo.
- Nível: efeitos 6–8 dB abaixo do pico da voz (o mais baixo da faixa permitida).
- Trilha: corporativa (piano + pad, eletrônica leve, violão), 90–115 BPM, sem vocal. Sob a voz ≈ −28 LUFS (ducking de 8–10 dB); nos trechos sem fala sobe para ≈ −18 LUFS.
- Batida: troca de bloco e entrada do logo no começo de compasso; dentro da fala, a fala manda.
- Fechamento: a trilha resolve (fim de frase musical) junto do logo, fade de 1–2 s.

## S51 · Reels dinâmico

**Ref:** Base · Marca pessoal, anúncio curto, dicas rápidas, talking head ritmado

- Densidade: 1 efeito a cada 1,5–3 s; todo evento visual importante tem som.
- Família: whoosh em todo corte com movimento (alterne 3 variações), pop curto em card e pílula, hit grave na palavra de impacto, riser de 1–2 s terminando na revelação ou no CTA.
- Nível: efeitos 3–6 dB abaixo do pico da voz (presentes, nunca cobrindo sílaba).
- Trilha: batida marcada, 100–130 BPM (pop, trap leve, funk, eletrônica). Ducking de 6–8 dB na fala.
- Batida: entradas de título e cortes de B-roll na batida (tolerância de ±2 f); revelação e CTA na virada "sobe" da trilha.
- Gancho: som já no quadro 0 (impacto ou trilha em andamento); nada de fade-in na abertura.

## S52 · Tech e interface

**Ref:** Base · Tutorial de software, IA, SaaS, app, gravação de tela

- Densidade: 1 efeito a cada 2–4 s.
- Família: clique de UI no frame do clique do cursor, bipe curto em notificação e card, digitação acompanhando texto digitado (corte o loop no fim do texto), glitch curto (≤ 0,2 s) em troca de tela, swipe digital.
- Timbre: seco, agudo, sem cauda longa; nada orgânico (madeira, papel, bolha).
- Nível: cliques 8–10 dB abaixo da voz (são muitos); glitch e swipe 4–6 dB abaixo.
- Trilha: eletrônica minimal ou synth, 110–128 BPM, sem vocal, ducking de 8 dB.
- Batida: trocas de tela no tempo quando não há fala; com fala, no fim da frase.

## S53 · Cinematográfico

**Ref:** Base · Lançamento, abertura épica, case, trailer de evento

- Densidade: poucos eventos, grandes (1 a cada 4–8 s).
- Família: riser longo (2–4 s) → silêncio de 6–12 f → impacto grave (boom) com cauda de 2–3 s no título; whoosh grave e lento (0,6–1 s) nos movimentos de câmera; drone ou ambiência por baixo.
- Silêncio como recurso: tire tudo, inclusive a trilha, 6–12 f antes do impacto principal.
- Trilha: épica, orquestral ou híbrida, com dinâmica (quieta → cresce). As viradas "sobe" da trilha marcam os atos; o título principal cai na maior delas.
- Nível: o impacto principal é o pico do vídeo (até −1 dBTP); mix final ≈ −14 LUFS.

## S54 · Tutorial calmo

**Ref:** Base · Aula, explicação longa, passo a passo, conteúdo educativo

- Densidade: quase nenhum efeito, no máximo 1 a cada 10 s.
- Família: clique suave só em destaque importante, um "check" curto no fim de cada passo. Sem riser, sem impacto, sem whoosh forte.
- Trilha: lo-fi ou acústica, 70–95 BPM, bem baixa sob a voz (≈ −30 LUFS, ducking de 10 dB). Pode sair em explicação longa e voltar na troca de bloco.
- Nível: nada pode competir com a fala; na dúvida, sem efeito.

## S55 · Varejo e promoção

**Ref:** Base · Oferta, preço, lançamento de produto, data comemorativa de venda

- Densidade: 1 efeito a cada 1–2 s (é o estilo mais cheio).
- Família: pop ou ding no preço, moeda ou caixa registradora **só no valor principal, uma vez**, hit no selo de desconto, tick em contador, whoosh rápido nas trocas.
- Evite sons infantis (bolha, boing) fora de público infantil.
- Trilha: upbeat, 115–135 BPM (pop, funk, eletrônica alegre), ducking de 6 dB.
- Batida: cada produto ou preço entra na batida; o CTA na virada "sobe".

## S56 · Documental narrado

**Ref:** Base · História, depoimento emotivo, institucional humano, bastidores

- Densidade: nenhum efeito "de edição" (whoosh, pop, hit).
- Família: só o som que já faz parte da cena: ambiência, room tone, rua, máquina trabalhando, passos e mãos do B-roll (foley), por baixo da voz (≈ 20–28 dB abaixo).
- Respiro: 1–2 s só de ambiência antes de uma frase importante.
- Trilha: emocional (piano, cordas, violão), 60–90 BPM ou sem batida. Entra e sai com a narrativa (fades de 1–2 s); pode parar nos silêncios da fala.
- Batida: corte pela frase da música (não pela batida); com trilha sem pulso, ignore o `batidas.js`.

## S57 · Cartoon

**Ref:** Base · Desenho animado, animação lúdica, conteúdo infantil, mascote

- Densidade: toda ação do personagem tem som, no frame do contato.
- Família: foley exagerado e cômico: boing, pop, swish de mão, passos estilizados, "plim" de ideia, xilofone subindo (sobe, aparece) e descendo (cai, some), buzina ou apito em susto.
- Nível: efeitos perto do nível da voz do personagem (2–4 dB abaixo), nunca cobrindo a fala.
- Trilha: lúdica (ukulele, xilofone, pizzicato, assobio), 100–130 BPM. Movimentos grandes no tempo da música (mickey-mousing leve).

## S58 · Minimal, só trilha

**Ref:** Base · Vinheta, motion de marca, portfólio, vídeo sem voz

- Densidade: nenhum efeito, ou 1–2 no máximo (logo, revelação final). O som é a música.
- Batida obrigatória: cada troca de cena na batida, mudanças grandes no começo de compasso, a revelação principal na virada "sobe" (`batidas.js`).
- Duração: o vídeo termina no fim de uma frase musical. Encurte a trilha cortando em compasso inteiro (de "1" a "1"), nunca corte seco no meio; fade só nos últimos 0,5–1 s.
- Nível: a trilha é o mix, ≈ −14 LUFS.

## S59 · Podcast e corte de live

**Ref:** Base · Corte de podcast, entrevista, react, live

- A voz é tudo: falantes no mesmo nível, sem trilha por baixo da conversa (ou trilha muito baixa, ≈ −32 LUFS).
- Trilha só na abertura (vinheta curta com o tema) e no fim.
- Efeitos: tom descontraído aceita efeitos de humor ou ênfase (record scratch, bonk, boom de meme) no máximo 1 a cada 15–20 s; tom sério, nenhum.
- Nível: efeitos de humor 3–5 dB abaixo da voz; nunca por cima da piada (entram logo depois).
