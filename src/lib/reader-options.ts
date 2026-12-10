/** Reading options: typefaces, margins and paper types. */

export interface ReaderFontDef {
  id: string;
  /** shown as-is (typeface names are not translated) – null means "use the translated 'Original'" */
  label: string | null;
  /** CSS font-family stack; null keeps the book's own font */
  stack: string | null;
  /** handwriting, calligraphy and gothic faces: shown in their own group (good for the diary) */
  script?: true | undefined;
  /** a face only one system has (Apple's on iPhone/iPad, Microsoft's on Windows) */
  only?: "apple" | "windows" | undefined;
}

// Apart from the three web fonts, every face is a system font (offline-safe on iPhone and iPad);
// each stack ends with a generic fallback. Faces that iOS does not ship (Book Antiqua, Cambria,
// Bookman, Century Schoolbook) fall back to the closest installed look, so the choice never breaks.
export const READER_FONTS: ReaderFontDef[] = [
  { id: "original", label: null, stack: null },
  {
    id: "times",
    label: "Times New Roman",
    stack: "'Times New Roman', Times, 'Liberation Serif', serif",
  },
  {
    id: "bookantiqua",
    label: "Book Antiqua",
    stack:
      "'Book Antiqua', 'Palatino Linotype', Palatino, 'Palatino LT STD', 'URW Palladio L', 'TeX Gyre Pagella', serif",
  },
  { id: "georgia", label: "Georgia", stack: "Georgia, 'Times New Roman', serif" },
  {
    id: "palatino",
    label: "Palatino",
    stack: "Palatino, 'Palatino Linotype', 'Book Antiqua', serif",
  },
  {
    id: "cambria",
    label: "Cambria",
    stack: "Cambria, Charter, 'Bitstream Charter', Georgia, serif",
  },
  {
    id: "bookman",
    label: "Bookman Old Style",
    stack: "'Bookman Old Style', Bookman, 'URW Bookman', 'ITC Bookman', Georgia, serif",
  },
  {
    id: "century",
    label: "Century Schoolbook",
    stack:
      "'Century Schoolbook', 'New Century Schoolbook', 'Century Schoolbook L', Charter, Georgia, serif",
  },
  { id: "literata", label: "Literata", stack: "'Literata', Georgia, serif" },
  { id: "cormorant", label: "Garamond", stack: "'Cormorant Garamond', Garamond, Georgia, serif" },
  {
    id: "baskerville",
    label: "Baskerville",
    stack: "Baskerville, 'Baskerville Old Face', Georgia, serif",
  },
  { id: "hoefler", label: "Hoefler Text", stack: "'Hoefler Text', Palatino, Georgia, serif" },
  { id: "iowan", label: "Iowan Old Style", stack: "'Iowan Old Style', Palatino, Georgia, serif" },
  { id: "charter", label: "Charter", stack: "Charter, 'Bitstream Charter', Georgia, serif" },
  { id: "athelas", label: "Athelas", stack: "Athelas, Charter, Georgia, serif" },
  {
    id: "bigcaslon",
    label: "Big Caslon",
    stack: "'Big Caslon', Caslon, 'Adobe Caslon Pro', Baskerville, Georgia, serif",
  },
  { id: "cochin", label: "Cochin", stack: "Cochin, Georgia, serif" },
  { id: "didot", label: "Didot", stack: "Didot, 'Bodoni MT', Georgia, serif" },
  { id: "sans", label: "Karla", stack: "'Karla', system-ui, sans-serif" },
  { id: "avenir", label: "Avenir Next", stack: "'Avenir Next', Avenir, 'Segoe UI', sans-serif" },
  {
    id: "helvetica",
    label: "Helvetica Neue",
    stack: "'Helvetica Neue', Helvetica, Arial, sans-serif",
  },
  { id: "arial", label: "Arial", stack: "Arial, 'Liberation Sans', Helvetica, sans-serif" },
  {
    id: "trebuchet",
    label: "Trebuchet MS",
    stack: "'Trebuchet MS', 'Lucida Grande', Verdana, sans-serif",
  },
  { id: "gillsans", label: "Gill Sans", stack: "'Gill Sans', 'Gill Sans MT', Calibri, sans-serif" },
  { id: "optima", label: "Optima", stack: "Optima, Candara, 'Segoe UI', sans-serif" },
  { id: "verdana", label: "Verdana", stack: "Verdana, Geneva, sans-serif" },
  {
    id: "typewriter",
    label: "American Typewriter",
    stack: "'American Typewriter', 'Courier New', serif",
  },
  { id: "courier", label: "Courier", stack: "'Courier New', Courier, monospace" },

  // ---- a mano, calligrafici, gotici ----
  // loaded with the app (everywhere)
  {
    id: "caveat",
    label: "Caveat",
    stack: "'Caveat', 'Bradley Hand', 'Segoe Print', cursive",
    script: true,
  },
  {
    id: "dancing",
    label: "Dancing Script",
    stack: "'Dancing Script', 'Snell Roundhand', 'Segoe Script', cursive",
    script: true,
  },
  {
    id: "greatvibes",
    label: "Great Vibes",
    stack: "'Great Vibes', 'Snell Roundhand', 'Monotype Corsiva', cursive",
    script: true,
  },
  {
    id: "pinyon",
    label: "Pinyon Script",
    stack: "'Pinyon Script', 'Snell Roundhand', 'Monotype Corsiva', cursive",
    script: true,
  },
  {
    id: "grenze",
    label: "Grenze Gotisch",
    stack: "'Grenze Gotisch', 'Old English Text MT', 'UnifrakturCook', serif",
    script: true,
  },
  {
    // textura, like Old English: narrow, tall, angular letters
    id: "unifrakturcook",
    label: "UnifrakturCook",
    stack: "'UnifrakturCook', 'Old English Text MT', 'UnifrakturMaguntia', serif",
    script: true,
  },
  {
    id: "unifraktur",
    label: "Unifraktur",
    stack: "'UnifrakturMaguntia', 'Old English Text MT', serif",
    script: true,
  },
  // iPhone and iPad
  {
    id: "snell",
    label: "Snell Roundhand",
    stack: "'Snell Roundhand', 'Great Vibes', cursive",
    script: true,
    only: "apple",
  },
  {
    id: "zapfino",
    label: "Zapfino",
    stack: "Zapfino, 'Great Vibes', cursive",
    script: true,
    only: "apple",
  },
  {
    id: "bradley",
    label: "Bradley Hand",
    stack: "'Bradley Hand', 'Caveat', cursive",
    script: true,
    only: "apple",
  },
  {
    id: "noteworthy",
    label: "Noteworthy",
    stack: "Noteworthy, 'Caveat', cursive",
    script: true,
    only: "apple",
  },
  {
    id: "savoye",
    label: "Savoye",
    stack: "'Savoye LET', 'Pinyon Script', cursive",
    script: true,
    only: "apple",
  },
  // Windows
  {
    id: "segoescript",
    label: "Segoe Script",
    stack: "'Segoe Script', 'Dancing Script', cursive",
    script: true,
    only: "windows",
  },
  {
    id: "segoeprint",
    label: "Segoe Print",
    stack: "'Segoe Print', 'Caveat', cursive",
    script: true,
    only: "windows",
  },
  {
    id: "lucidahand",
    label: "Lucida Handwriting",
    stack: "'Lucida Handwriting', 'Dancing Script', cursive",
    script: true,
    only: "windows",
  },
  {
    id: "corsiva",
    label: "Monotype Corsiva",
    stack: "'Monotype Corsiva', 'Pinyon Script', cursive",
    script: true,
    only: "windows",
  },
  {
    id: "oldenglish",
    label: "Old English",
    stack: "'Old English Text MT', 'UnifrakturCook', 'UnifrakturMaguntia', serif",
    script: true,
    only: "windows",
  },
  {
    id: "inkfree",
    label: "Ink Free",
    stack: "'Ink Free', 'Caveat', cursive",
    script: true,
    only: "windows",
  },
];

/** the web faces of the app, for the page and for the books' own pages (one stylesheet) */
export const WEB_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Karla:wght@400;500;600;700&family=Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;1,7..72,400&family=Caveat:wght@400;600&family=Dancing+Script:wght@400;600&family=Great+Vibes&family=Pinyon+Script&family=Grenze+Gotisch:wght@400;600&family=UnifrakturMaguntia&family=UnifrakturCook:wght@700&display=swap";

/**
 * On Windows many of these faces do not exist (Apple's own cannot be included): the list shows only
 * the ones really installed, so a choice never silently turns into another face. For each face, the
 * names it has on Windows; "web" = loaded with the app, always there.
 */
const WINDOWS_FACES: Record<string, string[] | "web"> = {
  original: "web",
  sans: "web",
  literata: "web",
  cormorant: "web",
  times: ["Times New Roman"],
  bookantiqua: ["Book Antiqua", "Palatino Linotype"],
  georgia: ["Georgia"],
  palatino: ["Palatino Linotype", "Book Antiqua"],
  cambria: ["Cambria"],
  bookman: ["Bookman Old Style"],
  century: ["Century Schoolbook"],
  baskerville: ["Baskerville Old Face"],
  arial: ["Arial"],
  trebuchet: ["Trebuchet MS"],
  verdana: ["Verdana"],
  courier: ["Courier New"],
  gillsans: ["Gill Sans MT"],
  caveat: "web",
  dancing: "web",
  greatvibes: "web",
  pinyon: "web",
  grenze: "web",
  unifraktur: "web",
  unifrakturcook: "web",
  segoescript: ["Segoe Script"],
  segoeprint: ["Segoe Print"],
  lucidahand: ["Lucida Handwriting"],
  corsiva: ["Monotype Corsiva"],
  oldenglish: ["Old English Text MT"],
  inkfree: ["Ink Free"],
};

/** whether a typeface is installed (it changes the width of a sample text) */
function installed(family: string): boolean {
  if (typeof document === "undefined") return true;
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return true;
  const sample = "mmmmmmmmmmlliWWQ@#ffi 0123456789";
  return ["monospace", "serif", "sans-serif"].some((generic) => {
    ctx.font = `72px ${generic}`;
    const base = ctx.measureText(sample).width;
    ctx.font = `72px '${family}', ${generic}`;
    return ctx.measureText(sample).width !== base;
  });
}

let available: ReaderFontDef[] | null = null;

/** The faces to offer: all of them on iPhone and iPad, the installed ones on Windows. */
export function availableReaderFonts(): ReaderFontDef[] {
  const bridge =
    typeof window !== "undefined"
      ? (window as unknown as { librariumDesktop?: { platform?: string } }).librariumDesktop
      : undefined;
  if (!bridge) return READER_FONTS.filter((f) => f.only !== "windows");
  // Mac: Apple's faces, the ones really installed (most are; a few come only with iPhone/iPad)
  if (bridge.platform === "darwin") {
    available ??= READER_FONTS.filter((f) => {
      if (f.only === "windows") return false;
      if (!f.stack || WINDOWS_FACES[f.id] === "web") return true;
      const first = /^'?([^',]+)'?/.exec(f.stack)?.[1];
      return !first || installed(first);
    });
    return available;
  }
  available ??= READER_FONTS.filter((f) => {
    const faces = WINDOWS_FACES[f.id];
    return faces === "web" || (!!faces && faces.some(installed));
  });
  return available;
}

export type ReaderFont = string;

export function isReaderFont(v: unknown): v is ReaderFont {
  return typeof v === "string" && READER_FONTS.some((f) => f.id === v);
}

export function fontStack(id: string): string | null {
  return READER_FONTS.find((f) => f.id === id)?.stack ?? null;
}

export type ReaderMargin = "narrow" | "normal" | "wide";
export const READER_MARGINS: ReaderMargin[] = ["narrow", "normal", "wide"];

export function isReaderMargin(v: unknown): v is ReaderMargin {
  return v === "narrow" || v === "normal" || v === "wide";
}

/**
 * Page margins. Side margins are a share of the page width (foliate "gap"); top and bottom margins
 * follow the margin the text really has at the sides, so on iPad (where the text column is capped
 * and the sides are wide) the top and bottom grow with them and the page looks evenly framed.
 */
interface MarginSpec {
  /** side margin of the text column, % of the column width */
  gapPct: number;
  /** widest text column, px (keeps lines readable on iPad) */
  maxInline: number;
  /** minimum top and bottom margin, % of the height… */
  blockPct: number;
  /** …kept between these limits (px) */
  blockMin: number;
  blockMax: number;
  /** …and never more than this share of the page height */
  blockMaxPct: number;
}

export const MARGIN_SPECS: Record<ReaderMargin, MarginSpec> = {
  narrow: {
    gapPct: 3.5,
    maxInline: 980,
    blockPct: 3.5,
    blockMin: 20,
    blockMax: 40,
    blockMaxPct: 0.08,
  },
  normal: { gapPct: 6, maxInline: 780, blockPct: 7, blockMin: 36, blockMax: 72, blockMaxPct: 0.12 },
  wide: { gapPct: 9, maxInline: 640, blockPct: 11, blockMin: 56, blockMax: 112, blockMaxPct: 0.16 },
};

/** top/bottom margin as a share of the side margin (1 = as wide as the sides) */
const BLOCK_TO_SIDE = 0.85;

/** Values for foliate's paginator attributes, for a reading area of the given size (px). */
export function marginAttrs(
  margin: ReaderMargin,
  viewportWidth: number,
  viewportHeight: number,
): { gap: string; maxInline: string; margin: string } {
  const s = MARGIN_SPECS[margin];
  const w = viewportWidth > 0 ? viewportWidth : 400;
  const h = viewportHeight > 0 ? viewportHeight : 800;
  const column = Math.min(s.maxInline, w);
  const u = s.gapPct / 100;
  // distance between the screen edge and the text: free space beside the column + half the column gap
  const side = (w - column) / 2 + (column * (u / (1 - u))) / 2;
  const floor = Math.min(s.blockMax, Math.max(s.blockMin, (h * s.blockPct) / 100));
  const block = Math.round(
    Math.min(Math.max(floor, h * s.blockMaxPct), Math.max(floor, side * BLOCK_TO_SIDE)),
  );
  return { gap: `${s.gapPct}%`, maxInline: `${s.maxInline}px`, margin: `${block}px` };
}

export type ReaderPaper =
  "plain" | "parchment" | "antique" | "satin" | "watermark" | "laid" | "rice" | "amalfi" | "linen";
export const READER_PAPERS: ReaderPaper[] = [
  "plain",
  "parchment",
  "antique",
  "satin",
  "watermark",
  "laid",
  "rice",
  "amalfi",
  "linen",
];

export function isReaderPaper(v: unknown): v is ReaderPaper {
  return typeof v === "string" && (READER_PAPERS as string[]).includes(v);
}

const cache = new Map<ReaderPaper, string>();

/** Paper texture as a data: URL (usable inside the book's iframes). null for the plain background. */
export async function loadPaperTexture(id: ReaderPaper): Promise<string | null> {
  if (id === "plain") return null;
  const hit = cache.get(id);
  if (hit) return hit;
  let mod: { default: string };
  switch (id) {
    case "parchment":
      mod = await import("@/assets/paper-parchment.jpg?inline");
      break;
    case "antique":
      mod = await import("@/assets/paper-antique.jpg?inline");
      break;
    case "satin":
      mod = await import("@/assets/paper-satin.jpg?inline");
      break;
    case "watermark":
      mod = await import("@/assets/paper-watermark.jpg?inline");
      break;
    case "rice":
      mod = await import("@/assets/paper-rice.jpg?inline");
      break;
    case "amalfi":
      mod = await import("@/assets/paper-amalfi.jpg?inline");
      break;
    case "linen":
      mod = await import("@/assets/paper-linen.jpg?inline");
      break;
    default:
      mod = await import("@/assets/paper-laid.jpg?inline");
  }
  cache.set(id, mod.default);
  return mod.default;
}

/** Text size, in % of the book's own size. */
export const FONT_SCALE_MIN = 70;
export const FONT_SCALE_MAX = 400;
export const FONT_SCALE_STEP = 10;
/** Size new readers start with (100% is small on a tablet). */
export const FONT_SCALE_DEFAULT = 150;

export function clampFontScale(v: unknown): number {
  const n = typeof v === "number" && Number.isFinite(v) ? v : FONT_SCALE_DEFAULT;
  return Math.min(
    FONT_SCALE_MAX,
    Math.max(FONT_SCALE_MIN, Math.round(n / FONT_SCALE_STEP) * FONT_SCALE_STEP),
  );
}
