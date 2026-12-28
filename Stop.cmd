@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
set "NODEBIN=node.exe"
where node.exe >nul 2>nul
if errorlevel 1 goto missing
"%NODEBIN%" -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)"
if errorlevel 1 goto missing
"%NODEBIN%" server.cjs --stop
if errorlevel 1 pause
exit /b
:missing
echo Please install Node.js 22+ from https://nodejs.org/ and run Start.cmd again.
pause
