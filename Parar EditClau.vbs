' EditClau - Criado por Mateus Silva, 2026
' Desliga o servidor do EditClau que roda escondido (so o desta pasta) e o vigia dele (senao o
' vigia religaria o servidor sozinho logo depois, achando que foi uma queda).
Option Explicit
Dim fso, pasta, alvo, alvoVigia, wmi, p, n
Set fso = CreateObject("Scripting.FileSystemObject")
pasta = fso.GetParentFolderName(WScript.ScriptFullName)
alvo = LCase(pasta & "\server.js")
alvoVigia = LCase(pasta & "\vigia.vbs")
Set wmi = GetObject("winmgmts:\\.\root\cimv2")
n = 0
For Each p In wmi.ExecQuery("SELECT * FROM Win32_Process WHERE Name = 'node.exe'")
  If Not IsNull(p.CommandLine) Then
    If InStr(1, LCase(p.CommandLine), alvo, 0) > 0 Then
      p.Terminate
      n = n + 1
    End If
  End If
Next
For Each p In wmi.ExecQuery("SELECT * FROM Win32_Process WHERE Name = 'wscript.exe'")
  If Not IsNull(p.CommandLine) Then
    If InStr(1, LCase(p.CommandLine), alvoVigia, 0) > 0 Then p.Terminate
  End If
Next
If WScript.Arguments.Count > 0 Then WScript.Quit 0 ' "/silencioso": sem janela (usado quando o Claude reinicia o servidor)
If n > 0 Then
  MsgBox "EditClau desligado.", vbInformation, "EditClau"
Else
  MsgBox "O EditClau ja estava desligado.", vbInformation, "EditClau"
End If
