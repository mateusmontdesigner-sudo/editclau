// Quantos processos o render usa neste computador, medido na hora (19/12/2026).
const os = require("os"), fs = require("fs"), path = require("path");
const GB = 2 ** 30;

// filter: blur animado sai atrasado quando o render divide os quadros entre vários Chrome (regras/codigo.md, "Render com
// 1 worker"): na dúvida (qualquer desfoque no código do projeto), fica 1.
function temDesfoque(dir, nivel = 0) {
  let itens; try { itens = fs.readdirSync(dir, { withFileTypes: true }); } catch { return true; }
  return itens.some((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return nivel < 5 && !/^(node_modules|vendor|renders|storyboard|revisao-midia|\..*)$/i.test(e.name) && temDesfoque(p, nivel + 1);
    if (!/\.(html|css|js|svg)$/i.test(e.name) || /\.min\.js$/i.test(e.name)) return false;
    try { return /blur\(|feGaussianBlur/i.test(fs.readFileSync(p, "utf8")); } catch { return true; }
  });
}
// processos do Chrome no render: 2 (cerca de um terço mais rápido) só sem desfoque e com folga de memória na hora
const workers = (dir) => (os.freemem() >= 3.5 * GB && os.cpus().length >= 8 && !temDesfoque(dir) ? 2 : 1);

module.exports = { workers, temDesfoque };
