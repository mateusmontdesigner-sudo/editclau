' EditClau - Criado por Mateus Silva, 2026
' Cria os atalhos do EditClau (chamado pelo "Instalar EditClau.cmd"):
'  - "EditClau" na Area de Trabalho: liga o servidor (se preciso) e abre o navegador
'  - "EditClau (servidor)" na Inicializacao do Windows: liga o servidor escondido ao entrar no Windows
' O assistente de boas-vindas do EditClau tira um deles se o editor desmarcar.
Option Explicit
Dim sh, dest, l
Set sh = CreateObject("WScript.Shell")
If WScript.Arguments.Count = 0 Then WScript.Quit 1
dest = WScript.Arguments(0)

Set l = sh.CreateShortcut(sh.SpecialFolders("Desktop") & "\EditClau.lnk")
l.TargetPath = "wscript.exe"
l.Arguments = """" & dest & "\EditClau.vbs"""
l.WorkingDirectory = dest
l.IconLocation = dest & "\public\editclau.ico"
l.Description = "Abrir o EditClau"
l.Save

Set l = sh.CreateShortcut(sh.SpecialFolders("Startup") & "\EditClau (servidor).lnk")
l.TargetPath = "wscript.exe"
l.Arguments = """" & dest & "\EditClau.vbs"" /servidor"
l.WorkingDirectory = dest
l.IconLocation = dest & "\public\editclau.ico"
l.Description = "Liga o servidor do EditClau ao entrar no Windows"
l.Save
