#!/bin/bash
# AECS Tresorerie - Demarrage (Linux)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"

# Resoudre le Python du venv (Linux ou Windows sous WSL)
VENV_PYTHON="$BACKEND_DIR/venv/bin/python"
[ ! -f "$VENV_PYTHON" ] && VENV_PYTHON="$BACKEND_DIR/venv/Scripts/python.exe"

kill_port() {
    local port=$1
    command -v fuser &>/dev/null && fuser -k "${port}/tcp" 2>/dev/null
}

cleanup() {
    echo ""
    echo "  [*] Arret des serveurs..."
    [ -n "$BACKEND_PID" ] && kill "$BACKEND_PID" 2>/dev/null
    [ -n "$FRONTEND_PID" ] && kill "$FRONTEND_PID" 2>/dev/null
    kill_port 8000
    kill_port 5173
    kill_port 5174
    echo "  [OK] Application arretee."
    exit 0
}

trap cleanup INT TERM

echo ""
echo "   ___   _____ ____ ____    _____                            _      "
echo "  / _ \ / ____/ __// __/   /_  _/______ ___ ___  _______  __(_)__   "
echo " / __ \/ __/ / /_ _\ \      / / / __/ -_) _ (_ )/ _ \/ __/ / / -_)  "
echo "/_/ \_\____/\__//___/     /_/ /_/  \__/\___/__// .__/_/ /_/\__/   "
echo "                                              /_/                   "
echo ""
echo "  ============================================================"
echo "                 Demarrage de l'application..."
echo "  ============================================================"
echo ""

# Arreter les anciens processus
echo "  [*] Arret des processus existants..."
kill_port 8000
kill_port 5173
kill_port 5174
sleep 2

# Verifier le venv et node_modules
if [ ! -f "$VENV_PYTHON" ]; then
    echo "  [!] Environnement Python non trouve. Lancez d'abord: ./install.sh"
    exit 1
fi
if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
    echo "  [!] node_modules non trouve. Lancez d'abord: ./install.sh"
    exit 1
fi

# Demarrer le backend
echo "  [*] Demarrage du serveur backend..."
cd "$BACKEND_DIR" || exit 1
PYTHONPATH="$BACKEND_DIR" "$VENV_PYTHON" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 &
BACKEND_PID=$!
cd "$SCRIPT_DIR" || exit 1

echo "  [*] Attente du serveur backend..."
sleep 4

# Demarrer le frontend
echo "  [*] Demarrage du serveur frontend..."
cd "$FRONTEND_DIR" || exit 1
npm run dev &
FRONTEND_PID=$!
cd "$SCRIPT_DIR" || exit 1

echo "  [*] Attente du serveur frontend..."
sleep 5

echo ""
echo "  ============================================================"
echo "                 APPLICATION DEMARREE !"
echo "  ============================================================"
echo ""
echo "    URL: http://localhost:5173"
echo ""
echo "    Identifiants:"
echo "      - admin / aecs2025"
echo "      - tresorier / tresorier2025"
echo ""
echo "    Pour arreter: fermez cette fenetre ou Ctrl+C, ou appuyez sur Entree"
echo ""
echo "  ============================================================"
echo ""

# Ouvrir le navigateur
if command -v xdg-open &>/dev/null; then
    xdg-open "http://localhost:5173" 2>/dev/null &
elif command -v sensible-browser &>/dev/null; then
    sensible-browser "http://localhost:5173" 2>/dev/null &
fi

# Attendre que l'utilisateur arrete
read -p "  Appuyez sur Entree pour ARRETER l'application... "

cleanup
