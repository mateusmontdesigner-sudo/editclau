// EditClau - Criado por Mateus Silva, 2026
// EditClau — aba Guia e ajuda: visão geral, como funciona (painelSkills, no app.js), guia em texto e (tutoriais.js) os tutoriais, em abas no topo.
// Carregado antes do app.js; o conteúdo é estático; cada seção entra numa aba (AJ_ABAS).
// Ao mudar uma tela ou um fluxo, atualize a seção daqui que fala dele (e o tutorial, se houver).

// peças visuais do guia: cartões com ícone, fluxo numerado e "saiba mais" recolhido
const ajCards = (itens, cls = "") => `<div class="aj-cards ${cls}">${itens.map(([i, t, d]) => `<div class="aj-card"><span class="aj-ico">${ic(i)}</span><div><b>${t}</b><p>${d}</p></div></div>`).join("")}</div>`;
const ajFluxo = (itens) => `<ol class="aj-fluxo">${itens.map(([i, t, d]) => `<li><span class="aj-ico">${ic(i)}</span><b>${t}</b><p>${d}</p></li>`).join("")}</ol>`;
const ajMais = (titulo, html) => `<details class="aj-mais"><summary>${titulo}</summary><div>${html}</div></details>`;
const ajTeclas = (itens) => `<div class="aj-teclas">${itens.map(([k, d]) => `<div><span>${k.split(" ").map((x) => (x === "+" || x === "·" ? x : `<kbd>${x}</kbd>`)).join(" ")}</span>${d}</div>`).join("")}</div>`;

const AJ_SECOES = [
  { id: "visao", titulo: "Como o EditClau trabalha", html: `
    <p><b>Você decide e revisa; o Claude edita</b> o vídeo em código (HyperFrames). Tudo roda neste computador (<code>http://localhost:4000</code>).</p>
    <h3 class="aj-sub">${ic("midia")} Vídeo com gravação</h3>
    ${ajFluxo([["montagem", "Montagem", "Briefing e estilos"], ["claude", "O Claude monta", "<i>Enviar pedido ao Claude</i>"], ["marcar", "Revisão", "Notas no quadro"], ["faisca", "O Claude aplica", "<i>Finalizar revisão</i>"], ["exportar", "Entrega", "MP4 ou faixas"]])}
    <h3 class="aj-sub">${ic("filme")} Vídeo de animação (sem gravação)</h3>
    ${ajFluxo([["novo", "Animação", "<i>Criar vídeo → Animação (sem bruto)</i>"], ["texto", "Briefing", "Ideia e roteiro"], ["som", "Voz e visual", "Locução, elementos e cenas"], ["montagem", "Estilo e áudio", "Sem decupagem"], ["marcar", "Revisão e entrega", "Igual ao vídeo gravado"]])}
    <p class="hint">Desenho animado de história? Peça <i>EditClau Desenho: …</i> (skill Desenhista). Arte parada (post, carrossel, capa)? <i>Board de Nós</i>.</p>` },
  { id: "telas", titulo: "As telas", html: ajCards([
    ["casa", "Início", "Tudo junto: projetos recentes e os botões de criar."],
    ["filme", "Vídeo", "Os projetos de vídeo e animação."],
    ["saidaN", "Board de Nós", "Posts, carrosséis, capas e IA num quadro. O botão <i>Claude</i> no topo abre a conversa do board no chat; a setinha deixa abrir no app."],
    ["montagem", "Montagem", "Define o vídeo antes do Claude começar. O botão <i>Claude</i> no topo abre a conversa do projeto no chat do EditClau; a setinha ao lado deixa abrir no app do Claude."],
    ["marcar", "Revisão", "Vídeo por quadro, timeline e notas."],
    ["banco", "Banco visual", "Estilos de vídeo, motion, desenho e arte, seus assets e as marcas."],
    ["audio", "Áudio", "Músicas, efeitos e estilos sonoros."],
  ], "tres") + `<p class="hint">No rodapé da barra lateral: <i>Tema</i>, <i>Atualizações</i>, <i>Guia e ajuda</i> e <i>Configuração</i>. Na Revisão e no Board ela fica escondida: encoste o mouse na borda esquerda da tela e ela aparece por cima, sem mexer no resto; tire o mouse e ela some. Ctrl+B a deixa fixa à mostra (e esconde de novo).</p>` },
  { id: "fluxo", titulo: "Fazer um vídeo", html:
    ajFluxo([["novo", "1. Criar", "Do zero, de uma pasta ou importando"], ["texto", "2. Briefing", "Formato, duração, material e roteiro"], ["versao", "3. Preparar", "Gravação: decupagem. Animação: voz e visual"], ["faisca", "4. Estilo", "Escolher, deixar o Claude sugerir ou pular"], ["enviar", "5. Enviar", "Envie a mensagem que abre pronta"], ["marcar", "6. Revisar", "Uma nota por mudança"], ["exportar", "7. Entregar", "MP4 final ou faixas"]]) +
    ajCards([
      ["mic", "Ditar a nota", "<i>Ditar</i> escreve o que você fala. A transcrição é feita no seu computador; confira o texto antes de marcar. Se faltar algo neste PC, o primeiro clique mostra o que baixar, com o botão <i>Instalar</i>. Nas caixas de texto longo (briefing, pedidos, comentários, observação de cada Minha referência) e nos nós de texto e de prompt do Board de Nós, o mesmo ditado está no microfone pequeno no canto da caixa em que você está digitando; no balão de comentário sobre o vídeo, é o botão do microfone na fileira de baixo. <i>Esc</i> cancela."],
      ["claude", "Chat com o Claude", "Em qualquer tela, o ícone do <i>Claude</i> na barra lateral esquerda (ou a tecla <i>C</i>; <i>Ctrl+J</i> vale também enquanto você digita) abre um painel ao lado dela, que empurra o conteúdo para o lado (tela dividida). Dentro da Revisão ou da Montagem a conversa já abre na pasta do projeto; nas outras telas é a conversa geral, na pasta do EditClau. Ele pede sua autorização na própria caixa (<i>Permitir</i>, <i>Permitir sempre</i> ou <i>Negar</i>); <i>Conversas</i> reabre as anteriores do projeto, inclusive as do app do Claude; a lista mostra só as conversas do EditClau (do programa, do banco visual e dos projetos de vídeo e de board), e as de outras pastas do PC ficam de fora. Escolha o modelo e se ele pode editar sem perguntar. O rodapé mostra os tokens da conversa. O chat tem um login próprio, à parte do app: se o app do Claude trocar de conta, uma faixa no topo do chat avisa e o botão <i>Trocar conta do chat</i> entra na conta nova."],
      ["rabisco", "Na revisão", "<i>Rabiscar</i> aponta o lugar, o ícone <i>Banco</i>, no rodapé da caixa da nota, pede uma ficha e o ícone <i>Mídia</i> anexa um arquivo."],
      ["grade", "Guias na prévia", "<i>Guias</i>, ao lado do Rabiscar, mostra por cima do vídeo o que cada rede cobre (Reels, Stories, TikTok, Shorts, YouTube), os recortes e linhas de composição. O menu é enxuto: as redes em lista e <i>Aparência</i>, <i>Composição</i> e <i>Força</i> em submenus que abrem ao lado. <kbd>G</kbd> liga e desliga. É só na tela: não entra no vídeo. Os números das redes são aproximados."],
      ["inserir", "Só um trecho", "<kbd>I</kbd> no começo, <kbd>O</kbd> no fim e <i>Refazer só este trecho</i>."],
      ["teclado", "Teclas e faixas", "Clique no nome de uma faixa da timeline para selecioná-la e use as teclas: <kbd>V</kbd> esconde ou mostra o olho, <kbd>M</kbd> muda o som, <kbd>Z</kbd> mostra a timeline toda. O botão <i>Faixas</i> recolhe a timeline numa faixa só (nas janelas que você arruma), e o controle de <b>altura</b> (ao lado do zoom, na barra de cima da timeline) deixa as trilhas mais baixas, para telas pequenas. As notas aparecem na régua com um traço descendo pela timeline inteira: <b>bolinha</b> é nota escrita e <b>pino</b> (círculo com um canto reto no tempo) é comentário no vídeo; vários no mesmo frame mostram a contagem ao lado. Nota feita ganha um selo verde em cima (vários com parte feita, um selo vazio). Passe o mouse para ver o texto. Nas janelas soltas, mude uma de lugar arrastando a barrinha na borda de cima dela. Os botões ao lado do tempo da prévia (zoom, Rabiscar, Guias) são só ícones: deixe o mouse parado por 2 segundos para ver a dica, com a tecla em destaque quando houver atalho. Dados do vídeo e atalhos de teclado ficam no <i>⋯</i> da mesma barra, que se arruma em duas linhas quando a janela está estreita. Troque todas em <i>⋯ → Atalhos de teclado</i> (tecla <i>A</i>)."],
      ["claude", "Sessão do Claude", "O botão <i>Claude</i>, no topo da Revisão (só aparece com o chat fechado), abre a conversa atual do projeto no chat do EditClau. No <i>⋯</i>, o cartão <i>Sessão do Claude</i> faz o mesmo; <i>No app</i> abre no app do Claude e, passando o mouse, aparecem as outras sessões do projeto."],
      ["render", "Prévia", "A aba <i>Ao vivo</i> mostra a mudança sem render. <i>Renderizar prévia</i> na hora de aprovar ou entregar."],
      ["faixas", "Entrega", "<i>Guardar no banco</i> (no menu <i>⋯</i>) abre a janela do cadastro, em três passos (<i>Material</i>, <i>O que guardar</i> e <i>Detalhes</i>; Enter ou Próximo avança), com o seu vídeo, para guardar o estilo todo ou só uma legenda, transição ou efeito. Guardando o estilo todo, o Claude salva também as peças prontas (título, legenda, transições), que os próximos vídeos com esse estilo reaproveitam. <i>Exportar MP4</i> gera o vídeo final ali mesmo, sem o Claude, sempre em 1080 (mesmo com material em 4K; já com a cor, se o projeto tem): o botão vira uma barra com um X para cancelar e, pronto, ganha uma pasta para abrir o arquivo. Se falhar, ele fica vermelho e oferece <i>Pedir ajuda ao Claude</i>. <i>Exportar faixas</i> separa as camadas para o seu programa de edição: os cortes saem sem cor e a <i>Filmagem com movimentos</i> leva o efeito de cor do estilo (no CapCut, também o tratamento e o LUT; no Premiere, esses dois vão no Lumetri). Exportar não marca o vídeo como aprovado."],
      ["pasta", "Vídeo de fora", "<i>Importar vídeo para revisar</i> recebe um vídeo de qualquer programa; <i>Nova versão</i> troca o arquivo."],
    ]) + ajMais("Mais sobre cada etapa", `<ul>
      <li><b>Diretor:</b> entra no roteiro, na montagem de um vídeo novo e na escolha das tomadas da decupagem; o seu briefing e o seu estilo mandam.</li>
      <li><b>Animação (sem bruto):</b> os passos são outros: <i>Roteiro</i>, <i>Voz e tempo</i> e <i>Visual e cenas</i>, sem Decupagem; logo e imagens entram escolhendo o arquivo.</li>
      <li><b>Projeto:</b> pasta com material aparece como <i>pasta nova sem projeto</i> → <i>Transformar em projeto</i>.</li>
      <li><b>Briefing:</b> sem roteiro, <i>Criar com o Claude</i> escreve com você. Em <i>Estilo</i>, escolha um do banco, use <i>Minhas referências</i> (link ou arquivo, sem cadastrar) ou deixe o Claude escolher.</li>
      <li><b>Decupagem:</b> recorta as cenas pelo roteiro, tira erros e silêncios; <i>Levar para…</i> e <i>Trazer material</i> conversam com o seu programa de edição (Premiere, DaVinci, CapCut ou outro). Nas cenas, <b>← →</b> andam 1 quadro no vídeo sob o mouse (com <b>Shift</b>, 1 segundo). Os comentários ficam em <b>grupos por rodada</b>: abrir um grupo mostra na onda só as marcas dele, com <b>×</b> onde saiu e <b>+</b> onde entrou (clique para ir ao ponto). Arrastando na onda, o som acompanha. Cada rodada tem a sua cor.</li>
      <li><b>Finalizar revisão:</b> copia a mensagem e abre o Claude; ele aplica nota por nota e confere o antes e o depois. Nota de movimento é conferida no trecho inteiro, não num quadro só, e os erros que ele cometer ficam anotados no perfil do editor para não repetir.</li></ul>`) },
  { id: "card", titulo: "O que o card do projeto diz", html: ajCards([
    ["olho", "Miniatura", "Passe o mouse para percorrer; clique para revisar."],
    ["aviso", "Sem prévia ainda", "Falta montar: envie o pedido e a mensagem."],
    ["sino", "Aguardando o Claude", "Pedido aberto. Fechou sem montar? <i>⋯ → Cancelar a espera</i>."],
    ["atualizar", "Prévia desatualizada", "O projeto mudou depois do último render."],
    ["faisca", "Selo roxo", "O Claude está trabalhando nele agora."],
    ["pessoa", "De quem é a vez", "<i>Sua vez</i>, <i>Claude</i>, <i>EditClau</i> ou <i>Aguardando</i>. O filtro <i>Sua vez</i> mostra só o que depende de você."],
    ["mais", "Botão ⋯", "Montagem, renderizar, abrir, mudar etapa, exportar (inclusive .zip), ocultar e lixeira."],
  ], "tres") },
  { id: "padroes", titulo: "O que o Claude sempre respeita", html: ajCards([
    ["midia", "Gravação limpa", "Nada por cima da filmagem fora do efeito pedido."],
    ["gota", "Cor intocada", "Sem LUT nem correção: a cor é sua."],
    ["faixas", "Tudo separado", "Cortes, camadas, voz, trilha e efeitos em faixas próprias."],
    ["ajustar", "Margem segura", "Texto não encosta nas bordas."],
    ["marca", "Seu gosto e a marca", "Seguem o banco visual, o seu perfil e o kit de marca escolhido."],
    ["ok", "Notas conferidas", "Só vira \"feito\" o que aparece mudado."],
  ], "tres") },
  { id: "bancos", titulo: "Banco visual", html: ajCards([
    ["banco", "Estilos", "Fichas de <i>Vídeo</i> e <i>Motion</i>, com prévia ao passar o mouse. Cada uma tem um código para citar no pedido."],
    ["olho", "Ficha e combinação", "Clicar na prévia ou no título do card mostra as regras do estilo; <i>+ Combinar</i> junta vários e copia o pedido."],
    ["novo", "Referência nova", "<i>+ Referência</i> guarda o link ou arquivo, com uma tela para cada aba: <i>Vídeo</i>, <i>Motion</i> ou <i>Design</i>; <i>Pedir cadastro ao Claude</i> abre uma sessão nova com o pedido escrito (é só enviar) e o Claude transforma em ficha. A primeira versão aparece no banco como <i>avaliar</i> (veja <i>Avaliar uma ficha</i>). Enquanto o Claude cadastra ou ajusta uma referência, o card dela <b>pisca com a auréola roxa</b> e mostra <i>Claude cadastrando</i> ou <i>Claude ajustando</i>. Só para ideias ou entender um estilo, mande o link na conversa: o Claude analisa sem cadastrar."],
    ["olho", "Ver uma ficha", "Clique na imagem ou no nome: a prévia fica parada à esquerda (<i>Resultado</i>, <i>Referência</i>, <i>Lado a lado</i> e <i>Quadros</i>, conforme a ficha) e o texto fica à direita em abas. <i>Resumo</i> traz quando usar, as cores (um clique copia) e os tópicos; <i>Como fazer</i> abre um tópico por vez; <i>Medidas</i> e <i>Origem</i> guardam o resto. As setas (ou ← →) passam para a próxima ficha da lista e Esc fecha. Mover, copiar e excluir ficam nos três pontos."],
    ["olho", "Avaliar uma ficha", "Em Vídeo, Motion e Design, a aba <i>Para avaliar</i> (só aparece quando tem ficha esperando; uma bolinha azul na aba e no botão de cada motor conta as fichas esperando; com o Banco visual aberto ela se atualiza sozinha) lista só o que aguarda a sua avaliação: primeiras versões e fichas refeitas. <i>Avaliar</i> abre uma tela grande no lugar do Banco visual (a barra lateral continua; <i>Banco visual</i> ou Esc voltam). À esquerda, o palco: <i>Resultado</i>, <i>Referência</i>, <i>Lado a lado</i> (tocam juntos), o comparativo e a tira do Claude, com tocar, quadro a quadro, velocidade e zoom (<b>Ctrl + roda</b> do mouse, no ponto sob o cursor; botão do meio ou arrastar move). <b>Comentar</b>: em Vídeo e Motion é igual à Revisão. A aba <i>Comentários</i> tem os cartões das notas em cima (cada uma com a sua cor, o quadro, o tempo, editar e apagar; clicar num deles volta ao momento e abre para editar) e, no pé, a caixa <i>Nota em</i>, que vale para o instante em que você está; <b>Enter</b> marca e Shift+Enter quebra a linha. Com o vídeo parado, <b>clicar no quadro</b> abre a caixinha presa ao ponto (arraste pelo cabeçalho para mover; Esc fecha) e a nota vira um alfinete numerado na cor dela; com o vídeo tocando, o clique só pausa. As duas caixas têm o microfone para ditar e os atalhos de texto da Revisão no <b>botão direito</b>. Em Design, a caixinha abre no ponto clicado e Ctrl+Enter salva; <b>Ctrl+Z</b> desfaz e <b>Ctrl+Shift+Z</b> refaz (comentário salvo, editado ou apagado e traço; com texto na caixa, desfaz o texto). Embaixo do palco fica a <b>linha do tempo</b> da Revisão: a régua com os segundos, as miniaturas (clique ou arraste para ir ao quadro; a roda anda um quadro) e um marcador em gota na cor de cada nota (vários no mesmo quadro viram <i>+n</i>; clicar abre a nota); embaixo dela, uma linha só com o player, o trecho (<b>I</b> e <b>O</b>: o comentário passa a valer para o trecho), <i>Rabiscar</i> e o zoom. Com prévia e referência, <i>Sobrepostos</i> mostra a referência por cima do resultado (transparência ou <i>Diferença</i>), e o <i>Atraso da referência</i> (um quadro por clique) alinha os dois. <i>Rabiscar</i> (D) abre uma barra vertical que você arrasta pela alça ⠿ (duplo clique volta ao canto), com caneta, seta, elipse e retângulo em três cores; o traço vai junto com o comentário. À direita, as abas <i>Comentários</i>, <i>Resumo</i>, <i>Ficha</i>, <i>Medidas</i> e <i>Histórico</i>. <i>Pedir ajuste ao Claude</i> manda todos os comentários, cada um com o seu quadro. <i>Aprovar</i>, <i>Editar</i> e <i>Recusar</i> (em vermelho, pede confirmação) ficam no topo, e a tela de trás fica escondida. Os comentários ficam de rascunho se você sair. O <b>chat do Claude</b> abre ao lado, <b>sempre na mesma conversa daquela ficha</b>, em todas as versões (o botão <i>Chat</i> no topo o traz de volta), e <i>Pedir ajuste</i> vai para essa conversa. A <b>largura do chat</b> é sua: arraste a barrinha à direita dele (duplo clique volta ao padrão). Depois de pedir, a avaliação continua aberta e, quando a versão nova chega, a prévia atualiza sozinha com um aviso; se houver comentário sem enviar, aparece o botão <i>Ver a versão nova</i>. Com o Claude ainda trabalhando na ficha, o ajuste espera: os comentários ficam guardados. Atalhos: Espaço, ← →, D, G, I, O, Esc."],
    ["rabisco", "Desenho animado", "Em <i>Motion</i>, os estilos de desenho que você aprovou (DS01, DS02…), com a prévia tocando. Clicar na prévia ou no título mostra a receita e <i>Usar</i> copia o pedido de uma história nova."],
    ["ordenar", "Ordem e arquivos", "As abas são iguais nos três motores: <i>Tudo</i>, <i>Para avaliar</i> e as categorias. O botão de ordem começa em <i>Mais recentes</i> (o que você cadastrou hoje vem primeiro, numa grade só, com a categoria no cartão); também tem <i>Mais antigos</i>, <i>Nome</i>, <i>Código</i> e <i>Por categoria</i>, e a escolha fica guardada. <i>Arquivos</i> abre os textos de onde saem as fichas daquele motor."],
    ["ajustar", "Botão direito no card", "Ver, editar, mover, copiar, marcar como Meu estilo, selecionar ou excluir a ficha. Em Meus assets: ver maior, favoritar, copiar o caminho ou mostrar na pasta."],
    ["pasta", "Meus assets", "Os elementos do seu PC. <i>+ Pasta</i> só inclui o que tem imagem ou vídeo. Na lista, <b>Ctrl</b> ou <b>Shift + clique</b> marca várias e o <b>botão direito</b> remove, mostra no Explorer ou expande (remover não apaga nada do disco)."],
    ["saidaN", "Design", "Os estilos de arte que você aprovou (AD01, AD02…). <i>+ Referência</i> guarda uma arte (anexe imagem, PDF, PSD ou AI, ou cole um print com Ctrl+V; do PSD o Claude lê camadas, textos e efeitos com os números) e <i>Pedir cadastro ao Claude</i> manda o Claude medir e refazer o jeito. <i>Usar</i> copia a frase para colar num nó de texto ligado à saída do Board."],
    ["marca", "Marcas", "O último botão do topo: os kits de identidade, com logos, cores, fontes e encerramentos."],
    ["nota", "Conhecimento", "Em <i>Vídeo</i>, <i>Motion</i> e <i>Design</i>, a técnica que vale para qualquer estilo: o <b>seu</b> caderno no topo e os textos de teoria <b>da equipe</b> embaixo. Para anotar, mande um vídeo, uma arte ou uma dica na conversa do Claude e peça <i>anota no conhecimento de vídeo</i> (ou <i>de motion</i>, <i>de arte</i>). Gosto vai para a sua skill e regra de cliente vai para a marca."],
  ], "tres") },
  { id: "banco-audio", titulo: "Banco de áudio", html: ajCards([
    ["audio", "Ouvir e organizar", "Músicas e efeitos das suas pastas, com busca, filtros, favoritos e playlists."],
    ["som", "Estilos sonoros", "Conjuntos prontos de som, escolhidos na etapa Áudio da Montagem ou pedidos numa nota."],
    ["filme", "Extrair som de vídeos", "Tira o som dos vídeos de uma pasta e guarda no banco."],
  ], "tres") + `<p class="hint">Para levar um som ao Premiere, veja a aba <i>Premiere</i>.</p>` },
  { id: "marcas", titulo: "Marcas", html: ajCards([
    ["marca", "Kit de marca", "Logos, cores e fontes de qualquer identidade. Fica no <i>Banco visual</i>, no botão <i>Marcas</i>."],
    ["ajustar", "Botão direito na marca", "Abrir, renomear, mostrar os arquivos na pasta, selecionar ou excluir."],
    ["pasta", "Montar pela pasta", "Aponte uma pasta com os arquivos: o EditClau propõe o kit e você confere antes de salvar."],
    ["filme", "Encerramentos", "Vídeos de fecho prontos, guardados na marca e escolhidos na etapa Fechamento da Montagem."],
    ["lixo", "Excluir várias", "Marque a caixinha dos cards e escolha <i>Excluir</i> no <b>botão direito</b>. Os arquivos originais ficam no computador."],
  ]) },
  { id: "design", titulo: "Como funciona", html:
    `<p>Um quadro livre para artes paradas (post, carrossel, capa, thumbnail): você coloca o material em <b>nós</b>, liga na saída e o Claude monta a arte.</p>` +
    ajFluxo([["imagem", "Junte", "O material em nós"], ["no", "Ligue", "Puxe a linha até a saída"], ["enviar", "Gerar", "O Claude monta a arte e grava os PNGs"], ["rabisco", "Ajuste", "Rabisque o que mudar e gere de novo"]]) },
  { id: "board-material", titulo: "O material", html: ajCards([
    ["imagem", "Imagem", "Foto, print, logo ou referência. É o que o Claude vê para seguir ou usar na arte."],
    ["texto", "Texto", "O conteúdo que deve aparecer na arte, ligado à saída."],
    ["titulo", "Título e texto corrido", "Escritos soltos no quadro, para organizar. Não se ligam a nada."],
    ["nota", "Nota", "Lembrete para você. Também não se liga a nenhum nó."],
    ["marca", "Marca do board", "Escolhida ao criar o projeto (ou ao guardar um board vazio) e trocada no menu ⋯ do card, em <i>Trocar a marca…</i>. As cores e fontes do kit entram na barra de cores e vão no pedido ao Claude."],
    ["claude", "Chat do projeto", "O ícone do Claude, no fim da barra do topo, abre e fecha o chat deste board (aceso quando aberto). Passar o mouse em <i>Etapa</i>, ao lado, abre um menu no canto para mudar à mão de quem é a vez."],
  ], "tres") },
  { id: "board-ia", titulo: "Imagens e vídeo por IA", html: ajCards([
    ["pessoa", "Personagem", "Descreva a pessoa ou mascote, gere variações e use a escolhida como referência nos outros nós."],
    ["faisca", "Imagem IA", "Imagem a partir do seu texto e das referências ligadas, com variações para escolher."],
    ["filme", "Vídeo IA", "Um clipe por pedido. O nó <i>Vídeo de referência</i> mostra o movimento ou a câmera que você quer."],
  ], "tres") + `<p class="hint">Essas gerações usam o gerador de IA ligado no Claude e podem gastar créditos; o custo aparece antes.</p>` },
  { id: "board-saida", titulo: "As saídas", html: ajCards([
    ["saida1", "Saída única", "Uma imagem só. Entra tudo o que estiver ligado nela."],
    ["saidaN", "Carrossel", "Várias imagens em sequência (carrossel). Cada <i>slide</i> tem a própria entrada; o que for ligado no nó inteiro vale para todas."],
  ]) + `<p class="hint">Só o que está ligado à saída entra no pedido: nó solto fica de fora.</p>` },
  { id: "board-ajuste", titulo: "Ajustar e organizar", html: ajCards([
    ["rabisco", "Rabisco", "Circule, aponte ou escreva em cima da imagem e gere de novo. O Claude <b>faz a mudança pedida</b>; os traços não aparecem na imagem final."],
    ["grade", "Agrupar e alinhar", "Selecione vários nós para alinhar pelas bordas ou agrupar (<kbd>Ctrl</kbd>+<kbd>G</kbd>)."],
    ["mao", "Navegar", "<kbd>V</kbd> seleciona, <kbd>H</kbd> desliza o quadro; <kbd>Ctrl</kbd>+<kbd>Z</kbd> desfaz."],
    ["exportar", "Levar o projeto", "<i>Exportar .zip</i> leva o board, as referências e as artes para outro lugar."],
  ]) },
  { id: "premiere", titulo: "Painel do Premiere", html: `
    <p>Um painel do EditClau <b>dentro do Adobe Premiere</b>: leva os sons do Banco de áudio e os vídeos feitos aqui para a sua sequência, sem procurar arquivo em pasta. O EditClau precisa estar ligado no mesmo computador.</p>` +
    ajCards([
      ["audio", "Aba Áudios", "Busque, filtre por playlist, favorito ou pasta e ouça. Arraste o som (ou o nome dele) para a timeline."],
      ["marcar", "Só um trecho do som", "No player, <b>deslize</b> na onda (ou use as teclas <b>I</b> e <b>O</b> na posição tocada) para marcar: o trecho é cortado sozinho e o nome passa a arrastar só ele. Com o trecho marcado, o play toca só ele (começa na entrada e para na saída); arraste perto da borda para ajustar; Esc ou X tira a marca. Dá para arrastar o corte pelo nome ou pela própria marca na onda. O corte fica em <i>Recortes EditClau</i>, ao lado do projeto do Premiere; se você remover o clipe do projeto (ou desfizer com Ctrl+Z), o arquivo sai da pasta também."],
      ["inserir", "Do Banco de áudio", "Na janela do EditClau, arraste a linha do áudio para a timeline. Pelo navegador, com o Premiere conectado, o botão <b>Pr</b> põe o som na agulha."],
      ["faixas", "Aba Projetos", "Cada projeto mostra a miniatura (passe o mouse para vê-la andar e clique para tocar o vídeo ali mesmo). <i>Importar no Premiere</i> monta a sequência com as faixas separadas; <i>Exportar faixas</i> gera essas faixas; <i>EditClau</i> abre o projeto no app do EditClau."],
      ["faixas", "Aba Meus assets", "Os mesmos elementos da aba <i>Meus assets</i> do Banco visual: <b>arraste</b> o cartão para a timeline ou clique para ver grande."],
    ], "tres") },
  { id: "premiere-instalar", titulo: "Como instalar", html: `<p>Não há instalador separado: com o Premiere no computador, o EditClau copia o painel sozinho ao ligar (e também na instalação num PC novo).</p>` },
  { id: "premiere-passos", titulo: "Passo a passo", html: `<ol class="aj-passos">
      <li>Ligue o EditClau.</li>
      <li>Feche e abra o Premiere.</li>
      <li>No Premiere, abra <i>Janela → Extensões → EditClau</i> (só na primeira vez).</li>
      <li>Confira no <i>Banco de áudio</i>, botão <i>Premiere</i>: a luz verde indica conectado. Se não aparecer, use <i>Reinstalar</i> ali e reabra o Premiere.</li></ol>` },
  { id: "boas-praticas", titulo: "Boas práticas", html: ajCards([
    ["marcar", "Uma nota, uma mudança", "\"Aumentar o título e entrar com corte seco\" é melhor que \"mais dinâmico\"."],
    ["som", "Nota de som", "Diga onde e o quê: \"trilha alta de 0:05 a 0:09\"."],
    ["faisca", "Estilo com moderação", "1 legenda + 1 destaque e 2 a 3 transições."],
    ["pasta", "Não mova a pasta", "Enquanto o Claude trabalha nela."],
    ["desfazer", "Errou a nota?", "<kbd>Ctrl</kbd>+<kbd>Z</kbd> desfaz nas notas."],
    ["render", "Uma prévia por projeto", "Cada render substitui a anterior."],
  ], "tres") },
  { id: "economia", titulo: "Gastar menos uso do Claude", html: `
    <p>Reprodutor, notas, renders, faixas e bancos <b>não gastam</b>. Gasta quando o Claude lê, pensa e escreve.</p>
    <div class="aj-peso">${[["Histórico da conversa", 100, "o maior"], ["Imagens que ela confere", 55, "médio"], ["O que ela escreve", 50, "médio"], ["Arquivos que ela lê", 20, "pequeno"]].map(([t, p, r]) => `<div><span>${t}</span><i style="--p:${p}%"></i><em>${r}</em></div>`).join("")}</div>` +
    ajCards([["novo", "Sessão limpa por rodada", "É o que mais economiza: o Claude não relê a conversa antiga. A mensagem do pedido já leva o necessário."],
      ["desfazer", "Comando /clear", "No Claude Code, digite <code>/clear</code> para esvaziar a conversa e continuar na mesma pasta. Use depois que uma rodada terminar, nunca no meio dela."],
      ["lista", "Junte as notas", "Marque todas e finalize de uma vez."], ["aviso", "Gerador de IA à parte", "Imagens e clipes por IA podem gastar créditos do serviço que você ligou; o Claude mostra o custo antes."]]) },
  { id: "atalhos", titulo: "Atalhos", html:
    `<h3 class="aj-sub">Revisão</h3>` + ajTeclas([["Espaço", "Tocar e pausar"], ["← →", "1 quadro"], ["Shift + ← →", "1 segundo"], ["Home End", "Início e fim"], ["N", "Nova nota"], ["Ctrl + Enter", "Marcar a nota"], ["D", "Rabiscar"], ["G", "Guias na prévia"], ["I O", "Entrada e saída do trecho"], ["F", "Tela cheia"], ["H", "Modo foco"], ["Ctrl + Z", "Desfazer nas notas"], ["Ctrl + Y", "Refazer"]]) +
    `<p>Essas são as teclas de fábrica da Revisão. Para ver e trocar as suas (inclusive no estilo Premiere), use o botão de <b>teclado</b> ao lado do Rabiscar. O <b>botão direito</b> do mouse abre as ações em cima do vídeo e os textos rápidos na caixa da nota (com Shift, o menu normal). Na janela do EditClau, clicando numa <b>palavra errada</b>, as correções aparecem no topo desse mesmo menu; vale também nos comentários da Decupagem. O <b>(i)</b> ao lado do Rabiscar mostra os dados do vídeo, o volume do último render e se já há MP4 final.</p>` +
    `<h3 class="aj-sub">Timeline</h3>` + ajTeclas([["Roda", "Deslizar"], ["Alt + Roda", "Zoom"], ["Shift + Roda", "Altura das faixas"]]) +
    `<h3 class="aj-sub">Board e geral</h3>` + ajTeclas([["V · H", "Selecionar e deslizar"], ["Ctrl + A", "Selecionar tudo"], ["Ctrl + G", "Agrupar"], ["Ctrl + S", "Salvar"], ["Ctrl + B", "Recolher a barra lateral (no board e na revisão, onde ela aparece encostando o mouse na borda esquerda: deixar fixa à mostra ou esconder de novo)"]]) },
  { id: "antes", titulo: "O que o PC precisa", html: ajCards([
    ["casa", "Windows", "O servidor liga sozinho e roda escondido. Na lista de Inicialização do Windows ele aparece como <i>EditClau (servidor)</i> (a partir da primeira vez que abrir o EditClau depois de instalar ou atualizar)."],
    ["config", "Node.js e FFmpeg", "Motor do programa e do vídeo."],
    ["versao", "Git", "Usado pelos scripts."],
    ["texto", "Python", "Baixar e transcrever vídeos."],
    ["render", "HyperFrames", "Monta e renderiza."],
    ["claude", "Chat com o Claude", "Ícone na barra lateral: conversa com o Claude dentro do EditClau."],
  ], "tres") + ajMais("Instalar num PC novo", `<ol class="aj-passos">
      <li>No PC que já tem: <i>Configuração → Perfil → Gerar instalador</i>, marcando as ferramentas que vão junto.</li>
      <li>No PC novo: descompacte e dê dois cliques em <b>Instalar EditClau</b>.</li>
      <li>Siga os passos de boas-vindas (perfil novo ou trazido de outro PC).</li>
      <li>O que faltar tem o botão <b>Resolver com o Claude</b>.</li></ol>`) +
    ajMais("Meu PC aguenta?", `<p>O cartão <b>Este PC</b>, na Conferência das boas-vindas e em <i>Configuração → Manutenção</i>, mede a máquina. Mínimo: 8 GB de memória, 4 núcleos e 10 GB livres. Recomendado: 16 GB, 8 núcleos e 30 GB livres em SSD. A placa NVIDIA só é necessária para o separador de voz. PC no mínimo roda, só renderiza mais devagar.</p>`) +
    ajMais("A janela do EditClau", `<p>O EditClau abre na própria janela, pelo ícone; é por ela que se arrasta dos <i>Meus assets</i> para o editor de vídeo. Se a janela faltar, baixe em <i>Configuração → Atualizar aplicativo → Baixar o que falta</i>.</p>`) +
    ajMais("Desinstalar ou levar para outro PC", `<p><i>Configuração → Manutenção</i> desinstala (projetos e entregas ficam). Programa e regras vêm pelo GitHub; <i>Meu perfil</i> leva só o que é seu, e <i>Importar</i> junta com o que já existe: a prévia mostra cada item (estilo e lições, banco visual, marcas, receitas, extensões) com uma caixa, e <i>Aplicar tudo</i> traz de uma vez tudo o que é novo ou mais recente; em <i>Personalizar</i> cada item é um bloco que liga e desliga, e <i>Ver arquivos</i> mostra o que muda. Depois de aplicar, um painel mostra quantos arquivos entraram (novos, atualizados, somados), o que entrou em cada item e o botão <i>Abrir cópia</i> da cópia de segurança.</p>`) },
  { id: "config", titulo: "A Configuração", html: ajCards([
    ["config", "Geral", "Tema e nome do editor."],
    ["atualizar", "Atualizações", "Avisa quando há versão nova no GitHub e mostra o histórico; quem decide atualizar é você. O cartão que aparece ao abrir lista as novidades e atualiza ali mesmo: <i>Atualizar agora</i> mostra o andamento, e no fim os números e o botão <i>Recarregar a página</i>, para você recarregar quando terminar o que está fazendo. <i>Depois</i> fecha o cartão e deixa a bolinha azul na Configuração. Se aparecer \"limite de consultas\", espere a hora indicada e use Conferir de novo."],
    ["pessoa", "Perfil", "Leva o que é seu (gosto, bancos, marcas) para outro PC e gera o instalador."],
    ["chat", "Mods do chat", "Faixa acima do chat com contexto e limites de uso (só no Claude Code)."],
    ["chave", "Manutenção", "Ver se o PC aguenta, limpar arquivos temporários e desinstalar."],
  ], "tres") },
  { id: "problemas", titulo: "Se algo não funcionar", html: [
    ["A página não abre", "Abra o atalho <b>EditClau</b>. Se continuar, veja o <code>editclau.log</code>."],
    ["Meu projeto não aparece", "Atualize a lista, confira as <i>Pastas de projetos</i> e os <i>Ocultos</i>."],
    ["Enviei o pedido e nada mudou", "O pedido só vale depois de <b>enviar a mensagem</b> no Claude (app ou chat do EditClau). Use o modelo Opus e confira se ele abriu na pasta do projeto."],
    ["A revisão não mostra a mudança", "A <i>Prévia rápida</i> mostra a mudança na hora e recarrega sozinha, sem render: confira se o botão no canto da prévia diz <i>Rápida</i>. O <i>Último render</i> mostra o MP4 e só muda quando você renderiza de novo."],
    ["Grão ou escurecido no vídeo todo", "Escreva uma nota pedindo para limpar."],
    ["Vídeo importado não toca", "ProRes e .mkv são convertidos; arquivos grandes demoram."],
    ["Aparece \"Preparando para tocar aqui…\"", "O formato não toca no navegador (QuickTime com alfa, ProRes, CineForm, MXF, AIFF, TIFF, PSD…). O EditClau faz sozinho uma cópia para ver e ouvir, com a transparência, e da segunda vez abre na hora. O original não muda."],
    ["Som não chega no Premiere", "Veja a aba <i>Premiere</i> deste guia: abra <i>Janela → Extensões → EditClau</i> ou use <i>Reinstalar</i> e reabra o Premiere."],
    ["O EditClau caiu num botão", "Pode ser o antivírus. Religue e avise qual botão foi."],
  ].map(([t, d]) => ajMais(t, `<p>${d}</p>`)).join("") },
  { id: "por-dentro", titulo: "Por dentro (para quem cuida)", html: ajCards([
    ["config", "Servidor", "<code>server.js</code> (porta 4000) e a interface em <code>public/</code>."],
    ["lista", "Regras e skills", "<code>regras/</code> e as skills; veja a aba <i>Como funciona</i>."],
    ["pasta", "Cada projeto", "<code>index.html</code>, <code>MONTAGEM.json</code>, <code>REVISAO.json</code>, <code>assets/</code> e <code>renders/</code>."],
  ], "tres") },
];

// abas no topo, como as da Configuração; "como" e "tutoriais" têm conteúdo próprio
const AJ_ABAS = [
  { id: "comecar", titulo: "Começar", icone: "casa", secoes: ["visao", "telas"] },
  { id: "como", titulo: "Como funciona", icone: "estrela", secoes: [] },
  { id: "tutoriais", titulo: "Tutoriais", icone: "olho", secoes: [] },
  { id: "video", titulo: "Fazer um vídeo", icone: "filme", secoes: ["fluxo", "card", "padroes"] },
  { id: "telas", titulo: "Bancos e Marcas", icone: "banco", secoes: ["bancos", "banco-audio", "marcas"] },
  { id: "board", titulo: "Board de Nós", icone: "no", secoes: ["design", "board-material", "board-ia", "board-saida", "board-ajuste"] },
  { id: "premiere", titulo: "Premiere", icone: "timeline", secoes: ["premiere", "premiere-instalar", "premiere-passos"] },
  { id: "dicas", titulo: "Dicas e atalhos", icone: "faisca", secoes: ["boas-praticas", "economia", "atalhos"] },
  { id: "pc", titulo: "Instalação e ajustes", icone: "chave", secoes: ["antes", "config", "problemas", "por-dentro"] },
];

function renderAjuda() {
  // #/guia/<tutorial>/<passo>: abre um tutorial guiado (tutoriais.js); #/guia mostra as abas
  const m = location.hash.match(/^#\/guia\/([\w-]+)(?:\/(\d+))?/);
  if (m && TUTORIAIS.some((t) => t.id === m[1])) {
    app.innerHTML = `<div id="tt-alvo"></div>`;
    try { localStorage.setItem("editclau.guia-aba", "tutoriais"); } catch {}
    abrirTutorial($("#tt-alvo"), m[1], (+m[2] || 1) - 1, () => { location.hash = "#/guia"; });
    cleanup = () => abrirTutorial.limpar && abrirTutorial.limpar();
    return;
  }
  const secao = (id) => { const s = AJ_SECOES.find((x) => x.id === id); return `<section class="box aj-sec" id="aj-${s.id}"><h2>${s.titulo}</h2>${s.html}</section>`; };
  const corpo = (a) => a.id === "como" ? `<div class="aj-como" data-como>Carregando…</div>`
    : a.id === "tutoriais" ? `<div class="tt-indice" aria-label="Tutoriais guiados">${TUTORIAIS.map((t) => `<a class="tt-card box" href="#/guia/${t.id}/1" style="--cor:${t.cor}">
        <span class="tt-mini">${t.passos[0].cena()}</span><b>${t.titulo}</b><span class="tt-res">${t.resumo}</span><span class="tt-meta">${t.tempo} · começar →</span></a>`).join("")}</div>`
    : a.secoes.map(secao).join("");
  app.innerHTML = `
    <div class="topo-fixo"><div class="hero"><h1>Guia e ajuda</h1></div>
    <nav class="abas cfg-abas aj-abas" role="tablist">${AJ_ABAS.map((a) => `<button type="button" role="tab" data-aj="${a.id}" aria-label="${a.titulo}">${ic(a.icone)}<b>${a.titulo}</b></button>`).join("")}</nav></div>
    <div class="area-rola">
    ${AJ_ABAS.map((a) => `<div class="aj-main" data-aj-corpo="${a.id}" hidden>${corpo(a)}</div>`).join("")}</div>`;
  const abrirAba = (id) => {
    if (!AJ_ABAS.some((a) => a.id === id)) id = "comecar";
    app.querySelectorAll("[data-aj]").forEach((b) => { const on = b.dataset.aj === id; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
    app.querySelectorAll("[data-aj-corpo]").forEach((c) => { c.hidden = c.dataset.ajCorpo !== id; });
    if (id === "como") painelSkills(app.querySelector("[data-como]"));
    try { localStorage.setItem("editclau.guia-aba", id); } catch {}
  };
  app.querySelector(".aj-abas").onclick = (e) => { const b = e.target.closest("[data-aj]"); if (b) abrirAba(b.dataset.aj); };
  let ult = "comecar"; try { ult = localStorage.getItem("editclau.guia-aba") || ult; } catch {}
  abrirAba(ult);
}
