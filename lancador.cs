// EditClau - Criado por Mateus Silva, 2026
// Programinha que abre o servidor do EditClau ao ligar o Windows. Existe so para o item aparecer como
// "EditClau (servidor)" na lista de Inicializacao (o Windows mostra a descricao do programa que o atalho abre).
// Cada PC compila o seu (nome-inicio.vbs); o EditClau-servidor.exe nao viaja no pacote nem vai para o GitHub.
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;

[assembly: AssemblyTitle("EditClau (servidor)")]
[assembly: AssemblyProduct("EditClau")]

class Lancador
{
    static void Main()
    {
        string pasta = AppDomain.CurrentDomain.BaseDirectory;
        var p = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "wscript.exe"), "\"" + Path.Combine(pasta, "EditClau.vbs") + "\" /servidor");
        p.UseShellExecute = false;
        p.WorkingDirectory = pasta;
        Process.Start(p);
    }
}
