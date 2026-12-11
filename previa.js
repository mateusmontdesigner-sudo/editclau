// EditClau - Criado por Mateus Silva, 2026
// Publica a prévia de um projeto no EditClau: renderiza pelo servidor (o mesmo do botão "Renderizar prévia"),
// substitui a prévia antiga e o reprodutor aberto no EditClau troca sozinho para a nova.
// Uso: node previa.js "<pasta do projeto>"     (sem argumento: a pasta atual)
const path = require("path");
const { spawn } = require("child_process");

const APP = __dirname;
const CONFIG = require(path.join(APP, "editclau.config.json"));
const BASE = `http://localhost:${CONFIG.port || 4000}`;
const dir = path.resolve(process.argv[2] || process.cwd()).replace(/[\\/]+$/, "");
const id = Buffer.from(dir).toString("base64url");
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(p, o = {}) {
  const r = await fetch(BASE + p, { method: o.method || "GET" });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(body.erro || r.statusText); e.status = r.status; e.body = body; throw e; }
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
  // gravação limpa (15/11/2026): avisa antes do render se algo fica por cima da filmagem fora do trecho do efeito
  try {
    const l = require("child_process").spawnSync(process.execPath, [path.join(APP, "limpeza.js"), dir], { encoding: "utf8", windowsHide: true });
    if (l.status === 1) console.log(String(l.stdout || "").trim() + "\n(A prévia sai assim mesmo, mas corrija antes de entregar.)\n");
  } catch {}
  await garantirServidor();
  await api(`/api/projects/${id}`).catch((e) => { throw new Error(`o EditClau não reconhece esta pasta como projeto (${dir}): ${e.message}`); });
  for (;;) {
    try { await api(`/api/projects/${id}/render`, { method: "POST" }); break; }
    catch (e) {
      if (e.status !== 409) throw e;
      console.log("Já há um render deste projeto rodando; esperando terminar…");
      await esperarJob();
    }
  }
  console.log("Renderizando a prévia…");
  const j = await esperarJob();
  if (j.state !== "ok") { console.error("Erro no render:\n" + (j.log || "").slice(-1500)); process.exit(1); }
  const p = await api(`/api/projects/${id}`);
  const v = p.videos.find((x) => x.rel === "renders/editclau/previa.mp4");
  console.log(`Prévia publicada no EditClau: ${path.join(dir, "renders", "editclau", "previa.mp4")}${v ? ` (${(v.size / 1e6).toFixed(1)} MB)` : ""}`);
})().catch((e) => { console.error("Falhou: " + e.message); process.exit(1); });
