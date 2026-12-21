// EditClau - Criado por Mateus Silva, 2026
// EditClau — ações em lote nos cards (Início, Vídeo e Design; 09/11/2026).
// Cada card tem uma caixinha no canto: marcar uma liga a seleção, e a barra flutuante embaixo só aparece com pelo menos um
// marcado. Com algo marcado, clicar em qualquer card marca/desmarca (sem abrir); Ctrl+clique também marca; Shift+clique marca
// um intervalo; Esc desmarca tudo. A barra exporta os selecionados num .zip só (ou zip + Google Drive), oculta, muda a etapa
// (só vídeo) e manda para a lixeira. Usa as rotas das ações de um projeto só; o .zip em lote é a rota /api/lote/exportar-zip.
"use strict";

// lado: "video", "design" ou "misto" (Início: os dois tipos de card na mesma grade)
function selecaoLote({ lado, grid, getLista, recarregar }) {
  try { window.__loteSair?.(); } catch {} // a tela foi redesenhada (atualizar, lixeira…): desmonta a seleção anterior
  const sel = new Map(); let ultimo = null; // id → lado
  const SEL_CARD = lado === "design" ? ".d-card[data-id]" : lado === "video" ? ".card[data-id]" : ".card[data-id], .d-card[data-id]";
  const ladoDoCard = (c) => (c.classList.contains("d-card") ? "design" : "video");
  const nomeDe = (id) => getLista().find((p) => p.id === id)?.name || "projeto";
  const barra = document.createElement("div"); barra.className = "lote-barra"; barra.hidden = true; document.body.appendChild(barra);
  const cards = () => [...grid.querySelectorAll(SEL_CARD)];
  // a caixinha de cada card (os cards são redesenhados a toda hora: ela é posta de novo sempre que falta)
  const caixinhas = () => {
    for (const c of cards()) {
      let k = c.querySelector(":scope > .lote-chk");
      if (!k) { k = document.createElement("span"); k.className = "lote-chk"; k.title = "Selecionar (Shift: intervalo)"; k.setAttribute("role", "checkbox"); c.prepend(k); }
      const on = sel.has(c.dataset.id); k.setAttribute("aria-checked", on); c.classList.toggle("lote-sel", on);
    }
  };
  const pintar = () => {
    for (const id of [...sel.keys()]) if (!getLista().some((p) => p.id === id)) sel.delete(id); // sumiu da lista (lixeira, oculto)
    const n = sel.size;
    grid.classList.toggle("lote-on", n > 0);
    caixinhas();
    barra.hidden = !n;
    if (!n) { barra.innerHTML = ""; return; }
    const soDesign = [...sel.values()].every((l) => l === "design");
    barra.innerHTML = `<span class="lote-n"><b>${n}</b> selecionado${n === 1 ? "" : "s"}</span>
      <button class="ghost" data-l="todos" title="Marca todos os cards visíveis (respeita a busca e os filtros)">Todos</button>
      <span class="lote-sep"></span>
      <button data-l="zip" title="Um .zip só com os projetos selecionados (cada um na pasta dele)">${rot("exportar", "Exportar .zip")}</button>
      <button data-l="nuvem" title="Compacta os selecionados e abre a pasta do zip e o Google Drive, para arrastar até lá">${rot("nuvem", "Nuvem")}</button>
      <button data-l="ocultar" title="Esconde da lista (nada muda no disco; volta pelo botão Ocultos)">${rot("olhooff", "Ocultar")}</button>
      ${soDesign ? "" : `<button data-l="etapa" title="Muda à mão a etapa de montagem, revisão ou entrega dos projetos de vídeo selecionados">${rot("editar", "Mudar etapa")}</button>`}
      <button class="perigo" data-l="lixeira" title="Move para a lixeira do EditClau (dá para restaurar pelo botão Lixeira)">${rot("lixo", "Lixeira")}</button>
      <span class="lote-sep"></span>
      <button class="ghost ico" data-l="limpar" title="Desmarcar tudo (Esc)">${ic("fechar")}</button>`;
  };
  const marcar = (c, on) => { const id = c.dataset.id; if (on) sel.set(id, ladoDoCard(c)); else sel.delete(id); };
  // clique: na caixinha sempre marca; com algo marcado (ou Ctrl+clique), o card inteiro marca em vez de abrir. Fase de captura:
  // chega antes das ações do card
  grid.addEventListener("click", (e) => {
    const c = e.target.closest(SEL_CARD); if (!c) return;
    const naCaixa = !!e.target.closest(".lote-chk");
    if (!naCaixa && !sel.size && !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.shiftKey && ultimo) { // intervalo na ordem em que os cards aparecem
      const lista = cards(), a = lista.findIndex((x) => x.dataset.id === ultimo), b = lista.indexOf(c);
      if (a >= 0 && b >= 0) lista.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((x) => marcar(x, true));
    } else marcar(c, !sel.has(c.dataset.id));
    ultimo = c.dataset.id; pintar();
  }, true);
  // sem isto, o mousedown na caixinha começaria o arraste da miniatura / o popup do card
  grid.addEventListener("pointerdown", (e) => { if (e.target.closest(".lote-chk")) e.stopPropagation(); }, true);
  const obs = new MutationObserver(() => { obs.disconnect(); caixinhas(); obs.observe(grid, { childList: true, subtree: true }); });
  obs.observe(grid, { childList: true, subtree: true });
  const onKey = (e) => { if (e.key === "Escape" && sel.size && !document.querySelector(".modal")) { sel.clear(); pintar(); } };
  document.addEventListener("keydown", onKey);
  const sair = () => { obs.disconnect(); barra.remove(); document.removeEventListener("keydown", onKey); window.removeEventListener("hashchange", sair); };
  window.addEventListener("hashchange", sair); window.__loteSair = sair;

  const rotaDe = (id) => (sel.get(id) === "design" ? `/api/design/projects/${id}` : `/api/projects/${id}`);
  // um por vez, com o andamento na própria barra
  async function cadaUm(rotulo, fn) {
    const lista = [...sel.keys()]; let ok = 0; const erros = [];
    for (const [i, id] of lista.entries()) {
      const n = barra.querySelector(".lote-n"); if (n) n.innerHTML = `${rotulo} ${i + 1} de ${lista.length}…`;
      try { await fn(id); ok++; } catch (e) { erros.push({ nome: nomeDe(id), msg: e.message }); }
    }
    if (erros.length) { // agrupa pelo motivo: o mesmo erro em vários projetos aparece uma vez só, com a lista dos nomes
      const porMotivo = new Map(); for (const x of erros) porMotivo.set(x.msg, [...(porMotivo.get(x.msg) || []), x.nome]);
      await avisar(`${rotulo}: ${ok} ok, ${erros.length} não deu\n\n${[...porMotivo].map(([msg, nomes]) => `${nomes.map((n) => "• " + n).join("\n")}\n→ ${msg}`).join("\n\n")}`);
    }
    return ok;
  }
  const limpar = () => { sel.clear(); ultimo = null; pintar(); };
  barra.onclick = async (e) => {
    const a = e.target.closest("[data-l]")?.dataset.l; if (!a) return;
    if (a === "limpar") return limpar();
    if (a === "todos") { cards().forEach((c) => marcar(c, true)); return pintar(); }
    if (!sel.size) return;
    const itens = [...sel].map(([id, l]) => ({ lado: l, id, nome: nomeDe(id) }));
    if (a === "zip" || a === "nuvem") return exportarLoteModal({ itens, nuvem: a === "nuvem", video: itens.some((x) => x.lado === "video") });
    if (a === "ocultar") {
      const n = await cadaUm("Ocultando", (id) => api(`${rotaDe(id)}/ocultar`, { method: "POST" }));
      toast(`${n} projeto(s) ocultado(s) (voltam pelo botão Ocultos)`); limpar(); recarregar(); setTimeout(() => window.__atuOcultos && window.__atuOcultos(), 300); return;
    }
    if (a === "lixeira") {
      const nomes = itens.map((x) => x.nome);
      if (!await confirmar(`Mover ${nomes.length} projeto(s) para a lixeira do EditClau?\n\n${nomes.slice(0, 12).join("\n")}${nomes.length > 12 ? `\n… e mais ${nomes.length - 12}` : ""}\n\nNada é apagado: as pastas vão para ".lixeira-editclau" e dá para restaurar pelo botão Lixeira.`, await alertaLixeira(itens.map((x) => ({ ...x, lado: x.lado === "design" ? "design" : "video" }))))) return;
      // solta os vídeos das miniaturas desses cards: o navegador segura o arquivo e o Windows não deixa mover a pasta
      for (const c of cards()) if (sel.has(c.dataset.id)) c.querySelectorAll("video").forEach((v) => { try { v.pause(); v.removeAttribute("src"); v.load(); } catch {} });
      const n = await cadaUm("Movendo", (id) => api(`${rotaDe(id)}/lixeira`, { method: "POST" }));
      toast(`${n} projeto(s) na lixeira (restaure pelo botão Lixeira)`); limpar(); recarregar(); window.__atuLixeira && window.__atuLixeira(); return;
    }
    if (a === "etapa") {
      const vids = itens.filter((x) => x.lado === "video").map((x) => getLista().find((p) => p.id === x.id)).filter(Boolean);
      return mudarEtapaLote(vids, () => { limpar(); recarregar(); });
    }
  };
  pintar();
}

// "Mudar etapa" de vários projetos de vídeo: cada linha começa em "Não mexer"; só o que for escolhido muda, e só nos projetos
// que têm aquilo (montagem, revisão, prévia). Mesmo efeito do "Mudar etapa…" de um card (fica marcado como manual).
function mudarEtapaLote(projetos, depois) {
  const agora = () => new Date().toISOString();
  const tem = { pr: projetos.length, mg: projetos.filter((p) => p.montagem).length, rv: projetos.filter((p) => p.review).length, en: projetos.filter((p) => p.videos?.some((v) => v.playable)).length };
  const LINHAS = [
    ["pr", "Projeto", [["ativo", "Em andamento"], ["pausado", "Pausado"]]],
    ["mg", "Montagem", [["rascunho", "Rascunho"], ["enviada", "Enviada ao Claude"], ["montada", "Montada"]]],
    ["rv", "Revisão (última rodada)", [["aberta", "Em revisão"], ["finalizada", "Pronta para o Claude"], ["aplicada", "Aplicada pelo Claude"]]],
    ["en", "Entrega", [["marcar", "Entregue"], ["desmarcar", "Desmarcar entrega"]]],
  ];
  const escolha = { pr: "", mg: "", rv: "", en: "" };
  const m = document.createElement("div"); m.className = "modal";
  const desenhar = () => {
    m.innerHTML = `<div class="in et-janela"><h3 style="margin-top:0" data-ico="marcar">Mudar etapa · ${projetos.length} projeto(s)</h3>
      <p class="sub">Só muda o estado mostrado aqui: não faz o trabalho nem avisa o Claude. Cada linha só vale para os projetos que têm aquilo (entre parênteses), e a mudança fica marcada como manual.</p>
      ${LINHAS.map(([k, t, ops]) => `<div class="etapa-l"><b>${t} <span class="mute">(${tem[k]})</span></b><div class="et-tags">
        ${etapaTag("manter", `data-k="${k}" data-v=""`, "Não mexer", escolha[k] === "")}
        ${ops.map(([v, l]) => etapaTag(v, `data-k="${k}" data-v="${v}"`, l, escolha[k] === v, !tem[k])).join("")}</div></div>`).join("")}
      <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="ghost" data-x>Cancelar</button><button class="primary" data-ok ${Object.values(escolha).some(Boolean) ? "" : "disabled"}>Aplicar</button></div></div>`;
  };
  desenhar(); document.body.appendChild(m);
  m.onclick = async (e) => {
    if (e.target === m || e.target.closest("[data-x]")) return m.remove();
    const b = e.target.closest("[data-k]"); if (b) { escolha[b.dataset.k] = b.dataset.v; return desenhar(); }
    if (!e.target.closest("[data-ok]")) return;
    if (escolha.en === "desmarcar" && !await confirmar("Desmarcar a entrega desses projetos?\n\nNenhum arquivo é apagado: só some o registro \"entregue\" do EditClau.")) return;
    m.querySelector("[data-ok]").disabled = true;
    let ok = 0; const erros = [];
    for (const p of projetos) {
      try {
        if (escolha.pr && (escolha.pr === "pausado") !== !!p.pausado) await api(`/api/projects/${p.id}/pausa`, { method: "POST", body: { pausado: escolha.pr === "pausado" } });
        if (escolha.mg && p.montagem) {
          const mg = await api("/api/montagem?dir=" + encodeURIComponent(p.dir));
          mg.status = escolha.mg; mg.manual = { em: agora(), status: escolha.mg }; if (escolha.mg === "enviada") mg.enviada = mg.enviada || agora();
          await api("/api/montagem?dir=" + encodeURIComponent(p.dir), { method: "PUT", body: mg });
        }
        const precisaRev = (escolha.rv && p.review) || (escolha.en && p.videos?.some((v) => v.playable));
        if (precisaRev) {
          const r = (await api(`/api/projects/${p.id}/review`)) || {}; r.rodadas = r.rodadas || [];
          if (escolha.rv && p.review && r.rodadas.length) { const rd = r.rodadas[r.rodadas.length - 1]; rd.status = escolha.rv; rd[escolha.rv] = rd[escolha.rv] || agora(); rd.manual = { em: agora(), status: escolha.rv }; }
          if (escolha.en === "marcar") { const ex = expDe(r); r.exportacao = { mp4: { em: agora(), arquivo: "", manual: true }, faixas: ex.faixas }; if (r.aprovacao) delete r.aprovacao.exportado; }
          if (escolha.en === "desmarcar") { if (r.exportacao) delete r.exportacao.mp4; if (r.aprovacao) delete r.aprovacao.exportado; }
          await api(`/api/projects/${p.id}/review`, { method: "PUT", body: r });
        }
        ok++;
      } catch (er) { erros.push(`${p.name}: ${er.message}`); }
    }
    m.remove();
    if (erros.length) await avisar(`Mudar etapa: ${ok} ok, ${erros.length} com erro\n\n${erros.join("\n")}`);
    toast(`Etapa alterada à mão em ${ok} projeto(s)`); depois();
  };
}

// .zip com vários projetos (cada um na pasta dele). Na nuvem: compacta e abre a pasta do zip e o Google Drive.
function exportarLoteModal({ itens, nuvem, video }) {
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<form class="in refform" style="max-width:600px">
    <h3 style="margin-top:0" data-ico="exportar">${nuvem ? "Enviar para a nuvem" : "Exportar"} · ${itens.length} projeto(s) num .zip</h3>
    <p class="sub" style="margin:0">${itens.slice(0, 8).map((x) => `<b>${esc(x.nome)}</b>`).join(", ")}${itens.length > 8 ? ` e mais ${itens.length - 8}` : ""}. Cada projeto vai numa pasta dentro do zip; para abrir em outro PC, use <i>Importar .zip</i>${nuvem ? ". No fim, o EditClau abre a pasta do zip e o Google Drive, para você arrastar o arquivo até lá" : ""}.</p>
    ${video ? `<div class="ex-op">
      <div class="seg" role="group" aria-label="O que levar"><button type="button" data-modo="leve" class="on">Leve</button><button type="button" data-modo="completo">Completo</button></div>
      <p class="hint" id="exl-dica" style="margin:6px 0 0"></p>
      <label class="check" style="margin-top:8px"><input type="checkbox" name="brutos" checked /> Incluir os brutos (pasta <code>Bruto/</code>)</label>
    </div>` : ""}
    <div class="hint" id="exl-est" style="margin:0">calculando o tamanho…</div>
    <div class="ex-dest"><span class="ex-di">${ic("pasta")}</span><div><b id="exl-arq">…</b><small id="exl-onde"></small></div>
      <span class="ex-db"><button type="button" class="ghost" id="exl-escolher">Trocar pasta</button></span></div>
    <div class="ex-prog card-prog" hidden><span class="cp-t"></span><span class="cp-trilho"><i></i></span></div>
    <div class="job" hidden></div>
    <div class="row ex-acoes"><button type="button" class="ghost" data-x>Cancelar</button><button type="submit" class="primary" id="exl-ir">${nuvem ? rot("nuvem", "Compactar e abrir o Drive") : rot("exportar", "Exportar")}</button></div></form>`;
  document.body.appendChild(m);
  const f = $("form", m), DICAS = { leve: "Projeto, notas e mídias. Sem as cópias leves de revisão, renders antigos e entregas (o EditClau refaz). Mantém a prévia mais recente.", completo: "As pastas inteiras, exceto node_modules e .git." };
  let modo = "leve", destino = "", pollT = 0, rodando = false, saidaFinal = "";
  const corpo = (extra) => ({ itens: itens.map(({ lado, id }) => ({ lado, id })), modo, brutos: !(f.brutos && !f.brutos.checked), destino, ...extra });
  const mostrarDestino = (saida, onde) => {
    const corte = Math.max(saida.lastIndexOf("\\"), saida.lastIndexOf("/"));
    $("#exl-arq", m).textContent = saida.slice(corte + 1);
    const o = $("#exl-onde", m); o.textContent = onde + saida.slice(0, corte); o.title = saida;
  };
  const estimar = async () => {
    try { const r = await api("/api/lote/exportar-zip", { method: "POST", body: corpo({ estimar: true }) }); $("#exl-est", m).textContent = `≈ ${fmtBytes(r.bytes)} · ${r.arquivos} arquivo(s) de ${r.projetos} projeto(s)`; mostrarDestino(r.saida, ""); }
    catch (e) { $("#exl-est", m).textContent = e.message; }
  };
  const dica = () => { const d = $("#exl-dica", m); if (d) d.textContent = DICAS[modo]; };
  const abrirPasta = (pasta) => api("/api/abrir-explorer", { method: "POST", body: { dir: pasta } }).catch(() => {});
  const fim = (j) => {
    clearInterval(pollT); rodando = false;
    if (j.estado === "ok") {
      const pasta = j.saida.replace(/[\\/][^\\/]+$/, ""); saidaFinal = pasta;
      if (nuvem) { toast(`Zip pronto (${fmtBytes(j.tamanho)}): abrindo a pasta e o Google Drive`); abrirPasta(pasta); api("/api/abrir-nuvem", { method: "POST" }).catch((er) => toast(er.message)); }
      else toast(`Zip pronto: ${j.saida.split(/[\\/]/).pop()} (${fmtBytes(j.tamanho)})`);
      if (!m.isConnected) return;
      const tr = $(".ex-prog", m); tr.hidden = false; tr.className = "ex-prog card-prog ok"; $(".cp-t", tr).innerHTML = simb("Pronto ✔ ") + fmtBytes(j.tamanho); $(".cp-trilho i", tr).style.width = "100%";
      mostrarDestino(j.saida, "Salvo em ");
      $("#exl-ir", m).innerHTML = rot("pasta", "Mostrar no Explorer"); $("#exl-ir", m).disabled = false;
      $("[data-x]", m).textContent = "Fechar";
    } else if (j.estado === "erro") {
      toast("Não exportou: " + j.erro);
      if (!m.isConnected) return;
      const job = $(".job", m); job.hidden = false; job.textContent = "Erro: " + j.erro; $("#exl-ir", m).disabled = false;
    }
  };
  const acompanhar = () => {
    rodando = true; clearInterval(pollT);
    pollT = setInterval(async () => {
      let j; try { j = await api("/api/lote/exportar-zip/status"); } catch { return; }
      if (j.estado !== "rodando") return fim(j);
      if (!m.isConnected) return;
      const tr = $(".ex-prog", m), pct = j.total ? Math.min(100, Math.round((j.feito / j.total) * 100)) : 0;
      tr.hidden = false; $(".cp-t", tr).textContent = `Compactando · ${pct}% · ${fmtBytes(j.feito)} de ${fmtBytes(j.total)}${j.arquivo ? " · " + j.arquivo.split("/").pop() : ""}`; $(".cp-trilho i", tr).style.width = Math.max(2, pct) + "%";
    }, 700);
  };
  m.onclick = async (e) => {
    if (e.target === m || e.target.closest("[data-x]")) { if (rodando) toast("A exportação continua em segundo plano; avisamos quando terminar"); m.remove(); return; }
    const md = e.target.closest("[data-modo]");
    if (md) { modo = md.dataset.modo; m.querySelectorAll("[data-modo]").forEach((b) => b.classList.toggle("on", b === md)); dica(); estimar(); return; }
    if (e.target.closest("#exl-escolher")) { const p = await escolherCaminho("pasta", "Escolher onde salvar o .zip"); if (p) { destino = p; estimar(); } }
  };
  f.onchange = (e) => { if (e.target.name === "brutos") estimar(); };
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (saidaFinal) return abrirPasta(saidaFinal);
    $("#exl-ir", m).disabled = true; $(".job", m).hidden = true;
    try { await api("/api/lote/exportar-zip", { method: "POST", body: corpo() }); acompanhar(); }
    catch (er) { $("#exl-ir", m).disabled = false; const job = $(".job", m); job.hidden = false; job.textContent = "Erro: " + er.message; }
  };
  dica(); estimar();
  // fechou o diálogo no meio: o aviso de pronto/erro ainda aparece (o acompanhamento segue rodando)
}
