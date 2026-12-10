// Librarium: i dati che identificano l'app, mostrati nel pannello «Informazioni».
// La versione va tenuta uguale a quella di Xcode (MARKETING_VERSION / CURRENT_PROJECT_VERSION)
// e a quella dei programmi per Windows e Mac.

export const APP_NAME = "Librarium";
export const APP_VERSION = "1.0";
export const APP_BUILD = "1";

export const CONTACT_EMAIL = "frasalv@msn.com";
export const INSTAGRAM_USER = "fr4s4lv";
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_USER}/`;

/** where the app runs, in plain words */
export function platformName(): string {
  if (typeof window === "undefined") return "web";
  const w = window as unknown as {
    librariumDesktop?: { platform: string };
    Capacitor?: { getPlatform?: () => string };
  };
  const d = w.librariumDesktop?.platform;
  if (d) return d === "darwin" ? "macOS" : d === "win32" ? "Windows" : d;
  const c = w.Capacitor?.getPlatform?.();
  if (c === "ios")
    return /iPad/.test(navigator.userAgent) ||
      (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent))
      ? "iPadOS"
      : "iOS";
  if (c === "android") return "Android";
  return "web";
}

/** the open-source parts the app is built with, and their licences */
export const LICENSES: { name: string; license: string; url: string }[] = [
  { name: "foliate-js", license: "MIT", url: "https://github.com/johnfactotum/foliate-js" },
  { name: "PDF.js (pdfjs-dist)", license: "Apache 2.0", url: "https://github.com/mozilla/pdf.js" },
  { name: "React", license: "MIT", url: "https://react.dev" },
  { name: "TanStack Router / Start", license: "MIT", url: "https://tanstack.com" },
  { name: "Capacitor", license: "MIT", url: "https://capacitorjs.com" },
  { name: "Electron", license: "MIT", url: "https://www.electronjs.org" },
  { name: "Radix UI", license: "MIT", url: "https://www.radix-ui.com" },
  { name: "Tailwind CSS", license: "MIT", url: "https://tailwindcss.com" },
  { name: "Lucide", license: "ISC", url: "https://lucide.dev" },
  { name: "mammoth.js", license: "BSD-2-Clause", url: "https://github.com/mwilliamson/mammoth.js" },
  { name: "fflate", license: "MIT", url: "https://github.com/101arrowz/fflate" },
  { name: "idb-keyval", license: "Apache 2.0", url: "https://github.com/jakearchibald/idb-keyval" },
  { name: "Sonner", license: "MIT", url: "https://sonner.emilkowal.ski" },
  {
    name: "Cinzel, Cormorant Garamond, Karla, Literata, Caveat, Dancing Script, Great Vibes, Pinyon Script, Grenze Gotisch, UnifrakturMaguntia, UnifrakturCook",
    license: "SIL Open Font License 1.1",
    url: "https://fonts.google.com",
  },
];
