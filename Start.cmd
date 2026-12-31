@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22 or newer from nodejs.org & pause & exit /b 1)
node server.js
if errorlevel 1 pause
