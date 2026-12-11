// EditClau - Criado por Mateus Silva, 2026
// Título que entra, segura para leitura e se desfaz em pedaços brilhantes (Pixel Shatter + Glow). Sai transparente.
module.exports = {
  descricao: "Título entra desacelerando, fica parado para leitura e se desfaz em pedaços brilhantes que caem.",
  alfa: true,
  params: {
    texto: { desc: "o título", obrigatorio: true },
    fonte: { desc: "família da fonte (EffectCraft: text.fonts)", padrao: "Inter" },
    estilo: { desc: "estilo da fonte", padrao: "Bold" },
    tamanho: { desc: "corpo do texto em px", tipo: "num", padrao: ({ W }) => Math.round(W * 0.125) },
    cor: { desc: "cor do texto", tipo: "cor", padrao: "#ffffff" },
    posicao: { desc: "centro do título x,y em px", tipo: "ponto", padrao: ({ W, H }) => [W / 2, Math.round(H * 0.8)] },
    entrada: { desc: "duração da entrada (s)", tipo: "num", padrao: 0.55 },
    explode: { desc: "instante da explosão (s); a leitura parada vai do fim da entrada até aqui", tipo: "num", padrao: 1.9 },
    forca: { desc: "força da explosão (60 = desfaz devagar, 200 = estoura)", tipo: "num", padrao: 110 },
    pedacos: { desc: "tamanho dos pedaços em px (menor = pó)", tipo: "num", padrao: 11 },
    brilho: { desc: "brilho no instante da explosão (0 = sem)", tipo: "num", padrao: 1.6 },
    duracao: { desc: "duração total (s)", tipo: "num", padrao: 3.4 },
  },
  montar(p, c) {
    const T = p.explode;
    return {
      duracao: p.duracao,
      quadros: [0.1, p.entrada / 2, p.entrada, T - 0.05, T + 0.15, T + 0.3, T + 0.6, Math.min(p.duracao - 0.05, T + 1.2)],
      passos: [
        ["layer.newText", { text: p.texto, name: "titulo", font: p.fonte, style: p.estilo, size: p.tamanho, fill: p.cor, tracking: 20 }],
        ["layer.transform", { op: "center" }],
        ["prop.set", { path: "transform/position", value: [p.posicao[0], p.posicao[1], 0] }],
        // entrada: escala 82 → 100 desacelerando e opacidade no primeiro terço
        ["prop.setExpression", { path: "transform/scale", expression: `${c.out3(0, p.entrada)}var s=82+18*e;[s,s,s]` }],
        ["prop.setExpression", { path: "transform/opacity", expression: `${c.out3(0, p.entrada / 2)}e*100` }],
        ["effect.apply", { effect: "Grow Bounds" }],
        ["prop.set", { path: "effects/#1/pixels", value: Math.round(Math.max(c.W, c.H) * 0.5) }],
        ["effect.apply", { effect: "Pixel Shatter" }],
        ["prop.set", { path: "effects/#2/startTime", value: T }],
        ["prop.set", { path: "effects/#2/force", value: p.forca }],
        ["prop.set", { path: "effects/#2/gravity", value: 0.4 }],
        ["prop.set", { path: "effects/#2/gridSpacing", value: p.pedacos }],
        ["prop.set", { path: "effects/#2/spinning", value: 40 }],
        ["prop.set", { path: "effects/#2/object", value: 1 }],
        ["effect.apply", { effect: "Glow" }],
        ["prop.set", { path: "effects/#3/threshold", value: 40 }],
        ["prop.set", { path: "effects/#3/radius", value: 30 }],
        ["prop.setExpression", { path: "effects/#3/intensity", expression: `var d=time-${T};d<0?0.6:0.6+${p.brilho}*Math.exp(-d*4)` }],
      ],
    };
  },
};
