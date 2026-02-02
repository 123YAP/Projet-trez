@echo off
title AECS Tresorerie
color 0B

echo.
echo   ___   _____ ____ ____    _____                            _      
echo  / _ \ / ____/ __// __/   /_  _/______ ___ ___  _______  __(_)__   
echo / __ \/ __/ / /_ _\ \      / / / __/ -_) _ (_ )/ _ \/ __/ / / -_)  
echo /_/ \_\____/\__//___/     /_/ /_/  \__/\___/__// .__/_/ /_/\__/   
echo                                               /_/                  
echo.
echo  ============================================================
echo                 Demarrage de l'application...
echo  ============================================================
echo.

:: Aller dans le dossier du script
cd /d "%~dp0"

:: Arreter les anciens processus
echo  [*] Arret des processus existants...
taskkill /F /IM python.exe >nul 2>&1
taskkill /F /IM node.exe >nul 2>&1
timeout /t 2 /nobreak >nul

:: Demarrer le backend
echo  [*] Demarrage du serveur backend...
cd /d "%~dp0backend"
start /min "AECS Backend" cmd /c "call venv\Scripts\activate && python -m uvicorn app.main:app --host 127.0.0.1 --port 8000"

:: Attendre que le backend soit pret
echo  [*] Attente du serveur backend...
timeout /t 5 /nobreak >nul

:: Demarrer le frontend
echo  [*] Demarrage du serveur frontend...
cd /d "%~dp0frontend"
start /min "AECS Frontend" cmd /c "npm run dev"

:: Attendre que le frontend soit pret
echo  [*] Attente du serveur frontend...
timeout /t 5 /nobreak >nul

echo.
echo  ============================================================
echo                 APPLICATION DEMARREE !
echo  ============================================================
echo.
echo    URL: http://localhost:5173
echo.
echo    Identifiants:
echo      - admin / aecs2025
echo      - tresorier / tresorier2025
echo.
echo    Pour arreter: fermez cette fenetre ou lancez STOP.bat
echo.
echo  ============================================================
echo.

:: Ouvrir le navigateur
start http://localhost:5173

:: Garder la fenetre ouverte
echo  Appuyez sur une touche pour ARRETER l'application...
pause >nul

:: Arreter les serveurs
echo.
echo  [*] Arret des serveurs...
taskkill /F /IM python.exe >nul 2>&1
taskkill /F /IM node.exe >nul 2>&1
echo  [OK] Application arretee.
timeout /t 2 /nobreak >nul
