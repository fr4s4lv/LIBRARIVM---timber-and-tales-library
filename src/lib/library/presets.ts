// Preset covers, drawn on a canvas: decorative ones for books, plain classic ones for collections.

export const BOOK_PRESETS = [
  "rubino",
  "notte",
  "bosco",
  "ocra",
  "prugna",
  "ardesia",
  "terracotta",
  "avorio",
  "petrolio",
  "cipria",
] as const;
export const COLLECTION_PRESETS = [
  "borgogna",
  "blu",
  "inglese",
  "cuoio",
  "nero",
  "grigio",
  "senape",
  "abete",
  "melanzana",
  "crema",
] as const;
export type CoverPreset = (typeof BOOK_PRESETS)[number] | (typeof COLLECTION_PRESETS)[number];

interface Look {
  top: string;
  bottom: string;
  /** frame and motif colour */
  ink: string;
  /** title colour */
  text: string;
}

const LOOKS: Record<CoverPreset, Look> = {
  rubino: { top: "#7a2f2d", bottom: "#4a1819", ink: "#d9b77a", text: "#f1dfb8" },
  notte: { top: "#1f3566", bottom: "#101c3a", ink: "#cdb98a", text: "#efe3c4" },
  bosco: { top: "#2f5a42", bottom: "#1a3326", ink: "#cfbb85", text: "#eee2bd" },
  ocra: { top: "#c79a45", bottom: "#8d6527", ink: "#f4e3b5", text: "#3a2810" },
  prugna: { top: "#5a2f66", bottom: "#33173d", ink: "#d8bf92", text: "#f0e2c8" },
  ardesia: { top: "#4e5560", bottom: "#2f343c", ink: "#c9ccd2", text: "#eceef1" },
  terracotta: { top: "#b0583c", bottom: "#733421", ink: "#f0c9a6", text: "#fbe9d6" },
  avorio: { top: "#efe6d0", bottom: "#cdbd98", ink: "#a38a58", text: "#4a3a1c" },
  petrolio: { top: "#25686c", bottom: "#123a40", ink: "#bfe0d6", text: "#e6f3ee" },
  cipria: { top: "#c99aa0", bottom: "#8d5c66", ink: "#f5dfe0", text: "#fff1f1" },
  borgogna: { top: "#6b2630", bottom: "#431419", ink: "#c9a76a", text: "#e9d6a8" },
  blu: { top: "#1d2d4f", bottom: "#0f1830", ink: "#c3ad7a", text: "#e9dcb8" },
  inglese: { top: "#27493a", bottom: "#142a20", ink: "#c3ad7a", text: "#e5d9b2" },
  cuoio: { top: "#6a4528", bottom: "#3d2512", ink: "#d1b27c", text: "#ecdcb6" },
  nero: { top: "#2c2a29", bottom: "#121110", ink: "#b99d68", text: "#e2d2a8" },
  grigio: { top: "#6c6e72", bottom: "#3f4144", ink: "#d3d0c7", text: "#ecebe6" },
  senape: { top: "#b98f3e", bottom: "#7d5c1f", ink: "#f0dfae", text: "#3a2a10" },
  abete: { top: "#1f4a4c", bottom: "#102a2c", ink: "#c3b887", text: "#e3ddb9" },
  melanzana: { top: "#4b2b4d", bottom: "#2a1530", ink: "#cdb287", text: "#eadcc0" },
  crema: { top: "#ece3cc", bottom: "#cfc19d", ink: "#9c8453", text: "#4a3a1c" },
};

export const PRESET_W = 400;
export const PRESET_H = 600;

function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function motif(ctx: CanvasRenderingContext2D, id: CoverPreset, w: number, h: number, ink: string) {
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 2;
  const cx = w / 2;
  const cy = h / 2;
  switch (id) {
    case "rubino":
      for (const k of [150, 108, 66]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - k * 1.4);
        ctx.lineTo(cx + k, cy);
        ctx.lineTo(cx, cy + k * 1.4);
        ctx.lineTo(cx - k, cy);
        ctx.closePath();
        ctx.stroke();
      }
      break;
    case "notte": {
      let seed = 7;
      const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
      for (let i = 0; i < 46; i++) {
        ctx.beginPath();
        ctx.arc(40 + rnd() * (w - 80), 40 + rnd() * (h - 80), 1.4 + rnd() * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "bosco":
      for (let x = 70; x <= w - 70; x += 22) line(ctx, x, 110, x, h - 110);
      break;
    case "ocra":
      ctx.lineWidth = 1.5;
      for (let k = -h; k < w + h; k += 34) {
        line(ctx, 40 + k, 40, 40 + k - (h - 80), h - 40);
        line(ctx, 40 + k - (h - 80), 40, 40 + k, h - 40);
      }
      break;
    case "prugna":
      ctx.lineWidth = 2;
      for (const [x, y, a] of [
        [40, 40, 0],
        [w - 40, 40, Math.PI / 2],
        [w - 40, h - 40, Math.PI],
        [40, h - 40, -Math.PI / 2],
      ] as const) {
        for (const r of [90, 66, 42]) {
          ctx.beginPath();
          ctx.arc(x, y, r, a, a + Math.PI / 2);
          ctx.stroke();
        }
      }
      break;
    case "ardesia":
      for (const y of [h * 0.3, h * 0.34, h * 0.66, h * 0.7]) line(ctx, 40, y, w - 40, y);
      break;
    case "terracotta":
      for (const r of [150, 112, 74]) {
        ctx.beginPath();
        ctx.arc(cx, h - 40, r, Math.PI, 0);
        ctx.stroke();
      }
      break;
    case "avorio":
      ctx.beginPath();
      ctx.arc(cx, cy, 70, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "petrolio":
      for (let y = 80; y < h - 70; y += 30)
        for (let x = 70; x < w - 60; x += 30) ctx.fillRect(x, y, 3, 3);
      break;
    case "cipria":
      ctx.lineWidth = 2;
      for (const y of [64, h - 64]) {
        ctx.beginPath();
        for (let x = 48; x < w - 60; x += 28) {
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + 7, y - 10, x + 14, y);
          ctx.quadraticCurveTo(x + 21, y + 10, x + 28, y);
        }
        ctx.stroke();
      }
      break;
    default:
      break;
  }
  ctx.globalAlpha = 1;
}

/** Wraps the title in at most four lines and draws it on a darker plate in the middle of the cover. */
function title(ctx: CanvasRenderingContext2D, text: string, w: number, h: number, look: Look) {
  const clean = text.trim();
  if (!clean) return;
  const size = 40;
  ctx.font = `600 ${size}px "Cormorant Garamond", Georgia, serif`;
  const maxW = w - 130;
  const lines: string[] = [];
  let cur = "";
  for (const word of clean.split(/\s+/)) {
    const next = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(next).width <= maxW || !cur) cur = next;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  const shown = lines.slice(0, 4);
  if (lines.length > 4) shown[3] = `${shown[3]!.replace(/[\s.,;:]+$/, "")}…`;
  const lh = size * 1.15;
  const boxH = shown.length * lh + 36;
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fillRect(56, h / 2 - boxH / 2, w - 112, boxH);
  ctx.fillStyle = look.text;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  shown.forEach((l, i) =>
    ctx.fillText(l, w / 2, h / 2 - ((shown.length - 1) * lh) / 2 + i * lh, w - 120),
  );
}

/** Draws a preset cover; `titleText` (books only) is written on it. */
export function drawPreset(canvas: HTMLCanvasElement, id: CoverPreset, titleText?: string) {
  const w = (canvas.width = PRESET_W);
  const h = (canvas.height = PRESET_H);
  const ctx = canvas.getContext("2d")!;
  const look = LOOKS[id];
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, look.top);
  g.addColorStop(1, look.bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // soft light from the left, spine shadow
  const s = ctx.createLinearGradient(0, 0, w, 0);
  s.addColorStop(0, "rgba(0,0,0,0.38)");
  s.addColorStop(0.05, "rgba(255,255,255,0.1)");
  s.addColorStop(0.5, "rgba(255,255,255,0)");
  s.addColorStop(1, "rgba(0,0,0,0.22)");
  ctx.fillStyle = s;
  ctx.fillRect(0, 0, w, h);
  motif(ctx, id, w, h, look.ink);
  // double frame
  ctx.strokeStyle = look.ink;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 3;
  ctx.strokeRect(26, 26, w - 52, h - 52);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.globalAlpha = 1;
  if (titleText) title(ctx, titleText, w, h, look);
}

export async function presetBlob(id: CoverPreset, titleText?: string): Promise<Blob | null> {
  if (typeof document !== "undefined" && "fonts" in document) {
    await document.fonts.load('600 40px "Cormorant Garamond"').catch(() => undefined);
  }
  const canvas = document.createElement("canvas");
  drawPreset(canvas, id, titleText);
  return new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.9));
}
