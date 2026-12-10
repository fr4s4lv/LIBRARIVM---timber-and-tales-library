#!/bin/bash
# Crea il file .ipa di Librarium dal Terminale (senza aprire Xcode).
# Uso: dalla cartella del progetto,  bash make_ipa.sh
# Il risultato è in dist-ios/Librarium.ipa
#
# Con l'account sviluppatore gratuito l'IPA si installa solo sui tuoi dispositivi registrati in
# Xcode e scade dopo 7 giorni (come quando premi ▶); con l'account a pagamento dura un anno.
set -e
cd "$(dirname "$0")"

PROJECT="ios/App/App.xcodeproj"
SCHEME="App"
TEAM="7U7HRBY8JQ"
OUT="dist-ios"
ARCHIVE="$OUT/Librarium.xcarchive"

echo "▶ Preparo l'app (la stessa del Mac e di Windows)"
npm run build:mobile
npx cap sync ios

echo "▶ Compilo l'archivio (qualche minuto)"
rm -rf "$OUT"
mkdir -p "$OUT"
xcodebuild archive \
  -project "$PROJECT" \
  -scheme "$SCHEME" \
  -configuration Release \
  -destination "generic/platform=iOS" \
  -archivePath "$ARCHIVE" \
  -allowProvisioningUpdates \
  DEVELOPMENT_TEAM="$TEAM" \
  CODE_SIGN_STYLE=Automatic \
  | grep -E "error:|warning: .*sign|ARCHIVE (SUCCEEDED|FAILED)" || true

if [ ! -d "$ARCHIVE" ]; then
  echo ""
  echo "ERRORE: l'archivio non è stato creato. Apri il progetto in Xcode (npx cap open ios),"
  echo "controlla in 'Signing & Capabilities' che il team sia selezionato e riprova."
  exit 1
fi

echo "▶ Creo il file .ipa"
cat > "$OUT/ExportOptions.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key>
  <string>development</string>
  <key>teamID</key>
  <string>$TEAM</string>
  <key>signingStyle</key>
  <string>automatic</string>
  <key>compileBitcode</key>
  <false/>
  <key>stripSwiftSymbols</key>
  <true/>
</dict>
</plist>
PLIST

xcodebuild -exportArchive \
  -archivePath "$ARCHIVE" \
  -exportPath "$OUT" \
  -exportOptionsPlist "$OUT/ExportOptions.plist" \
  -allowProvisioningUpdates \
  | grep -E "error:|EXPORT (SUCCEEDED|FAILED)" || true

IPA=$(ls "$OUT"/*.ipa 2>/dev/null | head -1)
if [ -z "$IPA" ]; then
  echo ""
  echo "ERRORE: il file .ipa non è stato creato (vedi i messaggi qui sopra)."
  exit 1
fi
[ "$IPA" != "$OUT/Librarium.ipa" ] && mv "$IPA" "$OUT/Librarium.ipa"

echo ""
echo "FATTO: $OUT/Librarium.ipa"
echo "Per installarlo: collega iPhone/iPad, apri Xcode → Window → Devices and Simulators,"
echo "scegli il dispositivo e trascina il file .ipa nella lista 'Installed Apps'."
open "$OUT" 2>/dev/null || true
