// EditClau - Criado por Mateus Silva, 2026
// Confere se uma exportação registrada no REVISAO.json ainda existe e está completa (01/12/2026).
// O registro (exportacao.mp4 / faixas / parciais) diz o que saiu, mas a pasta pode ter sido esvaziada por uma exportação
// nova cancelada ou com erro (o exportador limpa a pasta "Faixas …" ao começar), e o MP4 final pode ter sido regravado
// por um render que não terminou. A tag "Exportado" só vale quando o arquivo/pasta está lá, completo.
const fs = require("fs");
const path = require("path");

// faixas: a pasta existe e tem o que o exportador grava no fim (LEIA-ME.md; no Premiere também o XML, no CapCut as camadas)
function faixasOk(x) {
  if (!x || !x.pasta) return true; // registro antigo sem pasta: sem como conferir, fica como está
  let lista;
  try { lista = fs.readdirSync(x.pasta); } catch { return false; }
  if (lista.includes("LEIA-ME.md")) return true;
  return x.editor === "capcut" ? lista.some((f) => /\.(mov|mp4)$/i.test(f)) : lista.some((f) => /\.xml$/i.test(f));
}

// MP4 final: o arquivo existe, não está vazio e não foi regravado depois do registro (render novo que não terminou ou foi
// cancelado). Marcado à mão ("entregue fora do EditClau") e registro sem arquivo valem como estão.
const FOLGA_MP4 = 10 * 60 * 1000;
function mp4Ok(m) {
  if (!m || m.manual || !m.arquivo) return true;
  let st;
  try { st = fs.statSync(m.arquivo); } catch { return false; }
  if (!st.isFile() || st.size <= 0) return false;
  const em = Date.parse(m.em) || 0;
  return !em || st.mtimeMs <= em + FOLGA_MP4;
}

module.exports = { faixasOk, mp4Ok };
