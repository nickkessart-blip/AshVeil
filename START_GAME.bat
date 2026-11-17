@echo off
setlocal
chcp 65001 >nul 2>nul
cd /d "%~dp0"
title Ash Veil v3.6.0 Portable
if not exist "game\index.html" (
 echo [ERROR] Extract the entire ZIP before launching.
 pause
 exit /b 1
)
where powershell.exe >nul 2>nul
if errorlevel 1 (
 echo [ERROR] Windows PowerShell not found. See README_FIRST.txt.
 pause
 exit /b 1
)
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0runtime\prepare-data.ps1"
if errorlevel 1 (
 pause
 exit /b 1
)
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0runtime\server.ps1"
if errorlevel 1 pause
