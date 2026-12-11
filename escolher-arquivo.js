// EditClau - Criado por Mateus Silva, 2026
// Abre o seletor nativo de ARQUIVOS do Windows via FFI (comdlg32.dll).
// Sem powershell/wscript/mshta/rundll32 — Node chama a DLL do Windows direto, sem acionar antivirus.
// Irmão do escolher-pasta.js, mesma receita (koffi + janela dona invisível).
//
// Uso direto na linha de comando (debug):
//   node escolher-arquivo.js "Escolher o roteiro" "C:\pasta\inicial"  ->  { "path": "C:\...\roteiro.docx" } ou { "path": null }
//
// Uso programático:
//   const { escolherArquivo } = require("./escolher-arquivo");
//   const p = escolherArquivo("Escolher o roteiro", "C:\pasta");  // string ou null (cancelado)

"use strict";

const koffi = require("koffi");

if (process.platform !== "win32") {
  if (require.main === module) {
    process.stdout.write(JSON.stringify({ path: null, erro: "só Windows" }));
    process.exit(0);
  }
  module.exports = { escolherArquivo: () => null };
} else {
  const comdlg32 = koffi.load("comdlg32.dll");
  const user32 = koffi.load("user32.dll");
  const kernel32 = koffi.load("kernel32.dll");

  const OPENFILENAMEW = koffi.struct("OPENFILENAMEW", {
    lStructSize: "uint32_t",
    hwndOwner: "void*",
    hInstance: "void*",
    lpstrFilter: "void*",
    lpstrCustomFilter: "void*",
    nMaxCustFilter: "uint32_t",
    nFilterIndex: "uint32_t",
    lpstrFile: "void*",
    nMaxFile: "uint32_t",
    lpstrFileTitle: "void*",
    nMaxFileTitle: "uint32_t",
    lpstrInitialDir: "void*",
    lpstrTitle: "void*",
    Flags: "uint32_t",
    nFileOffset: "uint16_t",
    nFileExtension: "uint16_t",
    lpstrDefExt: "void*",
    lCustData: "intptr_t",
    lpfnHook: "void*",
    lpTemplateName: "void*",
    pvReserved: "void*",
    dwReserved: "uint32_t",
    FlagsEx: "uint32_t",
  });

  const GetOpenFileNameW = comdlg32.func("int __stdcall GetOpenFileNameW(OPENFILENAMEW *ofn)");
  const GetSaveFileNameW = comdlg32.func("int __stdcall GetSaveFileNameW(OPENFILENAMEW *ofn)");
  const CreateWindowExW = user32.func(
    "void* __stdcall CreateWindowExW(uint32_t dwExStyle, uint16_t *lpClassName, uint16_t *lpWindowName, uint32_t dwStyle, int32_t x, int32_t y, int32_t w, int32_t h, void *hWndParent, void *hMenu, void *hInstance, void *lpParam)"
  );
  const DestroyWindow = user32.func("int __stdcall DestroyWindow(void *hwnd)");
  const SetForegroundWindow = user32.func("int __stdcall SetForegroundWindow(void *hwnd)");
  const GetModuleHandleW = kernel32.func("void* __stdcall GetModuleHandleW(uint16_t *name)");

  // flags OFN_*
  const OFN_NOCHANGEDIR   = 0x00000008;
  const OFN_PATHMUSTEXIST = 0x00000800;
  const OFN_FILEMUSTEXIST = 0x00001000;
  const OFN_EXPLORER      = 0x00080000;

  const toUtf16Buf = (str) => Buffer.from(String(str) + "\0", "utf16le");
  // filtro do diálogo: pares "rótulo\0padrão\0", terminado em \0 duplo
  const filtroBuf = (pares) => Buffer.from(pares.map(([r, p]) => r + "\0" + p + "\0").join("") + "\0", "utf16le");

  function readUtf16Z(buf) {
    for (let i = 0; i < buf.length - 1; i += 2) {
      if (buf[i] === 0 && buf[i + 1] === 0) return buf.slice(0, i).toString("utf16le");
    }
    return buf.toString("utf16le");
  }

  // Janela "tool window" invisível só para ser a dona do diálogo (não ganha ícone na barra de tarefas).
  function criarOwnerInvisivel() {
    const hInst = GetModuleHandleW(null);
    return CreateWindowExW(0x00000088, toUtf16Buf("STATIC"), toUtf16Buf(""), 0x80000000, 0, 0, 0, 0, null, null, hInst, null);
  }

  const FILTRO_PADRAO = [
    ["Roteiros e documentos", "*.docx;*.doc;*.pdf;*.rtf;*.odt;*.txt;*.md;*.fountain;*.fdx;*.srt;*.vtt"],
    ["Todos os arquivos", "*.*"],
  ];

  // multi = true: deixa marcar vários arquivos (Ctrl/Shift + clique) e devolve uma lista. O Windows responde
  // "pasta\0arq1\0arq2\0\0" quando há mais de um, ou o caminho completo quando é só um.
  const OFN_ALLOWMULTISELECT = 0x00000200;
  function lerLista(buf) {
    const partes = []; let ini = 0;
    for (let i = 0; i < buf.length - 1; i += 2) {
      if (buf[i] === 0 && buf[i + 1] === 0) { if (i === ini) break; partes.push(buf.slice(ini, i).toString("utf16le")); ini = i + 2; }
    }
    if (partes.length <= 1) return partes.map((p) => p.trim()).filter(Boolean);
    const pasta = partes[0].replace(/[\\/]+$/, "");
    return partes.slice(1).map((n) => pasta + "\\" + n);
  }
  function escolherArquivo(titulo, pastaInicial, filtro, multi) {
    const owner = criarOwnerInvisivel();
    try {
      if (owner) SetForegroundWindow(owner);
      const arquivoBuf = Buffer.alloc(multi ? 131072 : 4096); // 2048 caracteres UTF-16 (64 mil com vários arquivos)
      const ofn = {
        lStructSize: koffi.sizeof(OPENFILENAMEW),
        hwndOwner: owner,
        hInstance: null,
        lpstrFilter: filtroBuf(filtro && filtro.length ? filtro : FILTRO_PADRAO),
        lpstrCustomFilter: null,
        nMaxCustFilter: 0,
        nFilterIndex: 1,
        lpstrFile: arquivoBuf,
        nMaxFile: arquivoBuf.length / 2,
        lpstrFileTitle: null,
        nMaxFileTitle: 0,
        lpstrInitialDir: pastaInicial ? toUtf16Buf(pastaInicial) : null,
        lpstrTitle: toUtf16Buf(titulo || "Escolher arquivo"),
        Flags: OFN_EXPLORER | OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR | (multi ? OFN_ALLOWMULTISELECT : 0),
        nFileOffset: 0,
        nFileExtension: 0,
        lpstrDefExt: null,
        lCustData: 0,
        lpfnHook: null,
        lpTemplateName: null,
        pvReserved: null,
        dwReserved: 0,
        FlagsEx: 0,
      };
      if (!GetOpenFileNameW(ofn)) return null; // cancelou
      if (multi) { const l = lerLista(arquivoBuf); return l.length ? l : null; }
      const p = readUtf16Z(arquivoBuf).trim();
      return p || null;
    } finally {
      if (owner) DestroyWindow(owner);
    }
  }

  // "Salvar como" do Windows (11/11/2026): o editor escolhe pasta e nome; devolve o caminho (ou null se cancelar).
  // Não grava nada: quem grava é o servidor, depois.
  const OFN_OVERWRITEPROMPT = 0x00000002;
  function salvarArquivo(titulo, pastaInicial, nomePadrao, filtro) {
    const owner = criarOwnerInvisivel();
    try {
      if (owner) SetForegroundWindow(owner);
      const arquivoBuf = Buffer.alloc(4096);
      Buffer.from(String(nomePadrao || "").slice(0, 1000), "utf16le").copy(arquivoBuf);
      const ext = (String(nomePadrao || "").match(/\.([a-z0-9]{1,8})$/i) || [])[1];
      const ofn = {
        lStructSize: koffi.sizeof(OPENFILENAMEW), hwndOwner: owner, hInstance: null,
        lpstrFilter: filtroBuf(filtro && filtro.length ? filtro : [["Todos os arquivos", "*.*"]]), lpstrCustomFilter: null, nMaxCustFilter: 0, nFilterIndex: 1,
        lpstrFile: arquivoBuf, nMaxFile: arquivoBuf.length / 2, lpstrFileTitle: null, nMaxFileTitle: 0,
        lpstrInitialDir: pastaInicial ? toUtf16Buf(pastaInicial) : null, lpstrTitle: toUtf16Buf(titulo || "Salvar como"),
        Flags: OFN_EXPLORER | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR | OFN_OVERWRITEPROMPT,
        nFileOffset: 0, nFileExtension: 0, lpstrDefExt: ext ? toUtf16Buf(ext) : null, lCustData: 0, lpfnHook: null, lpTemplateName: null, pvReserved: null, dwReserved: 0, FlagsEx: 0,
      };
      if (!GetSaveFileNameW(ofn)) return null;
      return readUtf16Z(arquivoBuf).trim() || null;
    } finally { if (owner) DestroyWindow(owner); }
  }

  module.exports = { escolherArquivo, salvarArquivo };

  if (require.main === module) {
    const titulo = process.argv[2] || "Escolher arquivo";
    const pasta = process.argv[3] || "";
    let filtro = null; try { const f = JSON.parse(process.argv[4] || "null"); if (Array.isArray(f) && f.length) filtro = f; } catch {}
    try {
      if (process.argv[5] === "salvar") process.stdout.write(JSON.stringify({ path: salvarArquivo(titulo, pasta, process.argv[6] || "", filtro) || null }));
      else if (process.argv[5] === "multi") { const l = escolherArquivo(titulo, pasta, filtro, true); process.stdout.write(JSON.stringify({ paths: l || [], path: (l && l[0]) || null })); }
      else process.stdout.write(JSON.stringify({ path: escolherArquivo(titulo, pasta, filtro) || null }));
    } catch (e) {
      process.stdout.write(JSON.stringify({ path: null, erro: String((e && e.message) || e) }));
      process.exit(1);
    }
  }
}
