// Vitrine de interface (Configuração › Visual): as peças prontas do padrão visual do EditClau, ao vivo, nos temas.
// O padrão e as regras de uso estão em regras/interface.md. Tela nova monta estas peças em vez de inventar estilo.
(function () {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // [id, nome, quando usar, classes, HTML de exemplo]
  const PECAS = [
    ["cartao", "Cartão", "Agrupa um assunto da tela. Um título, o que importa em cima, o resto recolhido.", ".box (+ .cfg-box dentro da Configuração)",
      `<div class="box"><h3>Título do assunto</h3><p class="hint" style="margin:0">Texto de apoio curto, em cinza. O que é secundário fica recolhido ou atrás de um botão.</p></div>`],
    ["botoes", "Botões", "Um botão principal por tela (o que o editor mais quer fazer). Os outros são comuns. Três tamanhos: grande só na ação principal, médio no topo das telas e nas caixas, pequeno em barras e cartões.", ".bt-g / .bt-m / .bt-p + .primary / .ghost / .ico",
      `<div class="row" style="gap:8px;flex-wrap:wrap"><button class="primary bt-g">Aplicar tudo</button><button class="bt-m">Personalizar</button><button class="ghost bt-m">Cancelar</button><button class="bt-p">Ver arquivos</button></div>`],
    ["abas", "Abas", "Linha embaixo troca o assunto da tela. Cápsula troca o modo de ver ou o tipo do que está na tela. Nunca criar um terceiro desenho.", ".abas (+ .peq, .larga) · .seg (+ .peq, .larga); o ativo leva .on",
      `<div class="abas"><button type="button" class="on">Geral</button><button type="button">Perfil</button><button type="button">Manutenção</button></div><div style="height:14px"></div><span class="seg"><button type="button" class="on">Vídeo</button><button type="button">Motion</button><button type="button">Design</button></span>`],
    ["ficha", "Ficha com prévia fixa", "Janela de consultar um item com prévia e muito texto: o que se olha fica parado à esquerda; à direita, abas e tópicos que abrem um por vez. Setas passam para o próximo item.", "fichaJanela({titulo, chips, vistas, abas, pe, nav}) · fichaTopicos · fichaTopicosHtml (ficha.js)",
      `<div class="abas peq"><button type="button" class="on">Como fazer</button><button type="button">Origem</button></div><div style="height:8px"></div><details class="fx-top" name="vt-fx" open><summary><i class="fx-seta">${ic("dir")}</i><b>Entrada</b><span>Linha por linha, na fala</span></summary><div class="md" style="padding:0 12px 10px 34px">Linha por linha, na fala, sem escala.</div></details><details class="fx-top" name="vt-fx"><summary><i class="fx-seta">${ic("dir")}</i><b>Saída</b><span>Em cascata, um quadro entre linhas</span></summary><div class="md" style="padding:0 12px 10px 34px">Em cascata, um quadro entre linhas.</div></details>`],
    ["etiquetas", "Etiquetas", "Dizem o estado ou a quantidade de relance. Verde = novo, laranja = trocou, azul = somou, cinza = sem mudança.", ".pi-chip.novo / .troca / .soma / .nada · .chip",
      `<span class="pi-chips"><span class="pi-chip novo">15 novos</span><span class="pi-chip troca">11 trocam</span><span class="pi-chip soma">5 somam</span><span class="pi-chip nada">nada a mudar</span></span>`],
    ["caixas", "Caixas de marcar", "Quadrada: pode marcar várias. Redonda: só uma. Em lista, a linha marcada acende. Para ligar algo que vale na hora, use a chave.", "input checkbox ou radio, sem classe · label.linha-cx na lista",
      `<div><label class="linha-cx"><input type="checkbox" checked /><span>Músicas</span></label><label class="linha-cx"><input type="checkbox" /><span>Efeitos sonoros</span></label><label class="linha-cx"><input type="radio" name="vt-r" checked /><span>Todas as faixas</span></label><label class="linha-cx"><input type="radio" name="vt-r" /><span>Só favoritas</span></label></div>`],
    ["icones", "Ícones", "Três tamanhos e um traço só. 14 em etiqueta, texto e botão pequeno; 16 em botão médio e grande; 20 na barra lateral e em título. Só ícone, sem texto: apenas ação conhecida e sempre com title.", "ic(nome) · --ic-p / --ic-m / --ic-g",
      `<div class="row" style="gap:14px;align-items:center">${["--ic-p", "--ic-m", "--ic-g"].map((t) => ic("pasta").replace("<svg ", `<svg style="width:var(${t});height:var(${t})" `)).join("")}<button class="bt-p">${rot("pasta", "Pequeno")}</button><button class="bt-m">${rot("pasta", "Médio")}</button><button class="bt-m" disabled>${rot("pasta", "Desativado")}</button></div>`],
    ["qualicone", "Um ícone para cada ação", "A mesma ação usa o mesmo desenho em toda tela. Nunca emoji nem símbolo de texto. A lista completa está em regras/interface.md.", "ic(nome) · simb(texto já escapado)",
      `<div class="row" style="gap:10px 18px;flex-wrap:wrap">${[["enviar", "Enviar ao Claude"], ["claude", "Abrir o Claude"], ["novo", "Adicionar"], ["atualizar", "Atualizar"], ["centralizar", "Centralizar"], ["lixo", "Apagar"], ["x", "Fechar"], ["desfazer", "Desfazer"], ["historico", "Versão anterior"], ["parar", "Parar"], ["fprev", "Quadro anterior"], ["fnext", "Próximo quadro"], ["relogio", "Em andamento"], ["tesoura", "Recorte"], ["estrelacheia", "Favorito"]].map(([i, t]) => `<span>${rot(i, t)}</span>`).join("")}</div>`],
    ["camadas", "Transparência em camadas", "Cartão quase cheio e sem desfoque. Menu e janela mais cheios, com desfoque leve. Controle em cima de vídeo escuro e translúcido. Desativado sempre em 45%.", "--panel · --cam-menu + --fosco-menu · --cam-video + --fosco-video · --desl",
      `<div class="row" style="gap:10px;flex-wrap:wrap">${[["Cartão", "background:var(--panel)"], ["Menu", "background:var(--cam-menu);backdrop-filter:var(--fosco-menu)"], ["Sobre vídeo", "background:var(--cam-video);backdrop-filter:var(--fosco-video);color:#fff"]].map(([t, c]) => `<div style="padding:14px 18px;border:1px solid var(--line);border-radius:var(--rg);${c}">${t}</div>`).join("")}</div>`],
    ["chave", "Chave liga/desliga", "Uma opção que vale na hora, sem botão de salvar. A linha toda é clicável.", ".sw-card > label.sw-linha > .sw-txt + input.sw",
      `<div class="sw-card" style="margin:0"><label class="sw-linha"><span class="sw-txt"><b>Avisar quando terminar</b><small>Mostra um aviso ao fim do render.</small></span><input type="checkbox" class="sw" role="switch" aria-label="Avisar quando terminar" checked /></label></div>`],
    ["destaque", "Recomendado primeiro", "Quando há um caminho que serve para quase todos: um cartão com o botão principal e um \"Personalizar\" para quem quer escolher.", ".pr-rec (.pr-txt + .pr-bot)",
      `<div class="pr-rec" style="margin:0"><div class="pr-txt"><b>Trazer tudo o que é novo ou mais recente</b><small>279 arquivos em 4 itens · nada é trocado por algo mais antigo</small></div><div class="pr-bot"><button type="button" class="primary">Aplicar tudo</button><button type="button">Personalizar</button></div></div>`],
    ["blocos", "Blocos para escolher", "Escolher entre poucos itens (até uns 8). Cada bloco liga e desliga com um toque; item sem mudança fica apagado.", ".pb-grade > label.pb (.off) > input.pb-in + .pb-topo + b + .pi-chips",
      `<div class="pb-grade"><label class="pb"><input type="checkbox" class="pb-in" checked /><span class="pb-topo"><i class="pb-ico">${ic("editar")}</i><i class="pb-ok" aria-hidden="true"></i></span><b>Estilo e lições</b><span class="pi-chips"><span class="pi-chip novo">4 novos</span><span class="pi-chip soma">5 somam</span></span></label>
        <label class="pb"><input type="checkbox" class="pb-in" checked /><span class="pb-topo"><i class="pb-ico">${ic("banco")}</i><i class="pb-ok" aria-hidden="true"></i></span><b>Banco visual</b><span class="pi-chips"><span class="pi-chip novo">15 novos</span><span class="pi-chip troca">11 trocam</span></span></label>
        <label class="pb off"><input type="checkbox" class="pb-in" disabled /><span class="pb-topo"><i class="pb-ico">${ic("marca")}</i><i class="pb-ok" aria-hidden="true"></i></span><b>Marcas</b><span class="pi-chips"><span class="pi-chip nada">nada a mudar</span></span></label></div>`],
    ["resultado", "Painel de resultado", "Depois de uma ação que mexe em muita coisa: diz o que aconteceu com números, o que entrou em cada item e onde está a cópia de segurança.", ".rs (.rs-cab, .rs-nums > .rs-num.novo/.troca/.soma, .rs-lista > .rs-linha, .rs-pe)",
      `<div class="rs" style="margin:0"><div class="rs-cab"><i class="rs-ok" aria-hidden="true"></i><div><b>Perfil aplicado</b><small>19/12 · 01:26 · 296 arquivos trazidos</small></div></div>
        <div class="rs-nums"><div class="rs-num novo"><b>278</b><span>novos</span></div><div class="rs-num troca"><b>11</b><span>atualizados</span></div><div class="rs-num soma"><b>5</b><span>somados</span></div><div class="rs-num"><b>2</b><span>já estavam melhores aqui</span></div></div>
        <div class="rs-lista"><div class="rs-linha"><i class="pb-ico">${ic("banco")}</i><span>Banco visual</span><span class="pi-chips"><span class="pi-chip novo">15 novos</span></span></div></div>
        <div class="rs-pe"><span>O que foi trocado tem cópia de segurança.</span><button type="button">Abrir cópia</button></div></div>`],
    ["avisos", "Avisos", "Uma frase que o editor precisa ver, sem interromper. Diz o que houve e o que fazer.", "avisoUi(tom, título, texto, botões)",
      avisoUi("", "encerramento.mp4 não foi encontrado", "O arquivo mudou de pasta ou de nome.", `<button class="bt-p">Vincular…</button>`) + avisoUi("erro", "A atualização parou", "Sem conexão com o GitHub. Nada mudou no programa daqui.") + avisoUi("ok", "O Claude terminou de classificar a pasta", "Confira os itens em dúvida antes de salvar.") + avisoUi("info", "Estilo completo: M03", "Escolher algo aqui troca só esta parte.", `<button class="bt-p">Ver estilo</button>`)],
    ["vazio", "Tela vazia", "Quando ainda não há nada: diz o que falta e traz o botão que resolve. Deitada (mini) dentro de um bloco; solta em painel estreito.", "vazioUi(ícone, título, texto, botões, mini | solto) · vazioBusca(…)",
      vazioUi("marca", "Nenhuma marca ainda", "Crie a primeira e escolha logos, cores e fontes.", `<button class="primary bt-m">Nova marca</button>`) + vazioUi("gota", "Nenhuma cor ainda", "Adicione à mão ou tire do logo.", "", "mini")],
  ];
  window.montarVitrine = function (el, { TEMAS, temaAtual, aplicarTema }) {
    if (el.dataset.pronta) return;
    el.dataset.pronta = "1";
    const t = temaAtual().tema;
    el.innerHTML = `<div class="box cfg-box"><h3>Padrão visual do EditClau</h3>
      <p class="hint" style="margin:0 0 10px">As peças prontas, ao vivo. Tela nova monta com elas (regras em <code>regras/interface.md</code>). Troque o tema para ver como cada uma fica.</p>
      <div class="tema-op" id="vt-tema">${TEMAS.map(([v, l]) => `<button type="button" data-tema="${v}" class="${v === t ? "on" : ""}"><i data-t="${v}"></i>${l}</button>`).join("")}</div></div>
      ${PECAS.map(([id, nome, quando, classes, html]) => `<div class="box cfg-box vt-peca" id="vt-${id}"><h3>${esc(nome)}</h3>
        <p class="hint" style="margin:0 0 10px">${esc(quando)}</p><div class="vt-demo">${html}</div><div class="vt-cls"><span>Classes</span><code>${esc(classes)}</code></div></div>`).join("")}`;
    el.querySelector("#vt-tema").onclick = (e) => {
      const b = e.target.closest("[data-tema]"); if (!b) return;
      aplicarTema({ tema: b.dataset.tema });
      el.querySelectorAll("#vt-tema [data-tema]").forEach((x) => x.classList.toggle("on", x === b));
    };
  };
})();
