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
const MODOS = { default: "Perguntar antes de mexer", acceptEdits: "Aceitar edições", auto: "Automático", plan: "Só planejar" };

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
  // sem o Claude Code instalado à parte: o app do Claude traz o dele (AppData\Roaming\Claude\claude-code\<versão>\<hash>\claude.exe)
  // e ele usa o mesmo login e a mesma pasta ~/.claude
  try {
    const raiz = path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "Claude", "claude-code");
    const ver = (n) => n.split(".").map((x) => parseInt(x, 10) || 0);
    const versoes = fs.readdirSync(raiz).sort((a, b) => { const x = ver(a), y = ver(b); for (let i = 0; i < 4; i++) if ((y[i] || 0) !== (x[i] || 0)) return (y[i] || 0) - (x[i] || 0); return 0; });
    for (const v of versoes) for (const h of fs.readdirSync(path.join(raiz, v))) { const f = path.join(raiz, v, h, "claude.exe"); if (fs.existsSync(f)) return (_exe = f); }
  } catch {}
  return (_exe = null);
}

const cortar = (s, n) => { s = String(s ?? ""); return s.length > n ? s.slice(0, n) + "…" : s; };
const base = (p) => String(p || "").split(/[\\/]/).filter(Boolean).pop() || "";
// nome do anexo como o editor vê: sem o carimbo de hora que o EditClau põe nas imagens coladas
const nomeAnexo = (p) => base(p).replace(/^\d{13}-/, "");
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
const MARCA_ANEXOS = "\n\n[Arquivos anexados]\n";
// separa a lista de anexos que o chat põe no fim da mensagem (para a conversa antiga voltar com os anexos como chips)
function semAnexos(t) {
  t = String(t || ""); const i = t.indexOf(MARCA_ANEXOS);
  if (i < 0) return { texto: t, anexos: [] };
  return { texto: t.slice(0, i), anexos: t.slice(i + MARCA_ANEXOS.length).split("\n").map((l) => l.replace(/^-\s*/, "").trim()).filter(Boolean) };
}
// ---------- anexos e prints (16/12/2026) ----------
// A tela só recebe arquivo por um endereço /api/chat/midia/<código>: o código é assinado com um segredo deste processo e só existe
// para o que a conversa citou (anexo, print de ferramenta, imagem linkada na resposta). Caminho de rede fica de fora.
const TIPOS_MIDIA = { imagem: /\.(png|jpe?g|gif|webp|avif|bmp|svg|tiff?|heic|heif|psd|psb|tga|exr|jxl)$/i, video: /\.(mp4|m4v|webm|mov|mkv|avi|mxf|mts|m2ts|wmv|flv|mpe?g|3gp|ogv)$/i, audio: /\.(mp3|wav|m4a|aac|ogg|flac|aiff?|aifc|opus|wma|amr|ac3|caf|mka)$/i, pdf: /\.pdf$/i };
const tipoDe = (p) => Object.keys(TIPOS_MIDIA).find((t) => TIPOS_MIDIA[t].test(p)) || "arquivo";
const SEGREDO = crypto.randomBytes(16), midias = new Map(); // código -> caminho
function midiaDe(p) {
  const info = { nome: nomeAnexo(p), tipo: tipoDe(String(p)) };
  if (!path.isAbsolute(String(p)) || /^[\\/]{2}/.test(String(p))) return { ...info, sumiu: true };
  const f = path.resolve(String(p));
  try { if (!fs.statSync(f).isFile()) return { ...info, sumiu: true }; } catch { return { ...info, sumiu: true }; }
  const cod = crypto.createHmac("sha256", SEGREDO).update(f.toLowerCase()).digest("hex").slice(0, 32);
  midias.set(cod, f);
  return { ...info, url: "/api/chat/midia/" + cod };
}
// prints que uma ferramenta devolveu (tela do navegador, imagem lida): vão para a pasta temporária do chat, um arquivo por imagem
const EXT_PRINT = { "image/png": ".png", "image/jpeg": ".jpg", "image/gif": ".gif", "image/webp": ".webp" };
function printsDe(c) {
  const out = [];
  for (const b of Array.isArray(c) ? c : []) {
    const s = b?.type === "image" && b.source;
    if (!s || s.type !== "base64" || !EXT_PRINT[s.media_type] || typeof s.data !== "string") continue;
    try {
      const dir = path.join(os.tmpdir(), "editclau-chat", "prints"), f = path.join(dir, crypto.createHash("sha1").update(s.data).digest("hex") + EXT_PRINT[s.media_type]);
      if (!fs.existsSync(f)) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, Buffer.from(s.data, "base64")); }
      out.push({ ...midiaDe(f), nome: "Print" + EXT_PRINT[s.media_type] });
    } catch {}
    if (out.length >= 12) break;
  }
  return out;
}
// arquivos de mídia que uma resposta cita em markdown, ![x](caminho) ou [x](caminho): caminho como está no texto -> endereço
const RE_MIDIA_MD = /\]\(\s*<?((?:file:\/\/\/)?[^\n<>\]]+?\.(?:png|jpe?g|gif|webp|avif|bmp|svg|tiff?|heic|heif|psd|mp4|m4v|webm|mov|mkv|avi|mxf|wmv|mp3|wav|m4a|aiff?|flac|ogg|opus|pdf))>?\s*\)/gi;
function midiasDoTexto(t, cwd) {
  const out = {}; let n = 0;
  for (const m of String(t || "").matchAll(RE_MIDIA_MD)) {
    const cru = m[1]; if (out[cru] || /^https?:/i.test(cru)) continue;
    let p = cru.replace(/^file:\/\/\//i, ""); try { p = decodeURIComponent(p); } catch {}
    p = p.replace(/^\/([a-z])\//i, "$1:/");
    if (/^[\\/]{2}/.test(p)) continue;
    const d = midiaDe(path.isAbsolute(p) ? p : path.resolve(cwd || os.homedir(), p)); if (!d.url) continue;
    out[cru] = d; if (++n >= 30) break;
  }
  return n ? { midias: out } : {};
}
const arquivosEnviados = (nome, e, cwd) => nome === "SendUserFile" && Array.isArray(e?.files) ? { imgs: e.files.slice(0, 12).map((f) => midiaDe(path.resolve(cwd || os.homedir(), String(f)))) } : {};
const comPrints = (c) => { const imgs = printsDe(c); return imgs.length ? { imgs } : {}; };
const segs = (p) => String(p || "").replace(/\\/g, "/").replace(/^\/([a-z])\//i, "$1:/").toLowerCase().split("/").filter(Boolean);
const dentroDe = (w, mae) => { const a = segs(w), b = segs(mae); return !!b.length && b.every((x, i) => x === a[i]); };
const NO_CHAT = "Esta conversa aparece no chat do EditClau. Para mostrar ao editor um print, uma imagem ou um vídeo deste computador, escreva na resposta ![descrição](C:/caminho/completo/do/arquivo.png): o chat mostra a prévia e o editor abre com um clique.";
// tokens que uma resposta do Claude carregou. Mensagem interna (resposta de /context, aviso de erro) vem como <synthetic> e sem uso: não conta, senão zerava o medidor
const usoDe = (msg) => { const u = msg?.usage; if (!u || /^</.test(msg.model || "")) return 0; return (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.output_tokens || 0); };
const textoDeResultado = (c) => Array.isArray(c) ? c.map((x) => x?.text || "").join("\n") : typeof c === "string" ? c : "";

// ---------- comandos com / ----------
// O Claude só diz quais comandos existem (skills, comandos de plugin e os dele) depois de receber a 1ª mensagem (evento init).
// Para o menu abrir antes disso, sondamos com "/context", que ele responde na hora e sem gastar nada, e guardamos 10 minutos.
const cacheComandos = new Map(); // pasta -> { t, p: Promise<lista> }
const initResumo = (j) => ({ slash: j.slash_commands || [], skills: j.skills || [], terminal: j.terminal_slash_commands || [], plugins: (j.plugins || []).map((p) => ({ nome: p.name, path: p.path })) });
// só os comandos do Claude que funcionam pelo chat e fazem sentido para o editor (testados: respondem sem abrir janela)
const EMBUTIDOS = {
  compact: "Resume a conversa para liberar contexto", context: "Mostra quanto do contexto está ocupado", usage: "Mostra o uso e os limites do plano",
  effort: "Nível de raciocínio (low, medium, high, xhigh, max, auto)", rename: "Dá um nome a esta conversa", recap: "Resume o que foi feito até aqui",
  "security-review": "Revisão de segurança das mudanças", init: "Cria o CLAUDE.md da pasta",
};
const descDe = (txt) => {
  const m = /^description:[ \t]*(.*)$/m.exec(txt.split(/\r?\n---/)[0] || ""); if (!m) return "";
  let d = m[1].trim();
  if (/^[>|][-+]?$/.test(d)) { const resto = (txt.split(/^description:.*$/m)[1] || "").split(/\r?\n/).slice(1); const l = []; for (const x of resto) { if (/^\s+\S/.test(x)) l.push(x.trim()); else break; } d = l.join(" "); }
  d = d.replace(/^["']|["']$/g, "").replace(/\s+/g, " ").trim();
  const ponto = d.search(/[.!?](\s|$)/); if (ponto > 30) d = d.slice(0, ponto + 1);
  return cortar(d, 110);
};
// nome -> descrição, lida das pastas de skills e comandos (do usuário, da pasta e dos plugins ligados)
function descricoes(cwd, plugins) {
  const out = {}, lerSkills = (dir, pre) => { let ds = []; try { ds = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; } for (const d of ds) { if (!d.isDirectory()) continue; try { const t = fs.readFileSync(path.join(dir, d.name, "SKILL.md"), "utf8"), x = descDe(t); if (x) { out[pre + d.name] = x; out[d.name] ||= x; } } catch {} } };
  const lerCmds = (dir, pre) => { let fs_ = []; try { fs_ = fs.readdirSync(dir); } catch { return; } for (const f of fs_) { if (!f.endsWith(".md")) continue; try { const x = descDe(fs.readFileSync(path.join(dir, f), "utf8")); if (x) { out[pre + f.slice(0, -3)] = x; out[f.slice(0, -3)] ||= x; } } catch {} } };
  const home = path.join(os.homedir(), ".claude");
  lerSkills(path.join(home, "skills"), ""); lerCmds(path.join(home, "commands"), "");
  lerSkills(path.join(cwd, ".claude", "skills"), ""); lerCmds(path.join(cwd, ".claude", "commands"), "");
  for (const p of plugins || []) { lerSkills(path.join(p.path, "skills"), p.nome + ":"); lerCmds(path.join(p.path, "commands"), p.nome + ":"); }
  return out;
}
function listaDeComandos(init, cwd) {
  const term = new Set(init.terminal), sk = new Set(init.skills), desc = descricoes(cwd, init.plugins), lista = [];
  for (const n of init.slash) {
    if (n.startsWith("mcp__") || term.has(n)) continue;
    const plugin = n.includes(":");
    if (sk.has(n) || plugin) lista.push({ nome: n, tipo: plugin ? "plugin" : "skill", desc: desc[n] || desc[n.split(":").pop()] || "" });
    else if (EMBUTIDOS[n]) lista.push({ nome: n, tipo: "embutido", desc: EMBUTIDOS[n] });
  }
  const ordem = { embutido: 0, skill: 1, plugin: 2 };
  return lista.sort((a, b) => ordem[a.tipo] - ordem[b.tipo] || a.nome.localeCompare(b.nome));
}
function sondarComandos(cwd) {
  return new Promise((resolve) => {
    const exe = acharClaude(); if (!exe) return resolve(null);
    const env = { ...process.env }; delete env.CLAUDECODE;
    let p, buf = "", fim = false;
    const fecha = (r) => { if (fim) return; fim = true; clearTimeout(tm); try { p.kill(); } catch {} resolve(r); };
    try { p = spawn(exe, ["-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--permission-mode", "plan", "--no-session-persistence"], { cwd, windowsHide: true, env }); } catch { return resolve(null); }
    const tm = setTimeout(() => fecha(null), 25000);
    p.on("error", () => fecha(null));
    p.stdout.on("data", (d) => { buf += d.toString("utf8"); let i; while ((i = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l.startsWith("{")) continue; try { const j = JSON.parse(l); if (j.type === "system" && j.subtype === "init" && Array.isArray(j.slash_commands)) return fecha(initResumo(j)); } catch {} } });
    p.stdin.write(JSON.stringify({ type: "user", message: { role: "user", content: "/context" } }) + "\n");
  });
}

module.exports = function criarChat({ doEditClau = () => true, casaDoProjeto, nomeProjeto = () => null, alvoDaPasta = () => null, sessionsFor, claudeProjects, appDir, logErro, diario, refrescaChats, chatsDoApp, todasSessoes }) {
  const convs = new Map(); // id -> conversa

  // avisos para o ícone do chat (16/12/2026): terminou, deu erro ou espera uma autorização. A tela pergunta por eles em qualquer
  // lugar do EditClau, com o painel aberto ou fechado. "epoca" muda quando o servidor religa (a contagem recomeça).
  const avisos = [], EPOCA = Date.now().toString(36);
  let avisoN = 0;
  function avisar(c, tipo) {
    const u = avisos[avisos.length - 1];
    if (u && u.conv === c.id && Date.now() - u.em < 1500 && (u.tipo === tipo || u.tipo === "erro")) return; // o erro e o "fim" do mesmo turno são um aviso só
    let t = null; try { t = titulo(c); } catch {}
    avisos.push({ n: ++avisoN, conv: c.id, sessao: c.sessao, tipo, em: Date.now(), titulo: t, dir: c.dir, cwd: c.cwd });
    if (avisos.length > 200) avisos.shift();
  }
  const avisoDe = (c, ev) => {
    if (ev.k === "perm") return "pergunta";
    if (ev.k === "fim") return ev.parou ? null : ev.erro ? "erro" : "pronto";
    if (ev.k === "erro") return c.fechando || c.parando || ev.texto === "Interrompido." ? null : "erro";
    return null;
  };
  const avisosDesde = (desde, epoca) => {
    const de = desde < 0 ? avisoN : epoca && epoca !== EPOCA ? 0 : desde; // primeira pergunta da tela: só o ponto de partida
    return { epoca: EPOCA, seq: avisoN, avisos: avisos.filter((a) => a.n > de) };
  };

  const push = (c, ev) => {
    const av = avisoDe(c, ev); if (av) avisar(c, av);
    if (ev.k === "fim") c.alvoEm = 0; // o turno pode ter mudado a etapa do projeto: o atalho é recalculado
    c.eventos.push({ ...ev, em: Date.now() });
    if (c.eventos.length > MAX_EVENTOS) { c.eventos.splice(0, 200); c.ini += 200; }
    c.ultimo = Date.now();
  };

  // conta em que o chat está: o login do Claude Code deste PC, que é à parte do app (trocar de conta no app não troca este)
  const arqConta = path.join(process.env.CLAUDE_CONFIG_DIR || os.homedir(), ".claude.json");
  let _conta = null;
  function contaDoChat() {
    try {
      const m = fs.statSync(arqConta).mtimeMs;
      if (!_conta || _conta.m !== m) { const a = JSON.parse(fs.readFileSync(arqConta, "utf8")).oauthAccount; _conta = { m, v: a?.accountUuid ? { conta: a.accountUuid, org: a.organizationUuid || null, email: a.emailAddress || "" } : null }; }
    } catch {} // arquivo sendo gravado: vale o último lido
    return _conta?.v || null;
  }
  const idDaConta = (a) => (a ? a.conta + "/" + a.org : null);
  // a conta em uso no app é a da sessão em que ele mexeu por último (foco ou fim de turno: datas que só o app grava)
  function conta() {
    const chat = contaDoChat(); let app = null, m = 0;
    try { for (const s of chatsDoApp?.().values() || []) { const t = Math.max(s.focado || 0, s.fimTurno || 0); if (t > m && s.conta && s.org) { m = t; app = s; } } } catch {}
    return { email: chat?.email || null, id: idDaConta(chat), outra: !!(chat && app && idDaConta(app) !== idDaConta(chat)) };
  }

  function ligar(c) {
    const exe = acharClaude();
    if (!exe) throw new Error("O Claude Code não foi encontrado neste computador.");
    const args = ["-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--include-partial-messages",
      "--permission-prompt-tool", "stdio", "--permission-mode", c.modo, "--model", c.modelo, "--append-system-prompt", NO_CHAT + (diario?.().recado(c.dir || c.cwd) || "")];
    if (appDir) args.push("--add-dir", appDir);
    if (c.sessao) args.push("--resume", c.sessao);
    const env = { ...process.env }; delete env.CLAUDECODE;
    const p = spawn(exe, args, { cwd: c.cwd, windowsHide: true, env });
    c.proc = p; c.parcial = ""; c.erroTxt = ""; c.contaCli = idDaConta(contaDoChat());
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
      if (c.estado !== "parado") anotarFim(c, c.fechando ? "interrompido" : "erro", c.fechando ? "" : "o Claude fechou antes de terminar");
      if (c.estado !== "parado" && !c.fechando) push(c, { k: "erro", texto: "O Claude fechou antes de terminar" + (c.erroTxt ? ": " + cortar(c.erroTxt.trim().split("\n").pop(), 200) : "") + ". Mande a mensagem de novo para continuar a conversa." });
      c.estado = "parado";
    });
  }

  function evento(c, j) {
    switch (j.type) {
      case "system":
        if (j.subtype === "init") {
          c.sessao = j.session_id || c.sessao; c.modeloReal = j.model || c.modeloReal;
          if (Array.isArray(j.slash_commands)) cacheComandos.delete(c.cwd), (c.init = initResumo(j)); // lista exata de comandos desta pasta
        }
        // a conversa foi resumida (/compact ou automático): o contexto passa a ser o do resumo
        if (j.subtype === "compact_boundary" && j.compact_metadata?.post_tokens > 0) c.contexto = j.compact_metadata.post_tokens;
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
        const uso = usoDe(j.message); if (uso) c.contexto = uso; // o que a última resposta carregou = quanto da janela de contexto está cheio
        for (const b of j.message?.content || []) {
          if (b.type === "text" && b.text?.trim()) {
            push(c, { k: "texto", texto: b.text, ...midiasDoTexto(b.text, c.cwd) }); c.parcial = "";
            if (/Failed to authenticate|Not logged in|Please run \/login/i.test(b.text)) push(c, { k: "erro", texto: "O Claude deste computador está sem login. Abra um terminal e rode: claude.cmd auth login (no PowerShell com scripts bloqueados, use claude.cmd em vez de claude). Depois mande a mensagem de novo." });
          }
          else if (b.type === "tool_use") push(c, { k: "ferr", id: b.id, nome: b.name, resumo: resumoFerramenta(b.name, b.input), ...arquivosEnviados(b.name, b.input, c.cwd) });
        }
        return;
      }
      case "user": {
        if (j.parent_tool_use_id) return;
        const cont = j.message?.content;
        if (!Array.isArray(cont)) return;
        for (const b of cont) if (b.type === "tool_result") push(c, { k: "res", id: b.tool_use_id, erro: !!b.is_error, texto: cortar(textoDeResultado(b.content), 600), ...comPrints(b.content) });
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
        { const mu = j.modelUsage || {}, k = mu[c.modeloReal] ? c.modeloReal : Object.keys(mu).find((x) => c.modeloReal && x.startsWith(c.modeloReal)); if (mu[k]?.contextWindow > 0) c.janelaReal = mu[k].contextWindow; } // a janela que o próprio Claude informa
        c.estado = c.pend.size ? "aguardando" : "parado"; c.parcial = ""; c.pensando = false;
        const parou = !!c.parando; c.parando = false;
        anotarFim(c, parou ? "interrompido" : j.is_error ? "erro" : "vez", j.is_error && !parou ? cortar(j.result || j.subtype, 300) : "");
        push(c, { k: "fim", ms: j.duration_ms || 0, parou, erro: j.is_error && !parou ? cortar(j.result || j.subtype, 300) : null,
          tokens: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.output_tokens || 0) });
        return;
      }
    }
  }

  const escreve = (c, obj) => { if (c.proc?.stdin.writable) c.proc.stdin.write(JSON.stringify(obj) + "\n"); };

  // a pasta em que a conversa nasceu (1º cwd do arquivo dela): é de lá que o Claude a retoma
  function inicioDaSessao(id) {
    const f = arquivoDaSessao(id); if (!f) return null;
    try {
      const fd = fs.openSync(f, "r"), b = Buffer.alloc(256 * 1024), n = fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd);
      const m = /"cwd":"((?:[^"\\]|\\.)*)"/.exec(b.toString("utf8", 0, n)); return m ? JSON.parse('"' + m[1] + '"') : null;
    } catch { return null; }
  }
  function abrir({ dir, sessao, modelo, modo, fora }) {
    if (sessao) { for (const c of convs.values()) if (c.sessao === sessao) return c; }
    let cwd = path.resolve(dir) === path.resolve(appDir) ? dir : casaDoProjeto(dir);
    if (sessao && !fora) { const w = inicioDaSessao(sessao); if (w && dentroDe(w, cwd) && fs.existsSync(w)) cwd = path.resolve(w); }
    const c = { id: crypto.randomUUID(), dir, cwd, fora: !!fora, sessao: sessao || null, modelo: MODELOS[modelo] ? modelo : "opus", modo: MODOS[modo] ? modo : "auto",
      proc: null, eventos: [], ini: 0, estado: "parado", pend: new Map(), parcial: "", pensando: false, ultimo: Date.now(), uso: { entrada: 0, cache: 0, saida: 0, custo: 0, turnos: 0 }, limite: null };
    if (sessao) { const h = historico(sessao); for (const ev of h) c.eventos.push(ev); c.contexto = h.contexto || 0; if (h.modelo) c.modeloReal = h.modelo; }
    convs.set(c.id, c);
    return c;
  }
  const achar = (id) => { const c = convs.get(id); if (!c) throw Object.assign(new Error("conversa não encontrada"), { codigo: 404 }); return c; };

  // anexos: caminhos de arquivos do editor (escolhidos pelo "+" ou colados). Vão no texto como lista (o Claude abre com Read)
  // e as imagens pequenas vão também dentro da mensagem, para ele ver na hora, sem pedir autorização para abrir.
  const MIME_IMG = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp" };
  function enviar(c, texto, anexos) {
    texto = String(texto || "").trim();
    const arqs = (Array.isArray(anexos) ? anexos : []).map(String).filter((p) => { try { return fs.statSync(p).isFile(); } catch { return false; } }).slice(0, 12);
    if (!texto && !arqs.length) throw new Error("mensagem vazia");
    if (!texto) texto = "Veja o que anexei.";
    // trocou de conta com o Claude desta conversa ainda aberto: ele segue com o login antigo, então reabre (--resume)
    if (c.proc && c.estado === "parado" && c.contaCli !== idDaConta(contaDoChat())) { const p = c.proc; c.proc = null; c.limite = null; try { p.kill(); } catch {} }
    if (!c.proc) ligar(c);
    c.parando = false;
    push(c, { k: "eu", texto, ...(arqs.length ? { anexos: arqs.map(midiaDe) } : {}) });
    c.estado = c.pend.size ? "aguardando" : "trabalhando";
    const corpo = texto + (arqs.length ? MARCA_ANEXOS + arqs.map((p) => "- " + p).join("\n") : "");
    let content = corpo;
    const imgs = arqs.filter((p) => { try { return MIME_IMG[path.extname(p).toLowerCase()] && fs.statSync(p).size <= 5 * 1024 * 1024; } catch { return false; } });
    if (imgs.length) content = [...imgs.map((p) => ({ type: "image", source: { type: "base64", media_type: MIME_IMG[path.extname(p).toLowerCase()], data: fs.readFileSync(p).toString("base64") } })), { type: "text", text: corpo }];
    escreve(c, { type: "user", message: { role: "user", content } });
    if (!/^\/(context|usage|compact|clear|cost)\b/.test(texto)) diario?.().pedido(c.dir || c.cwd, corpo, { via: "chat", sessao: c.sessao });
  }
  // diário de bordo: como a vez do Claude acabou, com a última fala dele
  const fala = (c) => { for (let i = c.eventos.length - 1; i >= 0 && c.eventos[i].k !== "eu"; i--) if (c.eventos[i].k === "texto") return c.eventos[i].texto; return ""; };
  const anotarFim = (c, estado, erro) => diario?.().fim(c.dir || c.cwd, { estado, texto: [erro, fala(c)].filter((x, i, a) => x && a.indexOf(x) === i).join(" · ") });

  function parar(c) {
    if (!c.proc) return;
    c.parando = true; // o "result" que vem depois da interrupção não é erro: a tela mostra "Interrompido"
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

  // nome da conversa: o título que o app do Claude dá à sessão (relido a cada minuto) ou, antes disso, o começo da 1ª mensagem
  function titulo(c) {
    if (c.sessao && Date.now() - (c.tituloEm || 0) > 60000) {
      c.tituloEm = Date.now();
      try { const s = sessionsFor(c.dir).find((x) => x.id === c.sessao); if (s?.title && !/^sess[ãa]o sem t[ií]tulo$/i.test(s.title.trim())) c.titulo = s.title; } catch {}
    }
    if (c.titulo) return c.titulo;
    const p1 = c.sessao ? primeiraDaSessao(c.sessao) : ""; if (p1) return p1;
    const e = c.eventos.find((x) => x.k === "eu");
    return e ? cortar(e.texto.replace(/\s+/g, " "), 60) : null;
  }
  // janela de contexto do modelo: 1 milhão no contexto estendido ([1m]) e nos modelos da família 5 (menos o Haiku), senão 200 mil.
  // Sem saber o modelo real (conversa ainda não rodou), vale o que o editor escolheu; se o uso já passou de 200 mil, só pode ser a de 1 milhão.
  const janela = (c) => {
    if (c.janelaReal) return c.janelaReal;
    const m = c.modeloReal || (c.modelo === "haiku" ? "haiku" : "-5-5");
    if (/\[1m\]/i.test(m) || (/-5-\d/.test(m) && !/haiku/i.test(m))) return 1e6;
    return c.contexto > 2e5 ? 1e6 : 2e5;
  };

  function estado(c, desde) {
    if (c.sessao) marcaVista(c.sessao);
    desde = Math.max(c.ini, Number(desde) || 0);
    if (c.projeto === undefined) c.projeto = nomeProjeto(c.cwd) || null;
    if (!c.alvoEm || Date.now() - c.alvoEm > 10000) { c.alvoEm = Date.now(); try { c.alvo = alvoDaPasta(c.dir, c.cwd) || null; } catch { c.alvo = null; } } // para onde o atalho da etapa leva
    return { id: c.id, revisar: c.alvo, sessao: c.sessao, fora: c.fora, cwd: c.fora ? c.cwd : null, projeto: c.projeto, pasta: c.fora ? c.projeto || path.basename(c.cwd) : null, titulo: titulo(c), modelo: c.modelo, modeloReal: c.modeloReal || null, modo: c.modo, estado: c.estado, pensando: c.pensando, parcial: c.parcial,
      eventos: c.eventos.slice(desde - c.ini), prox: c.ini + c.eventos.length, uso: c.uso, limite: c.limite, ligado: !!c.proc,
      contexto: c.contexto ? { usado: c.contexto, janela: Math.max(janela(c), c.contexto) } : null };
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
    let contexto = 0, modeloH = "";
    const eu = (t, em) => { const s = semAnexos(t); return { k: "eu", texto: cortar(s.texto, 4000), ...(s.anexos.length ? { _anexos: s.anexos } : {}), em }; };
    for (const l of linhas) {
      if (!l.startsWith("{")) continue;
      let j; try { j = JSON.parse(l); } catch { continue; }
      if (j.isSidechain || j.isMeta) continue;
      if (j.type === "system" && j.subtype === "compact_boundary" && j.compactMetadata?.postTokens > 0) contexto = j.compactMetadata.postTokens;
      const cont = j.message?.content, em = Date.parse(j.timestamp) || 0;
      if (j.type === "user") {
        if (typeof cont === "string") { if (!ehSistema(cont)) out.push(eu(cont, em)); }
        else if (Array.isArray(cont)) for (const b of cont) {
          if (b.type === "text" && b.text && !ehSistema(b.text)) out.push(eu(b.text, em));
          else if (b.type === "tool_result") out.push({ k: "res", id: b.tool_use_id, erro: !!b.is_error, texto: cortar(textoDeResultado(b.content), 300), _c: b.content, em });
        }
      } else if (j.type === "assistant" && Array.isArray(cont)) {
        const uso = usoDe(j.message); if (uso) contexto = uso;
        if (j.message?.model && !/^</.test(j.message.model)) modeloH = j.message.model;
        for (const b of cont) {
          if (b.type === "text" && b.text?.trim()) out.push({ k: "texto", texto: b.text, _cwd: j.cwd, em });
          else if (b.type === "tool_use") out.push({ k: "ferr", id: b.id, nome: b.name, resumo: resumoFerramenta(b.name, b.input), ...arquivosEnviados(b.name, b.input, j.cwd), em });
        }
      }
    }
    // anexos, prints e imagens citadas só são resolvidos no que vai para a tela
    const fim = out.slice(-120).map(({ _anexos, _c, _cwd, ...ev }) => ({ ...ev, ...(_anexos ? { anexos: _anexos.map(midiaDe) } : {}), ...(_c ? comPrints(_c) : {}), ...(ev.k === "texto" ? midiasDoTexto(ev.texto, _cwd) : {}) }));
    fim.contexto = contexto; fim.modelo = modeloH;
    return fim;
  }

  // comandos com / desta pasta: do init de uma conversa já aberta nela ou da sondagem (guardada 10 min)
  function comandos(dir) {
    const cwd = path.resolve(dir) === path.resolve(appDir) ? dir : casaDoProjeto(dir);
    const viva = [...convs.values()].find((c) => c.cwd === cwd && c.init);
    if (viva) return Promise.resolve(listaDeComandos(viva.init, cwd));
    const hit = cacheComandos.get(cwd);
    if (hit && Date.now() - hit.t < 10 * 60 * 1000) return hit.p;
    const p = sondarComandos(cwd).then((init) => { if (!init) { cacheComandos.delete(cwd); return []; } return listaDeComandos(init, cwd); });
    cacheComandos.set(cwd, { t: Date.now(), p });
    return p;
  }
  // conversa sem título no app: usa o começo da 1ª mensagem do editor (lido do começo do arquivo, guardado em memória)
  const primeiraMsg = new Map();
  function primeiraDaSessao(id) {
    if (primeiraMsg.has(id)) return primeiraMsg.get(id);
    let t = "";
    try {
      const f = arquivoDaSessao(id);
      if (f) {
        const fd = fs.openSync(f, "r"), b = Buffer.alloc(96 * 1024), n = fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd);
        for (const l of b.toString("utf8", 0, n).split("\n")) {
          if (!l.startsWith("{")) continue;
          let j; try { j = JSON.parse(l); } catch { continue; }
          if (j.type !== "user" || j.isMeta || j.isSidechain) continue;
          const cont = j.message?.content, txt = typeof cont === "string" ? cont : Array.isArray(cont) ? cont.filter((x) => x.type === "text").map((x) => x.text).join(" ") : "";
          if (txt && !ehSistema(txt)) { t = cortar(semAnexos(txt).texto.replace(/\s+/g, " ").trim(), 70); break; }
          // conversa que começou por um comando (/context, /colorista…): o título é o comando, como no app
          const cm = /<command-name>\s*([^<\s]+)\s*<\/command-name>(?:[\s\S]*?<command-args>([^<]*)<\/command-args>)?/.exec(txt || "");
          if (cm && !t) t = cortar(((cm[1].startsWith("/") ? cm[1] : "/" + cm[1]) + " " + (cm[2] || "")).trim(), 70);
        }
      }
    } catch {}
    if (t) primeiraMsg.set(id, t);
    return t;
  }
  // ---------- arquivar e excluir conversas (como no app do Claude) ----------
  // O app marca "arquivada" no local_<id>.json da sessão (isArchived). Conversas que o app não conhece (abertas só pelo chat)
  // não têm esse arquivo; e o app pode regravar o dele: por isso o chat guarda também a própria lista, fora do programa (perfil do editor).
  const arqProprio = path.join(process.env.EDITCLAU_PERFIL || os.homedir(), ".claude", "editclau-chat-arquivadas.json");
  const lerProprias = () => { try { return new Set(JSON.parse(fs.readFileSync(arqProprio, "utf8")).ids || []); } catch { return new Set(); } };
  const gravarProprias = (set) => { try { fs.writeFileSync(arqProprio, JSON.stringify({ ids: [...set] }), "utf8"); } catch (e) { logErro?.("chat: lista de arquivadas", e); } };
  // "vista": quando o editor abriu cada conversa aqui (perfil do editor, fora do programa). Serve para o sinal de "terminou e ainda não foi aberta".
  const arqVistas = path.join(process.env.EDITCLAU_PERFIL || os.homedir(), ".claude", "editclau-chat-vistas.json");
  let vistas = null, vistasTm = null;
  const carregaVistas = () => { if (!vistas) { try { vistas = JSON.parse(fs.readFileSync(arqVistas, "utf8")) || {}; } catch { vistas = {}; } } return vistas; };
  const salvaVistas = () => { if (vistasTm) return; vistasTm = setTimeout(() => { vistasTm = null; try { const v = carregaVistas(), ks = Object.keys(v); if (ks.length > 3000) for (const k of ks.sort((a, b) => v[a] - v[b]).slice(0, ks.length - 2000)) delete v[k]; fs.writeFileSync(arqVistas, JSON.stringify(v), "utf8"); } catch {} }, 2000); vistasTm.unref?.(); };
  const marcaVista = (id) => { if (!id) return; carregaVistas()[id] = Date.now(); salvaVistas(); };
  const idOk = (id) => /^[0-9a-f-]{36}$/i.test(String(id || ""));
  // sinal da linha do histórico: "trabalhando" (o chat está respondendo, ou o arquivo foi mexido há instantes por outro Claude), "pergunta"
  // (espera a sua resposta) e "nova" (terminou depois da última vez que você abriu aqui ou no app). Sem sinal: tudo lido.
  function situacaoDe(s) {
    const v = carregaVistas(), conv = [...convs.values()].find((c) => c.sessao === s.id);
    if (conv && conv.estado !== "parado") return conv.pend?.size ? "pergunta" : "trabalhando";
    if (!conv && Date.now() - s.updated < 12000) return "trabalhando";
    if (conv?.pend?.size) return "pergunta";
    // conversa que o app conhece: vale o critério do próprio app (o turno terminou depois do último foco) e se você a abriu aqui depois
    if (s.local && s.fimTurno) return s.fimTurno > Math.max(s.focado || 0, v[s.id] || 0) + 1000 ? "nova" : null;
    const lido = Math.max(v[s.id] || 0, s.focado || 0);
    if (!lido) { v[s.id] = s.updated; salvaVistas(); return null; } // primeira vez que a conversa é vista: ponto de partida, nada novo
    return s.updated > lido + 3000 ? "nova" : null;
  }
  function sessoes(dir, arquivadas, todas) {
    const ativas = new Set([...convs.values()].map((c) => c.sessao).filter(Boolean)), proprias = lerProprias();
    // todas as pastas: a pasta é a que o app do Claude mostra (conversa só daqui: a primeira em que ela trabalhou e que ainda existe)
    // sessão do app: abre na pasta em que o app a tem, e continua na lista mesmo com a pasta apagada (abrir explica); as outras, na primeira que existe
    const existe = (w) => { try { return fs.existsSync(w); } catch { return false; } };
    const base = todas ? (todasSessoes?.() || []).map((s) => ({ ...s, cwd: (s.cwdApp && existe(s.cwdApp) && s.cwdApp) || (s.local && s.pastaApp) || s.cwds.find(existe) || null })).filter((s) => s.cwd && (ativas.has(s.id) || [s.cwd, s.pastaApp].some((w) => w && doEditClau(w)))) : sessionsFor(dir);
    return base.filter((s) => (s.archived || proprias.has(s.id)) === !!arquivadas).sort((a, b) => b.updated - a.updated).slice(0, todas ? 150 : 80)
      .map((s) => ({ ...(todas ? { pasta: path.basename(s.pastaApp || s.cwd) || s.cwd, raiz: s.pastaApp || s.cwd, cwd: s.cwd, local: s.local, pai: s.pai } : {}), id: s.id, titulo: /^sess[ãa]o sem t[ií]tulo$/i.test(String(s.title).trim()) ? primeiraDaSessao(s.id) || s.title : s.title, em: s.updated, aberta: ativas.has(s.id),
        noApp: !!s.local, emUso: !ativas.has(s.id) && Date.now() - s.updated < 30000, situacao: situacaoDe(s) }));
  }
  // a conversa em que o chat de um projeto abre: a mais recente que começou dentro da pasta dele
  function ultima(dir) {
    if (path.resolve(dir) === path.resolve(appDir)) return {};
    const proprias = lerProprias(), casa = casaDoProjeto(dir);
    const s = sessionsFor(dir, true).filter((x) => !x.archived && !proprias.has(x.id) && x.inicio && dentroDe(x.inicio, casa)).sort((a, b) => b.updated - a.updated)[0];
    if (!s) return {};
    return { id: s.id, emUso: ![...convs.values()].some((c) => c.sessao === s.id) && Date.now() - s.updated < 30000 };
  }
  // anexos escolhidos pelo "+": o endereço da miniatura de cada caminho
  const descrever = (paths) => (Array.isArray(paths) ? paths : []).slice(0, 12).map((p) => ({ path: String(p), ...midiaDe(String(p)) }));
  const doApp = (id) => { try { return chatsDoApp?.().get(id) || null; } catch { return null; } };
  function marcaNoApp(arq, valor) {
    if (!arq) return false;
    try { const j = JSON.parse(fs.readFileSync(arq, "utf8")); if (!!j.isArchived === valor) return true; j.isArchived = valor; fs.writeFileSync(arq, JSON.stringify(j), "utf8"); return true; } catch (e) { logErro?.("chat: marcar arquivada no app", e); return false; }
  }
  // todas as pastas da conversa: o id pode estar em qualquer projeto, por isso procura pelo id em vez de pela pasta atual
  function achaSessaoGeral(id) {
    try { for (const d of fs.readdirSync(claudeProjects)) { const f = path.join(claudeProjects, d, id + ".jsonl"); if (fs.existsSync(f)) return { jsonl: f, pasta: path.join(claudeProjects, d, id) }; } } catch {}
    return null;
  }
  function arquivar(id, valor) {
    if (!idOk(id)) throw new Error("conversa inválida");
    const proprias = lerProprias(); if (valor) proprias.add(id); else proprias.delete(id); gravarProprias(proprias);
    const noApp = marcaNoApp(doApp(id)?.arq, !!valor);
    refrescaChats?.();
    for (const c of [...convs.values()]) if (valor && c.sessao === id && c.estado === "parado") fechar(c);
    return { ok: true, arquivada: !!valor, noApp, doApp: !!doApp(id) };
  }
  function excluir(id) {
    if (!idOk(id)) throw new Error("conversa inválida");
    // o app do Claude não aceita comando de fora e guarda a lista na memória: apagar o que ele conhece o deixaria com uma conversa quebrada
    if (doApp(id)) throw new Error("Esta conversa também está no app do Claude, que não aceita comando de fora. Exclua por lá (menu da conversa). Aqui dá para Arquivar.");
    for (const c of [...convs.values()]) if (c.sessao === id) fechar(c);
    const g = achaSessaoGeral(id), app = null;
    let apagou = 0;
    // confere que cada alvo está mesmo dentro da pasta de sessões do Claude antes de apagar
    const dentro = (f) => path.resolve(f).toLowerCase().startsWith(path.resolve(claudeProjects).toLowerCase() + path.sep);
    if (g && dentro(g.jsonl)) { try { fs.unlinkSync(g.jsonl); apagou++; } catch (e) { throw new Error("Não consegui apagar a conversa: " + e.message); } }
    if (g && dentro(g.pasta)) { try { fs.rmSync(g.pasta, { recursive: true, force: true }); } catch {} }
    if (app && /local_[0-9a-f-]{36}\.json$/i.test(app)) { try { fs.unlinkSync(app); apagou++; } catch {} }
    const proprias = lerProprias(); if (proprias.delete(id)) gravarProprias(proprias);
    primeiraMsg.delete(id); refrescaChats?.();
    return { ok: true, apagou };
  }

  setInterval(() => {
    const agora = Date.now();
    for (const c of convs.values()) {
      if (c.proc && c.estado === "parado" && agora - c.ultimo > OCIOSO) { c.fechando = true; try { c.proc.kill(); } catch {} c.proc = null; setTimeout(() => { c.fechando = false; }, 500); }
      else if (!c.proc && agora - c.ultimo > 6 * 3600 * 1000) convs.delete(c.id);
    }
  }, 60 * 1000).unref();
  process.on("exit", () => { for (const c of convs.values()) { try { c.proc?.kill(); } catch {} } });

  // o chat tem como abrir o Claude neste PC? achou = tem o claude.exe; logado = a conta está entrada (claude auth status, rápido e sem custo)
  let _login = null;
  function login() {
    if (_login && Date.now() - _login.t < 5000) return _login.p;
    const p = new Promise((resolve) => {
      const exe = acharClaude();
      if (!exe) return resolve({ achou: false, logado: false, exe: null });
      let out = "", fim = false;
      const fecha = (r) => { if (!fim) { fim = true; resolve({ ...r, exe }); } };
      let cp; try { cp = spawn(exe, ["auth", "status"], { windowsHide: true, env: (() => { const e = { ...process.env }; delete e.CLAUDECODE; return e; })() }); } catch { return fecha({ achou: true, logado: null }); }
      const tm = setTimeout(() => { try { cp.kill(); } catch {} fecha({ achou: true, logado: null }); }, 10000);
      cp.stdout.on("data", (d) => { out += d.toString("utf8"); });
      cp.on("error", () => { clearTimeout(tm); fecha({ achou: true, logado: null }); });
      cp.on("close", () => { clearTimeout(tm); let j = null; try { j = JSON.parse(out); } catch {} fecha({ achou: true, logado: j ? !!j.loggedIn : false }); });
    });
    _login = { t: Date.now(), p };
    return p;
  }
  // ---------- entrar na conta (botão "Entrar na conta do Claude") ----------
  // Roda `claude auth login --claudeai`: ele abre o navegador sozinho; a pessoa entra na conta lá (a senha é digitada só no site da
  // Anthropic) e a página mostra um código, que ela cola na tela do EditClau; o código vai para o comando e a conta fica entrada.
  let _ent = { estado: "parado", url: null, erro: null, proc: null };
  const estadoEntrar = () => {
    const s = _ent;
    // código colado e o comando continua esperando: não aceitou
    if (s.estado === "confirmando" && s.codigoEm && Date.now() - s.codigoEm > 25000) { s.estado = "aguardando"; s.erro = "O Claude não aceitou o código. Confira se copiou inteiro e cole de novo (ou clique em abrir o navegador para pegar outro)."; }
    return { estado: s.estado, url: s.url, erro: s.erro };
  };
  function entrar() {
    if (_ent.proc) return estadoEntrar();
    const exe = acharClaude(); if (!exe) throw new Error("O Claude Code não foi encontrado neste computador.");
    const st = _ent = { estado: "aguardando", url: null, erro: null, proc: null, saida: "", codigoEm: 0 };
    const env = { ...process.env }; delete env.CLAUDECODE;
    const p = spawn(exe, ["auth", "login", "--claudeai"], { windowsHide: true, env }); st.proc = p;
    const le = (d) => { st.saida = (st.saida + d.toString("utf8")).slice(-4000); if (!st.url) { const m = /https:\/\/[^\s"']+/.exec(st.saida); if (m) st.url = m[0]; } };
    p.stdout.on("data", le); p.stderr.on("data", le); p.stdin.on("error", () => {});
    const tm = setTimeout(() => { try { p.kill(); } catch {} }, 5 * 60 * 1000);
    p.on("error", (e) => { clearTimeout(tm); if (st.estado !== "ok") { st.estado = "erro"; st.erro = "Não consegui abrir o login: " + e.message; } st.proc = null; });
    p.on("close", async (codigo) => {
      clearTimeout(tm); st.proc = null; _login = null;
      const r = await login();
      if (r.logado && codigo === 0) st.estado = "ok"; else if (st.estado !== "parado") { st.estado = "erro"; st.erro = "O login não foi concluído. Tente de novo."; }
    });
    return estadoEntrar();
  }
  function enviarCodigo(codigo) {
    codigo = String(codigo || "").trim();
    if (!/^[A-Za-z0-9_\-#.~%+/=]{8,500}$/.test(codigo)) throw new Error("Esse código não parece certo. Copie o código inteiro que a página do Claude mostrou.");
    if (!_ent.proc) throw new Error("O login não está aberto. Clique em Entrar de novo.");
    _ent.estado = "confirmando"; _ent.codigoEm = Date.now(); _ent.erro = null;
    _ent.proc.stdin.write(codigo + "\n");
    return estadoEntrar();
  }
  function cancelarEntrar() { const s = _ent; s.estado = "parado"; s.erro = null; try { s.proc?.kill(); } catch {} s.proc = null; }

  return { avisosDesde, ultima, descrever, midia: (cod) => midias.get(String(cod)) || null, abrir, achar, enviar, parar, responder, configurar, fechar, estado, sessoes, historico, login, comandos, entrar, enviarCodigo, arquivar, excluir, cancelarEntrar, estadoEntrar, conta, existe: () => !!acharClaude(), MODELOS, MODOS };
};
