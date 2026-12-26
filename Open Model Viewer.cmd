@echo off
title Model Viewer
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed, so the viewer opens without its automatic model list.
  echo Press "Open a folder" on the page and choose the Models folder.
  start "" "%~dp0Model Viewer\index.html"
  timeout /t 8 >nul
  exit /b
)
node "Model Viewer\server.mjs" --root Models
if errorlevel 1 pause