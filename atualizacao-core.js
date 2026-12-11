// EditClau - Criado por Mateus Silva, 2026
// Quem mudou o quê no Atualizar aplicativo (03/12/2026). Antes, "este PC é mais novo" era decidido pela DATA do arquivo,
// e dava conflito falso. Agora compara o CONTEÚDO em três pontas: aqui, a versão do GitHub que este PC tem (base, de
// editclau-versao.json) e a versão nova. A base vem como a árvore do git (sha de cada arquivo), sem precisar do git.
const fs = require("fs"), path = require("path"), crypto = require("crypto");

const shaBlob = (buf) => crypto.createHash("sha1").update(`blob ${buf.length}\0`).update(buf).digest("hex");
// o mesmo conteúdo só com o fim de linha trocado (CRLF/LF) não é mudança
function iguais(buf, sha) {
  if (shaBlob(buf) === sha) return true;
  if (buf.includes(0)) return false; // binário
  const lf = buf.toString("latin1").replace(/\r\n/g, "\n");
  return [lf, lf.replace(/\n/g, "\r\n")].some((t) => shaBlob(Buffer.from(t, "latin1")) === sha);
}
// app: pasta do programa; novos: { rel: base64 } da versão nova; base: Map(rel → sha) da versão que este PC tem
// trocar: só o GitHub mudou · soAqui: só este PC mudou (fica) · conflitos: os dois mudaram
// mandaGitHub(rel): arquivo em que a versão daqui nunca vale (além de modelos/)
function classificar(app, novos, base, mandaGitHub = () => false) {
  const r = { trocar: [], soAqui: [], conflitos: [] };
  for (const [rel, b64] of Object.entries(novos)) {
    let aqui = null; try { aqui = fs.readFileSync(path.join(app, rel)); } catch {}
    if (aqui === null) { r.trocar.push(rel); continue; }
    const la = Buffer.from(b64, "base64"), shaLa = shaBlob(la), antes = base.get(rel);
    if (iguais(aqui, shaLa)) continue;
    // modelos/ é gerado pelo publicar.js: vale sempre o do GitHub
    if (rel.startsWith("modelos/") || mandaGitHub(rel) || (antes && iguais(aqui, antes))) r.trocar.push(rel);
    else if (antes && iguais(la, antes)) r.soAqui.push(rel);
    else r.conflitos.push(rel);
  }
  return r;
}

// o que saiu do GitHub: estava na versão que este PC tem (base) e não está na nova (doRepo: caminhos dela).
// apagar: aqui continua como veio · soAqui: mexido neste PC (fica). Arquivo que a base não conhece nunca entra.
// Nome que só trocou maiúscula/minúscula não conta: no Windows é o mesmo arquivo que acabou de chegar.
function removidos(app, doRepo, base) {
  const r = { apagar: [], soAqui: [] }, la = new Set(doRepo.map((rel) => rel.toLowerCase()));
  for (const [rel, antes] of base) {
    if (la.has(rel.toLowerCase())) continue;
    let aqui = null; try { aqui = fs.readFileSync(path.join(app, rel)); } catch { continue; }
    (rel.startsWith("modelos/") || iguais(aqui, antes) ? r.apagar : r.soAqui).push(rel);
  }
  return r;
}
// apaga com cópia em bak e tira as pastas que ficarem vazias (nunca a própria app); devolve o que saiu
function apagar(app, rels, bak) {
  const feitos = [], raiz = path.resolve(app);
  for (const rel of rels) {
    const f = path.resolve(raiz, rel);
    if (!f.startsWith(raiz + path.sep)) continue;
    try {
      const copia = path.join(bak, rel); fs.mkdirSync(path.dirname(copia), { recursive: true }); fs.copyFileSync(f, copia);
      fs.rmSync(f, { force: true }); feitos.push(rel);
    } catch { continue; } // em uso ou sem permissão: fica
    for (let d = path.dirname(f); d.startsWith(raiz + path.sep); d = path.dirname(d)) { try { fs.rmdirSync(d); } catch { break; } }
  }
  return feitos;
}

module.exports = { classificar, removidos, apagar, shaBlob, iguais };
