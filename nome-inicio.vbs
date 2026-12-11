' EditClau - Criado por Mateus Silva, 2026
' Da nome ao item do EditClau na Inicializacao do Windows: em vez de "Windows Based Script Host", o atalho passa a
' abrir o EditClau-servidor.exe, compilado aqui mesmo a partir do lancador.cs. Chamado pelo EditClau.vbs.
' Reserva: se nao compilar ou o antivirus tirar o .exe, o atalho volta ao wscript e nao se tenta de novo
' (apague o EditClau-servidor.falhou para tentar outra vez).
Option Explicit
Dim sh, fso, pasta, lnk, a, exe, marca, csc, win
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
pasta = fso.GetParentFolderName(WScript.ScriptFullName)
lnk = sh.SpecialFolders("Startup") & "\EditClau (servidor).lnk"
' sem o atalho, o editor nao quer que ligue junto com o Windows: nada a fazer
If Not fso.FileExists(lnk) Then WScript.Quit
Set a = sh.CreateShortcut(lnk)
exe = pasta & "\EditClau-servidor.exe"
marca = pasta & "\EditClau-servidor.falhou"

If StrComp(a.TargetPath, exe, 1) = 0 Then
  If Not fso.FileExists(exe) Then
    Marcar
    a.TargetPath = "wscript.exe"
    a.Arguments = """" & pasta & "\EditClau.vbs"" /servidor"
    a.IconLocation = pasta & "\public\editclau.ico"
    a.Save
  End If
  WScript.Quit
End If

' so mexe no atalho desta instalacao
If InStr(1, a.Arguments, pasta & "\EditClau.vbs", 1) = 0 Then WScript.Quit
If fso.FileExists(marca) Then WScript.Quit

If Not fso.FileExists(exe) Then
  win = sh.ExpandEnvironmentStrings("%windir%")
  csc = win & "\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
  If Not fso.FileExists(csc) Then csc = win & "\Microsoft.NET\Framework\v4.0.30319\csc.exe"
  On Error Resume Next
  sh.Run """" & csc & """ /nologo /target:winexe ""/out:" & exe & """ ""/win32icon:" & pasta & "\public\editclau.ico"" """ & pasta & "\lancador.cs""", 0, True
  On Error GoTo 0
End If

If fso.FileExists(exe) Then
  a.TargetPath = exe
  a.Arguments = ""
  a.IconLocation = exe & ",0"
  a.Save
Else
  Marcar
End If

Sub Marcar()
  On Error Resume Next
  fso.CreateTextFile(marca, True).Close
End Sub
