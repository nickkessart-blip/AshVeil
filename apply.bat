@echo off
setlocal EnableExtensions
chcp 65001 >nul 2>nul

set "HERE=%~dp0"
set "PS1=%HERE%apply.ps1"

if not exist "%PS1%" (
    echo [apply] ERROR: apply.ps1 not found next to apply.bat:
    echo         "%PS1%"
    pause
    exit /b 1
)

if "%~1"=="" (
    echo [apply] Usage: apply.bat ^<patch-file^>
    echo [apply] Or drag-and-drop a patch file onto apply.bat.
    pause
    exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%" "%~1"
set "RC=%ERRORLEVEL%"
if not "%RC%"=="0" (
    echo.
    echo [apply] Failed with code %RC%.
    pause
)
exit /b %RC%