// Colour of a book spine taken from its cover: the most common strong colour of the picture.
import { useEffect, useState } from "react";

export interface SpineColors {
  bg: string;
  fg: string;
  /** a second colour of the cover, for bands and labels */
  accent: string;
}

const cache = new Map<string, SpineColors | null>();

const toHex = (r: number, g: number, b: number) =>
  "#" +
  [r, g, b]
    .map((v) =>
      Math.round(Math.max(0, Math.min(255, v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;

/**
 * Picks the colours from RGBA pixels: colours are grouped in coarse buckets; the bucket that
 * covers most of the picture wins, with a bonus for colourful buckets (a cover is remembered by
 * its colour, not by its white background). Exported for the tests.
 */
export function pickSpineColors(data: Uint8ClampedArray | Uint8Array): SpineColors {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 128) continue;
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const e = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n++;
    e.r += r;
    e.g += g;
    e.b += b;
    buckets.set(key, e);
  }
  const ranked = [...buckets.values()]
    .map((e) => {
      const r = e.r / e.n;
      const g = e.g / e.n;
      const b = e.b / e.n;
      const sat = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
      const l = luma(r, g, b);
      // near-white and near-black areas count less: they are paper and shadows
      const tone = l > 235 || l < 18 ? 0.45 : 1;
      return { r, g, b, l, score: e.n * (0.6 + 1.6 * sat) * tone };
    })
    .sort((a, b) => b.score - a.score);
  const top = ranked[0];
  if (!top) return { bg: "#5b3a29", fg: "#f3e3b5", accent: "#c9a24a" };
  const second = ranked.find((c) => Math.abs(c.l - top.l) > 50) ?? ranked[1] ?? top;
  return {
    bg: toHex(top.r, top.g, top.b),
    fg: top.l > 150 ? "#1f1a16" : "#f7efdc",
    accent: toHex(second.r, second.g, second.b),
  };
}

async function compute(url: string): Promise<SpineColors | null> {
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  await img.decode();
  const w = 24;
  const h = Math.max(8, Math.round((24 * img.naturalHeight) / Math.max(1, img.naturalWidth)));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);
  return pickSpineColors(ctx.getImageData(0, 0, w, h).data);
}

/** Spine colours of a cover picture (null while computing, or for a book without cover). */
export function useSpineColors(coverUrl: string | null | undefined): SpineColors | null {
  const [colors, setColors] = useState<SpineColors | null>(() =>
    coverUrl ? (cache.get(coverUrl) ?? null) : null,
  );
  useEffect(() => {
    if (!coverUrl) return setColors(null);
    if (cache.has(coverUrl)) return setColors(cache.get(coverUrl) ?? null);
    let alive = true;
    compute(coverUrl)
      .catch(() => null)
      .then((c) => {
        cache.set(coverUrl, c);
        if (alive) setColors(c);
      });
    return () => {
      alive = false;
    };
  }, [coverUrl]);
  return colors;
}
