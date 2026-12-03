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
function classificar(app, novos, base) {
  const r = { trocar: [], soAqui: [], conflitos: [] };
  for (const [rel, b64] of Object.entries(novos)) {
    let aqui = null; try { aqui = fs.readFileSync(path.join(app, rel)); } catch {}
    if (aqui === null) { r.trocar.push(rel); continue; }
    const la = Buffer.from(b64, "base64"), shaLa = shaBlob(la), antes = base.get(rel);
    if (iguais(aqui, shaLa)) continue;
    // modelos/ é gerado pelo publicar.js: vale sempre o do GitHub
    if (rel.startsWith("modelos/") || (antes && iguais(aqui, antes))) r.trocar.push(rel);
    else if (antes && iguais(la, antes)) r.soAqui.push(rel);
    else r.conflitos.push(rel);
  }
  return r;
}

module.exports = { classificar, shaBlob, iguais };
