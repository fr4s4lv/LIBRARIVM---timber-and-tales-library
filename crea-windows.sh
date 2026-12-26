#!/bin/bash
# Crea Librarium per Windows (sul Mac): un programma da installare e uno portatile.
# Uso: dalla cartella del progetto,  bash crea-windows.sh
set -e
cd "$(dirname "$0")"

echo "▶ Preparo l'app (la stessa dell'iPhone)"
npm run build:mobile

echo "▶ Scarico Electron ed electron-builder (la prima volta ci vuole qualche minuto)"
npm install --no-save electron@latest electron-builder@latest resedit@1
EV=$(node -p "require('electron/package.json').version")
VERSION=$(node -p "require('./package.json').version || '1.0.0'")

echo "▶ Preparo i file del programma"
rm -rf desktop-app
mkdir -p desktop-app/electron/build
cp -R www desktop-app/www
cp electron/main.cjs electron/preload.cjs desktop-app/electron/
cp electron/build/icon.png desktop-app/electron/build/
cat > desktop-app/package.json <<JSON
{
  "name": "librarium",
  "productName": "Librarium",
  "version": "$VERSION",
  "description": "Librarium – la tua biblioteca",
  "author": "Librarium",
  "main": "electron/main.cjs"
}
JSON

# L'icona dentro il file .exe: con Wine la scrive electron-builder, senza Wine la scrive
# electron/after-pack.cjs (resedit).
EDIT=false
if command -v wine >/dev/null 2>&1 || command -v wine64 >/dev/null 2>&1; then EDIT=true; fi

echo "▶ Creo i programmi per Windows (Electron $EV)"
npx electron-builder --win --x64 --config electron/builder.config.cjs --publish never \
  -c.electronVersion="$EV" -c.win.signAndEditExecutable=$EDIT

echo ""
echo "FATTO. Nella cartella dist-windows trovi:"
echo "  Librarium-Installa-$VERSION.exe   → da installare (menu Start, desktop)"
echo "  Librarium-Portatile-$VERSION.exe  → si avvia senza installare (anche da chiavetta)"
open dist-windows 2>/dev/null || true
