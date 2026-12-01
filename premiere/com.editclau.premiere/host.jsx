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
