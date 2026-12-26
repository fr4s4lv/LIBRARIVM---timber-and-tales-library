#!/bin/bash
# Crea Librarium per Mac: un file .dmg (aprilo e trascina Librarium in Applicazioni).
# Uso: dalla cartella del progetto,  bash crea-mac.sh
set -e
cd "$(dirname "$0")"

# il Mac su cui gira: Intel (x64) o chip Apple (arm64)
# (su GitHub si può scegliere con ARCH=x64 o ARCH=arm64)
if [ -z "$ARCH" ]; then
  if [ "$(uname -m)" = "arm64" ]; then ARCH=arm64; else ARCH=x64; fi
fi

echo "▶ Preparo l'app (la stessa dell'iPhone)"
npm run build:mobile

echo "▶ Scarico Electron ed electron-builder (la prima volta ci vuole qualche minuto)"
npm install --no-save electron@latest electron-builder@latest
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

echo "▶ Creo l'app per Mac ($ARCH, Electron $EV)"
CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --mac dmg --$ARCH \
  --config electron/builder.config.cjs --publish never \
  -c.electronVersion="$EV" -c.directories.output=dist-mac

echo ""
echo "FATTO. Nella cartella dist-mac trovi:"
echo "  Librarium-$VERSION-$ARCH.dmg  → aprilo e trascina Librarium nella cartella Applicazioni"
echo "  (dentro dist-mac/mac*/ c'è anche Librarium.app, già pronta da provare)"
open dist-mac 2>/dev/null || true
