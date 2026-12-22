// EditClau - Criado por Mateus Silva, 2026
// Diário de bordo, a parte do servidor (22/12/2026): registra sozinho o pedido, os arquivos que mudam, as notas concluídas e
// como a IA parou (respondeu, limite de uso, erro, interrompida). Não depende de a IA colaborar: no limite ela para sem aviso.
"use strict";
const fs = require("fs"), path = require("path"), D = require("./diario"), M = require("./manual");
const DIA = 24 * 3600000;
const cortar = (t, n) => { t = String(t || "").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
// aviso de limite do Claude: mensagem curta dele mesmo, não um texto que fala de limite
const ehLimite = (t) => { t = String(t || ""); return t.length < 400 && /(hit|reached) your .{0,30}limit|usage limit|limit reached|out of (extra )?usage/i.test(t); };

module.exports = function criar({ appDir, sessionsFor, claudeProjects, listar, logErro }) {
  const abertos = new Map(); // pasta do projeto -> { em, sessao, via }
  const tenta = (f) => { try { return f(); } catch (e) { logErro?.("DIARIO", e.message); return null; } };
  const barra = (p) => p.split(path.sep).join("/");
  // o que vai junto do pedido, para a IA saber que o diário existe
  const recado = (dir) => { const p = D.projetoDe(dir); return p ? `\n\n(Diário de bordo: leia ${D.RESUMO} em "${barra(p)}" antes de começar e registre cada passo concluído com node "${barra(appDir)}/diario.js" "${barra(p)}" passo "…"; no fim, o que faltar vai em proximo "…". Regra: regras/diario.md.${M.TESTES ? ` Versão de testes: siga "${barra(M.ARQ)}" e as regras e scripts da pasta dele, não os da pasta oficial.` : ""})` : ""; };

  function pedido(dir, texto, { motor = "claude", via, sessao = null } = {}) {
    return tenta(() => {
      const p = D.projetoDe(dir); if (!p || !String(texto || "").trim()) return null;
      const e = D.registrar(p, { tipo: "pedido", motor, via, texto: cortar(texto, 4000), ...(sessao ? { sessao } : {}) });
      abertos.set(p, { em: Date.parse(e.em), sessao, via }); tenta(() => M.apontar(p)); return p; // o AGENTS.md do projeto leva qualquer IA ao manual
    });
  }
  // estado: vez (respondeu e espera o editor), limite, erro, interrompido
  function fim(dir, { estado, texto, motor = "claude" }) {
    return tenta(() => {
      const p = D.projetoDe(dir); if (!p) return;
      const s = D.situacao(p); if (!s.pedido || s.fim) { if (abertos.has(p) && s.fim) { D.conferir(p); D.publicar(p); abertos.delete(p); } return; }
      if (estado !== "interrompido" && ehLimite(texto)) estado = "limite";
      D.registrar(p, { tipo: "fim", motor, estado, texto: cortar(texto, 600) }); abertos.delete(p);
    });
  }
  // o fim da conversa numa sessão do app (o .jsonl): a última mensagem do editor, a última fala do Claude e se foi interrompida
  function finalDaSessao(id) {
    const r = { eu: "", euEm: 0, fala: "", interrompida: false };
    let arq = null; for (const d of fs.readdirSync(claudeProjects)) { const f = path.join(claudeProjects, d, id + ".jsonl"); if (fs.existsSync(f)) { arq = f; break; } }
    if (!arq) return r;
    const tam = fs.statSync(arq).size, n = Math.min(tam, 2e6), b = Buffer.alloc(n), h = fs.openSync(arq, "r"); fs.readSync(h, b, 0, n, tam - n); fs.closeSync(h);
    for (const l of b.toString("utf8").split("\n").reverse()) {
      if (!/"type":"(assistant|user)"/.test(l)) continue;
      let j; try { j = JSON.parse(l); } catch { continue; }
      if (j.isSidechain || j.isMeta || j.isCompactSummary || j.isVisibleInTranscriptOnly) continue; // resumo automático de conversa longa não é pedido
      const c = j.message?.content, txt = (typeof c === "string" ? c : (c || []).filter((x) => x.type === "text").map((x) => x.text).join("\n")).trim();
      if (!txt) continue;
      if (j.type === "assistant") { r.fala ||= txt; continue; }
      if (txt.startsWith("[Request interrupted by user")) { if (!r.fala) r.interrompida = true; continue; }
      if (txt.startsWith("<")) continue; // aviso do próprio app, não é o editor
      r.eu = txt; r.euEm = Date.parse(j.timestamp) || 0; break;
    }
    return r;
  }
  // conversa no app: a vez que acabou e a mensagem seguinte do editor, que não passa pelo EditClau
  function acompanharApp(dir, a, s) {
    const lista = sessionsFor(dir, true);
    const x = a.sessao ? lista.find((q) => q.id === a.sessao) : lista.filter((q) => q.pedido >= a.em - 5000).sort((p, q) => q.updated - p.updated)[0];
    if (!x) return;
    a.sessao = x.id;
    if (s.fim) {
      if (x.updated <= Date.parse(s.fim.em)) return;
      const f = finalDaSessao(x.id); if (f.euEm <= Date.parse(s.pedido.em) + 5000 || f.euEm <= a.visto) return;
      a.visto = f.euEm; a.em = f.euEm; D.registrar(dir, { tipo: "pedido", motor: "claude", via: "app", texto: cortar(f.eu, 4000), sessao: x.id }); s = D.situacao(dir);
    }
    if (x.fim > a.em && Date.now() - x.updated > 15000) {
      const f = finalDaSessao(x.id); a.visto = Math.max(a.visto || 0, f.euEm);
      const estado = f.interrompida ? "interrompido" : ehLimite(f.fala) ? "limite" : "vez";
      D.registrar(dir, { tipo: "fim", motor: "claude", estado, texto: cortar(f.fala, 600), sessao: x.id });
    }
  }
  // pedidos abertos pelo app ou por outra IA na linha de comando, e os que já estavam abertos antes de o servidor ligar
  function descobrir() {
    tenta(M.garantir); // regra ou skill mudou: o manual acompanha em até 1 min
    for (const dir of listar()) {
      if (abertos.has(dir)) continue;
      let m = 0; try { m = fs.statSync(path.join(dir, D.DIARIO)).mtimeMs; } catch { continue; }
      if (Date.now() - m > DIA) continue;
      const s = D.situacao(dir), app = s.pedido?.via === "app";
      if (s.pedido && (!s.fim || app)) abertos.set(dir, { em: Date.parse(s.pedido.em) || m, sessao: s.pedido.sessao || s.fim?.sessao || null, via: s.pedido.via, visto: s.fim ? Date.parse(s.fim.em) : 0 });
    }
  }
  function ciclo() {
    for (const [dir, a] of abertos) tenta(() => {
      if (!fs.existsSync(dir)) return void abertos.delete(dir);
      const s = D.situacao(dir), app = a.via === "app";
      if (D.conferir(dir).length || s.estado === "parou") D.publicar(dir);
      if (s.fim && !app) return void abertos.delete(dir); // a IA encerrou pela linha de comando
      if (app && s.pedido?.via !== "app") return void abertos.delete(dir); // outra IA assumiu: o descobrir() acompanha ela
      if (app) acompanharApp(dir, a, s);
      if (Date.now() - Math.max(a.em, Date.parse(s.ultimo) || 0) > DIA) abertos.delete(dir);
    });
  }
  let n = 0;
  setInterval(() => { if (n++ % 4 === 0) tenta(descobrir); ciclo(); }, 15000).unref();
  setTimeout(() => tenta(descobrir), 5000).unref();
  return { pedido, fim, recado, ciclo, descobrir, abertos };
};
module.exports.ehLimite = ehLimite;
