import type { ReactNode } from "react";
export type ModernExtra = "shabby" | "country" | "cubi" | "asimmetrica" | "industriale";

export function isModernExtra(id: string): id is ModernExtra {
  return (
    id === "shabby" ||
    id === "country" ||
    id === "cubi" ||
    id === "asimmetrica" ||
    id === "industriale"
  );
}

export function ModernExtraParts({ kind }: { kind: ModernExtra }) {
  let crown: ReactNode = null;
  let side: ReactNode = null;
  let base: ReactNode = null;

  if (kind === "shabby") {
    crown = (
      <div className="crown shabby-crown">
        <svg
          className="shabby-bonnet"
          viewBox="0 0 300 40"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 40 V18 H28 C68 18 102 1 150 1 C198 1 232 18 272 18 H300 V40 Z" />
          <path
            className="shabby-bonnet-line"
            d="M0 24 H30 C70 24 104 8 150 8 C196 8 230 24 270 24 H300"
            fill="none"
          />
        </svg>
        <div className="shabby-paint shabby-cornice h-[9px] sm:h-[14px]" />
        <div className="shabby-paint shabby-scallop h-[7px] sm:h-[11px]" />
        <ShabbyOrnament kind={shabbyOrnament()} />
      </div>
    );
    side = (
      <div className="shabby-paint shabby-post relative z-[6] w-[16px] flex-none sm:w-[28px]">
        <span className="shabby-rosette" />
        <span className="shabby-groove" />
        <span className="shabby-rosette shabby-rosette-b" />
      </div>
    );
    base = (
      <div className="relative z-[8] flex-none">
        <div className="shabby-paint shabby-apron h-[14px] sm:h-[22px]" />
        <div className="flex justify-between px-[4px] sm:px-[10px]">
          <div className="shabby-paint shabby-foot" />
          <div className="shabby-paint shabby-foot shabby-foot-r" />
        </div>
      </div>
    );
  } else if (kind === "country") {
    crown = (
      <div className="crown crown-shadow country-crown">
        <div className="mod-planks country-top h-[11px] sm:h-[17px]" />
        <div className="mod-planks country-apron h-[22px] sm:h-[34px]">
          <svg className="country-heart" viewBox="0 0 20 18" aria-hidden="true">
            <path d="M10 17 C4 12 0 9 0 5 C0 2 2.2 0 5 0 C7 0 9 1.2 10 3 C11 1.2 13 0 15 0 C17.8 0 20 2 20 5 C20 9 16 12 10 17 Z" />
          </svg>
        </div>
      </div>
    );
    side = (
      <div className="mod-planks country-post relative z-[6] w-[18px] flex-none sm:w-[30px]">
        <div className="country-brace" />
      </div>
    );
    base = (
      <div className="relative z-[8] flex-none">
        <div className="mod-planks country-base h-[20px] sm:h-[30px]" />
        <div className="flex justify-between px-[2px] sm:px-[4px]">
          <div className="mod-planks country-foot" />
          <div className="mod-planks country-foot" />
        </div>
      </div>
    );
  } else if (kind === "cubi") {
    crown = <div className="cube-frame cube-frame-h crown crown-shadow h-[8px] sm:h-[13px]" />;
    side = <div className="cube-frame relative z-[6] w-[8px] flex-none sm:w-[13px]" />;
    base = (
      <div className="relative z-[8] flex-none">
        <div className="cube-frame cube-frame-h h-[8px] sm:h-[13px]" />
        <div className="flex justify-between px-[10px] sm:px-[18px]">
          <div className="cube-foot" />
          <div className="cube-foot" />
        </div>
      </div>
    );
  } else if (kind === "asimmetrica") {
    // a giorno, senza fianchi: solo il ripiano in alto e quello a terra
    crown = <div className="asym-plank crown" />;
    base = <div className="asym-plank" />;
  } else {
    crown = <div className="steel crown crown-shadow h-[7px] sm:h-[11px]" />;
    side = <div className="steel steel-post relative z-[6] w-[8px] flex-none sm:w-[13px]" />;
    base = (
      <div className="relative z-[8] flex-none">
        <div className="steel h-[8px] sm:h-[13px]" />
        <div className="flex justify-between px-[2px] sm:px-[4px]">
          <div className="steel steel-foot" />
          <div className="steel steel-foot" />
        </div>
      </div>
    );
  }
  return { crown, left: side, right: side, base };
}

/** the ornament chosen for the pediment (the others stay available here) */
type ShabbyKind = "conchiglia" | "festone" | "rosetta";
const shabbyOrnament = (): ShabbyKind => "conchiglia";

/**
 * The ornament in the middle of the pediment, carved in the wood and painted with it: relief comes
 * from a darker line under each edge and a lighter one above, not from outlines.
 */
function ShabbyOrnament({ kind }: { kind: ShabbyKind }) {
  if (kind === "conchiglia") {
    const ribs = Array.from({ length: 9 }, (_, i) => {
      const a = Math.PI * (0.12 + (0.76 * i) / 8);
      return { x: 60 - Math.cos(a) * 25, y: 42 - Math.sin(a) * 25 };
    });
    const edge =
      "M33 42 " +
      ribs
        .map((p, i) => {
          if (i === 0) return `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
          const q = ribs[i - 1]!;
          const mx = (p.x + q.x) / 2;
          const my = (p.y + q.y) / 2;
          const nx = (mx - 60) * 0.16;
          const ny = (my - 42) * 0.16;
          return `Q${(mx + nx).toFixed(1)} ${(my + ny).toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
        })
        .join(" ") +
      " L87 42 Z";
    return (
      <svg className="shabby-ornament" viewBox="0 0 120 50" aria-hidden="true">
        <path className="so-body" d={edge} />
        {ribs.slice(1, -1).map((p, i) => (
          <g key={i}>
            <path className="so-shade" d={`M60 42 L${p.x.toFixed(1)} ${p.y.toFixed(1)}`} />
            <path
              className="so-light"
              d={`M59.2 41.5 L${(p.x - 0.8).toFixed(1)} ${(p.y - 0.6).toFixed(1)}`}
            />
          </g>
        ))}
        {/* C-scrolls at the foot of the shell */}
        <path className="so-body so-scroll" d="M34 44 C24 46 16 42 18 36 C20 31 27 33 25 37" />
        <path className="so-body so-scroll" d="M86 44 C96 46 104 42 102 36 C100 31 93 33 95 37" />
        <ellipse className="so-body" cx="60" cy="44" rx="8" ry="4" />
        <path className="so-light" d="M53.5 42.8 C57 40.8 63 40.8 66.5 42.8" />
      </svg>
    );
  }
  if (kind === "festone") {
    const petals = Array.from({ length: 8 }, (_, i) => i * 45);
    return (
      <svg className="shabby-ornament" viewBox="0 0 120 50" aria-hidden="true">
        {/* the swag, in two folds */}
        <path
          className="so-body"
          d="M12 24 C30 26 40 40 60 41 C80 40 90 26 108 24 C104 33 88 47 60 47 C32 47 16 33 12 24 Z"
        />
        <path className="so-shade" d="M18 28 C34 32 44 42 60 43 C76 42 86 32 102 28" />
        <path className="so-light" d="M16 26 C32 29 42 39 60 40 C78 39 88 29 104 26" />
        <path className="so-shade" d="M26 37 C38 43 48 46 60 46 C72 46 82 43 94 37" />
        {/* ends gathered in small rosettes, with a hanging drop */}
        {[12, 108].map((x) => (
          <g key={x}>
            <circle className="so-body" cx={x} cy="23" r="4.2" />
            <path
              className="so-body"
              d={`M${x - 2.2} 27 C${x - 2.6} 32 ${x - 1} 35 ${x} 38 C${x + 1} 35 ${x + 2.6} 32 ${x + 2.2} 27 Z`}
            />
            <path
              className="so-light"
              d={`M${x - 2.6} 21.4 C${x - 1} 20 ${x + 1} 20 ${x + 2.6} 21.4`}
            />
          </g>
        ))}
        {/* central rosette */}
        <g transform="translate(60 24)">
          {petals.map((a) => (
            <ellipse
              key={a}
              className="so-body"
              cx="0"
              cy="-6.4"
              rx="3.6"
              ry="5.4"
              transform={`rotate(${a})`}
            />
          ))}
          <circle className="so-body" r="4.2" />
          <circle className="so-shade so-dot" r="1.6" />
          <path className="so-light" d="M-3 -2.6 C-1.4 -4 1.4 -4 3 -2.6" />
        </g>
      </svg>
    );
  }
  // rosette with two acanthus leaves following the pediment
  const leaf = (dir: 1 | -1) => {
    const x = (v: number) => (60 + dir * v).toFixed(1);
    return (
      <g>
        <path
          className="so-body"
          d={`M${x(8)} 32 C${x(18)} 22 ${x(30)} 20 ${x(44)} 24 C${x(40)} 26 ${x(38)} 28 ${x(42)} 31 C${x(34)} 31 ${x(32)} 33 ${x(34)} 36 C${x(26)} 34 ${x(20)} 36 ${x(18)} 39 C${x(16)} 35 ${x(12)} 35 ${x(8)} 36 Z`}
        />
        <path className="so-shade" d={`M${x(9)} 34 C${x(18)} 28 ${x(28)} 26 ${x(40)} 26`} />
        <path
          className="so-light"
          d={`M${x(10)} 32.6 C${x(18)} 26.6 ${x(28)} 24.6 ${x(39)} 24.4`}
        />
        <path className="so-shade" d={`M${x(22)} 30 C${x(24)} 32 ${x(26)} 33 ${x(30)} 33.5`} />
      </g>
    );
  };
  const petals = Array.from({ length: 10 }, (_, i) => i * 36);
  return (
    <svg className="shabby-ornament" viewBox="0 0 120 50" aria-hidden="true">
      {leaf(-1)}
      {leaf(1)}
      <g transform="translate(60 30)">
        {petals.map((a) => (
          <ellipse
            key={a}
            className="so-body"
            cx="0"
            cy="-9"
            rx="4.4"
            ry="6.6"
            transform={`rotate(${a})`}
          />
        ))}
        <circle className="so-body" r="7" />
        {petals.map((a) => (
          <ellipse
            key={a}
            className="so-body"
            cx="0"
            cy="-4.6"
            rx="2.4"
            ry="3.4"
            transform={`rotate(${a + 18})`}
          />
        ))}
        <circle className="so-body" r="3" />
        <path className="so-light" d="M-2.2 -1.6 C-1 -2.8 1 -2.8 2.2 -1.6" />
      </g>
    </svg>
  );
}
