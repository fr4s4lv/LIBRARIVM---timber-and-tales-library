#!/bin/bash
# Crea il progetto Xcode di Librarium. Da lanciare UNA volta sola:  bash setup-ios.sh
set -e
cd "$(dirname "$0")"

echo ""
echo "▶ 1/6  Controllo Node.js"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js non è installato. Scaricalo da https://nodejs.org (versione LTS), installalo e rilancia questo script."
  exit 1
fi
node -v

echo ""
echo "▶ 2/6  Installo i componenti del progetto (può richiedere qualche minuto)"
npm install

echo ""
echo "▶ 3/6  Installo Capacitor (il ponte tra web e iPhone)"
npm install @capacitor/core @capacitor/ios
npm install -D @capacitor/cli @capacitor/assets

echo ""
echo "▶ 4/6  Preparo l'app"
npm run build:mobile

echo ""
echo "▶ 5/6  Creo il progetto Xcode e l'icona"
if [ ! -d ios ]; then
  npx cap add ios
fi
npx capacitor-assets generate --ios
npx cap sync ios

echo ""
echo "▶ 6/6  Apro Xcode"
npx cap open ios

echo ""
echo "✅ Fatto. Ora segui la GUIDA_iOS.md per premere Play in Xcode."
