// Librarium per Windows e Mac (Electron). La finestra mostra la stessa app dell'iPhone (cartella www,
// creata da `npm run build:mobile`); qui ci sono le parti che su iPhone fa Swift:
// la cartella di sincronizzazione, i libri aperti con doppio clic, il menu sul testo selezionato.
const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  ipcMain,
  net,
  protocol,
  shell,
  clipboard,
  screen,
  systemPreferences,
} = require("electron");
const { execFile } = require("node:child_process");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Versione portatile: i dati (libri, impostazioni) restano accanto al programma, non nel PC.
if (process.env.PORTABLE_EXECUTABLE_DIR) {
  app.setPath("userData", path.join(process.env.PORTABLE_EXECUTABLE_DIR, "Librarium-dati"));
}

// ---- registro: cosa succede all'avvio (Librarium-dati\registro.txt, o nei dati del programma) ----
const logFile = () => path.join(app.getPath("userData"), "registro.txt");
function log(...parts) {
  try {
    fs.mkdirSync(app.getPath("userData"), { recursive: true });
    const line = `${new Date().toISOString()}  ${parts.map(String).join(" ")}\n`;
    // keep it short: start again when it grows past 200 KB
    const f = logFile();
    if (fs.existsSync(f) && fs.statSync(f).size > 200_000) fs.writeFileSync(f, "");
    fs.appendFileSync(f, line);
  } catch {
    /* niente registro, pazienza */
  }
}
process.on("uncaughtException", (e) => log("ERRORE", e && e.stack ? e.stack : e));
process.on("unhandledRejection", (e) => log("ERRORE (promessa)", e && e.stack ? e.stack : e));
log("avvio", app.getVersion(), process.platform, process.arch, process.execPath);

// If the graphics stopped the program last time, this time it starts without them.
const gpuFlag = () => path.join(app.getPath("userData"), "senza-grafica.flag");
if (fs.existsSync(gpuFlag())) {
  app.disableHardwareAcceleration();
  log("accelerazione grafica disattivata (problema all'avvio precedente)");
}

const MAC = process.platform === "darwin";
const WWW = path.join(__dirname, "..", "www");
const BOOK_EXT =
  /\.(epub|kepub|pdf|mobi|prc|azw|azw3|kf8|fb2|fbz|cbz|docx|odt|rtf|md|markdown|html?|xhtml|txt)$/i;

// ---- l'app viene servita come un sito: app://librarium/... ----
protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

function serve(request) {
  const { pathname } = new URL(request.url);
  let file = path.normalize(path.join(WWW, decodeURIComponent(pathname)));
  if (!file.startsWith(WWW)) return new Response("", { status: 403 });
  // le pagine dell'app (es. /read/123) sono tutte index.html
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(WWW, "index.html");
  return net.fetch(pathToFileURL(file).toString());
}

// ---- libri aperti con doppio clic / "Apri con" ----
let win = null;
const pending = [];
function receive(argv) {
  const files = argv.slice(1).filter((a) => BOOK_EXT.test(a) && fs.existsSync(a));
  if (!files.length) return;
  pending.push(...files);
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
    win.webContents.send("files:available");
  }
}

// Mac: the Finder hands the files over with an event, not on the command line
app.on("open-file", (e, file) => {
  e.preventDefault();
  receive(["", file]);
});

// ---- la cartella di sincronizzazione (OneDrive, iCloud per Windows, Dropbox, una chiavetta…) ----
const configFile = () => path.join(app.getPath("userData"), "cartella-sincronizzazione.json");
function linkedRoot() {
  try {
    const { root } = JSON.parse(fs.readFileSync(configFile(), "utf8"));
    return root && fs.existsSync(root) ? root : null;
  } catch {
    return null;
  }
}
function inRoot(rel) {
  const root = linkedRoot();
  if (!root) throw new Error("Nessuna cartella collegata");
  const p = path.normalize(path.join(root, rel || ""));
  if (p !== root && !p.startsWith(root + path.sep)) throw new Error("Percorso non valido");
  return p;
}
async function writeAtomic(file, data) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fsp.writeFile(tmp, data);
  await fsp.rename(tmp, file);
}

// ---- the owner of the computer (before resetting the hidden books) ----
// "ok", "failed" (cancelled or wrong), "none" (nothing to ask: no lock configured)
const WIN_OWNER = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($op, $t) { $task = $asTask.MakeGenericMethod($t).Invoke($null, @($op)); $task.Wait(-1) | Out-Null; $task.Result }
[Windows.Security.Credentials.UI.UserConsentVerifier,Windows.Security.Credentials.UI,ContentType=WindowsRuntime] | Out-Null
$a = Await ([Windows.Security.Credentials.UI.UserConsentVerifier]::CheckAvailabilityAsync()) ([Windows.Security.Credentials.UI.UserConsentVerifierAvailability])
if ($a -ne 'Available') { 'none'; exit }
$r = Await ([Windows.Security.Credentials.UI.UserConsentVerifier]::RequestVerificationAsync($env:LIBRARIUM_REASON)) ([Windows.Security.Credentials.UI.UserConsentVerificationResult])
if ($r -eq 'Verified') { 'ok' } else { 'failed' }
`;
function run(file, args, env) {
  return new Promise((resolve) => {
    execFile(file, args, { env: { ...process.env, ...env }, windowsHide: true }, (err, out) =>
      resolve({ err, out: String(out ?? "").trim() }),
    );
  });
}
ipcMain.handle("owner:check", async (_e, reason) => {
  const text = String(reason || "Librarium");
  if (process.platform === "darwin") {
    if (systemPreferences.canPromptTouchID()) {
      try {
        await systemPreferences.promptTouchID(text);
        return "ok";
      } catch {
        return "failed";
      }
    }
    // no Touch ID: the password of the Mac, in the system window
    const quoted = text.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    const { err } = await run("osascript", [
      "-e",
      `do shell script "true" with prompt "${quoted}" with administrator privileges`,
    ]);
    return err ? "failed" : "ok";
  }
  if (process.platform === "win32") {
    const { err, out } = await run(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", WIN_OWNER],
      { LIBRARIUM_REASON: text },
    );
    if (err) return "none";
    const last = out.split(/\r?\n/).pop();
    return last === "ok" || last === "failed" ? last : "none";
  }
  return "none";
});

ipcMain.handle("folder:pick", async () => {
  const r = await dialog.showOpenDialog(win, {
    title: "Scegli la cartella condivisa di Librarium",
    properties: ["openDirectory", "createDirectory"],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const root = r.filePaths[0];
  fs.mkdirSync(app.getPath("userData"), { recursive: true });
  fs.writeFileSync(configFile(), JSON.stringify({ root }));
  return { name: path.basename(root) };
});
ipcMain.handle("folder:status", () => {
  const root = linkedRoot();
  return root ? { linked: true, name: path.basename(root) } : { linked: false };
});
ipcMain.handle("folder:unlink", () => fsp.rm(configFile(), { force: true }));
ipcMain.handle("folder:list", async (_e, dir) => {
  const base = inRoot(dir);
  let names = [];
  try {
    names = await fsp.readdir(base);
  } catch {
    return [];
  }
  const out = [];
  for (const name of names) {
    if (name.startsWith(".") || name.endsWith(".tmp")) continue;
    try {
      const st = await fsp.stat(path.join(base, name));
      out.push({ name, size: st.size, modified: st.mtimeMs, dir: st.isDirectory(), local: true });
    } catch {
      /* sparito nel frattempo */
    }
  }
  return out;
});
ipcMain.handle("folder:readText", async (_e, rel) => {
  try {
    return await fsp.readFile(inRoot(rel), "utf8");
  } catch {
    return null;
  }
});
ipcMain.handle("folder:writeText", (_e, rel, text) => writeAtomic(inRoot(rel), text));
ipcMain.handle("folder:readFile", async (_e, rel) => {
  try {
    return new Uint8Array(await fsp.readFile(inRoot(rel)));
  } catch {
    return null;
  }
});
ipcMain.handle("folder:writeFile", (_e, rel, bytes) =>
  writeAtomic(inRoot(rel), Buffer.from(bytes)),
);
ipcMain.handle("folder:remove", (_e, rel) => fsp.rm(inRoot(rel), { recursive: true, force: true }));

// a PDF is open: Ctrl +/−/0 go to the page (zoom of the PDF), not to the window
let pdfOpen = false;
ipcMain.on("reader:pdf", (_e, open) => {
  pdfOpen = !!open;
});

ipcMain.on("titlebar:color", (_e, color, symbol) => {
  try {
    win?.setTitleBarOverlay({ color, symbolColor: symbol });
  } catch {
    /* not on this system */
  }
});

ipcMain.handle("files:take", async () => {
  const files = pending.splice(0);
  const out = [];
  for (const f of files) {
    try {
      out.push({ name: path.basename(f), bytes: new Uint8Array(await fsp.readFile(f)) });
    } catch {
      /* non leggibile */
    }
  }
  return out;
});

// ---- menu sul testo selezionato (su iPhone è quello di iOS) ----
const LABELS = {
  it: ["Copia", "Seleziona tutto", "Cerca sul web", "Traduci", "Definizione"],
  en: ["Copy", "Select all", "Search the web", "Translate", "Define"],
  fr: ["Copier", "Tout sélectionner", "Rechercher sur le web", "Traduire", "Définition"],
  de: ["Kopieren", "Alles auswählen", "Im Web suchen", "Übersetzen", "Definition"],
  es: ["Copiar", "Seleccionar todo", "Buscar en la web", "Traducir", "Definición"],
  nl: ["Kopiëren", "Alles selecteren", "Zoeken op het web", "Vertalen", "Definitie"],
  pt: ["Copiar", "Selecionar tudo", "Pesquisar na web", "Traduzir", "Definição"],
  sv: ["Kopiera", "Markera allt", "Sök på webben", "Översätt", "Definition"],
  da: ["Kopiér", "Vælg alt", "Søg på nettet", "Oversæt", "Definition"],
  pl: ["Kopiuj", "Zaznacz wszystko", "Szukaj w sieci", "Przetłumacz", "Definicja"],
  ro: ["Copiază", "Selectează tot", "Caută pe web", "Tradu", "Definiție"],
  el: ["Αντιγραφή", "Επιλογή όλων", "Αναζήτηση στο web", "Μετάφραση", "Ορισμός"],
  zh: ["拷贝", "全选", "网上搜索", "翻译", "释义"],
  ru: ["Копировать", "Выбрать всё", "Искать в интернете", "Перевести", "Определение"],
};
async function appLanguage(contents) {
  try {
    const lang = await contents.executeJavaScript(
      "(JSON.parse(localStorage.getItem('librarium:settings:v1') || '{}').language) || ''",
    );
    if (LABELS[lang]) return lang;
  } catch {
    /* pagina non pronta */
  }
  const sys = app.getLocale().slice(0, 2);
  return LABELS[sys] ? sys : "en";
}
function attachTextMenu(contents) {
  contents.on("context-menu", async (_e, params) => {
    const text = (params.selectionText || "").trim();
    if (!text && !params.isEditable) return;
    const lang = await appLanguage(contents);
    const [copy, all, web, translate, define] = LABELS[lang];
    const q = encodeURIComponent(text);
    const items = [{ label: copy, enabled: !!text, click: () => clipboard.writeText(text) }];
    if (params.isEditable) items.push({ label: all, role: "selectAll" });
    if (text) {
      items.push(
        { type: "separator" },
        {
          label: define,
          click: () =>
            shell.openExternal(`https://www.google.com/search?q=define%3A${q}&hl=${lang}`),
        },
        {
          label: translate,
          click: () =>
            shell.openExternal(`https://translate.google.com/?sl=auto&tl=${lang}&text=${q}`),
        },
        {
          label: web,
          click: () => shell.openExternal(`https://www.google.com/search?q=${q}&hl=${lang}`),
        },
      );
    }
    Menu.buildFromTemplate(items).popup({ window: BrowserWindow.fromWebContents(contents) });
  });
}

// ---- la finestra: si ricorda com'era (dimensioni, ingrandita, schermo intero) ----
const stateFile = () => path.join(app.getPath("userData"), "finestra.json");
function loadState() {
  try {
    return JSON.parse(fs.readFileSync(stateFile(), "utf8"));
  } catch {
    return null; // primo avvio
  }
}
function saveState() {
  if (!win) return;
  try {
    fs.mkdirSync(app.getPath("userData"), { recursive: true });
    fs.writeFileSync(
      stateFile(),
      JSON.stringify({
        bounds: win.getNormalBounds(),
        maximized: win.isMaximized(),
        fullscreen: win.isFullScreen(),
      }),
    );
  } catch {
    /* non importante */
  }
}
/** the saved size, if it still fits on one of the screens (a tablet may have changed) */
function savedBounds(state) {
  const b = state && state.bounds;
  if (!b) return null;
  const fits = screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return (
      b.x >= a.x - 50 &&
      b.y >= a.y - 50 &&
      b.x + 200 <= a.x + a.width &&
      b.y + 200 <= a.y + a.height
    );
  });
  return fits ? b : null;
}

function createWindow() {
  const state = loadState();
  const bounds = savedBounds(state);
  win = new BrowserWindow({
    width: bounds ? bounds.width : 1280,
    height: bounds ? bounds.height : 900,
    ...(bounds ? { x: bounds.x, y: bounds.y } : {}),
    minWidth: 380,
    minHeight: 560,
    backgroundColor: "#2a1d14",
    title: "Librarium",
    ...(MAC ? {} : { icon: path.join(__dirname, "build", "icon.png") }),
    autoHideMenuBar: true,
    show: false,
    // no title bar: the app goes up to the top edge, as on the iPad. Windows: the window buttons
    // sit on a strip of the same colour (it follows the screen, see preload); Mac: the three
    // coloured buttons float over the top left corner
    ...(MAC
      ? { titleBarStyle: "hiddenInset", trafficLightPosition: { x: 14, y: 10 } }
      : {
          titleBarStyle: "hidden",
          titleBarOverlay: { color: "#2a1d14", symbolColor: "#efe2c8", height: 32 },
        }),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      spellcheck: false,
    },
  });
  let shown = false;
  const showNow = (why) => {
    if (shown || !win) return;
    shown = true;
    log("finestra mostrata:", why);
    // first launch (or a tablet): the whole screen; then as it was left
    if (!state || state.maximized) win.maximize();
    if (state && state.fullscreen) win.setFullScreen(true);
    win.show();
  };
  win.once("ready-to-show", () => showNow("pronta"));
  // never stay invisible: if the page is slow to be ready, show the window anyway
  setTimeout(() => showNow("dopo 4 secondi"), 4000);
  win.webContents.on("did-fail-load", (_e, code, desc, url) =>
    log("caricamento fallito", code, desc, url),
  );
  win.webContents.on("did-finish-load", () => log("pagina caricata"));
  win.webContents.on("render-process-gone", (_e, d) => {
    log("la pagina si è fermata:", d.reason, d.exitCode);
    if (d.reason !== "clean-exit" && win) win.reload();
  });
  for (const ev of [
    "resize",
    "move",
    "maximize",
    "unmaximize",
    "enter-full-screen",
    "leave-full-screen",
  ])
    win.on(ev, () => {
      clearTimeout(win.__save);
      win.__save = setTimeout(saveState, 400);
    });
  win.on("close", saveState);
  // no accidental zoom when pinching the screen with the fingers
  win.webContents.setVisualZoomLevelLimits(1, 1);
  win.loadURL("app://librarium/");
  // i collegamenti esterni si aprono nel browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?|mailto):/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith("app://")) {
      e.preventDefault();
      if (/^(https?|mailto):/i.test(url)) shell.openExternal(url);
    }
  });
  // F11: schermo intero; Ctrl +/-/0 (⌘ sul Mac): zoom
  win.webContents.on("before-input-event", (e, input) => {
    if (input.type !== "keyDown") return;
    const mod = MAC ? input.meta : input.control;
    if (input.key === "F11" && !MAC) {
      win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    } else if (pdfOpen && mod && ["+", "=", "-", "0"].includes(input.key)) {
      // the PDF zooms itself
    } else if (mod && (input.key === "+" || input.key === "=")) {
      win.webContents.setZoomLevel(win.webContents.getZoomLevel() + 0.5);
      e.preventDefault();
    } else if (mod && input.key === "-") {
      win.webContents.setZoomLevel(win.webContents.getZoomLevel() - 0.5);
      e.preventDefault();
    } else if (mod && input.key === "0") {
      win.webContents.setZoomLevel(0);
      e.preventDefault();
    }
  });
  attachTextMenu(win.webContents);
  win.on("closed", () => (win = null));
}

// ---- the Mac menu bar ----
const MENU = {
  it: {
    about: "Informazioni su Librarium",
    hide: "Nascondi Librarium",
    hideOthers: "Nascondi altre",
    showAll: "Mostra tutte",
    quit: "Esci da Librarium",
    edit: "Modifica",
    undo: "Annulla",
    redo: "Ripristina",
    cut: "Taglia",
    copy: "Copia",
    paste: "Incolla",
    selectAll: "Seleziona tutto",
    view: "Vista",
    fullscreen: "Schermo intero",
    window: "Finestra",
    minimize: "Contrai",
    zoom: "Ridimensiona",
    close: "Chiudi",
  },
  en: {
    about: "About Librarium",
    hide: "Hide Librarium",
    hideOthers: "Hide Others",
    showAll: "Show All",
    quit: "Quit Librarium",
    edit: "Edit",
    undo: "Undo",
    redo: "Redo",
    cut: "Cut",
    copy: "Copy",
    paste: "Paste",
    selectAll: "Select All",
    view: "View",
    fullscreen: "Enter Full Screen",
    window: "Window",
    minimize: "Minimize",
    zoom: "Zoom",
    close: "Close",
  },
};
function macMenu() {
  const L = MENU[app.getLocale().slice(0, 2)] || MENU.en;
  return Menu.buildFromTemplate([
    {
      label: "Librarium",
      submenu: [
        { role: "about", label: L.about },
        { type: "separator" },
        { role: "hide", label: L.hide },
        { role: "hideOthers", label: L.hideOthers },
        { role: "unhide", label: L.showAll },
        { type: "separator" },
        { role: "quit", label: L.quit },
      ],
    },
    {
      label: L.edit,
      submenu: [
        { role: "undo", label: L.undo },
        { role: "redo", label: L.redo },
        { type: "separator" },
        { role: "cut", label: L.cut },
        { role: "copy", label: L.copy },
        { role: "paste", label: L.paste },
        { role: "selectAll", label: L.selectAll },
      ],
    },
    { label: L.view, submenu: [{ role: "togglefullscreen", label: L.fullscreen }] },
    {
      label: L.window,
      submenu: [
        { role: "minimize", label: L.minimize },
        { role: "zoom", label: L.zoom },
        { type: "separator" },
        { role: "close", label: L.close },
      ],
    },
  ]);
}

// Windows: the taskbar groups the windows under the icon of Librarium (the one of its shortcuts)
if (process.platform === "win32") app.setAppUserModelId("com.timberandtales.librarium");

if (!app.requestSingleInstanceLock()) {
  log("Librarium risulta già aperto: questa copia si chiude");
  app.quit();
} else {
  app.on("second-instance", (_e, argv) => {
    log("seconda apertura: porto in primo piano la finestra già aperta");
    if (win && !win.isVisible()) win.show();
    receive(argv);
  });
  app.on("child-process-gone", (_e, d) => {
    log("processo fermato:", d.type, d.reason, d.exitCode);
    // the graphics process failed: next time start without hardware acceleration
    if (d.type === "GPU" && d.reason !== "clean-exit") {
      try {
        fs.writeFileSync(gpuFlag(), "1");
      } catch {
        /* pazienza */
      }
    }
  });
  app.whenReady().then(() => {
    // Windows: no menu bar. Mac: the usual menu at the top of the screen (copy and paste with ⌘
    // work through it)
    Menu.setApplicationMenu(MAC ? macMenu() : null);
    protocol.handle("app", serve);
    receive(process.argv);
    createWindow();
    // turning a tablet (e.g. Surface): a maximised window follows by itself, a full-screen one
    // is fitted again to the screen in its new orientation
    screen.on("display-metrics-changed", (_e, display, changed) => {
      if (!win || !win.isFullScreen()) return;
      if (!changed.includes("rotation") && !changed.includes("bounds")) return;
      if (screen.getDisplayMatching(win.getBounds()).id !== display.id) return;
      win.setFullScreen(false);
      setTimeout(() => win && win.setFullScreen(true), 150);
    });
  });
  app.on("window-all-closed", () => {
    log("chiusura");
    app.quit();
    // never stay alive in the background
    setTimeout(() => app.exit(0), 3000);
  });
}
