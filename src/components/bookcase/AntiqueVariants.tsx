import type { CSSProperties } from "react";
import { GothicSpires } from "./GothicTracery";
import { Inscription } from "./Inscription";

export type AntiqueExtra = "rustico" | "inciso" | "scanalato" | "gotico" | "fiammingo";

export function isAntiqueExtra(id: string): id is AntiqueExtra {
  return (
    id === "rustico" ||
    id === "inciso" ||
    id === "scanalato" ||
    id === "gotico" ||
    id === "fiammingo"
  );
}

const band = (hl: number, sh: number) => ({ "--hl": hl, "--sh": sh }) as CSSProperties;
const mask = (name: string) => ({ "--orn-m": `var(--m-${name})` }) as CSSProperties;

/** Frieze with an ornament band on both sides of the inscription. */
function OrnFrieze({ name, title, className }: { name: string; title: string; className: string }) {
  return (
    <div className={`orn-frieze crown-band ${className}`}>
      <div className="orn-wrap">
        <div className="orn" style={mask(name)} />
      </div>
      <span className="orn-title orn-title-insc">
        <Inscription text={title} />
      </span>
      <div className="orn-wrap orn-mirror">
        <div className="orn" style={mask(name)} />
      </div>
    </div>
  );
}

export function AntiqueExtraCrown({ kind, title }: { kind: AntiqueExtra; title: string }) {
  if (kind === "rustico") {
    return (
      <div className="crown crown-shadow">
        <div className="rust-beam h-[26px] sm:h-[44px]">
          <span className="iron-plate">
            <i className="rivet" />
            <Inscription text={title} />
            <i className="rivet" />
          </span>
        </div>
        <div className="rust-beam rust-beam-low mx-[4px] h-[7px] sm:mx-[8px] sm:h-[12px]" />
      </div>
    );
  }
  if (kind === "inciso") {
    return (
      <div className="crown crown-shadow">
        <div className="crown-band h-[6px] sm:h-[10px]" style={band(0.35, 0.15)} />
        <div className="crown-line" />
        <div className="crown-band h-[7px] sm:h-[11px]" style={band(0.12, 0.4)} />
        <div className="crown-line mx-[3px] sm:mx-[6px]" />
        <OrnFrieze
          name="greca"
          title={title}
          className="mx-[5px] h-[28px] text-[10px] sm:mx-[10px] sm:h-[48px] sm:text-[17px]"
        />
        <div className="crown-line mx-[5px] sm:mx-[10px]" />
        <div
          className="crown-band mx-[6px] h-[6px] sm:mx-[12px] sm:h-[9px]"
          style={band(0.2, 0.45)}
        />
      </div>
    );
  }
  if (kind === "scanalato") {
    return (
      <div className="crown crown-shadow">
        <div className="crown-band h-[5px] sm:h-[8px]" style={band(0.35, 0.15)} />
        <div className="crown-line" />
        <div className="crown-band orn-beads-wood mx-[3px] h-[7px] sm:mx-[6px] sm:h-[11px]" />
        <div className="crown-line mx-[3px] sm:mx-[6px]" />
        <div className="frieze-reeds-v relative mx-[5px] flex h-[26px] items-center justify-center sm:mx-[10px] sm:h-[44px]">
          <span className="reed-plaque text-[10px] sm:text-[17px]">
            <Inscription text={title} />
          </span>
        </div>
        <div className="crown-line mx-[5px] sm:mx-[10px]" />
        <div
          className="crown-band mx-[6px] h-[5px] sm:mx-[12px] sm:h-[8px]"
          style={band(0.2, 0.4)}
        />
        <div
          className="crown-band mx-[8px] h-[6px] sm:mx-[16px] sm:h-[9px]"
          style={band(0.12, 0.5)}
        />
      </div>
    );
  }
  if (kind === "gotico") {
    return (
      <div className="crown goth-crown">
        <GothicSpires />
        <div className="crown-shadow">
          <div className="cresting mx-[6px] h-[8px] sm:mx-[12px] sm:h-[14px]" />
          <div className="crown-band h-[5px] sm:h-[8px]" style={band(0.3, 0.2)} />
          <div className="crown-line" />
          <OrnFrieze
            name="gotico"
            title={title}
            className="mx-[4px] h-[32px] text-[10px] sm:mx-[8px] sm:h-[56px] sm:text-[17px]"
          />
          <div className="crown-line mx-[4px] sm:mx-[8px]" />
          <div
            className="crown-band mx-[6px] h-[5px] sm:mx-[12px] sm:h-[8px]"
            style={band(0.2, 0.4)}
          />
        </div>
      </div>
    );
  }
  return (
    <div className="crown crown-shadow">
      <div className="crown-band h-[7px] sm:h-[12px]" style={band(0.35, 0.15)} />
      <div className="crown-line" />
      <div className="crown-band h-[7px] sm:h-[11px]" style={band(0.12, 0.5)} />
      <div className="crown-line mx-[3px] sm:mx-[6px]" />
      <div className="crown-band flex h-[26px] items-center gap-[3px] px-[5px] sm:mx-[8px] sm:h-[46px] sm:gap-[8px] mx-[4px]">
        <div className="frieze-diamonds h-full flex-1" />
        <span className="orn-title orn-title-insc text-[10px] sm:text-[17px]">
          <Inscription text={title} />
        </span>
        <div className="frieze-diamonds h-full flex-1" />
      </div>
      <div className="crown-line mx-[4px] sm:mx-[8px]" />
      <div
        className="crown-band mx-[6px] h-[6px] sm:mx-[12px] sm:h-[9px]"
        style={band(0.2, 0.45)}
      />
    </div>
  );
}

export function AntiqueExtraSide({ kind }: { kind: AntiqueExtra }) {
  if (kind === "rustico") {
    return (
      <div className="col">
        <div className="col-post">
          <i className="post-strap" style={{ top: "7%" }} />
          <i className="post-strap" style={{ top: "48%" }} />
          <i className="post-strap" style={{ top: "88%" }} />
        </div>
      </div>
    );
  }
  if (kind === "inciso") {
    return (
      <div className="col">
        <div className="rosette" />
        <div className="col-incisa">
          <div className="col-incisa-orn" />
        </div>
        <div className="rosette" />
      </div>
    );
  }
  if (kind === "scanalato") {
    return (
      <div className="col">
        <div className="col-block h-[7px] w-[100%] sm:h-[11px]" />
        <div className="col-ring h-[4px] w-[88%] sm:h-[6px]" />
        <div className="col-flute-pil" />
        <div className="col-ring h-[4px] w-[88%] sm:h-[6px]" />
        <div className="col-block h-[7px] w-[100%] sm:h-[11px]" />
      </div>
    );
  }
  if (kind === "gotico") {
    return (
      <div className="col">
        <div className="col-block h-[6px] w-[96%] sm:h-[10px]" />
        <div className="col-ring h-[5px] w-[84%] sm:h-[8px]" />
        <div className="col-ring h-[3px] w-[70%] sm:h-[5px]" />
        <div className="col-goth-shaft" />
        <div className="col-ring h-[4px] w-[84%] sm:h-[7px]" />
        <div className="col-block h-[10px] w-[112%] sm:h-[16px]" />
      </div>
    );
  }
  return (
    <div className="col">
      <div className="col-block h-[6px] w-[100%] sm:h-[10px]" />
      <div className="col-baluster" />
      <div className="col-block h-[8px] w-[110%] sm:h-[13px]" />
    </div>
  );
}

export function AntiqueRustBase() {
  return (
    <div className="relative z-[8] flex-none">
      <div className="rust-beam h-[12px] sm:h-[20px]" />
      <div className="flex justify-between px-[4px] sm:px-[10px]">
        <div className="rust-foot" />
        <div className="rust-foot" />
      </div>
    </div>
  );
}
