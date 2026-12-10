import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  // Identificativo univoco dell'app: se Xcode segnala un conflitto, cambialo
  // (es. com.tuonome.librarium).
  appId: "com.timberandtales.librarium",
  appName: "Librarium",
  // Cartella creata da `npm run build:mobile`
  webDir: "www",
  ios: {
    backgroundColor: "#2a1d14",
    // L'app gestisce già le "safe area" (notch, barra home) via CSS
    contentInset: "never",
  },
};

export default config;
