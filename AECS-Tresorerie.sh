#!/bin/bash
# AECS Tresorerie - Lanceur principal (Linux)
# Equivalent de AECS-Tresorerie.bat
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec "$SCRIPT_DIR/start.sh"
