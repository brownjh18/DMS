@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20.9 or newer is required. Install it from https://nodejs.org/
  pause
  exit /b 1
)
node bridge.js
pause
