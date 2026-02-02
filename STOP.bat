@echo off
chcp 65001 >nul 2>&1
title AECS Tresorerie - Stop

echo.
echo ╔════════════════════════════════════════╗
echo ║   AECS Tresorerie - Arret             ║
echo ╚════════════════════════════════════════╝
echo.

echo Arret du Backend (port 8000)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8000 " ^| findstr "LISTENING"') do (
    echo   - Arret du processus %%a
    taskkill /PID %%a /F >nul 2>&1
)

echo Arret du Frontend (port 5173)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5173 " ^| findstr "LISTENING"') do (
    echo   - Arret du processus %%a
    taskkill /PID %%a /F >nul 2>&1
)

echo Arret du Frontend (port 5174)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5174 " ^| findstr "LISTENING"') do (
    echo   - Arret du processus %%a
    taskkill /PID %%a /F >nul 2>&1
)

:: Also kill any remaining node and python processes for this project
echo Nettoyage des processus residuels...
taskkill /FI "WINDOWTITLE eq AECS Backend*" /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq AECS Frontend*" /F >nul 2>&1

echo.
echo ╔════════════════════════════════════════╗
echo ║   Tous les services sont arretes      ║
echo ╚════════════════════════════════════════╝
echo.
pause
