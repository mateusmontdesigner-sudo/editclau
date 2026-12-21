// EditClau - Criado por Mateus Silva, 2026
// vez.js — "de quem é a vez" em cada projeto de Vídeo (17/11/2026): o Claude está trabalhando, o editor precisa agir ou nada pendente.
// Lê só REVISAO.json, MONTAGEM.json e a pasta do projeto (barato: roda na lista e no vigia global). Devolve
//   { quem: "claude" | "app" | "voce" | "externo" | "nenhum", motivo, desde? }
//   claude  = há um pedido ao Claude em aberto (montar, decupar, material, voz, roteiro, rodada finalizada, exportar MP4)
//   app     = o próprio EditClau está renderizando ou exportando
//   voce    = a ação é do editor (revisar a rodada, continuar a montagem, seguir depois da decupagem…)
//   externo = esperando o material voltar de outro programa (Premiere, CapCut)
"use strict";
const fs = require("fs"), path = require("path");
const entregaValida = require("./entrega-valida");
const ABERTO = new Set(["aguardando", "em andamento", "andamento", "rodando", "processando", "pedido", "enviado", "enviada"]);
const st = (f) => { try { return fs.statSync(f); } catch { return null; } };
const t = (x) => Date.parse(x) || (typeof x === "number" ? x : 0) || 0;

module.exports = function criar({ readJson }) {
  function calc(dir, type, { pausado, job } = {}) {
    const rev = readJson(path.join(dir, "REVISAO.json"), null), mg = readJson(path.join(dir, "MONTAGEM.json"), null);
    const rodadas = rev?.rodadas || [], last = rodadas[rodadas.length - 1];
    const R = last ? "R" + (String(last.id || "").replace(/^r/i, "") || rodadas.length) : "";
    const exp = rev?.exportacao || {}, aprov = rev?.aprovacao || {};
    // só conta o que ainda existe completo (01/12/2026): exportação cancelada esvazia a pasta, render que não terminou regrava o MP4
    const mp4s = [exp.mp4, aprov.exportado].filter(Boolean).sort((a, b) => t(b.em) - t(a.em));
    const mp4 = mp4s.find((m) => entregaValida.mp4Ok(m)) || null;
    const mp4Caiu = mp4s.filter((m) => !entregaValida.mp4Ok(m)).reduce((n, m) => Math.max(n, t(m.em)), 0);
    // entrega = MP4 final ou faixas exportadas (Premiere/CapCut): a mais recente
    const entrega = [mp4, ...[...(exp.faixas || []), ...(exp.parciais || []), ...(aprov.faixas || [])].filter((x) => entregaValida.faixasOk(x))].filter(Boolean).sort((a, b) => t(b.em) - t(a.em))[0] || null;
    let pedidoExp = exp.pedido || (aprov.em && !aprov.exportado ? { em: aprov.em } : null);
    if (pedidoExp && mp4Caiu && mp4Caiu >= t(pedidoExp.em)) pedidoExp = null; // pedido já atendido por um MP4 que depois caiu
    if (job) return { quem: "app", motivo: job === "exportar" ? "Exportando" : job === "mp4" ? "Exportando o MP4 final" : job === "preparar" ? "Preparando a timeline" : "Renderizando a prévia" };
    // 1) pedido em aberto com o Claude
    const abre = (p) => p && ABERTO.has(String(p.status || "").toLowerCase());
    if (mg?.status === "enviada") return { quem: "claude", motivo: "Montando o vídeo", desde: t(mg.atualizado) };
    if (abre(mg?.pedidoDecupagem)) return { quem: "claude", motivo: "Decupando", desde: t(mg.pedidoDecupagem.em) };
    if (abre(mg?.pedidoMaterial)) return { quem: "claude", motivo: "Montando com o material que voltou", desde: t(mg.pedidoMaterial.em) };
    if (abre(mg?.pedidoVoz)) return { quem: "claude", motivo: "Limpando a voz", desde: t(mg.pedidoVoz.em) };
    // pedido de roteiro esquecido não prende o card: o editor trocou de opção, ou já houve revisão depois dele
    const rot = mg?.briefing?.roteiroPedido;
    if (abre(rot) && (mg.briefing.roteiroModo || "claude") === "claude" && !rodadas.some((r) => t(r.criada) > t(rot.em))) return { quem: "claude", motivo: "Escrevendo o roteiro", desde: t(mg.briefing.roteiroPedido.em) };
    if (last?.status === "finalizada") return { quem: "claude", motivo: `Aplicando a rodada ${R}`, desde: t(last.finalizada || last.criada) };
    if (pedidoExp && !mp4) return { quem: "claude", motivo: "Exportando o MP4 final", desde: t(pedidoExp.em) };
    if (pausado) return { quem: "nenhum", motivo: "Pausado" };
    // marcado à mão como entregue (Mudar etapa), depois da última rodada
    if (mp4?.manual && t(mp4.em) >= t(last?.criada)) return { quem: "nenhum", motivo: "Exportado ✓", desde: t(mp4.em) };
    // 2) a vez do editor
    if (last?.status === "aplicada") {
      const fim = t(last.aplicada) || t(rev?.atualizado);
      if (entrega && t(entrega.em) >= fim - 1000) return { quem: "nenhum", motivo: "Exportado ✓", desde: t(entrega.em) };
      const pend = (last.notas || []).filter((n) => n.status !== "feito").length;
      return { quem: "voce", motivo: pend ? `${R}: ${pend} nota(s) pendente(s)` : `Revisar a rodada ${R}`, desde: fim };
    }
    if (last?.status === "aberta") return { quem: "voce", motivo: `${R} em revisão · ${(last.notas || []).length} nota(s)`, desde: t(last.criada) };
    if (entrega) return { quem: "nenhum", motivo: "Exportado ✓", desde: t(entrega.em) };
    // material levado para outro programa e ainda não devolvido
    for (const prog of ["Premiere", "CapCut"]) {
      const pasta = path.join(dir, "Decupagem", "Para o " + prog), s = st(pasta);
      if (!s) continue;
      let voltou = false; try { voltou = fs.readdirSync(path.join(dir, "assets", "material")).some((f) => /\.(mp4|mov|m4v|webm)$/i.test(f) && (st(path.join(dir, "assets", "material", f))?.mtimeMs || 0) > s.mtimeMs); } catch {}
      if (!voltou && mg?.status !== "montada") return { quem: "externo", motivo: "Esperando o material voltar de outro programa de edição (Premiere, CapCut, DaVinci ou outro)", desde: s.mtimeMs };
    }
    if (mg) {
      if (mg.status === "montada") return { quem: "voce", motivo: "Montagem pronta: revise", desde: t(mg.atualizado) };
      const dec = mg.pedidoDecupagem;
      if (dec && !abre(dec) && !["cancelado", "erro"].includes(String(dec.status))) return { quem: "voce", motivo: "Decupagem pronta", desde: t(dec.fim || dec.em) };
      if (dec && String(dec.status) === "erro") return { quem: "voce", motivo: "A decupagem deu erro: confira", desde: t(dec.fim || dec.em) };
      return { quem: "voce", motivo: "Continue a montagem", desde: t(mg.atualizado) };
    }
    if (type === "hyperframes") return { quem: "voce", motivo: "Sem montagem ainda" };
    return { quem: "nenhum", motivo: "" };
  }
  // ir: para onde o editor vai para agir (revisão ou montagem)
  const REV = /^(Revisar|R\d|Aplicando|Exportando|Exportado|Montagem pronta|Renderizando|Preparando)/;
  function vezDe(dir, type, o) { const r = calc(dir, type, o); r.ir = REV.test(r.motivo || "") ? "rev" : "montagem"; return r; }
  // Board de Nós: o fluxo é montar o board → gerar (arte em SVG, imagem IA, vídeo IA) → escolher a variação → arte pronta
  function vezBoard(dir, gerados) {
    const b = readJson(path.join(dir, "BOARD.json"), null);
    if (!b) return { quem: "nenhum", motivo: "", ir: "board" };
    const nos = b.nos || [], tit = (id) => (nos.find((n) => n.id === id) || {}).titulo || id || "";
    const ped = [["pedido", "Gerando a arte", b.pedido], ["pedidoIA", "Gerando imagens por IA", b.pedidoIA], ["pedidoVideo", "Gerando o vídeo por IA", b.pedidoVideo]];
    for (const [, rotulo, p] of ped) if (p && ABERTO.has(String(p.status || "").toLowerCase())) return { quem: "claude", motivo: `${rotulo} · ${tit(p.no || p.titulo)}`.replace(/ · $/, ""), desde: t(p.em), ir: "board" };
    for (const [, rotulo, p] of ped) if (p && String(p.status) === "erro") return { quem: "voce", motivo: `Erro ao gerar «${tit(p.no || p.titulo)}»: confira`, desde: t(p.fim || p.em), ir: "board" };
    // variações geradas e nenhuma escolhida
    // etapa marcada à mão (Mudar etapa…): vale enquanto nenhum pedido novo ao Claude aparecer depois dela
    const man = readJson(path.join(dir, ".etapa-board.json"), null);
    if (man && man.etapa) {
      const novoPedido = ped.some(([, , p]) => p && Math.max(t(p.em), t(p.fim)) > t(man.em));
      const M = { monte: ["voce", "Monte o board"], gerar: ["voce", "Pronto para gerar"], gerando: ["claude", "Gerando (marcado à mão)"], escolher: ["voce", "Escolher a variação"], conferir: ["voce", "Conferir a arte"], pronto: ["nenhum", "Arte pronta ✓"], entregue: ["nenhum", "Entregue ✓"], pausado: ["nenhum", "Pausado"] }[man.etapa];
      if (M && !novoPedido) return { quem: M[0], motivo: M[1], desde: t(man.em), ir: "board", manual: man.etapa };
    }
    const sem = nos.filter((n) => ["ia", "personagem", "video"].includes(n.tipo) && (n.resultados || []).length && !n.escolhida);
    if (sem.length) return { quem: "voce", motivo: `Escolher a variação de «${sem[sem.length - 1].titulo || "nó"}»`, ir: "board" };
    const feito = ped.map((x) => x[2]).filter((p) => p && String(p.status) === "pronto").sort((x, y) => t(y.fim || y.em) - t(x.fim || x.em))[0];
    if (feito) return { quem: "voce", motivo: "Conferir o que o Claude gerou", desde: t(feito.fim || feito.em), ir: "board", conferir: true };
    const algumPrompt = nos.some((n) => ["ia", "personagem", "video"].includes(n.tipo) && String(n.prompt || "").trim());
    if (gerados > 0) return { quem: "nenhum", motivo: "Arte pronta ✓", ir: "board" };
    if ((b.status || "rascunho") === "rascunho") return { quem: "voce", motivo: algumPrompt ? "Pronto para gerar" : "Monte o board", ir: "board" };
    return { quem: "nenhum", motivo: "Arte pronta ✓", ir: "board" };
  }
  return { vezDe, vezBoard };
};
