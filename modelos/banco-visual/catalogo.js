// Catálogo do banco visual (fichas resumidas para o EditClau e o menu visual).
// Ao criar ou mudar fichas, atualize ITEMS / REFS / RITMO / CTA / BROLL aqui.
const REFS = {};

const CATS = [
  { key: "legendas", label: "Legendas", file: "fichas/legendas.md" },
  { key: "layouts", label: "Layouts", file: "fichas/layouts.md" },
  { key: "transicoes", label: "Transições", file: "fichas/transicoes.md" },
  { key: "efeitos", label: "Efeitos", file: "fichas/efeitos-pdf.md" },
  { key: "paletas", label: "Paletas", file: "fichas/paletas-e-fontes.md" },
  { key: "ganchos", label: "Ganchos", file: "fichas/ganchos.md" },
  { key: "ritmo", label: "Ritmo e CTA", file: "fichas/ritmo-e-broll.md" },
  { key: "referencias", label: "Referências", file: "referencias.md" },
  { key: "novos", label: "Novos", file: "adicionados por este menu" },
  { key: "estilos-m", label: "Estilos", file: "fichas/motion-estilos.md", motor: "motion" },
  { key: "prompts-m", label: "Prompts", file: "fichas/motion-prompts.md", motor: "motion" },
];

const ITEMS = [];
const RITMO = [];
const CTA = [];
const BROLL = [];
window.BANCO = { REFS, CATS, ITEMS, RITMO, CTA, BROLL };
