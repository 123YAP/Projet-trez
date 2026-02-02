@echo off
title AECS Tresorerie - Build Package
color 0E

echo.
echo  ============================================================
echo           AECS TRESORERIE - CREATION DU PACKAGE
echo  ============================================================
echo.

cd /d "%~dp0"

:: Variables
set PACKAGE_NAME=AECS-Tresorerie-Portable
set OUTPUT_DIR=%~dp0dist
set TEMP_DIR=%TEMP%\%PACKAGE_NAME%

:: Creer le dossier de sortie
if not exist "%OUTPUT_DIR%" mkdir "%OUTPUT_DIR%"

:: Nettoyer
echo  [1/7] Nettoyage...
if exist "%TEMP_DIR%" rmdir /s /q "%TEMP_DIR%"
mkdir "%TEMP_DIR%"

:: Compiler l'executable si necessaire
echo  [2/7] Verification de l'executable...
if not exist "AECS-Tresorerie.exe" (
    echo        Compilation de l'executable...
    if exist "launcher.py" (
        call backend\venv\Scripts\pyinstaller.exe --onefile --console --name "AECS-Tresorerie" --distpath "." --workpath "build" --specpath "build" --clean launcher.py >nul 2>&1
        if exist "build" rmdir /s /q "build"
    ) else (
        echo        [!] launcher.py non trouve, creation...
        call :create_launcher
        call backend\venv\Scripts\pyinstaller.exe --onefile --console --name "AECS-Tresorerie" --distpath "." --workpath "build" --specpath "build" --clean launcher.py >nul 2>&1
        if exist "build" rmdir /s /q "build"
        del launcher.py
    )
)
echo        [OK] Executable pret

:: Copier le backend
echo  [3/7] Copie du backend...
xcopy "backend\app" "%TEMP_DIR%\backend\app\" /E /I /Q >nul
copy "backend\requirements.txt" "%TEMP_DIR%\backend\" >nul
copy "backend\bde_bleu.png" "%TEMP_DIR%\backend\" >nul
if exist "backend\credentials.json" copy "backend\credentials.json" "%TEMP_DIR%\backend\" >nul
if exist "backend\client_secrets.json" copy "backend\client_secrets.json" "%TEMP_DIR%\backend\" >nul
if exist "backend\token.json" copy "backend\token.json" "%TEMP_DIR%\backend\" >nul

:: Supprimer __pycache__
for /d /r "%TEMP_DIR%\backend" %%d in (__pycache__) do @if exist "%%d" rmdir /s /q "%%d"

:: Copier le frontend
echo  [4/7] Copie du frontend...
xcopy "frontend\src" "%TEMP_DIR%\frontend\src\" /E /I /Q >nul
xcopy "frontend\public" "%TEMP_DIR%\frontend\public\" /E /I /Q >nul
copy "frontend\index.html" "%TEMP_DIR%\frontend\" >nul
copy "frontend\package.json" "%TEMP_DIR%\frontend\" >nul
copy "frontend\package-lock.json" "%TEMP_DIR%\frontend\" >nul
copy "frontend\vite.config.ts" "%TEMP_DIR%\frontend\" >nul
copy "frontend\tsconfig.json" "%TEMP_DIR%\frontend\" >nul
copy "frontend\tsconfig.node.json" "%TEMP_DIR%\frontend\" >nul
copy "frontend\tailwind.config.js" "%TEMP_DIR%\frontend\" >nul
copy "frontend\postcss.config.js" "%TEMP_DIR%\frontend\" >nul

:: Copier les fichiers essentiels
echo  [5/7] Copie des fichiers essentiels...
copy "AECS-Tresorerie.exe" "%TEMP_DIR%\" >nul
copy "INSTALL.bat" "%TEMP_DIR%\" >nul
copy "START-LAN.bat" "%TEMP_DIR%\" >nul
copy "README.md" "%TEMP_DIR%\" >nul

:: Creer le ZIP
echo  [6/7] Compression...
powershell -Command "Compress-Archive -Path '%TEMP_DIR%\*' -DestinationPath '%OUTPUT_DIR%\%PACKAGE_NAME%.zip' -Force"

:: Nettoyer
echo  [7/7] Nettoyage...
rmdir /s /q "%TEMP_DIR%"

:: Resultat
echo.
echo  ============================================================
echo                    PACKAGE CREE !
echo  ============================================================
echo.
echo    Fichier: %OUTPUT_DIR%\%PACKAGE_NAME%.zip
echo.
for %%A in ("%OUTPUT_DIR%\%PACKAGE_NAME%.zip") do echo    Taille: %%~zA bytes
echo.
echo  ============================================================
echo.

:: Ouvrir le dossier
explorer /select,"%OUTPUT_DIR%\%PACKAGE_NAME%.zip"

pause
goto :eof

:create_launcher
(
echo """
echo AECS Tresorerie - Launcher
echo """
echo import os, sys, subprocess, webbrowser, time, socket
echo from pathlib import Path
echo.
echo if getattr^(sys, 'frozen', False^):
echo     BASE_DIR = Path^(sys.executable^).parent
echo else:
echo     BASE_DIR = Path^(__file__^).parent
echo.
echo BACKEND_DIR = BASE_DIR / "backend"
echo FRONTEND_DIR = BASE_DIR / "frontend"
echo.
echo def is_port_in_use^(port^):
echo     with socket.socket^(socket.AF_INET, socket.SOCK_STREAM^) as s:
echo         return s.connect_ex^(^('localhost', port^)^) == 0
echo.
echo def main^(^):
echo     os.system^('cls'^)
echo     print^("\n  AECS TRESORERIE v2.0.0\n"^)
echo     print^("  Demarrage...\\n"^)
echo     subprocess.run^('taskkill /F /IM python.exe', shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL^)
echo     subprocess.run^('taskkill /F /IM node.exe', shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL^)
echo     time.sleep^(2^)
echo     venv_python = BACKEND_DIR / "venv" / "Scripts" / "python.exe"
echo     if not venv_python.exists^(^):
echo         print^("  [!] Executez INSTALL.bat d'abord"^)
echo         input^("  Appuyez sur Entree..."^)
echo         return
echo     si = subprocess.STARTUPINFO^(^)
echo     si.dwFlags ^|= subprocess.STARTF_USESHOWWINDOW
echo     si.wShowWindow = 6
echo     subprocess.Popen^([str^(venv_python^), "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"], cwd=str^(BACKEND_DIR^), startupinfo=si, creationflags=subprocess.CREATE_NEW_CONSOLE^)
echo     for _ in range^(30^):
echo         if is_port_in_use^(8000^): break
echo         time.sleep^(0.5^)
echo     subprocess.Popen^('npm.cmd run dev', cwd=str^(FRONTEND_DIR^), startupinfo=si, creationflags=subprocess.CREATE_NEW_CONSOLE, shell=True^)
echo     for _ in range^(30^):
echo         if is_port_in_use^(5173^): break
echo         time.sleep^(0.5^)
echo     webbrowser.open^("http://localhost:5173"^)
echo     print^("  Application demarree!"^)
echo     print^("  URL: http://localhost:5173"^)
echo     print^("  Login: admin / aecs2025"^)
echo     print^("\\n  Fermez cette fenetre pour arreter."^)
echo     try:
echo         while True: time.sleep^(1^)
echo     except: pass
echo     subprocess.run^('taskkill /F /IM python.exe', shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL^)
echo     subprocess.run^('taskkill /F /IM node.exe', shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL^)
echo.
echo if __name__ == "__main__": main^(^)
) > launcher.py
goto :eof
