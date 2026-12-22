' EditClau - Criado por Mateus Silva, 2026
' Abre o EditClau sem janela do Node: liga o servidor escondido (se ainda nao estiver
' rodando) e abre o navegador. A saida do servidor vai para editclau.log nesta pasta.
Option Explicit
Dim sh, fso, pasta, node, i
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
pasta = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = pasta

If Not Rodando() Then
  node = "node"
  If sh.Run("cmd /c where node >nul 2>nul", 0, True) <> 0 Then
    ' Node portatil do EditClau (instalador, PCs sem administrador) e, por ultimo, o instalado
    node = sh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\EditClau\ferramentas\node\node.exe"
    If Not fso.FileExists(node) Then node = sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\nodejs\node.exe"
    node = """" & node & """"
  End If
  ' caminho completo do server.js: e por ele que o "Parar EditClau" acha o processo
  sh.Run "cmd /c """ & node & " """ & pasta & "\server.js"" > """ & pasta & "\editclau.log"" 2>&1""", 0, False
  For i = 1 To 240 ' ate 60 s: logo depois de ligar o PC o disco e o antivirus deixam o Node mais lento
    WScript.Sleep 250
    If Rodando() Then Exit For
  Next
  If Not Rodando() Then
    MsgBox "O servidor do EditClau nao respondeu. Veja o arquivo editclau.log em:" & vbCrLf & pasta, vbExclamation, "EditClau"
    WScript.Quit 1
  End If
End If

' Vigia: religa sozinho se o servidor cair no meio do trabalho (sem o editor precisar notar e clicar
' em nada). So liga um; se ja tiver um rodando (de uma sessao anterior), nao duplica.
If Not VigiaRodando() Then sh.Run "wscript.exe """ & pasta & "\vigia.vbs""", 0, False

' nome proprio do item na Inicializacao do Windows (arquivo a parte: se o antivirus o tirar, o resto segue)
If fso.FileExists(pasta & "\nome-inicio.vbs") Then sh.Run "wscript.exe """ & pasta & "\nome-inicio.vbs""", 0, False

' "/servidor" (usado na inicializacao do Windows) so liga o servidor, sem abrir o navegador
' abre o EditClau instalado como aplicativo (Chrome/Edge, janela propria sem a barra do navegador); sem ele, no navegador
If WScript.Arguments.Count = 0 Then AbrirApp

Sub AbrirApp()
  ' janela propria (10/12/2026): onde ela foi baixada (ferramentas\janela), e ela que abre, no lugar do navegador.
  ' Se o Windows ou o antivirus barrarem, segue como antes.
  Dim exe
  If Porta() <> "4000" Then ' versao de testes: a janela propria e do oficial
    sh.Run "http://localhost:" & Porta(), 1, False
    Exit Sub
  End If
  exe = sh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\EditClau\ferramentas\janela\electron.exe"
  If fso.FileExists(exe) Then
    sh.Environment("PROCESS").Remove("ELECTRON_RUN_AS_NODE")
    On Error Resume Next
    sh.Run """" & exe & """ """ & pasta & "\janela""", 1, False
    If Err.Number = 0 Then
      AtalhoDoMenu
      Exit Sub
    End If
    Err.Clear
    On Error GoTo 0
  End If
  ' o Chrome/Edge poe o atalho do app numa subpasta do Menu Iniciar cujo nome muda com o idioma ("Chrome Apps",
  ' "apps do Chrome", "Edge Apps"...): procura EditClau.lnk em todas as subpastas (as nossas tem outros nomes)
  Dim ap, l, sf
  ap = sh.ExpandEnvironmentStrings("%APPDATA%") & "\Microsoft\Windows\Start Menu\Programs"
  If fso.FolderExists(ap) Then
    For Each sf In fso.GetFolder(ap).SubFolders
      l = sf.Path & "\EditClau.lnk"
      If fso.FileExists(l) Then
        sh.Run """" & l & """", 1, False
        Exit Sub
      End If
    Next
    l = ap & "\EditClau.lnk"
    If fso.FileExists(l) Then If InStr(LCase(sh.CreateShortcut(l).TargetPath), "wscript") > 0 Then l = "" ' atalho nosso: abrir ele chamaria este arquivo de novo
    If fso.FileExists(l) Then
      sh.Run """" & l & """", 1, False
      Exit Sub
    End If
  End If
  sh.Run "http://localhost:" & Porta(), 1, False
End Sub

' com a janela propria: o "EditClau" do menu Iniciar passa a ser o nosso, e sai o do app do Chrome/Edge
Sub AtalhoDoMenu()
  On Error Resume Next
  Dim ap, l, sf, a
  ap = sh.ExpandEnvironmentStrings("%APPDATA%") & "\Microsoft\Windows\Start Menu\Programs"
  For Each sf In fso.GetFolder(ap).SubFolders
    l = sf.Path & "\EditClau.lnk"
    If fso.FileExists(l) Then
      If InStr(LCase(sh.CreateShortcut(l).TargetPath), "_proxy.exe") > 0 Then fso.DeleteFile l
    End If
  Next
  If Not fso.FileExists(ap & "\EditClau.lnk") Then
    Set a = sh.CreateShortcut(ap & "\EditClau.lnk")
    a.TargetPath = "wscript.exe"
    a.Arguments = """" & pasta & "\EditClau.vbs"""
    a.WorkingDirectory = pasta
    a.IconLocation = pasta & "\public\editclau.ico"
    a.Description = "Abrir o EditClau"
    a.Save
  End If
End Sub

' porta do editclau.config.json (a versao de testes usa outra); sem ela, 4000
Function Porta()
  Dim f, re, m
  Porta = "4000"
  On Error Resume Next
  Set f = fso.OpenTextFile(pasta & "\editclau.config.json", 1)
  Set re = New RegExp
  re.Pattern = """port""\s*:\s*(\d+)"
  Set m = re.Execute(f.ReadAll)
  f.Close
  If m.Count > 0 Then Porta = m(0).SubMatches(0)
  Err.Clear
End Function

Function VigiaRodando()
  Dim wmi, p
  On Error Resume Next
  Set wmi = GetObject("winmgmts:\\.\root\cimv2")
  For Each p In wmi.ExecQuery("SELECT CommandLine FROM Win32_Process WHERE Name = 'wscript.exe'")
    If Not IsNull(p.CommandLine) Then
      If InStr(1, LCase(p.CommandLine), LCase(pasta & "\vigia.vbs"), 0) > 0 Then VigiaRodando = True
    End If
  Next
  Err.Clear
End Function

Function Rodando()
  Dim h
  On Error Resume Next
  Set h = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  h.setTimeouts 500, 500, 500, 1000
  h.Open "GET", "http://localhost:" & Porta() & "/api/banco", False
  h.Send
  Rodando = (Err.Number = 0 And h.Status = 200)
  Err.Clear
End Function
