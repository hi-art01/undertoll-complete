@echo off
title Undertoll
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Undertoll needs Node.js to run, and it is not installed on this computer.
  echo Get it free from nodejs.org, then open this file again.
  pause
  exit /b
)
node "Game\server.mjs"
if errorlevel 1 pause