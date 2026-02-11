#!/bin/bash

# AECS Tresorerie - Installation (Linux)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo ""
echo " ============================================================"
echo "              AECS TRESORERIE - INSTALLATION"
echo " ============================================================"
echo ""
echo " Ce programme va installer toutes les dependances necessaires."
echo ""
read -p " Appuyez sur Entree pour continuer..."

# Verifier les droits root (optionnel pour venv/npm, necessaire pour pare-feu)
SUDO_CMD=""
if [ "$EUID" -eq 0 ]; then
    SUDO_CMD=""
else
    SUDO_CMD="sudo"
fi

echo ""
echo " [1/7] Verification de Python..."
if command -v python3 &>/dev/null; then
    echo "        [OK] Python deja installe ($(python3 --version))"
    PYTHON_CMD="python3"
elif command -v python &>/dev/null && python --version 2>&1 | grep -q "3\."; then
    echo "        [OK] Python deja installe ($(python --version))"
    PYTHON_CMD="python"
else
    echo ""
    echo -e " ${RED}[!] Python 3 non trouve.${NC}"
    echo "     Installez-le avec :"
    echo "       Debian/Ubuntu : sudo apt install python3 python3-venv python3-pip"
    echo "       (si apt update echoue : sudo apt install --no-update python3-venv python3-pip)"
    echo "       Fedora/RHEL   : sudo dnf install python3 python3-pip"
    echo ""
    exit 1
fi

echo ""
echo " [2/7] Verification de Node.js..."
if command -v node &>/dev/null; then
    echo "        [OK] Node.js deja installe ($(node --version))"
else
    echo ""
    echo -e " ${RED}[!] Node.js non trouve.${NC}"
    echo "     Installez-le avec :"
    echo "       Debian/Ubuntu : sudo apt install nodejs npm"
    echo "       Ou via NodeSource : https://nodejs.org/"
    echo ""
    exit 1
fi

echo ""
echo ' [3/7] Creation de l'\''environnement Python...'
cd "$SCRIPT_DIR/backend" || exit 1
if [ ! -d "venv" ]; then
    $PYTHON_CMD -m venv venv
    echo "        [OK] Environnement virtuel cree"
else
    echo "        [OK] Environnement virtuel existe deja"
fi

# S'assurer que pip est present dans le venv (certains systemes le creent sans pip)
VENV_PYTHON="$SCRIPT_DIR/backend/venv/bin/python"
VENV_PIP="$SCRIPT_DIR/backend/venv/bin/pip"
if [ ! -f "$VENV_PYTHON" ]; then
    VENV_PYTHON="$SCRIPT_DIR/backend/venv/Scripts/python.exe"
    VENV_PIP="$SCRIPT_DIR/backend/venv/Scripts/pip.exe"
fi
if [ ! -f "$VENV_PIP" ] && [ -f "$VENV_PYTHON" ]; then
    echo "        Installation de pip dans le venv (ensurepip)..."
    "$VENV_PYTHON" -m ensurepip --upgrade 2>/dev/null || true
fi
if [ ! -f "$VENV_PIP" ]; then
    echo ""
    echo -e " ${RED}[!] pip du venv introuvable.${NC}"
    echo "     Le venv existe mais sans pip. Essayez :"
    echo "       rm -rf $SCRIPT_DIR/backend/venv"
    echo "       sudo apt install python3-venv python3-pip"
    echo "       ./install.sh"
    echo ""
    exit 1
fi

echo ""
echo " [4/7] Dependances systeme pour PDF (pkg-config, libcairo)..."
if [ -f /etc/debian_version ] && ! command -v pkg-config &>/dev/null || ! pkg-config --exists cairo 2>/dev/null; then
    if command -v apt-get &>/dev/null; then
        $SUDO_CMD apt-get install -y pkg-config libcairo2-dev 2>/dev/null && echo "        [OK] pkg-config et libcairo installes" || echo "        [--] Installez manuellement : sudo apt install pkg-config libcairo2-dev (ou avec --no-update si apt update echoue)"
    else
        echo "        [--] Sur cette distribution, installez pkg-config et libcairo (dev) si l'installation Python echoue"
    fi
else
    echo "        [OK] pkg-config et cairo deja presents"
fi

echo ""
echo " [5/7] Installation des dependances Python..."
"$VENV_PIP" install -r "$SCRIPT_DIR/backend/requirements.txt" -q
echo "        [OK] Dependances Python installees"

echo ""
echo " [6/7] Installation des dependances Node.js..."
cd "$SCRIPT_DIR/frontend" || exit 1
npm install --silent
echo "        [OK] Dependances Node.js installees"

echo ""
echo " [7/7] Configuration du pare-feu (optionnel)..."
if command -v ufw &>/dev/null && [ -n "$SUDO_CMD" ]; then
    $SUDO_CMD ufw allow 8000/tcp comment "AECS Tresorerie Backend" 2>/dev/null || true
    $SUDO_CMD ufw allow 5173/tcp comment "AECS Tresorerie Frontend" 2>/dev/null || true
    echo "        [OK] Regles UFW ajoutees (ports 8000, 5173)"
elif command -v ufw &>/dev/null; then
    ufw allow 8000/tcp comment "AECS Tresorerie Backend" 2>/dev/null || true
    ufw allow 5173/tcp comment "AECS Tresorerie Frontend" 2>/dev/null || true
    echo "        [OK] Regles UFW ajoutees (ports 8000, 5173)"
else
    echo '        [OK] UFW non utilise - assurez-vous que les ports 8000 et 5173 sont autorises si besoin'
fi

echo ""
echo " ============================================================"
echo "              INSTALLATION TERMINEE !"
echo " ============================================================"
echo ""
echo ' Pour lancer l'\''application :'
echo "   - ./AECS-Tresorerie.sh  (ou python3 launcher.py)"
echo ""
echo ' Pour l'\''acces reseau local :'
echo "   - ./START-LAN.sh"
echo ""
echo " Identifiants par defaut :"
echo "   - admin / aecs2025"
echo "   - tresorier / tresorier2025"
echo ""
echo " ============================================================"
echo ""
read -p " Appuyez sur Entree pour fermer..."
