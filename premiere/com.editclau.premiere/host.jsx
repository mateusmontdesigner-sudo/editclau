// EditClau no Premiere (ExtendScript). O painel chama editclauInserir com o caminho do áudio vindo do Banco de áudio:
// importa para a pasta "EditClau · Áudio" do projeto e coloca na agulha da sequência aberta, numa trilha de áudio livre.
var EDITCLAU_BIN = "EditClau \u00b7 \u00c1udio";

function editclauBin(raiz, nome) {
  for (var i = 0; i < raiz.children.numItems; i++) {
    var c = raiz.children[i];
    if (c.type === ProjectItemType.BIN && c.name === nome) return c;
  }
  return raiz.createBin(nome);
}

function editclauNorm(p) { return String(p || "").replace(/\//g, "\\").toLowerCase(); }

function editclauAchar(bin, caminho) {
  var alvo = editclauNorm(caminho);
  for (var i = bin.children.numItems - 1; i >= 0; i--) {
    var c = bin.children[i];
    try { if (c.type === ProjectItemType.CLIP && editclauNorm(c.getMediaPath()) === alvo) return c; } catch (e) {}
  }
  return null;
}

// trilha sem clipe nenhum entre ini e fim (segundos) e sem cadeado
function editclauLivre(tr, ini, fim) {
  try { if (tr.isLocked()) return false; } catch (e) {}
  for (var i = 0; i < tr.clips.numItems; i++) {
    var c = tr.clips[i];
    if (c.start.seconds < fim - 0.001 && c.end.seconds > ini + 0.001) return false;
  }
  return true;
}

function editclauTc(s) {
  var p = function (n) { return (n < 10 ? "0" : "") + n; };
  s = Math.max(0, Math.round(s));
  return p(Math.floor(s / 3600)) + ":" + p(Math.floor(s / 60) % 60) + ":" + p(s % 60);
}

// pasta onde o projeto aberto está salvo (os trechos de áudio recortados vão para uma pasta ao lado dele); "" se ainda não foi salvo
function editclauPastaProjeto() {
  try {
    var p = app.project && app.project.path ? String(app.project.path) : "";
    if (!p) return "";
    var f = new File(p);
    return f.parent ? f.parent.fsName : "";
  } catch (e) { return ""; }
}

// todos os clipes (não pastas) do projeto, em lista
function editclauClipes(bin, out) {
  for (var i = 0; i < bin.children.numItems; i++) {
    var c = bin.children[i];
    if (c.type === ProjectItemType.BIN) editclauClipes(c, out);
    else if (c.type === ProjectItemType.CLIP) out.push(c);
  }
}

// Varre o projeto aberto: (1) leva para a pasta do projeto os recortes do EditClau que ainda estão na pasta temporária (copia, religa o
// clipe com changeMediaPath, confere e só então apaga o temporário); (2) lista os recortes que estão no projeto, para o painel saber
// quando o clipe foi removido (ele apaga o arquivo da pasta). Devolve "movidos|falhas|totalClipes|caminhoDoProjeto|lista (uma por linha)".
function editclauVarrerRecortes(tempDir, nomePasta) {
  try {
    var proj = app.project;
    if (!proj || !proj.rootItem) return "0|0|0||";
    var pre = editclauNorm(tempDir).replace(/\\+$/, "") + "\\";
    var clipes = [];
    editclauClipes(proj.rootItem, clipes);
    var pai = proj.path ? new File(proj.path).parent : null;
    if (!pai) { // projeto ainda sem salvar: nada se move, mas o painel precisa saber quais recortes já estão nele (para não apagá-los)
      var soTemp = [];
      for (var j = 0; j < clipes.length; j++) { try { var q = String(clipes[j].getMediaPath()); if (editclauNorm(q).indexOf(pre) === 0) soTemp.push(q); } catch (e) {} }
      return "0|0|" + clipes.length + "||" + soTemp.join("\n");
    }
    var raizRec = editclauNorm(pai.fsName) + "\\" + editclauNorm(nomePasta) + "\\";
    var movidos = 0, falhas = 0, lista = [];
    for (var i = 0; i < clipes.length; i++) {
      var c = clipes[i], mp = "";
      try { mp = String(c.getMediaPath()); } catch (e) { continue; }
      if (editclauNorm(mp).indexOf(pre) === 0) {
        var rel = mp.substr(pre.length), partes = rel.split("\\");
        var tipo = partes.length > 1 ? partes[0] : "\u00c1udio", nome = partes[partes.length - 1];
        var raiz = new Folder(pai.fsName + "\\" + nomePasta), dest = new Folder(raiz.fsName + "\\" + tipo);
        if (!raiz.exists) raiz.create();
        if (!dest.exists) dest.create();
        var arq = new File(dest.fsName + "\\" + nome), origem = new File(mp);
        if (!arq.exists && !origem.copy(arq.fsName)) { falhas++; continue; }
        try { c.changeMediaPath(arq.fsName, true); } catch (e) { falhas++; continue; }
        var depois = ""; try { depois = String(c.getMediaPath()); } catch (e) {}
        if (editclauNorm(depois) !== editclauNorm(arq.fsName)) { falhas++; continue; }
        movidos++; mp = depois;
        try { origem.remove(); } catch (e) {}
      }
      if (editclauNorm(mp).indexOf(raizRec) === 0) lista.push(mp);
    }
    return movidos + "|" + falhas + "|" + clipes.length + "|" + proj.path + "|" + lista.join("\n");
  } catch (e) {
    return "0|0|0||";
  }
}

// devolve "ok|mensagem", "bin|mensagem" (só importou) ou "erro|mensagem"
function editclauInserir(caminho, dur) {
  try {
    var proj = app.project;
    if (!proj || !proj.rootItem) return "erro|Nenhum projeto aberto no Premiere";
    var f = new File(caminho);
    if (!f.exists) return "erro|Arquivo n\u00e3o encontrado: " + caminho;
    var bin = editclauBin(proj.rootItem, EDITCLAU_BIN);
    var item = editclauAchar(bin, caminho);
    if (!item) { proj.importFiles([f.fsName], true, bin, false); item = editclauAchar(bin, f.fsName) || editclauAchar(bin, caminho); }
    if (!item) return "erro|O Premiere n\u00e3o importou o arquivo";
    var seq = proj.activeSequence;
    if (!seq) return "bin|Importado em \u201c" + EDITCLAU_BIN + "\u201d (abra uma sequ\u00eancia para inserir na agulha)";
    var t = seq.getPlayerPosition().seconds;
    dur = Number(dur) || 0;
    if (!dur) { try { dur = item.getOutPoint(4).seconds - item.getInPoint(4).seconds; } catch (e) { dur = 1; } }
    var tracks = seq.audioTracks, alvo = -1;
    for (var i = 0; i < tracks.numTracks; i++) { if (editclauLivre(tracks[i], t, t + dur)) { alvo = i; break; } }
    if (alvo < 0) {
      // nenhuma trilha livre na agulha: cria uma trilha de áudio no fim
      try { app.enableQE(); qe.project.getActiveSequence().addTracks(0, 0, 1, 1, tracks.numTracks, 0, 0); } catch (e) {}
      tracks = seq.audioTracks;
      if (editclauLivre(tracks[tracks.numTracks - 1], t, t + dur)) alvo = tracks.numTracks - 1;
    }
    if (alvo < 0) return "bin|Sem trilha de \u00e1udio livre na agulha: ficou em \u201c" + EDITCLAU_BIN + "\u201d";
    tracks[alvo].overwriteClip(item, t);
    return "ok|A" + (alvo + 1) + " \u00b7 " + editclauTc(t);
  } catch (e) {
    return "erro|" + e.toString();
  }
}

// Projetos do EditClau (painel 1.4.0): importa o XML das faixas do Premiere (Entrega/Faixas Premiere/*.xml) para a pasta
// "EditClau · <projeto>" do projeto aberto e abre a sequência nova. Devolve "ok|…", "bin|…" (importou sem sequência) ou "erro|…".
function editclauAbrirXml(caminho, nome) {
  try {
    var proj = app.project;
    if (!proj || !proj.rootItem) return "erro|Abra ou crie um projeto no Premiere primeiro";
    var f = new File(caminho);
    if (!f.exists) return "erro|O XML das faixas não existe mais: exporte de novo";
    var antes = {}, i;
    for (i = 0; i < proj.sequences.numSequences; i++) antes[proj.sequences[i].sequenceID] = true;
    var bin = editclauBin(proj.rootItem, "EditClau · " + String(nome || "projeto"));
    proj.importFiles([f.fsName], true, bin, false);
    var nova = null;
    for (i = 0; i < proj.sequences.numSequences; i++) { var s = proj.sequences[i]; if (!antes[s.sequenceID]) { nova = s; break; } }
    if (!nova) return "bin|Importado em “EditClau · " + nome + "” (não achei a sequência nova para abrir)";
    proj.openSequence(nova.sequenceID);
    return "ok|Sequência “" + nova.name + "” importada e aberta";
  } catch (e) {
    return "erro|" + e.toString();
  }
}
