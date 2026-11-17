@echo off
setlocal EnableExtensions
chcp 65001 >nul 2>nul

set "HERE=%~dp0"
set "CTOR=%HERE%constructor"

if not exist "%CTOR%\package.json" (
    echo [ctor] ERROR: constructor folder not found.
    echo        Expected: "%CTOR%\package.json"
    pause
    exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
    echo [ctor] ERROR: Node.js not found in PATH.
    echo        Install LTS from https://nodejs.org/ and restart this window.
    pause
    exit /b 1
)

pushd "%CTOR%"

if not exist "node_modules" (
    echo [ctor] First launch: installing dependencies...
    call npm install --no-fund --no-audit --loglevel=error
    if errorlevel 1 (
        echo [ctor] ERROR: npm install failed. Check internet / firewall.
        popd
        pause
        exit /b 1
    )
)

echo.
echo [ctor] Starting Constructor dev server...
echo [ctor] URL: http://127.0.0.1:5174/
echo [ctor] Press Ctrl+C to stop.
echo.

call npm run dev -- --open

echo.
echo [ctor] Server stopped.
popd
pause
