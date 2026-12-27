@echo off
title Undertoll - hosting online
cd /d "%~dp0"

where node >nul 2>nul
if not errorlevel 1 goto havenode
echo Undertoll needs Node.js to run, and it is not installed on this computer.
echo Get it free from nodejs.org, then open this file again.
goto stop

:havenode
where cloudflared >nul 2>nul
if not errorlevel 1 goto start
if exist "%ProgramFiles(x86)%\cloudflared\cloudflared.exe" goto start
if exist "%ProgramFiles%\cloudflared\cloudflared.exe" goto start
echo Hosting online uses Cloudflare's free tunnel program, and it is not installed yet.
echo.
choice /m "Install it now"
if errorlevel 2 goto stop
winget install --id Cloudflare.cloudflared --exact --source winget
if errorlevel 1 goto stop

:start
node "Game\server.mjs" --online %*

:stop
echo.
pause
