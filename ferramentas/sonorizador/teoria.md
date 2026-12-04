# Teoria de sonorização para o papel Sonorizador (vídeo curto e institucional)

**Como usar.** Este arquivo é a base teórica do papel `sonorizador`. Ele não substitui o `audio.md`, o `estilos-sonoros.md` nem a seção 7 do `acabamento.md`: completa os três com o porquê e com números de fontes reconhecidas. Cada item segue o formato "regra (número) — por quê. [Fonte]". As marcas querem dizer: **[norma]** = número de norma ou de documentação oficial; **[pesquisa]** = estudo publicado; **[livro]** = autor consagrado, sem número; **[consenso de mercado]** = prática comum sem norma por trás, que o estilo ou o editor podem mudar; **critério, sem número** = a literatura não dá número, então decida pelo evento do mapa e diga na resposta o que decidiu. Para converter tempo em quadros: 1 f = 40 ms a 25 fps, 33,3 ms a 30 fps e 16,7 ms a 60 fps. Os números de sincronia valem em ms, então os quadros mudam conforme o fps do projeto. O que só o ouvido julga está na seção 7. Os conflitos com o que o EditClau já tem estão na seção 8.

## 1. Teoria: como som e imagem se somam

1. **Valor acrescentado:** o som muda o que a pessoa acredita estar vendo, e ela atribui o efeito à imagem — então o SFX deve dizer algo que a imagem sozinha não diz (peso, material, velocidade, emoção). Som que só repete a imagem é redundante. Critério, sem número. [livro: Chion, *Audio-Vision*]
2. **Síncrese:** um som que cai no mesmo instante de um evento visual se "solda" a ele, mesmo que não tenha nada a ver com a fonte real. Isso permite usar qualquer som para qualquer evento, desde que o ataque caia no quadro certo (tolerâncias no item 4.8). [livro: Chion, *Audio-Vision*]
3. **Ponto de sincronização:** são os momentos em que som e imagem batem juntos com destaque. Poucos e fortes valem mais que muitos e iguais. Reserve o maior (impacto, silêncio seguido de hit) para a ideia principal do vídeo. Critério, sem número. [livro: Chion, *Audio-Vision*]
4. **Som dentro, fora de quadro e acusmático:** som de fonte que não aparece (ambiência, rua, gente fora de quadro) amplia o espaço e dá contexto sem gastar imagem. Use ambiência e foley de fora de quadro para "mostrar" o lugar em vídeo de uma pessoa só. [livro: Chion, *Audio-Vision*]
5. **Trilha empática ou anempática:** trilha que acompanha a emoção reforça. Trilha indiferente à cena, de propósito, cria distância ou ironia. Escolha consciente: anempática só com motivo. [livro: Chion, *Audio-Vision*]
6. **Lei de dois e meio (densidade):** o ouvido acompanha no máximo cerca de 2,5 camadas da mesma "cor" de som ao mesmo tempo (duas vozes, dois passos). A partir de 3, vira massa e o sincronismo fino deixa de importar. [livro: Murch, *Dense Clarity – Clear Density*, 2005]
7. **Até ~5 camadas de cores diferentes:** espalhando as camadas no espectro de Murch, que vai do som codificado (fala) ao som corporificado (música), cabem cerca de 5: diálogo, música, efeito "linguístico" (passo, batida de porta), efeito "musical" (drone, tonalidade) e um intermediário. Regra: no máximo 1 voz + 1 trilha + 3 famílias de SFX/ambiência soando juntas. Para entrar uma nova, tire outra. [livro: Murch, 2005]
8. **Densidade varia como o volume:** um mix denso o tempo todo cansa como um mix alto o tempo todo. Alterne trechos cheios e vazios: em cada trecho de ~10 s do mapa, a densidade deve subir e descer, não ficar constante. Critério, sem número. [livro: Murch, 2005]
9. **Som conduz a imagem:** o som pode antecipar, sugerir o que não se vê e dar ponto de vista. A fala ininterrupta não deixa espaço para ele. Deixe respiro depois de frases-chave para a trilha ou um efeito "falar". Critério, sem número. [livro: Thom, *Designing a Movie for Sound*]
10. **Teoria dos 100 %:** quando cada departamento (trilha, efeitos, voz) quer ocupar 100 % do espaço, o resultado é ruído. Defina por trecho quem é o protagonista sonoro: voz, trilha ou efeito, nunca os três. [livro: Thom, *Designing a Movie for Sound*]
11. **Envelope e energia:** todo som tem ataque, sustentação e queda. Para sincronizar e escolher camadas, a IA deve medir o ataque do arquivo (onset), não o começo do arquivo. Critério, sem número. [livro: Sonnenschein, *Sound Design*, 2001]
12. **Arrastamento rítmico:** o espectador tende a sincronizar a atenção com um pulso regular, o que justifica cortes na batida quando a trilha conduz. Com fala, o ritmo da fala manda. [livro: Sonnenschein, 2001]

## 2. Voz e diálogo

1. **Passa-alta na voz (80–100 Hz; até ~120 Hz em voz feminina ou aguda)** — abaixo disso há ronco, manuseio e ar-condicionado, sem conteúdo de fala. [iZotope, *How to EQ vocals*; consenso de mercado]
2. **Faixas de correção:** corpo em 100–400 Hz (excesso soa embolado), "caixa" em 400–800 Hz e 200–500 Hz, nasal em 800 Hz–1,5 kHz, presença em 1,5–5 kHz (mexer só ±1–2 dB), sibilância em 5–8 kHz, "ar" a partir de 12 kHz — sirva-se destas faixas só quando houver medida ou nota do editor. [iZotope, *How to EQ vocals*]
3. **Inteligibilidade mora em ~1–4 kHz (pico perto de 2 kHz)** — é onde estão as consoantes. Nada deve mascarar essa faixa sob a voz. [pesquisa: ANSI S3.5 (SII), estudos de importância por banda]
4. **De-esser em 5–8 kHz**, agindo só nas sibilantes (redução típica de 3–6 dB) — som de "s" estoura no alto-falante de celular e no AAC. [iZotope; consenso de mercado para a redução]
5. **Compressão de voz falada: razão ~2:1 (até 3:1), ~3 dB de redução nos picos, ataque médio (~10–30 ms) e release ~100–300 ms** — segura o nível sem achatar. Compressão pesada aumenta respiração e ruído de fundo. [Tutsplus/Fairlight, Descript; consenso de mercado]
6. **Consistência entre falas:** depoimentos e fontes diferentes com loudness de curto prazo (janela de 3 s) dentro de ±1–2 LU entre si — o espectador sobe e desce o volume quando uma fala é mais baixa. Medir por fala (short-term), não só o integrado. [consenso de mercado; medida em ITU-R BS.1770 / EBU Tech 3341]
7. **Ruído de fundo aceitável:** como referência, ruído ≤ −60 dBFS RMS nas pausas, que é a exigência do ACX para audiolivro (o limite mais claro publicado para voz). Em vídeo de rua vale menos, mas abaixo de ~−50 dBFS ninguém nota no celular (consenso). Não deixe a pausa em silêncio digital: gate total soa "processado demais". [ACX, *Audio Submission Requirements*; consenso de mercado]
8. **Room tone:** guarde 1–5 s de ambiente limpo de cada local para tapar cortes de fala; corte de fala sem room tone vira "buraco" audível. [ACX; consenso de mercado]
9. **Tratamento que muda timbre (de-esser forte, redução de ruído, EQ grande)** só com o aviso de `audio.md`: voz tratada pelo editor não se mexe sem avisar. [regra da equipe]

## 3. Trilha

1. **Diferença voz × trilha ≥ 10 LU; voz × ambiência ≥ 15 LU** — preferência medida em teste de escuta (22 ouvintes). Leigos preferiram em média +4 LU a mais que técnicos, e o público das redes é leigo: mire 12–14 LU para trilha. [pesquisa: Torcoli et al., JAES 2019]
2. **Meça a diferença, não a profundidade do ducking:** o que vale é o LD resultante (loudness da voz − loudness da trilha durante a fala). Ducking de 6 dB numa trilha já alta pode dar LD < 10 LU. [derivado de Torcoli et al. 2019]
3. **Ducking por sidechain da voz: ataque ~15–20 ms; release lento, 600 ms a 2 s; hold para não "picotar" entre palavras** — ataque curto demais soa como bombeamento, release curto faz a trilha subir em cada respiração. [Sound on Sound, *Duck Tales*; Apple Logic Ducker (hold); consenso de mercado]
4. **Em pausas de fala < ~1 s, a trilha não sobe** (use o hold ou automação) — subir e descer a cada vírgula chama atenção. [consenso de mercado]
5. **Cavar a trilha onde a voz vive:** EQ dinâmico na trilha com corte de 2–4 dB em ~1–4 kHz, chaveado pela voz, ou ducking só do centro (M/S) da trilha — libera inteligibilidade com menos perda de volume da música. [Sound on Sound, *Duck Tales* (M/S); iZotope (unmasking); consenso de mercado para os dB]
6. **Trilha com vocal cantado sob fala** compete na mesma "cor" (fala codificada × fala codificada) — evite, ou abaixe mais (LD ≥ 20 LU, como voz sobre voz). [Murch 2005; pesquisa: Torcoli et al. 2020 (voz sobre voz ≥ 20 LU)]
7. **Editar música em compasso:** corte de "1" a "1" (ou em múltiplos de 4/8 compassos), com crossfade curto (~10–30 ms) um pouco antes do ataque do tempo forte, para não comer o transiente. [consenso de mercado]
8. **Entrada e saída:** a trilha entra no tempo forte e termina em fim de frase musical. Fade só quando não der para resolver na frase. Sair "seco" no meio de uma nota denuncia a edição. Critério, sem número. [consenso de mercado]
9. **Andamento por emoção:** lento (60–90 BPM) é reflexivo ou emocional; médio (90–115) é corporativo; rápido (115–135) é energia ou varejo (as faixas do `estilos-sonoros.md` batem com o uso de mercado). A escolha fina de emoção é do ouvido (seção 7). [consenso de mercado]

## 4. Efeitos sonoros (SFX)

1. **Camadas: transiente (clique, estalo, 0–30 ms) + corpo (o material, o peso) + cauda (reverb, decaimento)** — um só arquivo raramente tem os três. Para hit e logo, 2–3 camadas alinhadas pelo transiente. [consenso de mercado (prática de sound design)]
2. **Cada camada numa faixa de frequência diferente** (sub/grave, médio, agudo): camadas na mesma faixa só somam volume e embolam. [consenso de mercado; Murch, "cores" diferentes]
3. **Whoosh:** começa antes e tem o pico (passagem) no quadro do corte ou da velocidade máxima. Riser termina no quadro da revelação. Impacto, pop e clique: o transiente no quadro exato do contato ou assentamento. [consenso de mercado; `acabamento.md` §7]
4. **Silêncio antes do impacto:** tirar tudo (incluindo trilha) por ~200–500 ms antes do ponto principal aumenta o impacto por contraste. É raro: 1 por vídeo. [consenso de mercado; Thom (pausas); `estilos-sonoros.md` S53]
5. **Repetição:** o mesmo arquivo em sequência soa "máquina". Use round robin (2–4 variações) e, se só houver um arquivo, varie altura ±1–2 semitons e nível ±1–2 dB por ocorrência. [consenso de mercado (áudio de jogos: contêiner aleatório)]
6. **Densidade de efeitos de mesma família:** 3+ ao mesmo tempo viram "massa" (lei de 2,5). Se a intenção é que cada um seja ouvido, espace-os de modo que não haja mais de 2 soando juntos. [Murch 2005]
7. **UI e texto:** cliques curtos (< 100 ms), secos, sem cauda, bem abaixo da voz. Em muitos eventos seguidos, som só nas palavras-chave (já é a regra do `audio.md`). [consenso de mercado]
8. **Sincronia (o que a percepção tolera), com + = som adiantado:** detecção a cerca de **+45 ms / −125 ms**, aceitabilidade a cerca de **+90 ms / −185 ms**. A tolerância recomendada para a cadeia é **+22,5 ms / −30 ms**. Somos bem mais sensíveis a som **adiantado** que atrasado. [norma: ITU-R BT.1359-1, 1998]
9. **Consequência prática:** o transiente de hit, pop ou clique deve cair **no quadro do evento ou até 1 f depois**, nunca antes (2 f adiantado a 30 fps = 67 ms, acima do limite de detecção de 45 ms). "Antes" só vale para a subida de whoosh e riser, cujo pico continua no quadro. [ITU-R BT.1359-1; outras faixas de engenharia: EBU R37 +40/−60 ms; ATSC IS-191 +15/−45 ms]
10. **Ambiência e room tone por baixo de todo o vídeo com filmagem real**, a ≥ 15 LU abaixo da voz — sem ela, cortes de fala e telas gráficas soam "vácuo". [Torcoli et al. 2019 (voz × ambiência); Chion (som fora de quadro); consenso de mercado]

## 5. Mixagem e entrega

1. **Medição:** loudness integrado, short-term (3 s), momentâneo (400 ms) e true peak, sempre por ITU-R BS.1770 (com gate). Os números abaixo pressupõem esse medidor (o `audiocheck.js`). [norma: ITU-R BS.1770; EBU Tech 3341]
2. **Spotify: −14 LUFS integrado** (há modos −11 e −19). Quem vem acima é abaixado. Quem vem abaixo **é** levantado, mas só até a margem de pico. True peak abaixo de −1 dBTP, ou de −2 dBTP se o master estiver acima de −14 LUFS. [norma da plataforma: Spotify for Artists, *Loudness normalization*]
3. **YouTube:** normaliza para cerca de −14 LUFS e só abaixa (não sobe), mas **não publica** o valor oficial. O número vem de medições externas (Stats for nerds › "content loudness"). [consenso de mercado: Production Advice, Meterplugs]
4. **Instagram, Reels, TikTok, Shorts:** não há alvo de loudness publicado oficialmente. O −14 LUFS é consenso para não perder volume no feed. [consenso de mercado]
5. **Apple Music: cerca de −16 LUFS (Sound Check)** — sem documento oficial aberto nesta pesquisa. [consenso de mercado]
6. **AES TD1008 (2021), streaming e on-demand:** fala, conteúdo variado e intersticial (anúncio) a **−18 LUFS**; música a cerca de −16 LUFS (álbum, com as faixas mais altas perto de −14). Ela substituiu a TD1004 (−16 a −20 LUFS). [norma: AES TD1008.1.21-9, via resumo de Production Advice e Telos]
7. **TV na Europa: EBU R128, −23 LUFS (±0,5 LU; ±1 LU ao vivo), true peak ≤ −1 dBTP.** Para conteúdo curto (anúncio, promo, R128 s1), o short-term máximo é de **−18 LUFS (+5 LU)**. [norma: EBU R128 (2023), R128 s1 v3 (2020)]
8. **Loudness Range (LRA) não serve para peças com menos de 1 min** (poucos pontos de medida): em Reels, controle a dinâmica pelo short-term máximo (≤ alvo + 5 LU), não pelo LRA. [norma: EBU R128, nota 2]
9. **TV nos EUA: ATSC A/85, −24 LKFS (±2), true peak −2 dBTP, medido pela âncora de diálogo.** [norma: ATSC A/85; revisão 2026-07 não aberta]
10. **Netflix: −27 LKFS medido só no diálogo (dialog-gated, ±2 LU), true peak −2 dBTP.** Mostra que serviços premium normalizam pela **voz**, não pelo mix inteiro. [norma: Netflix, *Sound Mix Specifications*]
11. **Lição das normas para o vídeo falado:** a voz é a âncora. Confira o loudness só da voz (faixa `voz`) além do mix. Mix a −14 com voz a −17 está "puxado" pela trilha ou pelos SFX. [derivado de Netflix, ATSC A/85]
12. **True peak antes de AAC/Opus:** ≤ −1 dBTP é o mínimo, −2 dBTP é o seguro quando o mix passa de −14 LUFS. A codificação com perda cria picos novos. [Spotify; EBU R128]
13. **Celular: quase tudo some abaixo de ~150–200 Hz** (o alto-falante cai muito abaixo de 200 Hz e quase nada sai abaixo de 100 Hz). Peso de impacto e baixo da trilha precisam de harmônicos em 200 Hz–2 kHz (saturação leve, camada média), senão o hit "desaparece". [consenso de mercado: LANDR, Waves, Sound on Sound *Mixing for Mobile*]
14. **Grave sem função sob a voz:** passa-alta na trilha e nos SFX não graves (~60–100 Hz) libera headroom e loudness sem mudar o que o celular toca. [consenso de mercado]
15. **Mono:** voz no centro e em mono. Confira a soma L+R do mix: efeito estéreo largo ou com fase invertida pode sumir ou mudar de timbre (alto-falante único, caixinha Bluetooth). A diferença de loudness entre estéreo e mono deve ser pequena (≤ ~1–3 LU, consenso). [consenso de mercado]
16. **Fone × celular:** fone revela ruído, estalo, respiração e cortes de room tone. Celular revela mascaramento da voz e falta de médios. Uma conferência em cada é o mínimo (seção 7). [consenso de mercado]

## 6. Particularidades do vídeo curto

1. **Grande parte do feed é assistido sem som** (editoras relataram até 85 % das views de vídeo no Facebook sem som, em 2016): a mensagem tem que funcionar só com legenda, e o som é camada de valor, não de informação obrigatória. [Digiday, 2016 (dado de editoras, não da Meta)]
2. **No TikTok, o som é central:** 88 % dos usuários dizem que o som é vital para a experiência — lá a trilha e o gancho sonoro pesam mais. [TikTok for Business / pesquisa encomendada]
3. **Gancho sonoro no quadro 0:** nada de fade-in nem silêncio no começo. Voz, impacto ou trilha já andando no primeiro quadro (já é a regra do S51). Critério, sem número (as plataformas contam view a partir de ~3 s no Facebook). [Digiday; consenso de mercado]
4. **Primeiros ~3 s com o ponto de sincronização mais forte do começo** (palavra-chave + hit, ou corte na batida). É o trecho que decide se a pessoa fica. [consenso de mercado]
5. **Loop:** em vídeo que reinicia sozinho, o fim deve emendar no começo sem estalo (trilha resolvendo ou cortada em compasso, sem cauda longa caindo no quadro 0). Critério, sem número. [consenso de mercado]
6. **Cada som que conta informação (preço, nome, número) também está na tela** — o som reforça, a legenda garante. [derivado de Digiday]

## 7. O que não dá para medir (o editor ouve)

- Se a trilha tem a **emoção** certa para a marca e a história, e se o vocal dela atrapalha. Andamento e tonalidade se medem; sentido, não.
- **Timbre** do SFX: se o whoosh soa barato, infantil, "de banco"; se o hit tem peso no celular de verdade.
- Se a **síncrese** convenceu: um som pode estar no quadro certo e mesmo assim não "colar" na imagem.
- **Ruído sutil:** chiado, zumbido de 50/60 Hz baixo, estalo de boca, respiração. O medidor dá o nível; o incômodo só o ouvido julga.
- **Naturalidade do ducking:** se a trilha "bombeia" ou some de forma perceptível.
- **Lip sync** em material com áudio separado da câmera.
- **Cansaço:** se a densidade ficou cansativa no total, mesmo dentro da faixa do estilo.
- **Inteligibilidade real** em celular, em volume baixo, em ambiente com barulho.
- **Mono no aparelho real** (o medidor de correlação ajuda, mas não substitui ouvir).

## 8. Conflitos com o que o EditClau já tem

> **Resolvido em 04/12/2026:** o editor pediu preferência para o conhecimento teórico, e estes pontos já foram corrigidos nas regras e fichas citadas. A seção fica como histórico do porquê. Lembrete: o estilo de cada vídeo continua mandando sobre qualquer número.

1. **Sincronia "2–4 f antes".** `estilos-sonoros.md`, linha 8, resume a base como "sincronia 2–4 f antes do pico" e atribui isso ao `acabamento.md` §7. Mas o `acabamento.md` (linha 111) só diz que o **whoosh começa** 2–4 f antes, **com pico no corte**. A ITU-R BT.1359-1 mostra que som adiantado é detectado a partir de ~45 ms (2 f a 30 fps = 67 ms; 4 f = 133 ms). **Proposta:** generalizar o texto do `acabamento.md`: "subida de whoosh/riser antes, pico ou transiente no quadro do evento (0 a +1 f), nunca adiantado".
2. **Nível dos SFX, duas bases diferentes.** O `acabamento.md` (linha 120) diz "≈ −20 a −12 dB" abaixo da voz. O `estilos-sonoros.md` (linha 8) diz que a base é "3 a 8 dB abaixo do pico da voz" e cita o `acabamento.md`, que não diz isso. Nenhuma norma dá esse número. **Proposta:** escolher uma referência medível só (ex.: pico momentâneo do SFX × short-term da voz no mesmo trecho) e corrigir uma das duas linhas.
3. **Ducking por profundidade × diferença resultante.** `audio.md` §3 (6–10 dB), S51 (6–8 dB) e S55 (6 dB) falam da profundidade do ducking. A pesquisa (Torcoli et al. 2019) mede a **diferença voz × trilha**, que deve ser ≥ 10 LU, e leigos querem ~4 LU a mais. O alvo do `audio.md` (voz −14 × trilha −28 = 14 LU) está correto. **Proposta:** escrever o alvo como "LD ≥ 10–14 LU durante a fala" e tratar a profundidade do ducking como meio, não como fim.
4. **−14 LUFS "para YouTube, Reels, TikTok, Shorts".** `audio.md` (linha 9) apresenta o número como alvo das redes. Só o Spotify o publica oficialmente. YouTube é medição externa. Meta e TikTok não publicam nada. A AES TD1008 recomenda −18 LUFS para fala. **Proposta:** manter −14 (consenso de mercado, para não perder volume no feed), mas marcar como consenso e não como norma.
5. **Podcast "≈ −16 LUFS".** `audio.md` (linha 11) dá −16. A AES TD1008 (2021, que substituiu a TD1004, de −16 a −20) recomenda −18 LUFS para fala. Diferença pequena. **Proposta:** atualizar para "−16 a −18 LUFS (AES TD1008: −18 para fala)".
6. **True peak.** `audio.md` (linha 9) diz "≤ −1 dBTP" e "limitador em −3 dB". Está de acordo com as normas. O Spotify acrescenta −2 dBTP quando o master passa de −14 LUFS. Não é conflito: fica como observação.
7. **TV, "−23 ±0,5 LU".** `audio.md` (linha 10) está certo para a EBU R128 (2023), mas cabe acrescentar o short-term máximo de −18 LUFS para peça curta (R128 s1) e lembrar que nos EUA vale −24 LKFS (ATSC A/85). A norma brasileira de TV não foi conferida nesta pesquisa.
8. **LRA.** Se o `audiocheck.js` mostra ou avalia LRA em vídeos de menos de 1 min, a EBU R128 diz que o número não é confiável. Vale usar o short-term máximo.
9. **"Todo evento visual importante tem som"** (`acabamento.md` §7, linha 107) **× densidade de Murch e Thom.** Não é conflito direto, porque o estilo regula a densidade, mas a teoria pede variação de densidade e silêncio como recurso também nos estilos cheios (S51, S55). **Proposta:** acrescentar ao `audio.md` "ao menos 1 respiro sem SFX por bloco de ~10 s, salvo estilo que peça o contrário".

## Fontes

- Chion, Michel. *Audio-Vision: Sound on Screen*. Columbia University Press, 1994 (orig. *L'audio-vision*, 1990). Cópia consultada só por resumo: https://span2910.commons.gc.cuny.edu/wp-content/blogs.dir/8374/files/2019/08/Chion_Michel_Audio-Vision-edited.pdf
- Murch, Walter. "Dense Clarity – Clear Density". *Transom Review*, v. 5, n. 1, 2005. https://transom.org (cópia lida: https://rompus-public.pages.dev/portfolio/dense_clarity_by_walter_murch.pdf)
- Thom, Randy. "Designing a Movie for Sound". 1999. https://filmsound.org/articles/designing_for_sound.htm
- Sonnenschein, David. *Sound Design: The Expressive Power of Music, Voice and Sound Effects in Cinema*. Michael Wiese Productions, 2001 (sem URL; não aberto).
- ITU-R. Rec. BT.1359-1, *Relative timing of sound and vision for broadcasting*, 1998. https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.1359-1-199811-I!!PDF-E.pdf
- ITU-R. Rec. BS.1770, *Algorithms to measure audio programme loudness and true-peak audio level* (citada pela EBU R128).
- EBU. R 128, *Loudness normalisation and permitted maximum level of audio signals*, v5, 2023. https://tech.ebu.ch/docs/r/r128.pdf
- EBU. R 128 s1, *Loudness parameters for short-form content*, v3, 2020. https://tech.ebu.ch/docs/r/r128s1.pdf
- EBU. R 37, *Relative timing of sound and vision components of a TV signal*, 2007. https://tech.ebu.ch/publications/r037 (via resumo da TV Technology)
- ATSC. A/85, *Techniques for establishing and maintaining audio loudness for digital television* (2013; rev. 2026-07). https://www.atsc.org/atsc-documents/a85-techniques-for-establishing-and-maintaining-audio-loudness-for-digital-television/
- ATSC. IS-191, lip sync (via "ATSC Recommends AV Sync Rules", TV Technology). https://tvtechnology.com/opinions/atsc-recommends-av-sync-rules
- AES. TD1008.1.21-9, *Recommendations for Loudness of Internet Audio Streaming and On-Demand Distribution*, 2021 (via Production Advice e Telos Alliance). https://productionadvice.co.uk/td1008/ · https://docs.telosalliance.com/docs/understanding-loudness-for-streaming-audio
- AES. TD1004.1.15-10, *Recommendations for Loudness of Audio Streaming and Network File Playback*, 2015 (substituída pela TD1008).
- Spotify for Artists. *Loudness normalization*. https://support.spotify.com/artists/article/loudness-normalization
- Netflix Partner Help. *Netflix Sound Mix Specifications & Best Practices*. https://backlothelp.netflix.com/hc/en-us/articles/360001794307
- Torcoli, M.; Freke-Morin, A.; Paulus, J.; Simon, C.; Shirley, B. "Preferred levels for background ducking to produce esthetically pleasing audio for TV with clear speech". *JAES*, v. 67, n. 12, p. 1003–1011, 2019. https://cris.fau.de/publications/234640600 · https://aes2.org/publications/elibrary-page/?id=20711
- Torcoli et al. "Loudness differences for voice-over-voice audio in TV and streaming". *JAES*, 2020. https://salford-repository.worktribe.com/output/1341554
- iZotope. *How to EQ vocals*. https://www.izotope.com/en/learn/how-to-eq-vocals
- Sound on Sound. "Duck Tales" (ducking M/S). https://www.soundonsound.com/techniques/duck-tales · "Mixing for Mobile". https://www.soundonsound.com/techniques/mixing-mobile
- Apple. Logic Pro, Ducker (hold). https://help.apple.com/logicpro/mac/9.1.6/en/logicpro/effects/chapter_4_section_5.html
- Tutsplus. "How to sweeten dialogue (Fairlight)". https://photography.tutsplus.com/tutorials/how-to-sweeten-dialogue-fairlight--cms-37395 · Descript. "The right way to use EQ and compression for video". https://www.descript.com/blog/article/the-right-way-to-use-eq-and-compression-for-video
- ACX (Audible). *Audio Submission Requirements*. https://www.acx.com/help/article/what-are-the-acx-audio-submission-requirements
- ANSI/ASA S3.5-1997, *Speech Intelligibility Index* (via ANSI Blog). https://blog.ansi.org/speech-intelligibility-index
- Vroomen, J.; Keetels, M. "Perception of intersensory synchrony: a tutorial review". *Attention, Perception & Psychophysics*, 72(4), 2010. DOI 10.3758/APP.72.4.871 · Cecere, R.; Gross, J.; Thut, G. 2016. https://pmc.ncbi.nlm.nih.gov/articles/PMC4915493
- LANDR. "How to make bass audible on phone speakers". https://blog.landr.com/make-bass-audible-phone-speakers · Waves. "8 tips for great sounding mixes on small speakers". https://www.waves.com/tips-for-great-mixes-on-small-speakers
- Production Advice. "Stats for nerds" (YouTube). https://productionadvice.co.uk/stats-for-nerds/
- Digiday. "85 percent of Facebook video is watched without sound", 2016. https://digiday.com/media/silent-world-facebook-video/
- TikTok for Business. "Kantar report: how brands are making noise… with sound on TikTok". https://ads.tiktok.com/business/en-US/blog/kantar-report-how-brands-are-making-noise-and-driving-impact-with-sound-on-tiktok
