// EditClau no Premiere · Banco de áudio no painel (1.2.0, 12/11/2026): a lista do banco do EditClau para ARRASTAR
// cada som até onde quiser na timeline (ou no painel Projeto). O CEP leva o arquivo quando o dragstart põe o caminho
// em "com.adobe.cep.dnd.file.0"; o Premiere solta no ponto do mouse, como um arquivo vindo do Explorer.
// Clique no ▶ para ouvir. Só leitura: nada aqui grava no EditClau.
(function () {
  const SRV = "http://localhost:4000";
  const $ = (s) => document.querySelector(s);
  const $lista = $("#bl"), $q = $("#bq"), $f = $("#bf"), $info = $("#binfo");
  if (!$lista) return;
  let dados = { list: [], playlists: [] }, tocando = null;
  const audio = new Audio();
  const fmt = (s) => (s == null ? "" : Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"));
  const sem = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  function opcoes() {
    const atual = $f.value, pastas = [...new Set(dados.list.map((a) => a.pasta))].sort((a, b) => a.localeCompare(b, "pt", { numeric: true }));
    $f.innerHTML = `<option value="">Todo o banco</option><option value="fav">★ Favoritos</option>` +
      (dados.playlists.length ? `<optgroup label="Playlists">${dados.playlists.map((p) => `<option value="pl:${p.id}"></option>`).join("")}</optgroup>` : "") +
      `<optgroup label="Pastas">${pastas.map((p) => `<option value="p:"></option>`).join("")}</optgroup>`;
    // textos por textContent (nomes de pasta podem ter < & ")
    const opts = $f.querySelectorAll("optgroup option"); let k = 0;
    dados.playlists.forEach((p) => { opts[k].textContent = p.nome; k++; });
    pastas.forEach((p) => { opts[k].value = "p:" + p; const pt = p.split(" › "); opts[k].textContent = "   ".repeat(pt.length - 1) + pt[pt.length - 1]; opts[k].title = p; k++; });
    $f.value = [...$f.options].some((o) => o.value === atual) ? atual : "";
  }

  function filtrados() {
    const q = sem($q.value).split(/\s+/).filter(Boolean), v = $f.value;
    let l = dados.list;
    if (v === "fav") l = l.filter((a) => a.fav);
    else if (v.startsWith("pl:")) { const pl = dados.playlists.find((p) => p.id === v.slice(3)), s = new Set(pl ? pl.itens : []); l = l.filter((a) => s.has(a.f)); }
    else if (v.startsWith("p:")) { const p = v.slice(2); l = l.filter((a) => a.pasta === p || a.pasta.startsWith(p + " › ")); }
    if (q.length) l = l.filter((a) => { const t = sem(a.name + " " + a.pasta); return q.every((w) => t.includes(w)); });
    return l;
  }

  function desenhar() {
    const l = filtrados(), max = 300;
    $info.textContent = l.length ? `${l.length} som(ns)${l.length > max ? ` · mostrando ${max}, refine a busca` : ""} · arraste para a timeline` : "Nada encontrado";
    const rolagem = $lista.scrollTop; $lista.innerHTML = "";
    l.slice(0, max).forEach((a) => {
      const li = document.createElement("li");
      li.className = "som" + (tocando === a.f ? " toc" : ""); li.draggable = true; li.title = a.f;
      li.innerHTML = `<button class="play" title="Ouvir"></button><div class="nm"><b></b><span></span></div><span class="dur"></span>`;
      li.querySelector(".play").textContent = tocando === a.f ? "❚❚" : "▶";
      li.querySelector("b").textContent = (a.fav ? "★ " : "") + a.name;
      li.querySelector(".nm span").textContent = a.pasta;
      li.querySelector(".dur").textContent = fmt(a.dur);
      li.addEventListener("dragstart", (e) => {
        e.dataTransfer.effectAllowed = "copy";
        e.dataTransfer.setData("com.adobe.cep.dnd.file.0", a.f);
        e.dataTransfer.setData("text/plain", a.f);
        li.classList.add("arr");
      });
      li.addEventListener("dragend", () => li.classList.remove("arr"));
      li.querySelector(".play").onclick = () => {
        if (tocando === a.f) { audio.pause(); tocando = null; }
        else { audio.src = `${SRV}/api/premiere/ouvir?f=${encodeURIComponent(a.f)}`; audio.play().catch(() => {}); tocando = a.f; }
        desenhar();
      };
      $lista.appendChild(li);
    });
    $lista.scrollTop = rolagem;
  }

  async function carregar(forcar) {
    try {
      dados = await fetch(`${SRV}/api/premiere/banco${forcar ? "?atualizar=1" : ""}`, { cache: "no-store" }).then((r) => r.json());
      if (!Array.isArray(dados.list)) throw new Error();
      const assinatura = JSON.stringify(dados); if (assinatura === carregar.ultima) return; carregar.ultima = assinatura;
      opcoes(); desenhar();
    } catch { $info.textContent = "Não consegui ler o Banco de áudio (o EditClau está ligado?)"; }
  }
  audio.onended = () => { tocando = null; desenhar(); };
  $q.oninput = desenhar; $f.onchange = desenhar;
  $("#batu").onclick = () => carregar(true);
  carregar(false);
  // favoritos e playlists mudam no EditClau: relê a cada 30 s (o servidor guarda a varredura das pastas por 1 min)
  setInterval(() => { if (!document.hidden) carregar(false); }, 30000);
})();
