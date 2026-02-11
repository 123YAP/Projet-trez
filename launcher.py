"""
AECS Trésorerie - Launcher
Exécutable pour démarrer l'application
"""

import os
import sys
import subprocess
import webbrowser
import time
import socket
from pathlib import Path

# Déterminer le répertoire de base
if getattr(sys, 'frozen', False):
    BASE_DIR = Path(sys.executable).parent
else:
    BASE_DIR = Path(__file__).parent

BACKEND_DIR = BASE_DIR / "backend"
FRONTEND_DIR = BASE_DIR / "frontend"

def print_banner():
    os.system('cls' if os.name == 'nt' else 'clear')
    print("""
    ╔═══════════════════════════════════════════════════════════╗
    ║                                                           ║
    ║              AECS TRÉSORERIE v2.0.0                       ║
    ║                                                           ║
    ║     Association des Élèves de CentraleSupélec             ║
    ║                                                           ║
    ╚═══════════════════════════════════════════════════════════╝
    """)

def is_port_in_use(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        return s.connect_ex(('localhost', port)) == 0

def kill_existing_processes():
    """Arrête les processus existants sur les ports utilisés."""
    if sys.platform == "win32":
        subprocess.run("taskkill /F /IM python.exe", shell=True,
                      stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        subprocess.run("taskkill /F /IM node.exe", shell=True,
                      stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    else:
        # Linux/macOS: tuer les processus sur les ports 8000 et 5173
        for port in (8000, 5173):
            try:
                subprocess.run(
                    ["fuser", "-k", f"{port}/tcp"],
                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
                )
            except FileNotFoundError:
                pass
    time.sleep(2)

def _venv_python():
    """Chemin vers l'exécutable Python du venv (Windows vs Linux/macOS)."""
    if sys.platform == "win32":
        return BACKEND_DIR / "venv" / "Scripts" / "python.exe"
    return BACKEND_DIR / "venv" / "bin" / "python"


def start_backend():
    """Démarre le serveur backend."""
    print("  [*] Démarrage du backend...")
    
    venv_python = _venv_python()
    
    if not venv_python.exists():
        print("  [!] ERREUR: Environnement Python non trouvé.")
        print(f"      Chemin attendu: {venv_python}")
        print("  [!] Exécutez d'abord install.sh (Linux) ou INSTALL.bat (Windows)")
        return None
    
    env = os.environ.copy()
    env['PYTHONPATH'] = str(BACKEND_DIR)
    
    kwargs = {"cwd": str(BACKEND_DIR), "env": env}
    if sys.platform == "win32":
        startupinfo = subprocess.STARTUPINFO()
        startupinfo.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        startupinfo.wShowWindow = 6  # SW_MINIMIZE
        kwargs["startupinfo"] = startupinfo
        kwargs["creationflags"] = subprocess.CREATE_NEW_CONSOLE
    
    process = subprocess.Popen(
        [str(venv_python), "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
        **kwargs
    )
    
    # Attendre que le backend soit prêt
    print("      Attente du serveur...", end="", flush=True)
    for i in range(30):
        if is_port_in_use(8000):
            print(" OK!")
            print("  [✓] Backend démarré sur http://localhost:8000")
            return process
        print(".", end="", flush=True)
        time.sleep(0.5)
    
    print(" TIMEOUT!")
    print("  [!] Le backend n'a pas démarré à temps")
    return None

def start_frontend():
    """Démarre le serveur frontend."""
    print("  [*] Démarrage du frontend...")
    
    # Vérifier que node_modules existe
    node_modules = FRONTEND_DIR / "node_modules"
    if not node_modules.exists():
        print("  [!] ERREUR: node_modules non trouvé.")
        print("  [!] Exécutez d'abord install.sh (Linux) ou INSTALL.bat (Windows)")
        return None
    
    npm_cmd = "npm.cmd run dev" if sys.platform == "win32" else "npm run dev"
    kwargs = {"cwd": str(FRONTEND_DIR), "shell": True}
    if sys.platform == "win32":
        startupinfo = subprocess.STARTUPINFO()
        startupinfo.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        startupinfo.wShowWindow = 6  # SW_MINIMIZE
        kwargs["startupinfo"] = startupinfo
        kwargs["creationflags"] = subprocess.CREATE_NEW_CONSOLE
    
    process = subprocess.Popen(npm_cmd, **kwargs)
    
    # Attendre que le frontend soit prêt
    print("      Attente du serveur...", end="", flush=True)
    for i in range(30):
        if is_port_in_use(5173):
            print(" OK!")
            print("  [✓] Frontend démarré sur http://localhost:5173")
            return process
        print(".", end="", flush=True)
        time.sleep(0.5)
    
    print(" TIMEOUT!")
    print("  [!] Le frontend n'a pas démarré à temps")
    return None

def main():
    # Configurer le titre de la fenêtre
    if sys.platform == 'win32':
        os.system('title AECS Tresorerie')
    
    print_banner()
    
    print("  Démarrage de l'application...\n")
    
    # Vérifier que les dossiers existent
    if not BACKEND_DIR.exists():
        print(f"  [!] ERREUR: Dossier backend non trouvé: {BACKEND_DIR}")
        input("\n  Appuyez sur Entrée pour quitter...")
        return
    
    if not FRONTEND_DIR.exists():
        print(f"  [!] ERREUR: Dossier frontend non trouvé: {FRONTEND_DIR}")
        input("\n  Appuyez sur Entrée pour quitter...")
        return
    
    # Arrêter les anciens processus
    print("  [*] Arrêt des processus existants...")
    kill_existing_processes()
    print("  [✓] Terminé\n")
    
    # Démarrer le backend
    backend_proc = start_backend()
    if not backend_proc:
        input("\n  Appuyez sur Entrée pour quitter...")
        return
    
    print()
    
    # Démarrer le frontend
    frontend_proc = start_frontend()
    if not frontend_proc:
        backend_proc.terminate()
        input("\n  Appuyez sur Entrée pour quitter...")
        return
    
    # Ouvrir le navigateur
    print("\n  [*] Ouverture du navigateur...")
    time.sleep(1)
    webbrowser.open("http://localhost:5173")
    
    print("""
    ╔═══════════════════════════════════════════════════════════╗
    ║                 APPLICATION DÉMARRÉE !                    ║
    ╠═══════════════════════════════════════════════════════════╣
    ║                                                           ║
    ║   URL: http://localhost:5173                              ║
    ║                                                           ║
    ║   Identifiants:                                           ║
    ║     • admin / aecs2025                                    ║
    ║     • tresorier / tresorier2025                           ║
    ║                                                           ║
    ╠═══════════════════════════════════════════════════════════╣
    ║   Fermez cette fenêtre pour ARRÊTER l'application         ║
    ╚═══════════════════════════════════════════════════════════╝
    """)
    
    try:
        # Garder le programme en vie
        while True:
            time.sleep(1)
            # Vérifier si les processus sont toujours en vie
            if backend_proc.poll() is not None or frontend_proc.poll() is not None:
                print("\n  [!] Un des serveurs s'est arrêté de manière inattendue.")
                break
    except KeyboardInterrupt:
        pass
    
    print("\n  [*] Arrêt de l'application...")
    
    # Arrêter les processus
    try:
        backend_proc.terminate()
        frontend_proc.terminate()
    except:
        pass
    
    kill_existing_processes()
    
    print("  [✓] Application arrêtée.\n")
    time.sleep(2)

if __name__ == "__main__":
    main()
