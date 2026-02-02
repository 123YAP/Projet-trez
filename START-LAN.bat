@echo off
title AECS Tresorerie - LAN Mode
echo ============================================
echo   AECS Tresorerie - Mode Reseau Local
echo ============================================
echo.

:: Trouver l'IP locale
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
    for /f "tokens=1" %%b in ("%%a") do (
        set LOCAL_IP=%%b
        goto :found
    )
)
:found
echo IP locale detectee: %LOCAL_IP%
echo.

:: Arreter les processus existants
echo Arret des services existants...
taskkill /F /IM python.exe >nul 2>&1
taskkill /F /IM node.exe >nul 2>&1
timeout /t 2 /nobreak >nul

:: Demarrer le backend sur 0.0.0.0
echo.
echo Demarrage du backend sur 0.0.0.0:8000...
start "Backend" cmd /c "cd /d "%~dp0backend" && call venv\Scripts\activate && python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"

:: Attendre que le backend soit pret
timeout /t 5 /nobreak >nul

:: Demarrer le frontend sur 0.0.0.0
echo Demarrage du frontend sur 0.0.0.0:5173...
start "Frontend" cmd /c "cd /d "%~dp0frontend" && npm run dev -- --host 0.0.0.0"

:: Attendre que le frontend soit pret
timeout /t 5 /nobreak >nul

echo.
echo ============================================
echo   SERVEURS DEMARRES !
echo ============================================
echo.
echo   Acces LOCAL:
echo     http://localhost:5173
echo.
echo   Acces RESEAU (pour autres machines):
echo     http://%LOCAL_IP%:5173
echo.
echo   Les autres utilisateurs doivent se connecter a:
echo     http://%LOCAL_IP%:5173
echo.
echo ============================================
echo.

:: Ouvrir le navigateur
start http://localhost:5173

pause
