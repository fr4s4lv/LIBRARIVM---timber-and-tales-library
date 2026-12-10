#!/bin/bash
# Da usare dopo aver modificato il codice o le icone: ricostruisce l'app e riapre Xcode.
set -e
cd "$(dirname "$0")"
npm run build:mobile
npx capacitor-assets generate --ios
npx cap sync ios
npx cap open ios
