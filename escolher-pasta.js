// EditClau - Criado por Mateus Silva, 2026
// Abre o picker nativo de pastas do Windows direto via FFI (shell32.dll + ole32.dll).
// Sem powershell/wscript/mshta/rundll32 — Node chama a DLL do Windows direto, sem acionar antivirus.
//
// Uso direto na linha de comando (debug):
//   node escolher-pasta.js "Escolher pasta do projeto"  ->  { "path": "C:\\...\\Pasta" } ou { "path": null }
//
// Uso programático:
//   const { escolherPasta } = require("./escolher-pasta");
//   const p = escolherPasta("Escolher pasta");  // string ou null (cancelado)

"use strict";

const koffi = require("koffi");

if (process.platform !== "win32") {
  if (require.main === module) {
    process.stdout.write(JSON.stringify({ path: null, erro: "só Windows" }));
    process.exit(0);
  }
  module.exports = { escolherPasta: () => null };
} else {
  const shell32 = koffi.load("shell32.dll");
  const ole32 = koffi.load("ole32.dll");
  const user32 = koffi.load("user32.dll");
  const kernel32 = koffi.load("kernel32.dll");

  const BROWSEINFOW = koffi.struct("BROWSEINFOW", {
    hwndOwner: "void*",
    pidlRoot: "void*",
    pszDisplayName: "void*",
    lpszTitle: "void*",
    ulFlags: "uint32_t",
    lpfn: "void*",
    lParam: "intptr_t",
    iImage: "int32_t",
  });

  const SHBrowseForFolderW = shell32.func("void* __stdcall SHBrowseForFolderW(BROWSEINFOW *lpbi)");
  const SHGetPathFromIDListW = shell32.func("int __stdcall SHGetPathFromIDListW(void *pidl, void *pszPath)");
  const CoTaskMemFree = ole32.func("void __stdcall CoTaskMemFree(void *pv)");
  const CoInitializeEx = ole32.func("int32_t __stdcall CoInitializeEx(void *pvReserved, uint32_t dwCoInit)");
  const CoUninitialize = ole32.func("void __stdcall CoUninitialize()");
  // Janela "tool window" invisível só para ser o pai do diálogo — assim ele não ganha ícone na barra de tarefas.
  const CreateWindowExW = user32.func(
    "void* __stdcall CreateWindowExW(uint32_t dwExStyle, uint16_t *lpClassName, uint16_t *lpWindowName, uint32_t dwStyle, int32_t x, int32_t y, int32_t w, int32_t h, void *hWndParent, void *hMenu, void *hInstance, void *lpParam)"
  );
  const DestroyWindow = user32.func("int __stdcall DestroyWindow(void *hwnd)");
  const SetForegroundWindow = user32.func("int __stdcall SetForegroundWindow(void *hwnd)");
  const GetModuleHandleW = kernel32.func("void* __stdcall GetModuleHandleW(uint16_t *name)");

  // flags BIF_*
  const BIF_RETURNONLYFSDIRS = 0x00000001;
  const BIF_NEWDIALOGSTYLE   = 0x00000040;
  const BIF_EDITBOX          = 0x00000010;

  function toUtf16Buf(str) {
    return Buffer.from(String(str) + "\0", "utf16le");
  }

  function readUtf16Z(buf) {
    for (let i = 0; i < buf.length - 1; i += 2) {
      if (buf[i] === 0 && buf[i + 1] === 0) return buf.slice(0, i).toString("utf16le");
    }
    return buf.toString("utf16le");
  }

  // Cria uma janela tool-window invisível para ser o pai do diálogo.
  // Window class "STATIC" já existe no Windows; usamos ela para não ter que registrar nada.
  // WS_EX_TOOLWINDOW (0x80) = não aparece na barra de tarefas; WS_EX_TOPMOST (0x8) = o diálogo dono-dele abre na frente da janela do navegador (o processo filho não é o foreground, então SetForegroundWindow sozinho não basta); WS_POPUP (0x80000000) sem WS_VISIBLE = janela fica invisível.
  function criarOwnerInvisivel() {
    const classBuf = toUtf16Buf("STATIC");
    const tituloBuf = toUtf16Buf("");
    const hInst = GetModuleHandleW(null);
    return CreateWindowExW(0x00000088, classBuf, tituloBuf, 0x80000000, 0, 0, 0, 0, null, null, hInst, null);
  }

  // ---- Diálogo moderno de pasta (IFileOpenDialog com FOS_PICKFOLDERS): o mesmo visual do seletor de arquivos.
  // É COM: o objeto é um ponteiro para uma tabela de funções; cada método é chamado pelo índice dela (koffi.call).
  // Se qualquer passo falhar, escolherPasta() cai no diálogo antigo (SHBrowseForFolderW) abaixo.
  const guid = (s) => {
    const h = s.replace(/[{}-]/g, ""), b = Buffer.alloc(16);
    b.writeUInt32LE(parseInt(h.slice(0, 8), 16), 0); b.writeUInt16LE(parseInt(h.slice(8, 12), 16), 4); b.writeUInt16LE(parseInt(h.slice(12, 16), 16), 6);
    Buffer.from(h.slice(16), "hex").copy(b, 8);
    return b;
  };
  const CLSID_FileOpenDialog = guid("DC1C5A9C-E88A-4DDE-A5A1-60F82A20AEF7");
  const IID_IFileOpenDialog = guid("D57C7288-D4AD-4768-BE02-9D969532D960");
  const IID_IShellItem = guid("43826D1E-E718-42EE-BC55-A1E261C37BFE");
  const CoCreateInstance = ole32.func("int32_t __stdcall CoCreateInstance(void *rclsid, void *pOuter, uint32_t ctx, void *riid, _Out_ void **ppv)");
  const SHCreateItemFromParsingName = shell32.func("int32_t __stdcall SHCreateItemFromParsingName(void *pszPath, void *pbc, void *riid, _Out_ void **ppv)");
  const P_VOID = koffi.proto("uint32_t __stdcall ComVoid(void *self)");
  const P_U32 = koffi.proto("int32_t __stdcall ComU32(void *self, uint32_t a)");
  const P_PTR = koffi.proto("int32_t __stdcall ComPtr(void *self, void *a)");
  const P_OUT = koffi.proto("int32_t __stdcall ComOut(void *self, _Out_ void **out)");
  const P_NOME = koffi.proto("int32_t __stdcall ComNome(void *self, uint32_t sigdn, _Out_ void **out)");
  const P_CONTA = koffi.proto("int32_t __stdcall ComConta(void *self, _Out_ uint32_t *n)");
  const P_ITEM = koffi.proto("int32_t __stdcall ComItem(void *self, uint32_t i, _Out_ void **out)");
  const PTR = koffi.sizeof("void *");
  const metodo = (obj, i) => koffi.decode(koffi.decode(obj, "void *"), i * PTR, "void *");
  const liberar = (obj) => { try { if (obj) koffi.call(metodo(obj, 2), P_VOID, obj); } catch {} };
  const ERRO_CANCELADO = -2147023673; // HRESULT_FROM_WIN32(ERROR_CANCELLED) = 0x800704C7
  const checa = (hr, onde) => { if (hr < 0) throw new Error(`${onde}: HRESULT 0x${(hr >>> 0).toString(16)}`); };

  // caminho de um IShellItem (SIGDN_FILESYSPATH)
  function caminhoDoItem(item) {
    const nome = [null];
    checa(koffi.call(metodo(item, 5), P_NOME, item, 0x80058000 /* SIGDN_FILESYSPATH */, nome), "GetDisplayName");
    const unidades = []; // lê o texto UTF-16 até o zero final
    for (let i = 0; i < 32768; i++) { const u = koffi.decode(nome[0], i * 2, "uint16_t"); if (!u) break; unidades.push(u); }
    CoTaskMemFree(nome[0]);
    return String.fromCharCode(...unidades).trim() || null;
  }

  // devolve o caminho, null (cancelou) ou "ok" quando semMostrar (só para testar sem abrir a janela).
  // multi (12/11/2026): FOS_ALLOWMULTISELECT, devolve uma lista (Ctrl/Shift + clique nas pastas).
  function pastaModerna(owner, titulo, pastaInicial, semMostrar, multi) {
    const ppv = [null];
    checa(CoCreateInstance(CLSID_FileOpenDialog, null, 1 /* CLSCTX_INPROC_SERVER */, IID_IFileOpenDialog, ppv), "CoCreateInstance");
    const dlg = ppv[0];
    if (!dlg) throw new Error("CoCreateInstance não devolveu o diálogo");
    try {
      // FOS_NOCHANGEDIR 0x8 | FOS_PICKFOLDERS 0x20 | FOS_FORCEFILESYSTEM 0x40 | FOS_PATHMUSTEXIST 0x800
      // FOS_ALLOWMULTISELECT 0x200
      checa(koffi.call(metodo(dlg, 9), P_U32, dlg, 0x8 | 0x20 | 0x40 | 0x800 | (multi ? 0x200 : 0)), "SetOptions");
      checa(koffi.call(metodo(dlg, 17), P_PTR, dlg, toUtf16Buf(titulo || "Escolher pasta do projeto")), "SetTitle");
      if (pastaInicial) {
        const it = [null];
        if (SHCreateItemFromParsingName(toUtf16Buf(pastaInicial), null, IID_IShellItem, it) >= 0 && it[0]) {
          koffi.call(metodo(dlg, 12), P_PTR, dlg, it[0]); // SetFolder: abre já na última pasta usada
          liberar(it[0]);
        }
      }
      if (semMostrar) return "ok";
      const hr = koffi.call(metodo(dlg, 3), P_PTR, dlg, owner); // Show
      if (hr === ERRO_CANCELADO) return null;
      checa(hr, "Show");
      if (multi) { // IFileOpenDialog::GetResults (27) -> IShellItemArray: GetCount (7), GetItemAt (8)
        const arr = [null];
        checa(koffi.call(metodo(dlg, 27), P_OUT, dlg, arr), "GetResults");
        try {
          const n = [0];
          checa(koffi.call(metodo(arr[0], 7), P_CONTA, arr[0], n), "GetCount");
          const lista = [];
          for (let i = 0; i < n[0]; i++) {
            const it = [null];
            if (koffi.call(metodo(arr[0], 8), P_ITEM, arr[0], i, it) < 0 || !it[0]) continue;
            try { const p = caminhoDoItem(it[0]); if (p) lista.push(p); } finally { liberar(it[0]); }
          }
          return lista.length ? lista : null;
        } finally { liberar(arr[0]); }
      }
      const res = [null];
      checa(koffi.call(metodo(dlg, 20), P_OUT, dlg, res), "GetResult");
      const item = res[0];
      try { return caminhoDoItem(item); } finally { liberar(item); }
    } finally { liberar(dlg); }
  }

  function escolherPasta(titulo, pastaInicial, semMostrar, multi) {
    // COINIT_APARTMENTTHREADED = 2
    CoInitializeEx(null, 2);
    const owner = criarOwnerInvisivel();
    try {
      // Traz o owner invisível pro foreground só pra garantir que o diálogo venha na frente.
      if (owner) SetForegroundWindow(owner);
      try { return pastaModerna(owner, titulo, pastaInicial, semMostrar, multi); }
      catch (e) { if (process.env.EDITCLAU_DEBUG_SELETOR) process.stderr.write("seletor moderno falhou, usando o antigo: " + (e && e.message || e) + "\n"); }
      if (semMostrar) return "antigo";
      const tituloBuf = toUtf16Buf(titulo || "Escolher pasta do projeto");
      const nomeBuf = Buffer.alloc(520); // MAX_PATH * 2
      const bi = {
        hwndOwner: owner,
        pidlRoot: null,
        pszDisplayName: nomeBuf,
        lpszTitle: tituloBuf,
        ulFlags: BIF_RETURNONLYFSDIRS | BIF_NEWDIALOGSTYLE | BIF_EDITBOX,
        lpfn: null,
        lParam: 0,
        iImage: 0,
      };
      const pidl = SHBrowseForFolderW(bi);
      if (!pidl) return null;
      const pathBuf = Buffer.alloc(520);
      const ok = SHGetPathFromIDListW(pidl, pathBuf);
      CoTaskMemFree(pidl);
      if (!ok) return null;
      const p = readUtf16Z(pathBuf).trim();
      return p ? (multi ? [p] : p) : null; // o diálogo antigo só escolhe uma
    } finally {
      if (owner) DestroyWindow(owner);
      CoUninitialize();
    }
  }

  module.exports = { escolherPasta };

  if (require.main === module) {
    const titulo = process.argv[2] || "Escolher pasta do projeto", pastaInicial = process.argv[3] || "", multi = process.argv[4] === "multi";
    try {
      const p = escolherPasta(titulo, pastaInicial, !!process.env.EDITCLAU_SEM_MOSTRAR, multi);
      if (multi && Array.isArray(p)) process.stdout.write(JSON.stringify({ paths: p, path: p[0] || null }));
      else process.stdout.write(JSON.stringify(multi ? { paths: [], path: null } : { path: p || null }));
    } catch (e) {
      process.stdout.write(JSON.stringify({ path: null, erro: String(e && e.message || e) }));
      process.exit(1);
    }
  }
}
