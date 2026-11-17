@echo off
setlocal EnableExtensions
chcp 65001 >nul 2>nul

set "HERE=%~dp0"
set "GAME=%HERE%game"

if not exist "%GAME%\package.json" (
    echo [run] ERROR: game folder not found.
    echo        Expected: "%GAME%\package.json"
    echo        Make sure run.bat is in the repository root, next to apply.bat.
    pause
    exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
    echo [run] ERROR: Node.js not found in PATH.
    echo        Install LTS from https://nodejs.org/ and restart this window.
    pause
    exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
    echo [run] ERROR: npm not found in PATH.
    echo        Reinstall Node.js LTS from https://nodejs.org/.
    pause
    exit /b 1
)

pushd "%GAME%"

if not exist "node_modules" (
    echo [run] First launch: installing dependencies, please wait...
    call npm install --no-fund --no-audit --loglevel=error
    if errorlevel 1 (
        echo.
        echo [run] ERROR: npm install failed. Check internet / firewall.
        popd
        pause
        exit /b 1
    )
)

echo.
echo [run] Starting Ash Veil dev server...
echo [run] Browser will open automatically. URL: http://127.0.0.1:5173/
echo [run] Press Ctrl+C in this window to stop the game.
echo.

call npm run dev -- --open

echo.
echo [run] Server stopped.
popd
pause
