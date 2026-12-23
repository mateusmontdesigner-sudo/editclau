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
function pegar(url, { destino, onProgresso, saltos = 5, tempo = 60000, texto } = {}) {
  return new Promise((ok, falha) => {
    const cache = !destino && url.startsWith("https://api.github.com/") ? ETAGS.get(url) : null;
    const req = https.get(url, { headers: texto ? { "User-Agent": CAB["User-Agent"] } : cache ? { ...CAB, "If-None-Match": cache.etag } : CAB }, (res) => {
      if (res.statusCode === 304 && cache) { res.resume(); return ok(cache.json); }
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && saltos > 0) {
        res.resume(); return ok(pegar(new URL(res.headers.location, url).toString(), { destino, onProgresso, saltos: saltos - 1, tempo, texto }));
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
      if (!destino) { const partes = []; res.on("data", (d) => partes.push(d)); res.on("end", () => { try { const corpo = Buffer.concat(partes).toString("utf8"); if (texto) return ok(corpo); const json = JSON.parse(corpo); if (res.headers.etag && url.startsWith("https://api.github.com/")) ETAGS.set(url, { etag: res.headers.etag, json }); ok(json); } catch (e) { falha(e); } }); return; }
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

// Commits mais novos pelo feed público do GitHub: não entra no limite de 60 consultas por hora da API (sem login, até
// a resposta "nada mudou" conta, e o limite é do IP inteiro). Traz os últimos 20, do mais novo ao mais velho.
const semXml = (t) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
function lerFeed(xml) {
  return xml.split("<entry>").slice(1).map((e) => ({
    sha: (e.match(/Commit\/([0-9a-f]{40})/) || [])[1],
    data: (e.match(/<updated>([^<]+)<\/updated>/) || [])[1] || null,
    mensagem: semXml(((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "").trim().split("\n")[0]),
  })).filter((c) => c.sha);
}

// versão mais nova do ramo e o que mudou desde a daqui (mensagens dos commits)
async function verificar(repo, shaLocal, ramo = "main") {
  const lista = lerFeed(await pegar(`https://github.com/${repo}/commits/${ramo}.atom`, { texto: true }));
  if (!lista.length) throw new Error("o GitHub não devolveu a lista de versões");
  const c = lista[0];
  const r = { repo, sha: c.sha, data: c.data, mensagem: c.mensagem, atual: !!shaLocal && shaLocal === c.sha, novidades: [] };
  if (shaLocal && !r.atual) {
    const daqui = lista.findIndex((x) => x.sha === shaLocal);
    r.novidades = lista.slice(0, daqui < 0 ? lista.length : daqui).map((x) => x.mensagem).filter(Boolean);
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
