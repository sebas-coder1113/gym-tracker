#!/bin/sh
# Publica la app en GitHub Pages: prueba, compila y sube la carpeta dist a la rama gh-pages.
set -e
cd "$(dirname "$0")/.."
npm test
npm run build
REMOTE=$(git remote get-url origin)
NAME=$(git config user.name)
EMAIL=$(git config user.email)
touch dist/.nojekyll
cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="$NAME" -c user.email="$EMAIL" commit -q -m "Publicar $(date +%Y-%m-%d\ %H:%M)"
# Usa la sesión de GitHub CLI (gh) para autenticarse, sin tocar la configuración global de git.
git -c credential.helper= -c credential.helper='!gh auth git-credential' push -q -f "$REMOTE" gh-pages
rm -rf .git
echo "Publicado. Los cambios tardan 1-2 minutos en verse."
