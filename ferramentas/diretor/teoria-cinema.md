# Teoria de direção cinematográfica para o papel "diretor" (planos, câmera, luz e cor, gente, narrativa visual, gênero)

**Como usar.** Base teórica do papel de IA diretor do EditClau: ele decide a visão de cada vídeo (estilo, tom, ritmo, linguagem visual) e coordena editor, motion, designer e sonorizador. Quase nunca filma: recebe a filmagem pronta (gente falando para a câmera, depoimento, locução, b-roll), decide a montagem e o que criar por cima, incluindo a **câmera virtual no HTML** (zoom, pan, push-in, parallax), e às vezes escreve o briefing de gravação. **O estilo escolhido para cada vídeo manda; esta teoria é repertório e padrão, não lei.** Quando o estilo, o briefing, a marca ou o editor pedem outra coisa, siga o pedido e diga na resposta o que mudou e por quê. A IA não assiste: lê a transcrição com tempos, os quadros parados e o "mapa do vídeo". Por isso cada regra vem com o que dá para conferir no quadro ou no número. Não repete o que já está em `editor-base/teoria-edicao.md` (corte, ritmo, 180°/30°, gancho) nem em `motion/teoria.md` (curvas, durações, tontura, motion blur); aponta para lá.

Rótulos: **[clássico]** livro de referência · **[pesquisa]** estudo com dados · **[consenso]** prática de mercado repetida por várias fontes · **[critério]** conta ou decisão da equipe, sem fonte com número. "Via resumo" = o livro não foi lido no original.

---

## 1. Linguagem de planos (tamanho, ângulo, composição)

1. **Escala de planos (pt-BR × inglês):** grande plano geral (ELS) → plano geral (LS, corpo inteiro com ambiente) → plano americano/médio-longo (MLS, joelhos) → plano médio (MS, cintura) → primeiro plano/médio-close (MCU, peito) → close (CU, rosto e ombros) → close extremo/detalhe (ECU, olhos, boca, mão, produto). **Quanto mais fechado, mais emoção e menos contexto;** quanto mais aberto, mais lugar e relação. [Mascelli 1965, via resumo; Mercado 2010, via resumo] **[clássico]**
2. **Rosto maior lê mais rápido:** no cinema, o plano médio dura ~8 s no grande plano geral e ~2,5 s no close extremo (24 filmes, > 31 mil planos); classificar a expressão fica ~50 ms mais rápido com o rosto grande e até ~200 ms mais rápido quando o quadro aberto é poluído. → Se a fala depende da expressão (depoimento emocional, reação), feche o plano; plano aberto e cheio de coisas pede mais tempo na tela. [Cutting & Armstrong 2016] **[pesquisa]**
3. **No 9:16 o padrão de quem fala é do primeiro plano ao close** (rosto + ombros/peito): a tela é pequena e o rosto precisa ser lido (item 2). Plano médio só para mostrar gesto, produto na mão ou lugar; plano geral como respiro ou abertura de cena. **[critério]** sobre [Cutting & Armstrong 2016]
4. **Plano novo = degrau de escala com motivo**: troque de tamanho quando a emoção ou a informação muda (abrir para mostrar onde, fechar para a frase forte); fechar sem motivo gasta o close (ver `teoria-edicao.md` item 4). [Mascelli 1965, "close-ups", via resumo] **[clássico]**
5. **Altura dos olhos é o padrão de confiança:** atores filmados na altura dos olhos foram julgados **mais confiáveis**; câmera mais baixa ou mais alta reduziu a confiança (atratividade não mudou). → Marca, depoimento e institucional: câmera na altura dos olhos. [Baranowski & Hecht 2018] **[pesquisa]**
6. **Contra-plongée (câmera baixa, olhando para cima) aumenta poder/dominância percebidos**; plongée (câmera alta) diminui. O efeito persiste mesmo quando o público sabe do truque. → Use câmera um pouco baixa só para autoridade/heroísmo (líder, atleta, lançamento) e com moderação: em excesso cai a confiança (item 5). [Giessner et al. 2011; Merkt et al. 2022; Baranowski & Hecht 2018] **[pesquisa]**
7. **Plongée forte = fragilidade, vigilância ou visão de mapa** (flat lay de produto, mesa de trabalho vista de cima, top shot de cidade). Em gente que fala, evite: diminui e afasta. [Mascelli 1965, via resumo; consenso] **[clássico]**
8. **Ângulo holandês (horizonte inclinado) = instabilidade/desconforto**; em vídeo de marca, só em humor, caos proposital ou transição. **[consenso]**
9. **Headroom: olhos na linha do terço de cima** (≈ 1/3 a partir do topo); headroom demais "afunda" a pessoa, de menos corta a testa sem intenção. **[consenso]** (Videomaker; Wikipedia "Headroom")
10. **No 9:16 (1080×1920), olhos em y ≈ 560–760 px** (29–40% da altura): fica abaixo da faixa de interface do topo (≈ 220 px / 14%) e deixa o terço de baixo livre para legenda acima da zona da interface (≈ 35% de baixo, ver `layout.md`). No 16:9, olhos na linha de 1/3 (y ≈ 360 de 1080). **[critério]** sobre as zonas seguras do EditClau
11. **Lead room / look room: espaço do lado para onde a pessoa olha ou anda.** Quem olha para a lente precisa de pouco (centralizada no 9:16 é o normal); quem olha para o entrevistador fora de quadro fica no terço oposto ao olhar (olha para a direita → pessoa no terço esquerdo). Quanto mais perfil, mais espaço. **[consenso]** (Videomaker; LibreTexts)
12. **Reenquadrar 16:9 → 9:16 não é cortar no meio**: siga os olhos (item 10) e o lado do olhar (item 11); duas pessoas no 16:9 viram dois planos no 9:16 ou tela dividida. O `rosto.js` dá a posição do rosto quadro a quadro. **[critério]**
13. **Profundidade: separe primeiro plano, assunto e fundo** (fundo longe da parede, luz diferente no fundo, desfoque). A imagem com camadas parece "cinema"; colada na parede parece chamada de vídeo. [ASC Shot Craft "The Talking Head"] **[consenso]**; Block trata espaço profundo × chapado como uma das sete variáveis (seção 5). [Block 2020, via resumo] **[clássico]**

## 2. Entrevista: olhar para a lente × fora da câmera

14. **Olhar para a lente = fala para o público** (apresentador, CTA, anúncio, criador de conteúdo); **olhar ao lado da lente = conversa observada** (depoimento, documentário, institucional "verdade"). Não misture os dois na mesma pessoa sem motivo. [ASC Shot Craft "The Talking Head"] **[consenso]**
15. **Olhar direto aumenta a credibilidade**: afirmações ditas olhando para a câmera foram mais aceitas como verdadeiras do que com olhar desviado (35 participantes). → Em venda, prova e CTA, prefira o take com olhar na lente. [Kreysa, Kessler & Schweinberger 2016] **[pesquisa]**
16. **No depoimento, o entrevistador senta colado à lente** (do lado que dá o espaço do item 11): o olhar fica perto da lente e a conexão sobe; quanto mais longe, mais "perfil" e frieza. Com várias pessoas, alterne o lado do entrevistador para os olhares se responderem na montagem. [ASC Shot Craft] **[consenso]**
17. **Segunda câmera do mesmo lado do eixo do olhar**, mais aberta (ou bem de perfil e mais fechada); câmera "empilhada" logo acima/abaixo da principal gera jump cut. [ASC Shot Craft] **[consenso]**
18. **Lente e distância deformam o rosto:** a ~30 cm (selfie) o nariz sai ~30% mais largo do que a ~1,5 m, onde a diferença some. Guia de documentário: 40–135 mm (equivalente full frame) para rosto. → Celular: câmera principal (~24–26 mm equiv.) a ≥ 1 m, ou a lente 2× se houver; nunca braço esticado para depoimento de marca. [Ward et al. 2018 (JAMA Facial Plast. Surg.); documentary.org] **[pesquisa]/[consenso]**

## 3. Movimento de câmera (real e virtual)

19. **Todo movimento precisa de motivo**: seguir alguém, revelar algo, aproximar de uma emoção, dar escala. Mascelli: o pan só vale se fica mais interessante ou revela mais enquanto anda. [Mascelli 1965, via resumo] **[clássico]**; motivação como critério central [Katz 1991 e Brown 2016, via resumos; No Film School 2018] **[clássico]/[consenso]**
20. **Significado de cada movimento (repertório):** pan/tilt = olhar que procura ou liga dois pontos; **push-in (dolly in)** = aproximar da emoção ou da ideia, "isso importa"; **pull-out** = distância, solidão, revelar contexto ou escala; travelling lateral (truck) = acompanhar, passar pelo mundo; pedestal/grua = subir/descer de status, abrir para o mundo (grua alta = épico, fim); câmera na mão = presença, urgência, verdade documental; gimbal/steadicam = flutuar junto, imersão sem tremer; **zoom ótico** = olhar "de fora" que aproxima sem andar (achata, lê como câmera observando); **dolly zoom** = vertigem, choque interior; **whip pan** = energia, troca de lugar/tempo; órbita (arc) = momento decisivo, herói. [StudioBinder; Mercado 2010 e Katz 1991, via resumos] **[consenso]**
21. **Movimento aumenta o envolvimento, não necessariamente a emoção**: no experimento (44 pessoas, 12 clipes de ~45 s), steadicam, dolly e câmera na mão deram mais sensação de envolvimento e de "olhar com os próprios olhos" que câmera parada, **sobretudo na cena neutra**; valência e excitação quase não mudaram (dolly subiu a excitação só na cena ambígua). → Use câmera virtual para dar vida a trecho neutro (explicação, dado); em fala já forte, a fala carrega e o quadro pode ficar parado. [Yilmaz et al. 2023] **[pesquisa]**
22. **Push-in percebido sem ser notado**: o público raramente percebe o dolly in/out se não procurar; ele age na atenção. → Push-in lento é ferramenta "invisível" de ênfase. [Matyas 2016, tese Yale, via resumo; não confirmado] **[pesquisa, fraca]**
23. **Limite de pan/travelling: ≈ 1 largura de quadro a cada 7 s (≈ 14% da largura por segundo)** a 24 fps com obturador 180°; mais rápido, o fundo "estroboscopia" (judder). É limiar suave e depende do contraste e da distância; mais quadros por segundo ajudam. [RED "Panning Speed"; regra atribuída à ASC] **[consenso]**
24. **Câmera virtual no HTML não tem motion blur por padrão, então o limite do item 23 vale ainda mais**: pan/travelling virtual de filmagem ≤ ~14% da largura/s (no 9:16 ≈ 150 px/s; no 16:9 ≈ 270 px/s). Acima disso: ou vira **whip** (rápido de propósito, ≤ ~6–10 f, com desfoque direcional; ver `motion/teoria.md` §6) ou fica lento. O meio-termo "rápido sem blur" é o que trepida. **[critério]** sobre [RED]
25. **Push-in digital contínuo: 5–10% de escala já parece um dolly real** (um preset de mercado mostra que 5–10% é quase indistinguível de um push físico); para fonte 1080, não passe de ~110–115% sem perder nitidez. [Nedomansky, via No Film School; PremiumBeat] **[consenso]**
26. **Velocidade do push-in de fala: 100 → 105–110% ao longo do trecho (≈ 3–8 s), ou seja ~1–2% de escala por segundo**, `power1.inOut`/`sine.inOut` (ease suave nas duas pontas, como um dolly real que acelera e freia). Mais de ~3%/s em tela cheia já se nota como "zoom" e não como aproximação. **[critério]** (sem número em fonte; coerente com o drift de 103–105% do `acabamento.md` e com os 5–10% do item 25)
27. **Reserva de resolução:** 4K (2160×3840) exportado em 1080×1920 permite até 200% sem perder nitidez; fonte 1080 permite ~110–115% (item 25). O diretor confere a resolução do bruto antes de planejar punch-in e push-in. [PremiumBeat] **[consenso]**
28. **Push-in termina no ponto**: o fim do movimento cai na palavra-chave ou no fim da frase forte, e o enquadramento final segue o item 10 (olhos no terço de cima). Push que "para no nada" lê como deriva. **[critério]**
29. **Pull-out no fim do bloco ou do vídeo** (110 → 100%) = fechamento, respiro, "voltar ao mundo"; casa com o epílogo mais lento de Cutting (ver `teoria-edicao.md` item 28). **[critério]**
30. **Não some movimentos opostos**: push-in na fala + pan contrário no b-roll seguinte + parallax brigam; um movimento dominante por plano, direção coerente entre planos (ver `teoria-edicao.md` item 51). **[consenso]**
31. **Câmera na mão simulada (shake)**: amplitude pequena e frequência baixa parecem respiração de operador; tremor rápido parece defeito. Use só em estilo documental, vlog ou tensão, e nunca sobre texto que precisa ser lido. **[critério]**
32. **Dolly zoom na câmera virtual**: só com a pessoa recortada (`recorte.js`): pessoa fica do mesmo tamanho enquanto o fundo cresce ou encolhe. Um por vídeo, em choque ou revelação; é gatilho de tontura (ver `motion/teoria.md` §6). [Hitchcock, *Um Corpo que Cai* 1958, como referência do efeito; critério] **[critério]**
33. **Parallax 2,5D em foto ou plano parado**: camadas com velocidades diferentes dão profundidade (item 13), mas a camada da frente não deve passar do limite do item 24. **[critério]**

## 4. Luz e cor como linguagem (o que o diretor decide)

34. **High key (claro, sombras abertas, pouco contraste) = leve, aberto, confiável**: padrão de institucional, varejo, saúde, tutorial. **Low key (escuro, contraste alto, sombras profundas) = drama, mistério, luxo, tensão**: lançamento premium, história forte. [Brown 2016, via resumo; consenso] **[consenso]**
35. **Contraste de luz no rosto mexe com a empatia**: luz de alto contraste aumentou a imitação facial (empatia afetiva, medida por EMG) diante de rostos **felizes**, não de rostos com raiva. → Depoimento emocional positivo ganha com luz lateral marcada; não é "regra de drama só". [Voodla, Lotman et al. 2020] **[pesquisa]**
36. **Luz de entrevista clássica**: fonte grande e suave de um lado da câmera, com o **lado da sombra do rosto virado para a lente**; janela serve como luz principal, na frente da pessoa e de lado; fundo um pouco mais frio que a pele. [ASC Shot Craft "The Talking Head"] **[consenso]**
37. **Brilho puxa o agradável, saturação puxa a excitação**: em cores isoladas, prazer ≈ 0,69 × brilho + 0,22 × saturação; excitação ≈ −0,31 × brilho + 0,60 × saturação; matiz pesa menos. → Para acalmar/confiar: mais claro e menos saturado; para energia: mais saturado. [Valdez & Mehrabian 1994] **[pesquisa]** (cor isolada, não filme: use como direção, não como fórmula)
38. **Temperatura como linguagem**: quente = acolhimento, nostalgia, humano; frio = tecnologia, distância, problema. A curva "frio no problema, quente na solução" já está em `teoria-edicao.md` item 55. **[consenso]**
39. **Paleta do vídeo nasce da marca e do estilo**, com 1 cor de destaque e o resto em afinidade (Block, seção 5); o diretor define o look em uma linha ("quente, contraste médio, pele natural") e o editor aplica **só em camada separável no HTML**, nunca no bruto (proteção da equipe). [Block 2020, via resumo; regras do EditClau] **[clássico]/[proteção]**

## 5. Narrativa visual (Block, mostrar × contar)

40. **Contraste aumenta a intensidade visual; afinidade diminui.** Vale para as sete variáveis de Block: espaço (profundo, chapado, limitado, ambíguo), linha, forma, tom (claro/escuro), cor, movimento e ritmo. [Block, *The Visual Story*, via resumo] **[clássico]**
41. **A intensidade visual acompanha a curva da história**: baixa na apresentação, sobe no conflito, pico no clímax, cai na resolução. → Em 30–90 s: gancho com contraste (corte, cor, escala, movimento), contexto em afinidade (planos parecidos, câmera calma), virada com o maior contraste (close extremo, push-in, cor de destaque, corte seco), CTA em afinidade limpa. [Block, via resumo] **[clássico]** + **[critério]**
42. **Escolha 1–3 variáveis para progredir, não todas**: ex. "escala vai de aberto a close" + "cor vai de fria a quente"; o resto fica constante. Mudar tudo ao mesmo tempo apaga o contraste. [Block, via resumo] **[clássico]**
43. **Mostrar > contar**: toda frase que cita algo filmável (produto, lugar, processo, resultado, número) ganha imagem; o texto na tela reforça a palavra-chave, não repete a frase inteira. **[consenso]**; quando cobrir com b-roll, ver `teoria-edicao.md` item 43.
44. **Motivo visual**: um elemento que volta (cor, objeto, gesto, enquadramento, forma do logo) e muda de sentido do começo ao fim amarra o vídeo; em vídeo curto, 1 motivo basta. **[consenso]**
45. **Abertura e fechamento rimam**: o último plano responde ao primeiro (mesmo enquadramento com outra emoção, mesmo lugar transformado, pull-out que devolve o mundo). **[consenso]**
46. **O primeiro quadro já é direção**: rosto, ação ou contraste forte no quadro 0 (regra do banco e de `teoria-edicao.md` itens 32–36); não abrir em plano geral parado sem pessoa. **[plataforma]/[critério]**

## 6. Direção de gente comum e briefing de gravação

47. **Dê tarefa, não emoção**: "conta para a Ana como foi o primeiro dia" funciona melhor que "fala com mais emoção". Pessoa comum melhora com um ouvinte real (entrevistador ao lado da lente) ou um "para quem" concreto. **[consenso]** (prática de direção de não atores; não confirmado em fonte primária)
48. **Energia para a câmera ≈ um degrau acima da conversa**: a lente "come" energia; peça mais ritmo e sorriso no começo (gancho) e no CTA, normal no meio. **[consenso]**
49. **Roteiro em blocos curtos**: gravar frase a frase ou bloco a bloco (1 ideia, ~5–15 s), com 2–3 takes de cada, o primeiro "como sair" e o último mais solto; o editor escolhe pela convicção (Murch: emoção primeiro). **[consenso]** + [Murch, via `teoria-edicao.md`]
50. **Respirar antes e depois**: 1–2 s parado olhando para a lente antes de falar e depois de terminar cada take (dá ponto de corte e reação); 10–20 s de silêncio do ambiente por local (room tone) para cobrir emendas. **[consenso]**
51. **Briefing de celular (vertical):** gravar já em 9:16, câmera principal (ou 2×) a ≥ 1 m (item 18), na **altura dos olhos** (item 5), olhos no terço de cima (item 10); 4K se o aparelho tiver, para sobrar push-in (item 27); 30 fps (ou 25 fps se a região/luz pedir); travar foco e exposição no rosto; limpar a lente. **[consenso]/[critério]**
52. **Luz de janela**: pessoa de frente ou a ~45° da janela, nunca de costas para ela; luz do teto desligada se mistura cor; fundo com 1–2 m de distância da pessoa e algo da marca ou do trabalho dela. [ASC Shot Craft] **[consenso]**
53. **Lapela a 20–30 cm da boca** (um palmo, no peito), sem roupa raspando; fone de ouvido para conferir um teste de 10 s antes de gravar. [RØDE "How to use a lavalier mic"] **[consenso]**
54. **Lista de b-roll por assunto da fala**: para cada coisa citada, 3 tamanhos (aberto para onde, médio para quem/ação, detalhe para mão/produto), **cada plano segurado ≥ 5–10 s parado** antes e depois do movimento, mais 1–2 planos com movimento motivado (entrar no lugar, seguir a mão). **[consenso]**
55. **Pedir sempre: plano de reação/escuta, mãos trabalhando, o lugar sem gente, logo/fachada, produto em uso**: é o que cobre jump cut e dá respiro. **[consenso]**

## 7. Gênero e tom (como a linguagem muda)

56. **Institucional**: altura dos olhos, high key, câmera calma (push-in lento, gimbal), planos médios e gerais de lugar, cor da marca em afinidade; contraste reservado para a virada (resultado). **[consenso]**
57. **Depoimento/case**: olhar ao lado da lente (item 14), primeiro plano a close, fundo com profundidade, luz lateral suave; push-in só nas frases de emoção; b-roll mostra o "antes/depois". **[consenso]**
58. **Publicidade/anúncio de performance**: olhar na lente (item 15), close, contraste alto desde o quadro 0, movimento e cortes mais rápidos, produto em detalhe; marca e mensagem nos 3 primeiros s (ver `teoria-edicao.md` itens 32–33). **[consenso]/[plataforma]**
59. **Documentário/história**: câmera na mão ou observacional, luz natural, planos mais longos, silêncio; menos motion por cima. **[consenso]**
60. **Vlog/criador**: lente perto (wide no braço é aceito pelo gênero, apesar do item 18), olhar na lente, jump cuts assumidos, punch-in, energia alta. **[consenso]**
61. **Humor**: tempo manda; planos mais abertos para ver o corpo e a reação; zoom rápido "de comédia" e câmera parada para o deadpan; corte na reação. **[consenso]**
62. **Tutorial**: clareza vence estilo: plano de cima ou da tela no detalhe, câmera parada, tempo para ler, setas/marcas em vez de movimento. **[consenso]**

---

## O que não dá para medir (o editor julga)

- **Atuação e verdade**: se a pessoa convence, se o sorriso é real, se a energia está alta demais (forçada) ou baixa.
- **Se o movimento parece motivado** ou "câmera mexendo por mexer"; se o push-in emociona ou distrai.
- **Se o rosto ficou bonito** (deformação de lente, luz dura no defeito de pele, ângulo que a pessoa não gosta).
- **Look e cor** na tela real do celular; se o contraste "high/low key" bate com a marca.
- **Tom do gênero** (humor funciona? institucional ficou frio?) e se a curva de intensidade (Block) é sentida.
- **Judder e tontura** de pan, parallax e dolly zoom num celular de verdade.
- **Gosto da marca e do cliente** (o que é "premium" para aquela marca).

## Conflitos com o que o EditClau já tem

> **Resolvido em 04/12/2026:** o editor pediu preferência para o conhecimento teórico; estes pontos já foram aplicados nas regras e fichas citadas (`acabamento.md` §5 câmera virtual, `ganchos.md`, `roteiro.md`, `editor-base/montagem.md` e `texto.md`). A seção fica como histórico do porquê. O estilo de cada vídeo continua mandando.

| Arquivo | Assunto | O que esta pesquisa diz |
|---|---|---|
| `editor-base/teoria-edicao.md` item 21 | Punch-in 110–130% | Correto para punch-in de **corte**; mas com bruto **1080** passar de ~110–115% perde nitidez (item 27). Com bruto 4K, sem problema. Falta a trava "conferir resolução antes". |
| `banco-visual/fichas/acabamento.md` §5 | Drift/zoom de 100 → 103–105% "por padrão" em cena gráfica | Coerente em gráfico. Em **filmagem de quem fala**, o padrão de cinema é câmera parada até haver motivo (Mascelli); o estudo de Yilmaz 2023 diz que o movimento ajuda no trecho neutro, não na fala forte. Sugestão: drift na filmagem só no trecho neutro, push-in motivado no resto. |
| `acabamento.md` §5 (parallax frente 1,3–1,5×) | Velocidade da camada da frente | Sem motion blur, a camada da frente pode passar de ~14% da largura/s e trepidar (itens 23–24). Conferir px/s da camada mais rápida. |
| `transicoes.md` T21 (punch com tremida ±6 px) | Shake no pouso | Ok como estilo; não aplicar tremor contínuo sobre texto que precisa ser lido (item 31). |
| `motion/teoria.md` §6 | Lista de gatilhos de tontura | Acrescentar o **dolly zoom** (item 32) e o limite de pan virtual em px/s (item 24), que lá não tem número. |
| Gênero vlog × item 18 | Lente perto deforma o rosto | Não é conflito: vlog aceita a deformação; depoimento de marca não. O briefing de filmagem precisa dizer qual dos dois. |

## Fontes

- Mascelli, Joseph V. *The Five C's of Cinematography*. Cine/Grafic, 1965 (Silman-James). Não lido; via resumos: https://www.robertcmorton.com/the-5-cs-of-cinematography/ · https://nofilmschool.com/what-close-ups-are-for · https://silmanjamespress.com/the-five-cs-of-cinematography/
- Block, Bruce. *The Visual Story*. Focal Press/Routledge, 3ª ed. 2020/2021. Não lido (O'Reilly recusou); via resumos: https://betterposters.blogspot.com/2022/07/review-visual-story.html · https://scriptreader.ai/guides/visual-story-block · https://www.routledge.com/The-Visual-Story-Creating-the-Visual-Structure-of-Film-TV-and-Digital/Block/p/book/9781138014152
- Katz, Steven D. *Film Directing Shot by Shot*. Michael Wiese, 1991. **Não lido nem resumo confirmado**; citado só como referência geral de motivação/movimento.
- Brown, Blain. *Cinematography: Theory and Practice*. Routledge, 3ª ed. 2016. **Não lido**; citado como referência geral (high/low key, motivação).
- Mercado, Gustavo. *The Filmmaker's Eye*. Focal Press, 2010. Não lido; capítulos por tipo de plano: https://www.taylorfrancis.com/chapters/mono/10.4324/9781315770857-30/dolly-shot-gustavo-mercado
- ASC (Shot Craft). "The Talking Head — Shooting Interviews". American Society of Cinematographers. https://theasc.com/blog/shot-craft/the-talking-head
- RED Digital Cinema. "Panning Speed Best Practices" (regra dos 7 s). https://www.reddigitalcinema.com/red-101/camera-panning-speed
- Yilmaz, M. B.; Lotman, E.; Karjus, A.; Tikka, P. "An embodiment of the cinematographer: emotional and perceptual responses to different camera movement techniques". *Frontiers in Neuroscience* 17:1160843, 2023. https://pmc.ncbi.nlm.nih.gov/articles/PMC10352452
- Matyas, (tese de graduação, Yale Cognitive Science), 2016, dolly in/out e atenção. https://cogsci.yale.edu/sites/default/files/files/Thesis2016Matyas.pdf (não aberto)
- Cutting, J. E.; Armstrong, K. L. "Facial expression, size, and clutter: Inferences from movie structure to emotion judgments and back". *Attention, Perception, & Psychophysics* 78, 2016. https://pmc.ncbi.nlm.nih.gov/articles/PMC4819543/
- Baranowski, A. M.; Hecht, H. "Effect of Camera Angle on Perception of Trust and Attractiveness". *Empirical Studies of the Arts* 36(1), 2018. https://journals.sagepub.com/doi/10.1177/0276237417710762 (só resumo)
- Giessner, S. R. et al. "The power of pictures: vertical picture angles in power pictures". *Media Psychology* 14, 2011. https://repositorio.iscte-iul.pt/bitstream/10071/6966/1/Giesser_2011MediaPsychology.pdf (via citação)
- Merkt, M.; Weingärtner, S.; Schwan, S. Ângulo de câmera e julgamento de poder, 2022 (citado via busca; título não confirmado). https://econtent.hogrefe.com/doi/10.1027/1864-1105/a000295 (artigo que cita a linha de pesquisa)
- Kreysa, H.; Kessler, L.; Schweinberger, S. R. "Direct Speaker Gaze Promotes Trust in Truth-Ambiguous Statements". *PLoS ONE*, 2016. https://pubmed.ncbi.nlm.nih.gov/27643789/
- Ward, B. et al. "Nasal Distortion in Short-Distance Photographs: The Selfie Effect". *JAMA Facial Plastic Surgery*, 2018. https://amp.cbc.ca/news/health/selfies-distort-nose-1.4566113 (via reportagem) · lentes 40–135 mm: https://documentary.org/feature/beyond-talking-head-step-step-guide-shooting-documentary-interviews
- Voodla, A.; Lotman, E.; Kolnes, M.; Naar, R.; Uusberg, A. "Cinematographic High-Contrast Lighting Can Facilitate Empathetic Affective Mimicry". *Projections* 14(1), 2020. https://berghahnbooks.com/journals/proj/issue/14/1 (só resumo)
- Valdez, P.; Mehrabian, A. "Effects of color on emotions". *Journal of Experimental Psychology: General* 123(4), 1994. https://pubmed.ncbi.nlm.nih.gov/7996122/
- Push-in digital: No Film School, "Get the Perfect Slow Push-In in Post with Vashi Nedomansky's Premiere Pro Preset". https://nofilmschool.com/push-post-vashi-nedomanskys-premiere-pro-preset · PremiumBeat, "How to Create Digital Zooms with 4K Footage". https://www.premiumbeat.com/blog/create-digital-zooms-4k-footage
- StudioBinder, tipos de movimento de câmera. https://studiobinder.com/blog/different-types-of-camera-movements-in-film · No Film School, "The Key to Good Camera Movement: Motivation", 2018. https://nofilmschool.com/2018/06/key-good-camera-movement-motivation
- Headroom/look room: Videomaker "Framing Good Shots" https://www.videomaker.com/article/9231-framing-good-shots · Wikipedia "Headroom (photographic framing)" https://en.wikipedia.org/wiki/Headroom_(photographic_framing)
- RØDE. "How To Use a Lavalier Mic". https://rode.com/en/about/news-info/how-to-use-a-lavalier-mic
- EditClau (internos): `ferramentas/editor-base/teoria-edicao.md`, `ferramentas/motion/teoria.md`, `banco-visual/fichas/acabamento.md`, `ritmo-e-broll.md`, `transicoes.md`, `layout.md`.
