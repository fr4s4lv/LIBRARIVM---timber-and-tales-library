import type { CSSProperties } from "react";
import { DoratoCapital, EmpireCapital, LibertyCapital, RenaissanceCapital } from "./OrderCapitals";
import { Inscription } from "./Inscription";

export type OrnateKind = "rinascimentale" | "dorato" | "impero" | "liberty";

export function isOrnate(id: string): id is OrnateKind {
  return id === "rinascimentale" || id === "dorato" || id === "impero" || id === "liberty";
}

const band = (hl: number, sh: number) => ({ "--hl": hl, "--sh": sh }) as CSSProperties;

const FRIEZE_MASK: Record<OrnateKind, string> = {
  rinascimentale: "--m-ren",
  dorato: "--m-bar",
  impero: "--m-imp",
  liberty: "--m-lib",
};

function Frieze({ kind, title, tall }: { kind: OrnateKind; title: string; tall?: boolean }) {
  const style = { "--orn-m": `var(${FRIEZE_MASK[kind]})` } as CSSProperties;
  return (
    <div
      className={
        tall
          ? "orn-frieze crown-band mx-[5px] h-[30px] text-[10px] sm:mx-[10px] sm:h-[52px] sm:text-[18px]"
          : "orn-frieze crown-band mx-[5px] h-[26px] text-[10px] sm:mx-[10px] sm:h-[46px] sm:text-[18px]"
      }
    >
      <div className="orn-wrap">
        <div className="orn" style={style} />
      </div>
      <span className="orn-title orn-title-insc">
        <Inscription text={title} />
      </span>
      <div className="orn-wrap orn-mirror">
        <div className="orn" style={style} />
      </div>
    </div>
  );
}

export function OrnateCrown({ kind, title }: { kind: OrnateKind; title: string }) {
  if (kind === "rinascimentale") {
    return (
      <div className="crown crown-shadow">
        <div className="crown-band h-[5px] sm:h-[8px]" style={band(0.35, 0.15)} />
        <div className="crown-line" />
        <div className="egg-dart mx-[3px] h-[8px] sm:mx-[6px] sm:h-[13px]" />
        <div className="crown-line mx-[3px] sm:mx-[6px]" />
        <Frieze kind={kind} title={title} />
        <div className="crown-line mx-[5px] sm:mx-[10px]" />
        <div
          className="crown-band mx-[6px] h-[5px] sm:mx-[12px] sm:h-[8px]"
          style={band(0.2, 0.4)}
        />
        <div
          className="crown-band mx-[8px] h-[4px] sm:mx-[16px] sm:h-[6px]"
          style={band(0.15, 0.5)}
        />
      </div>
    );
  }
  if (kind === "dorato") {
    return (
      <div className="crown crown-shadow">
        <div className="crown-band h-[6px] sm:h-[10px]" style={band(0.35, 0.15)} />
        <div className="crown-line" />
        <div className="crown-band h-[10px] sm:h-[16px]" style={band(0.15, 0.45)} />
        <div className="egg-dart mx-[3px] h-[8px] sm:mx-[6px] sm:h-[13px]" />
        <div className="crown-line mx-[3px] sm:mx-[6px]" />
        <Frieze kind={kind} title={title} tall />
        <div className="crown-line mx-[5px] sm:mx-[10px]" />
        <div
          className="crown-band mx-[6px] h-[6px] sm:mx-[12px] sm:h-[9px]"
          style={band(0.25, 0.3)}
        />
        <div
          className="crown-band mx-[8px] h-[6px] sm:mx-[16px] sm:h-[10px]"
          style={band(0.15, 0.5)}
        />
      </div>
    );
  }
  if (kind === "impero") {
    return (
      <div className="crown crown-shadow">
        <div className="crown-band h-[9px] sm:h-[15px]" style={band(0.3, 0.2)} />
        <div className="crown-line" />
        <div
          className="crown-band mx-[3px] h-[3px] sm:mx-[6px] sm:h-[5px]"
          style={band(0.2, 0.3)}
        />
        <Frieze kind={kind} title={title} />
        <div className="crown-line mx-[3px] sm:mx-[6px]" />
        <div
          className="crown-band mx-[3px] h-[4px] sm:mx-[6px] sm:h-[6px]"
          style={band(0.25, 0.3)}
        />
        <div
          className="crown-band mx-[6px] h-[8px] sm:mx-[12px] sm:h-[12px]"
          style={band(0.15, 0.5)}
        />
      </div>
    );
  }
  return (
    <div className="crown crown-shadow">
      <div className="crown-band h-[5px] sm:h-[8px]" style={band(0.3, 0.15)} />
      <div className="crown-line" />
      <Frieze kind={kind} title={title} />
      <div className="crown-line mx-[3px] sm:mx-[6px]" />
      <div className="crown-band mx-[4px] h-[5px] sm:mx-[8px] sm:h-[8px]" style={band(0.2, 0.4)} />
      <div
        className="crown-band mx-[8px] h-[4px] sm:mx-[16px] sm:h-[6px]"
        style={band(0.15, 0.5)}
      />
    </div>
  );
}

export function OrnateColumn({
  kind,
  texture,
}: {
  kind: OrnateKind;
  texture?: string | undefined;
}) {
  if (kind === "rinascimentale") {
    return (
      <div className="col">
        <RenaissanceCapital texture={texture} />
        <div className="col-ring -mt-[2px] h-[4px] w-[84%] sm:h-[6px]" />
        <div className="col-cand">
          <div className="col-cand-wrap">
            <div className="col-cand-orn" />
          </div>
        </div>
        <div className="col-ring h-[5px] w-[86%] sm:h-[8px]" />
        <div className="col-block h-[3px] w-[78%] sm:h-[4px]" />
        <div className="col-ring h-[7px] w-full sm:h-[11px]" />
        <div className="col-block h-[9px] w-[114%] sm:h-[13px]" />
      </div>
    );
  }
  if (kind === "dorato") {
    return (
      <div className="col">
        <DoratoCapital texture={texture} />
        <div className="col-ring col-ring-gilt -mt-[2px] h-[4px] w-[84%] sm:h-[6px]" />
        <div className="col-solomonic" />
        <div className="col-ring col-ring-gilt h-[5px] w-[86%] sm:h-[8px]" />
        <div className="col-block h-[3px] w-[78%] sm:h-[4px]" />
        <div className="col-ring h-[7px] w-full sm:h-[11px]" />
        <div className="col-block h-[9px] w-[114%] sm:h-[13px]" />
      </div>
    );
  }
  if (kind === "impero") {
    return (
      <div className="col">
        <EmpireCapital texture={texture} />
        <div className="col-ring col-ring-gilt -mt-[2px] h-[4px] w-[82%] sm:h-[6px]" />
        <div className="col-empire" />
        <div className="col-ring col-ring-gilt h-[4px] w-[82%] sm:h-[6px]" />
        <div className="col-block h-[6px] w-[96%] sm:h-[9px]" />
        <div className="col-block h-[8px] w-[108%] sm:h-[12px]" />
      </div>
    );
  }
  return (
    <div className="col">
      <LibertyCapital texture={texture} />
      <div className="col-stem">
        <div className="col-stem-wrap">
          <div className="col-stem-vine" />
        </div>
      </div>
      <div className="col-ring h-[6px] w-[70%] sm:h-[9px]" />
      <div className="col-block h-[7px] w-[96%] sm:h-[11px]" />
      <div className="col-block h-[8px] w-[116%] sm:h-[12px]" />
    </div>
  );
}
