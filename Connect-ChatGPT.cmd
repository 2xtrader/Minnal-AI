@echo off
cd /d "%~dp0"
set "CODEX_HOME=%LOCALAPPDATA%\MinnalAI\codex"
if not exist "%CODEX_HOME%" mkdir "%CODEX_HOME%"
call npm ci --no-audit --no-fund
if errorlevel 1 (pause & exit /b 1)
call npm run connect
pause
