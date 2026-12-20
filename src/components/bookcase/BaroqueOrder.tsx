// "Barocco" (Antico): an Italian Baroque bookcase in walnut and gold leaf, drawn so that it adapts
// to any width and height like the other classical orders:
//  - broken curvilinear pediment: two moulded arms rising in an S-curve to scrolls, with a shell
//    and a cartouche framed by acanthus in the middle (the arms stretch, the centre does not);
//  - cornice with gilt modillions and egg-and-dart, frieze of gilt acanthus scrolls with the
//    LIBRARIVM plaque in the middle, architrave with a beaded fillet;
//  - Solomonic columns: one turn of the twist drawn once and repeated upwards (never stretched),
//    gilt vine in the groove, composite capitals and Attic bases;
//  - plinth with gilt gadroons, scroll feet and a shell apron.
import { CapitalDefs, leafPath, spiralPath, useCapitalIds } from "./capitalShared";
import { Inscription } from "./Inscription";
import { Solid } from "./OrderCapitals";

type Ids = ReturnType<typeof useCapitalIds>;

function GiltDefs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: "oklch(0.92 0.09 88)" }} />
        <stop offset="0.22" style={{ stopColor: "var(--gilt)" }} />
        <stop offset="0.38" style={{ stopColor: "var(--gold-polished, var(--gilt))" }} />
        <stop offset="0.52" style={{ stopColor: "var(--gilt-deep)" }} />
        <stop offset="0.72" style={{ stopColor: "var(--gilt)" }} />
        <stop offset="1" style={{ stopColor: "var(--gold-aged, var(--gilt-deep))" }} />
      </linearGradient>
    </defs>
  );
}

/** a gilt scroll (C-scroll end): spiral of a ribbon with a bead in the eye */
function Scroll({
  cx,
  cy,
  r,
  mirror,
  gilt,
  ids,
}: {
  cx: number;
  cy: number;
  r: number;
  mirror: boolean;
  gilt: string;
  ids: Ids;
}) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={`url(#${ids.tex})`} />
      <circle cx={cx} cy={cy} r={r} fill={`url(#${ids.shadeR})`} />
      <path
        d={spiralPath(cx, cy, r - 1, 2.3, mirror)}
        fill="none"
        style={{
          stroke: "oklch(0.1 0.02 50 / 0.55)",
          strokeWidth: r * 0.22,
          strokeLinecap: "round",
        }}
      />
      <path
        d={spiralPath(cx, cy, r - 1, 2.3, mirror)}
        fill="none"
        stroke={`url(#${gilt})`}
        style={{ strokeWidth: r * 0.13, strokeLinecap: "round" }}
      />
      <circle cx={cx} cy={cy} r={r * 0.17} fill={`url(#${gilt})`} />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={`url(#${gilt})`}
        style={{ strokeWidth: r * 0.09 }}
      />
    </g>
  );
}

/** a gilt acanthus leaf, bent sideways (angle in degrees) */
function Leaf({
  x,
  y,
  w,
  h,
  rot,
  gilt,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  gilt: string;
}) {
  const d = leafPath(x, y, w, h);
  return (
    <g transform={`rotate(${rot} ${x} ${y})`}>
      <path d={d} fill={`url(#${gilt})`} style={{ stroke: "var(--gilt-deep)", strokeWidth: 0.6 }} />
      <path
        d={`M${x} ${y - 1} L${x} ${y - h * 0.8} M${x} ${y - h * 0.35} l${-w * 0.28} ${-h * 0.2} M${x} ${y - h * 0.35} l${w * 0.28} ${-h * 0.2} M${x} ${y - h * 0.6} l${-w * 0.18} ${-h * 0.14} M${x} ${y - h * 0.6} l${w * 0.18} ${-h * 0.14}`}
        fill="none"
        style={{ stroke: "oklch(0.35 0.06 60 / 0.8)", strokeWidth: 0.7 }}
      />
    </g>
  );
}

/** the centre of the broken pediment: the scrolls where the arms end, the shell, the cartouche */
function Cartouche({ texture }: { texture?: string | undefined }) {
  const ids = useCapitalIds();
  const g = `${ids.tex}g`;
  const ribs = Array.from({ length: 11 }).map((_, k) => {
    const a = Math.PI + (k * Math.PI) / 10;
    return { x: 80 + 25 * Math.cos(a), y: 30 + 22 * Math.sin(a) };
  });
  return (
    <svg className="bq-cartouche" viewBox="0 0 160 110" aria-hidden="true">
      <CapitalDefs ids={ids} texture={texture} />
      <GiltDefs id={g} />
      {/* the tympanum behind, continuing the one under the arms */}
      <rect x="0" y="36" width="160" height="74" fill={`url(#${ids.tex})`} />
      <rect x="0" y="36" width="160" height="74" style={{ fill: "oklch(0.05 0.02 50 / 0.45)" }} />
      {/* the scrolls the two arms end in */}
      <Scroll cx={17} cy={33} r={17} mirror={false} gilt={g} ids={ids} />
      <Scroll cx={143} cy={33} r={17} mirror gilt={g} ids={ids} />
      {/* acanthus springing from the scrolls towards the cartouche */}
      <Leaf x={40} y={92} w={22} h={40} rot={-38} gilt={g} />
      <Leaf x={120} y={92} w={22} h={40} rot={38} gilt={g} />
      <Leaf x={46} y={70} w={16} h={28} rot={-62} gilt={g} />
      <Leaf x={114} y={70} w={16} h={28} rot={62} gilt={g} />
      {/* shell crest */}
      <path
        d="M55 30 A25 22 0 0 1 105 30 Q80 38 55 30 Z"
        fill={`url(#${g})`}
        style={{ stroke: "var(--gilt-deep)", strokeWidth: 0.8 }}
      />
      {ribs.map((p, i) => (
        <path
          key={i}
          d={`M80 33 L${p.x.toFixed(1)} ${p.y.toFixed(1)}`}
          style={{ stroke: "oklch(0.4 0.07 60 / 0.75)", strokeWidth: 1 }}
        />
      ))}
      <path d="M71 6 C74 -2 86 -2 89 6 C85 3 75 3 71 6 Z" fill={`url(#${g})`} />
      {/* cartouche: oval of figured wood in a gilt frame with C-scrolls */}
      <ellipse cx="80" cy="66" rx="25" ry="30" fill={`url(#${g})`} />
      <Scroll cx={58} cy={44} r={7} mirror={false} gilt={g} ids={ids} />
      <Scroll cx={102} cy={44} r={7} mirror gilt={g} ids={ids} />
      <Scroll cx={58} cy={88} r={7} mirror gilt={g} ids={ids} />
      <Scroll cx={102} cy={88} r={7} mirror={false} gilt={g} ids={ids} />
      <ellipse cx="80" cy="66" rx="19.5" ry="24.5" fill={`url(#${ids.tex})`} />
      <ellipse cx="80" cy="66" rx="19.5" ry="24.5" fill={`url(#${ids.shadeR})`} />
      <ellipse
        cx="80"
        cy="66"
        rx="15"
        ry="20"
        fill="none"
        style={{ stroke: "var(--gilt)", strokeWidth: 0.9, opacity: 0.85 }}
      />
      {/* a gilt rosette in the middle, a drop of fruit below */}
      {Array.from({ length: 8 }).map((_, k) => {
        const a = (k * Math.PI) / 4;
        return (
          <ellipse
            key={k}
            cx={80 + 5 * Math.cos(a)}
            cy={66 + 5 * Math.sin(a)}
            rx="3.4"
            ry="1.8"
            transform={`rotate(${(k * 45).toFixed(0)} ${80 + 5 * Math.cos(a)} ${66 + 5 * Math.sin(a)})`}
            fill={`url(#${g})`}
          />
        );
      })}
      <circle cx="80" cy="66" r="2.8" style={{ fill: "var(--gilt-deep)" }} />
      <path
        d="M80 96 C74 99 73 104 76 108 C78 106 82 106 84 108 C87 104 86 99 80 96 Z"
        fill={`url(#${g})`}
      />
    </svg>
  );
}

function Pediment({ texture }: { texture?: string | undefined }) {
  const arm = (
    <div className="bq-arm" aria-hidden="true">
      <div className="bq-tympanum" />
      <div className="bq-arm-fascia" />
      <div className="bq-arm-bead" />
      <div className="bq-arm-cyma" />
      <div className="bq-arm-fillet" />
    </div>
  );
  return (
    <div className="bq-pediment" aria-hidden="true">
      {arm}
      <Cartouche texture={texture} />
      <div className="bq-mirror">{arm}</div>
    </div>
  );
}

/** the end of the LIBRARIVM plaque: a small scrolled bracket */
function PlaqueEnd({ mirror }: { mirror?: boolean }) {
  const ids = useCapitalIds();
  const g = `${ids.tex}g`;
  return (
    <svg
      className="bq-plaque-end"
      viewBox="0 0 24 40"
      aria-hidden="true"
      style={mirror ? { transform: "scaleX(-1)" } : undefined}
    >
      <GiltDefs id={g} />
      <path
        d="M24 4 C14 4 6 8 6 14 C6 19 11 21 14 18 C16 16 14 13 12 14 M24 36 C14 36 6 32 6 26 C6 21 11 19 14 22 C16 24 14 27 12 26"
        fill="none"
        stroke={`url(#${g})`}
        style={{ strokeWidth: 3, strokeLinecap: "round" }}
      />
      <path
        d="M24 4 C14 4 6 8 6 14 C6 19 11 21 14 18 M24 36 C14 36 6 32 6 26 C6 21 11 19 14 22"
        fill="none"
        style={{ stroke: "oklch(0.1 0.02 50 / 0.45)", strokeWidth: 0.8 }}
      />
    </svg>
  );
}

export function BaroqueCrown({ title, texture }: { title: string; texture?: string | undefined }) {
  return (
    <div className="crown bq-crown">
      <Pediment texture={texture} />
      <div className="crown-shadow">
        <div className="bq-gilt-line" />
        <div className="crown-band bq-cyma" />
        <div className="crown-band orn-modillions bq-modillions" />
        <div className="egg-dart bq-eggs" />
        <div className="bq-gilt-line" />
        <div className="crown-band bq-frieze">
          <div className="bq-girali" />
          <div className="bq-plaque">
            <PlaqueEnd />
            <div className="crown-frieze bq-plaque-text">
              <Inscription text={title} />
            </div>
            <PlaqueEnd mirror />
          </div>
          <div className="bq-girali bq-girali-r" />
        </div>
        <div className="bq-gilt-line" />
        <div className="crown-band bq-fascia-1" />
        <div className="orn-beads bq-beads" />
        <div className="crown-band bq-fascia-2" />
      </div>
    </div>
  );
}

/** composite capital: two tiers of gilt acanthus, an egg-and-dart echinus, corner volutes */
function CompositeCapital({ texture }: { texture?: string | undefined }) {
  const ids = useCapitalIds();
  const g = `${ids.tex}g`;
  return (
    <svg className="capital-svg bq-capital" viewBox="0 0 150 100" aria-hidden="true">
      <CapitalDefs ids={ids} texture={texture} />
      <GiltDefs id={g} />
      {/* bell */}
      <Solid d="M36 30 H114 C116 52 113 72 108 88 H42 C37 72 34 52 36 30 Z" ids={ids} />
      {/* lower tier of acanthus */}
      {[45, 75, 105].map((x, i) => (
        <Leaf key={x} x={x} y={94} w={30} h={i === 1 ? 34 : 30} rot={0} gilt={g} />
      ))}
      {/* upper tier, between them */}
      {[60, 90].map((x) => (
        <Leaf key={x} x={x} y={82} w={26} h={40} rot={0} gilt={g} />
      ))}
      {/* echinus with egg-and-dart */}
      <rect x="34" y="22" width="82" height="11" rx="5" fill={`url(#${ids.tex})`} />
      <rect x="34" y="22" width="82" height="11" rx="5" fill={`url(#${ids.shadeV})`} />
      {Array.from({ length: 7 }).map((_, i) => (
        <ellipse key={i} cx={41 + i * 11.3} cy="27.5" rx="4" ry="4.6" fill={`url(#${g})`} />
      ))}
      {/* corner volutes, rolled under the abacus */}
      <Scroll cx={24} cy={26} r={17} mirror={false} gilt={g} ids={ids} />
      <Scroll cx={126} cy={26} r={17} mirror gilt={g} ids={ids} />
      {/* abacus with concave sides and a flower */}
      <Solid d="M6 4 Q75 -4 144 4 L138 14 Q75 8 12 14 Z" ids={ids} />
      <path d="M8 4 Q75 -4 142 4" fill="none" stroke={`url(#${g})`} style={{ strokeWidth: 2 }} />
      <circle cx="75" cy="8" r="4.4" fill={`url(#${g})`} />
      {/* necking with a gilt astragal */}
      <rect x="40" y="90" width="70" height="9" rx="4.5" fill={`url(#${g})`} />
      <rect
        x="40"
        y="90"
        width="70"
        height="9"
        rx="4.5"
        style={{ fill: "oklch(0.05 0.02 50 / 0.25)" }}
      />
    </svg>
  );
}

/** Solomonic column: wood twisted in a spiral, gilt vine in the groove (one turn repeated) */
export function BaroqueColumn({ texture }: { texture?: string | undefined }) {
  return (
    <div className="col col-grand bq-col">
      <CompositeCapital texture={texture} />
      <div className="bq-shaft">
        <div className="bq-shaft-wood" />
        <div className="bq-shaft-vine" />
      </div>
      <div className="col-ring col-ring-gilt h-[4px] w-[86%] sm:h-[7px]" />
      <div className="col-ring h-[6px] w-[100%] sm:h-[10px]" />
      <div className="col-block h-[2px] w-[90%] sm:h-[4px]" />
      <div className="col-ring h-[7px] w-[108%] sm:h-[12px]" />
      <div className="col-block bq-col-plinth h-[8px] w-[118%] sm:h-[14px]" />
    </div>
  );
}

/** foot: a scroll rolled under the plinth */
function Foot({ mirror, texture }: { mirror?: boolean; texture?: string | undefined }) {
  const ids = useCapitalIds();
  const g = `${ids.tex}g`;
  return (
    <svg
      className="bq-foot"
      viewBox="0 0 60 40"
      aria-hidden="true"
      style={mirror ? { transform: "scaleX(-1)" } : undefined}
    >
      <CapitalDefs ids={ids} texture={texture} />
      <GiltDefs id={g} />
      <Solid d="M0 0 H60 V8 C44 8 34 12 30 22 C27 30 20 38 10 38 C4 38 0 34 0 28 Z" ids={ids} />
      <path
        d={spiralPath(12, 28, 9, 1.6, true)}
        fill="none"
        stroke={`url(#${g})`}
        style={{ strokeWidth: 2.4, strokeLinecap: "round" }}
      />
      <path
        d="M60 8 C44 8 34 12 30 22 C27 30 20 38 10 38"
        fill="none"
        stroke={`url(#${g})`}
        style={{ strokeWidth: 1.6 }}
      />
      <Leaf x={34} y={24} w={12} h={18} rot={-60} gilt={g} />
    </svg>
  );
}

/** the apron in the middle of the plinth: a shell between two leaves */
function Apron() {
  const ids = useCapitalIds();
  const g = `${ids.tex}g`;
  const ribs = Array.from({ length: 9 }).map((_, k) => {
    const a = (k * Math.PI) / 8;
    return { x: 40 + 16 * Math.cos(a), y: 6 + 18 * Math.sin(a) };
  });
  return (
    <svg className="bq-apron" viewBox="0 0 80 40" aria-hidden="true">
      <GiltDefs id={g} />
      <Leaf x={22} y={8} w={12} h={22} rot={-120} gilt={g} />
      <Leaf x={58} y={8} w={12} h={22} rot={120} gilt={g} />
      <path
        d="M24 6 A16 18 0 0 0 56 6 Q40 2 24 6 Z"
        fill={`url(#${g})`}
        style={{ stroke: "var(--gilt-deep)", strokeWidth: 0.7 }}
      />
      {ribs.map((p, i) => (
        <path
          key={i}
          d={`M40 4 L${p.x.toFixed(1)} ${p.y.toFixed(1)}`}
          style={{ stroke: "oklch(0.4 0.07 60 / 0.75)", strokeWidth: 0.9 }}
        />
      ))}
    </svg>
  );
}

export function BaroqueBase({ texture }: { texture?: string | undefined }) {
  return (
    <div className="relative z-[8] flex-none bq-base">
      <div className="bq-gilt-line" />
      <div className="crown-band bq-base-cyma" />
      <div className="bq-gadroons" />
      <div className="bq-base-row">
        <Foot texture={texture} />
        <div className="bq-base-fascia" />
        <Apron />
        <div className="bq-base-fascia" />
        <Foot mirror texture={texture} />
      </div>
    </div>
  );
}
