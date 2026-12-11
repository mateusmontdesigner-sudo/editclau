// EditClau - Criado por Mateus Silva, 2026
// Título em 3D de verdade (extrusão + chanfro), luz com sombra numa parede e câmera que se aproxima girando e para.
// Sai em MP4 com o fundo da cena. É pesado: ~50 s de render por segundo de vídeo (use --rascunho para conferir).
module.exports = {
  descricao: "Título extrudado com chanfro, luz de cima com sombra na parede e câmera que se aproxima girando (curva S) e para para a leitura.",
  alfa: false,
  params: {
    texto: { desc: "o título", obrigatorio: true },
    fonte: { desc: "família da fonte", padrao: "Inter" },
    estilo: { desc: "estilo da fonte", padrao: "Bold" },
    tamanho: { desc: "corpo do texto em px", tipo: "num", padrao: ({ W }) => Math.round(W * 0.12) },
    cor: { desc: "cor da frente das letras", tipo: "cor", padrao: "#f4f6ff" },
    fundo: { desc: "cor do fundo", tipo: "cor", padrao: "#070b18" },
    parede: { desc: "cor da parede que recebe a sombra", tipo: "cor", padrao: "#16203f" },
    luz: { desc: "cor da luz principal", tipo: "cor", padrao: "#fff1dc" },
    profundidade: { desc: "profundidade das letras (px)", tipo: "num", padrao: 70 },
    camera: { desc: "duração do movimento de câmera (s); depois ela para", tipo: "num", padrao: 3.4 },
    duracao: { desc: "duração total (s); a câmera parada no fim é a leitura", tipo: "num", padrao: 4.5 },
  },
  montar(p, c) {
    const cx = c.W / 2, cy = c.H / 2;
    const de = [cx - 530, cy - 160, -2500], para = [cx + 280, cy - 70, -1450];
    const pos = `${c.inOut2(0, p.camera)}[${de.map((v, i) => `${v}+(${para[i] - v})*e`).join(",")}]`;
    return {
      duracao: p.duracao,
      comp: { renderer: "advanced3D", background: p.fundo },
      quadros: [0, p.camera * 0.25, p.camera * 0.5, p.camera * 0.75, p.camera, p.duracao - 0.05],
      passos: [
        ["layer.newSolid", { name: "parede", color: p.parede, width: c.W * 2.6, height: c.H * 2.8 }],
        ["layer.setSwitch", { switch: "threeD", value: true }],
        ["prop.set", { path: "transform/position", value: [cx, cy, 260] }],
        ["prop.set", { path: "materialOptions/acceptsShadows", value: 1 }],
        ["layer.newText", { text: p.texto, name: "titulo", font: p.fonte, style: p.estilo, size: p.tamanho, fill: p.cor, tracking: 10 }],
        ["layer.transform", { op: "center" }],
        ["layer.setSwitch", { switch: "threeD", value: true }],
        ["prop.set", { path: "geometryOptions/extrusionDepth", value: p.profundidade }],
        ["prop.set", { path: "geometryOptions/bevelStyle", value: 1 }],
        ["prop.set", { path: "geometryOptions/bevelDepth", value: 4 }],
        ["prop.set", { path: "materialOptions/castsShadows", value: 1 }],
        ["prop.set", { path: "materialOptions/specularIntensity", value: 70 }],
        ["prop.set", { path: "materialOptions/specularShininess", value: 25 }],
        ["prop.set", { path: "materialOptions/metal", value: 40 }],
        ["layer.newLight", { kind: "Spot", name: "chave", color: p.luz, intensity: 135, coneAngle: 80, coneFeather: 60, castsShadows: true, shadowDarkness: 70, shadowDiffusion: 40, position: [cx - 660, cy - 480, -1100], poi: [cx, cy, 0] }],
        ["layer.newLight", { kind: "Ambient", name: "ambiente", color: "#8fa6ff", intensity: 28 }],
        ["layer.newCamera", { name: "camera", type: "twoNode", preset: "35mm", position: de, poi: [cx, cy, 0] }],
        ["prop.setExpression", { path: "transform/position", expression: pos }],
      ],
    };
  },
};
