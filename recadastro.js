#!/usr/bin/env node
// EditClau - Criado por Mateus Silva, 2026
// recadastro.js — envia uma ficha refeita pelo método de escaneamento (regras/escanear-referencia.md) para o editor
// aprovar no Banco visual do EditClau. Só Node + ffmpeg (spawn direto; nada que o antivírus barre).
//
//   node recadastro.js enviar --codigo L05 --real <render do teste.mp4> [--inicio s --fim s]
//        [--comparar <lado a lado.mp4>] [--tira <tira.jpg>] --resumo "<o que mudou>" | --resumo-arquivo <x.md>
//        [--medidas medidas/L05-R16.md] [--filmagem "Pexels 7550558 · RDNE Stock project · licença Pexels"] [--teste "<pasta do teste>"]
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

function enviar() {
  const codigo = (opt("codigo") || sair("falta --codigo")).toUpperCase();
  if (!/^[A-Z]{1,3}\d{2,3}$/.test(codigo)) sair("código inválido: " + codigo);
  const real = opt("real") || sair("falta --real (o render do teste)");
  if (!fs.existsSync(real)) sair("não achei " + real);
  const resumo = opt("resumo-arquivo") ? fs.readFileSync(opt("resumo-arquivo"), "utf8") : opt("resumo") || sair("falta --resumo (o que mudou na ficha)");
  const lista = lerJson(FILE, []);
  let item = lista.find((x) => x.codigo === codigo && ["aguardando", "ajuste"].includes(x.status));
  const agora = new Date().toISOString();
  if (item) { item.versao = (item.versao || 1) + 1; item.status = "aguardando"; item.reenviado = agora; }
  else { item = { id: novoId(), codigo, versao: 1, status: "aguardando", criado: agora, notas: [] }; lista.push(item); }
  const pasta = path.join(DIR, item.id); fs.mkdirSync(pasta, { recursive: true });
  const ini = opt("inicio", "0"), fim = opt("fim");
  ffmpeg(["-ss", ini, ...(fim ? ["-to", fim] : ["-t", "15"]), "-i", real, "-vf", "scale='if(gt(iw,ih),640,480)':-2,fps=30",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-ac", "2", "-movflags", "+faststart", path.join(pasta, "real.mp4")]);
  item.arquivos = { real: `recadastros/${item.id}/real.mp4` };
  if (opt("comparar")) {
    ffmpeg(["-i", opt("comparar"), "-vf", "scale=-2:'min(720,ih)'", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", "-an", "-movflags", "+faststart", path.join(pasta, "lado-a-lado.mp4")]);
    item.arquivos.comparar = `recadastros/${item.id}/lado-a-lado.mp4`;
  }
  if (opt("tira")) { fs.copyFileSync(opt("tira"), path.join(pasta, "tira" + path.extname(opt("tira")).toLowerCase())); item.arquivos.tira = `recadastros/${item.id}/tira${path.extname(opt("tira")).toLowerCase()}`; }
  item.resumo = String(resumo).trim();
  for (const k of ["medidas", "filmagem", "teste"]) if (opt(k)) item[k] = opt(k);
  item.enviado = agora;
  fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(lista, null, 2), "utf8");
  console.log(`${codigo}: recadastro ${item.id} v${item.versao} enviado para aprovação (${pasta}). O editor aprova em Banco visual, no topo da aba da ficha.`);
}

if (cmd === "enviar") enviar();
else if (cmd === "lista") for (const x of lerJson(FILE, [])) console.log(`${x.id}  ${x.codigo}  v${x.versao || 1}  ${x.status}  ${x.enviado || x.criado}`);
else console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 14).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
