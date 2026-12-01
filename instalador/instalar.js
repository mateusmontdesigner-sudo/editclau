// Instalador do EditClau (15/11/2026). Roda pelo "Instalar EditClau.cmd" do kit gerado em Configuração → Gerar instalador.
// Só Node, sem dependências, e sem chamar programas do sistema (antivírus): copia o programa que vem no kit
// para a pasta de destino, prepara a configuração e marca a instalação como pendente. O resto (banco visual, regras,
// perfil do editor, pastas e opcionais) é feito pelo assistente "Bem-vindo" que o EditClau abre no navegador.
// Uso: node instalar.js "<pasta do kit>" "<pasta de destino>"
const fs = require("fs");
const path = require("path");
const os = require("os");

const KIT = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const DEST = path.resolve(process.argv[3] || path.join(os.homedir(), "Documents", "EditClau"));
const LOCAIS = new Set(["editclau.config.json", "banco-audio.json", "banco-encerramentos.json", "banco-marcas.json", "receitas.json", "editclau.log", "editclau-erros.log", "editclau-vigia.log", "atualizacoes.json", "atualizacoes-locais.json", "package-lock.json"]);
const falhar = (msg) => { console.error("\n  Não deu para instalar: " + msg + "\n"); process.exit(1); };
const dentro = (f, base) => { const r = path.relative(base, f); return !!r && !r.startsWith("..") && !path.isAbsolute(r); };

// 1) o programa limpo que veio no kit
const nomePacote = fs.readdirSync(KIT).find((f) => /^pacote-equipe.*\.json$/i.test(f)) || fs.readdirSync(KIT).find((f) => /^editclau-equipe.*\.json$/i.test(f));
if (!nomePacote) falhar("o arquivo pacote-equipe.json não está na pasta do instalador. Gere o instalador de novo no EditClau.");
const arqPacote = path.join(KIT, nomePacote);
let d;
try { d = JSON.parse(fs.readFileSync(arqPacote, "utf8")); } catch (e) { falhar("o pacote está corrompido (" + e.message + ")."); }
if (d?.tipo !== "editclau-config" || !d.codigo?.arquivos) falhar("o pacote não traz o programa do EditClau.");

// 2) programa: grava os arquivos (numa atualização, guarda os que mudam em backups/)
const novo = !fs.existsSync(path.join(DEST, "server.js"));
const z = (n) => String(n).padStart(2, "0"), t = new Date();
const carimbo = `${t.getFullYear()}${z(t.getMonth() + 1)}${z(t.getDate())}-${z(t.getHours())}${z(t.getMinutes())}${z(t.getSeconds())}`;
const bak = path.join(DEST, "backups", "app-instalador-" + carimbo);
let gravados = 0, guardados = 0;
for (const [rel, b64] of Object.entries(d.codigo.arquivos)) {
  if (LOCAIS.has(rel.toLowerCase())) continue;
  const f = path.resolve(DEST, rel);
  if (!dentro(f, DEST)) continue;
  const buf = Buffer.from(b64, "base64");
  if (fs.existsSync(f)) {
    if (fs.readFileSync(f).equals(buf)) continue;
    const b = path.join(bak, rel); fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(f, b); guardados++;
  }
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf); gravados++;
}

// 3) configuração deste PC: nova a partir do modelo, ou a que já existe (nada dela se perde)
const arqCfg = path.join(DEST, "editclau.config.json");
let cfg;
if (fs.existsSync(arqCfg)) {
  try { cfg = JSON.parse(fs.readFileSync(arqCfg, "utf8").replace(/^﻿/, "")); } catch { falhar("a configuração atual (editclau.config.json) está ilegível; arrume ou apague o arquivo e rode de novo."); }
} else {
  try { cfg = JSON.parse(fs.readFileSync(path.join(DEST, "editclau.config.exemplo.json"), "utf8")); } catch { cfg = { port: 4000, ignore: ["node_modules", "renders", "assets", "compositions"], maxDepth: 9 }; }
  cfg.roots = []; cfg.audioRoots = []; cfg.names = {}; cfg.avulsos = []; cfg.ocultos = []; cfg.dispensadas = []; cfg.extraVideos = {};
  cfg.banco = path.join(os.homedir(), ".claude", "skills", "banco-visual").split(path.sep).join("/");
  cfg.editor = { nome: "", skill: "" };
}
cfg.instalacao = { pendente: true, novo, pacote: arqPacote, em: t.toISOString(), versao: d.codigo.alteradoEm || null };
fs.writeFileSync(arqCfg, JSON.stringify(cfg, null, 2), "utf8");

console.log(`        ${novo ? "Instalado" : "Atualizado"} em ${DEST} (${gravados} arquivo(s)${guardados ? `, ${guardados} antigo(s) guardado(s) em backups` : ""}).`);
