@echo off
REM Full deploy: works from cmd.exe, PowerShell, or double-click. (.\deploy.ps1 in cmd does NOT run the script.)
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy.ps1"
exit /b %ERRORLEVEL%
