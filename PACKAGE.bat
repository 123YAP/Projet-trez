@echo off
title AECS Tresorerie - Creation du package
color 0E
echo.
echo  ============================================================
echo         CREATION DU PACKAGE DE DISTRIBUTION
echo  ============================================================
echo.

cd /d "%~dp0"

:: Nom du package
set PACKAGE_NAME=AECS-Tresorerie-v2.0.0
set OUTPUT_DIR=%USERPROFILE%\Desktop

:: Creer un dossier temporaire
echo  [1/4] Preparation des fichiers...
if exist "%TEMP%\%PACKAGE_NAME%" rmdir /s /q "%TEMP%\%PACKAGE_NAME%"
mkdir "%TEMP%\%PACKAGE_NAME%"

:: Copier les fichiers necessaires (sans node_modules et venv)
echo  [2/4] Copie des fichiers...

:: Backend (sans venv)
xcopy "backend\app" "%TEMP%\%PACKAGE_NAME%\backend\app\" /E /I /Q
copy "backend\requirements.txt" "%TEMP%\%PACKAGE_NAME%\backend\" >nul
copy "backend\bde_bleu.png" "%TEMP%\%PACKAGE_NAME%\backend\" >nul
copy "backend\credentials.json" "%TEMP%\%PACKAGE_NAME%\backend\" >nul 2>&1
copy "backend\client_secrets.json" "%TEMP%\%PACKAGE_NAME%\backend\" >nul 2>&1
copy "backend\token.json" "%TEMP%\%PACKAGE_NAME%\backend\" >nul 2>&1

:: Frontend (sans node_modules)
xcopy "frontend\src" "%TEMP%\%PACKAGE_NAME%\frontend\src\" /E /I /Q
xcopy "frontend\public" "%TEMP%\%PACKAGE_NAME%\frontend\public\" /E /I /Q
copy "frontend\index.html" "%TEMP%\%PACKAGE_NAME%\frontend\" >nul
copy "frontend\package.json" "%TEMP%\%PACKAGE_NAME%\frontend\" >nul
copy "frontend\package-lock.json" "%TEMP%\%PACKAGE_NAME%\frontend\" >nul
copy "frontend\vite.config.ts" "%TEMP%\%PACKAGE_NAME%\frontend\" >nul
copy "frontend\tsconfig.json" "%TEMP%\%PACKAGE_NAME%\frontend\" >nul
copy "frontend\tsconfig.node.json" "%TEMP%\%PACKAGE_NAME%\frontend\" >nul
copy "frontend\tailwind.config.js" "%TEMP%\%PACKAGE_NAME%\frontend\" >nul
copy "frontend\postcss.config.js" "%TEMP%\%PACKAGE_NAME%\frontend\" >nul

:: Exemples de releves
xcopy "Exemples Releves" "%TEMP%\%PACKAGE_NAME%\Exemples Releves\" /E /I /Q 2>nul

:: Scripts et docs
copy "AECS-Tresorerie.bat" "%TEMP%\%PACKAGE_NAME%\" >nul
copy "START-LAN.bat" "%TEMP%\%PACKAGE_NAME%\" >nul
copy "START.bat" "%TEMP%\%PACKAGE_NAME%\" >nul
copy "STOP.bat" "%TEMP%\%PACKAGE_NAME%\" >nul
copy "RESTART.bat" "%TEMP%\%PACKAGE_NAME%\" >nul
copy "INSTALL.bat" "%TEMP%\%PACKAGE_NAME%\" >nul
copy "README.md" "%TEMP%\%PACKAGE_NAME%\" >nul

:: Creer le ZIP
echo  [3/4] Compression en ZIP...
powershell -Command "Compress-Archive -Path '%TEMP%\%PACKAGE_NAME%\*' -DestinationPath '%OUTPUT_DIR%\%PACKAGE_NAME%.zip' -Force"

:: Nettoyer
echo  [4/4] Nettoyage...
rmdir /s /q "%TEMP%\%PACKAGE_NAME%"

echo.
echo  ============================================================
echo                 PACKAGE CREE !
echo  ============================================================
echo.
echo    Fichier: %OUTPUT_DIR%\%PACKAGE_NAME%.zip
echo.
echo    Ce fichier contient tout le necessaire pour installer
echo    l'application sur un autre ordinateur.
echo.
echo    Instructions pour l'utilisateur:
echo      1. Extraire le ZIP
echo      2. Executer INSTALL.bat en administrateur
echo      3. Lancer AECS-Tresorerie.bat
echo.
echo  ============================================================
echo.

:: Ouvrir le dossier
explorer /select,"%OUTPUT_DIR%\%PACKAGE_NAME%.zip"

pause
