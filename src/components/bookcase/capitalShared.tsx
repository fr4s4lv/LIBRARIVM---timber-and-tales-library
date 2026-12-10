import { useId } from "react";

/** Spiral centred at (cx, cy), winding inward. */
export function spiralPath(cx: number, cy: number, r0: number, turns: number, mirror: boolean) {
  const steps = 90;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = -Math.PI / 2 + t * turns * Math.PI * 2 * (mirror ? -1 : 1);
    const r = r0 * (1 - t * 0.82);
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(" ");
}

/** Pointed, three-lobed acanthus-like leaf with its base at (bx, by). */
export function leafPath(bx: number, by: number, w: number, h: number) {
  const f = (n: number) => n.toFixed(2);
  return [
    `M${f(bx)} ${f(by)}`,
    `C${f(bx - w * 0.55)} ${f(by - h * 0.15)} ${f(bx - w * 0.6)} ${f(by - h * 0.55)} ${f(bx - w * 0.28)} ${f(by - h * 0.74)}`,
    `C${f(bx - w * 0.34)} ${f(by - h * 0.9)} ${f(bx - w * 0.1)} ${f(by - h)} ${f(bx)} ${f(by - h * 0.9)}`,
    `C${f(bx + w * 0.1)} ${f(by - h)} ${f(bx + w * 0.34)} ${f(by - h * 0.9)} ${f(bx + w * 0.28)} ${f(by - h * 0.74)}`,
    `C${f(bx + w * 0.6)} ${f(by - h * 0.55)} ${f(bx + w * 0.55)} ${f(by - h * 0.15)} ${f(bx)} ${f(by)} Z`,
  ].join(" ");
}

/** Shared SVG ids and gradients used by every capital (wood texture, light and shade). */
export function useCapitalIds() {
  const raw = useId();
  const id = raw.replace(/[^a-zA-Z0-9_-]/g, "");
  return { tex: `tex${id}`, shadeV: `shv${id}`, shadeR: `shr${id}` };
}

export function CapitalDefs({
  ids,
  texture,
}: {
  ids: { tex: string; shadeV: string; shadeR: string };
  texture?: string | undefined;
}) {
  return (
    <defs>
      <pattern id={ids.tex} patternUnits="userSpaceOnUse" width="150" height="150">
        <rect width="150" height="150" style={{ fill: "var(--wood-color)" }} />
        {texture ? (
          <image href={texture} width="150" height="150" preserveAspectRatio="xMidYMid slice" />
        ) : null}
      </pattern>
      <linearGradient id={ids.shadeV} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: "var(--light)", stopOpacity: 0.32 }} />
        <stop offset="0.45" style={{ stopColor: "var(--light)", stopOpacity: 0.04 }} />
        <stop offset="1" style={{ stopColor: "var(--shade)", stopOpacity: 0.55 }} />
      </linearGradient>
      <radialGradient id={ids.shadeR} cx="0.38" cy="0.32" r="0.75">
        <stop offset="0" style={{ stopColor: "var(--light)", stopOpacity: 0.35 }} />
        <stop offset="0.55" style={{ stopColor: "var(--light)", stopOpacity: 0 }} />
        <stop offset="1" style={{ stopColor: "var(--shade)", stopOpacity: 0.6 }} />
      </radialGradient>
    </defs>
  );
}
