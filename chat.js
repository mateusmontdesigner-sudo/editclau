// EditClau - Criado por Mateus Silva, 2026
// Chat do Claude dentro do EditClau (15/12/2026): mantém um Claude Code aberto por conversa (modo "programa": entrada e
// saída em stream-json), guarda os eventos para a tela buscar e repassa as autorizações (can_use_tool) para o editor
// aprovar na própria tela. É o mesmo Claude do app: usa o login deste PC, as skills, os conectores e grava a sessão
// no mesmo lugar (~/.claude/projects), então a conversa também aparece no app do Claude.
// Um processo por conversa, aberto até 20 min parado: reabrir o processo relê o histórico (gasta mais), então manter
// aberto economiza. Depois disso a próxima mensagem reabre com --resume e a conversa continua.
"use strict";
const { spawn } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto");

const OCIOSO = 20 * 60 * 1000;
const MAX_EVENTOS = 1500;
const MODELOS = { opus: "Opus", sonnet: "Sonnet", haiku: "Haiku" };
const MODOS = { default: "Perguntar antes de mexer", acceptEdits: "Aceitar edições", plan: "Só planejar" };

// onde está o claude.exe (o .cmd do npm só chama ele; sem passar pelo cmd.exe)
let _exe;
function acharClaude() {
  if (_exe !== undefined) return _exe;
  const nomes = process.platform === "win32" ? ["claude.exe", "claude.cmd"] : ["claude"];
  const dirs = String(process.env.PATH || "").split(path.delimiter).filter(Boolean);
  dirs.push(path.join(os.homedir(), ".local", "bin"), path.join(process.env.APPDATA || "", "npm"));
  for (const d of dirs) for (const n of nomes) {
    const f = path.join(d, n);
    if (!fs.existsSync(f)) continue;
    if (n.endsWith(".cmd")) {
      const nativo = path.join(d, "node_modules", "@anthropic-ai", "claude-code", "bin", "claude.exe");
      if (fs.existsSync(nativo)) return (_exe = nativo);
      continue;
    }
    return (_exe = f);
  }
  return (_exe = null);
}

const cortar = (s, n) => { s = String(s ?? ""); return s.length > n ? s.slice(0, n) + "…" : s; };
const base = (p) => String(p || "").split(/[\\/]/).filter(Boolean).pop() || "";
// uma linha que diz o que a ferramenta vai fazer (a tela mostra isso, não o JSON inteiro)
function resumoFerramenta(nome, e = {}) {
  if (/^(bash|power.?shell)$/i.test(nome)) return cortar(e.description || e.command, 140);
  switch (nome) {
    case "Read": return base(e.file_path);
    case "Write": case "Edit": case "NotebookEdit": return base(e.file_path || e.notebook_path);
    case "Grep": return cortar(e.pattern, 100);
    case "Glob": return cortar(e.pattern, 100);
    case "Task": case "Agent": return cortar(e.description || e.prompt, 120);
    case "WebFetch": return cortar(e.url, 120);
    case "WebSearch": return cortar(e.query, 120);
    case "Skill": return cortar(e.skill, 80);
    default: { const v = Object.values(e).find((x) => typeof x === "string"); return cortar(v || "", 120); }
  }
}
const textoDeResultado = (c) => Array.isArray(c) ? c.map((x) => x?.text || "").join("\n") : typeof c === "string" ? c : "";

module.exports = function criarChat({ casaDoProjeto, sessionsFor, claudeProjects, appDir, logErro }) {
  const convs = new Map(); // id -> conversa

  const push = (c, ev) => {
    c.eventos.push({ ...ev, em: Date.now() });
    if (c.eventos.length > MAX_EVENTOS) { c.eventos.splice(0, 200); c.ini += 200; }
    c.ultimo = Date.now();
  };

  function ligar(c) {
    const exe = acharClaude();
    if (!exe) throw new Error("O Claude Code não foi encontrado neste computador.");
    const args = ["-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--include-partial-messages",
      "--permission-prompt-tool", "stdio", "--permission-mode", c.modo, "--model", c.modelo];
    if (appDir) args.push("--add-dir", appDir);
    if (c.sessao) args.push("--resume", c.sessao);
    const env = { ...process.env }; delete env.CLAUDECODE;
    const p = spawn(exe, args, { cwd: c.cwd, windowsHide: true, env });
    c.proc = p; c.parcial = ""; c.erroTxt = "";
    let buf = "";
    p.stdout.on("data", (d) => {
      buf += d.toString("utf8"); let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!l) continue;
        let j; try { j = JSON.parse(l); } catch { continue; }
        try { evento(c, j); } catch (e) { logErro?.("CHAT", e.message); }
      }
    });
    p.stderr.on("data", (d) => { c.erroTxt = (c.erroTxt + d.toString("utf8")).slice(-1500); });
    p.on("error", (e) => { push(c, { k: "erro", texto: "Não consegui abrir o Claude: " + e.message }); c.proc = null; c.estado = "parado"; });
    p.on("close", () => {
      if (c.proc !== p) return;
      c.proc = null; c.pend.clear(); c.parcial = "";
      if (c.estado !== "parado" && !c.fechando) push(c, { k: "erro", texto: "O Claude fechou antes de terminar" + (c.erroTxt ? ": " + cortar(c.erroTxt.trim().split("\n").pop(), 200) : "") + ". Mande a mensagem de novo para continuar a conversa." });
      c.estado = "parado";
    });
  }

  function evento(c, j) {
    switch (j.type) {
      case "system":
        if (j.subtype === "init") { c.sessao = j.session_id || c.sessao; c.modeloReal = j.model || c.modeloReal; }
        return;
      case "stream_event": {
        const e = j.event || {};
        if (e.type === "content_block_start") { c.pensando = e.content_block?.type === "thinking"; if (e.content_block?.type === "text") c.parcial = ""; }
        else if (e.type === "content_block_delta" && e.delta?.type === "text_delta") c.parcial += e.delta.text || "";
        else if (e.type === "content_block_stop") c.pensando = false;
        return;
      }
      case "assistant": {
        if (j.parent_tool_use_id) return; // o que um sub-agente faz fica fora da conversa
        for (const b of j.message?.content || []) {
          if (b.type === "text" && b.text?.trim()) { push(c, { k: "texto", texto: b.text }); c.parcial = ""; }
          else if (b.type === "tool_use") push(c, { k: "ferr", id: b.id, nome: b.name, resumo: resumoFerramenta(b.name, b.input) });
        }
        return;
      }
      case "user": {
        if (j.parent_tool_use_id) return;
        const cont = j.message?.content;
        if (!Array.isArray(cont)) return;
        for (const b of cont) if (b.type === "tool_result") push(c, { k: "res", id: b.tool_use_id, erro: !!b.is_error, texto: cortar(textoDeResultado(b.content), 600) });
        return;
      }
      case "control_request": {
        const r = j.request || {};
        if (r.subtype !== "can_use_tool") return;
        c.pend.set(j.request_id, r);
        c.estado = "aguardando";
        push(c, { k: "perm", rid: j.request_id, nome: r.tool_name, resumo: resumoFerramenta(r.tool_name, r.input), descricao: cortar(r.description || r.decision_reason || "", 300),
          perguntas: r.tool_name === "AskUserQuestion" ? (r.input?.questions || []) : null,
          plano: r.tool_name === "ExitPlanMode" ? cortar(r.input?.plan || "", 4000) : null, pode_sempre: !!(r.permission_suggestions || []).length });
        return;
      }
      case "control_cancel_request":
        if (c.pend.delete(j.request_id)) { push(c, { k: "perm-fim", rid: j.request_id }); if (!c.pend.size) c.estado = "trabalhando"; }
        return;
      case "rate_limit_event": {
        const w = j.rate_limit_info?.unifiedWindows || {};
        c.limite = { cinco: w.five_hour?.utilization ?? null, sete: w.seven_day?.utilization ?? null };
        return;
      }
      case "result": {
        const u = j.usage || {};
        c.uso.entrada += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0);
        c.uso.cache += u.cache_read_input_tokens || 0;
        c.uso.saida += u.output_tokens || 0;
        c.uso.custo = j.total_cost_usd ?? c.uso.custo;
        c.uso.turnos++;
        c.estado = c.pend.size ? "aguardando" : "parado"; c.parcial = ""; c.pensando = false;
        push(c, { k: "fim", ms: j.duration_ms || 0, erro: j.is_error ? cortar(j.result || j.subtype, 300) : null,
          tokens: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.output_tokens || 0) });
        return;
      }
    }
  }

  const escreve = (c, obj) => { if (c.proc?.stdin.writable) c.proc.stdin.write(JSON.stringify(obj) + "\n"); };

  function abrir({ dir, sessao, modelo, modo }) {
    if (sessao) { for (const c of convs.values()) if (c.sessao === sessao) return c; }
    const cwd = path.resolve(dir) === path.resolve(appDir) ? dir : casaDoProjeto(dir);
    const c = { id: crypto.randomUUID(), dir, cwd, sessao: sessao || null, modelo: MODELOS[modelo] ? modelo : "opus", modo: MODOS[modo] ? modo : "default",
      proc: null, eventos: [], ini: 0, estado: "parado", pend: new Map(), parcial: "", pensando: false, ultimo: Date.now(), uso: { entrada: 0, cache: 0, saida: 0, custo: 0, turnos: 0 }, limite: null };
    if (sessao) for (const ev of historico(sessao)) c.eventos.push(ev);
    convs.set(c.id, c);
    return c;
  }
  const achar = (id) => { const c = convs.get(id); if (!c) throw Object.assign(new Error("conversa não encontrada"), { codigo: 404 }); return c; };

  function enviar(c, texto) {
    texto = String(texto || "").trim();
    if (!texto) throw new Error("mensagem vazia");
    if (!c.proc) ligar(c);
    push(c, { k: "eu", texto });
    c.estado = c.pend.size ? "aguardando" : "trabalhando";
    escreve(c, { type: "user", message: { role: "user", content: texto } });
  }

  function parar(c) {
    if (!c.proc) return;
    escreve(c, { type: "control_request", request_id: crypto.randomUUID(), request: { subtype: "interrupt" } });
    const p = c.proc;
    setTimeout(() => { if (c.proc === p && c.estado !== "parado") { c.fechando = true; try { p.kill(); } catch {} setTimeout(() => { c.fechando = false; }, 500); push(c, { k: "erro", texto: "Interrompido." }); c.estado = "parado"; } }, 2500);
    c.pend.clear();
  }

  function responder(c, rid, r) {
    const req = c.pend.get(rid);
    if (!req) throw new Error("essa autorização já foi respondida");
    c.pend.delete(rid);
    let resposta;
    if (r.permitir) {
      let entrada = req.input || {};
      if (req.tool_name === "AskUserQuestion" && r.respostas) entrada = { ...entrada, answers: r.respostas };
      resposta = { behavior: "allow", updatedInput: entrada };
      if (r.sempre && req.permission_suggestions?.length) resposta.updatedPermissions = req.permission_suggestions;
    } else resposta = { behavior: "deny", message: cortar(r.motivo || "O editor não autorizou.", 300) };
    escreve(c, { type: "control_response", response: { subtype: "success", request_id: rid, response: resposta } });
    push(c, { k: "perm-fim", rid, permitido: !!r.permitir });
    c.estado = c.pend.size ? "aguardando" : "trabalhando";
  }

  // modelo e modo valem no processo aberto: muda só com a conversa parada, e a próxima mensagem reabre com --resume
  function configurar(c, { modelo, modo }) {
    if (c.estado !== "parado") throw new Error("Espere o Claude terminar para mudar isso");
    let mudou = false;
    if (modelo && MODELOS[modelo] && modelo !== c.modelo) { c.modelo = modelo; mudou = true; }
    if (modo && MODOS[modo] && modo !== c.modo) { c.modo = modo; mudou = true; }
    if (mudou && c.proc) { c.fechando = true; const p = c.proc; c.proc = null; try { p.kill(); } catch {} setTimeout(() => { c.fechando = false; }, 500); }
  }

  function fechar(c) { c.fechando = true; try { c.proc?.kill(); } catch {} c.proc = null; convs.delete(c.id); }

  function estado(c, desde) {
    desde = Math.max(c.ini, Number(desde) || 0);
    return { id: c.id, sessao: c.sessao, modelo: c.modelo, modeloReal: c.modeloReal || null, modo: c.modo, estado: c.estado, pensando: c.pensando, parcial: c.parcial,
      eventos: c.eventos.slice(desde - c.ini), prox: c.ini + c.eventos.length, uso: c.uso, limite: c.limite, ligado: !!c.proc };
  }

  // a conversa que já existe no disco (do app, do terminal ou de uma conversa anterior do chat), em eventos da tela
  function arquivoDaSessao(id) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    try { for (const d of fs.readdirSync(claudeProjects)) { const f = path.join(claudeProjects, d, id + ".jsonl"); if (fs.existsSync(f)) return f; } } catch {}
    return null;
  }
  const ehSistema = (t) => /^<(command|local-command|system-reminder|task-notification)/.test(String(t).trim());
  function historico(id) {
    const f = arquivoDaSessao(id), out = [];
    if (!f) return out;
    let linhas; try { const st = fs.statSync(f), n = Math.min(st.size, 6 * 1024 * 1024), fd = fs.openSync(f, "r"), b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, st.size - n); fs.closeSync(fd); linhas = b.toString("utf8").split("\n"); if (st.size > n) linhas.shift(); } catch { return out; }
    for (const l of linhas) {
      if (!l.startsWith("{")) continue;
      let j; try { j = JSON.parse(l); } catch { continue; }
      if (j.isSidechain || j.isMeta) continue;
      const cont = j.message?.content, em = Date.parse(j.timestamp) || 0;
      if (j.type === "user") {
        if (typeof cont === "string") { if (!ehSistema(cont)) out.push({ k: "eu", texto: cortar(cont, 4000), em }); }
        else if (Array.isArray(cont)) for (const b of cont) {
          if (b.type === "text" && b.text && !ehSistema(b.text)) out.push({ k: "eu", texto: cortar(b.text, 4000), em });
          else if (b.type === "tool_result") out.push({ k: "res", id: b.tool_use_id, erro: !!b.is_error, texto: cortar(textoDeResultado(b.content), 300), em });
        }
      } else if (j.type === "assistant" && Array.isArray(cont)) {
        for (const b of cont) {
          if (b.type === "text" && b.text?.trim()) out.push({ k: "texto", texto: b.text, em });
          else if (b.type === "tool_use") out.push({ k: "ferr", id: b.id, nome: b.name, resumo: resumoFerramenta(b.name, b.input), em });
        }
      }
    }
    return out.slice(-120);
  }

  function sessoes(dir) {
    const ativas = new Set([...convs.values()].map((c) => c.sessao).filter(Boolean));
    return sessionsFor(dir).sort((a, b) => b.updated - a.updated).slice(0, 25).map((s) => ({ id: s.id, titulo: s.title, em: s.updated, aberta: ativas.has(s.id) }));
  }

  setInterval(() => {
    const agora = Date.now();
    for (const c of convs.values()) {
      if (c.proc && c.estado === "parado" && agora - c.ultimo > OCIOSO) { c.fechando = true; try { c.proc.kill(); } catch {} c.proc = null; setTimeout(() => { c.fechando = false; }, 500); }
      else if (!c.proc && agora - c.ultimo > 6 * 3600 * 1000) convs.delete(c.id);
    }
  }, 60 * 1000).unref();
  process.on("exit", () => { for (const c of convs.values()) { try { c.proc?.kill(); } catch {} } });

  return { abrir, achar, enviar, parar, responder, configurar, fechar, estado, sessoes, historico, existe: () => !!acharClaude(), MODELOS, MODOS };
};
