' EditClau - Criado por Mateus Silva, 2026
' Poe as pastas das ferramentas portateis do EditClau no PATH do USUARIO (chamado pelo "Instalar EditClau.cmd").
' Sem administrador: so a chave do usuario (HKCU\Environment), mantendo o tipo REG_EXPAND_SZ para nao quebrar
' entradas como %USERPROFILE%\...\WindowsApps. Pastas que ja estao no PATH nao se repetem.
' Uso: wscript caminhos.vbs "<pasta1>" "<pasta2>" ...
Option Explicit
Dim sh, atual, novo, i, p, partes, j, tem
Set sh = CreateObject("WScript.Shell")
If WScript.Arguments.Count = 0 Then WScript.Quit 0
atual = ""
On Error Resume Next
atual = sh.RegRead("HKCU\Environment\Path")
On Error GoTo 0
novo = atual
For i = 0 To WScript.Arguments.Count - 1
  p = WScript.Arguments(i)
  tem = False
  partes = Split(novo, ";")
  For j = 0 To UBound(partes)
    If LCase(Trim(partes(j))) = LCase(p) Or LCase(Trim(partes(j))) = LCase(p & "\") Then tem = True
  Next
  If Not tem And p <> "" Then
    If novo <> "" And Right(novo, 1) <> ";" Then novo = novo & ";"
    novo = novo & p
  End If
Next
If novo <> atual Then sh.RegWrite "HKCU\Environment\Path", novo, "REG_EXPAND_SZ"
