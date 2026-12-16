// EditClau - Criado por Mateus Silva, 2026
// Atualizar pelo GitHub (30/11/2026): o programa padrão mora num repositório público do GitHub. Este módulo confere a
// versão mais nova, baixa o zip daquele commit e devolve os arquivos para o server.js aplicar (mesma regra do Importar).
// Só Node (https + zipper.js), nenhum programa externo (regra do antivírus). Repositório público: sem login.
const https = require("https"), fs = require("fs"), path = require("path");
const { extrairZip } = require("./zipper");

// "dono/nome", "https://github.com/dono/nome(.git)" ou "github.com/dono/nome" → "dono/nome"
function repoDe(txt) {
  const m = String(txt || "").trim().match(/^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/i);
  return m ? `${m[1]}/${m[2]}` : null;
}

const CAB = { "User-Agent": "EditClau-atualizador", Accept: "application/vnd.github+json" };
// Consulta repetida só confere se mudou (ETag): resposta 304 não conta no limite do GitHub
const ETAGS = new Map();
// GET com redirecionamento; sem destino devolve o JSON, com destino grava o arquivo (onProgresso(baixado, total))
function pegar(url, { destino, onProgresso, saltos = 5, tempo = 60000 } = {}) {
  return new Promise((ok, falha) => {
    const cache = !destino && url.startsWith("https://api.github.com/") ? ETAGS.get(url) : null;
    const req = https.get(url, { headers: cache ? { ...CAB, "If-None-Match": cache.etag } : CAB }, (res) => {
      if (res.statusCode === 304 && cache) { res.resume(); return ok(cache.json); }
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && saltos > 0) {
        res.resume(); return ok(pegar(new URL(res.headers.location, url).toString(), { destino, onProgresso, saltos: saltos - 1, tempo }));
      }
      if (res.statusCode !== 200) {
        let corpo = ""; res.on("data", (d) => { if (corpo.length < 2000) corpo += d; });
        res.on("end", () => {
          const limite = res.statusCode === 403 && /rate limit/i.test(corpo);
          const reset = +res.headers["x-ratelimit-reset"] * 1000 || 0;
          falha(Object.assign(new Error(limite ? "o GitHub limitou as consultas deste PC por uma hora; tente mais tarde"
            : res.statusCode === 404 ? "repositório não encontrado (confira o link e se ele é público)" : `o GitHub respondeu ${res.statusCode}`), { code: res.statusCode, limite, reset }));
        });
        return;
      }
      if (!destino) { const partes = []; res.on("data", (d) => partes.push(d)); res.on("end", () => { try { const json = JSON.parse(Buffer.concat(partes).toString("utf8")); if (res.headers.etag && url.startsWith("https://api.github.com/")) ETAGS.set(url, { etag: res.headers.etag, json }); ok(json); } catch (e) { falha(e); } }); return; }
      const total = +res.headers["content-length"] || 0; let baixado = 0;
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      const out = fs.createWriteStream(destino + ".parcial");
      res.on("data", (d) => { baixado += d.length; onProgresso && onProgresso(baixado, total); });
      res.pipe(out);
      out.on("finish", () => out.close(() => { try { fs.renameSync(destino + ".parcial", destino); ok(destino); } catch (e) { falha(e); } }));
      out.on("error", falha); res.on("error", falha);
    });
    req.setTimeout(tempo, () => req.destroy(new Error("o GitHub não respondeu (sem internet?)")));
    req.on("error", (e) => falha(/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT/.test(e.code || "") ? new Error("sem conexão com o GitHub (confira a internet)") : e));
  });
}

// versão mais nova do ramo e, se der, o que mudou desde a daqui (mensagens dos commits)
async function verificar(repo, shaLocal, ramo = "main") {
  const c = await pegar(`https://api.github.com/repos/${repo}/commits/${ramo}`);
  const r = { repo, sha: c.sha, data: c.commit?.committer?.date || c.commit?.author?.date || null, mensagem: String(c.commit?.message || "").split("\n")[0], atual: !!shaLocal && shaLocal === c.sha, novidades: [] };
  if (shaLocal && !r.atual) {
    try {
      const cmp = await pegar(`https://api.github.com/repos/${repo}/compare/${shaLocal}...${c.sha}`);
      r.novidades = (cmp.commits || []).map((x) => String(x.commit?.message || "").split("\n")[0]).filter(Boolean).reverse().slice(0, 30);
      r.arquivosMudam = (cmp.files || []).length;
    } catch {}
  }
  return r;
}

// baixa o zip do commit e extrai numa pasta temporária; devolve a pasta com os arquivos (o zip do GitHub tem uma pasta-raiz)
async function baixar(repo, sha, pastaTmp, onProgresso) {
  fs.rmSync(pastaTmp, { recursive: true, force: true });
  const zip = path.join(pastaTmp, "programa.zip"), dest = path.join(pastaTmp, "x");
  await pegar(`https://codeload.github.com/${repo}/zip/${sha}`, { destino: zip, onProgresso: (b, t) => onProgresso && onProgresso("baixar", b, t), tempo: 120000 });
  await extrairZip(zip, dest, { onProgresso: (p) => onProgresso && onProgresso("extrair", p) });
  const itens = fs.readdirSync(dest, { withFileTypes: true });
  return itens.length === 1 && itens[0].isDirectory() ? path.join(dest, itens[0].name) : dest;
}

module.exports = { repoDe, verificar, baixar, pegar };
