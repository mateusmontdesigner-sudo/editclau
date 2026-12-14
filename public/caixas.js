// EditClau - Criado por Mateus Silva, 2026
// Caixas de texto que crescem com o texto (11/12/2026, pedido do editor): toda <textarea> do EditClau ganha a altura
// do conteúdo, sem rolagem dentro dela. Mínimo: a altura que ela já tinha (rows e min-height do CSS); máximo: 60% da
// janela (daí em diante rola). Vale para as caixas que nascem depois (MutationObserver), para o texto posto por código
// (atalhos da Decupagem, ditado, rascunhos: o setter de value avisa) e para as que estavam escondidas (medidas quando
// aparecem). Ficam de fora a nota da revisão (preenche a coluna), as caixas dentro dos nós do board de Design (o nó
// tem o tamanho dele) e qualquer caixa marcada com data-fixa (ex.: a caixinha do comentário na tela, que é sobre o vídeo).
(() => {
  const FORA = ".notecol, .nt-caixa, .dn-ia-prompt, foreignObject, .sb2-campo, [data-fixa]";
  const vale = (t) => t instanceof HTMLTextAreaElement && t.isConnected && !t.closest(FORA);
  const olho = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { olho.unobserve(e.target); medir(e.target); } }));
  function medir(t) {
    if (!vale(t)) return;
    if (!t.getClientRects().length) { olho.observe(t); return; } // escondida: mede quando aparecer
    // "auto" encolhe a caixa por um instante: guarda a rolagem de quem está acima para a tela não pular
    const rol = []; for (let p = t.parentElement; p; p = p.parentElement) if (p.scrollTop) rol.push([p, p.scrollTop]);
    const doc = document.scrollingElement, docTop = doc ? doc.scrollTop : 0;
    const cs = getComputedStyle(t), borda = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
    const max = Math.max(120, Math.round(innerHeight * 0.6));
    t.style.height = "auto";
    const precisa = t.scrollHeight + borda;
    t.style.height = Math.min(precisa, max) + "px";
    t.style.overflowY = precisa > max ? "auto" : "hidden";
    rol.forEach(([p, y]) => (p.scrollTop = y)); if (doc) doc.scrollTop = docTop;
  }
  // várias mudanças no mesmo quadro viram uma medida só
  const fila = new Set(); let pedido = 0;
  // (microtarefa, não requestAnimationFrame: com a janela em segundo plano o rAF não roda e a caixa ficava sem medir)
  const agendar = (t) => { fila.add(t); if (!pedido) { pedido = 1; queueMicrotask(() => { pedido = 0; const ts = [...fila]; fila.clear(); ts.forEach(medir); }); } };
  document.addEventListener("input", (e) => { if (e.target instanceof HTMLTextAreaElement) medir(e.target); }, true);
  // texto posto por código não dispara "input"
  const d = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
  if (d?.set) Object.defineProperty(HTMLTextAreaElement.prototype, "value", { configurable: true, enumerable: d.enumerable, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); if (this.isConnected) agendar(this); } });
  const novas = (n) => { if (n.nodeType !== 1) return; if (n.tagName === "TEXTAREA") agendar(n); else n.querySelectorAll?.("textarea").forEach(agendar); };
  const iniciar = () => {
    document.querySelectorAll("textarea").forEach(agendar);
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(novas))).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) iniciar(); else document.addEventListener("DOMContentLoaded", iniciar);
  let rz = 0; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => document.querySelectorAll("textarea").forEach(agendar), 150); });
})();
