// EditClau - Criado por Mateus Silva, 2026
// Abrir pasta ou mostrar arquivo no Explorador (16/12/2026). O servidor roda escondido, e o Windows não deixa um programa de
// fundo pôr janela na frente: o explorer.exe aberto daqui nasce atrás do EditClau. Quando o pedido vem da janela própria
// (cabeçalho X-EditClau-Janela, posto pelo public/aplicativo.js), a resposta leva X-EditClau-Abrir e quem abre é a janela
// (janela/main.js), que está em primeiro plano. No navegador e no painel do Premiere, abre daqui como sempre.
"use strict";
const path = require("path");
const { spawn } = require("child_process");

const daJanela = (req) => !!req?.headers?.["x-editclau-janela"];
const cabecalho = (res, p, sel) => res.setHeader("X-EditClau-Abrir", encodeURIComponent(JSON.stringify({ p: path.resolve(p), sel: !!sel })));
const peloWindows = (p, sel) => spawn("explorer.exe", p ? (sel ? ["/select,", p] : [p]) : [], { detached: true }).on("error", () => {}).unref();

// na resposta de um clique. selecionar: abre a pasta do arquivo com ele marcado
function abrir(req, res, p, selecionar = false) {
  if (p && daJanela(req) && !res.headersSent) return void cabecalho(res, p, selecionar);
  peloWindows(p, selecionar);
}

// no fim de um trabalho demorado (não há resposta de clique): espera a janela consultar o servidor; sem consulta, abre daqui
let vista = 0, fila = null;
function abrirAoTerminar(p) {
  if (Date.now() - vista > 15000) return peloWindows(p, false);
  if (fila) { clearTimeout(fila.t); peloWindows(fila.p, false); }
  fila = { p, t: setTimeout(() => { fila = null; peloWindows(p, false); }, 8000) };
}
// chamada no começo de todo pedido ao servidor
function entregar(req, res, rota) {
  if (!daJanela(req)) return;
  vista = Date.now();
  if (!fila || req.method !== "GET" || !rota.startsWith("/api/")) return;
  clearTimeout(fila.t); cabecalho(res, fila.p, false); fila = null;
}

module.exports = { abrir, abrirAoTerminar, entregar };
