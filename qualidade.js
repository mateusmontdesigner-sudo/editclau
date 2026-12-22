// EditClau - Criado por Mateus Silva, 2026
// Qualidade da montagem (editor-base/qualidade.md): mede o que dá para medir, em vez de só "olhar".
// - Texto, medido com a composição rodando (sem render): tempo de cada bloco na tela, caracteres por segundo, linhas por bloco,
//   palavrinha sozinha na linha, margem lateral de 100 px e, em 9:16, as áreas seguras de rede social (y entre 250 e 1580).
//   Abre a composição pelo próprio EditClau (/aovivo/<id>/composition/index.html, com o runtime do HyperFrames), no Chrome do
//   HyperFrames, e pula o vídeo de passo em passo com window.__player.renderSeek(t).
// - Contraste (WCAG) e texto vazando de contêiner: "hyperframes check" (pule com --rapido).
// - Áudio: renders/editclau/audio.json, se estiver em dia com a prévia (não renderiza nada).
// - Tela preta e quadro travado: ffmpeg (blackdetect/freezedetect) na prévia renderizada, se houver.
// - Gravação limpa: limpeza.js.
//
// Uso:  node qualidade.js "<pasta do projeto>" [--rapido] [--json] [--passo=0.1]
// Sai com código 1 se houver erro. Elemento de propósito passa com data-qualidade="ok: motivo" nele ou num pai.
// Só Node, cmd.exe com npx e o Chrome do HyperFrames (regra do antivírus em regras/codigo.md).
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const http = require("http");
const { spawnSync } = require("child_process");

const dir = path.resolve(process.argv[2] || process.cwd()).replace(/[\\/]+$/, "");
if (process.env.CODEX_SANDBOX_NETWORK_DISABLED === "1" || /[\\/]Packages[\\/][^\\/]+[\\/]AC([\\/]|$)/i.test(process.env.LOCALAPPDATA || "")) { // IA em caixa isolada: igual ao quadros.js
  console.log("A medição de qualidade não abre dentro da sua proteção, e isso é esperado: não tente de novo nem peça para desligar a proteção. Diga ao editor que ficou sem medir."); process.exit(3);
}
const comoJson = process.argv.includes("--json");
const rapido = process.argv.includes("--rapido");
const PASSO = Math.max(0.05, Number((process.argv.find((a) => a.startsWith("--passo=")) || "").split("=")[1]) || 0.1);
const PORTA = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, "editclau.config.json"), "utf8")).port || 4000; } catch { return 4000; } })();

// limites (editor-base: texto.md, layout.md, audio.md)
const L = { blocoMin: 2.0, cpsMax: 17, linhasMax: 2, margem: 100, seguroTopo: 250, seguroBase: 1580, lufsAlvo: -14, lufsTol: 1.5, picoMax: -1 };
// limites do gosto do editor (opcional): qualidade-limites.json na skill pessoal dele, ex. {"linhasMax": 3, "blocoMin": 2.5}.
// O gosto do editor vence a base (editor-base/SKILL.md). Só números conhecidos entram.
const limitesPessoais = (() => {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "editclau.config.json"), "utf8"));
    const sk = cfg.editor?.skill; if (!sk) return null;
    const j = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".claude", "skills", sk, "qualidade-limites.json"), "utf8"));
    const usados = {}; for (const k of Object.keys(L)) if (typeof j[k] === "number") { L[k] = j[k]; usados[k] = j[k]; }
    return Object.keys(usados).length ? { skill: sk, ...usados } : null;
  } catch { return null; }
})();

const itens = []; // { sev: "erro"|"aviso"|"info", area, msg, t? }
const add = (sev, area, msg, t) => itens.push({ sev, area, msg, ...(t != null ? { t: +(+t).toFixed(2) } : {}) });
const naoMedido = [];
const mmss = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
let medidoTexto = null, medidoHF = null, medidoAudio = null, medidoImagem = null;

// ---------- ferramentas do HyperFrames já baixadas pelo npx (puppeteer-core e o Chrome dele)
function acharPuppeteer() {
  const cache = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "npm-cache", "_npx");
  let melhor = null;
  const maior = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  try {
    for (const h of fs.readdirSync(cache)) {
      const nm = path.join(cache, h, "node_modules");
      try {
        const v = JSON.parse(fs.readFileSync(path.join(nm, "hyperframes", "package.json"), "utf8")).version;
        if (fs.existsSync(path.join(nm, "puppeteer-core", "package.json")) && (!melhor || maior(v, melhor.v))) melhor = { v, nm };
      } catch {}
    }
  } catch {}
  return melhor ? require(path.join(melhor.nm, "puppeteer-core")) : null;
}
function acharChrome() {
  const raiz = path.join(os.homedir(), ".cache", "hyperframes", "chrome"), achados = [];
  const andar = (d, n) => { if (n > 5) return; let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of es) { const f = path.join(d, e.name); if (e.isDirectory()) andar(f, n + 1); else if (/^chrome(-headless-shell)?\.exe$/i.test(e.name)) achados.push(f); } };
  andar(raiz, 0);
  achados.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return achados[0] || null;
}
const servidorNo = () => new Promise((ok) => { const r = http.get({ host: "127.0.0.1", port: PORTA, path: "/api/banco", timeout: 3000 }, (res) => { res.resume(); ok(res.statusCode < 500); }); r.on("error", () => ok(false)); r.on("timeout", () => { r.destroy(); ok(false); }); });

// ---------- 1) texto medido com a composição rodando
async function medirTexto() {
  const pup = acharPuppeteer(), chrome = acharChrome();
  if (!pup || !chrome) { naoMedido.push("texto (tempo, linhas, margens): não achei o Chrome do HyperFrames; rode um render ou snapshot uma vez"); return; }
  if (!(await servidorNo())) { naoMedido.push(`texto (tempo, linhas, margens): o servidor do EditClau não respondeu em localhost:${PORTA}`); return; }
  const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  const raiz = (html.match(/<[a-z]+\b[^>]*data-composition-id[^>]*>/) || [""])[0];
  const W = +(raiz.match(/data-width="(\d+)"/) || [0, 1080])[1], H = +(raiz.match(/data-height="(\d+)"/) || [0, 1920])[1];
  const id = Buffer.from(dir).toString("base64url");
  const navegador = await pup.launch({ executablePath: chrome, headless: true, args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required", "--disable-gpu"], defaultViewport: { width: W, height: H } });
  try {
    const pag = await navegador.newPage();
    await pag.goto(`http://127.0.0.1:${PORTA}/aovivo/${id}/composition/index.html`, { waitUntil: "load", timeout: 60000 });
    await pag.waitForFunction(() => window.__player && typeof window.__player.renderSeek === "function", { timeout: 30000 });
    await new Promise((r) => setTimeout(r, 800));
    let dur = await pag.evaluate(() => Number(window.__player.getDuration?.()) || 0);
    if (!dur) { const m = raiz.match(/data-duration="([\d.]+)"/); dur = m ? +m[1] : 0; }
    // marca uma vez cada folha de texto e o bloco dela (o pai mais próximo com 2+ folhas de texto, ex.: a legenda inteira)
    await pag.evaluate(() => {
      const folhas = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) { const p = n.parentElement; if (p && n.nodeValue.trim() && !/^(SCRIPT|STYLE|TITLE|NOSCRIPT)$/.test(p.tagName)) folhas.push(n); }
      const conta = new Map();
      for (const n of folhas) for (let e = n.parentElement; e && e !== document.body; e = e.parentElement) conta.set(e, (conta.get(e) || 0) + 1);
      const nome = (el) => (el.id ? "#" + el.id : el.tagName.toLowerCase() + (el.classList[0] ? "." + el.classList[0] : ""));
      // bloco = o clipe com tempo próprio mais próximo (data-start, fora a raiz da composição), que é como o HyperFrames monta
      // cada legenda/título; sem clipe, o pai mais próximo com 2+ folhas de texto
      const ehClipe = (e) => e.hasAttribute("data-start") && !e.hasAttribute("data-composition-id");
      const textoDe = (el) => folhas.filter((x) => el.contains(x)).map((x) => x.nodeValue.trim()).join(" ").replace(/\s+/g, " ").trim();
      window.__ecQ = folhas.map((n, i) => {
        let bloco = null;
        for (let e = n.parentElement; e && e !== document.body; e = e.parentElement) if (ehClipe(e)) { bloco = e; break; }
        if (!bloco) { bloco = n.parentElement; for (let e = n.parentElement; e && e !== document.body; e = e.parentElement) if ((conta.get(e) || 0) >= 2) { bloco = e; break; } }
        if (!bloco.__ecB) { bloco.__ecB = "b" + i; bloco.__ecT = textoDe(bloco); }
        let lib = null; for (let e = n.parentElement; e && e.getAttribute; e = e.parentElement) { const v = e.getAttribute("data-qualidade"); if (v && /^ok/i.test(v)) { lib = v; break; } }
        return { n, i, bloco: bloco.__ecB, blocoNome: nome(bloco), blocoTexto: bloco.__ecT, lib };
      });
    });
    const amostras = [];
    for (let t = 0; t <= dur + 1e-6; t += PASSO) {
      const tt = Math.min(+t.toFixed(3), Math.max(0, dur - 0.001));
      const vis = await pag.evaluate(async (tt) => {
        window.__player.renderSeek(tt);
        await new Promise((r) => requestAnimationFrame(() => r()));
        const W = innerWidth, H = innerHeight, out = [];
        for (const f of window.__ecQ) {
          const p = f.n.parentElement; if (!p || !p.isConnected) continue;
          let op = 1, oculto = false;
          for (let e = p; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") { oculto = true; break; } op *= Number(cs.opacity); if (op < 0.05) { oculto = true; break; } }
          if (oculto) continue;
          const r = document.createRange(); r.selectNodeContents(f.n);
          const rects = [...r.getClientRects()].filter((q) => q.width > 1 && q.height > 1);
          if (!rects.length) continue;
          const x0 = Math.min(...rects.map((q) => q.left)), y0 = Math.min(...rects.map((q) => q.top)), x1 = Math.max(...rects.map((q) => q.right)), y1 = Math.max(...rects.map((q) => q.bottom));
          if (x1 <= 0 || y1 <= 0 || x0 >= W || y0 >= H) continue; // fora da tela (entrando/saindo)
          out.push({ i: f.i, op: +op.toFixed(2), x0, y0, x1, y1, tops: rects.map((q) => Math.round(q.top + q.height / 2)), fs: parseFloat(getComputedStyle(p).fontSize) || 0 });
        }
        return out;
      }, tt);
      amostras.push({ t: tt, vis });
    }
    const meta = await pag.evaluate(() => window.__ecQ.map(({ i, bloco, blocoNome, blocoTexto, lib, n }) => ({ i, bloco, blocoNome, blocoTexto, lib, texto: n.nodeValue.replace(/\s+/g, " ").trim() })));
    avaliarTexto(meta, amostras, { W, H, vertical: H / W > 1.6, dur });
  } finally { await navegador.close().catch(() => {}); }
}

function avaliarTexto(meta, amostras, { W, vertical, dur }) {
  const porI = new Map(meta.map((m) => [m.i, m]));
  const porBlocoMeta = new Map(); for (const m of meta) if (!porBlocoMeta.has(m.bloco)) porBlocoMeta.set(m.bloco, m);
  // intervalos visíveis por bloco (tolerância de um passo e meio para não quebrar no tremido da animação)
  const blocos = new Map();
  for (const a of amostras) {
    const vistos = new Set(a.vis.filter((v) => v.op >= 0.3).map((v) => porI.get(v.i).bloco));
    for (const b of vistos) {
      const m = porBlocoMeta.get(b);
      let reg = blocos.get(b); if (!reg) blocos.set(b, (reg = { texto: m.blocoTexto, lib: m.lib, trechos: [] }));
      const u = reg.trechos[reg.trechos.length - 1];
      if (u && a.t - u.fim <= PASSO * 1.6) u.fim = a.t; else reg.trechos.push({ ini: a.t, fim: a.t });
    }
  }
  const avisados = new Set();
  const uma = (chave, sev, area, msg, t) => { if (avisados.has(chave)) return; avisados.add(chave); add(sev, area, msg, t); };
  let nBlocos = 0;
  for (const [b, reg] of blocos) {
    if (reg.lib) continue;
    for (const tr of reg.trechos) {
      const d = tr.fim - tr.ini + PASSO;
      if (d < PASSO * 2.5) continue; // relance de transição
      nBlocos++;
      const chars = reg.texto.length, cps = chars / d, fimDoFilme = tr.fim >= dur - PASSO * 2;
      if (d < L.blocoMin && !fimDoFilme) uma(`dur-${b}-${tr.ini}`, "aviso", "tempo de leitura", `"${reg.texto.slice(0, 60)}" fica ${d.toFixed(1)} s na tela (${mmss(tr.ini)}): o bloco pede 2–3 s.`, tr.ini);
      if (fimDoFilme && d < L.blocoMin) uma(`dur-${b}-${tr.ini}`, "aviso", "tempo de leitura", `a última fala "${reg.texto.slice(0, 60)}" fica só ${d.toFixed(1)} s antes do fim do vídeo (${mmss(tr.ini)}).`, tr.ini);
      if (cps > L.cpsMax && chars > 12) uma(`cps-${b}-${tr.ini}`, "aviso", "velocidade de leitura", `"${reg.texto.slice(0, 60)}" pede ${cps.toFixed(0)} caracteres/s (${chars} em ${d.toFixed(1)} s, ${mmss(tr.ini)}): o limite é ~${L.cpsMax}.`, tr.ini);
    }
  }
  // quantas folhas cada bloco tem: linhas e palavrinha sozinha só contam com o bloco inteiro na tela (na entrada palavra por
  // palavra, a primeira palavra fica sozinha por um instante e isso não é erro)
  const folhasDoBloco = new Map(); for (const m of meta) folhasDoBloco.set(m.bloco, (folhasDoBloco.get(m.bloco) || 0) + 1);
  // por amostra: margens, áreas seguras, linhas, palavrinha sozinha (só texto já assentado: opacidade ≥ 0,9)
  for (const a of amostras) {
    const porBloco = new Map();
    for (const v of a.vis) {
      const m = porI.get(v.i); if (m.lib || v.op < 0.9) continue;
      if (!porBloco.has(m.bloco)) porBloco.set(m.bloco, []);
      porBloco.get(m.bloco).push({ ...v, m });
      if (v.x0 < L.margem - 2 || v.x1 > W - L.margem + 2) uma(`mg-${m.bloco}`, "erro", "margem", `"${m.blocoTexto.slice(0, 50)}" passa da margem (${Math.round(v.x0)}–${Math.round(v.x1)} px de ${W}; ${mmss(a.t)}): a margem lateral é de ${L.margem} px.`, a.t);
      if (vertical && (v.y0 < L.seguroTopo || v.y1 > L.seguroBase)) uma(`sz-${m.bloco}`, "aviso", "área segura", `"${m.blocoTexto.slice(0, 50)}" está em y ${Math.round(v.y0)}–${Math.round(v.y1)} (${mmss(a.t)}): em rede social, a interface cobre acima de ${L.seguroTopo} e abaixo de ${L.seguroBase}. Ignore se o vídeo não vai para Reels/TikTok/Shorts.`, a.t);
    }
    for (const [b, vs] of porBloco) {
      if (vs.length < folhasDoBloco.get(b)) continue; // bloco ainda entrando ou saindo
      const fsMed = vs.reduce((s, v) => s + v.fs, 0) / vs.length || 40;
      const linhas = [];
      for (const v of vs) for (const top of v.tops) { let l = linhas.find((x) => Math.abs(x.y - top) < fsMed * 0.5); if (!l) linhas.push((l = { y: top, folhas: new Set() })); l.folhas.add(v.m); }
      if (linhas.length > L.linhasMax) uma(`ln-${b}`, "aviso", "linhas", `"${vs[0].m.blocoTexto.slice(0, 50)}" ocupa ${linhas.length} linhas (${mmss(a.t)}): o máximo é ${L.linhasMax}.`, a.t);
      if (linhas.length >= 2) {
        linhas.sort((x, y) => x.y - y.y);
        const palavras = [...linhas[linhas.length - 1].folhas].map((f) => f.texto).join(" ").trim().split(/\s+/);
        const letras = palavras[0].replace(/[^\p{L}]/gu, "").length;
        if (palavras.length === 1 && letras >= 1 && letras <= 3) uma(`orf-${b}`, "aviso", "palavrinha sozinha", `"${palavras[0]}" ficou sozinha na última linha de "${vs[0].m.blocoTexto.slice(0, 50)}" (${mmss(a.t)}).`, a.t);
      }
    }
  }
  if (!nBlocos) naoMedido.push("texto: nenhum bloco de texto visível foi encontrado na composição");
  medidoTexto = { blocos: nBlocos, amostras: amostras.length, passo: PASSO };
}

// ---------- 2) contraste e texto vazando: hyperframes check
function checkHF() {
  if (rapido) { naoMedido.push("contraste e texto vazando: pulado (--rapido)"); return; }
  const r = spawnSync("cmd.exe", ["/d", "/s", "/c", "npx", "hyperframes", "check", ".", "--json"], { cwd: dir, windowsHide: true, encoding: "utf8", maxBuffer: 1 << 28, timeout: 600000 });
  let j = null; try { const s = String(r.stdout || ""); j = JSON.parse(s.slice(s.indexOf("{"))); } catch {}
  if (!j) {
    let barrado = false; try { const fer = require("./ferramentas"); barrado = fer.hyperframesBarrado() && fer.AVISO_HF; } catch {} // 21/12/2026
    naoMedido.push("contraste e texto vazando: " + (barrado || "o hyperframes check não respondeu" + (r.error ? ` (${r.error.message})` : ""))); return;
  }
  for (const f of j.contrast?.findings || []) add(f.severity === "error" ? "erro" : "aviso", "contraste", `${f.text ? `"${String(f.text).slice(0, 50)}" ` : ""}${f.message || "contraste abaixo do WCAG"}${f.selector ? ` (${f.selector})` : ""}`, f.time);
  for (const f of j.layout?.findings || []) if (f.severity !== "info") add(f.severity === "error" ? "erro" : "aviso", "texto vazando", `${f.selector || "elemento"}: ${f.message || f.code}`, f.time);
  const info = (j.layout?.findings || []).filter((f) => f.severity === "info").length;
  if (info) add("info", "texto vazando", `${info} elemento(s) passam do contêiner que recorta (informativo do HyperFrames; costuma ser imagem de propósito).`);
  for (const f of j.runtime?.findings || []) if (f.severity === "error") add("erro", "composição", f.message || f.code, f.time);
  medidoHF = { contraste: j.contrast?.checked ?? null, aprovados: j.contrast?.passed ?? null };
}

// ---------- 3) áudio: audio.json em dia com a prévia
function audio() {
  const previa = path.join(dir, "renders", "editclau", "previa.mp4"), aj = path.join(dir, "renders", "editclau", "audio.json");
  let a = null; try { a = JSON.parse(fs.readFileSync(aj, "utf8")); } catch {}
  if (!a || !fs.existsSync(previa)) { naoMedido.push("áudio: sem prévia medida (renderize a prévia ou rode audiocheck.js quando a nota for de som)"); return; }
  const mPrevia = fs.statSync(previa).mtimeMs;
  if (Math.round(mPrevia) !== a.mtime) { naoMedido.push("áudio: a medição é de uma prévia antiga"); return; }
  let mHtml = 0; try { mHtml = fs.statSync(path.join(dir, "index.html")).mtimeMs; } catch {}
  const velho = mHtml > mPrevia + 2000, sufixo = velho ? " (medido na última prévia; o projeto mudou depois)" : "";
  if (a.semAudio) { add("aviso", "áudio", "a prévia não tem áudio" + sufixo + "."); return; }
  if (a.lufs != null && Math.abs(a.lufs - L.lufsAlvo) > L.lufsTol) add("aviso", "áudio", `volume geral em ${a.lufs.toFixed(1)} LUFS: o alvo para rede social é ${L.lufsAlvo} (±${L.lufsTol})${sufixo}.`);
  if (a.pico != null && a.pico > L.picoMax) add("erro", "áudio", `pico em ${a.pico.toFixed(1)} dBFS: acima de ${L.picoMax} distorce${sufixo}.`);
  for (const av of a.avisos || []) if (/trilha alta/i.test(av.texto)) add("aviso", "áudio", av.texto + sufixo, av.ini);
  medidoAudio = { lufs: a.lufs, pico: a.pico, velho };
}

// ---------- 3b) imagem da prévia: tela preta e quadro travado (26/11/2026, ideia do "check" do raea)
// Uma passada do ffmpeg na prévia reduzida (10 quadros/s, 320 px): blackdetect (≥ 0,3 s quase preto) e freezedetect (≥ 2 s
// sem mudar). Tela preta no começo ou no fim (até 0,6 s) é fade e não conta. Quadro parado pode ser de propósito (cartão,
// foto, fim com logo), por isso é aviso, nunca erro. Sem prévia, fica em "não medido".
function imagem() {
  const previa = path.join(dir, "renders", "editclau", "previa.mp4");
  if (!fs.existsSync(previa)) { naoMedido.push("tela preta e quadro travado: sem prévia renderizada (renderize a prévia para medir)"); return; }
  let mHtml = 0; try { mHtml = fs.statSync(path.join(dir, "index.html")).mtimeMs; } catch {}
  const sufixo = mHtml > fs.statSync(previa).mtimeMs + 2000 ? " (medido na última prévia; o projeto mudou depois)" : "";
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", previa, "-an", "-vf", "fps=10,scale=320:-2,blackdetect=d=0.3:pic_th=0.98:pix_th=0.06,freezedetect=n=-55dB:d=2", "-f", "null", "-"], { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 26, timeout: 600000 });
  const log = String(r.stderr || "");
  if (r.error || (r.status !== 0 && !/blackdetect|freezedetect|Output #0/.test(log))) { naoMedido.push("tela preta e quadro travado: o ffmpeg não conseguiu ler a prévia"); return; }
  const durM = log.match(/Duration:\s*(\d+):(\d+):([\d.]+)/), dur = durM ? +durM[1] * 3600 + +durM[2] * 60 + +durM[3] : 0;
  let pretos = 0, parados = 0; const faixasPretas = [];
  for (const m of log.matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)/g)) {
    const ini = +m[1], fim = +m[2], d = +m[3];
    if ((ini <= 0.05 && fim <= 0.6) || (dur && ini >= dur - 0.6)) continue; // fade de entrada ou de saída
    faixasPretas.push([ini, fim]); pretos++; add("erro", "tela preta", `tela preta de ${d.toFixed(1)} s em ${mmss(ini)}–${mmss(fim)}${sufixo}: tela preta sem necessidade é proibida (regra da equipe).`, ini);
  }
  const ini = [...log.matchAll(/freeze_start:\s*([\d.]+)/g)].map((m) => +m[1]), fims = [...log.matchAll(/freeze_end:\s*([\d.]+)/g)].map((m) => +m[1]);
  ini.forEach((a, k) => {
    const b = fims[k] ?? dur, d = b - a;
    if (d < 2) return;
    if (faixasPretas.some(([p, q]) => Math.min(b, q) - Math.max(a, p) > d * 0.5)) return; // é a própria tela preta (já acusada)
    parados++; add("aviso", "quadro travado", `a imagem fica parada por ${d.toFixed(1)} s em ${mmss(a)}–${mmss(b)}${sufixo}: confira se é de propósito (cartão, foto, logo final) ou se o vídeo travou.`, a);
  });
  medidoImagem = { pretos, parados, velho: !!sufixo };
}

// ---------- 4) gravação limpa
function limpeza() {
  const r = spawnSync(process.execPath, [path.join(__dirname, "limpeza.js"), dir, "--json"], { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 26 });
  let j = null; try { j = JSON.parse(r.stdout); } catch {}
  if (!j) { naoMedido.push("gravação limpa: o limpeza.js não respondeu"); return; }
  for (const e of j.erros || []) add("erro", "gravação limpa", `${e.arquivo}:${e.linha} ${e.elemento} — ${e.tipo}`);
  if ((j.avisos || []).length) add("info", "gravação limpa", `${j.avisos.length} aviso(s) do limpeza.js (rode-o para ver).`);
}

async function main() {
  if (!fs.existsSync(path.join(dir, "index.html"))) { console.error("Sem index.html em " + dir); process.exit(2); }
  try { await medirTexto(); } catch (e) { naoMedido.push("texto: a medição falhou (" + String(e.message).split("\n")[0] + ")"); }
  checkHF(); audio(); imagem(); limpeza();
  const ordem = (a, b) => (a.t ?? 1e9) - (b.t ?? 1e9);
  const erros = itens.filter((i) => i.sev === "erro").sort(ordem), avisos = itens.filter((i) => i.sev === "aviso").sort(ordem), infos = itens.filter((i) => i.sev === "info");
  if (comoJson) console.log(JSON.stringify({ projeto: dir, ok: !erros.length, medido: { texto: medidoTexto, contraste: medidoHF, audio: medidoAudio, imagem: medidoImagem }, limitesPessoais, erros, avisos, infos, naoMedido }, null, 1));
  else {
    console.log(`Qualidade · ${path.basename(dir)}${medidoTexto ? ` · ${medidoTexto.blocos} bloco(s) de texto em ${medidoTexto.amostras} amostras de ${PASSO} s` : ""}${medidoHF?.contraste != null ? ` · contraste: ${medidoHF.aprovados}/${medidoHF.contraste} ok` : ""}`);
    if (limitesPessoais) console.log(`(limites do gosto de ${limitesPessoais.skill}: ${Object.entries(limitesPessoais).filter(([k]) => k !== "skill").map(([k, v]) => k + "=" + v).join(", ")})`);
    if (!erros.length && !avisos.length) console.log("OK: nada fora do padrão no que foi medido.");
    else if (avisos.length) console.log("Avisos são o padrão da base: confira contra o gosto do editor e o briefing antes de mudar.");
    for (const i of [...erros, ...avisos, ...infos]) console.log(`${i.sev === "erro" ? "✗" : i.sev === "aviso" ? "!" : "·"} [${i.area}] ${i.msg}`);
    if (naoMedido.length) console.log("\nNão medido (diga na resposta que não foi conferido):\n" + naoMedido.map((n) => "  - " + n).join("\n"));
    if (erros.length) console.log(`\n${erros.length} erro(s): corrija antes de entregar (editor-base/qualidade.md).`);
  }
  process.exit(erros.length ? 1 : 0);
}
main();
