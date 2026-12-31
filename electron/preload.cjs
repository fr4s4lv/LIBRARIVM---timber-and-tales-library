// Il ponte tra l'app e Windows / Mac: le stesse funzioni che su iPhone danno i plugin Swift.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("librariumDesktop", {
  reader: {
    pdfOpen: (open) => ipcRenderer.send("reader:pdf", !!open),
  },
  platform: process.platform,
  owner: (reason) => ipcRenderer.invoke("owner:check", reason),
  folder: {
    pick: () => ipcRenderer.invoke("folder:pick"),
    status: () => ipcRenderer.invoke("folder:status"),
    unlink: () => ipcRenderer.invoke("folder:unlink"),
    list: (dir) => ipcRenderer.invoke("folder:list", dir),
    readText: (p) => ipcRenderer.invoke("folder:readText", p),
    writeText: (p, text) => ipcRenderer.invoke("folder:writeText", p, text),
    readFile: (p) => ipcRenderer.invoke("folder:readFile", p),
    writeFile: (p, bytes) => ipcRenderer.invoke("folder:writeFile", p, bytes),
    remove: (p) => ipcRenderer.invoke("folder:remove", p),
  },
  files: {
    take: () => ipcRenderer.invoke("files:take"),
    onAvailable: (cb) => {
      const h = () => cb();
      ipcRenderer.on("files:available", h);
      return () => ipcRenderer.removeListener("files:available", h);
    },
  },
});

// ---- the look of the Mac/iPad on Windows ----
// A strip at the top for the window buttons (as the status bar on the iPad), from which the window
// is moved; thin scrollbars that appear only over the content.
const CSS = `
:root.desktop-win .safe-top { padding-top: max(env(safe-area-inset-top), 32px) !important; }
#librarium-drag { position: fixed; top: 0; left: 0; right: 150px; height: 32px; z-index: 2147483000;
  -webkit-app-region: drag; }
:root.desktop-win ::-webkit-scrollbar { width: 10px; height: 10px; background: transparent; }
:root.desktop-win ::-webkit-scrollbar-track { background: transparent; }
:root.desktop-win ::-webkit-scrollbar-thumb { background: rgb(128 128 128 / 0.45); border-radius: 10px;
  border: 3px solid transparent; background-clip: padding-box; }
:root.desktop-win ::-webkit-scrollbar-thumb:hover { background-color: rgb(128 128 128 / 0.7); }
:root.desktop-win ::-webkit-scrollbar-corner { background: transparent; }
/* gothic: the pinnacles stop under the strip of the window buttons */
:root.desktop-win .goth-crown { --spire-h: calc(var(--col-w) * 1.75); }
`;

// Mac: the three coloured buttons float over the top left corner; a strip as tall as them keeps
// the app's buttons clear of them, and moves the window. Scrollbars stay the Mac's own.
const MAC_CSS = `
:root.desktop-mac .safe-top { padding-top: max(env(safe-area-inset-top), 28px) !important; }
#librarium-drag { position: fixed; top: 0; left: 0; right: 0; height: 28px; z-index: 2147483000;
  -webkit-app-region: drag; }
:root.desktop-mac .goth-crown { --spire-h: calc(var(--col-w) * 1.75); }
`;
const MAC = process.platform === "darwin";

function parse(c) {
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const [r, g, b, a = "1"] = m[1].split(/[ ,/]+/).filter(Boolean);
  if (Number(a) < 0.5) return null;
  return [Number(r), Number(g), Number(b)];
}
const hex = (rgb) => "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

/** the colour of the screen just under the strip, so the window buttons blend with it */
let last = "";
function syncTitleBar() {
  let el = document.elementFromPoint(window.innerWidth / 2, 40);
  let rgb = null;
  while (el && !rgb) {
    rgb = parse(getComputedStyle(el).backgroundColor);
    el = el.parentElement;
  }
  rgb = rgb || [42, 29, 20];
  const color = hex(rgb);
  if (color === last) return;
  last = color;
  const light = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2] > 150;
  ipcRenderer.send("titlebar:color", color, light ? "#2a1d14" : "#efe2c8");
}

window.addEventListener("DOMContentLoaded", () => {
  document.documentElement.classList.add(MAC ? "desktop-mac" : "desktop-win");
  const style = document.createElement("style");
  style.textContent = MAC ? MAC_CSS : CSS;
  document.head.appendChild(style);
  const drag = document.createElement("div");
  drag.id = "librarium-drag";
  document.body.appendChild(drag);
  // the strip of the Windows buttons takes the colour of the screen (the Mac needs no strip)
  if (!MAC) setInterval(syncTitleBar, 400);
});
