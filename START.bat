@echo off
chcp 65001 >nul 2>&1
title AECS Tresorerie - Launcher

echo.
echo ╔════════════════════════════════════════╗
echo ║   AECS Tresorerie - Demarrage         ║
echo ╚════════════════════════════════════════╝
echo.

:: Get script directory
set "PROJECT_DIR=%~dp0"
cd /d "%PROJECT_DIR%"

:: Stop existing processes first
echo [1/4] Arret des processus existants...
call :kill_port 8000
call :kill_port 5173
call :kill_port 5174
timeout /t 2 /nobreak >nul

:: Start Backend in new window
echo [2/4] Demarrage du Backend...
start "AECS Backend" cmd /k "cd /d "%PROJECT_DIR%backend" && call venv\Scripts\activate.bat && python -m uvicorn app.main:app --reload --port 8000"

:: Wait for backend to start
timeout /t 4 /nobreak >nul

:: Start Frontend in new window
echo [3/4] Demarrage du Frontend...
start "AECS Frontend" cmd /k "cd /d "%PROJECT_DIR%frontend" && npm run dev"

:: Wait for frontend
timeout /t 5 /nobreak >nul

:: Open browser
echo [4/4] Ouverture du navigateur...
timeout /t 3 /nobreak >nul

:: Try port 5173 first, then 5174
powershell -Command "try { $r = Invoke-WebRequest -Uri 'http://localhost:5173' -UseBasicParsing -TimeoutSec 2; Start-Process 'http://localhost:5173' } catch { Start-Process 'http://localhost:5174' }"

echo.
echo ╔════════════════════════════════════════╗
echo ║   Application demarree!               ║
echo ║                                        ║
echo ║   Backend:  http://localhost:8000     ║
echo ║   Frontend: http://localhost:5173     ║
echo ╚════════════════════════════════════════╝
echo.
echo Laissez les fenetres "AECS Backend" et "AECS Frontend" ouvertes.
echo Pour arreter, executez STOP.bat ou fermez ces fenetres.
echo.
pause
exit /b

:kill_port
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":%1 " ^| findstr "LISTENING"') do (
    taskkill /PID %%a /F >nul 2>&1
)
exit /b
