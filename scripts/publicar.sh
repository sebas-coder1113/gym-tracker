#!/bin/sh
# Publica la app: prueba, compila y sube la rama main a GitHub.
# GitHub hace el resto (.github/workflows/publicar.yml) y la deja en línea en 1-2 minutos.
set -e
cd "$(dirname "$0")/.."
npm test
npm run build
if [ -n "$(git status --porcelain)" ]; then
  echo "Hay cambios sin guardar en un commit. Guárdalos antes de publicar." >&2
  exit 1
fi
# Usa la sesión de GitHub CLI (gh) para autenticarse, sin tocar la configuración global de git.
git -c credential.helper= -c credential.helper='!gh auth git-credential' push -q origin main
echo "Subido. GitHub lo publica en 1-2 minutos."
