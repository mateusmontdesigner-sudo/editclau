#!/usr/bin/env node
// EditClau - Criado por Mateus Silva, 2026
// recadastro.js — manda para o editor avaliar no Banco visual do EditClau: a PRIMEIRA VERSÃO de um cadastro (ficha de
// Vídeo ou Motion, ou estilo de arte de Design) e as fichas refeitas pelo método (regras/escanear-referencia.md). Só Node + ffmpeg (spawn direto; nada que o antivírus barre).
//
//   node recadastro.js enviar --codigo L05 --real <render do teste.mp4> [--inicio s --fim s]
//        [--comparar <lado a lado.mp4>] [--tira <tira.jpg>] --resumo "<o que mudou>" | --resumo-arquivo <x.md>
//        [--medidas medidas/L05-R16.md] [--filmagem "Pexels 7550558 · RDNE Stock project · licença Pexels"] [--teste "<pasta do teste>"]
//   node recadastro.js enviar --primeiro --codigo L21 --novo <id do novos.json> --resumo "<o que foi cadastrado>" [--real …]
//   node recadastro.js enviar --arte "<pasta do rascunho com estilo.json, estilo.md, modelo.svg e previa.jpg>" --novo <id>
//        --resumo "<o que bateu e o que não>" [--comparar <lado a lado.jpg>]
//   node recadastro.js lista
//
// Cria (ou atualiza, se já houver um recadastro aberto da mesma ficha) banco-visual/recadastros/<id>/ com:
//   real.mp4 (prévia real candidata no formato do banco: 480/640 px, 30 qps, som leve, até 15 s),
//   lado-a-lado.mp4 (referência × recriação) e tira.jpg, e o item em recadastros/recadastros.json.
// O editor aprova no EditClau (a real vai para previews/real/<código>.mp4), pede ajuste ou recusa.
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const args = process.argv.slice(2), cmd = args[0];
const opt = (n, d) => { const i = args.indexOf("--" + n); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const sair = (m) => { console.error("ERRO: " + m); process.exit(1); };
const lerJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const CONFIG = lerJson(path.join(__dirname, "editclau.config.json"), {});
const BANCO = CONFIG.banco || path.join(os.homedir(), ".claude", "skills", "banco-visual");
const DIR = path.join(BANCO, "recadastros"), FILE = path.join(DIR, "recadastros.json");
const ffmpeg = (a) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a], { windowsHide: true });
const novoId = () => "rc" + Date.now().toString(36);

function copiarPasta(de, para) { // à mão: o cpSync do Node falha em alguns PCs com acento no caminho
  fs.mkdirSync(para, { recursive: true });
  for (const e of fs.readdirSync(de, { withFileTypes: true })) {
    if (e.isDirectory()) copiarPasta(path.join(de, e.name), path.join(para, e.name));
    else fs.copyFileSync(path.join(de, e.name), path.join(para, e.name));
  }
}

// trava: projeto de teste de ficha só em <banco>/recadastros/_testes/ (fora dali ele aparece em Projetos e na Revisão).
// Vale para o --teste e para o projeto HyperFrames de onde saiu o --real, mesmo sem --teste.
const TESTES = path.join(DIR, "_testes");
const emTestes = (p) => { const r = path.relative(TESTES, path.resolve(p)); return !!r && !r.startsWith("..") && !path.isAbsolute(r); };
const ehProjeto = (d) => { try { return fs.readFileSync(path.join(d, "index.html"), "utf8").includes("data-composition-id"); } catch { return false; } };
function projetoDe(arquivo) {
  for (let d = path.dirname(path.resolve(arquivo)); d !== path.dirname(d); d = path.dirname(d)) if (ehProjeto(d)) return d;
  return null;
}
function travarTeste(teste, real) {
  for (const p of [teste, real && projetoDe(real)]) {
    if (p && !emTestes(p)) sair(`o projeto de teste está fora do banco visual: ${path.resolve(p)}\nMova para ${path.join(TESTES, "teste-<código>-recadastro")} e envie de novo (regras/escanear-referencia.md).`);
  }
}

function enviar() {
  const arte = opt("arte"), primeiro = !!arte || args.includes("--primeiro");
  const estilo = arte ? lerJson(path.join(arte, "estilo.json"), null) || sair("não li o estilo.json em " + arte) : null;
  const codigo = (opt("codigo") || estilo?.codigo || sair("falta --codigo")).toUpperCase();
  if (!/^[A-Z]{1,3}\d{2,3}$/.test(codigo)) sair("código inválido: " + codigo);
  const previa = arte && (["previa.png", "previa.jpg"].find((f) => fs.existsSync(path.join(arte, f))) || sair("falta previa.jpg no rascunho"));
  const real = opt("real") || (primeiro ? null : sair("falta --real (o render do teste)"));
  if (real && !fs.existsSync(real)) sair("não achei " + real);
  travarTeste(opt("teste"), real);
  const resumo = opt("resumo-arquivo") ? fs.readFileSync(opt("resumo-arquivo"), "utf8") : opt("resumo") || sair("falta --resumo (o que foi feito)");
  const lista = lerJson(FILE, []);
  let item = lista.find((x) => x.codigo === codigo && ["aguardando", "ajuste"].includes(x.status));
  const agora = new Date().toISOString();
  if (item) { item.versao = (item.versao || 1) + 1; item.status = "aguardando"; item.reenviado = agora; }
  else {
    if (primeiro && !opt("novo")) sair("falta --novo (o id do item no novos.json)");
    item = { id: novoId(), codigo, versao: 1, status: "aguardando", criado: agora, notas: [] }; lista.push(item);
  }
  if (primeiro) item.primeiro = true;
  if (opt("novo")) item.novo = opt("novo");
  const pasta = path.join(DIR, item.id), rel = (f) => `recadastros/${item.id}/${f}`; fs.mkdirSync(pasta, { recursive: true });
  item.arquivos = {};
  if (arte) {
    const destino = path.join(pasta, "estilo");
    if (path.resolve(arte) !== path.resolve(destino)) { fs.rmSync(destino, { recursive: true, force: true }); copiarPasta(arte, destino); }
    Object.assign(item, { tipo: "arte", nome: estilo.nome || codigo, tom: estilo.tom || "", estilo: rel("estilo") });
    item.arquivos.previa = rel("estilo/" + previa);
  }
  if (real) {
    const de = opt("inicio", "0"), fim = opt("fim");
    ffmpeg(["-ss", de, ...(fim ? ["-to", fim] : ["-t", "15"]), "-i", real, "-vf", "scale='if(gt(iw,ih),640,480)':-2,fps=30",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-ac", "2", "-movflags", "+faststart", path.join(pasta, "real.mp4")]);
    item.arquivos.real = rel("real.mp4");
  }
  const comp = opt("comparar"), imagem = comp && /\.(jpe?g|png|webp)$/i.test(comp);
  if (comp) {
    const nome = "lado-a-lado" + (imagem ? path.extname(comp).toLowerCase() : ".mp4");
    if (imagem) fs.copyFileSync(comp, path.join(pasta, nome));
    else ffmpeg(["-i", comp, "-vf", "scale=-2:'min(720,ih)'", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", "-an", "-movflags", "+faststart", path.join(pasta, nome)]);
    item.arquivos.comparar = rel(nome);
  }
  if (opt("tira")) { const nome = "tira" + path.extname(opt("tira")).toLowerCase(); fs.copyFileSync(opt("tira"), path.join(pasta, nome)); item.arquivos.tira = rel(nome); }
  item.resumo = String(resumo).trim();
  for (const k of ["medidas", "filmagem", "teste"]) if (opt(k)) item[k] = opt(k);
  item.enviado = agora;
  fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(lista, null, 2), "utf8");
  console.log(`${codigo}: ${primeiro ? "primeira versão" : "recadastro"} ${item.id} v${item.versao} enviado para avaliação (${pasta}). O editor aprova em Banco visual, no topo da aba.`);
}

if (cmd === "enviar") enviar();
else if (cmd === "lista") for (const x of lerJson(FILE, [])) console.log(`${x.id}  ${x.codigo}  v${x.versao || 1}  ${x.status}  ${x.enviado || x.criado}${x.novo ? "  novo=" + x.novo : ""}`);
else { const l = fs.readFileSync(__filename, "utf8").split(/\r?\n/); console.log(l.slice(2, l.indexOf('"use strict";')).map((x) => x.replace(/^\/\/ ?/, "")).join("\n")); }
