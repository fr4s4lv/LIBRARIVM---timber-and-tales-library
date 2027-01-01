import { CapitalDefs, useCapitalIds } from "./capitalShared";

/** Doric capital: a square abacus, a plain rounded echinus and a simple necking. */
export function DoricCapital({ texture }: { texture?: string | undefined }) {
  const ids = useCapitalIds();
  const abacus = "M4 0 H146 L142 11 H8 Z";
  const echinus = "M29 17 H121 V23 C116 38 101 46 75 46 C49 46 34 38 29 23 Z";

  return (
    <svg className="capital-svg capital-doric" viewBox="0 0 150 58" aria-hidden="true">
      <CapitalDefs ids={ids} texture={texture} />

      {/* abacus: two plain, slightly overhanging slabs */}
      <path d={abacus} fill={`url(#${ids.tex})`} />
      <path d={abacus} fill={`url(#${ids.shadeV})`} />
      <path d="M8 11 H142 V17 H8 Z" fill={`url(#${ids.tex})`} />
      <path d="M8 11 H142 V17 H8 Z" fill={`url(#${ids.shadeV})`} />
      <path
        d="M8 11 H142 M10 16 H140"
        fill="none"
        style={{ stroke: "var(--trim-light)", strokeWidth: 0.9, opacity: 0.72 }}
      />

      {/* echinus: a smooth cushion without volutes, eggs or foliage */}
      <path d={echinus} fill={`url(#${ids.tex})`} />
      <path d={echinus} fill={`url(#${ids.shadeR})`} />
      <path
        d="M31 22 H119"
        fill="none"
        style={{ stroke: "var(--trim)", strokeWidth: 1, opacity: 0.72 }}
      />

      {/* necking: a plain collar with one incised line */}
      <rect x="37" y="46" width="76" height="8" rx="2" fill={`url(#${ids.tex})`} />
      <rect x="37" y="46" width="76" height="8" rx="2" fill={`url(#${ids.shadeV})`} />
      <path
        d="M40 49 H110"
        fill="none"
        style={{ stroke: "var(--trim)", strokeWidth: 0.9, opacity: 0.65 }}
      />
    </svg>
  );
}
