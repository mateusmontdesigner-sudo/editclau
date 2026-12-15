// EditClau no Premiere: busca no servidor local a fila de áudios pedidos no Banco de áudio e insere cada um
// na sequência aberta (host.jsx). Sem bibliotecas: o evalScript vem direto do CEP.
// Roda em dois lugares: na conexão invisível (conexao.html, sem janela, liga sozinha com o Premiere) e no painel
// (index.html, opcional, mostra o status e os últimos sons). O servidor entrega cada som uma vez só.
const SERVIDOR = "http://localhost:4000", VERSAO = "1.9.0";
// a chave que o EditClau grava neste PC: sem ela o servidor recusa (um site aberto no navegador não alcança o arquivo)
function ecChave() {
  try {
    const pasta = decodeURI(window.__adobe_cep__.getSystemPath("userData")).replace(/^file:\/*(?=[A-Za-z]:)/, "");
    const r = window.cep.fs.readFile(pasta + "/EditClau/painel-chave.txt");
    return r.err ? "" : String(r.data).trim();
  } catch (e) { return ""; }
}
const ecUrl = (u) => u + (u.indexOf("?") < 0 ? "?" : "&") + "k=" + ecChave();
const $st = document.getElementById("st"), $lista = document.getElementById("lista");
const comJanela = !!$st;
let ocupado = false;

const status = (cls, txt) => { if (!$st) return; $st.className = "st " + cls; $st.lastElementChild.textContent = txt; };
// caminhos com acento chegam inteiros ao ExtendScript como \uXXXX
const literal = (s) => JSON.stringify(s).replace(/[\u007f-￿]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
const evalScript = (code) => new Promise((ok) => window.__adobe_cep__.evalScript(code, ok));
const mostrar = (nome, tipo, msg) => {
  if (!$lista) return;
  const li = document.createElement("li"); li.className = tipo;
  li.innerHTML = "<b></b><span></span>"; li.firstChild.textContent = nome; li.lastChild.textContent = msg; li.title = msg;
  $lista.prepend(li); while ($lista.children.length > 6) $lista.lastChild.remove();
};

let nCiclo = 0, varrendo = false, projetoVisto = "", vistos = {}, ausentes = {}, ultima = { lista: [], total: 0, projeto: "" };
const normP = (x) => String(x || "").replace(/\//g, "\\").toLowerCase();
async function apagarRecorte(f) {
  try { await fetch(ecUrl(`${SERVIDOR}/api/premiere/recorte-apagar`), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ f }) }); } catch (e) {}
}
// Recortes do EditClau: o que ainda está na pasta temporária vai para a pasta do projeto (host.jsx); o que sumiu do projeto (clipe
// removido, ou desfeito com Ctrl+Z) é apagado da pasta. Só confia no "sumiu" depois de duas varreduras seguidas, no mesmo projeto e com
// o projeto não vazio (projeto recarregando não apaga nada). forcar = varrer já (usado pelo player antes de descartar um corte).
async function varrerRecortes(forcar) {
  if (varrendo) return null;
  varrendo = true;
  try {
    const t = await fetch(ecUrl(`${SERVIDOR}/api/premiere/temporarios`), { cache: "no-store" }).then((x) => x.json()).catch(() => null);
    if (!t || !t.dir) return null;
    const precisa = forcar || window.ecCorteAtivo || (t.arquivos && t.arquivos.length) || Object.keys(vistos).length || nCiclo <= 3;
    if (!precisa) return null;
    const r = String((await evalScript(`editclauVarrerRecortes(${literal(t.dir)}, "Recortes EditClau")`)) || ""), p = r.split("|");
    if (p.length < 5) return null;
    const n = parseInt(p[0], 10) || 0, falhas = parseInt(p[1], 10) || 0, total = parseInt(p[2], 10) || 0, projeto = p[3], lista = p.slice(4).join("|").split("\n").filter(Boolean);
    if (n > 0) mostrar("Recorte do EditClau", "ok", n + " recorte(s) levado(s) para a pasta Recortes EditClau, ao lado do projeto");
    else if (falhas > 0) mostrar("Recorte do EditClau", "erro", "não consegui levar " + falhas + " recorte(s) para a pasta do projeto");
    ultima = { lista, total, projeto };
    if (projeto !== projetoVisto) { projetoVisto = projeto; vistos = {}; ausentes = {}; }
    if (projeto && total > 0) {
      const agora = {}; lista.forEach((x) => { agora[normP(x)] = x; });
      for (const k in agora) { vistos[k] = agora[k]; delete ausentes[k]; }
      for (const k in vistos) {
        if (agora[k]) continue;
        ausentes[k] = (ausentes[k] || 0) + 1;
        if (ausentes[k] >= 2) {
          const f = vistos[k]; delete vistos[k]; delete ausentes[k];
          await apagarRecorte(f);
          mostrar("Recorte removido", "ok", "saiu do projeto, então o arquivo também saiu da pasta");
        }
      }
    }
    return ultima;
  } catch (e) { return null; } finally { varrendo = false; }
}

async function ciclo() {
  if (ocupado) return; ocupado = true;
  try {
    const resp = await fetch(ecUrl(`${SERVIDOR}/api/premiere/fila?v=${VERSAO}&de=${comJanela ? "painel" : "conexao"}`), { cache: "no-store" });
    if (resp.status === 403) return status("off", "Sem a chave do EditClau: religue o EditClau e reabra o painel");
    const fila = await resp.json();
    status("on", "Conectado ao EditClau");
    for (const it of fila) {
      let arq = it.f, falha = "";
      if (it.fim != null) { // trecho marcado no EditClau: corta ao lado do projeto do Premiere e insere o corte
        try {
          const projeto = String((await evalScript("editclauPastaProjeto()")) || "").replace(/^EvalScript error\.?$/, "");
          const c = await fetch(ecUrl(`${SERVIDOR}/api/premiere/recorte`), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ f: it.f, ini: it.ini, fim: it.fim, projeto }) }).then((x) => x.json());
          if (c.f) arq = c.f; else falha = c.erro || "não cortou o trecho";
        } catch (e) { falha = "não cortou o trecho"; }
      }
      const r = falha ? "erro|" + falha : String(await evalScript(`editclauInserir(${literal(arq)}, ${Number(it.dur) || 0})`) || "erro|sem resposta do Premiere");
      const i = r.indexOf("|"), tipo = i < 0 ? "erro" : r.slice(0, i), msg = i < 0 ? r : r.slice(i + 1);
      mostrar(it.nome, tipo, msg);
      await fetch(ecUrl(`${SERVIDOR}/api/premiere/feito`), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ id: it.id, ok: tipo === "ok", tipo, msg }) }).catch(() => {});
    }
    if (++nCiclo % 3 === 0) await varrerRecortes();
  } catch {
    status("off", "EditClau desligado (localhost:4000)");
  } finally { ocupado = false; }
}
// painel aberto: garante que a conexão invisível também está ligada (se o Premiere não a ligou ao abrir,
// abrir o painel uma vez liga; depois o painel pode ser fechado que a conexão continua)
if (comJanela) { try { window.__adobe_cep__.requestOpenExtension("com.editclau.premiere.conexao", ""); } catch (e) {} }
setInterval(ciclo, 1000); ciclo();
