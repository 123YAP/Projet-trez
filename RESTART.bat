@echo off
chcp 65001 >nul 2>&1
title AECS Tresorerie - Restart

echo.
echo ╔════════════════════════════════════════╗
echo ║   AECS Tresorerie - Redemarrage       ║
echo ╚════════════════════════════════════════╝
echo.

set "PROJECT_DIR=%~dp0"

:: Stop all services
echo Arret des services...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8000 " ^| findstr "LISTENING"') do taskkill /PID %%a /F >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5173 " ^| findstr "LISTENING"') do taskkill /PID %%a /F >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5174 " ^| findstr "LISTENING"') do taskkill /PID %%a /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq AECS Backend*" /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq AECS Frontend*" /F >nul 2>&1

timeout /t 2 /nobreak >nul
echo   OK

:: Start services
echo Demarrage du Backend...
start "AECS Backend" cmd /k "cd /d "%PROJECT_DIR%backend" && call venv\Scripts\activate.bat && python -m uvicorn app.main:app --reload --port 8000"

timeout /t 4 /nobreak >nul

echo Demarrage du Frontend...
start "AECS Frontend" cmd /k "cd /d "%PROJECT_DIR%frontend" && npm run dev"

timeout /t 5 /nobreak >nul

echo Ouverture du navigateur...
timeout /t 3 /nobreak >nul
powershell -Command "try { $r = Invoke-WebRequest -Uri 'http://localhost:5173' -UseBasicParsing -TimeoutSec 2; Start-Process 'http://localhost:5173' } catch { Start-Process 'http://localhost:5174' }"

echo.
echo ╔════════════════════════════════════════╗
echo ║   Redemarrage termine!                ║
echo ╚════════════════════════════════════════╝
echo.
pause
