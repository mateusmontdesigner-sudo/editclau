// EditClau no Premiere: busca no servidor local a fila de áudios pedidos no Banco de áudio e insere cada um
// na sequência aberta (host.jsx). Sem bibliotecas: o evalScript vem direto do CEP.
// Roda em dois lugares: na conexão invisível (conexao.html, sem janela, liga sozinha com o Premiere) e no painel
// (index.html, opcional, mostra o status e os últimos sons). O servidor entrega cada som uma vez só.
const SERVIDOR = "http://localhost:4000", VERSAO = "1.8.0";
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

async function ciclo() {
  if (ocupado) return; ocupado = true;
  try {
    const resp = await fetch(ecUrl(`${SERVIDOR}/api/premiere/fila?v=${VERSAO}&de=${comJanela ? "painel" : "conexao"}`), { cache: "no-store" });
    if (resp.status === 403) return status("off", "Sem a chave do EditClau: religue o EditClau e reabra o painel");
    const fila = await resp.json();
    status("on", "Conectado ao EditClau");
    for (const it of fila) {
      const r = String(await evalScript(`editclauInserir(${literal(it.f)}, ${Number(it.dur) || 0})`) || "erro|sem resposta do Premiere");
      const i = r.indexOf("|"), tipo = i < 0 ? "erro" : r.slice(0, i), msg = i < 0 ? r : r.slice(i + 1);
      mostrar(it.nome, tipo, msg);
      await fetch(ecUrl(`${SERVIDOR}/api/premiere/feito`), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ id: it.id, ok: tipo === "ok", tipo, msg }) }).catch(() => {});
    }
  } catch {
    status("off", "EditClau desligado (localhost:4000)");
  } finally { ocupado = false; }
}
// painel aberto: garante que a conexão invisível também está ligada (se o Premiere não a ligou ao abrir,
// abrir o painel uma vez liga; depois o painel pode ser fechado que a conexão continua)
if (comJanela) { try { window.__adobe_cep__.requestOpenExtension("com.editclau.premiere.conexao", ""); } catch (e) {} }
setInterval(ciclo, 1000); ciclo();
