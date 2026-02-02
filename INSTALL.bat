@echo off
title AECS Tresorerie - Installation
color 0A
echo.
echo  ============================================================
echo              AECS TRESORERIE - INSTALLATION
echo  ============================================================
echo.
echo  Ce programme va installer toutes les dependances necessaires.
echo.
pause

:: Verifier les droits administrateur
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo.
    echo  [!] Ce script necessite les droits administrateur.
    echo  [!] Clic droit sur INSTALL.bat ^> Executer en tant qu'administrateur
    echo.
    pause
    exit /b 1
)

echo.
echo  [1/6] Verification de Python...
python --version >nul 2>&1
if %errorLevel% neq 0 (
    echo        Python non trouve. Telechargement en cours...
    curl -o python_installer.exe https://www.python.org/ftp/python/3.12.0/python-3.12.0-amd64.exe
    echo        Installation de Python...
    python_installer.exe /quiet InstallAllUsers=1 PrependPath=1 Include_test=0
    del python_installer.exe
    echo        [OK] Python installe
) else (
    echo        [OK] Python deja installe
)

echo.
echo  [2/6] Verification de Node.js...
node --version >nul 2>&1
if %errorLevel% neq 0 (
    echo        Node.js non trouve. Telechargement en cours...
    curl -o node_installer.msi https://nodejs.org/dist/v20.10.0/node-v20.10.0-x64.msi
    echo        Installation de Node.js...
    msiexec /i node_installer.msi /quiet /norestart
    del node_installer.msi
    echo        [OK] Node.js installe
) else (
    echo        [OK] Node.js deja installe
)

echo.
echo  [3/6] Creation de l'environnement Python...
cd /d "%~dp0backend"
if not exist "venv" (
    python -m venv venv
    echo        [OK] Environnement virtuel cree
) else (
    echo        [OK] Environnement virtuel existe deja
)

echo.
echo  [4/6] Installation des dependances Python...
call venv\Scripts\activate
pip install -r requirements.txt --quiet
echo        [OK] Dependances Python installees

echo.
echo  [5/6] Installation des dependances Node.js...
cd /d "%~dp0frontend"
call npm install --silent
echo        [OK] Dependances Node.js installees

echo.
echo  [6/6] Configuration du pare-feu...
netsh advfirewall firewall add rule name="AECS Tresorerie Backend" dir=in action=allow protocol=TCP localport=8000 >nul 2>&1
netsh advfirewall firewall add rule name="AECS Tresorerie Frontend" dir=in action=allow protocol=TCP localport=5173 >nul 2>&1
echo        [OK] Regles de pare-feu ajoutees

echo.
echo  ============================================================
echo              INSTALLATION TERMINEE !
echo  ============================================================
echo.
echo  Pour lancer l'application :
echo    - Double-cliquez sur "AECS-Tresorerie.bat"
echo.
echo  Pour l'acces reseau local :
echo    - Double-cliquez sur "START-LAN.bat"
echo.
echo  Identifiants par defaut :
echo    - admin / aecs2025
echo    - tresorier / tresorier2025
echo.
echo  ============================================================
echo.
pause
