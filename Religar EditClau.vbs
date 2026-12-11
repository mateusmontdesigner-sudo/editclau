' EditClau - Criado por Mateus Silva, 2026
' Liga o EditClau POR FORA do aplicativo do Claude. O Claude abre este arquivo pelo explorer.exe (que nao aceita
' argumentos): assim o servidor enxerga o AppData de verdade, e nao a copia privada que o Windows faz para o app.
' Ligado de dentro do Claude, o que o EditClau baixava (ex.: separador de voz) sumia ao ligar pelo Windows.
Option Explicit
Dim sh, fso
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
sh.Run "wscript.exe """ & fso.GetParentFolderName(WScript.ScriptFullName) & "\EditClau.vbs"" /servidor", 0, False
