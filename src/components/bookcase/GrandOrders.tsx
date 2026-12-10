import type { CSSProperties } from "react";
import { BaroqueCapital, CorinthianCapital } from "./GrandCapitals";
import { CapitalDefs, useCapitalIds } from "./capitalShared";
import { Inscription } from "./Inscription";
import { Solid, Volute } from "./OrderCapitals";

export type GrandKind = "barocco" | "corinzio";

export function isGrand(id: string): id is GrandKind {
  return id === "barocco" || id === "corinzio";
}

const band = (hl: number, sh: number) => ({ "--hl": hl, "--sh": sh }) as CSSProperties;

/** Centre of the broken curvilinear pediment: shell, cartouche and the scrolls where the arms end. */
function BaroqueCartouche({ texture }: { texture?: string | undefined }) {
  const ids = useCapitalIds();
  const ribs = Array.from({ length: 7 }).map((_, k) => {
    const a = Math.PI + (k * Math.PI) / 6;
    return { x: 65 + 21 * Math.cos(a), y: 32 + 21 * Math.sin(a) };
  });
  return (
    <svg className="ped-center" viewBox="0 0 130 100" aria-hidden="true">
      <CapitalDefs ids={ids} texture={texture} />
      {/* scrolls where the two arms of the pediment end */}
      <Volute cx={19} cy={46} r={16} mirror={false} ids={ids} />
      <Volute cx={111} cy={46} r={16} mirror ids={ids} />
      <path
        d="M33 54 C40 60 44 64 46 70 M97 54 C90 60 86 64 84 70"
        fill="none"
        style={{ stroke: "var(--trim)", strokeWidth: 3, strokeLinecap: "round" }}
      />
      {/* shell */}
      <Solid d="M44 32 A21 21 0 0 1 86 32 Z" ids={ids} shade="shadeR" outline />
      <path d="M44 32 A21 21 0 0 1 86 32 Z" style={{ fill: "var(--trim-light)", opacity: 0.4 }} />
      {ribs.map((p, i) => (
        <path
          key={i}
          d={`M65 32 L${p.x.toFixed(1)} ${p.y.toFixed(1)}`}
          style={{ stroke: "var(--trim)", strokeWidth: 0.9, opacity: 0.9 }}
        />
      ))}
      {/* finial */}
      <path
        d="M65 12 C57 9 59 3 65 -2 C71 3 73 9 65 12 Z"
        style={{ fill: "var(--trim-light)", stroke: "var(--trim)", strokeWidth: 0.8 }}
      />
      <circle cx="65" cy="14" r="2.6" style={{ fill: "var(--trim)" }} />
      {/* cartouche */}
      <Volute cx={43} cy={44} r={8} mirror={false} ids={ids} />
      <Volute cx={87} cy={44} r={8} mirror ids={ids} />
      <Volute cx={43} cy={84} r={8} mirror ids={ids} />
      <Volute cx={87} cy={84} r={8} mirror={false} ids={ids} />
      <ellipse cx="65" cy="64" rx="20" ry="26" fill={`url(#${ids.tex})`} />
      <ellipse
        cx="65"
        cy="64"
        rx="20"
        ry="26"
        fill={`url(#${ids.shadeV})`}
        style={{ stroke: "var(--trim)", strokeWidth: 2.6 }}
      />
      <ellipse
        cx="65"
        cy="64"
        rx="14"
        ry="20"
        style={{
          fill: "var(--shade)",
          fillOpacity: 0.32,
          stroke: "var(--trim-light)",
          strokeWidth: 1.3,
        }}
      />
      <circle
        cx="65"
        cy="64"
        r="4.6"
        style={{ fill: "var(--trim-light)", stroke: "var(--trim)", strokeWidth: 0.8 }}
      />
      <path
        d="M65 89 L59 97 C62 102 68 102 71 97 Z"
        style={{ fill: "var(--trim-light)", stroke: "var(--trim)", strokeWidth: 0.8 }}
      />
    </svg>
  );
}

function BaroquePediment({ texture }: { texture?: string | undefined }) {
  return (
    <div className="ped-baroque" aria-hidden="true">
      <div className="ped-arm-wrap">
        <div className="ped-arm" />
      </div>
      <BaroqueCartouche texture={texture} />
      <div className="ped-arm-wrap ped-mirror">
        <div className="ped-arm" />
      </div>
    </div>
  );
}

export function GrandCrown({
  kind,
  title,
  texture,
}: {
  kind: GrandKind;
  title: string;
  texture?: string | undefined;
}) {
  if (kind === "barocco") {
    return (
      <div className="crown">
        <BaroquePediment texture={texture} />
        <div className="crown-shadow">
          <div className="crown-band h-[6px] sm:h-[10px]" style={band(0.35, 0.15)} />
          <div className="crown-line" />
          <div className="orn-beads mx-[2px] h-[5px] sm:mx-[4px] sm:h-[8px]" />
          <div className="crown-band h-[6px] sm:h-[10px]" style={band(0.15, 0.45)} />
          <div className="egg-dart mx-[3px] h-[8px] sm:mx-[6px] sm:h-[13px]" />
          <div className="crown-line mx-[3px] sm:mx-[6px]" />
          <div className="crown-frieze crown-band mx-[5px] h-[26px] text-[10px] sm:mx-[10px] sm:h-[46px] sm:text-[18px]">
            <Inscription text={title} />
          </div>
          <div className="crown-line mx-[5px] sm:mx-[10px]" />
          <div className="crown-dentils mx-[6px] h-[6px] sm:mx-[12px] sm:h-[10px]" />
          <div
            className="crown-band mx-[6px] h-[6px] sm:mx-[12px] sm:h-[9px]"
            style={band(0.25, 0.3)}
          />
          <div
            className="crown-band mx-[8px] h-[6px] sm:mx-[16px] sm:h-[10px]"
            style={band(0.15, 0.5)}
          />
        </div>
      </div>
    );
  }
  return (
    <div className="crown crown-shadow">
      <div className="crown-band h-[5px] sm:h-[8px]" style={band(0.35, 0.15)} />
      <div className="crown-line" />
      <div className="crown-band orn-modillions mx-[2px] h-[11px] sm:mx-[4px] sm:h-[19px]" />
      <div className="egg-dart mx-[3px] h-[7px] sm:mx-[6px] sm:h-[11px]" />
      <div className="crown-line mx-[3px] sm:mx-[6px]" />
      <div className="crown-frieze crown-band mx-[5px] h-[24px] text-[10px] sm:mx-[10px] sm:h-[42px] sm:text-[18px]">
        <Inscription text={title} />
      </div>
      <div className="crown-line mx-[5px] sm:mx-[10px]" />
      <div
        className="crown-band mx-[6px] h-[4px] sm:mx-[12px] sm:h-[6px]"
        style={band(0.25, 0.2)}
      />
      <div className="crown-band mx-[7px] h-[5px] sm:mx-[14px] sm:h-[7px]" style={band(0.2, 0.3)} />
      <div
        className="crown-band mx-[8px] h-[6px] sm:mx-[16px] sm:h-[9px]"
        style={band(0.15, 0.45)}
      />
    </div>
  );
}

export function GrandColumn({ kind, texture }: { kind: GrandKind; texture?: string | undefined }) {
  if (kind === "barocco") {
    return (
      <div className="col col-grand">
        <BaroqueCapital texture={texture} />
        <div className="col-ring col-ring-gilt -mt-[2px] h-[4px] w-[88%] sm:h-[6px]" />
        <div className="col-baroque" />
        <div className="col-baroque-reed" />
        <div className="col-ring col-ring-gilt h-[5px] w-[90%] sm:h-[8px]" />
        <div className="col-block h-[3px] w-[80%] sm:h-[4px]" />
        <div className="col-ring h-[7px] w-full sm:h-[11px]" />
        <div className="col-block h-[9px] w-[114%] sm:h-[13px]" />
      </div>
    );
  }
  return (
    <div className="col">
      <CorinthianCapital texture={texture} />
      <div className="col-ring -mt-[2px] h-[4px] w-[84%] sm:h-[6px]" />
      <div className="col-classic-shaft col-corinth" />
      <div className="col-ring h-[5px] w-[86%] sm:h-[8px]" />
      <div className="col-block h-[3px] w-[78%] sm:h-[4px]" />
      <div className="col-ring h-[7px] w-full sm:h-[11px]" />
      <div className="col-block h-[9px] w-[114%] sm:h-[13px]" />
    </div>
  );
}
