// EditClau — aba Guia e ajuda: visão geral da ferramenta, guia em texto e (tutoriais.js) os tutoriais guiados por telas.
// Carregado antes do app.js; o conteúdo é estático, só o índice lateral reage à rolagem.
// Ao mudar uma tela ou um fluxo, atualize a seção daqui que fala dele (e o tutorial, se houver).

const AJ_SECOES = [
  { id: "visao", titulo: "O EditClau em 1 minuto", html: `
    <p>O EditClau é a <b>central de edição com o Claude</b>, aberta no navegador deste computador (<code>http://localhost:4000</code>). <b>Você decide e revisa</b>; o <b>Claude edita</b> o vídeo em código (HyperFrames); o EditClau organiza o pedido, mostra o resultado e entrega as faixas para o Premiere ou o CapCut.</p>
    <ol class="aj-ciclo">
      <li><b>Montagem</b>Briefing e estilos do Banco visual, etapa por etapa (com Decupagem opcional).</li>
      <li><b>Claude monta</b><i>Enviar pedido</i> abre a sessão na pasta do projeto, com o pedido escrito.</li>
      <li><b>Revisão ao vivo</b>O vídeo toca direto do código. Notas presas ao quadro, com rabisco.</li>
      <li><b>Claude aplica</b><i>Finalizar revisão</i>: ele faz nota por nota e confere o antes e o depois.</li>
      <li><b>Entrega</b><i>Faixas</i> para Premiere/CapCut ou <i>Exportar MP4</i>. Nada disso aprova o vídeo.</li>
    </ol>
    <p>Repita a revisão quantas rodadas precisar. Mudou só um pedaço? <i>Trecho isolado</i>. Quer mexer você mesmo nas camadas? <i>Edição</i>. Arte estática (post, carrossel, capa)? Aba <i>Board de Nós</i>.</p>
    <p class="hint">O EditClau não gasta uso do Claude: só o Claude trabalhando consome (ver <i>Usar o Claude com economia</i>).</p>` },
  { id: "telas", titulo: "As telas", html: `
    <div class="aj-telas">
      <div><b>Início, Vídeo e Board de Nós</b>Os cards dos projetos (vídeo e design): prévia ao passar o mouse, busca, filtros, seleção em lote, <i>Ocultos</i> e o selo roxo <i>Claude editando</i>. <i>Criar vídeo</i> e <i>Criar no Board de Nós</i> abrem as formas de começar.</div>
      <div><b>Montagem</b>Briefing (com roteiro e <i>Estilo completo</i>), Decupagem, ritmo, legendas, transições, layouts, cores, áudio, fechamento, resumo e <i>Andamento</i>.</div>
      <div><b>Revisão</b>Player por frame, abas <i>Ao vivo</i> e <i>Último render</i>, timeline com faixas por tipo, notas com rabisco, ficha do banco e mídia, trecho isolado, faixas e MP4.</div>
      <div><b>Edição</b>Na revisão, <i>✎ Preparar timeline</i> renderiza cada camada e abre um editor tipo Premiere: trilhas, posição, escala, keyframes, M/S e medidor de picos.</div>
      <div><b>Banco visual</b>Fichas de estilo em três motores: <i>Vídeo</i> (legendas, layouts, transições, efeitos, paletas, ganchos, referências), <i>Design</i> e <i>Motion</i> (estilos completos e Prompts).</div>
      <div><b>Banco de áudio</b>Músicas e efeitos das suas pastas: forma de onda, ★, playlists e envio para a sequência do Premiere.</div>
      <div><b>Marcas</b>O kit de cada empresa (logos, cores, fontes, elementos) e os encerramentos prontos, usados na etapa Fechamento da Montagem.</div>
      <div><b>Rodapé da barra lateral</b><i>Motor</i> (quem faz os pedidos: <b>Claude Code</b>, o principal, ou <b>OpenCode</b>, o secundário, que abre numa janela própria já com o pedido; com o OpenCode o botão mostra o selo <i>OC</i>, e <i>Modelos do OpenCode…</i> escolhe o modelo de código e o que enxerga imagem. O trabalho fica nos arquivos do projeto, então um motor continua de onde o outro parou. Se o Claude não abrir, o aviso oferece <i>Abrir no OpenCode</i>), <i>Tema</i>, <i>Atualizações</i> (o que mudou no EditClau deste PC), <i>Guia e ajuda</i> e <i>Configuração</i> (meu perfil, instalador, cache). <kbd>Ctrl</kbd>+<kbd>B</kbd> recolhe a barra.</div>
    </div>` },
  { id: "antes", titulo: "Antes de começar (o que precisa)", html: `
    <h3 class="aj-sub">Obrigatório</h3>
    <ul class="aj-check">
      <li><b>Windows</b> com o servidor do EditClau ligado. Ele liga sozinho com o Windows e roda escondido. Se a página não abrir, use o atalho <b>EditClau</b> da Área de Trabalho; para desligar, <code>Parar EditClau.vbs</code> na pasta do EditClau.</li>
      <li><b>Node.js 22+</b> e <b>FFmpeg</b> (com o ffprobe) instalados.</li>
      <li><b>Git</b> (Git Bash): os scripts do banco visual e os comandos do Claude usam.</li>
      <li><b>Python 3.9+</b> com <code>yt-dlp</code>, <code>faster-whisper</code> e <code>numpy</code>, e o modelo de transcrição (~470 MB): para o Claude assistir, baixar e transcrever vídeos de links e cadastrar referências sem gastar créditos (skill <i>assistir-video</i>).</li>
      <li><b>HyperFrames</b>, que roda pelo <code>npx</code> e usa o Chrome dele por baixo para renderizar e tirar quadros.</li>
      <li><b>App do Claude</b> (Claude Code) com as skills de vídeo: <i>hyperframes</i>, <i>banco-visual</i> (do perfil do editor) e a skill pessoal do editor. Pedidos do EditClau rodam no modelo <b>Opus</b>.</li>
      <li><b>Pastas de projetos:</b> em <i>Vídeo → Pastas de projetos</i>, diga onde ficam os vídeos (o EditClau procura nas subpastas também).</li>
    </ul>
    <h3 class="aj-sub">Opcional, conforme o uso</h3>
    <ul>
      <li><b>Magnific</b> (só com conta de plano pago): imagens e vídeos por IA, só no Board de Nós, com custo em créditos (o Claude mostra antes). Não fica na loja de conectores do Claude: é ligado no Claude Code pelo endereço <code>https://mcp.magnific.com</code>. No fim dos passos de boas-vindas, <b>Como ligar</b> faz isso com o Claude.</li>
      <li><b>Premiere</b>: o painel EditClau (assinado) instala sozinho e recebe sons e faixas.</li>
      <li><b>Mod da barra de sessão</b> do Claude: a tela Vídeo oferece instalar.</li>
    </ul>
    <h3 class="aj-sub">Instalar num PC novo</h3>
    <ol class="aj-passos">
      <li>Num PC que já tem o EditClau: <i>Configuração → Gerar instalador</i>. Marque as <b>ferramentas portáteis</b> que vão junto (Node.js, FFmpeg, Git, Python com os pacotes, o Chrome do HyperFrames, o modelo de transcrição e os módulos do EditClau): saem deste PC e, no PC novo, entram prontas, sem precisar baixar nem instalar nada à parte. Com tudo marcado o kit fica com cerca de 1,3 GB; a primeira vez leva uns minutos e depois fica guardado.</li>
      <li>No PC novo: descompacte e dê dois cliques em <b>Instalar EditClau</b>. Ele usa o que o PC já tem (inclusive Node e Python portáteis); o que faltar entra pela versão portátil do kit, em <code>%LOCALAPPDATA%EditClauerramentas</code>, e vai para o PATH do usuário. Só sem o kit ele tenta o winget, que pode pedir administrador. Depois copia o programa, cria os atalhos e abre o EditClau.</li>
      <li>O EditClau abre no navegador com a animação de abertura e os <b>passos de boas-vindas</b>: o seu perfil (novo, com o seu nome, ou <b>trazido de outro PC</b> com o arquivo de <i>Configuração → Meu perfil</i>), a conferência do computador, as pastas e os opcionais, sempre clicando em Próximo.</li>
      <li>O que não deu para instalar aparece na conferência e no resumo do fim com o botão <b>Resolver com o Claude</b>: o pedido já vai escrito, é só enviar, e a lista fica verde sozinha quando cada item fica pronto. Só o que é seu fica na tela, passo a passo: instalar o app do Claude e entrar na conta, e (opcional, com assinatura) entrar na conta Magnific.</li>
    </ol>
    <p>Sem o Premiere no PC, o painel é só pulado; quando o Premiere for instalado, ele entra sozinho na próxima vez que o EditClau ligar.</p>
    <p>A animação do logo toca em tela cheia na abertura dos passos de boas-vindas, na instalação. <b>Pular</b>, Esc ou Enter seguem direto.</p>
    <h3 class="aj-sub">Usar como aplicativo (sem a barra do navegador)</h3>
    <p>Em <i>Configuração → Aplicativo</i> (ou no fim dos passos de boas-vindas), <b>Instalar como aplicativo</b>: o EditClau passa a abrir numa janela própria, com ícone na barra de tarefas, como um programa. Não instala nada no Windows (é o Chrome ou o Edge). Na primeira vez, clique na setinha <b>⌃</b> no alto da janela, ao lado dos botões de minimizar: a barra do navegador some e fica só a faixa fina do EditClau, que serve para arrastar a janela (dois cliques maximizam). O atalho <b>EditClau</b> da Área de Trabalho passa a abrir o aplicativo. Se você já tinha instalado do jeito antigo e a setinha não aparece, desinstale o aplicativo (menu ⋮ → Desinstalar) e instale de novo por aqui.</p>
    <h3 class="aj-sub">Desinstalar</h3>
    <p>Em <i>Configuração → Desinstalar o EditClau…</i>: você marca o que sai (programa, ferramentas portáteis, atalhos, o que o EditClau pôs no Claude e no Premiere, caches; o banco visual e o seu perfil vêm desmarcados), deixa marcado <b>Salvar meu perfil em Documentos antes</b> e escreve <b>DESINSTALAR</b> para confirmar. Seus projetos, entregas e pastas de áudio e de encerramentos nunca são apagados. No fim, dois cliques em <b>Terminar desinstalação do EditClau</b> (na Área de Trabalho) desligam o EditClau e apagam a pasta do programa e as ferramentas, tirando-as do PATH.</p>
    <h3 class="aj-sub">Atualizar outro computador</h3>
    <p>Em <i>Configuração</i>: o programa e as regras da equipe vêm pelo GitHub (<i>Atualizações</i>). <b>Meu perfil</b> leva só o que é seu: gosto e lições, banco visual, marcas, receitas e favoritos. No outro PC, <i>Importar</i> mostra o que muda e junta com o que já está lá: o mais novo continua e as lições se somam. Rodar o instalador num PC que já tem o EditClau também atualiza, sem mexer em projetos, pastas e perfil.</p>
    <h3 class="aj-sub">Editor novo, sem perfil</h3>
    <p>O Claude segue o padrão da equipe (regras, acabamento, banco visual e kits dos clientes). Com o nome do editor, o EditClau cria o perfil (skill <code>editor-&lt;nome&gt;</code>), que aprende o gosto dele a cada revisão. Se ninguém definiu o editor, o EditClau pergunta ao abrir; dá para trocar em <i>Configuração → Editor deste PC</i>.</p>` },
  { id: "fluxo", titulo: "O fluxo de um vídeo, passo a passo", html: `
    <ol class="aj-passos">
      <li><b>Crie ou traga o projeto.</b> <i>Criar vídeo</i>: do zero, de uma pasta que você já juntou (ela aparece no topo como <i>pasta nova sem projeto</i> → <i>Transformar em projeto</i>), ou importar (vídeo para revisar, .zip, pasta).</li>
      <li><b>Briefing.</b> Formato, duração, material e roteiro pesam mais; o resto pode ser curto. Sem roteiro? <i>✦ Criar com a IA</i> escreve com você. Quer um vídeo inteiro no jeito de uma referência? <i>Estilo completo</i>, no fim do briefing (uma ficha de Motion ou de Vídeo, ou um vídeo avulso).</li>
      <li><b>Decupagem (opcional).</b> Marque os vídeos brutos e as tarefas: recortar as cenas pelo roteiro, cortar silêncios e limpar a voz (no computador ou por IA). <i>Levar para…</i> monta as cenas para o Premiere/CapCut; <i>Trazer material</i> traz de volta o que você editou lá.</li>
      <li><b>Etapas de estilo.</b> Em cada uma: <i>Escolher</i> (passe o mouse para ver a prévia de cada ficha), <i>IA sugere</i> ou <i>Pular</i>. A Montagem avisa quando passar do recomendado (1 legenda + 1 destaque, 2–3 transições, 1 paleta). Receitas guardam combinações para reaproveitar; o relógio no topo é o histórico.</li>
      <li><b>Enviar pedido.</b> No Resumo, <i>Enviar pedido</i> abre a sessão do projeto com o pedido escrito: <b>envie a mensagem lá</b>, sem isso nada acontece. A etapa <i>Andamento</i> acompanha; quando ele termina, a revisão abre ao vivo.</li>
      <li><b>Revise por frame.</b> Pare no quadro exato, escreva a mudança e <i>Marcar neste frame</i>. Use <i>Rabiscar</i> para apontar o lugar, <i>+ Banco</i> para pedir uma ficha e <i>Mídia</i> para anexar um arquivo. Uma nota por mudança.</li>
      <li><b>Finalize a revisão.</b> <i>Finalizar</i> copia a mensagem e abre o Claude: <kbd>Ctrl</kbd>+<kbd>V</kbd> e <kbd>Enter</kbd>. Ele aplica nota por nota (um aviso aparece a cada uma), confere pelos quadros do código e <b>não renderiza o vídeo inteiro a cada rodada</b>: a aba <i>Ao vivo</i> já mostra a versão nova. Repita com <i>Rodada (+)</i>.</li>
      <li><b>Mudou só um pedaço?</b> Aperte <kbd>I</kbd> no começo e <kbd>O</kbd> no fim, e <i>✂ Refazer só este trecho</i>. O trecho vira um projeto à parte, com prévia e faixas próprias; nada é juntado ao vídeo inteiro. As abas <i>Vídeo inteiro</i>, <i>Trecho</i> e <i>Original</i> ficam acima da timeline.</li>
      <li><b>Renderize quando for aprovar ou entregar.</b> <i>Renderizar prévia</i> gera o MP4 (aba <i>Último render</i>, com ponto laranja se o projeto mudou depois). É dele que saem as faixas.</li>
      <li><b>Entregue.</b> <i>Faixas</i> abre "O que exportar?" (tudo ou só algumas faixas): Premiere (XML que monta a sequência, com a filmagem já com os movimentos de câmera e uma cópia limpa embaixo) ou CapCut (arquivos numerados). <i>Exportar MP4</i> pede ao Claude o arquivo final em qualidade máxima. Nenhum dos dois aprova ou trava o vídeo.</li>
    </ol>` },
  { id: "padroes", titulo: "Padrões que o Claude sempre segue", html: `
    <ul class="aj-check">
      <li><b>Gravação limpa:</b> fora do trecho de um efeito pedido, o que aparece sobre a filmagem é a filmagem. Nada de grão, vinheta, escurecimento, véu de cor, HUD de cantos ou ajuste de cor ligados o vídeo inteiro. Uma conferência automática (<code>limpeza.js</code>) aponta o que sobrou no fim de cada rodada.</li>
      <li><b>Cor da filmagem intocada:</b> sem LUT, grade ou correção; você faz a cor depois. Única exceção: o efeito de cor que faz parte de uma ficha escolhida (ex.: o P&amp;B do gancho G01), só no trecho dela.</li>
      <li><b>Tudo separado para o editor:</b> cada corte é um arquivo puro, cada camada tem a sua faixa (textos, gráficos, fundos, efeitos, recortes) e voz, trilha e efeitos sonoros saem separados, nunca só um mix pronto. Efeito sonoro sempre audível.</li>
      <li><b>Margem de segurança:</b> nenhum texto encosta nas bordas (100 px livres de cada lado em 1080).</li>
      <li><b>Banco e gosto do editor primeiro:</b> o Claude parte das fichas do Banco visual e da skill pessoal do editor; o kit do cliente (aba Marcas) manda nas cores e fontes.</li>
      <li><b>Notas conferidas:</b> só marca "feito" o que aparece mudado no quadro <i>depois</i>; o resto volta como pendente, com a explicação.</li>
    </ul>
    <p class="hint">As regras completas ficam na pasta <code>regras/</code> do EditClau e vêm com o programa.</p>` },
  { id: "card", titulo: "Entendendo os cards de projeto", html: `
    <ul>
      <li><b>Miniatura com vídeo:</b> passe o mouse para percorrer; clique para revisar.</li>
      <li><b>"Sem prévia ainda":</b> o vídeo ainda não foi montado. Clique para ver o que falta (normalmente: <i>Enviar pedido</i> e enviar a mensagem).</li>
      <li><b>"Aguardando o Claude":</b> o pedido foi aberto no Claude e a revisão fica travada até ele montar. Se a sessão foi fechada sem montar: <i>⋯ → Cancelar a espera</i> ou <i>Abrir o pedido de novo</i>.</li>
      <li><b>"Prévia desatualizada":</b> o vídeo mudou depois do último render (no código, na timeline ou na mídia). A revisão ao vivo já mostra a versão atual; renderize quando for entregar.</li>
      <li><b>Selo roxo "Claude editando":</b> o Claude está trabalhando no projeto agora.</li>
      <li><b>"Exportado · MP4 final / faixas ✓":</b> só um registro; você continua editando.</li>
      <li><b>Botão ⋯:</b> Montagem, renderizar, abrir no Claude, abrir pasta, exportar projeto (.zip), mudar etapa, ocultar da lista e mover para a lixeira (nada é apagado de vez).</li>
    </ul>` },
  { id: "boas-praticas", titulo: "Boas práticas", html: `
    <ul class="aj-check">
      <li><b>Uma nota = uma mudança</b>, no quadro em que ela acontece. Curta e concreta: "aumentar o título e entrar com corte seco" funciona melhor que "deixar mais dinâmico".</li>
      <li><b>Notas de som: diga onde e o quê.</b> O Claude <i>mede</i> o áudio (volume, picos, silêncios, trilha × voz), mas não ouve timbre nem ruído: "trilha alta de 0:05 a 0:09, abaixar sob a voz", "fade de 1 s no fim da música". Nota de som é a única em que ele renderiza a prévia, para medir.</li>
      <li><b>Selo de áudio da revisão:</b> <i>Áudio ✓</i> ou <i>Áudio: N avisos</i> (clique para ver e ir ao trecho). O ouvido final continua sendo o seu.</li>
      <li><b>Estilos com moderação:</b> 1 legenda + 1 destaque e 2–3 transições por vídeo. Fichas com ✂ recortam a pessoa em todos os quadros e pesam no render.</li>
      <li><b>Mexeu na timeline?</b> Os seus ajustes ficam registrados e o Claude não desfaz o que você fez.</li>
      <li><b>Não renomeie nem mova a pasta</b> de um projeto enquanto o Claude trabalha nele.</li>
      <li><b>Errou numa nota?</b> <kbd>Ctrl</kbd>+<kbd>Z</kbd> desfaz as ações nas notas (não no vídeo: para isso, escreva uma nota pedindo para voltar).</li>
      <li><b>Render e exportação em andamento</b> aparecem no card e no canto do cabeçalho, em qualquer tela, com a lista de cada faixa.</li>
      <li><b>Uma prévia por projeto</b> (<code>renders/editclau/previa.mp4</code>); cada render substitui a anterior.</li>
    </ul>` },
  { id: "economia", titulo: "Usar o Claude com economia", html: `
    <p>Reprodutor, notas, renders, faixas e bancos rodam no seu computador e <b>não gastam</b> uso do Claude. O uso (tokens) vai quando o Claude lê, pensa e escreve.</p>
    <table class="aj-tab"><tr><th>O que consome</th><th>Peso</th></tr>
      <tr><td><b>Histórico da conversa</b>: a cada mensagem o Claude relê a conversa inteira</td><td>O maior</td></tr>
      <tr><td><b>Imagens que ele confere</b> (quadros, prints, folhas de contato)</td><td>Médio</td></tr>
      <tr><td><b>Código e respostas que ele escreve</b></td><td>Médio</td></tr>
      <tr><td><b>Investigar problemas</b> (algo que trava ou sai errado)</td><td>Variável</td></tr>
      <tr><td><b>Arquivos que ele lê</b> (fichas, regras, notas)</td><td>Pequeno</td></tr></table>
    <ul class="aj-check">
      <li><b>Uma sessão nova por rodada de revisão.</b> A mensagem do <i>Finalizar</i> já traz tudo. É o que mais economiza.</li>
      <li><b>"Abrir a sessão" retoma a conversa antiga</b>, com todo o histórico: use quando a rodada depende de algo combinado antes.</li>
      <li><b>Junte as notas e finalize de uma vez</b>, em vez de uma alteração por mensagem.</li>
      <li><b>Créditos do Magnific (só no Board de Nós) são à parte</b> do uso do Claude: o Claude mostra o custo antes de gerar.</li>
      <li><b>Para ver para onde foi o uso:</b> no Claude, <code>/explain-usage</code>.</li>
    </ul>` },
  { id: "atalhos", titulo: "Atalhos", html: `
    <h3 class="aj-sub">Revisão</h3>
    <table class="aj-tab"><tr><th>Tecla</th><th>O que faz</th></tr>
      <tr><td><kbd>Espaço</kbd></td><td>Play / pause</td></tr>
      <tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>Volta / avança 1 quadro</td></tr>
      <tr><td><kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd></td><td>Volta / avança 1 segundo</td></tr>
      <tr><td><kbd>Home</kbd> <kbd>End</kbd></td><td>Agulha no início / no fim</td></tr>
      <tr><td><kbd>N</kbd></td><td>Escrever nota no quadro atual</td></tr>
      <tr><td><kbd>Ctrl</kbd> + <kbd>Enter</kbd></td><td>Marcar a nota</td></tr>
      <tr><td><kbd>D</kbd></td><td>Rabiscar no quadro (caneta, seta, círculo, retângulo); <kbd>Ctrl</kbd>+<kbd>Z</kbd> apaga o último traço; D ou Esc sai</td></tr>
      <tr><td><kbd>I</kbd> <kbd>O</kbd></td><td>Entrada e saída do trecho isolado</td></tr>
      <tr><td><kbd>F</kbd></td><td>Tela cheia da prévia</td></tr>
      <tr><td><kbd>H</kbd></td><td>Modo foco (só o vídeo, com o timecode por cima); H ou Esc sai</td></tr>
      <tr><td><kbd>Ctrl</kbd> + roda / pinça</td><td>Sobre o vídeo: zoom da prévia</td></tr>
      <tr><td>Roda / <kbd>Alt</kbd> + roda / <kbd>Shift</kbd> + roda</td><td>Sobre a timeline: desliza / zoom / altura das faixas (dois cliques nos controles: tudo volta a caber)</td></tr>
      <tr><td><kbd>Ctrl</kbd> + <kbd>Z</kbd> · <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd> (ou <kbd>Ctrl</kbd> + <kbd>Y</kbd>)</td><td>Desfazer / refazer nas notas</td></tr></table>
    <h3 class="aj-sub">Board do Design</h3>
    <table class="aj-tab"><tr><th>Tecla</th><th>O que faz</th></tr>
      <tr><td><kbd>V</kbd> · <kbd>H</kbd></td><td>Selecionar · deslizar o quadro</td></tr>
      <tr><td><kbd>Ctrl</kbd> + <kbd>A</kbd> · <kbd>Ctrl</kbd> + <kbd>G</kbd></td><td>Selecionar tudo · agrupar a seleção (<kbd>Shift</kbd>: em quadro)</td></tr>
      <tr><td><kbd>Ctrl</kbd> + <kbd>Z</kbd> · <kbd>Ctrl</kbd> + <kbd>S</kbd></td><td>Desfazer · salvar agora</td></tr></table>
    <p class="hint">Em qualquer tela: <kbd>Ctrl</kbd>+<kbd>B</kbd> recolhe a barra lateral. Os divisores da revisão arrastam (duplo clique volta), e as janelas da revisão encaixam pela alça ⠿.</p>` },
  { id: "bancos", titulo: "Banco visual, Banco de áudio e Marcas", html: `
    <ul>
      <li><b>Banco visual:</b> escolha o motor no topo (<i>Vídeo</i>, <i>Design</i>, <i>Motion</i>) e a categoria. Cada ficha tem código (L02, T03, MS01, PM045…), prévia em vídeo ao passar o mouse e as regras. Em <i>Motion</i>: <i>Estilos</i> (um vídeo inteiro de referência, para seguir o vídeo todo) e <i>Prompts</i> (240 motions da galeria prompt-motion.com, com o resumo do prompt). Para citar uma ficha, use o código no pedido ou numa nota.</li>
      <li><b>Referência nova:</b> <i>+ Referência</i> guarda o link ou o arquivo (e o trecho do estilo). Ela aparece no topo da categoria como <i>Aguardando cadastro</i>; <i>Pedir cadastro (n)</i>, no topo do banco, manda o Claude transformar em ficha. Fichas novas ganham a etiqueta <i>Nova</i> por 7 dias. <i>Editar</i> e <i>Pedir o ajuste</i> ficam no detalhe de cada ficha.</li>
      <li><b>Banco de áudio:</b> músicas e efeitos das <i>Pastas de áudio</i>. Ouça com forma de onda, favorite (★), monte playlists e copie o caminho. O botão <i>Pr</i> põe o som na agulha da sequência aberta do Premiere; no painel <i>Janela → Extensões → EditClau</i> dá para arrastar os sons para a timeline. A luz do botão <i>Premiere</i> fica verde quando está conectado.</li>
      <li><b>Marcas:</b> o kit de cada empresa (logos, ícones, cores com uso, fontes e os encerramentos prontos, que a etapa Fechamento da Montagem oferece; passe o mouse no encerramento para vê-lo).</li>
    </ul>` },
  { id: "design", titulo: "Board de Nós: artes e design", html: `
    <p>Para posts, carrosséis, capas e flyers (aba <i>Board de Nós</i>, botão <i>Criar no Board de Nós</i>). O projeto é um <b>board de nós</b>: imagens de referência, textos, notas, vídeos de referência e nós de IA, ligados a um nó de <b>Saída</b> (uma peça) ou <b>Saída N</b> (carrossel). Só o que está ligado entra no pedido.</p>
    <ul>
      <li><b>Gerar</b> no nó de saída abre o Claude, que monta a arte em código (SVG) e o EditClau grava os PNGs na pasta. Rabisque em cima de uma imagem para dar um recado: o rabisco nunca entra na arte.</li>
      <li><b>Personagem</b> e <b>Imagem IA</b> geram imagens; <b>Vídeo IA</b> gera um clipe. Os dois vão pelo Magnific, com custo em créditos; você escolhe a melhor variação.</li>
      <li>O Banco visual tem o motor <i>Design</i> (paletas, tipografia, texturas, elementos, composição e kits) para citar no pedido.</li>
    </ul>` },
  { id: "por-dentro", titulo: "Por dentro: o que faz o EditClau funcionar", html: `
    <p>Para quem cuida da ferramenta. Tudo fica na pasta do EditClau, e os projetos ficam nas suas pastas de projetos.</p>
    <ul>
      <li><b>Servidor</b> (<code>server.js</code>, porta 4000) e a <b>interface</b> em <code>public/</code>. Roda escondido; para reiniciar, <code>Parar EditClau.vbs</code> e depois o atalho EditClau.</li>
      <li><b>Scripts que o Claude usa:</b> <code>previa.js</code> (renderiza a prévia), <code>quadros.js</code> (antes e depois das notas, direto do código), <code>limpeza.js</code> (gravação limpa), <code>audiocheck.js</code> (mede o som), <code>exportar.js</code> (faixas Premiere/CapCut), além de <code>cenas.js</code> e <code>cortes.js</code> (decupagem).</li>
      <li><b>Regras da equipe</b> em <code>regras/</code> (montagem, revisão, trecho, versão final, design, IA, voz, decupagem, roteiro, código) e as <b>skills</b> do Claude: <i>banco-visual</i> (do perfil do editor), a skill pessoal de cada editor e <i>assistir-video</i>.</li>
      <li><b>Na pasta de cada projeto:</b> <code>index.html</code> (o vídeo em HyperFrames), <code>MONTAGEM.json</code>, <code>REVISAO.json</code>, <code>assets/</code> (cortes puros e cópias leves para a prévia) e <code>renders/editclau/previa.mp4</code>.</li>
      <li><b>Antivírus corporativo:</b> o EditClau nunca chama os programas do Windows que o antivírus vigia, para o servidor não ser derrubado.</li>
    </ul>` },
  { id: "problemas", titulo: "Se algo não funcionar", html: `
    <dl class="aj-faq">
      <dt>A página não abre</dt><dd>O servidor está desligado. Abra o atalho <b>EditClau</b>; se continuar, veja o <code>editclau.log</code> na pasta do EditClau.</dd>
      <dt>Meu projeto não aparece</dt><dd>Clique em atualizar, ao lado de grade/lista. Confira se a pasta está dentro de uma das <i>Pastas de projetos</i> e veja os <i>Ocultos</i>. Pasta só com material aparece como <i>pasta nova sem projeto</i>.</dd>
      <dt>Enviei ao Claude e nada mudou</dt><dd>O Claude abre com o pedido escrito, mas <b>é preciso enviar a mensagem</b>. Confira também se a sessão está no modelo Opus.</dd>
      <dt>A revisão não mostra a mudança</dt><dd>Na aba <i>Ao vivo</i> ela recarrega sozinha quando o Claude grava o projeto. A aba <i>Último render</i> só muda depois de <i>Renderizar prévia</i>.</dd>
      <dt>Ficou grão, escurecido ou mancha no vídeo inteiro</dt><dd>Não deveria (regra da gravação limpa). Escreva uma nota pedindo para limpar; o Claude roda a conferência e tira o que sobrou.</dd>
      <dt>O vídeo importado não toca</dt><dd>.mov ProRes e .mkv são convertidos para .mp4 na importação; arquivos grandes levam alguns minutos.</dd>
      <dt>O som não chega no Premiere</dt><dd>Abra uma vez <i>Janela → Extensões → EditClau</i> no Premiere. Se a luz do botão <i>Premiere</i> não ficar verde, use <i>Reinstalar</i> e reabra o Premiere.</dd>
      <dt>O EditClau caiu ao usar um botão</dt><dd>Pode ser o antivírus. Religue pelo atalho EditClau e avise quem cuida do EditClau dizendo qual botão foi usado.</dd>
    </dl>` },
];

function renderAjuda() {
  // #/guia/<tutorial>/<passo>: abre um tutorial guiado (tutoriais.js); #/guia mostra o índice de tutoriais e o guia em texto
  const m = location.hash.match(/^#\/guia\/([\w-]+)(?:\/(\d+))?/);
  if (m && TUTORIAIS.some((t) => t.id === m[1])) {
    app.innerHTML = `<div id="tt-alvo"></div>`;
    abrirTutorial($("#tt-alvo"), m[1], (+m[2] || 1) - 1, () => { location.hash = "#/guia"; });
    cleanup = () => abrirTutorial.limpar && abrirTutorial.limpar();
    return;
  }
  app.innerHTML = `
    <div class="hero"><h1>Guia e ajuda</h1><p class="sub" style="margin:0">Comece pela visão geral; os tutoriais mostram cada tela passo a passo.</p></div>
    <section class="tt-indice" aria-label="Tutoriais guiados">
      ${TUTORIAIS.map((t) => `<a class="tt-card box" href="#/guia/${t.id}/1" style="--cor:${t.cor}">
        <span class="tt-mini">${t.passos[0].cena()}</span><b>${t.titulo}</b><span class="tt-res">${t.resumo}</span><span class="tt-meta">${t.tempo} · começar →</span></a>`).join("")}
    </section>
    <div class="aj-wrap">
      <nav class="aj-nav">${AJ_SECOES.map((s, i) => `<a href="#/guia" data-sec="${s.id}"><span>${i + 1}</span>${s.titulo}</a>`).join("")}</nav>
      <div class="aj-main">${AJ_SECOES.map((s, i) => `<section class="box aj-sec" id="aj-${s.id}"><h2><span>${i + 1}</span>${s.titulo}</h2>${s.html}</section>`).join("")}</div>
    </div>`;
  const nav = $(".aj-nav");
  nav.onclick = (e) => { const a = e.target.closest("[data-sec]"); if (!a) return; e.preventDefault(); $("#aj-" + a.dataset.sec).scrollIntoView({ behavior: "smooth", block: "start" }); };
  // destaca no índice a seção que está na tela
  const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) nav.querySelectorAll("a").forEach((a) => a.classList.toggle("on", "aj-" + a.dataset.sec === en.target.id)); }), { rootMargin: "-30% 0px -60% 0px" });
  document.querySelectorAll(".aj-sec").forEach((s) => io.observe(s));
  cleanup = () => io.disconnect();
}
