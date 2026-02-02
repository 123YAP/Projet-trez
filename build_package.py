"""
Script pour créer le package de distribution AECS Trésorerie.
Usage: python build_package.py
"""

import os
import shutil
import zipfile
from pathlib import Path

# Configuration
PACKAGE_NAME = "AECS-Tresorerie-Portable"
BASE_DIR = Path(__file__).parent
OUTPUT_DIR = BASE_DIR / "dist"

# Fichiers/dossiers à inclure
INCLUDE = {
    # Backend (sans venv)
    "backend/app": "backend/app",
    "backend/requirements.txt": "backend/requirements.txt",
    "backend/bde_bleu.png": "backend/bde_bleu.png",
    "backend/credentials.json": "backend/credentials.json",
    "backend/client_secrets.json": "backend/client_secrets.json",
    "backend/token.json": "backend/token.json",
    
    # Frontend (sans node_modules)
    "frontend/src": "frontend/src",
    "frontend/public": "frontend/public",
    "frontend/index.html": "frontend/index.html",
    "frontend/package.json": "frontend/package.json",
    "frontend/package-lock.json": "frontend/package-lock.json",
    "frontend/vite.config.ts": "frontend/vite.config.ts",
    "frontend/tsconfig.json": "frontend/tsconfig.json",
    "frontend/tsconfig.node.json": "frontend/tsconfig.node.json",
    "frontend/tailwind.config.js": "frontend/tailwind.config.js",
    "frontend/postcss.config.js": "frontend/postcss.config.js",
    
    # Fichiers essentiels
    "AECS-Tresorerie.exe": "AECS-Tresorerie.exe",
    "INSTALL.bat": "INSTALL.bat",
    "START-LAN.bat": "START-LAN.bat",
    "README.md": "README.md",
}

# Fichiers/dossiers à exclure
EXCLUDE = [
    "__pycache__",
    ".pyc",
    "node_modules",
    "venv",
    ".git",
    ".env",
]

def should_exclude(path: str) -> bool:
    """Vérifie si un chemin doit être exclu."""
    for pattern in EXCLUDE:
        if pattern in path:
            return True
    return False

def add_to_zip(zipf: zipfile.ZipFile, source: Path, dest: str):
    """Ajoute un fichier ou dossier au ZIP."""
    if not source.exists():
        print(f"  [!] Non trouvé: {source}")
        return
    
    if source.is_file():
        if not should_exclude(str(source)):
            zipf.write(source, dest)
    else:
        for root, dirs, files in os.walk(source):
            # Filtrer les dossiers exclus
            dirs[:] = [d for d in dirs if not should_exclude(d)]
            
            for file in files:
                if should_exclude(file):
                    continue
                file_path = Path(root) / file
                rel_path = file_path.relative_to(source)
                arcname = f"{dest}/{rel_path}"
                zipf.write(file_path, arcname)

def main():
    print()
    print("=" * 60)
    print("  AECS Trésorerie - Création du package")
    print("=" * 60)
    print()
    
    # Créer le dossier de sortie
    OUTPUT_DIR.mkdir(exist_ok=True)
    
    zip_path = OUTPUT_DIR / f"{PACKAGE_NAME}.zip"
    
    # Supprimer l'ancien ZIP
    if zip_path.exists():
        zip_path.unlink()
    
    print(f"  Création de: {zip_path.name}")
    print()
    
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for source, dest in INCLUDE.items():
            source_path = BASE_DIR / source
            print(f"  [+] {source}")
            add_to_zip(zipf, source_path, dest)
    
    # Afficher le résultat
    size_mb = zip_path.stat().st_size / (1024 * 1024)
    
    print()
    print("=" * 60)
    print(f"  Package créé: {zip_path}")
    print(f"  Taille: {size_mb:.2f} MB")
    print("=" * 60)
    print()
    
    # Ouvrir le dossier
    if os.name == 'nt':
        os.system(f'explorer /select,"{zip_path}"')

if __name__ == "__main__":
    main()
