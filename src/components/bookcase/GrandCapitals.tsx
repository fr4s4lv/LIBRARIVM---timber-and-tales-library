import { CapitalDefs, leafPath, useCapitalIds } from "./capitalShared";
import { Abacus, Astragal, Solid, Volute, type CapProps } from "./OrderCapitals";

type Ids = { tex: string; shadeV: string; shadeR: string };

/** Acanthus leaf with a central rib. `gilt` lays a coat of gold over the wood. */
function Acanthus({
  x,
  y,
  w,
  h,
  ids,
  gilt = false,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  ids: Ids;
  gilt?: boolean;
}) {
  const d = leafPath(x, y, w, h);
  return (
    <g>
      <Solid d={d} ids={ids} shade="shadeR" outline />
      {gilt ? <path d={d} style={{ fill: "var(--trim-light)", opacity: 0.5 }} /> : null}
      <path
        d={`M${x} ${y - 2} L${x} ${y - h * 0.74}`}
        style={{ stroke: "var(--trim)", strokeWidth: 0.9, opacity: 0.9 }}
      />
      <path
        d={`M${x} ${y - h * 0.3} q${-w * 0.2} ${-h * 0.1} ${-w * 0.3} ${-h * 0.22} M${x} ${y - h * 0.3} q${w * 0.2} ${-h * 0.1} ${w * 0.3} ${-h * 0.22} M${x} ${y - h * 0.55} q${-w * 0.14} ${-h * 0.06} ${-w * 0.2} ${-h * 0.14} M${x} ${y - h * 0.55} q${w * 0.14} ${-h * 0.06} ${w * 0.2} ${-h * 0.14}`}
        fill="none"
        style={{ stroke: "var(--trim)", strokeWidth: 0.6, opacity: 0.75 }}
      />
    </g>
  );
}

/** Corinzio: bell with two rows of acanthus, corner and inner helices, flower on the abacus. */
export function CorinthianCapital({ texture }: CapProps) {
  const ids = useCapitalIds();
  return (
    <svg className="capital-svg" viewBox="0 0 150 90" aria-hidden="true">
      <CapitalDefs ids={ids} texture={texture} />
      <Astragal ids={ids} y={80} />
      <Solid d="M38 16 H112 C115 36 112 56 106 72 H44 C38 56 35 36 38 16 Z" ids={ids} />
      {[57, 93].map((x) => (
        <Acanthus key={`m${x}`} x={x} y={76} w={32} h={34} ids={ids} />
      ))}
      {[38, 75, 112].map((x, i) => (
        <Acanthus key={`a${x}`} x={x} y={78} w={38} h={[36, 44, 36][i] ?? 36} ids={ids} />
      ))}
      {[58, 92].map((x) => (
        <Acanthus key={`b${x}`} x={x} y={52} w={26} h={24} ids={ids} />
      ))}
      <Volute cx={26} cy={28} r={13.5} mirror={false} ids={ids} />
      <Volute cx={124} cy={28} r={13.5} mirror ids={ids} />
      <Volute cx={58} cy={33} r={6.5} mirror ids={ids} />
      <Volute cx={92} cy={33} r={6.5} mirror={false} ids={ids} />
      <path
        d="M38 40 C46 48 54 46 58 52 M112 40 C104 48 96 46 92 52"
        fill="none"
        style={{ stroke: "var(--trim)", strokeWidth: 1.4, strokeLinecap: "round", opacity: 0.85 }}
      />
      <Abacus ids={ids} />
      <path
        d="M12 9 H138"
        style={{ stroke: "var(--trim-light)", strokeWidth: 0.9, opacity: 0.75 }}
      />
      {/* flower of the abacus */}
      <g>
        {Array.from({ length: 8 }).map((_, i) => (
          <ellipse
            key={i}
            cx="75"
            cy="20"
            rx="2.4"
            ry="4.6"
            transform={`rotate(${i * 45} 75 20) translate(0 -4)`}
            style={{ fill: "var(--trim-light)", stroke: "var(--trim)", strokeWidth: 0.4 }}
          />
        ))}
        <circle cx="75" cy="20" r="2.2" style={{ fill: "var(--trim)" }} />
      </g>
    </svg>
  );
}

/** Barocco: composite capital, gilded acanthus collar, big volutes joined by a festoon. */
export function BaroqueCapital({ texture }: CapProps) {
  const ids = useCapitalIds();
  return (
    <svg className="capital-svg" viewBox="0 0 150 86" aria-hidden="true">
      <CapitalDefs ids={ids} texture={texture} />
      <Astragal ids={ids} y={77} />
      <Solid d="M34 24 H116 C114 40 111 54 105 64 H45 C39 54 36 40 34 24 Z" ids={ids} />
      {[56, 94].map((x) => (
        <Acanthus key={`m${x}`} x={x} y={80} w={30} h={30} ids={ids} gilt />
      ))}
      {[40, 75, 110].map((x, i) => (
        <Acanthus key={x} x={x} y={82} w={36} h={[34, 44, 34][i] ?? 34} ids={ids} gilt />
      ))}
      {/* festoon */}
      <path
        d="M40 32 C52 56 98 56 110 32"
        fill="none"
        style={{ stroke: "var(--trim)", strokeWidth: 5, strokeLinecap: "round" }}
      />
      <path
        d="M40 32 C52 56 98 56 110 32"
        fill="none"
        style={{
          stroke: "var(--trim-light)",
          strokeWidth: 3,
          strokeLinecap: "round",
          strokeDasharray: "5 3",
        }}
      />
      <circle
        cx="75"
        cy="49"
        r="4.2"
        style={{ fill: "var(--trim-light)", stroke: "var(--trim)", strokeWidth: 0.8 }}
      />
      <Volute cx={25} cy={24} r={19} mirror={false} ids={ids} />
      <Volute cx={125} cy={24} r={19} mirror ids={ids} />
      <Solid d="M10 2 Q75 -6 140 2 L137 12 Q75 5 13 12 Z" ids={ids} />
      <path
        d="M13 12 Q75 5 137 12"
        fill="none"
        style={{ stroke: "var(--trim-light)", strokeWidth: 1, opacity: 0.85 }}
      />
      <circle
        cx="75"
        cy="6"
        r="3.6"
        style={{ fill: "var(--trim-light)", stroke: "var(--trim)", strokeWidth: 0.7 }}
      />
    </svg>
  );
}
