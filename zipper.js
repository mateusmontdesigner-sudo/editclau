// EditClau - Criado por Mateus Silva, 2026
"use strict";
// Zip em Node puro (sem tar.exe, sem PowerShell): grava e lê .zip com nomes UTF-8 (acento, emoji) e ZIP64 (arquivos e pacotes
// acima de 4 GB, comum em brutos). O tar do Windows trava com nomes fora do ANSI e não dá progresso; este dá os dois.
//
//   criarZip(saida, [{ abs, nome, tamanho, mtime }], { onProgresso({ feito, total, arquivo }), cancelado() })
//   extrairZip(zip, pastaDestino, { onProgresso({ feito, total, arquivo }) })  -> { arquivos }

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { once } = require("events");
const { pipeline } = require("stream/promises");

const SIG_LOCAL = 0x04034b50, SIG_CENTRAL = 0x02014b50, SIG_EOCD = 0x06054b50, SIG_EOCD64 = 0x06064b50, SIG_LOC64 = 0x07064b50;
const U32 = 0xffffffff, U16 = 0xffff;
const GRANDE = 0xfff00000; // a partir daqui o arquivo ganha o extra ZIP64 já no cabeçalho local
// já vêm comprimidos: gravar sem comprimir de novo (mais rápido e do mesmo tamanho)
const SEM_COMPRIMIR = new Set([".mp4", ".mov", ".mkv", ".webm", ".m4v", ".avi", ".mxf", ".mp3", ".m4a", ".aac", ".ogg", ".flac", ".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".heic", ".zip", ".7z", ".rar", ".gz", ".psd"]);

const TABELA = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crcLento = (buf, crc = 0) => { let c = (crc ^ U32) >>> 0; for (let i = 0; i < buf.length; i++) c = TABELA[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ U32) >>> 0; };
const crc32 = typeof zlib.crc32 === "function" ? (buf, crc = 0) => zlib.crc32(buf, crc) : crcLento; // Node 20.15+ tem o rápido; antes, o de tabela

const paraDos = (ms) => {
  const d = new Date(ms), a = Math.max(1980, d.getFullYear());
  return { hora: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), data: ((a - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
};
const deDos = (data, hora) => new Date(1980 + (data >> 9), ((data >> 5) & 15) - 1, data & 31, hora >> 11, (hora >> 5) & 63, (hora & 31) * 2);

async function criarZip(saida, itens, { onProgresso, cancelado } = {}) {
  const fd = await fs.promises.open(saida, "w");
  let pos = 0;
  const gravarEm = async (buf, em) => { let off = 0; while (off < buf.length) { const { bytesWritten } = await fd.write(buf, off, buf.length - off, em + off); off += bytesWritten; } };
  const escrever = async (buf) => { await gravarEm(buf, pos); pos += buf.length; };
  const total = itens.reduce((s, i) => s + i.tamanho, 0);
  let feito = 0, ultimo = 0;
  const avisar = (arquivo, forcar) => { const t = Date.now(); if (onProgresso && (forcar || t - ultimo > 250)) { ultimo = t; onProgresso({ feito, total, arquivo }); } };
  const central = [];
  try {
    for (const it of itens) {
      if (cancelado && cancelado()) throw new Error("cancelado");
      const nome = Buffer.from(it.nome, "utf8"), metodo = SEM_COMPRIMIR.has(path.extname(it.nome).toLowerCase()) || it.tamanho === 0 ? 0 : 8;
      const grande = it.tamanho >= GRANDE, dos = paraDos(it.mtime || Date.now());
      const extra = Buffer.alloc(grande ? 20 : 0);
      if (grande) { extra.writeUInt16LE(1, 0); extra.writeUInt16LE(16, 2); }
      const cab = Buffer.alloc(30);
      cab.writeUInt32LE(SIG_LOCAL, 0); cab.writeUInt16LE(grande ? 45 : 20, 4); cab.writeUInt16LE(0x0800, 6); cab.writeUInt16LE(metodo, 8);
      cab.writeUInt16LE(dos.hora, 10); cab.writeUInt16LE(dos.data, 12);
      cab.writeUInt32LE(0, 14); cab.writeUInt32LE(grande ? U32 : 0, 18); cab.writeUInt32LE(grande ? U32 : it.tamanho, 22); // crc e tamanhos reais são regravados depois
      cab.writeUInt16LE(nome.length, 26); cab.writeUInt16LE(extra.length, 28);
      const posCab = pos;
      await escrever(Buffer.concat([cab, nome, extra]));
      let crc = 0, usize = 0, csize = 0;
      const emitir = async (ch) => { await escrever(ch); csize += ch.length; };
      const rs = fs.createReadStream(it.abs, { highWaterMark: 1 << 20 });
      if (metodo === 0) {
        for await (const ch of rs) { crc = crc32(ch, crc); usize += ch.length; feito += ch.length; await emitir(ch); avisar(it.nome); if (cancelado && cancelado()) throw new Error("cancelado"); }
      } else {
        const def = zlib.createDeflateRaw({ level: 6 });
        try {
          await Promise.all([
            (async () => { for await (const ch of rs) { crc = crc32(ch, crc); usize += ch.length; feito += ch.length; avisar(it.nome); if (cancelado && cancelado()) throw new Error("cancelado"); if (!def.write(ch)) await once(def, "drain"); } def.end(); })(),
            (async () => { for await (const out of def) await emitir(out); })(),
          ]);
        } catch (e) { def.destroy(); rs.destroy(); throw e; }
      }
      // regrava no cabeçalho local o que só se sabe depois de ler o arquivo
      const fix = Buffer.alloc(12); fix.writeUInt32LE(crc, 0);
      if (grande) {
        await gravarEm(fix.subarray(0, 4), posCab + 14);
        const e8 = Buffer.alloc(16); e8.writeBigUInt64LE(BigInt(usize), 0); e8.writeBigUInt64LE(BigInt(csize), 8);
        await gravarEm(e8, posCab + 30 + nome.length + 4);
      } else { fix.writeUInt32LE(csize, 4); fix.writeUInt32LE(usize, 8); await gravarEm(fix, posCab + 14); }
      central.push({ nome, metodo, dos, crc, csize, usize, posCab, grande });
      avisar(it.nome, true);
    }
    // diretório central
    const iniCentral = pos, partes = [];
    for (const c of central) {
      const z = []; // campos que estouram 32 bits vão no extra ZIP64, nesta ordem: tamanho, tamanho comprimido, deslocamento
      const usizeG = c.usize >= U32, csizeG = c.csize >= U32, offG = c.posCab >= U32;
      const extra = Buffer.alloc((usizeG || csizeG || offG) ? 4 + 8 * ((usizeG ? 1 : 0) + (csizeG ? 1 : 0) + (offG ? 1 : 0)) : 0);
      if (extra.length) {
        extra.writeUInt16LE(1, 0); extra.writeUInt16LE(extra.length - 4, 2); let o = 4;
        for (const [g, v] of [[usizeG, c.usize], [csizeG, c.csize], [offG, c.posCab]]) if (g) { extra.writeBigUInt64LE(BigInt(v), o); o += 8; }
      }
      const e = Buffer.alloc(46);
      e.writeUInt32LE(SIG_CENTRAL, 0); e.writeUInt16LE(extra.length || c.grande ? 45 : 20, 4); e.writeUInt16LE(extra.length || c.grande ? 45 : 20, 6);
      e.writeUInt16LE(0x0800, 8); e.writeUInt16LE(c.metodo, 10); e.writeUInt16LE(c.dos.hora, 12); e.writeUInt16LE(c.dos.data, 14);
      e.writeUInt32LE(c.crc, 16); e.writeUInt32LE(csizeG ? U32 : c.csize, 20); e.writeUInt32LE(usizeG ? U32 : c.usize, 24);
      e.writeUInt16LE(c.nome.length, 28); e.writeUInt16LE(extra.length, 30); e.writeUInt32LE(offG ? U32 : c.posCab, 42);
      partes.push(e, c.nome, extra);
      if (partes.length > 3000) { await escrever(Buffer.concat(partes)); partes.length = 0; }
    }
    if (partes.length) await escrever(Buffer.concat(partes));
    const tamCentral = pos - iniCentral, n = central.length;
    if (n >= U16 || tamCentral >= U32 || iniCentral >= U32) {
      const z64 = Buffer.alloc(56 + 20);
      z64.writeUInt32LE(SIG_EOCD64, 0); z64.writeBigUInt64LE(44n, 4); z64.writeUInt16LE(45, 12); z64.writeUInt16LE(45, 14);
      z64.writeBigUInt64LE(BigInt(n), 24); z64.writeBigUInt64LE(BigInt(n), 32); z64.writeBigUInt64LE(BigInt(tamCentral), 40); z64.writeBigUInt64LE(BigInt(iniCentral), 48);
      z64.writeUInt32LE(SIG_LOC64, 56); z64.writeBigUInt64LE(BigInt(pos), 64); z64.writeUInt32LE(1, 72);
      await escrever(z64);
    }
    const fim = Buffer.alloc(22);
    fim.writeUInt32LE(SIG_EOCD, 0); fim.writeUInt16LE(Math.min(n, U16), 8); fim.writeUInt16LE(Math.min(n, U16), 10);
    fim.writeUInt32LE(Math.min(tamCentral, U32), 12); fim.writeUInt32LE(Math.min(iniCentral, U32), 16);
    await escrever(fim);
    avisar("", true);
  } finally { await fd.close(); }
  return { arquivos: central.length, tamanho: pos };
}

// ---------------------------------------------------------------- leitura
async function lerCentral(fd, tamanho) {
  const cauda = Math.min(tamanho, 70000), buf = Buffer.alloc(cauda);
  await fd.read(buf, 0, cauda, tamanho - cauda);
  let i = -1; for (let k = cauda - 22; k >= 0; k--) if (buf.readUInt32LE(k) === SIG_EOCD) { i = k; break; }
  if (i < 0) throw new Error("não é um arquivo .zip válido");
  let n = buf.readUInt16LE(i + 10), tamCentral = buf.readUInt32LE(i + 12), iniCentral = buf.readUInt32LE(i + 16);
  if (n === U16 || tamCentral === U32 || iniCentral === U32) {
    const l = i - 20;
    if (l >= 0 && buf.readUInt32LE(l) === SIG_LOC64) {
      const off64 = Number(buf.readBigUInt64LE(l + 8)), r = Buffer.alloc(56);
      await fd.read(r, 0, 56, off64);
      if (r.readUInt32LE(0) !== SIG_EOCD64) throw new Error("zip corrompido (ZIP64)");
      n = Number(r.readBigUInt64LE(32)); tamCentral = Number(r.readBigUInt64LE(40)); iniCentral = Number(r.readBigUInt64LE(48));
    }
  }
  const dir = Buffer.alloc(tamCentral); await fd.read(dir, 0, tamCentral, iniCentral);
  const entradas = []; let p = 0;
  for (let k = 0; k < n; k++) {
    if (p + 46 > dir.length || dir.readUInt32LE(p) !== SIG_CENTRAL) throw new Error("zip corrompido (diretório central)");
    const flags = dir.readUInt16LE(p + 8), metodo = dir.readUInt16LE(p + 10), hora = dir.readUInt16LE(p + 12), data = dir.readUInt16LE(p + 14), crc = dir.readUInt32LE(p + 16);
    let csize = dir.readUInt32LE(p + 20), usize = dir.readUInt32LE(p + 24), off = dir.readUInt32LE(p + 42);
    const nl = dir.readUInt16LE(p + 28), el = dir.readUInt16LE(p + 30), cl = dir.readUInt16LE(p + 32);
    const nomeBuf = dir.subarray(p + 46, p + 46 + nl), extra = dir.subarray(p + 46 + nl, p + 46 + nl + el);
    for (let e = 0; e + 4 <= extra.length;) { // extra ZIP64: só traz os campos que valiam 0xFFFFFFFF
      const id = extra.readUInt16LE(e), tam = extra.readUInt16LE(e + 2);
      if (id === 1) { let o = e + 4; if (usize === U32) { usize = Number(extra.readBigUInt64LE(o)); o += 8; } if (csize === U32) { csize = Number(extra.readBigUInt64LE(o)); o += 8; } if (off === U32) off = Number(extra.readBigUInt64LE(o)); }
      e += 4 + tam;
    }
    entradas.push({ nome: (flags & 0x800 ? nomeBuf.toString("utf8") : nomeBuf.toString("latin1")).replace(/\\/g, "/"), flags, metodo, crc, csize, usize, off, mtime: deDos(data, hora) });
    p += 46 + nl + el + cl;
  }
  return entradas;
}

async function extrairZip(zip, destino, { onProgresso } = {}) {
  const fd = await fs.promises.open(zip, "r");
  try {
    const st = await fd.stat(), entradas = await lerCentral(fd, st.size);
    const raiz = path.resolve(destino), total = entradas.reduce((s, e) => s + e.usize, 0);
    let feito = 0, arquivos = 0, ultimo = 0;
    fs.mkdirSync(raiz, { recursive: true });
    for (const e of entradas) {
      const alvo = path.resolve(raiz, e.nome);
      if (alvo !== raiz && !alvo.toLowerCase().startsWith(raiz.toLowerCase() + path.sep)) continue; // nunca grava fora da pasta de destino
      if (e.nome.endsWith("/")) { fs.mkdirSync(alvo, { recursive: true }); continue; }
      if (e.flags & 1) throw new Error("o .zip tem arquivos protegidos por senha");
      if (e.metodo !== 0 && e.metodo !== 8) throw new Error("o .zip usa um tipo de compressão que o EditClau não abre (" + e.metodo + ")");
      fs.mkdirSync(path.dirname(alvo), { recursive: true });
      const lh = Buffer.alloc(30); await fd.read(lh, 0, 30, e.off);
      if (lh.readUInt32LE(0) !== SIG_LOCAL) throw new Error("zip corrompido (cabeçalho de " + e.nome + ")");
      const ini = e.off + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28);
      let crc = 0;
      const lendo = e.csize > 0 ? fs.createReadStream(zip, { start: ini, end: ini + e.csize - 1, highWaterMark: 1 << 20 }) : null;
      const conta = async function* (src) { for await (const ch of src) { crc = crc32(ch, crc); feito += ch.length; const t = Date.now(); if (onProgresso && t - ultimo > 250) { ultimo = t; onProgresso({ feito, total, arquivo: e.nome }); } yield ch; } };
      if (lendo) await pipeline(lendo, ...(e.metodo === 8 ? [zlib.createInflateRaw()] : []), conta, fs.createWriteStream(alvo));
      else fs.writeFileSync(alvo, "");
      if (lendo && crc !== e.crc) throw new Error("arquivo corrompido no .zip: " + e.nome);
      try { fs.utimesSync(alvo, e.mtime, e.mtime); } catch {}
      arquivos++;
    }
    if (onProgresso) onProgresso({ feito, total, arquivo: "" });
    return { arquivos };
  } finally { await fd.close(); }
}

module.exports = { criarZip, extrairZip, crc32, SEM_COMPRIMIR };
