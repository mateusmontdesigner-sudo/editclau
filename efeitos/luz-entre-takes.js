// EditClau - Criado por Mateus Silva, 2026
// Transição de luz entre dois takes: um anel de luz abre do ponto escolhido e revela o take B, que assenta.
// Sai em MP4 só do trecho da transição (a filmagem é lida, nunca alterada).
module.exports = {
  descricao: "Anel de luz que abre de um ponto do take A e revela o take B (curva S), com um único brilho no pico e B assentando de 106% para 100%.",
  alfa: false,
  params: {
    a: { desc: "vídeo do take A (sai)", tipo: "video", obrigatorio: true },
    b: { desc: "vídeo do take B (entra)", tipo: "video", obrigatorio: true },
    "inicio-a": { desc: "segundo do take A onde o trecho começa", tipo: "num", padrao: 0 },
    "inicio-b": { desc: "segundo do take B que aparece no início do trecho", tipo: "num", padrao: 0 },
    troca: { desc: "instante em que a luz começa (s do trecho)", tipo: "num", padrao: 1.1 },
    "duracao-troca": { desc: "duração da troca (s)", tipo: "num", padrao: 0.65 },
    centro: { desc: "de onde a luz abre, x,y em px (de preferência uma área clara, longe do rosto)", tipo: "ponto", padrao: ({ W, H }) => [Math.round(W * 0.81), Math.round(H * 0.28)] },
    cor: { desc: "cor da luz", tipo: "cor", padrao: "#ffebc7" },
    brilho: { desc: "brilho no pico (0 = sem; acima de 1,5 estoura o rosto)", tipo: "num", padrao: 1.1 },
    duracao: { desc: "duração total do trecho (s)", tipo: "num", padrao: 3 },
  },
  montar(p, c) {
    const I = p.troca, D = p["duracao-troca"], pico = I + D / 2;
    return {
      duracao: p.duracao,
      quadros: [I - 0.2, I + D * 0.15, I + D * 0.35, pico, I + D * 0.65, I + D * 0.85, I + D + 0.1, Math.min(p.duracao - 0.05, I + D + 0.8)],
      passos: [
        // B embaixo, assentando depois da troca
        ...c.video(p.b, p["inicio-b"]),
        ["prop.setExpression", { path: "transform/scale", expression: `${c.out3(I + D * 0.4, 0.9)}var k=${c.escala / 100}*(1.06-0.06*e)*100;[k,k,100]` }],
        // A em cima, varrido pela luz
        ...c.video(p.a, p["inicio-a"]),
        ["effect.apply", { effect: "Light Wipe" }],
        ["prop.setExpression", { path: "effects/#1/completion", expression: `${c.inOut3(I, D)}e*100` }],
        ["prop.set", { path: "effects/#1/center", value: p.centro }],
        ["prop.set", { path: "effects/#1/intensity", value: 100 }],
        ["prop.set", { path: "effects/#1/color", value: c.rgb(p.cor) }],
        // um brilho só, no pico da troca (1 flash: abaixo do limite de 3 por segundo)
        ["layer.newAdjustment", { name: "brilho" }],
        ["effect.apply", { effect: "Glow" }],
        ["prop.set", { path: "effects/#1/threshold", value: 72 }],
        ["prop.set", { path: "effects/#1/radius", value: 120 }],
        ["prop.setExpression", { path: "effects/#1/intensity", expression: `var d=(time-${pico})/0.13;${p.brilho}*Math.exp(-d*d)` }],
      ],
    };
  },
};
