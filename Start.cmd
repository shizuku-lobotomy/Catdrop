@echo off
setlocal
cd /d "%~dp0"
set "MODE=%~1"
set "NODEBIN=node.exe"
where node.exe >nul 2>nul
if errorlevel 1 goto portable
node.exe -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)"
if not errorlevel 1 goto ready

:portable
set "ARCH=%PROCESSOR_ARCHITECTURE%"
if defined PROCESSOR_ARCHITEW6432 set "ARCH=%PROCESSOR_ARCHITEW6432%"
if /i "%ARCH%"=="AMD64" set "ARCH=x64"
if /i "%ARCH%"=="ARM64" set "ARCH=arm64"
if "%ARCH%"=="x64" set "SHA=48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e"
if "%ARCH%"=="arm64" set "SHA=d195496fd982b3eb399836039a4e94a110c887aa500d33ac3e4c0a4f347de096"
if not "%ARCH%"=="x64" if not "%ARCH%"=="arm64" goto failed
set "NODEBIN=.runtime\v24.24.0-win-%ARCH%\node.exe"
if /i "%MODE%"=="--stop" if not exist "%NODEBIN%" goto failed
powershell.exe -NoProfile -NonInteractive -Command ^
  "$ErrorActionPreference='Stop';" ^
  "function Get-CatdropDigest($path){$hash=[Security.Cryptography.SHA256]::Create();$stream=[IO.File]::OpenRead($path);try{return [BitConverter]::ToString($hash.ComputeHash($stream)).Replace('-','')}finally{$stream.Dispose();$hash.Dispose()}};$file=Join-Path $PWD $env:NODEBIN;" ^
  "if(Test-Path -LiteralPath $file){if((Get-CatdropDigest $file) -ne $env:SHA){throw 'Node.js integrity check failed. Rename the .runtime folder and retry.'};exit 0};" ^
  "Write-Host 'Downloading Node.js 24.24.0 from nodejs.org for Catdrop...';" ^
  "$null=[IO.Directory]::CreateDirectory((Split-Path -Parent $file));" ^
  "$tmp=$file+'.'+[guid]::NewGuid()+'.part';" ^
  "$url='https://nodejs.org/dist/v24.24.0/win-'+$env:ARCH+'/node.exe';" ^
  "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12;" ^
  "$ProgressPreference='SilentlyContinue';" ^
  "try{Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $tmp -TimeoutSec 300;" ^
  "if((Get-CatdropDigest $tmp) -ne $env:SHA){throw 'Download verification failed'};" ^
  "[IO.File]::Move($tmp,$file)}finally{if(Test-Path -LiteralPath $tmp){Remove-Item -LiteralPath $tmp}}"
if errorlevel 1 goto failed
:ready
if /i "%MODE%"=="--setup" (
  "%NODEBIN%" --version
  exit /b
)
if /i "%MODE%"=="--stop" (
  "%NODEBIN%" server.cjs --stop
  exit /b
)
"%NODEBIN%" server.cjs
if not errorlevel 1 exit /b 0
:failed
echo Could not start Catdrop. Check the message above or install Node.js 22+ from https://nodejs.org/
if not defined MODE pause
exit /b 1
