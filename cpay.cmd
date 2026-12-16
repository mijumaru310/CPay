@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0cpay.ps1" %*
exit /b %errorlevel%