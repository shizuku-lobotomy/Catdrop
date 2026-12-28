@echo off
call "%~dp0Start.cmd" --setup
if errorlevel 1 (
  pause
  exit /b 1
)
echo Catdrop is ready. Use Start.cmd to open it.
pause
