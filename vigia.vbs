' EditClau - Criado por Mateus Silva, 2026
' Vigia do EditClau: roda escondido o tempo todo, confere o servidor a cada 10 s e religa sozinho
' se ele cair (sem precisar o editor notar e clicar em nada). "Parar EditClau.vbs" encerra este
' vigia tambem (senao ele religaria o servidor que o editor quis desligar de proposito).
' Cada religada fica registrada em editclau-vigia.log (hora e quanto tempo passou desde o ultimo
' sinal de vida), para ajudar a achar o motivo das quedas depois.
Option Explicit
Dim sh, fso, pasta, node, logf
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
pasta = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = pasta
logf = pasta & "\editclau-vigia.log"

Sub Registra(msg)
  Dim f
  On Error Resume Next
  Set f = fso.OpenTextFile(logf, 8, True)
  f.WriteLine "[" & FormatDateTime(Now, 0) & "] " & msg
  f.Close
End Sub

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

Sub Religa()
  node = "node"
  If sh.Run("cmd /c where node >nul 2>nul", 0, True) <> 0 Then
    ' Node portatil do EditClau (instalador, PCs sem administrador) e, por ultimo, o instalado
    node = sh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\EditClau\ferramentas\node\node.exe"
    If Not fso.FileExists(node) Then node = sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\nodejs\node.exe"
    node = """" & node & """"
  End If
  sh.Run "cmd /c """ & node & " """ & pasta & "\server.js"" > """ & pasta & "\editclau.log"" 2>&1""", 0, False
End Sub

Registra "vigia ligado (pid do wscript nao exposto ao VBScript; confira pela hora)"
Dim semVida, i, voltou
semVida = 0
Do While True
  ' qualquer erro num ciclo (ex.: WMI falhou por um instante) nao pode matar o vigia: so pula
  ' para o proximo ciclo de 10 s em vez de derrubar o loop inteiro.
  On Error Resume Next
  Err.Clear
  WScript.Sleep 10000
  If Rodando() Then
    semVida = 0
  Else
    semVida = semVida + 10
    ' confirma de novo depois de 3 s (evita religar por um soluco passageiro de rede)
    WScript.Sleep 3000
    If Not Rodando() Then
      Registra "servidor nao respondeu (fora do ar ha ~" & semVida & " s) - religando"
      Religa()
      voltou = False
      For i = 1 To 40
        WScript.Sleep 250
        If Rodando() Then
          voltou = True
          Exit For
        End If
      Next
      If voltou Then
        Registra "religado com sucesso"
      Else
        Registra "NAO respondeu depois de religar - veja editclau.log"
      End If
      semVida = 0
    End If
  End If
  If Err.Number <> 0 Then Registra "erro no ciclo do vigia (ignorado, segue rodando): " & Err.Description
Loop
