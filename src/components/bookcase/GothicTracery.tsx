import { useEffect, useRef, useState, type CSSProperties } from "react";

/**
 * Gothic tracery under the architrave, cut in the same wood as the bookcase: it is drawn for the
 * actual width (arches must not stretch), as a mask over the wood texture. It stays still at the
 * top of the opening while the shelves scroll behind it, like the head of a gothic window.
 *
 *  - "arcatelle": a row of small pointed arches with hanging pendants
 *  - "arco":      one great pointed arch with tracery, pierced corner spandrels and pendants
 *  - "trifora":   three lancets inside one great arch with pierced corners, as in the mirror
 */
export type TraceryKind = "arcatelle" | "arco" | "trifora";

const f = (n: number) => Math.round(n * 10) / 10;

/** half of a pointed arch, as a cubic curve from the springing (x0, y) to the apex (xm, top) */
function ogive(x0: number, x1: number, y: number, top: number) {
  const xm = (x0 + x1) / 2;
  const d = xm - x0;
  const h = y - top;
  return (
    `M${f(x0)} ${f(y)} C${f(x0)} ${f(y - h * 0.56)} ${f(xm - d * 0.42)} ${f(top + h * 0.12)} ${f(xm)} ${f(top)} ` +
    `C${f(xm + d * 0.42)} ${f(top + h * 0.12)} ${f(x1)} ${f(y - h * 0.56)} ${f(x1)} ${f(y)}`
  );
}

/** the opening under an arch, closed along its springing line (and a bit below) */
const opening = (x0: number, x1: number, y: number, top: number, below = 2) =>
  `${ogive(x0, x1, y, top)} L${f(x1)} ${f(y + below)} L${f(x0)} ${f(y + below)} Z`;

const quatrefoil = (cx: number, cy: number, r: number) =>
  [
    [0, -r],
    [r, 0],
    [0, r],
    [-r, 0],
  ]
    .map(([dx, dy]) => `<circle cx="${f(cx + dx!)}" cy="${f(cy + dy!)}" r="${f(r * 0.78)}"/>`)
    .join("") + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.6)}"/>`;

/** a pendant hanging from a springing point: small capital, then a pointed drop */
function pendant(x: number, y: number, len: number, w: number) {
  const cap = `<rect x="${f(x - w / 2)}" y="${f(y - 1)}" width="${f(w)}" height="${f(w * 0.42)}" rx="1"/>`;
  const ring = `<rect x="${f(x - w * 0.38)}" y="${f(y + w * 0.42)}" width="${f(w * 0.76)}" height="${f(w * 0.22)}"/>`;
  const t = y + w * 0.64;
  const drop =
    `<path d="M${f(x - w * 0.36)} ${f(t)} C${f(x - w * 0.42)} ${f(t + len * 0.45)} ${f(x - w * 0.12)} ${f(t + len * 0.75)} ${f(x)} ${f(t + len)} ` +
    `C${f(x + w * 0.12)} ${f(t + len * 0.75)} ${f(x + w * 0.42)} ${f(t + len * 0.45)} ${f(x + w * 0.36)} ${f(t)} Z"/>`;
  return cap + ring + drop;
}

/** points along a pointed arch (the same curve as ogive), to fit roses against it */
function ogivePts(x0: number, x1: number, y: number, top: number, n = 90) {
  const xm = (x0 + x1) / 2;
  const d = xm - x0;
  const h = y - top;
  const half = (p0: number[], c1: number[], c2: number[], p3: number[]) => {
    const out: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      const a = u * u * u;
      const b = 3 * u * u * t;
      const c = 3 * u * t * t;
      const e = t * t * t;
      out.push([
        a * p0[0]! + b * c1[0]! + c * c2[0]! + e * p3[0]!,
        a * p0[1]! + b * c1[1]! + c * c2[1]! + e * p3[1]!,
      ]);
    }
    return out;
  };
  return [
    ...half([x0, y], [x0, y - h * 0.56], [xm - d * 0.42, top + h * 0.12], [xm, top]),
    ...half([xm, top], [xm + d * 0.42, top + h * 0.12], [x1, y - h * 0.56], [x1, y]),
  ];
}

const dist = (pts: [number, number][], x: number, y: number) =>
  Math.min(...pts.map(([px, py]) => Math.hypot(px - x, py - y)));

/** height of a curve (points from left to right, as ogivePts gives) at x */
function yAt(pts: [number, number][], x: number) {
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i - 1]!;
    const [x2, y2] = pts[i]!;
    if ((x >= x1 && x <= x2) || (x >= x2 && x <= x1)) {
      const t = x2 === x1 ? 0 : (x - x1) / (x2 - x1);
      return y1 + (y2 - y1) * t;
    }
  }
  return Infinity;
}

/**
 * The biggest circle inside a region, touching what is around it: `room(x, y)` is how far (x, y)
 * is from the nearest border, or a negative number outside the region. Searched on a grid, then
 * around the best point.
 */
function biggestCircle(
  room: (x: number, y: number) => number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
) {
  let best = { x: 0, y: 0, r: -Infinity };
  let sx = (x1 - x0) / 24;
  let sy = (y1 - y0) / 24;
  for (let x = x0; x <= x1; x += sx)
    for (let y = y0; y <= y1; y += sy) {
      const r = room(x, y);
      if (r > best.r) best = { x, y, r };
    }
  for (let pass = 0; pass < 4; pass++) {
    const c = best;
    sx /= 4;
    sy /= 4;
    for (let i = -6; i <= 6; i++)
      for (let j = -6; j <= 6; j++) {
        const x = c.x + i * sx;
        const y = c.y + j * sy;
        const r = room(x, y);
        if (r > best.r) best = { x, y, r };
      }
  }
  return best;
}

/** the value in [lo, hi] where g changes sign (g(lo) and g(hi) of opposite signs) */
function solve(g: (v: number) => number, lo: number, hi: number) {
  let glo = g(lo);
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const gm = g(mid);
    if (Math.sign(gm) === Math.sign(glo)) {
      lo = mid;
      glo = gm;
    } else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * A carved pendant: abacus and mouldings, then an upside-down pinnacle with crockets on its sides,
 * ending in a knob and a little point. Returns the wood and the grooves cut into it.
 */
function carvedPendant(x: number, y: number, len: number, w: number) {
  let wood = "";
  let cut = "";
  // abacus and mouldings
  wood += `<rect x="${f(x - w / 2)}" y="${f(y - 1)}" width="${f(w)}" height="${f(w * 0.3)}" rx="${f(w * 0.06)}"/>`;
  wood += `<rect x="${f(x - w * 0.42)}" y="${f(y + w * 0.29)}" width="${f(w * 0.84)}" height="${f(w * 0.16)}" rx="${f(w * 0.05)}"/>`;
  wood += `<ellipse cx="${f(x)}" cy="${f(y + w * 0.53)}" rx="${f(w * 0.34)}" ry="${f(w * 0.11)}"/>`;
  // the reversed pinnacle
  const t = y + w * 0.6;
  const body = len * 0.74;
  const half = w * 0.3;
  wood += `<path d="M${f(x - half)} ${f(t)} L${f(x + half)} ${f(t)} L${f(x + w * 0.07)} ${f(t + body)} L${f(x - w * 0.07)} ${f(t + body)} Z"/>`;
  // crockets: little leaves curling out of the sides
  for (const q of [0.2, 0.46, 0.72]) {
    const yy = t + body * q;
    const xx = half - (half - w * 0.07) * q;
    const r = w * (0.17 - q * 0.07);
    wood += `<path d="M${f(x - xx)} ${f(yy - r)} c${f(-r * 1.3)} ${f(r * 0.1)} ${f(-r * 1.5)} ${f(r * 1.3)} ${f(-r * 0.4)} ${f(r * 1.7)} c${f(r * 0.1)} ${f(-r * 0.8)} ${f(r * 0.5)} ${f(-r)} ${f(r * 0.9)} ${f(-r * 0.6)} Z"/>`;
    wood += `<path d="M${f(x + xx)} ${f(yy - r)} c${f(r * 1.3)} ${f(r * 0.1)} ${f(r * 1.5)} ${f(r * 1.3)} ${f(r * 0.4)} ${f(r * 1.7)} c${f(-r * 0.1)} ${f(-r * 0.8)} ${f(-r * 0.5)} ${f(-r)} ${f(-r * 0.9)} ${f(-r * 0.6)} Z"/>`;
  }
  // knob and point
  const kr = w * 0.17;
  const ky = t + body + kr * 0.7;
  wood += `<circle cx="${f(x)}" cy="${f(ky)}" r="${f(kr)}"/>`;
  wood += `<path d="M${f(x - kr * 0.45)} ${f(ky + kr * 0.6)} L${f(x)} ${f(y + len + w * 0.6)} L${f(x + kr * 0.45)} ${f(ky + kr * 0.6)} Z"/>`;
  // grooves: down the middle of the pinnacle, and under the abacus
  cut += `<path d="M${f(x)} ${f(t + w * 0.05)} V${f(t + body - w * 0.06)}"/>`;
  cut += `<path d="M${f(x - w * 0.4)} ${f(y + w * 0.29)} H${f(x + w * 0.4)}"/>`;
  return { wood, cut };
}

/** a quatrefoil drawn as an outline (four touching rings), for tracery inside an opening */
const quatrefoilRing = (cx: number, cy: number, r: number) =>
  [
    [0, -r],
    [r, 0],
    [0, r],
    [-r, 0],
  ]
    .map(([dx, dy]) => `<circle cx="${f(cx + dx!)}" cy="${f(cy + dy!)}" r="${f(r * 0.7)}"/>`)
    .join("");

interface Drawing {
  /** the wood */
  svg: string;
  /** carved grooves and the shadow side of each rib */
  shade: string;
  /** the lit side of each rib */
  light: string;
  /** where the shelves should start (below the springing line) */
  pad: number;
  height: number;
}

function draw(kind: TraceryKind, W: number, big: boolean): Drawing {
  const k = big ? 1.6 : 1; // larger screens: thicker ribs and taller arches
  const band = 6 * k;
  const rib = 9 * k;
  let body = ""; // the wooden board the openings are cut from
  let solid = ""; // pendants and other pieces added on top
  let holes = "";
  let keep = ""; // drawn back over the holes (white in the mask)
  let inner = ""; // cut again after that
  let strokes = "";
  let grooves = ""; // carved lines, drawn in the shade layer (with a lit line just below)
  let height = 0;
  let pad = 0;

  if (kind === "arcatelle") {
    const n = Math.max(3, Math.round(W / (62 * k)));
    const pier = 5 * k;
    const span = (W - pier * (n + 1)) / n;
    const top = band + 5 * k;
    const s = top + span * 0.78;
    const pend = 16 * k;
    height = s + pend + 8 * k;
    pad = s - 4 * k;
    body = `<rect x="0" y="0" width="${f(W)}" height="${f(s)}"/>`;
    for (let i = 0; i < n; i++) {
      const x0 = pier + i * (span + pier);
      const x1 = x0 + span;
      holes += `<path d="${opening(x0, x1, s, top)}"/>`;
      // inner rib: a second, slimmer arch inside
      strokes += `<path d="${ogive(x0 + 5 * k, x1 - 5 * k, s + 2, top + 8 * k)}"/>`;
      // a small quatrefoil pierced in each spandrel
      if (i < n - 1) holes += quatrefoil(x1 + pier / 2, top + 4 * k, 3.4 * k);
    }
    for (let i = 1; i < n; i++) solid += pendant(pier / 2 + i * (span + pier), s, pend, 9 * k);
  } else if (kind === "arco") {
    const top = band + 2 * k;
    const s = top + Math.min(W * 0.36, 190 * k);
    const pend = 20 * k;
    height = s + pend + 10 * k;
    pad = s - 8 * k;
    const e = 6 * k;
    body = `<rect x="0" y="0" width="${f(W)}" height="${f(s)}"/>`;
    holes += `<path d="${opening(0, W, s, top)}"/>`;
    // pierced corner spandrels, as in a gothic mirror frame
    const corner = (x: number, dir: 1 | -1) => {
      const xe = x + dir * e;
      const xa = x + dir * W * 0.3;
      const yb = top + (s - top) * 0.62;
      return `<path d="M${f(xe)} ${f(band + e)} L${f(xa)} ${f(band + e)} C${f(x + dir * W * 0.14)} ${f(band + e + (s - top) * 0.08)} ${f(xe + dir * 2 * k)} ${f(yb - (s - top) * 0.25)} ${f(xe)} ${f(yb)} Z"/>`;
    };
    holes += corner(0, 1) + corner(W, -1);
    // tracery inside the arch: inner rib, two sub-arches, mullion, oculus with quatrefoil
    const m = W / 2;
    strokes += `<path d="${ogive(7 * k, W - 7 * k, s + 2, top + 9 * k)}"/>`;
    const subTop = top + (s - top) * 0.46;
    strokes += `<path d="${ogive(7 * k, m, s + 2, subTop)}"/><path d="${ogive(m, W - 7 * k, s + 2, subTop)}"/>`;
    strokes += `<path d="M${f(m)} ${f(subTop + (s - subTop) * 0.35)} V${f(s + 2)}"/>`;
    const oy = top + (subTop - top) * 0.62;
    const or = Math.min((subTop - top) * 0.32, W * 0.08);
    strokes += `<circle cx="${f(m)}" cy="${f(oy)}" r="${f(or)}"/>`;
    strokes += quatrefoilRing(m, oy, or * 0.42);
    solid += pendant(m, s, pend, 11 * k);
    solid += pendant(9 * k, s, pend * 0.75, 10 * k) + pendant(W - 9 * k, s, pend * 0.75, 10 * k);
  } else {
    // three lancets inside one great arch, with pierced corners, as in the mirror; every rose is
    // fitted so it rests against the arches around it
    const top = band + 2 * k;
    const s = top + Math.min(W * 0.42, 220 * k);
    const pend = 30 * k;
    height = s + pend + 16 * k;
    pad = s - 8 * k;
    const e = 6 * k;
    const bw = 20 * k; // the moulded band of the great arch
    const gap = 3 * k;
    body = `<rect x="0" y="0" width="${f(W)}" height="${f(s)}"/>`;
    // corners pierced right up to the band, so its upper edge shows as a moulding
    holes += `<rect x="${f(e)}" y="${f(band + e)}" width="${f(W - 2 * e)}" height="${f((s - top) * 0.75)}"/>`;
    keep += `<path d="${opening(-gap, W + gap, s, top - gap, 4)}"/>`;
    keep += `<rect x="${f(W * 0.5 - 1)}" y="0" width="2" height="${f(top)}"/>`;
    inner += `<path d="${opening(bw, W - bw, s, top + bw)}"/>`;
    grooves += `<path d="${ogive(bw * 0.3, W - bw * 0.3, s + 2, top + bw * 0.32)}"/>`;
    grooves += `<path d="${ogive(bw * 0.7, W - bw * 0.7, s + 2, top + bw * 0.74)}"/>`;
    const outerEdge = ogivePts(-gap, W + gap, s, top - gap);
    const innerEdge = ogivePts(bw, W - bw, s, top + bw);

    const x0 = bw + rib * 0.5;
    const x3 = W - bw - rib * 0.5;
    const span = (x3 - x0) / 3;
    const lanTop = top + bw + (s - top - bw) * 0.38;
    const pend2 = (x: number, len: number, w: number) => {
      const pd = carvedPendant(x, s, len, w);
      solid += pd.wood;
      grooves += pd.cut;
    };
    for (let i = 0; i < 3; i++) {
      const a = x0 + i * span;
      const b = a + span;
      const m = (a + b) / 2;
      // the side lancets start lower, under the curve of the great arch
      const t = i === 1 ? lanTop : lanTop + (s - top) * 0.1;
      strokes += `<path d="${ogive(a, b, s + 2, t)}"/>`;
      const subTop = t + (s - t) * 0.46;
      const sa = a + rib * 0.4;
      const sb = b - rib * 0.4;
      strokes += `<path d="${ogive(sa, m, s + 2, subTop)}"/><path d="${ogive(m, sb, s + 2, subTop)}"/>`;
      // the rose in the head of the lancet touches its sides and both sub-arches
      const lan = ogivePts(a, b, s + 2, t);
      const subs = [...ogivePts(sa, m, s + 2, subTop), ...ogivePts(m, sb, s + 2, subTop)];
      const cy = solve((y) => dist(lan, m, y) - dist(subs, m, y), t + rib * 2, subTop);
      const rc = dist(lan, m, cy) - rib;
      if (rc > rib * 1.4) {
        strokes += `<circle cx="${f(m)}" cy="${f(cy)}" r="${f(rc)}"/>`;
        strokes += quatrefoilRing(m, cy, (rc - rib) / 1.7);
      }
      pend2(m, pend * 0.62, 11 * k);
    }
    for (let i = 1; i < 3; i++) pend2(x0 + i * span, pend, 15 * k);
    // the rose at the top touches the band of the great arch and rests on the middle lancet
    const midLan = ogivePts(x0 + span, x0 + 2 * span, s + 2, lanTop);
    const oy = solve(
      (y) => dist(innerEdge, W / 2, y) - rib * 0.5 - (dist(midLan, W / 2, y) - rib),
      top + bw + rib * 2,
      lanTop - rib * 2,
    );
    const orc = dist(innerEdge, W / 2, oy) - rib * 0.5;
    strokes += `<circle cx="${f(W / 2)}" cy="${f(oy)}" r="${f(orc)}"/>`;
    strokes += quatrefoilRing(W / 2, oy, (orc - rib) / 1.7);
    // two more roses in the spaces left inside the great arch, each touching its band, the middle
    // lancet and the side lancet
    const sideL = ogivePts(x0, x0 + span, s + 2, lanTop + (s - top) * 0.1);
    const sideR = ogivePts(x0 + 2 * span, x3, s + 2, lanTop + (s - top) * 0.1);
    for (const [side, from, to] of [
      [sideL, x0 + span * 0.4, W / 2],
      [sideR, W / 2, x3 - span * 0.4],
    ] as const) {
      const room = (x: number, y: number) => {
        // between the band above and the lancets below
        if (y <= yAt(innerEdge, x) || y >= Math.min(yAt(side, x), yAt(midLan, x))) return -1;
        if (Math.abs(x - W / 2) < orc && Math.hypot(x - W / 2, y - oy) < orc + rib) return -1;
        return Math.min(
          dist(innerEdge, x, y) - rib * 0.5,
          dist(side, x, y) - rib,
          dist(midLan, x, y) - rib,
          Math.hypot(x - W / 2, y - oy) - orc - rib,
        );
      };
      const c = biggestCircle(room, from, to, top + bw, s - rib * 2);
      if (c.r > rib * 1.6) {
        strokes += `<circle cx="${f(c.x)}" cy="${f(c.y)}" r="${f(c.r)}"/>`;
        strokes += quatrefoilRing(c.x, c.y, (c.r - rib) / 1.7);
      }
    }
    // a rose in each pierced corner, touching the frame, the side and the band of the arch
    for (const side of [1, -1] as const) {
      const at = (d: number) => [side > 0 ? e + d : W - e - d, band + e + d] as const;
      const d = solve(
        (v) => {
          const [cx, cy2] = at(v);
          return dist(outerEdge, cx, cy2) - v;
        },
        rib,
        (s - top) * 0.6,
      );
      const [cx, cy2] = at(d);
      const rr = d - rib * 0.5;
      if (rr > rib * 1.4) {
        strokes += `<circle cx="${f(cx)}" cy="${f(cy2)}" r="${f(rr)}"/>`;
        strokes += quatrefoilRing(cx, cy2, (rr - rib) / 1.7);
      }
    }
    pend2(bw * 0.55, pend * 0.75, 14 * k);
    pend2(W - bw * 0.55, pend * 0.75, 14 * k);
  }

  const H = Math.ceil(height);
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(W)} ${H}" width="${f(W)}" height="${H}">`;
  const svg =
    open +
    `<defs><mask id="h"><rect width="${f(W)}" height="${H}" fill="#fff"/><g fill="#000">${holes}</g><g fill="#fff">${keep}</g><g fill="#000">${inner}</g></mask></defs>` +
    `<g fill="#000" mask="url(#h)">${body}</g>` +
    `<g fill="#000">${solid}</g>` +
    `<g fill="none" stroke="#000" stroke-width="${f(rib)}" stroke-linecap="round">${strokes}</g>` +
    `</svg>`;
  // relief: each rib is rounded, lit from the top left; the grooves are cut into the wood
  const o = 0.32 * rib;
  // and a groove runs along the middle of every rib (dark, with a lit lower lip)
  const shade =
    open +
    `<g fill="none" stroke="#000" stroke-linecap="round">` +
    `<g transform="translate(${f(o)} ${f(o)})" stroke-width="${f(rib * 0.26)}">${strokes}</g>` +
    `<g stroke-width="${f(rib * 0.2)}">${strokes}</g>` +
    `<g stroke-width="${f(1.9 * k)}">${grooves}</g></g></svg>`;
  const light =
    open +
    `<g fill="none" stroke="#000" stroke-linecap="round">` +
    `<g transform="translate(${f(-o)} ${f(-o)})" stroke-width="${f(rib * 0.2)}">${strokes}</g>` +
    `<g transform="translate(0 ${f(rib * 0.17)})" stroke-width="${f(rib * 0.08)}">${strokes}</g>` +
    `<g transform="translate(0 ${f(1.3 * k)})" stroke-width="${f(0.9 * k)}">${grooves}</g></g></svg>`;
  return { svg, shade, light, pad, height: H };
}

/** the design chosen for the gothic bookcase (the others stay available here) */
export const traceryKind = (): TraceryKind => "trifora";

export function GothicArcade({ kind }: { kind: TraceryKind }) {
  const ref = useRef<HTMLDivElement>(null);
  const [d, setD] = useState<Drawing | null>(null);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const update = () => {
      const W = el.clientWidth;
      if (W > 0) setD(draw(kind, W, window.innerWidth >= 640));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [kind]);
  // the shelves start below the springing line
  useEffect(() => {
    const host = ref.current?.closest<HTMLElement>(".bookcase");
    if (host && d) host.style.setProperty("--arcade-pad", `${Math.round(d.pad)}px`);
  }, [d]);
  const url = (x: string | undefined) =>
    x ? `url("data:image/svg+xml,${encodeURIComponent(x)}")` : "none";
  // the shadow goes on a wrapper: on the masked element itself it would be cut away
  return (
    <div ref={ref} className="goth-arcade-wrap" aria-hidden style={{ height: d ? d.height : 0 }}>
      <div className="goth-arcade" style={{ "--arcade-m": url(d?.svg) } as CSSProperties} />
      <div className="goth-arcade-shade" style={{ "--arcade-m": url(d?.shade) } as CSSProperties} />
      <div className="goth-arcade-light" style={{ "--arcade-m": url(d?.light) } as CSSProperties} />
    </div>
  );
}

/**
 * Two crocketed pinnacles with their finials: they rise from the columns in front of the ends of
 * the cornice and pass it only a little, so the bookcase stays as high as before.
 */
export function GothicSpires() {
  return (
    <div className="goth-spires" aria-hidden>
      <div className="goth-spire goth-spire-l" />
      <div className="goth-spire goth-spire-r" />
    </div>
  );
}
