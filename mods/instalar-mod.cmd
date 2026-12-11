@echo off
rem EditClau - Criado por Mateus Silva, 2026
rem Instala o mod "session-sidebar" (faixa de consumo do Claude) em %USERPROFILE%\.claude\mods
set "DEST=%USERPROFILE%\.claude\mods\session-sidebar"
if exist "%DEST%" rmdir /s /q "%DEST%"
mkdir "%DEST%\.claude-plugin"
copy /y "%~dp0session-sidebar\claude-plugin\plugin.json" "%DEST%\.claude-plugin\" >nul
xcopy /e /i /y "%~dp0session-sidebar\hooks" "%DEST%\hooks" >nul
xcopy /e /i /y "%~dp0session-sidebar\types" "%DEST%\types" >nul
echo Mod instalado em: %DEST%
echo Para ligar: numa sessao do Claude, peca "ative o mod em %DEST%" ou abra o Claude com --plugin-dir "%DEST%".
pause
