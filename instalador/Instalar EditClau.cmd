@echo off
rem EditClau - Criado por Mateus Silva, 2026
rem Instalador do EditClau. Pensado para os PCs da empresa (sem administrador, com antivirus):
rem  1) usa o que o PC ja tem (inclusive Node/Python portateis que ja estejam no PATH);
rem  2) senao, a versao PORTATIL que veio no kit (pasta ferramentas\), descompactada com o tar.exe do Windows em
rem     %LOCALAPPDATA%\EditClau\ferramentas, sem instalar nada e sem administrador;
rem  3) so por ultimo o winget (pode pedir administrador ou estar bloqueado pela TI).
rem Depois copia o programa, cria os atalhos, poe as pastas portateis no PATH do usuario e abre o EditClau.
rem So este .cmd chama winget, pip, npm, tar, setx e wscript: os .js do EditClau nunca (antivirus).
rem Modo de teste: "Instalar EditClau.cmd" /portatil ignora o que o PC ja tem (PATH so com o Windows) e instala tudo
rem pelo portatil do kit, sem winget. Cada instalacao anota o que fez em instalacao.log, ao lado deste arquivo.
rem Pelo GitHub (30/11/2026): "instalador\Instalar EditClau.cmd" /github dono/repositorio, rodado de dentro da pasta
rem baixada do GitHub (zip do repositorio). Sem kit: o Node vem portatil de nodejs.org (curl e tar do Windows); FFmpeg,
rem Git, Python e o resto o proprio EditClau baixa no assistente de boas-vindas (botao "Baixar o que falta").
setlocal
title Instalar EditClau
set "KIT=%~dp0"
rem rodado de dentro de instalador\ (pasta baixada do GitHub): o programa esta na pasta de cima
if not exist "%KIT%instalador\instalar.js" if exist "%KIT%..\server.js" for %%I in ("%KIT%..") do set "KIT=%%~fI\"
set "DEST=%USERPROFILE%\Documents\EditClau"
set "FERR=%LOCALAPPDATA%\EditClau\ferramentas"
set "TAR=%SystemRoot%\System32\tar.exe"
set "PATH=%FERR%\node;%FERR%\ffmpeg;%FERR%\git\cmd;%FERR%\python;%FERR%\python\Scripts;%PATH%;%ProgramFiles%\nodejs;%LOCALAPPDATA%\Microsoft\WinGet\Links;%ProgramFiles%\Git\cmd"
set "WG=--silent --accept-source-agreements --accept-package-agreements"
set "AVISOS="
set "PORT="
set "FORCAR="
set "GITHUB="
set "REPO="
if /i "%~1"=="/portatil" set "FORCAR=1"
if /i "%~1"=="/github" (set "GITHUB=1"& set "REPO=%~2")
if not exist "%KIT%ferramentas" if exist "%KIT%server.js" set "GITHUB=1"
if defined FORCAR set "PATH=%FERR%\node;%FERR%\ffmpeg;%FERR%\git\cmd;%FERR%\python;%FERR%\python\Scripts;%SystemRoot%\System32;%SystemRoot%;%SystemRoot%\System32\Wbem"
set "LOG=%KIT%instalacao.log"
(echo.& echo ==== %date% %time% - usuario %USERNAME% - %~1) >> "%LOG%" 2>nul
cls
echo.
echo   ================================================
echo     EditClau  -  instalacao
echo   ================================================
echo.
echo   Em poucos passos o EditClau fica pronto neste computador.
echo   Nada aqui precisa de administrador: o que faltar entra como versao portatil.
if defined FORCAR echo   MODO DE TESTE: ignorando o que o PC ja tem; tudo pelo portatil do kit.
echo.

echo   [1/7] Node.js
call :node_ok
if not errorlevel 1 (>>"%LOG%" 2>nul echo %time% node: ja existia& goto node_pronto)
call :extrair node "%FERR%\node"
call :node_ok
if not errorlevel 1 (
  set "PORT=%PORT% "%FERR%\node""
  echo         portatil, do kit
  >>"%LOG%" 2>nul echo %time% node: portatil do kit
  goto node_pronto
)
call :node_baixar
call :node_ok
if not errorlevel 1 (
  set "PORT=%PORT% "%FERR%\node""
  echo         portatil, de nodejs.org
  >>"%LOG%" 2>nul echo %time% node: portatil baixado de nodejs.org
  goto node_pronto
)
if defined FORCAR goto node_falhou
echo         Tentando pelo winget (pode pedir administrador)...
winget install -e --id OpenJS.NodeJS.LTS %WG% >nul 2>nul
call :node_ok
if not errorlevel 1 (>>"%LOG%" 2>nul echo %time% node: winget& goto node_pronto)
:node_falhou
>>"%LOG%" 2>nul echo %time% node: FALHOU
echo.
echo   Nao consegui o Node.js 22 ou mais novo, e ele e necessario para abrir o EditClau.
echo   Peca a quem gerou este kit um instalador com as ferramentas portateis
echo   (EditClau ^> Configuracao ^> Gerar instalador, marcando o Node.js) e rode de novo.
echo   Se o antivirus avisou algo, mostre a mensagem para a TI.
echo.
pause
exit /b 1
:node_pronto
echo         ok

echo   [2/7] FFmpeg
where ffmpeg >nul 2>nul
if not errorlevel 1 (>>"%LOG%" 2>nul echo %time% ffmpeg: ja existia& goto ffmpeg_ok)
call :extrair ffmpeg "%FERR%\ffmpeg"
if exist "%FERR%\ffmpeg\ffmpeg.exe" (
  set "PORT=%PORT% "%FERR%\ffmpeg""
  echo         portatil, do kit
  >>"%LOG%" 2>nul echo %time% ffmpeg: portatil do kit
  goto ffmpeg_ok
)
if defined FORCAR goto ffmpeg_falhou
if defined GITHUB (echo         o EditClau baixa no assistente de boas-vindas& >>"%LOG%" 2>nul echo %time% ffmpeg: fica para o assistente& goto ffmpeg_fim)
echo         Tentando pelo winget...
winget install -e --id Gyan.FFmpeg %WG% >nul 2>nul
where ffmpeg >nul 2>nul
if not errorlevel 1 goto ffmpeg_ok
:ffmpeg_falhou
echo         Nao consegui agora. O assistente mostra como resolver.
>>"%LOG%" 2>nul echo %time% ffmpeg: FALHOU
set "AVISOS=1"
goto ffmpeg_fim
:ffmpeg_ok
echo         ok
:ffmpeg_fim

echo   [3/7] Git (scripts do banco visual e comandos do Claude)
if exist "%FERR%\git\bin\bash.exe" (>>"%LOG%" 2>nul echo %time% git: portatil ja existia& goto git_ok)
if not defined FORCAR if exist "%ProgramFiles%\Git\bin\bash.exe" (>>"%LOG%" 2>nul echo %time% git: ja existia& goto git_ok)
if not defined FORCAR if exist "%LOCALAPPDATA%\Programs\Git\bin\bash.exe" (>>"%LOG%" 2>nul echo %time% git: ja existia& goto git_ok)
call :extrair git "%FERR%\git"
if exist "%FERR%\git\bin\bash.exe" (
  set "PORT=%PORT% "%FERR%\git\cmd""
  echo         portatil, do kit
  >>"%LOG%" 2>nul echo %time% git: portatil do kit
  goto git_ok
)
if defined FORCAR goto git_falhou
if defined GITHUB (echo         o EditClau baixa no assistente de boas-vindas& >>"%LOG%" 2>nul echo %time% git: fica para o assistente& goto git_fim)
echo         Tentando pelo winget (so para este usuario)...
winget install -e --id Git.Git --scope user %WG% >nul 2>nul
if exist "%LOCALAPPDATA%\Programs\Git\bin\bash.exe" goto git_ok
if exist "%ProgramFiles%\Git\bin\bash.exe" goto git_ok
:git_falhou
echo         Nao consegui agora. O assistente mostra como resolver.
>>"%LOG%" 2>nul echo %time% git: FALHOU
set "AVISOS=1"
goto git_fim
:git_ok
echo         ok
:git_fim

echo   [4/7] Python (assistir videos de links e cadastrar referencias)
set "PY="
call :achar_python
if defined PY (
  "%PY%" -c "import yt_dlp, faster_whisper, numpy" >nul 2>nul
  if not errorlevel 1 (>>"%LOG%" 2>nul echo %time% python: ja existia com os pacotes& goto py_ok)
)
rem sem Python com os pacotes: o portatil do kit ja vem com tudo (nao precisa de internet nem de pip)
call :extrair python "%FERR%\python"
if exist "%FERR%\python\python.exe" (
  "%FERR%\python\python.exe" -c "import yt_dlp, faster_whisper, numpy" >nul 2>nul
  if not errorlevel 1 (
    set "PY=%FERR%\python\python.exe"
    set "PORT=%PORT% "%FERR%\python" "%FERR%\python\Scripts""
    echo         portatil, do kit
    >>"%LOG%" 2>nul echo %time% python: portatil do kit
    goto py_ok
  )
)
if defined PY goto py_pacotes
if defined FORCAR goto py_falhou
if defined GITHUB (echo         o EditClau baixa no assistente de boas-vindas& >>"%LOG%" 2>nul echo %time% python: fica para o assistente& goto py_fim)
echo         Tentando o Python 3.12 pelo winget (so para este usuario)...
winget install -e --id Python.Python.3.12 %WG% --override "/quiet InstallAllUsers=0 PrependPath=1 Include_launcher=1 Include_test=0" >nul 2>nul
call :achar_python
if defined PY goto py_pacotes
:py_falhou
>>"%LOG%" 2>nul echo %time% python: FALHOU
echo         Nao consegui o Python agora. O assistente mostra como resolver.
set "AVISOS=1"
goto py_fim
:py_pacotes
echo         Instalando yt-dlp, faster-whisper e numpy (~150 MB, precisa de internet)...
"%PY%" -m pip install -U --disable-pip-version-check -q yt-dlp faster-whisper numpy >nul 2>nul
"%PY%" -c "import yt_dlp, faster_whisper, numpy" >nul 2>nul
if not errorlevel 1 goto py_ok
>>"%LOG%" 2>nul echo %time% python: pacotes FALHARAM
echo         Nao consegui os pacotes (internet, proxy ou antivirus). O assistente mostra como resolver.
set "AVISOS=1"
goto py_fim
:py_ok
echo         ok
:py_fim

echo   [5/7] Chrome do HyperFrames e modelo de transcricao
if exist "%KIT%ferramentas\chrome.zip" if not exist "%USERPROFILE%\.cache\hyperframes\chrome" (
  call :extrair chrome "%USERPROFILE%\.cache\hyperframes\chrome"
  echo         Chrome do HyperFrames: do kit
)
set "HUB=%USERPROFILE%\.cache\huggingface\hub"
if exist "%KIT%ferramentas\modelo.zip" if not exist "%HUB%\models--Systran--faster-whisper-medium\snapshots" (
  call :extrair modelo "%HUB%"
  echo         modelo de transcricao: do kit
)
if exist "%KIT%ferramentas\effectcraft.zip" if not exist "%FERR%\effectcraft\effectcraft-cli.exe" (
  call :extrair effectcraft "%FERR%\effectcraft"
  echo         EffectCraft do recorte de pessoa: do kit
)
rem ferramentas portateis do ferramentas.json: ferr-<pasta>.zip vai para %FERR%\<pasta> (o servidor monta; ferramenta nova nao mexe aqui)
for %%Z in ("%KIT%ferramentas\ferr-*.zip") do call :ferr_kit "%%~nZ"
echo         ok

echo   [6/7] Copiando o EditClau
if exist "%DEST%\Parar EditClau.vbs" wscript "%DEST%\Parar EditClau.vbs" /silencioso
node "%KIT%instalador\instalar.js" "%KIT%." "%DEST%" %REPO%
if errorlevel 1 (
  >>"%LOG%" 2>nul echo %time% programa: FALHOU a copia
  pause
  exit /b 1
)
>>"%LOG%" 2>nul echo %time% programa: copiado para %DEST%
call :extrair modulos "%DEST%\node_modules"
if not errorlevel 1 goto modulos_ok
pushd "%DEST%"
call npm install --omit=dev --no-audit --no-fund --loglevel=error >nul 2>nul
if errorlevel 1 echo         Aviso: nao baixei um componente dos seletores de pasta; o EditClau usa o navegador de pastas proprio.
popd
:modulos_ok

echo   [7/7] Atalhos, caminhos e abertura
if defined PORT (
  wscript "%KIT%instalador\caminhos.vbs" %PORT%
  rem avisa o Windows que o PATH do usuario mudou (programas abertos depois ja enxergam as ferramentas portateis)
  setx EDITCLAU_FERRAMENTAS "%FERR%" >nul 2>nul
  >>"%LOG%" 2>nul echo %time% PATH do usuario atualizado com as pastas portateis
)
for /f "delims=" %%N in ('where node 2^>nul') do (>>"%LOG%" 2>nul echo %time% node usado: %%N& goto node_logado)
:node_logado
wscript "%KIT%instalador\atalhos.vbs" "%DEST%"
wscript "%DEST%\EditClau.vbs"
echo.
echo   O EditClau abriu no navegador: siga os passos de boas-vindas por la.
if defined AVISOS echo   O que faltou aparece na Conferencia, com o botao para resolver.
if defined PORT echo   Se o app do Claude ja estava aberto, feche e abra de novo para ele achar as ferramentas.
echo.

rem modelo de transcricao (~1,5 GB) sem kit: baixa enquanto o editor segue no navegador
if not defined PY goto fim
if exist "%HUB%\models--Systran--faster-whisper-medium\snapshots" goto fim
echo   Baixando o modelo de transcricao (~1,5 GB). Pode seguir no navegador:
echo   esta janela fecha sozinha quando terminar.
"%PY%" -c "from faster_whisper import WhisperModel; WhisperModel('medium', device='cpu', compute_type='int8')" >nul 2>nul
if errorlevel 1 echo   Nao consegui baixar o modelo agora; ele baixa sozinho no primeiro video assistido.
:fim
>>"%LOG%" 2>nul echo %time% fim
echo   Pronto. Esta janela fecha sozinha.
timeout /t 8 >nul
exit /b 0

rem ---------------------------------------------------------------------------------------------------------------
rem descompacta ferramentas\<nome>.zip do kit em <pasta> (0 = descompactou; 1 = o kit nao traz ou o tar falhou)
:ferr_kit
set "FK=%~1"
set "FK=%FK:ferr-=%"
if exist "%FERR%\%FK%\*" exit /b 0
call :extrair %~1 "%FERR%\%FK%"
if not errorlevel 1 echo         %FK%: do kit
exit /b 0

:extrair
if not exist "%KIT%ferramentas\%~1.zip" exit /b 1
if not exist "%~2" mkdir "%~2" >nul 2>nul
echo         Descompactando %~1 do kit...
"%TAR%" -xf "%KIT%ferramentas\%~1.zip" -C "%~2" >nul 2>nul
if errorlevel 1 (
  echo         Nao consegui descompactar %~1: o antivirus ou o Windows pode ter bloqueado.
  >>"%LOG%" 2>nul echo %time% %~1: tar FALHOU ao descompactar
  exit /b 1
)
exit /b 0


rem Node.js portatil de nodejs.org (linha 22), sem kit: curl e tar do Windows (0 = baixou e descompactou)
:node_baixar
set "CURL=%SystemRoot%\System32\curl.exe"
if not exist "%CURL%" exit /b 1
set "NZ="
rem (sem aspas no %CURL%: fica em %SystemRoot%, sem espaco, e o cmd /c do for nao embaralha as aspas)
for /f "tokens=2" %%A in ('%CURL% -sSfL https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt ^| findstr /c:"-win-x64.zip"') do set "NZ=%%A"
if not defined NZ exit /b 1
echo         Baixando o Node.js portatil (%NZ%, ~35 MB)...
set "NTMP=%TEMP%\editclau-node.zip"
"%CURL%" -sSfL -o "%NTMP%" "https://nodejs.org/dist/latest-v22.x/%NZ%"
if errorlevel 1 exit /b 1
if not exist "%FERR%\node" mkdir "%FERR%\node" >nul 2>nul
"%TAR%" -xf "%NTMP%" -C "%FERR%\node" --strip-components=1 >nul 2>nul
set "NERR=%errorlevel%"
del "%NTMP%" >nul 2>nul
exit /b %NERR%

rem Node 22 ou mais novo no PATH (0 = ok)
:node_ok
where node >nul 2>nul
if errorlevel 1 exit /b 1
node -e "process.exit(+process.versions.node.split('.')[0]<22?1:0)" >nul 2>nul
exit /b %errorlevel%

rem acha o python.exe de verdade (o "python" da Microsoft Store e so um atalho que abre a loja)
:achar_python
if exist "%FERR%\python\python.exe" set "PY=%FERR%\python\python.exe"
for %%V in (313 312 311 310) do (
  if not defined PY if exist "%LOCALAPPDATA%\Programs\Python\Python%%V\python.exe" set "PY=%LOCALAPPDATA%\Programs\Python\Python%%V\python.exe"
  if not defined PY if exist "%ProgramFiles%\Python%%V\python.exe" set "PY=%ProgramFiles%\Python%%V\python.exe"
)
if defined PY exit /b 0
python -c "import sys; sys.exit(0 if sys.version_info >= (3, 9) else 1)" >nul 2>nul
if errorlevel 1 exit /b 0
for /f "delims=" %%E in ('python -c "import sys; print(sys.executable)" 2^>nul') do set "PY=%%E"
exit /b 0
