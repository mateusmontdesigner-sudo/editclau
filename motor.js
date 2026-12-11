// EditClau - Criado por Mateus Silva, 2026
// Motor do agente (26/11/2026): quem faz o trabalho que o EditClau pede. Claude Code é o principal (app do Claude,
// links claude://, feito no server.js); o OpenCode é o secundário. Este módulo cuida só do OpenCode:
//  - acha a CLI (app de desktop do OpenCode, ~/.opencode/bin ou PATH);
//  - grava o pedido inteiro num arquivo e abre o OpenCode numa janela própria, na pasta do projeto, com uma mensagem
//    curta que manda ler esse arquivo (texto longo com aspas e quebras de linha não atravessa a linha de comando);
//  - passa modelo e regras por um arquivo de configuração do EditClau (OPENCODE_CONFIG, com --standalone), por cima da
//    configuração pessoal do OpenCode, que nunca é alterada;
//  - lê as sessões do OpenCode (opencode.db, só leitura) para a borda "editando" e a lista de sessões.
// Antivírus (regras/codigo.md): só cmd.exe (start, para abrir a janela do terminal) e a própria CLI do OpenCode.
const fs = require("fs"), path = require("path"), { spawn, execFile } = require("child_process");

const MODELO_PADRAO = "opencode/deepseek-v4.1-flash-free";
const IMAGEM_PADRAO = "opencode/nemotron-3.5-super-vl-free";

module.exports = function motorMod({ CONFIG, salvarConfig, APP, HOME }) {
  const PASTA = path.join(APP, ".opencode-editclau"), PEDIDOS = path.join(PASTA, "pedidos");
  const cfg = () => (CONFIG.opencode && typeof CONFIG.opencode === "object" ? CONFIG.opencode : {});
  const barra = (p) => String(p).replace(/\\/g, "/");

  function exe() {
    const c = cfg().exe; if (c && arquivo(c)) return c;
    const la = process.env.LOCALAPPDATA || path.join(HOME, "AppData", "Local");
    const cands = [path.join(la, "Programs", "ai.opencode.desktop", "resources", "opencode-cli.exe"), path.join(HOME, ".opencode", "bin", "opencode.exe")];
    for (const d of (process.env.PATH || "").split(path.delimiter)) if (d) cands.push(path.join(d, "opencode.exe"));
    return cands.find(arquivo) || null;
  }
  function arquivo(f) { try { return fs.statSync(f).isFile(); } catch { return false; } }

  const motor = () => (CONFIG.motor === "opencode" ? "opencode" : "claude");
  const modelo = (tarefa) => (tarefa === "imagem" ? cfg().modeloImagem || IMAGEM_PADRAO : cfg().modelo || MODELO_PADRAO);

  // modelos que o OpenCode oferece neste PC (opencode models), guardados por 10 min
  let cacheModelos = { t: 0, lista: [] };
  function modelos() {
    const e = exe(); if (!e) return Promise.resolve([]);
    if (Date.now() - cacheModelos.t < 600000 && cacheModelos.lista.length) return Promise.resolve(cacheModelos.lista);
    return new Promise((ok) => execFile(e, ["models"], { timeout: 60000, windowsHide: true, maxBuffer: 4 << 20 }, (err, out) => {
      const lista = String(out || "").split(/\r?\n/).map((s) => s.trim()).filter((s) => /^[\w.-]+\/[\w.:@#-]+$/.test(s));
      if (lista.length) cacheModelos = { t: Date.now(), lista };
      ok(lista);
    }));
  }

  function estado() {
    const e = exe();
    return { motor: motor(), opencode: { instalado: !!e, exe: e, modelo: modelo("codigo"), modeloImagem: modelo("imagem"), padrao: { modelo: MODELO_PADRAO, modeloImagem: IMAGEM_PADRAO } } };
  }
  function definir(b = {}) {
    if (b.motor === "claude" || b.motor === "opencode") CONFIG.motor = b.motor;
    const o = { ...cfg() };
    for (const k of ["modelo", "modeloImagem"]) if (typeof b[k] === "string") { const v = b[k].trim(); if (v && !/^[\w.-]+\/[\w.:@#-]+$/.test(v)) throw Object.assign(new Error(`modelo inválido: ${v}`), { code: 400 }); if (v) o[k] = v; else delete o[k]; }
    CONFIG.opencode = o; salvarConfig();
    return estado();
  }

  // arquivo de configuração do EditClau para o OpenCode: modelo + regras do projeto EditClau + regras do OpenCode.
  // O CLAUDE.md global (~/.claude/CLAUDE.md) o OpenCode já lê sozinho.
  function configPara(tarefa) {
    fs.mkdirSync(PASTA, { recursive: true });
    const f = path.join(PASTA, `${tarefa === "imagem" ? "imagem" : "codigo"}.json`);
    const instr = [path.join(APP, ".claude", "CLAUDE.md"), path.join(APP, "regras", "opencode.md")].filter(arquivo).map(barra);
    fs.writeFileSync(f, JSON.stringify({ model: modelo(tarefa), instructions: instr }, null, 2), "utf8");
    return f;
  }

  // "/banco-visual EditClau Design: …" é comando do Claude Code; no OpenCode vira "leia a skill" com o caminho
  function adaptar(prompt) {
    return String(prompt || "").replace(/^\/([\w-]+)\s+/, (_, s) => `Antes de tudo, leia a skill ${s}: ${barra(path.join(HOME, ".claude", "skills", s, "SKILL.md"))}.\n`);
  }
  function gravarPedido(prompt) {
    fs.mkdirSync(PEDIDOS, { recursive: true });
    try { // guarda só os 30 últimos
      const nomes = fs.readdirSync(PEDIDOS).filter((n) => n.endsWith(".md")).sort();
      for (const n of nomes.slice(0, Math.max(0, nomes.length - 29))) fs.rmSync(path.join(PEDIDOS, n), { force: true });
    } catch {}
    const f = path.join(PEDIDOS, `${new Date().toISOString().replace(/[:.]/g, "-")}.md`);
    fs.writeFileSync(f, adaptar(prompt), "utf8");
    return f;
  }

  // abre o OpenCode numa janela própria, na pasta. Com pedido: sessão nova que já envia a mensagem. Sem pedido:
  // continua a última sessão do OpenCode naquela pasta.
  function abrir(dir, prompt, tarefa = "codigo") {
    const e = exe(); if (!e) return false;
    const limpo = (s) => String(s).replace(/["%\r\n]/g, " ");
    let args = "--continue";
    if (prompt && String(prompt).trim()) {
      const f = gravarPedido(prompt);
      args = `--prompt "${limpo(`Pedido do EditClau: leia o arquivo ${f} inteiro e siga o que ele pede, com as regras da equipe (CLAUDE.md e regras/ do EditClau). Responda em português do Brasil.`)}"`;
    }
    const linha = `"start "EditClau - OpenCode" /d "${limpo(dir)}" "${limpo(e)}" "${limpo(dir)}" --standalone ${args}"`;
    const p = spawn("cmd.exe", ["/d", "/s", "/c", linha], { windowsVerbatimArguments: true, windowsHide: true, detached: true, stdio: "ignore", env: { ...process.env, OPENCODE_CONFIG: configPara(tarefa) } });
    p.on("error", () => {}); p.unref();
    return true;
  }

  // ---- sessões do OpenCode (opencode.db em ~/.local/share/opencode; só leitura) ----
  const DB = path.join(HOME, ".local", "share", "opencode", "opencode.db");
  let sqlite = null; try { sqlite = require("node:sqlite"); } catch {}
  const norm = (p) => barra(p).replace(/\/+$/, "").toLowerCase();
  let cacheSes = { t: 0, lista: [] };
  function sessoes() {
    if (!sqlite || !arquivo(DB)) return [];
    if (Date.now() - cacheSes.t < 4000) return cacheSes.lista;
    let db;
    try {
      db = new sqlite.DatabaseSync(DB, { readOnly: true });
      const lista = db.prepare("select id, directory, title, time_created, time_updated, time_busy, time_idle from session_v2 where parent_id is null and time_archived is null order by time_updated desc limit 300").all()
        .map((s) => ({ id: s.id, dir: s.directory, title: s.title || "Sessão do OpenCode", created: s.time_created, updated: s.time_updated, busy: s.time_busy || 0, idle: s.time_idle || 0 }));
      cacheSes = { t: Date.now(), lista };
    } catch { /* banco ocupado ou formato novo: fica a última leitura */ }
    finally { try { db?.close(); } catch {} }
    return cacheSes.lista;
  }
  // o OpenCode pode gravar a pasta com o nome curto do Windows (ex.: NOME~1): compara pelo caminho real
  const reais = new Map();
  const real = (p) => { if (!reais.has(p)) { let r; try { r = norm(fs.realpathSync.native(p)); } catch { r = norm(p); } reais.set(p, r); } return reais.get(p); };
  function sessoesDe(dir) {
    const alvo = real(dir);
    return sessoes().filter((s) => real(s.dir) === alvo);
  }
  // editando agora: ocupada (time_busy depois do time_idle) ou mexida há menos de 90 s
  function ativo(dir) {
    const s = sessoesDe(dir)[0]; if (!s) return { ativo: false, ha: null, titulo: null };
    const ocupada = s.busy && s.busy >= s.idle, ha = Date.now() - s.updated;
    return { ativo: !!ocupada || ha < 90000, ha, titulo: s.title, motor: "opencode" };
  }

  return { exe, motor, estado, definir, modelos, abrir, sessoesDe, ativo };
};
