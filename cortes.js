// EditClau - Criado por Mateus Silva, 2026
// Cortes de silêncio: mede e propõe (proporCortes) e gera o clipe limpo a partir do bruto (aplicarCortes).
// Regra da equipe "corte de fala" (regras/montagem.md): pausa maior que 0,2 s fica com no máximo 0,2 s.
// O bruto nunca é alterado: o clipe limpo é um arquivo novo, no mesmo codec, espaço de cor, fps e resolução do bruto (sem LUT,
// sem conversão de cor), e ao lado dele vai o mapa dos tempos (<nome>.cortes.json) e a transcrição remapeada, se existir.
// Linha de comando: node cortes.js "<arquivo>" [ruido dB] [pausa s]
const fs = require("fs");
const path = require("path");
const { execFile, spawn } = require("child_process");

const ff = (args) => new Promise((res) => execFile("ffmpeg", ["-hide_banner", "-nostats", ...args], { windowsHide: true, maxBuffer: 1 << 26 }, (e, so, se) => res(String(se || ""))));
const probe = (args) => new Promise((res) => execFile("ffprobe", ["-v", "error", ...args], { windowsHide: true, maxBuffer: 1 << 24 }, (e, so) => res(String(so || ""))));
const duracao = async (f) => parseFloat(await probe(["-show_entries", "format=duration", "-of", "csv=p=0", f])) || 0;

// ruido: limiar em dB; pausa: silêncio mínimo para considerar (s); sobra: quanto da pausa fica (s);
// folga: margem extra em cada ponta do corte (s). Soma à sobra (padrão 0 para a pausa ficar com no máximo 0,2 s)
async function proporCortes(arq, { ruido = -35, pausa = 0.2, sobra = 0.2, folga = 0 } = {}) {
  ruido = Math.min(-10, Math.max(-80, +ruido || -35));
  pausa = Math.min(5, Math.max(0.05, +pausa || 0.2));
  sobra = Math.min(2, Math.max(0, +sobra));
  folga = Math.min(0.3, Math.max(0, +folga));
  const dur = await duracao(arq);
  const log = await ff(["-i", arq, "-vn", "-af", `silencedetect=noise=${ruido}dB:d=${pausa}`, "-f", "null", "-"]);
  const ini = [...log.matchAll(/silence_start:\s*(-?[\d.]+)/g)].map((m) => Math.max(0, +m[1]));
  const fim = [...log.matchAll(/silence_end:\s*([\d.]+)/g)].map((m) => +m[1]);
  const cortes = [];
  ini.forEach((a, i) => {
    const b = fim[i] ?? dur; // silêncio que vai até o fim do arquivo
    const guarda = sobra / 2 + folga; // metade da sobra (mais a folga) em cada ponta do silêncio
    const x = a + guarda, y = b - guarda;
    if (y - x >= 0.05) cortes.push({ ini: +x.toFixed(3), fim: +y.toFixed(3), silIni: +a.toFixed(3), silFim: +b.toFixed(3) });
  });
  const total = cortes.reduce((s, c) => s + (c.fim - c.ini), 0);
  return { dur: +dur.toFixed(3), cortes, total: +total.toFixed(3), params: { ruido, pausa, sobra, folga } };
}

// Candidatos a hesitação ("é…", "hum", respiração): só PROPÕE; quem decide é o editor (o "é" verbo da frase fica).
// 1) palavra de hesitação na transcrição e comprida (o "é" verbo dura ~0,1 s e emenda na próxima palavra);
// 2) som sem palavra: lacuna da transcrição onde o áudio NÃO está em silêncio (transcritor costuma omitir o "éééé").
// d = resultado de proporCortes (silêncios em silIni/silFim); palavras = [{ t, s, e }] da transcrição do bruto.
const FILLER = /^(é+|éé+|ee+|eh+|éh+|hum+|hm+|hmm+|ahn+|ah+|ãh+|uh+|um+|er+)$/i;
function acharHesitacoes(d, palavras) {
  const out = [];
  if (!palavras?.length) return out;
  const norm = (t) => String(t).toLowerCase().replace(/[.,;:!?…"'“”()\-\s]+/g, "");
  palavras.forEach((w, i) => {
    if (!FILLER.test(norm(w.t))) return;
    const dur = w.e - w.s, antes = i ? w.s - palavras[i - 1].e : 1, depois = i < palavras.length - 1 ? palavras[i + 1].s - w.e : 1;
    if (dur >= 0.3 || (dur >= 0.2 && (antes >= 0.12 || depois >= 0.12)))
      out.push({ ini: +w.s.toFixed(3), fim: +w.e.toFixed(3), tipo: "palavra", texto: w.t, motivo: `“${w.t}” de ${dur.toFixed(2)} s${antes >= 0.12 || depois >= 0.12 ? ", isolado por pausa" : ""}` });
  });
  // sem palavra: lacunas da transcrição ∩ trechos que não são silêncio, sem a folga do horário da transcrição (0,06 s em cada ponta)
  const sil = d.cortes.map((c) => [c.silIni, c.silFim]).sort((x, y) => x[0] - y[0]), sons = [];
  let p = 0; for (const [a, b] of sil) { if (a > p) sons.push([p, a]); p = Math.max(p, b); } if (d.dur > p) sons.push([p, d.dur]);
  const lacunas = []; let ant = 0;
  for (const w of palavras) { if (w.s - ant > 0.2) lacunas.push([ant, w.s]); ant = Math.max(ant, w.e); } if (d.dur - ant > 0.2) lacunas.push([ant, d.dur]);
  for (const [ga, gb] of lacunas) for (const [na, nb] of sons) {
    const a = Math.max(ga, na) + 0.06, b = Math.min(gb, nb) - 0.06;
    if (b - a >= 0.25 && !out.some((o) => o.ini < b && o.fim > a)) out.push({ ini: +a.toFixed(3), fim: +b.toFixed(3), tipo: "som", motivo: `som sem palavra na transcrição (${(b - a).toFixed(2)} s): possível “é…”, respiração ou ruído` });
  }
  return out.sort((x, y) => x.ini - y.ini);
}

// Cópia leve para revisar (regra da equipe: pasta previa, mesmo nome do puro; só aqui a cor pode ser convertida, o puro não muda):
// H.264 yuv420p, 30 fps constante, no máximo 1280 px no lado maior, keyframe a cada 1 s (o renderizador busca quadros no meio do vídeo).
// HLG/PQ vira SDR bt709 por tonemap (zscale); sem zscale no ffmpeg desta máquina cai numa conversão simples e avisa.
let _zscale;
async function temZscale() { if (_zscale === undefined) _zscale = /\bzscale\b/.test(await new Promise((r) => execFile("ffmpeg", ["-hide_banner", "-filters"], { windowsHide: true, maxBuffer: 1 << 24 }, (e, so) => r(String(so || ""))))); return _zscale; }
// manterCor (escolha do editor, monitor HDR): em bruto HLG/PQ a cópia leve NÃO é convertida para SDR; só reduz resolução e fps e
// leva as mesmas etiquetas de cor do bruto (o navegador mostra como HDR se o monitor for HDR). Sem efeito em bruto que já é SDR.
async function gerarPrevia(arq, saida, { onProgresso, manterCor = false } = {}) {
  const s = await sondar(arq), dur = await duracao(arq);
  if (!s.temVideo) throw new Error("o arquivo não tem vídeo");
  const hdr = /arib-std-b67|smpte2084/i.test(s.v.color_transfer || "");
  const semConverter = hdr && !!manterCor;
  let tonemap = null, cor = "";
  if (hdr && !semConverter) {
    if (await temZscale()) { tonemap = "zscale"; cor = "zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,"; }
    else { tonemap = "colorspace"; cor = "colorspace=all=bt709:iall=bt2020:fast=1,"; }
  }
  const vf = `${cor}scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))',format=yuv420p`;
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  const args = ["-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-i", arq, "-vf", vf, "-r", "30", "-fps_mode", "cfr",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-force_key_frames", "expr:gte(t,n_forced)",
    ...(semConverter
      ? ["-color_primaries", s.v.color_primaries && s.v.color_primaries !== "unknown" ? s.v.color_primaries : "bt2020", "-color_trc", s.v.color_transfer, "-colorspace", s.v.color_space && s.v.color_space !== "unknown" ? s.v.color_space : "bt2020nc", "-color_range", "tv"]
      : ["-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv"]),
    ...(s.temAudio ? ["-c:a", "aac", "-b:a", "160k"] : ["-an"]), "-movflags", "+faststart", saida];
  await new Promise((ok, falha) => {
    const p = spawn("ffmpeg", args, { windowsHide: true });
    let erro = "";
    p.stdout.on("data", (b) => { const m = String(b).match(/out_time_us=(\d+)/g); if (m && onProgresso) onProgresso(Math.min(0.99, +m[m.length - 1].split("=")[1] / 1e6 / dur)); });
    p.stderr.on("data", (b) => { erro = (erro + b).slice(-2000); });
    p.on("close", (c) => (c === 0 ? ok() : falha(new Error("ffmpeg falhou: " + (erro.trim().split(/\r?\n/).pop() || c)))));
    p.on("error", falha);
  });
  const novo = await sondar(saida), durNova = await duracao(saida);
  if (onProgresso) onProgresso(1);
  return { saida: path.basename(saida), hdr, tonemap, fps: 30, dur: +durNova.toFixed(3), duracaoOk: Math.abs(durNova - dur) < 0.2, largura: +novo.v.width, altura: +novo.v.height, manterCor: semConverter, avisoTonemap: semConverter ? "cópia leve em HLG, sem conversão (escolha sua): a cor depende do monitor HDR e do navegador; se parecer lavada, gere de novo convertendo para SDR" : hdr && tonemap === "colorspace" ? "este ffmpeg não tem zscale: conversão HLG→SDR simples (cores aproximadas, só para revisar)" : null };
}

// Cópia leve de material com transparência (ProRes 4444, CineForm, Animation…, que o navegador não toca): WebM VP9 com alfa,
// 30 fps, até 1280 px no lado maior, keyframe a cada 1 s (sem isso o VP9 em tempo real falha ao pular para um ponto) e
// -deadline good: no realtime o alfa sai com quadros-chave desencontrados da imagem onde a transparência muda de repente, e pular
// para ali dá "video decode error" no navegador (o vídeo trava no último quadro; 22/12/2026). O
// format=gbrap vem antes de tudo: é ele que leva o alfa de 10/12 bits (no CineForm, de 256 a 3760) para 0–255.
async function gerarPreviaAlfa(arq, saida, { onProgresso } = {}) {
  const s = await sondar(arq), dur = await duracao(arq);
  if (!s.temVideo) throw new Error("o arquivo não tem vídeo");
  const dec = { vp9: ["-c:v", "libvpx-vp9"], vp8: ["-c:v", "libvpx"] }[s.v.codec_name] || [];
  const vf = "format=gbrap,scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))':out_color_matrix=bt709:out_range=tv,format=yuva420p";
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  const args = ["-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", ...dec, "-i", arq, "-map", "0:v:0", "-vf", vf, "-r", "30", "-fps_mode", "cfr",
    "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-auto-alt-ref", "0", "-deadline", "good", "-cpu-used", "5", "-row-mt", "1", "-b:v", "2500k", "-g", "30",
    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
    ...(s.temAudio ? ["-map", "0:a:0", "-c:a", "libopus", "-b:a", "128k", "-ac", "2"] : ["-an"]), "-f", "webm", saida];
  await new Promise((ok, falha) => {
    const p = spawn("ffmpeg", args, { windowsHide: true });
    let erro = "";
    p.stdout.on("data", (b) => { const m = String(b).match(/out_time_us=(\d+)/g); if (m && onProgresso) onProgresso(Math.min(0.99, +m[m.length - 1].split("=")[1] / 1e6 / dur)); });
    p.stderr.on("data", (b) => { erro = (erro + b).slice(-2000); });
    p.on("close", (c) => (c === 0 ? ok() : falha(new Error("ffmpeg falhou: " + (erro.trim().split(/\r?\n/).pop() || c)))));
    p.on("error", falha);
  });
  if (onProgresso) onProgresso(1);
  return { saida: path.basename(saida) };
}

// dados do bruto que o clipe limpo precisa manter
async function sondar(arq) {
  const v = Object.fromEntries((await probe(["-select_streams", "v:0", "-show_entries", "stream=codec_name,profile,pix_fmt,color_range,color_space,color_transfer,color_primaries,r_frame_rate,avg_frame_rate,width,height", "-of", "default=nw=1", arq])).split(/\r?\n/).filter(Boolean).map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1)]; }));
  const a = Object.fromEntries((await probe(["-select_streams", "a:0", "-show_entries", "stream=codec_name,sample_rate,channels,bit_rate", "-of", "default=nw=1", arq])).split(/\r?\n/).filter(Boolean).map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1)]; }));
  return { v, a, temVideo: !!v.codec_name, temAudio: !!a.codec_name };
}

const rotacao = async (f) => (await probe(["-select_streams", "v:0", "-show_entries", "stream_side_data=rotation", "-of", "default=nw=1:nk=1", f])).trim().split(/\r?\n/)[0] || "0";

// fps do bruto: celular grava com frame rate variável e o r_frame_rate nominal pode vir estranho (ex.: 600/19 = 31,58). Usa a taxa média
// e, se ela estiver a menos de 0,5% de uma taxa padrão, fica com a padrão (29,97, 30, 59,94...); senão, a nominal.
function fpsDoBruto(v) {
  const num = (t) => { const [a, b] = String(t || "").split("/").map(Number); return b ? a / b : a || 0; };
  const avg = num(v.avg_frame_rate), nom = num(v.r_frame_rate), padroes = [["24000/1001", 23.976], ["24", 24], ["25", 25], ["30000/1001", 29.97], ["30", 30], ["50", 50], ["60000/1001", 59.94], ["60", 60]];
  // a taxa que o próprio arquivo declara vale quando já é uma padrão e bate com a média (ex.: declara 30, média 29,98 → 30)
  const decl = nom > 0 && padroes.find(([, f]) => Math.abs(nom - f) / f < 0.0005);
  if (decl && (!avg || Math.abs(avg - nom) / nom < 0.005)) return String(v.r_frame_rate);
  const perto = avg > 0 && padroes.map((p) => [p, Math.abs(avg - p[1]) / p[1]]).filter(([, e]) => e < 0.005).sort((a, b) => a[1] - b[1]).map(([p]) => p)[0];
  return perto ? perto[0] : nom > 0 ? String(v.r_frame_rate) : "30";
}

// trechos que ficam = o que não é corte. Cortes já vêm em ordem; some o que se sobrepõe
// cada corte pode trazer fade (ms): fade de saída no fim do trecho antes dele e de entrada no início do trecho depois;
// o começo e o fim do arquivo não são emenda e ficam sem fade
// Opcional por corte (09/11/2026): xfade (ms) = crossfade do áudio na emenda, feito com o som de fundo do trecho cortado
// (metade de cada lado), sem mudar a duração; jl (s) = a imagem troca depois (+, J-cut: o som da próxima entra antes) ou
// antes (−, L-cut: o som da anterior continua sobre a próxima) da emenda do áudio. Sem eles, tudo fica como antes.
function mantidos(dur, cortes) {
  const cs = [...cortes].sort((x, y) => x.ini - y.ini), out = [];
  let p = 0, pend = 0, pendX = 0, pendJ = 0;
  for (const c of cs) {
    const f = Math.min(0.5, Math.max(0, +c.fade || 0) / 1000), x = Math.min(0.3, Math.max(0, +c.xfade || 0) / 1000), j = Math.max(-0.5, Math.min(0.5, +c.jl || 0));
    if (c.ini > p + 0.001) out.push({ ini: p, fim: c.ini, fadeIn: pend, fadeOut: f, xIn: pendX, xOut: x, jIn: pendJ, jOut: j });
    else if (out.length) Object.assign(out[out.length - 1], { fadeOut: f, xOut: x, jOut: j });
    pend = f; pendX = x; pendJ = j; p = Math.max(p, c.fim);
  }
  if (dur - p > 0.001) out.push({ ini: p, fim: dur, fadeIn: pend, fadeOut: 0, xIn: pendX, xOut: 0, jIn: pendJ, jOut: 0 });
  if (out.length) { out[0].xIn = out[0].jIn = 0; out[out.length - 1].xOut = out[out.length - 1].jOut = 0; }
  // limites: o crossfade e o deslocamento da imagem cabem no trecho cortado e em metade de cada trecho que fica
  for (let k = 0; k < out.length - 1; k++) {
    const A = out[k], B = out[k + 1], gap = B.ini - A.fim, lim = Math.min((A.fim - A.ini) / 2, (B.fim - B.ini) / 2);
    const x = Math.min(A.xOut, gap, lim), j = Math.sign(A.jOut) * Math.min(Math.abs(A.jOut), Math.max(0, gap - 0.001), lim);
    A.xOut = B.xIn = x; A.jOut = B.jIn = j;
  }
  let t = 0;
  const r3 = (v) => +(+v).toFixed(3);
  return out.map((s) => { const r = { ini: r3(s.ini), fim: r3(s.fim), novoIni: r3(t), fadeIn: r3(s.xIn ? 0 : s.fadeIn), fadeOut: r3(s.xOut ? 0 : s.fadeOut), ...(s.xIn || s.xOut ? { xIn: r3(s.xIn), xOut: r3(s.xOut) } : {}), ...(s.jIn || s.jOut ? { jIn: r3(s.jIn), jOut: r3(s.jOut) } : {}) }; t += s.fim - s.ini; return r; });
}

// tempo do bruto -> tempo do clipe limpo (o que cai num corte vai para a borda mais próxima)
function mapaDeTempo(trechos) {
  return (t) => {
    let ant = null;
    for (const s of trechos) {
      if (t < s.ini) return ant ? ant.novoIni + (ant.fim - ant.ini) : 0; // caiu num corte: cola no fim do trecho anterior
      if (t <= s.fim) return s.novoIni + (t - s.ini);
      ant = s;
    }
    const u = trechos[trechos.length - 1]; return u ? u.novoIni + (u.fim - u.ini) : 0;
  };
}

// gera o clipe limpo; onProgresso(0..1). Devolve o relatório (com a conferência de cor/duração)
async function aplicarCortes(arq, cortes, saida, { onProgresso, transcricao, nomeSaida } = {}) {
  const dur = await duracao(arq), s = await sondar(arq);
  if (!s.temVideo) throw new Error("o arquivo não tem vídeo");
  const trechos = mantidos(dur, cortes);
  if (!trechos.length) throw new Error("os cortes tirariam o vídeo inteiro");
  const novaDur = trechos.reduce((x, t) => x + (t.fim - t.ini), 0);
  fs.mkdirSync(path.dirname(saida), { recursive: true });

  // filtro: um trecho por corte, colados em sequência. Os fades de áudio (por emenda, em ms) evitam o estalo do corte seco;
  // cada lado não passa de metade do trecho
  const partes = [], ligados = [];
  const avancado = trechos.some((t) => t.xIn || t.xOut || t.jIn || t.jOut);
  if (!avancado) {
    trechos.forEach((t, i) => {
      partes.push(`[0:v]trim=start=${t.ini}:end=${t.fim},setpts=PTS-STARTPTS[v${i}]`);
      if (s.temAudio) {
        const len = t.fim - t.ini, fi = Math.min(t.fadeIn, len / 2), fo = Math.min(t.fadeOut, len / 2);
        partes.push(`[0:a]atrim=start=${t.ini}:end=${t.fim},asetpts=PTS-STARTPTS${fi > 0.0005 ? `,afade=t=in:d=${fi.toFixed(4)}` : ""}${fo > 0.0005 ? `,afade=t=out:st=${Math.max(0, len - fo).toFixed(4)}:d=${fo.toFixed(4)}` : ""}[a${i}]`);
        ligados.push(`[v${i}][a${i}]`);
      } else ligados.push(`[v${i}]`);
    });
    partes.push(`${ligados.join("")}concat=n=${trechos.length}:v=1:a=${s.temAudio ? 1 : 0}${s.temAudio ? "[ov][oa]" : "[ov]"}`);
  } else {
    // imagem e som em separado: a imagem troca em fim + jl (J/L-cut); o som de cada trecho pega metade do crossfade do
    // trecho cortado de cada lado e se cruza com o próximo (acrossfade). As durações somam o mesmo que sem eles.
    const f4 = (v) => (+v).toFixed(4);
    trechos.forEach((t, i) => partes.push(`[0:v]trim=start=${f4(t.ini + (t.jIn || 0))}:end=${f4(t.fim + (t.jOut || 0))},setpts=PTS-STARTPTS[v${i}]`));
    partes.push(`${trechos.map((_, i) => `[v${i}]`).join("")}concat=n=${trechos.length}:v=1:a=0[ov]`);
    if (s.temAudio) {
      trechos.forEach((t, i) => {
        const aIni = t.ini - (t.xIn || 0) / 2, aFim = t.fim + (t.xOut || 0) / 2, len = aFim - aIni;
        const fi = t.xIn ? 0 : Math.min(t.fadeIn, len / 2), fo = t.xOut ? 0 : Math.min(t.fadeOut, len / 2);
        partes.push(`[0:a]atrim=start=${f4(aIni)}:end=${f4(aFim)},asetpts=PTS-STARTPTS${fi > 0.0005 ? `,afade=t=in:d=${f4(fi)}` : ""}${fo > 0.0005 ? `,afade=t=out:st=${f4(Math.max(0, len - fo))}:d=${f4(fo)}` : ""}[a${i}]`);
      });
      let cur = "a0";
      for (let i = 1; i < trechos.length; i++) {
        const x = trechos[i].xIn || 0, nome = i === trechos.length - 1 ? "oa" : `c${i}`;
        partes.push(x > 0.0005 ? `[${cur}][a${i}]acrossfade=d=${f4(x)}:c1=tri:c2=tri[${nome}]` : `[${cur}][a${i}]concat=n=2:v=0:a=1[${nome}]`);
        cur = nome;
      }
      if (trechos.length === 1) partes.push(`[a0]anull[oa]`);
    }
  }
  const roteiro = saida + ".filtro.txt";
  fs.writeFileSync(roteiro, partes.join(";\n"), "utf8");

  // mesmo codec do bruto; cor copiada tal como está (HLG continua HLG), nunca convertida
  const hevc = /hevc|h265/i.test(s.v.codec_name);
  const cor = [];
  const marca = (flag, val) => { if (val && !/unknown|unspecified/i.test(val)) cor.push(flag, val); };
  marca("-color_primaries", s.v.color_primaries); marca("-color_trc", s.v.color_transfer); marca("-colorspace", s.v.color_space); marca("-color_range", s.v.color_range);
  const fps = fpsDoBruto(s.v);
  // ffmpeg 7+ trocou "-filter_complex_script <arq>" por "-/filter_complex <arq>": tenta a nova e cai na antiga
  const montar = (filtro) => ["-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-i", arq, ...filtro, "-map", "[ov]", ...(s.temAudio ? ["-map", "[oa]"] : []),
    "-c:v", hevc ? "libx265" : "libx264", "-crf", hevc ? "16" : "14", "-preset", "medium", "-pix_fmt", s.v.pix_fmt || "yuv420p", "-r", fps, "-fps_mode", "cfr", "-force_key_frames", "expr:gte(t,n_forced)", ...(hevc ? ["-tag:v", "hvc1"] : []), ...cor,
    ...(s.temAudio ? ["-c:a", "aac", "-b:a", "256k", "-ar", s.a.sample_rate || "48000"] : []), "-movflags", "+faststart", saida];
  const rodar = (args) => new Promise((ok, falha) => {
    const p = spawn("ffmpeg", args, { windowsHide: true });
    let erro = "";
    p.stdout.on("data", (b) => { const m = String(b).match(/out_time_us=(\d+)/g); if (m && onProgresso) onProgresso(Math.min(0.99, +m[m.length - 1].split("=")[1] / 1e6 / novaDur)); });
    p.stderr.on("data", (b) => { erro = (erro + b).slice(-2000); });
    p.on("close", (c) => (c === 0 ? ok() : falha(new Error(erro.trim().split(/\r?\n/).pop() || "ffmpeg falhou"))));
    p.on("error", falha);
  });
  try { await rodar(montar(["-/filter_complex", roteiro])); }
  catch (e) {
    if (!/option not found|unrecognized option/i.test(e.message)) { fs.rmSync(roteiro, { force: true }); throw new Error("ffmpeg falhou: " + e.message); }
    try { await rodar(montar(["-filter_complex_script", roteiro])); } catch (e2) { fs.rmSync(roteiro, { force: true }); throw new Error("ffmpeg falhou: " + e2.message); }
  }
  fs.rmSync(roteiro, { force: true });

  // conferência: duração e cor do clipe novo contra o bruto
  const novo = await sondar(saida), durNova = await duracao(saida);
  const chaves = ["pix_fmt", "color_space", "color_transfer", "color_primaries", "color_range", "width", "height"];
  // o ffmpeg aplica a rotação do celular (display matrix) ao gerar o clipe: 1024x576 girado vira 576x1024, a mesma imagem na tela
  const girado = /^(90|-90|270|-270)$/.test(String(await rotacao(arq)));
  const dimOk = (k) => (girado && (k === "width" || k === "height") ? s.v[k === "width" ? "height" : "width"] === novo.v[k] || s.v[k] === novo.v[k] : (s.v[k] || "") === (novo.v[k] || ""));
  const diferentes = chaves.filter((k) => !dimOk(k));
  const relatorio = { origem: path.basename(arq), saida: nomeSaida || path.basename(saida), durOriginal: +dur.toFixed(3), durNova: +durNova.toFixed(3), removido: +(dur - durNova).toFixed(3), cortes: cortes.length,
    emendas: trechos.slice(1).map((t) => t.novoIni), fades: trechos.slice(1).filter((t) => t.fadeIn > 0).length, fadeMs: Math.round(Math.max(0, ...trechos.map((t) => t.fadeOut)) * 1000), ...(avancado ? { cruzamentos: trechos.filter((t) => t.xIn > 0).length, jCuts: trechos.filter((t) => t.jIn > 0).length, lCuts: trechos.filter((t) => t.jIn < 0).length } : {}), corIgual: !diferentes.length, diferentes, codec: s.v.codec_name, esperada: +novaDur.toFixed(3), duracaoOk: Math.abs(durNova - novaDur) < 0.15 };
  const mapa = { ...relatorio, geradoEm: new Date().toISOString(), mantidos: trechos, cortesAplicados: cortes.map((c) => ({ ini: c.ini, fim: c.fim, fadeMs: Math.min(500, Math.max(0, +c.fade || 0)), ...(c.xfade ? { xfadeMs: c.xfade } : {}), ...(c.jl ? { jl: c.jl } : {}) })) };
  fs.writeFileSync(saida.replace(/\.[^.]+$/, "") + ".cortes.json", JSON.stringify(mapa, null, 2), "utf8");

  // transcrição por palavra (start/end), se houver, remapeada para o clipe novo
  if (transcricao && fs.existsSync(transcricao)) {
    try {
      const pal = JSON.parse(fs.readFileSync(transcricao, "utf8")), tm = mapaDeTempo(trechos);
      // nenhuma palavra some: as que têm o meio dentro de um corte ficam marcadas (emCorte) para conferir no ouvido,
      // porque o horário da transcrição é folgado e o fim fraco de uma palavra pode ter sido comido na emenda
      const noCorte = (w) => !trechos.some((t) => (w.start + w.end) / 2 >= t.ini && (w.start + w.end) / 2 <= t.fim);
      const novas = pal.filter((w) => w.start < dur + 0.5).map((w) => ({ ...w, start: +tm(w.start).toFixed(3), end: +Math.max(tm(w.start), tm(w.end)).toFixed(3), ...(noCorte(w) ? { emCorte: true, startOriginal: w.start } : {}) }));
      fs.writeFileSync(saida.replace(/\.[^.]+$/, "") + ".transcript.json", JSON.stringify(novas, null, 2), "utf8");
      relatorio.transcricao = novas.length;
      relatorio.palavrasEmCorte = novas.filter((w) => w.emCorte).map((w) => ({ texto: w.text, tempo: w.start, original: w.startOriginal }));
    } catch {}
  }
  if (onProgresso) onProgresso(1);
  return relatorio;
}

module.exports = { proporCortes, aplicarCortes, gerarPrevia, gerarPreviaAlfa, acharHesitacoes, mantidos, mapaDeTempo, sondar, fpsDoBruto };

if (require.main === module) {
  proporCortes(path.resolve(process.argv[2] || ""), { ruido: process.argv[3], pausa: process.argv[4] }).then((r) => console.log(JSON.stringify(r, null, 2)));
}
