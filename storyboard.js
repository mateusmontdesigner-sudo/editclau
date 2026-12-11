// EditClau - Criado por Mateus Silva, 2026
// Gera o storyboard de um projeto HyperFrames: PNGs leves (1 fps, qualidade "draft") num grid que o editor
// aprova ANTES de renderizar a prévia. Enquanto o storyboard não for aprovado, o botão "Renderizar prévia"
// fica travado — essa é a regra do fluxo (storyboard obrigatório).
// Uso: node storyboard.js "<pasta do projeto>"   (sem argumento: a pasta atual)
const path = require("path");
const { spawn } = require("child_process");

const APP = __dirname;
const CONFIG = require(path.join(APP, "editclau.config.json"));
const BASE = `http://localhost:${CONFIG.port || 4000}`;
const dir = path.resolve(process.argv[2] || process.cwd()).replace(/[\\/]+$/, "");
const id = Buffer.from(dir).toString("base64url");
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(p, o = {}) {
  const r = await fetch(BASE + p, { method: o.method || "GET", headers: o.body ? { "content-type": "application/json" } : undefined, body: o.body ? JSON.stringify(o.body) : undefined });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(body.erro || r.statusText); e.status = r.status; throw e; }
  return body;
}

async function servidorNoAr() {
  try { await api("/api/banco"); return true; } catch { return false; }
}

async function garantirServidor() {
  if (await servidorNoAr()) return;
  spawn("wscript.exe", [path.join(APP, "EditClau.vbs"), "/servidor"], { detached: true, windowsHide: true }).unref();
  for (let i = 0; i < 40; i++) { await espera(250); if (await servidorNoAr()) return; }
  throw new Error("o servidor do EditClau não respondeu");
}

async function esperarJob() {
  let ultima = "";
  for (;;) {
    const j = await api(`/api/projects/${id}/job`);
    const linha = (j.log || "").trim().split(/\r?\n/).filter(Boolean).slice(-1)[0] || "";
    if (linha && linha !== ultima && !/@hf-progress/.test(linha)) { console.log(linha.slice(0, 160)); ultima = linha; }
    if (j.state !== "rodando") return j;
    await espera(2000);
  }
}

(async () => {
  await garantirServidor();
  await api(`/api/projects/${id}`).catch((e) => { throw new Error(`o EditClau não reconhece esta pasta como projeto (${dir}): ${e.message}`); });
  for (;;) {
    try { await api(`/api/projects/${id}/storyboard`, { method: "POST" }); break; }
    catch (e) { if (e.status !== 409) throw e; console.log("Já há um trabalho rodando neste projeto; esperando terminar…"); await esperarJob(); }
  }
  console.log("Gerando o storyboard (1 quadro por segundo)…");
  const j = await esperarJob();
  if (j.state !== "ok") { console.error("Erro ao gerar o storyboard:\n" + (j.log || "").slice(-1500)); process.exit(1); }
  const sb = await api(`/api/projects/${id}/storyboard`);
  const r = sb.rodadas?.[sb.rodadas.length - 1];
  console.log(`Storyboard pronto: ${r?.quadros?.length || 0} quadro(s) · rodada ${r?.id?.toUpperCase() || "?"}`);
  console.log(`Abra no EditClau: ${BASE}/#/sb/${id}`);
})().catch((e) => { console.error("Falhou: " + e.message); process.exit(1); });
