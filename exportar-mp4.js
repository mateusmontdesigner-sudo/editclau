// EditClau - Criado por Mateus Silva, 2026
// Exportar o MP4 final (14/12/2026; desde 17/12/2026 quem chama é o próprio botão "Exportar MP4", sem o Claude; regras/versao-final.md):
// renderiza o vídeo inteiro em qualidade máxima a partir dos arquivos puros (ou das cópias com cor) e mostra o andamento na revisão.
//
// Uso: node exportar-mp4.js "<pasta do projeto>" "<pasta de entrega>" ["<nome do arquivo sem .mp4>"]
//      node exportar-mp4.js "<pasta do projeto>" --so-cor      só deixa prontas as cópias com cor (assets/cor/), sem renderizar
//      node exportar-mp4.js "<pasta do projeto>" --restaurar   só volta os HTML de uma exportação interrompida
//
// O que faz:
//  1. com COR.json ou LUT pedido (<video data-lut>), confere a cópia tratada de cada take (no tamanho que o vídeo pede; cheio no --so-cor) (assets/cor/<nome>.mp4)
//     e gera pelo cor.js só as que faltam ou ficaram velhas (receita, LUT ou take mudou); as que já valem são aproveitadas;
//  2. troca, só durante o render, as cópias leves de assets/previa/ pelos puros (assets/cortes, cenas ou material, com o
//     mesmo nome e qualquer extensão de vídeo; upscale conferido no MONTAGEM.json vence) ou pela cópia com cor, no index.html
//     e nas compositions;
//  3. roda "npx hyperframes render" e grava o andamento em renders/editclau/exportar-mp4.json
//     { estado: "rodando" | "ok" | "erro", pct, etapa, pid, inicio, atualizado, arquivo?, erro?, info?, avisos? };
//  4. confere o volume (17/12/2026): o render do filme inteiro às vezes sai com o som todo mais baixo por igual (um projeto
//     de aula: −3,63 dB, pico cravado em −6 dBFS; trechos curtos do mesmo projeto saem certos; a causa no HyperFrames não foi
//     achada). Renderiza 2 trechos de 8 s como régua, compara com os mesmos pontos do MP4 (sons alinhados) e, se o filme
//     estiver deslocado por igual, devolve o ganho só no áudio (imagem copiada, pico até −1 dBFS). Diferença que não é só
//     volume não é corrigida: vira "avisoSom" no status e "⚠ Som:" no log;
//  5. confere o arquivo (imagem, duração, som), volta os HTML como estavam (também se o render falhar ou for interrompido;
//     se sobrar cópia de segurança de uma exportação que morreu no meio, ela é restaurada no começo da próxima) e grava o
//     MP4 na raiz da pasta de entrega (arquivo de mesmo nome já existente vira "-v1", "-v2"…; nada é apagado).
// Não registra nada no REVISAO.json: pelo botão quem registra é o server.js; pelo Claude, o Claude (passo 3 da regra).
const fs = require("fs");
const { workers } = require("./maquina");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

const dir = path.resolve(process.argv[2] || process.cwd()).replace(/[\\/]+$/, "");
const soCor = process.argv[3] === "--so-cor", soRestaurar = process.argv[3] === "--restaurar";
const entrega = process.argv[3] && !soCor && !soRestaurar ? path.resolve(process.argv[3]) : null;
if ((!entrega && !soCor && !soRestaurar) || !fs.existsSync(path.join(dir, "index.html"))) {
  console.error('Uso: node exportar-mp4.js "<pasta do projeto>" "<pasta de entrega>" ["<nome do arquivo>"]   |   … "<pasta do projeto>" --so-cor');
  process.exit(2);
}
const nomeBase = (process.argv[4] || (/^editclau( board| vídeo)?$/i.test(path.basename(dir)) ? path.basename(path.dirname(dir)) : path.basename(dir)))
  .replace(/\.mp4$/i, "").replace(/[\\/:*?"<>|]/g, "-");

const pastaRender = path.join(dir, "renders", "editclau");
const statusF = path.join(pastaRender, "exportar-mp4.json");
const bakDir = path.join(pastaRender, "_exportar-mp4-bak");
fs.mkdirSync(pastaRender, { recursive: true });

const inicio = new Date().toISOString();
let ultimoStatus = 0, atual = null;
function status(o, forcar) {
  if (soCor || soRestaurar) return;
  atual = o;
  const agora = Date.now();
  if (!forcar && agora - ultimoStatus < 1000) return;
  ultimoStatus = agora;
  try { fs.writeFileSync(statusF, JSON.stringify({ inicio, pid: process.pid, ...o, atualizado: new Date().toISOString() }, null, 2)); } catch {}
}

// ------------------------------------------------------------ cópias leves → puros (mesma busca do exportar.js)
const EXT_VIDEO = [".mp4", ".mov", ".mxf", ".mts", ".m4v", ".mkv"];
const UPSCALE = (() => {
  for (const d of [dir, path.dirname(dir), path.dirname(path.dirname(dir))]) {
    try { const m = JSON.parse(fs.readFileSync(path.join(d, "MONTAGEM.json"), "utf8")); if (m?.decupagem?.upscale) return { base: d, mapa: m.decupagem.upscale }; } catch {}
  }
  return { base: dir, mapa: {} };
})();
const viaUpscale = (rel) => {
  const abs = path.resolve(dir, rel), chave = path.relative(UPSCALE.base, abs).replace(/\\/g, "/"), u = UPSCALE.mapa[chave];
  if (!u?.ok || !u.arq) return null;
  const f = path.resolve(UPSCALE.base, u.arq);
  return fs.existsSync(f) ? path.relative(dir, f).replace(/\\/g, "/") : null;
};
function fontePura(rel) {
  const partes = rel.replace(/\\/g, "/").split("/"), i = partes.map((x) => x.toLowerCase()).lastIndexOf("previa");
  if (i < 0) return viaUpscale(rel) || rel;
  const base = partes.slice(i + 1).join("/"), semExt = base.replace(/\.[^./]+$/, "");
  for (const pasta of ["cortes", "cenas", "material"]) for (const ext of [path.extname(base), ...EXT_VIDEO]) for (const e of [ext, ext.toUpperCase()]) {
    const cand = [...partes.slice(0, i), pasta, semExt + e].join("/");
    if (fs.existsSync(path.resolve(dir, cand))) return viaUpscale(cand) || cand;
  }
  return null; // sem puro: fica a cópia leve (avisado no fim)
}

// ------------------------------------------------------------ cópia de segurança dos HTML
const htmls = () => ["index.html", ...(fs.existsSync(path.join(dir, "compositions")) ? fs.readdirSync(path.join(dir, "compositions")).filter((f) => /\.html$/i.test(f) && !/^_exp_/.test(f)).map((f) => "compositions/" + f) : [])];
const RE_VIDEO = /(<video\b[^>]*\ssrc=")([^"]+)(")/g;
const TROCAS_F = ".trocas.json";
// Volta cada HTML como estava. Se ele foi editado durante o render (o Claude aplicando uma nota), a edição fica:
// só os caminhos de vídeo trocados voltam ao que eram.
function restaurar() {
  if (!fs.existsSync(bakDir)) return 0;
  let info = {}; try { info = JSON.parse(fs.readFileSync(path.join(bakDir, TROCAS_F), "utf8")); } catch {}
  let n = 0;
  const anda = (d, rel = "") => {
    for (const f of fs.readdirSync(d)) {
      if (!rel && f === TROCAS_F) continue;
      const p = path.join(d, f), r = rel ? rel + "/" + f : f;
      if (fs.statSync(p).isDirectory()) { anda(p, r); continue; }
      const alvo = path.join(dir, r), t = info[r];
      let agora = null; try { agora = fs.readFileSync(alvo, "utf8"); } catch {}
      if (!t || agora === null || agora === t.escrito) fs.copyFileSync(p, alvo);
      else { let h = agora; for (const [de, para] of t.trocas) h = h.split(`src="${para}"`).join(`src="${de}"`); fs.writeFileSync(alvo, h); }
      n++;
    }
  };
  anda(bakDir);
  fs.rmSync(bakDir, { recursive: true, force: true });
  return n;
}
const vivo = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
if (!soCor) {
  try {
    const s = JSON.parse(fs.readFileSync(statusF, "utf8"));
    if (s.estado === "rodando" && s.pid && s.pid !== process.pid && vivo(s.pid) && Date.now() - Date.parse(s.atualizado || 0) < 120000) {
      console.error("✗ Já tem uma exportação do MP4 rodando neste projeto."); process.exit(3);
    }
  } catch {}
}
const sobra = soCor ? 0 : restaurar(); // exportação anterior que morreu no meio: volta os HTML antes de tudo
if (sobra) console.log(`Restaurados ${sobra} HTML de uma exportação anterior interrompida.`);
if (soRestaurar) process.exit(0);

const avisos = [];
function falhar(erro) {
  try { restaurar(); } catch {}
  status({ estado: "erro", pct: 0, etapa: "", erro }, true);
  console.error("✗ Exportação falhou: " + erro);
  process.exit(1);
}
function sondar(arq) {
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height,pix_fmt:stream_tags=alpha_mode:format=duration", "-of", "json", arq], { encoding: "utf8", windowsHide: true });
  try {
    const j = JSON.parse(r.stdout), v = (j.streams || []).find((x) => x.codec_type === "video");
    return { w: v?.width || 0, h: v?.height || 0, dur: Number(j.format?.duration) || 0, video: !!v, audio: (j.streams || []).some((x) => x.codec_type === "audio"),
      alfa: !!v && (/^(yuva|gbrap|rgba|argb|bgra|abgr|ya)/.test(v.pix_fmt || "") || v.tags?.alpha_mode === "1") };
  } catch { return null; }
}

// ------------------------------------------------------------ takes com cor (COR.json e/ou <video data-lut>)
const comCor = new Map(); // src do HTML -> caminho da cópia tratada
const canon = (o) => JSON.stringify(Object.keys(o || {}).sort().map((k) => [k, o[k]]));
function takesComCor() {
  const fontes = htmls().map((rel) => fs.readFileSync(path.join(dir, rel), "utf8"));
  // o LUT pedido pelo editor vem no próprio <video> (data-lut) e vale com ou sem COR.json
  const lutDe = new Map();
  for (const html of fontes) for (const [tag] of html.matchAll(/<video\b[^>]*>/g)) {
    const src = (tag.match(/\ssrc="([^"]+)"/) || [])[1], lut = (tag.match(/\sdata-lut="([^"]+)"/) || [])[1];
    if (!src || !lut) continue;
    if (lutDe.has(src) && lutDe.get(src) !== lut) throw new Error(`o take ${path.basename(src)} aparece com dois LUTs diferentes: use uma cópia do arquivo para cada LUT`);
    lutDe.set(src, lut);
  }
  const temCor = fs.existsSync(path.join(dir, "COR.json"));
  if (!temCor && !lutDe.size) return [];
  const { lerCor, receitaPara, validarAjustes } = require("./cor");
  const cor = temCor ? lerCor(dir) : null, nomeados = new Set(Object.keys(cor?.itens || {}).map((k) => path.basename(k).toLowerCase()));
  const porDestino = new Map();
  // tamanho da cópia com cor (19/12/2026): o MP4 sai no tamanho da composição, então tratar um take 4K inteiro só gasta
  // tempo e memória. Vale 1,5x o que cobre a tela (folga para os zooms), nunca acima do original. Com --so-cor as cópias
  // vão para o editor (CapCut) e saem no tamanho cheio.
  const tela = fontes.map((h) => [+(h.match(/data-composition-id=[\s\S]{0,300}?data-width="(\d+)"/)?.[1] || 0), +(h.match(/data-composition-id=[\s\S]{0,300}?data-height="(\d+)"/)?.[1] || 0)])
    .reduce((m, [w, a]) => [Math.max(m[0], w), Math.max(m[1], a)], [0, 0]);
  const larguraCor = (v) => {
    if (soCor || !tela[0] || !tela[1] || !v.w || !v.h) return v.w;
    const escala = 1.5 * Math.max(tela[0] / v.w, tela[1] / v.h);
    return escala < 1 ? Math.round((v.w * escala) / 2) * 2 : v.w;
  };
  for (const html of fontes) {
    for (const m of html.matchAll(RE_VIDEO)) {
      const src = m[2], partes = src.replace(/\\/g, "/").split("/"), nome = partes[partes.length - 1];
      if (/^(https?:|data:|blob:)/i.test(src) || partes.some((x) => x.toLowerCase() === "cor")) continue;
      const i = partes.map((x) => x.toLowerCase()).findLastIndex((x) => ["previa", "cortes", "cenas", "material"].includes(x));
      const pedido = lutDe.get(src);
      if (i < 0 && !pedido && !nomeados.has(nome.toLowerCase())) continue; // motion ou b-roll que não é take nem foi citado na receita
      const puro = fontePura(src);
      const rn = cor && receitaPara(cor, nome), rp = cor && puro ? receitaPara(cor, path.basename(puro)) : null;
      const daReceita = rn && rn.chave !== "*" ? rn : rp && rp.chave !== "*" ? rp : rn || rp; // item do take (pelo nome da cópia ou do puro) antes do "*"
      // mesma ordem do exportar.js: o data-lut do <video> vale antes do LUT da receita; os ajustes são sempre os da receita
      const rec = { ajustes: daReceita?.ajustes || {}, lut: pedido ? path.resolve(dir, pedido) : daReceita?.lut || null };
      if (!rec.lut && !Object.keys(rec.ajustes).length) continue;
      validarAjustes(rec.ajustes);
      if (rec.lut && !fs.existsSync(rec.lut)) throw new Error("o arquivo do LUT não existe: " + rec.lut);
      if (!puro) { avisos.push(`${nome}: sem o arquivo puro, saiu sem refazer a cor`); continue; }
      const fonte = path.resolve(dir, puro);
      if (!fs.existsSync(fonte)) continue;
      const s = sondar(fonte);
      if (!s?.video) throw new Error("não consegui ler " + puro);
      if (s.alfa) { avisos.push(`${nome}: tem transparência, saiu sem a cor`); continue; }
      const destino = [...(i >= 0 ? partes.slice(0, i) : ["assets"]), "cor", nome.replace(/\.[^.]+$/, "") + ".mp4"].join("/");
      const antes = porDestino.get(destino);
      if (antes && antes.fonte !== fonte) throw new Error(`dois takes diferentes com o nome ${nome}: renomeie um deles`);
      if (antes && (antes.rec.lut !== rec.lut || canon(antes.rec.ajustes) !== canon(rec.ajustes))) throw new Error(`o take ${nome} aparece com duas cores diferentes: use uma cópia do arquivo para cada cor`);
      porDestino.set(destino, { nome, fonte, rec, w: s.w, largura: larguraCor(s), dur: s.dur, destino, arq: path.resolve(dir, destino) });
      comCor.set(src, destino);
    }
  }
  return [...porDestino.values()];
}
// a cópia vale se foi feita deste take inteiro, com esta receita, no tamanho pedido (ou maior) e depois da última mudança no take e no LUT
function copiaVale(t) {
  try {
    const j = JSON.parse(fs.readFileSync(t.arq.replace(/\.mp4$/i, ".cor.json"), "utf8"));
    if (!j.ok || j.tipo !== "video" || !fs.statSync(t.arq).size || j.inicio || Math.abs((j.duracao || 0) - t.dur) > 0.3) return false;
    if (path.basename(j.fonte).toLowerCase() !== path.basename(t.fonte).toLowerCase() || !(j.largura >= t.largura)) return false;
    if (canon(j.receita?.ajustes) !== canon(t.rec.ajustes)) return false;
    if ((j.receita?.lut ? path.basename(j.receita.lut).toLowerCase() : "") !== (t.rec.lut ? path.basename(t.rec.lut).toLowerCase() : "")) return false;
    const feita = Date.parse(j.criado) || 0;
    if (fs.statSync(t.fonte).mtimeMs > feita || (t.rec.lut && fs.statSync(t.rec.lut).mtimeMs > feita)) return false;
    return true;
  } catch { return false; }
}
function tratar(t) {
  return new Promise((ok, falha) => {
    fs.mkdirSync(path.dirname(t.arq), { recursive: true });
    fs.rmSync(t.arq.replace(/\.mp4$/i, ".cor.json"), { force: true }); // sem o .cor.json, uma cópia pela metade nunca vale
    const args = [path.join(__dirname, "cor.js"), "aplicar", t.fonte, "--ajustes", JSON.stringify(t.rec.ajustes), ...(t.rec.lut ? ["--lut", t.rec.lut] : []), "--saida", t.arq, "--sem-comparar", "--json", ...(t.largura < t.w ? ["--largura", String(t.largura)] : [])];
    const p = spawn(process.execPath, args, { windowsHide: true });
    let so = "", se = "";
    p.stdout.on("data", (d) => (so += d)); p.stderr.on("data", (d) => (se += d));
    p.on("error", falha);
    p.on("close", (c) => {
      let j = null; try { j = JSON.parse(so.trim().split(/\r?\n/).pop()); } catch {}
      if (c === 0 && j?.ok) return ok();
      falha(new Error(`a cor de ${t.nome} não saiu: ${j?.erro || se.trim().slice(-300) || "código " + c}`));
    });
  });
}

// ------------------------------------------------------------ troca dos caminhos nos HTML
function trocarFontes() {
  const semPuro = new Set(), info = {}, todas = new Set();
  for (const rel of htmls()) {
    const f = path.join(dir, rel), html = fs.readFileSync(f, "utf8"), trocas = new Map();
    const novo = html.replace(RE_VIDEO, (m, a, src, b) => {
      let p = comCor.get(src);
      if (!p) {
        if (!/(^|\/)previa\//i.test(src) && !viaUpscale(src)) return m;
        p = fontePura(src);
        if (!p) { semPuro.add(src); return m; }
      }
      if (p !== src) { trocas.set(src, p); todas.add(`${src} → ${p}`); }
      return a + p + b;
    });
    if (novo !== html) {
      const b = path.join(bakDir, rel); fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(f, b);
      info[rel] = { escrito: novo, trocas: [...trocas] };
      fs.writeFileSync(path.join(bakDir, TROCAS_F), JSON.stringify(info));
      fs.writeFileSync(f, novo);
    }
  }
  console.log(todas.size ? `Arquivos no render final:\n  ${[...todas].join("\n  ")}` : "Nenhuma cópia leve para trocar (o projeto já aponta para os arquivos puros).");
  if (semPuro.size) {
    console.log(`⚠ Sem arquivo puro (sai da cópia leve): ${[...semPuro].join(", ")}`);
    avisos.push(`sem arquivo puro, saiu da cópia leve: ${[...semPuro].map((x) => path.basename(x)).join(", ")}`);
  }
}

// ------------------------------------------------------------ render
const final = soCor ? null : path.join(entrega, nomeBase + ".mp4");
const tmp = soCor ? null : path.join(entrega, "_" + nomeBase + ".render.tmp.mp4");
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const q = (a) => (/[\s()&,]/.test(a) ? `"${a}"` : a); // no Windows o npx roda pelo shell: caminho com espaço vai entre aspas
const ETAPA = { compile: "Preparando", extract: "Lendo a filmagem", extract_video: "Lendo a filmagem", audio: "Mixando o som", process_audio: "Mixando o som", capture: "Desenhando os quadros", encode: "Codificando", assemble: "Juntando" };

let pct = 0, etapa = "Começando", acabou = false, filho = null, base = 0, resto = "", ultimaLinha = "", ultimoPct = -1;
function andou(forcar) {
  status({ estado: "rodando", pct, etapa, arquivo: final }, forcar);
  if (pct !== ultimoPct) { console.log(`@ec-mp4 {"pct": ${pct}}`); ultimoPct = pct; }
}
const ler = (buf) => {
  resto += buf.toString();
  const linhas = resto.split(/\r?\n|\r/); resto = linhas.pop();
  for (const l of linhas) {
    const m = l.match(/@hf-progress\s+(\{.*\})/);
    if (m) {
      try { const j = JSON.parse(m[1]); if (typeof j.pct === "number") pct = Math.max(pct, Math.min(99, Math.round(base + (j.pct * (100 - base)) / 100))); if (j.code) etapa = ETAPA[j.code] || j.code; } catch {}
      andou();
      continue;
    }
    const t = l.replace(/\x1b\[[0-9;]*m/g, "").trim();
    if (t && !/[█░]/.test(t) && t !== ultimaLinha) { ultimaLinha = t; if (/erro|error|fail|✗|ENOENT/i.test(t)) console.log("  " + t.slice(0, 200)); }
  }
};
// o arquivo pronto: tem imagem, a duração do projeto e, se o projeto tem áudio, tem som
function conferirArquivo(arq) {
  const s = sondar(arq);
  if (!s) return { erro: "o arquivo renderizado não abre" };
  if (!s.video || !s.dur) return { erro: "o arquivo renderizado saiu sem imagem" };
  const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  const raiz = html.match(/<[^>]*data-composition-id[^>]*>/), esperado = Number(raiz && (raiz[0].match(/data-duration="([\d.]+)"/) || [])[1]) || 0;
  if (esperado && Math.abs(s.dur - esperado) > Math.max(0.5, esperado * 0.02)) avisos.push(`o MP4 tem ${s.dur.toFixed(1)} s e o projeto ${esperado.toFixed(1)} s: confira o fim`);
  if (/<audio\b[^>]*\ssrc=/i.test(html) && !s.audio) avisos.push("o MP4 saiu sem som e o projeto tem áudio: confira");
  return { w: s.w, h: s.h, duracao: +s.dur.toFixed(2), audio: s.audio };
}

// o vídeo sai sempre em 1080 no lado menor (19/12/2026, pedido do editor): composição maior é reduzida aqui, sem mexer no som
function para1080() {
  const s = sondar(tmp);
  if (!s?.video || Math.min(s.w, s.h) <= 1080) return;
  const menor = tmp + ".1080.mp4";
  const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", tmp, "-vf", s.w < s.h ? "scale=1080:-2" : "scale=-2:1080", "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", menor], { windowsHide: true });
  if (r.status === 0 && fs.existsSync(menor)) fs.renameSync(menor, tmp);
  else { fs.rmSync(menor, { force: true }); avisos.push("não consegui reduzir para 1080: o MP4 saiu no tamanho da composição"); }
}

function encerrar(ok, erro) {
  if (acabou) return; acabou = true;
  let info = null;
  if (ok) { info = conferirArquivo(tmp); if (info.erro) { ok = false; erro = info.erro; } }
  const n = restaurar();
  if (n) console.log(`HTML do projeto de volta às cópias leves (${n} arquivo(s)).`);
  if (!ok) {
    fs.rmSync(tmp, { force: true });
    status({ estado: "erro", pct, etapa, erro }, true);
    console.error("✗ Exportação falhou: " + erro);
    process.exit(1);
  }
  // nome já usado: o antigo vira -v1, -v2… (nunca apagar uma entrega)
  if (fs.existsSync(final)) {
    let v = 1; while (fs.existsSync(path.join(entrega, `${nomeBase}-v${v}.mp4`))) v++;
    fs.renameSync(final, path.join(entrega, `${nomeBase}-v${v}.mp4`));
    console.log(`O MP4 anterior com o mesmo nome virou "${nomeBase}-v${v}.mp4".`);
  }
  fs.renameSync(tmp, final);
  for (const a of avisos) console.log("⚠ " + a);
  status({ estado: "ok", pct: 100, etapa: "Pronto", arquivo: final, info, ...(avisos.length ? { avisos } : {}), ...(notaSom ? { som: notaSom } : {}), ...(avisoSom ? { avisoSom } : {}) }, true);
  console.log(`✓ MP4 final: ${final}`);
  process.exit(0);
}
// ------------------------------------------------------------ conferência do volume (passo 4)
function pcm(arq, ini, dur) { // mono 16 kHz em float
  const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-ss", String(ini), "-t", String(dur), "-i", arq, "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], { maxBuffer: 1 << 28, windowsHide: true });
  const b = Buffer.from(r.stdout || Buffer.alloc(0)); const n = Math.floor(b.length / 4), out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = b.readFloatLE(i * 4);
  return out;
}
function duracao(arq) { const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", arq], { encoding: "utf8", windowsHide: true }); return parseFloat(r.stdout) || 0; }
function picoDb(arq) { const r = spawnSync("ffmpeg", ["-nostdin", "-hide_banner", "-i", arq, "-vn", "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 26, windowsHide: true }); const m = String(r.stderr).match(/max_volume:\s*(-?[\d.]+) dB/); return m ? +m[1] : null; }
const rms = (x) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, x.length)); };
// ganho do MP4 (a) em relação à referência (b), com os dois sons alinhados (o AAC atrasa uns ms): { db, resto }.
// db > 0: o MP4 está mais baixo. resto: o que sobra depois de igualar o volume, relativo (pequeno = mesmo som).
function comparar(a, b) {
  const M = 800, n = Math.min(a.length, b.length) - 2 * M; if (n < 16000) return null;
  const corr = (lag, passo) => { let s = 0; for (let i = M; i < M + n; i += passo) s += a[i] * b[i + lag]; return s; };
  let lag = 0, c = -Infinity;
  for (let l = -M; l <= M; l += 4) { const v = corr(l, 8); if (v > c) { c = v; lag = l; } }
  const l0 = lag; c = -Infinity;
  for (let l = l0 - 4; l <= l0 + 4; l++) { const v = corr(l, 2); if (v > c) { c = v; lag = l; } }
  let ab = 0, bb = 0; for (let i = M; i < M + n; i++) { const y = b[i + lag]; ab += a[i] * y; bb += y * y; }
  if (!(bb > 0) || !(ab > 0)) return null;
  const g = ab / bb; let rr = 0, aa = 0;
  for (let i = M; i < M + n; i++) { const d = a[i] - g * b[i + lag]; rr += d * d; aa += a[i] * a[i]; }
  return { db: -20 * Math.log10(g), resto: Math.sqrt(rr / aa) };
}
function conferirSom() {
  const dur = duracao(tmp);
  if (dur < 30) return { ok: true, msg: "filme curto, sem conferência" };
  const pontos = [0.25, 0.7].map((f) => Math.max(0, Math.min(Math.floor(dur - 10), Math.round(dur * f))));
  const medidas = [];
  for (const [k, a] of pontos.entries()) {
    const ref = path.join(entrega, `_${nomeBase}.ref${k}.tmp.mp4`);
    fs.rmSync(ref, { force: true });
    const r = spawnSync(npx, ["--yes", "hyperframes", "render", ".", "--start", String(a), "--end", String(a + 8), "--quality", "delivery", "--workers", "1", "--quiet", "-o", ref].map(q), { cwd: dir, shell: true, windowsHide: true, encoding: "utf8", maxBuffer: 1 << 26 });
    if (r.status !== 0 || !fs.existsSync(ref)) { fs.rmSync(ref, { force: true }); return { ok: false, msg: "não consegui renderizar o trecho de referência para conferir o volume" }; }
    const ra = pcm(ref, 0, 8), fa = pcm(tmp, a, 8); fs.rmSync(ref, { force: true });
    if (rms(ra) < 0.003) continue; // trecho quase mudo: não serve de régua
    const m = comparar(fa, ra); if (m) medidas.push({ a, ...m });
  }
  if (!medidas.length) return { ok: true, msg: "trechos de referência sem som suficiente para comparar" };
  const desc = medidas.map((m) => `${m.a} s: ${m.db > 0 ? "−" : "+"}${Math.abs(m.db).toFixed(2)} dB, resto ${(m.resto * 100).toFixed(0)}%`).join("; ");
  const dbs = medidas.map((m) => m.db), db = dbs.reduce((s, x) => s + x, 0) / dbs.length;
  const iguais = medidas.every((m) => m.resto < 0.3) && Math.max(...dbs) - Math.min(...dbs) < 0.5;
  if (Math.abs(db) < 0.5 && iguais) return { ok: true, msg: `volume certo (${desc})` };
  if (!iguais) return { ok: false, msg: `o som do MP4 difere da referência e não é só volume (${desc}); confira antes de entregar` };
  const pico = picoDb(tmp); let ganho = db;
  if (pico != null && pico + ganho > -1) ganho = -1 - pico;
  const sai = path.join(entrega, `_${nomeBase}.som.tmp.mp4`); fs.rmSync(sai, { force: true });
  const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", tmp, "-map", "0", "-c:v", "copy", "-af", `volume=${ganho.toFixed(2)}dB`, "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-movflags", "+faststart", sai], { encoding: "utf8", windowsHide: true });
  if (r.status !== 0 || !fs.existsSync(sai)) { fs.rmSync(sai, { force: true }); return { ok: false, msg: `o volume saiu ${Math.abs(db).toFixed(2)} dB fora e a correção falhou (${String(r.stderr).slice(0, 120)})` }; }
  fs.renameSync(sai, tmp);
  return { ok: true, corrigido: +ganho.toFixed(2), msg: `o render saiu com o som ${Math.abs(db).toFixed(2)} dB ${db > 0 ? "mais baixo" : "mais alto"} por igual (${desc}); corrigido em ${ganho >= 0 ? "+" : ""}${ganho.toFixed(2)} dB só no áudio${Math.abs(ganho - db) > 0.01 ? " (limitado para o pico ficar em −1 dB)" : ""}` };
}
let avisoSom = null, notaSom = null;
function depoisDoRender(c) {
  if (!(c === 0 && fs.existsSync(tmp))) return encerrar(false, `o render terminou com código ${c}${ultimaLinha ? " (" + ultimaLinha.slice(0, 160) + ")" : ""}`);
  etapa = "Conferindo o som"; status({ estado: "rodando", pct: 99, etapa, arquivo: final }, true);
  try { const s = conferirSom(); notaSom = s.msg; console.log((s.ok ? "Som: " : "⚠ Som: ") + s.msg); if (!s.ok) avisoSom = s.msg; }
  catch (e) { avisoSom = "não consegui conferir o volume: " + e.message; console.log("⚠ Som: " + avisoSom); }
  encerrar(true);
}
async function main() {
  if (!soCor) {
    fs.mkdirSync(entrega, { recursive: true });
    fs.rmSync(tmp, { force: true });
    andou(true);
    setInterval(() => { if (!acabou && atual?.estado === "rodando") status(atual, true); }, 15000).unref(); // sinal de vida nas etapas sem porcentagem
  }
  let fila = [];
  try {
    const takes = takesComCor();
    fila = takes.filter((t) => !copiaVale(t));
    if (takes.length) console.log(`Cor: ${takes.length} take(s), ${takes.length - fila.length} já pronto(s), ${fila.length} para tratar.`);
  } catch (e) { return falhar(e.message); }
  if (fila.length) {
    base = 40; // a cor ocupa o começo da barra, o render o resto
    for (let k = 0; k < fila.length; k++) {
      etapa = `Aplicando cor ${k + 1}/${fila.length}`; pct = Math.round((k / fila.length) * base);
      if (soCor) console.log(`  ${etapa}: ${fila[k].nome}`); else andou(true);
      try { await tratar(fila[k]); } catch (e) { return falhar(e.message); }
    }
  }
  if (soCor) {
    for (const a of avisos) console.log("⚠ " + a);
    console.log(comCor.size ? "✓ Cópias com cor prontas em assets/cor/." : "Nada para tratar: sem COR.json nem data-lut, ou nenhum take do projeto tem receita.");
    console.log("@ec-cor " + JSON.stringify(Object.fromEntries(comCor))); // o exportar.js (faixas do CapCut) lê daqui qual cópia usar em cada src
    process.exit(0);
  }
  para1080();
  try { trocarFontes(); } catch (e) { return falhar("não consegui preparar o projeto para o render: " + e.message); }
  pct = base; etapa = "Preparando"; andou(true);
  // Entrega com 1 worker só (17/12/2026): com vários workers do HyperFrames, cada Chrome desenha 1 quadro a cada N e o desfoque
  // animado (filter: blur das entradas) sai com o valor do quadro anterior daquele Chrome: a entrada "recomeça" a cada N quadros
  // e o elemento desfoca de novo depois de entrar. Medido (num projeto de aula, 6 workers: recomeça a cada 0,2 s; 1 worker: certo, igual ao
  // snapshot). Custo medido: ~30% mais lento (15 s de vídeo: 51 s → 66 s).
  // 19/12/2026: projeto sem desfoque e com memória livre usa 2 (maquina.js).
  const n = workers(dir);
  filho = spawn(npx, ["--yes", "hyperframes", "render", ".", "--format", "mp4", "--quality", "delivery", "--workers", String(n), ...(n > 1 ? ["--no-low-memory-mode"] : []), "-o", tmp].map(q), { cwd: dir, shell: true, windowsHide: true });
  filho.stdout.on("data", ler); filho.stderr.on("data", ler);
  filho.on("close", (c) => depoisDoRender(c));
  filho.on("error", (e) => encerrar(false, e.message));
}
for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => {
  if (soCor) process.exit(1);
  try { filho?.kill(); } catch {}
  encerrar(false, "exportação interrompida");
});
main();
