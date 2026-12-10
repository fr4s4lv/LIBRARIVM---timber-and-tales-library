import { CapitalDefs, leafPath, spiralPath, useCapitalIds } from "./capitalShared";

export interface CapProps {
  texture?: string | undefined;
}

export const ABACUS = "M4 0 H146 L142 9 H8 Z";

/** Wood-textured shape with a light/shade overlay. */
export function Solid({
  d,
  ids,
  shade = "shadeV",
  outline = false,
}: {
  d: string;
  ids: { tex: string; shadeV: string; shadeR: string };
  shade?: "shadeV" | "shadeR";
  outline?: boolean;
}) {
  return (
    <>
      <path d={d} fill={`url(#${ids.tex})`} />
      <path
        d={d}
        fill={`url(#${ids[shade]})`}
        style={
          outline ? { stroke: "var(--shade)", strokeOpacity: 0.55, strokeWidth: 0.7 } : undefined
        }
      />
    </>
  );
}

export function Abacus({ ids }: { ids: { tex: string; shadeV: string; shadeR: string } }) {
  return (
    <>
      <Solid d={ABACUS} ids={ids} />
      <path d="M8 9 H142" style={{ stroke: "var(--trim-light)", strokeWidth: 1, opacity: 0.8 }} />
    </>
  );
}

export function Astragal({
  ids,
  y = 46,
}: {
  ids: { tex: string; shadeV: string; shadeR: string };
  y?: number;
}) {
  return (
    <>
      <rect x="37" y={y} width="76" height="8" rx="4" fill={`url(#${ids.tex})`} />
      <rect x="37" y={y} width="76" height="8" rx="4" fill={`url(#${ids.shadeV})`} />
      {Array.from({ length: 10 }).map((_, i) => (
        <ellipse
          key={i}
          cx={41 + i * 7.6}
          cy={y + 4}
          rx="2.6"
          ry="2.4"
          style={{ fill: "var(--trim-light)", opacity: 0.4 }}
        />
      ))}
    </>
  );
}

export function Volute({
  cx,
  cy,
  r,
  mirror,
  ids,
}: {
  cx: number;
  cy: number;
  r: number;
  mirror: boolean;
  ids: { tex: string; shadeV: string; shadeR: string };
}) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={`url(#${ids.tex})`} />
      <circle cx={cx} cy={cy} r={r} fill={`url(#${ids.shadeR})`} />
      <path
        d={spiralPath(cx, cy, r - 1.5, 2.4, mirror)}
        fill="none"
        style={{ stroke: "var(--trim)", strokeWidth: 1.9, strokeLinecap: "round" }}
      />
      <circle cx={cx} cy={cy} r={2.6} style={{ fill: "var(--trim-light)" }} />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        style={{ stroke: "var(--trim)", strokeWidth: 0.8 }}
      />
    </g>
  );
}

export function Leaf({
  x,
  y,
  w,
  h,
  ids,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  ids: { tex: string; shadeV: string; shadeR: string };
}) {
  return (
    <g>
      <Solid d={leafPath(x, y, w, h)} ids={ids} shade="shadeR" outline />
      <path
        d={`M${x} ${y - 2} L${x} ${y - h * 0.72}`}
        style={{ stroke: "var(--trim)", strokeWidth: 0.9, opacity: 0.9 }}
      />
    </g>
  );
}

/** Rinascimentale: corinthian-style bell with two rows of acanthus and small corner volutes. */
export function RenaissanceCapital({ texture }: CapProps) {
  const ids = useCapitalIds();
  return (
    <svg className="capital-svg" viewBox="0 0 150 58" aria-hidden="true">
      <CapitalDefs ids={ids} texture={texture} />
      <Astragal ids={ids} />
      <Solid d="M36 10 H114 C116 26 111 38 105 47 H45 C39 38 34 26 36 10 Z" ids={ids} />
      {[44, 75, 106].map((x) => (
        <Leaf key={`a${x}`} x={x} y={47} w={30} h={27} ids={ids} />
      ))}
      {[59, 91].map((x) => (
        <Leaf key={`b${x}`} x={x} y={36} w={22} h={22} ids={ids} />
      ))}
      <Volute cx={24} cy={18} r={9} mirror={false} ids={ids} />
      <Volute cx={126} cy={18} r={9} mirror ids={ids} />
      <circle cx="75" cy="15" r="5.2" style={{ fill: "var(--trim-light)" }} />
      <circle cx="75" cy="15" r="2.2" style={{ fill: "var(--trim)" }} />
      <Abacus ids={ids} />
    </svg>
  );
}

/** Dorato (ex "barocco"): composite capital with large volutes over an acanthus collar. */
export function DoratoCapital({ texture }: CapProps) {
  const ids = useCapitalIds();
  return (
    <svg className="capital-svg" viewBox="0 0 150 58" aria-hidden="true">
      <CapitalDefs ids={ids} texture={texture} />
      <Astragal ids={ids} />
      <Solid d="M38 14 H112 C114 28 110 38 104 47 H46 C40 38 36 28 38 14 Z" ids={ids} />
      {[48, 75, 102].map((x) => (
        <Leaf key={`a${x}`} x={x} y={47} w={30} h={30} ids={ids} />
      ))}
      <Volute cx={24} cy={27} r={19} mirror={false} ids={ids} />
      <Volute cx={126} cy={27} r={19} mirror ids={ids} />
      <path d="M43 12 H107 V20 Q75 30 43 20 Z" fill={`url(#${ids.tex})`} />
      <path d="M43 12 H107 V20 Q75 30 43 20 Z" fill={`url(#${ids.shadeV})`} />
      <circle cx="75" cy="22" r="5" style={{ fill: "var(--trim-light)" }} />
      <circle cx="75" cy="22" r="2" style={{ fill: "var(--trim)" }} />
      <Abacus ids={ids} />
    </svg>
  );
}

/** Impero: palmette capital — a fan of palm leaves over a banded drum. */
export function EmpireCapital({ texture }: CapProps) {
  const ids = useCapitalIds();
  const cx = 75;
  const by = 44;
  const angles = [-72, -54, -36, -18, 0, 18, 36, 54, 72];
  return (
    <svg className="capital-svg" viewBox="0 0 150 58" aria-hidden="true">
      <CapitalDefs ids={ids} texture={texture} />
      <Solid d="M44 40 H106 L110 54 H40 Z" ids={ids} />
      <path
        d="M42 46 H108"
        style={{ stroke: "var(--trim-light)", strokeWidth: 1.4, opacity: 0.9 }}
      />
      {Array.from({ length: 7 }).map((_, i) => (
        <circle
          key={i}
          cx={50 + i * 8.4}
          cy={50}
          r="1.9"
          style={{ fill: "var(--trim-light)", opacity: 0.85 }}
        />
      ))}
      {angles.map((a) => {
        const L = a === 0 ? 38 : Math.abs(a) < 40 ? 34 : 27;
        const d = `M${cx} ${by} C${cx - 7} ${by - L * 0.4} ${cx - 5} ${by - L * 0.85} ${cx} ${by - L} C${cx + 5} ${by - L * 0.85} ${cx + 7} ${by - L * 0.4} ${cx} ${by} Z`;
        return (
          <g key={a} transform={`rotate(${a} ${cx} ${by})`}>
            <path
              d={d}
              style={{ fill: "var(--trim-light)", stroke: "var(--trim)", strokeWidth: 0.9 }}
            />
            <path
              d={`M${cx} ${by - 4} L${cx} ${by - L * 0.8}`}
              style={{ stroke: "var(--trim)", strokeWidth: 0.8 }}
            />
          </g>
        );
      })}
      <Solid d="M30 36 H120 L116 44 H34 Z" ids={ids} />
      <path d="M34 44 H116" style={{ stroke: "var(--trim-light)", strokeWidth: 1, opacity: 0.8 }} />
      <circle
        cx={cx}
        cy={by - 1}
        r="4.2"
        style={{ fill: "var(--trim-light)", stroke: "var(--trim)", strokeWidth: 0.8 }}
      />
    </svg>
  );
}

/** Liberty: a stylised bud with whiplash tendrils. */
export function LibertyCapital({ texture }: CapProps) {
  const ids = useCapitalIds();
  return (
    <svg className="capital-svg" viewBox="0 0 150 58" aria-hidden="true">
      <CapitalDefs ids={ids} texture={texture} />
      {/* tendrils */}
      <path
        d="M70 50 C52 50 40 44 34 32 C30 22 38 12 48 14 C56 16 56 26 49 27"
        fill="none"
        style={{ stroke: "var(--orn-hi)", strokeWidth: 2.6, strokeLinecap: "round" }}
      />
      <path
        d="M80 50 C98 50 110 44 116 32 C120 22 112 12 102 14 C94 16 94 26 101 27"
        fill="none"
        style={{ stroke: "var(--orn-hi)", strokeWidth: 2.6, strokeLinecap: "round" }}
      />
      <circle cx="49" cy="27" r="3.3" style={{ fill: "var(--orn-hi)" }} />
      <circle cx="101" cy="27" r="3.3" style={{ fill: "var(--orn-hi)" }} />
      {/* side petals */}
      <Solid d="M75 48 C58 46 52 30 60 14 C62 28 68 36 75 40 Z" ids={ids} shade="shadeR" outline />
      <Solid d="M75 48 C92 46 98 30 90 14 C88 28 82 36 75 40 Z" ids={ids} shade="shadeR" outline />
      {/* central bud */}
      <Solid d="M75 50 C64 46 62 26 75 3 C88 26 86 46 75 50 Z" ids={ids} shade="shadeR" outline />
      <path
        d="M75 8 C73 22 73 36 75 46"
        fill="none"
        style={{ stroke: "var(--trim)", strokeWidth: 0.9, opacity: 0.9 }}
      />
      {/* collar */}
      <rect x="58" y="48" width="34" height="8" rx="4" fill={`url(#${ids.tex})`} />
      <rect x="58" y="48" width="34" height="8" rx="4" fill={`url(#${ids.shadeV})`} />
      <path d="M62 52 H88" style={{ stroke: "var(--trim-light)", strokeWidth: 1, opacity: 0.8 }} />
    </svg>
  );
}
