// Mapa do vídeo (04/12/2026): a linha do tempo que todos os papéis da equipe leem — editor, motion, designer e
// sonorizador. Junta num arquivo só, no relógio do vídeo:
//   - fala: cada palavra e frase da voz (transcrição local, faster-whisper) e as pausas entre elas;
//   - imagem: cortes da filmagem (troca de plano, medida) e cada elemento que entra na tela (textos, gráficos,
//     recortes, efeitos, legendas), tirados do index.html pela mesma regra de faixas da timeline (faixas.js);
//   - música: andamento, batidas, o "1" de cada compasso e as viradas da trilha (batidas.js);
//   - som: voz, trilha e cada efeito sonoro já colocado;
//   - conferência de sincronia: entrada sem som, som sem evento, distância de cada efeito até a entrada, densidade
//     de efeitos e quanto os cortes caem na batida.
// Grátis e local: Node + ffmpeg + o Python portátil do EditClau (só para transcrever; sem ele, o mapa sai sem fala).
//
// Uso:
//   node mapa.js "<pasta do projeto>"     grava renders/editclau/mapa/mapa.json e mapa.md e mostra o resumo
//   --sem-fala                            não transcreve (mais rápido)
//   --json                                imprime o JSON em vez do resumo
// A transcrição fica guardada em renders/editclau/mapa/fala-*.json e só é refeita se o arquivo de voz mudar.
// Antivírus: só chama ffmpeg, ffprobe e python.exe (spawn sem shell).
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");
const { lerFaixas } = require("./faixas");
const { attr, num } = require("./faixas-core");
const { analisar, trilhasDoProjeto } = require("./batidas");

const FERR = process.env.EDITCLAU_FERRAMENTAS || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "EditClau", "ferramentas");
const r3 = (x) => +(+x).toFixed(3);
const fmt = (s) => { const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r.toFixed(2).padStart(5, "0")}`; };
const ENTRADAS = ["textos", "graficos", "recortes", "efeitos", "textos-graficos", "legendas"]; // o que "entra na tela"
const JANELA_SOM = [-0.25, 0.35]; // efeito ligado a uma entrada: de 0,25 s antes a 0,35 s depois do data-start

// ---------- fala (transcrição com tempo por palavra, guardada por arquivo)
function pythonComWhisper() {
  for (const py of [path.join(FERR, "python", "python.exe"), "python"]) {
    const r = spawnSync(py, ["-c", "import faster_whisper"], { windowsHide: true });
    if (!r.error && r.status === 0) return py;
  }
  return null;
}
function transcrever(arq, cacheDir, avisos) {
  const st = fs.statSync(arq), chave = crypto.createHash("sha1").update(`${arq}|${st.size}|${st.mtimeMs}`).digest("hex").slice(0, 12);
  const cache = path.join(cacheDir, `fala-${chave}.json`);
  try { return JSON.parse(fs.readFileSync(cache, "utf8")); } catch {}
  const py = pythonComWhisper();
  if (!py) { avisos.push("sem faster-whisper no Python portátil: o mapa saiu sem a fala (veja regras/instalacao.md)"); return null; }
  const codigo = [
    "import sys,json,subprocess,numpy as np",
    "from faster_whisper import WhisperModel",
    "raw=subprocess.run(['ffmpeg','-nostdin','-v','error','-i',sys.argv[1],'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout",
    "m=WhisperModel('small',device='cpu',compute_type='int8')",
    "seg,_=m.transcribe(np.frombuffer(raw,np.float32),language='pt',vad_filter=True,word_timestamps=True)",
    "out=[]",
    "for s in seg:",
    "  if s.no_speech_prob>0.7: continue",
    "  out.append({'ini':round(s.start,3),'fim':round(s.end,3),'texto':s.text.strip(),'palavras':[{'t':round(w.start,3),'fim':round(w.end,3),'p':w.word.strip()} for w in (s.words or [])]})",
    "print(json.dumps(out,ensure_ascii=False))",
  ].join("\n");
  const r = spawnSync(py, ["-c", codigo, arq], { encoding: "utf8", windowsHide: true, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
  if (r.error || r.status !== 0) { avisos.push(`não consegui transcrever ${path.basename(arq)}: ${String(r.stderr || r.error?.message || "").trim().split("\n").pop()}`); return null; }
  let segs; try { segs = JSON.parse(r.stdout.trim().split("\n").pop()); } catch { avisos.push(`transcrição de ${path.basename(arq)} veio ilegível`); return null; }
  fs.writeFileSync(cache, JSON.stringify(segs));
  return segs;
}

// ---------- cortes dentro de um arquivo de filmagem (troca de plano medida em cópia pequena)
function trocasDePlano(arq, ini, dur) {
  const args = ["-hide_banner", "-nostats", "-ss", String(ini), "-t", String(dur), "-i", arq, "-an", "-vf", "scale=160:-2,select='gt(scene,0.32)',showinfo", "-f", "null", "-"];
  const r = spawnSync("ffmpeg", args, { encoding: "utf8", windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
  return [...String(r.stderr || "").matchAll(/pts_time:([\d.]+)/g)].map((m) => +m[1]);
}

// atributos de tempo da tag de mídia (data-media-start, velocidade), achada pelo src
function tagDe(html, tipo, src) {
  for (const m of html.matchAll(new RegExp(`<${tipo}\\b[^>]*>`, "g"))) if (attr(m[0], "src") === src) return m[0];
  return "";
}

async function montarMapa(dir, opc = {}) {
  const avisos = [], saida = path.join(dir, "renders", "editclau", "mapa");
  fs.mkdirSync(saida, { recursive: true });
  let html = ""; try { html = fs.readFileSync(path.join(dir, "index.html"), "utf8"); } catch { throw new Error("o projeto não tem index.html"); }
  const fx = lerFaixas(dir), total = fx.total || 0;
  const faixa = (id) => (fx.faixas.find((f) => f.id === id) || { blocos: [] }).blocos;

  // som já colocado
  const somDe = (id) => faixa(id).map((b) => ({ t: r3(b.ini), fim: r3(b.ini + b.dur), nome: b.nome, arquivo: b.som?.src || null, volume: b.som?.vol ?? null, media: b.som?.media || 0, rate: b.som?.rate || 1 }));
  const som = { voz: somDe("voz"), trilha: somDe("trilha"), sfx: somDe("sfx") };

  // fala no relógio do vídeo: início do bloco + (tempo no arquivo − data-media-start) / velocidade
  const fala = { frases: [], palavras: [], pausas: [] };
  if (!opc.semFala) for (const v of som.voz) {
    const arq = v.arquivo && path.resolve(dir, v.arquivo); if (!arq || !fs.existsSync(arq)) continue;
    const segs = transcrever(arq, saida, avisos); if (!segs) continue;
    const conv = (s) => v.t + (s - v.media) / v.rate, dentro = (s) => s >= v.media && conv(s) <= v.fim + 0.05;
    for (const s of segs) {
      if (!dentro(s.ini)) continue;
      fala.frases.push({ ini: r3(conv(s.ini)), fim: r3(Math.min(conv(s.fim), v.fim)), texto: s.texto });
      for (const w of s.palavras) if (dentro(w.t)) fala.palavras.push({ t: r3(conv(w.t)), fim: r3(conv(w.fim)), p: w.p });
    }
  }
  fala.palavras.sort((a, b) => a.t - b.t);
  for (let i = 1; i < fala.palavras.length; i++) { const a = fala.palavras[i - 1].fim, b = fala.palavras[i].t; if (b - a >= 0.35) fala.pausas.push({ ini: r3(a), fim: r3(b), dur: r3(b - a) }); }

  // imagem: entradas na tela e cortes
  const entradas = [];
  for (const id of ENTRADAS) for (const b of faixa(id)) entradas.push({ t: r3(b.ini), fim: r3(b.ini + b.dur), faixa: id, nome: b.nome });
  entradas.sort((a, b) => a.t - b.t);
  const cortes = new Set();
  for (const b of faixa("cortes")) {
    if (b.ini > 0.05) cortes.add(r3(b.ini)); // emenda entre clipes
    const src = (b.det || "").split(" · ")[0], arq = src && path.resolve(dir, src);
    if (opc.semCenas || !arq || !fs.existsSync(arq) || !/\.(mp4|mov|m4v|webm|mkv)$/i.test(arq)) continue;
    const tag = tagDe(html, "video", src), ms = num(attr(tag, "data-media-start")), rate = num(attr(tag, "data-playback-rate"), 1) || 1;
    for (const t of trocasDePlano(arq, ms, b.dur * rate)) cortes.add(r3(b.ini + t / rate));
  }

  // música: batidas da trilha no relógio do vídeo
  const musica = [];
  for (const t of trilhasDoProjeto(dir).filter((x) => !x.noMontagem)) {
    try {
      const a = await analisar(t.arq), ini = t.mediaStart || 0, fim = t.dur == null ? Infinity : ini + t.dur;
      const conv = (arr) => arr.filter((s) => s >= ini && s <= fim).map((s) => r3(t.start + s - ini));
      musica.push({ arquivo: path.relative(dir, t.arq).split(path.sep).join("/"), bpm: a.bpm, confianca: a.confianca, alternativa: a.alternativa?.bpm || null,
        batidas: conv(a.batidas), compassos: conv(a.compassos), viradas: a.viradas.filter((v) => v.t >= ini && v.t <= fim).map((v) => ({ ...v, t: r3(t.start + v.t - ini) })) });
    } catch (e) { avisos.push(`batida de ${path.basename(t.arq)}: ${e.message}`); }
  }

  // ---------- conferência de sincronia
  const perto = (lista, t) => lista.reduce((m, x) => (Math.abs(x - t) < Math.abs(m - t) ? x : m), Infinity);
  const sfxT = som.sfx.map((s) => s.t);
  const naoLegenda = entradas.filter((e) => e.faixa !== "legendas");
  const comSom = [], semSom = [];
  for (const e of naoLegenda) {
    const s = som.sfx.find((x) => x.t - e.t >= JANELA_SOM[0] && x.t - e.t <= JANELA_SOM[1]);
    if (s) comSom.push({ t: e.t, nome: e.nome, faixa: e.faixa, sfx: s.nome, desvio: r3(s.t - e.t) }); else semSom.push({ t: e.t, nome: e.nome, faixa: e.faixa });
  }
  const eventosT = [...naoLegenda.map((e) => e.t), ...cortes, ...musica.flatMap((m) => [...m.compassos, ...m.viradas.map((v) => v.t)])];
  const sfxSoltos = som.sfx.filter((s) => Math.abs(perto(eventosT, s.t) - s.t) > 0.35).map((s) => ({ t: s.t, nome: s.nome }));
  const sobreFala = som.sfx.filter((s) => fala.palavras.some((w) => s.t >= w.t && s.t < w.fim)).map((s) => ({ t: s.t, nome: s.nome, palavra: fala.palavras.find((w) => s.t >= w.t && s.t < w.fim).p }));
  // densidade em janelas de 10 s
  const densidade = [];
  for (let a = 0; a < total; a += 10) densidade.push({ ini: a, fim: Math.min(a + 10, total), sfx: sfxT.filter((t) => t >= a && t < a + 10).length });
  const bat = musica.flatMap((m) => m.batidas);
  const noTempo = bat.length ? [...cortes, ...naoLegenda.map((e) => e.t)].map((t) => Math.abs(perto(bat, t) - t)) : [];
  const sincronia = {
    entradasComSom: comSom.length, entradasSemSom: semSom, desvios: comSom,
    sfxSemEvento: sfxSoltos, sfxSobreFala: sobreFala,
    sfxPorSegundo: total ? r3(som.sfx.length / total) : 0, umSfxACada: som.sfx.length ? r3(total / som.sfx.length) : null, densidade,
    naBatida: bat.length ? { eventos: noTempo.length, ate2quadros: noTempo.filter((d) => d <= 0.07).length } : null,
  };

  // linha do tempo única, ordenada (o que cada papel lê primeiro)
  const ev = [];
  for (const f of fala.frases) ev.push({ t: f.ini, tipo: "fala", fim: f.fim, txt: f.texto });
  for (const p of fala.pausas) if (p.dur >= 0.6) ev.push({ t: p.ini, tipo: "pausa", fim: p.fim, txt: `${p.dur} s` });
  for (const c of cortes) ev.push({ t: c, tipo: "corte" });
  for (const e of entradas) ev.push({ t: e.t, tipo: "entra", fim: e.fim, txt: `${e.faixa}: ${e.nome}` });
  for (const m of musica) { for (const c of m.compassos) ev.push({ t: c, tipo: "compasso" }); for (const v of m.viradas) ev.push({ t: v.t, tipo: "virada", txt: `${v.tipo} ${v.db} dB` }); }
  for (const s of som.sfx) ev.push({ t: s.t, tipo: "sfx", txt: `${s.nome} (${(s.arquivo || "").split("/").pop()})` });
  ev.sort((a, b) => a.t - b.t || a.tipo.localeCompare(b.tipo));

  const mapa = { versao: 1, gerado: new Date().toISOString(), projeto: path.basename(dir), duracao: r3(total), fala, imagem: { cortes: [...cortes].sort((a, b) => a - b), entradas }, musica, som, sincronia, eventos: ev, avisos,
    limites: ["entrada = data-start do elemento; o pico da animação (fim do movimento) ainda não é lido do GSAP: confira pelos quadros", "volume relativo efeito × voz não é medido aqui (use audiocheck.js)"] };
  fs.writeFileSync(path.join(saida, "mapa.json"), JSON.stringify(mapa, null, 1));
  fs.writeFileSync(path.join(saida, "mapa.md"), resumoMd(mapa));
  return mapa;
}

function resumoMd(m) {
  const s = m.sincronia, L = [`# Mapa do vídeo: ${m.projeto}`, "", `Duração ${fmt(m.duracao)} · ${m.fala.frases.length} frases · ${m.imagem.cortes.length} cortes · ${m.imagem.entradas.length} entradas na tela · ${m.som.sfx.length} efeitos sonoros · ${m.som.trilha.length} trilha(s)`, ""];
  for (const t of m.musica) L.push(`Trilha ${t.arquivo}: ${t.bpm} BPM, confiança ${t.confianca}${t.alternativa ? ` (pode ser ${t.alternativa})` : ""}, ${t.compassos.length} compassos, viradas ${t.viradas.map((v) => fmt(v.t) + " " + v.tipo).join(", ") || "nenhuma"}`);
  L.push("", "## Sincronia", "",
    `- Efeitos: ${m.som.sfx.length} (um a cada ${s.umSfxACada ?? "—"} s); por 10 s: ${s.densidade.map((d) => d.sfx).join(" · ")}`,
    `- Entradas na tela com som: ${s.entradasComSom}; sem som: ${s.entradasSemSom.length}${s.entradasSemSom.length ? " (" + s.entradasSemSom.slice(0, 12).map((e) => `${fmt(e.t)} ${e.nome}`).join(", ") + (s.entradasSemSom.length > 12 ? "…" : "") + ")" : ""}`,
    `- Efeito sem evento por perto (±0,35 s): ${s.sfxSemEvento.length ? s.sfxSemEvento.map((e) => `${fmt(e.t)} ${e.nome}`).join(", ") : "nenhum"}`,
    `- Efeitos começando durante uma palavra: ${s.sfxSobreFala.length} de ${m.som.sfx.length} (normal em vídeo falado; o que importa é ficar abaixo da voz: confira com audiocheck.js; a lista está no mapa.json)`,
    s.naBatida ? `- Cortes e entradas a até 2 quadros de uma batida: ${s.naBatida.ate2quadros} de ${s.naBatida.eventos}` : "- Sem trilha: batida não conferida", "");
  if (m.avisos.length) L.push("## Avisos", "", ...m.avisos.map((a) => "- " + a), "");
  L.push("## Linha do tempo", "", "| Tempo | O quê | Detalhe |", "|---|---|---|");
  for (const e of m.eventos) if (e.tipo !== "compasso") L.push(`| ${fmt(e.t)} | ${e.tipo} | ${(e.txt || "").replace(/\|/g, "/")} |`);
  L.push("", "Limites: " + m.limites.join("; ") + ".");
  return L.join("\n");
}

async function main() {
  const args = process.argv.slice(2), dir = args.find((a) => !a.startsWith("--"));
  if (!dir || !fs.existsSync(dir)) { console.error('Uso: node mapa.js "<pasta do projeto>" [--sem-fala] [--json]'); process.exit(2); }
  const m = await montarMapa(path.resolve(dir), { semFala: args.includes("--sem-fala"), semCenas: args.includes("--sem-cenas") });
  if (args.includes("--json")) return console.log(JSON.stringify(m, null, 1));
  console.log(resumoMd(m).split("\n## Linha do tempo")[0].trim());
  console.log("\nGravado em renders/editclau/mapa/mapa.json e mapa.md");
}

if (require.main === module) main().catch((e) => { console.error("Erro: " + e.message); process.exit(1); });
module.exports = { montarMapa };
