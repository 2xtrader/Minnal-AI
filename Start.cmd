@echo off
cd /d "%~dp0"
where cargo >nul 2>&1 && cargo build --release --offline
where node >nul 2>&1 || (echo Install Node.js 22 or newer from nodejs.org & pause & exit /b 1)
set "CSC=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
for %%I in ("%CSC%") do set "WPF=%%~dpIWPF"
"%CSC%" /nologo /reference:"%WPF%\UIAutomationClient.dll" /reference:"%WPF%\UIAutomationTypes.dll" /reference:"%WPF%\WindowsBase.dll" /reference:"%WPF%\PresentationCore.dll" /reference:"%WPF%\PresentationFramework.dll" /reference:"%WPF%\WindowsFormsIntegration.dll" /reference:System.Xaml.dll /target:winexe /out:Minnal.exe Minnal.cs Pointer.cs Controls.cs MiniBar.cs
if errorlevel 1 (echo Desktop build unavailable. Starting without mini bar. & node server.js & pause & exit /b)
start "" "%~dp0Minnal.exe"
