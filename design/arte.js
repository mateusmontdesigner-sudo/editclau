// EditClau - Criado por Mateus Silva, 2026
// EditClau Design — motor de arte: SVG (canvas contínuo) → imagens por slide, renderizadas no Chrome headless.
// Sem dependências: só Node + Chrome/Edge + ffmpeg (este só para jpg/webp/tiff/gif).
// Quem roda é o Claude (pelo terminal), nunca o server.js.
//
// Uso:
//   node arte.js <arte.svg> --saida <pasta> [--slides N] [--largura W] [--altura H] [--ext png|jpg|webp|tiff|gif|svg] [--completo] [--fontes <pasta>]
//
// - <arte.svg>: UM canvas com os N slides lado a lado (viewBox = N × largura-do-slide por altura). Elementos que
//   cruzam a divisa entre slides continuam no slide seguinte (carrossel contínuo).
// - --slides: quantos slides há no canvas (padrão 1). Saem como 1.<ext>, 2.<ext>, … em --saida.
// - --largura/--altura: tamanho final de CADA slide em px (vêm do pedido). Padrão: o do viewBox ÷ slides.
//   O desenho é vetorial, então 2K/4K saem nítidos sem refazer a arte.
// - --completo: grava também completo.png ao lado do arte.svg (o canvas inteiro, para conferir a continuidade).
// - --fontes: pasta com .ttf/.otf/.woff/.woff2 locais (o nome do arquivo vira a família). Fontes do Google Fonts
//   usadas no SVG (font-family) são carregadas sozinhas.
// - --transparente: PNG sem fundo onde o SVG não desenha nada (logo, elemento solto; a oficina.js usa nas camadas do PSD).
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

function args() {
  const a = process.argv.slice(2), o = { slides: 1, ext: "png" };
  for (let i = 0; i < a.length; i++) {
    const k = a[i];
    if (k === "--completo") o.completo = true;
    else if (k === "--transparente") o.transparente = true;
    else if (k.startsWith("--")) o[k.slice(2)] = a[++i];
    else o.svg = k;
  }
  if (!o.svg || !o.saida) {
    console.error("uso: node arte.js <arte.svg> --saida <pasta> [--slides N] [--largura W] [--altura H] [--ext png] [--completo] [--fontes <pasta>]");
    process.exit(1);
  }
  o.slides = Math.max(1, parseInt(o.slides, 10) || 1);
  o.ext = String(o.ext || "png").toLowerCase().replace(/^\./, "").replace("jpeg", "jpg");
  return o;
}

function acharNavegador() {
  const L = process.env.LOCALAPPDATA || "", PF = process.env.ProgramFiles || "C:/Program Files", PF86 = process.env["ProgramFiles(x86)"] || "C:/Program Files (x86)";
  const lista = [
    process.env.EDITCLAU_CHROME,
    path.join(PF, "Google/Chrome/Application/chrome.exe"),
    path.join(PF86, "Google/Chrome/Application/chrome.exe"),
    path.join(L, "Google/Chrome/Application/chrome.exe"),
    path.join(PF86, "Microsoft/Edge/Application/msedge.exe"),
    path.join(PF, "Microsoft/Edge/Application/msedge.exe"),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean);
  const achado = lista.find((p) => fs.existsSync(p));
  if (!achado) { console.error("Chrome/Edge não encontrado. Defina EDITCLAU_CHROME com o caminho do navegador."); process.exit(1); }
  return achado;
}

const GENERICAS = new Set(["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "inherit"]);
function familias(svg) {
  const f = new Set();
  for (const m of svg.matchAll(/font-family\s*[:=]\s*["']?([^"';>]+)/g))
    for (const p of m[1].split(",")) {
      const nome = p.trim().replace(/^['"]|['"]$/g, "").replace(/-(Thin|ExtraLight|Light|Regular|Medium|SemiBold|Bold|ExtraBold|Black)$/i, "");
      if (nome && !GENERICAS.has(nome.toLowerCase()) && !/&quot;/.test(nome)) f.add(nome);
    }
  return [...f];
}

function cssFontes(svg, pastaFontes) {
  let css = "", locais = new Set();
  if (pastaFontes && fs.existsSync(pastaFontes))
    for (const arq of fs.readdirSync(pastaFontes).filter((x) => /\.(ttf|otf|woff2?)$/i.test(x))) {
      const fam = path.basename(arq).replace(/\.[^.]+$/, "");
      locais.add(fam.toLowerCase());
      css += `@font-face{font-family:"${fam}";src:url("${"file:///" + path.resolve(pastaFontes, arq).replace(/\\/g, "/")}");}\n`;
    }
  const google = familias(svg).filter((f) => !locais.has(f.toLowerCase()));
  const link = google.length
    ? `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${google.map((f) => "family=" + encodeURIComponent(f) + ":wght@100;200;300;400;500;600;700;800;900").join("&")}&display=block">`
    : "";
  return { link, css };
}

function main() {
  const o = args();
  const svgPath = path.resolve(o.svg), saida = path.resolve(o.saida);
  let svg = fs.readFileSync(svgPath, "utf8").replace(/^\uFEFF/, "").replace(/<\?xml[^>]*\?>/, "");
  const vb = (svg.match(/viewBox\s*=\s*["']([^"']+)["']/) || [])[1];
  if (!vb) { console.error("o SVG precisa de viewBox"); process.exit(1); }
  const [vx, vy, vw, vh] = vb.trim().split(/[\s,]+/).map(Number);
  const slideVW = vw / o.slides;
  const W = Math.round(Number(o.largura) || slideVW), H = Math.round(Number(o.altura) || vh);
  const escala = W / slideVW;
  const totalW = Math.round(vw * escala);
  // o <svg> raiz passa a ocupar o canvas inteiro no tamanho final
  svg = svg.replace(/<svg\b([^>]*)>/, (m, at) => `<svg${at.replace(/\s(width|height)\s*=\s*["'][^"']*["']/g, "")} width="${totalW}" height="${H}" preserveAspectRatio="none">`);

  fs.mkdirSync(saida, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "editclau-arte-"));
  const nav = acharNavegador();
  const { link, css } = cssFontes(svg, o.fontes);
  // imagens com caminho relativo continuam valendo: <base> aponta para a pasta do SVG
  const base = "file:///" + path.dirname(svgPath).replace(/\\/g, "/") + "/";

  const shot = (deslocX, w, h, png) => {
    const html = `<!doctype html><html><head><meta charset="utf-8"><base href="${base}">${link}<style>${css}
html,body{margin:0;padding:0;overflow:hidden;background:${o.transparente ? "transparent" : "#000"};width:${w}px;height:${h}px}
#c{position:absolute;left:${-deslocX}px;top:0}</style></head><body><div id="c">${svg}</div></body></html>`;
    const hp = path.join(tmp, "p.html");
    fs.writeFileSync(hp, html, "utf8");
    execFileSync(nav, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
      "--allow-file-access-from-files", ...(o.transparente ? ["--default-background-color=00000000"] : []), `--window-size=${w},${h}`, "--virtual-time-budget=20000",
      `--screenshot=${png}`, "file:///" + hp.replace(/\\/g, "/")], { stdio: "ignore", timeout: 180000 });
    if (!fs.existsSync(png)) throw new Error("o navegador não gerou " + png);
  };

  const feitos = [];
  for (let i = 0; i < o.slides; i++) {
    const nome = `${i + 1}.${o.ext}`;
    const destino = path.join(saida, nome);
    if (o.ext === "svg") {
      // SVG por slide: o mesmo vetor, com a janela (viewBox) no slide
      const fatia = svg.replace(/viewBox\s*=\s*["'][^"']+["']/, `viewBox="${vx + i * slideVW} ${vy} ${slideVW} ${vh}"`)
        .replace(/\swidth="\d+"\sheight="\d+"\spreserveAspectRatio="none"/, ` width="${W}" height="${H}"`);
      fs.writeFileSync(destino, '<?xml version="1.0" encoding="UTF-8"?>\n' + fatia, "utf8");
    } else {
      const png = o.ext === "png" ? destino : path.join(tmp, `${i + 1}.png`);
      shot(Math.round(i * W), W, H, png);
      if (o.ext !== "png") {
        const q = { jpg: ["-q:v", "2"], webp: ["-quality", "92"], gif: [], tiff: [] }[o.ext];
        if (!q) throw new Error("extensão não suportada: " + o.ext);
        execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, ...q, destino], { stdio: "ignore" });
      }
    }
    feitos.push(destino);
    console.log("ok", nome);
  }
  if (o.completo && o.slides > 1) {
    if (totalW > 12000) console.log("completo.png pulado: canvas largo demais nessa qualidade (use 1K para conferir a continuidade)");
    // fica ao lado do arte.svg, fora da pasta de saída (lá o EditClau leria como mais um slot)
    else { const cp = path.join(path.dirname(svgPath), "completo.png"); shot(0, totalW, H, cp); console.log("ok", cp); }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(JSON.stringify({ slides: feitos.length, largura: W, altura: H, saida }));
}

if (require.main === module) main();
else module.exports = { acharNavegador };
