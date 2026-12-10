// Come creare i programmi per Windows e per Mac (electron-builder): lo usano crea-windows.sh e
// crea-mac.sh.
module.exports = {
  appId: "com.timberandtales.librarium",
  productName: "Librarium",
  copyright: "Librarium",
  directories: {
    // la cartella preparata da crea-windows.sh: l'app web e i file di electron/
    app: "desktop-app",
    output: "dist-windows",
    buildResources: "electron/build",
  },
  asar: true,
  // Windows: the icon written into Librarium.exe also without Wine
  afterPack: "./electron/after-pack.cjs",
  win: {
    icon: "electron/build/icon.ico",
    target: [
      { target: "nsis", arch: ["x64"] },
      { target: "portable", arch: ["x64"] },
    ],
  },
  // installabile: si può scegliere la cartella, crea il collegamento sul desktop e nel menu Start
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: "Librarium",
    installerIcon: "electron/build/icon.ico",
    uninstallerIcon: "electron/build/icon.ico",
    artifactName: "Librarium-Installa-${version}.exe",
  },
  // portatile: un solo file, si avvia senza installare (i dati restano in "Librarium-dati")
  portable: {
    artifactName: "Librarium-Portatile-${version}.exe",
    // a fresh temporary folder at every launch: the one left by the previous launch
    // (still locked, or half-cleaned) can no longer stop it from starting
    unpackDirName: false,
  },
  // Mac: un .dmg (trascina Librarium in Applicazioni). Senza firma di sviluppatore Apple: creato e
  // aperto sullo stesso Mac parte subito; copiato su un altro Mac, la prima volta clic destro → Apri.
  mac: {
    icon: "electron/build/icon-mac.png",
    category: "public.app-category.books",
    target: [{ target: "dmg" }],
    identity: null,
    darkModeSupport: true,
    artifactName: "Librarium-${version}-${arch}.${ext}",
  },
  dmg: {
    title: "Librarium",
    contents: [
      { x: 140, y: 190, type: "file" },
      { x: 400, y: 190, type: "link", path: "/Applications" },
    ],
    window: { width: 540, height: 380 },
  },
  // doppio clic su un libro / "Apri con" → Librarium (Windows chiede la prima volta)
  fileAssociations: [
    { ext: ["epub", "kepub"], name: "EPUB", description: "Libro EPUB", role: "Viewer" },
    {
      ext: ["mobi", "prc", "azw", "azw3", "kf8"],
      name: "Kindle",
      description: "Libro Kindle",
      role: "Viewer",
    },
    { ext: ["fb2", "fbz"], name: "FictionBook", description: "Libro FictionBook", role: "Viewer" },
    { ext: ["cbz"], name: "Fumetto", description: "Fumetto CBZ", role: "Viewer" },
    { ext: ["pdf"], name: "PDF", description: "Documento PDF", role: "Viewer" },
  ],
};
