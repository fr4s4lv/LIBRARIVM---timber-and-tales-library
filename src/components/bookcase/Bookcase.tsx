import {
  forwardRef,
  useLayoutEffect,
  useRef,
  useState,
  useEffect,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { Finish, ShelfStyle, Variant } from "@/lib/bookcase/catalog";
import { finishCssVars } from "@/lib/bookcase/catalog";
import { GothicArcade, traceryKind } from "./GothicTracery";
import { IonicCapital } from "./IonicCapital";
import { DoricCapital } from "./DoricCapital";
import { Inscription } from "./Inscription";
import {
  AntiqueExtraCrown,
  AntiqueExtraSide,
  AntiqueRustBase,
  isAntiqueExtra,
} from "./AntiqueVariants";
import { GrandColumn, GrandCrown, isGrand } from "./GrandOrders";
import { ModernExtraParts, isModernExtra } from "./ModernVariants";
import { isOrnate, OrnateColumn, OrnateCrown } from "./OrnateOrders";
import type { PhotoSet } from "@/lib/bookcase/photo-woods";
import { BaroqueBase, BaroqueColumn, BaroqueCrown } from "./BaroqueOrder";
import {
  pickFormat,
  usableFormats,
  windowShape,
  type WholeFormat,
} from "@/lib/bookcase/photo-whole";
import { PhotoBase, PhotoColumn, PhotoCrown, photoVars } from "./PhotoIonic";

interface Props {
  /** two bookcases side by side (Realistico, wide windows): the books per row of both */
  double?: boolean;
  /** books per row of each bookcase, when double */
  perBay?: number;
  /** with double and no photo of two bays (Ionic): how many bays */
  bays?: number | undefined;
  /** Realistico photographed whole: the two-bay photo may be used (computers: the option) */
  allowDouble?: boolean;
  /** the photographed bookcase stretched a little to fill the window (at most 12% on one side) */
  fit?: boolean;
  style: ShelfStyle;
  variant: Variant;
  finish: Finish;
  title?: string;
  children: ReactNode;
  /** the commands are hidden: a touch on the architrave (or the top edge) brings them back */
  onCrownTap?: (() => void) | undefined;
  /** also the top edge (thin architraves), while the commands are hidden */
  revealStrip?: boolean | undefined;
}

const band = (hl: number, sh: number) => ({ "--hl": hl, "--sh": sh }) as CSSProperties;

function ClassicCrown({ variant, title }: { variant: Variant; title: string }) {
  return (
    <>
      <div className="crown crown-shadow">
        <div className="crown-band h-[5px] sm:h-[8px]" style={band(0.35, 0.15)} />
        <div className="crown-line" />
        <div className="crown-band cornice-edge h-[9px] sm:h-[15px]" style={band(0.15, 0.4)} />
        {/* below the cornice: frieze and architrave, as wide as the capitals (they rest on them) */}
        <div className="arch-block">
          <div className="crown-dentils h-[8px] sm:h-[13px]" />
          <div className="crown-line" />
          <div className="crown-frieze crown-band h-[24px] text-[10px] sm:h-[42px] sm:text-[18px]">
            <Inscription text={title} />
          </div>
          <div className="crown-line" />
          <div className="crown-band h-[4px] sm:h-[6px]" style={band(0.25, 0.2)} />
          <div className="crown-band h-[5px] sm:h-[7px]" style={band(0.2, 0.3)} />
          <div className="crown-band h-[6px] sm:h-[9px]" style={band(0.15, 0.45)} />
        </div>
      </div>
    </>
  );
}

function ClassicColumn({
  texture,
  gilded = false,
  doric = false,
}: {
  texture?: string | undefined;
  gilded?: boolean;
  doric?: boolean;
}) {
  return (
    <div className="col">
      {doric ? (
        <DoricCapital texture={texture} />
      ) : (
        <IonicCapital texture={texture} gilded={gilded} />
      )}
      <div className="col-ring -mt-[2px] h-[4px] w-[84%] sm:h-[6px]" />
      <div className={doric ? "col-classic-shaft col-doric-shaft" : "col-classic-shaft"} />
      <div className="col-ring h-[5px] w-[86%] sm:h-[8px]" />
      <div className="col-block h-[3px] w-[78%] sm:h-[4px]" />
      <div className="col-ring h-[7px] w-full sm:h-[11px]" />
      <div className="col-block h-[9px] w-[114%] sm:h-[13px]" />
    </div>
  );
}

function AntiqueCrown({ variant, title }: { variant: Variant; title: string }) {
  return (
    <>
      <div className="crown crown-shadow">
        <div className="crown-band h-[6px] sm:h-[10px]" style={band(0.35, 0.15)} />
        <div className="crown-line" />
        <div className="crown-band h-[10px] sm:h-[16px]" style={band(0.15, 0.45)} />
        <div className="egg-dart mx-[3px] h-[10px] sm:mx-[6px] sm:h-[16px]" />
        <div className="crown-line mx-[3px] sm:mx-[6px]" />
        {variant.id === "biblioteca" ? (
          <div className="frieze-rosettes mx-[5px] h-[22px] sm:mx-[10px] sm:h-[38px]" />
        ) : (
          <div className="crown-frieze crown-band mx-[5px] h-[22px] text-[10px] sm:mx-[10px] sm:h-[38px] sm:text-[17px]">
            <Inscription text={title} />
          </div>
        )}
        <div className="crown-line mx-[5px] sm:mx-[10px]" />
        <div
          className="crown-band mx-[6px] h-[6px] sm:mx-[12px] sm:h-[9px]"
          style={band(0.2, 0.45)}
        />
      </div>
    </>
  );
}

function AntiqueSide({ variant }: { variant: Variant }) {
  if (variant.id === "tortile") {
    return (
      <div className="col">
        <div className="finial -mt-[2px]" />
        <div className="col-ring h-[5px] w-[90%] sm:h-[8px]" />
        <div className="col-twist" />
        <div className="col-ring h-[5px] w-[90%] sm:h-[8px]" />
        <div className="finial" />
      </div>
    );
  }
  return (
    <div className="col">
      <div className="rosette" />
      <div className="col-pilaster" />
      <div className="rosette" />
    </div>
  );
}

function AntiqueBase() {
  return (
    <div className="relative z-[8] flex-none">
      <div className="crown-line" />
      <div className="crown-band h-[10px] sm:h-[16px]" style={band(0.25, 0.35)} />
      <div className="egg-dart h-[6px] sm:h-[9px]" />
      <div className="crown-band h-[8px] sm:h-[12px]" style={band(0.1, 0.55)} />
      <div className="flex justify-between px-[6px] sm:px-[12px]">
        <div className="bun-foot" />
        <div className="bun-foot" />
      </div>
    </div>
  );
}

/** the variants drawn as classical orders (once the "Classico" style) */
const CLASSICAL = new Set([
  "ionico",
  "dorico",
  "ionico-dorato",
  "corinzio",
  "barocco",
  "rinascimentale",
  "dorato",
  "impero",
  "liberty",
]);

function ClassicBase() {
  return (
    <div className="relative z-[8] flex-none">
      <div className="crown-line" />
      <div className="col-block h-[10px] sm:h-[16px]" />
      <div className="crown-band h-[6px] sm:h-[9px]" style={band(0.12, 0.6)} />
    </div>
  );
}

/** The photographed models scaled to the room they have: as wide as the screen, unless cornice and
 *  base would take more than 40% of the height (landscape, computers): then narrower, centred.
 *  Measured here rather than in CSS (container units were not applied by Safari on the iPad). */
function usePhotoFit(photo: Finish["photo"], joinedWidth?: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number }>();
  const fitWidth = joinedWidth ?? photo?.fitWidth;
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!fitWidth || !el || !box) return;
    // width: the whole row; height: the bookcase itself (it takes the room left by the toolbar)
    const measure = () => setSize({ w: box.clientWidth, h: el.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fitWidth]);
  if (!photo || !fitWidth || !size || !size.w) return { ref, u: undefined, width: 0, wide: false };
  const g = photo.geometry;
  const frame = g[0] + g[5];
  const u = Math.min(size.w / fitWidth, (0.4 * size.h) / frame);
  // Ionic and Corinthian take the whole row: the frame keeps the scale set by the height, the
  // plain middle of cornice, base and back widens (see photo-bands); capitals and columns stay
  const natural = Math.floor(u * fitWidth);
  if (!joinedWidth && photo.wide && size.w > natural + 1)
    return { ref, u, width: Math.floor(size.w), wide: true };
  return { ref, u, width: natural, wide: false };
}

function useWindowShape() {
  const [shape, setShape] = useState(windowShape);
  useEffect(() => {
    // on iPhone and iPad the window's size can arrive late after a rotation: looked at again shortly after
    let late = 0;
    const on = () => {
      setShape(windowShape());
      window.clearTimeout(late);
      late = window.setTimeout(() => setShape(windowShape()), 350);
    };
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    return () => {
      window.clearTimeout(late);
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
    };
  }, []);
  return shape;
}

/** A bookcase photographed whole: the format that fills the room best, scaled as a whole; the
 *  interior scrolls behind the frame (see photo-whole). */
const WholeBookcase = forwardRef<
  HTMLDivElement,
  {
    formats: WholeFormat[];
    finish: Finish;
    variant: Variant;
    allowDouble: boolean;
    fit?: boolean | undefined;
    perBay?: number | undefined;
    onCrownTap?: (() => void) | undefined;
    children?: ReactNode;
  }
>(function WholeBookcase(
  { formats, finish, variant, allowDouble, fit, perBay, onCrownTap, children },
  interiorRef,
) {
  const ref = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<{ w: number; h: number }>();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setRoom({ w: el.clientWidth, h: el.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // always the same elements (the library watches the interior): before the room is measured,
  // the first format at size zero
  const f =
    (room && room.w && room.h ? pickFormat(formats, room.w, room.h, allowDouble) : undefined) ??
    formats[0]!;
  const b1 = f.bays[0]!;
  const b2 = f.bays[1];
  // A window wider than the photo, with a format that has the pieces of one bay: the bookcase is
  // built as wide as the window, as many bays as fit (each a little wider or narrower than in the
  // photo), the photo's columns between them and its two ends at the sides.
  const span = (() => {
    if (!room || !room.w || !room.h || !f.bay || !b2) return undefined;
    if (room.w / room.h <= (f.W / f.H) * 1.02) return undefined;
    const u = room.h / f.H;
    const endL = f.x0;
    const endR = f.W - f.x1;
    const bay = b1[1] - b1[0];
    const col = b2[0] - b1[1];
    const avail = room.w / u - endL - endR;
    // two or three bays (four only on very wide windows): on a short window, such as a phone held
    // sideways, the bays get wider rather than more
    const stretchOf = (k: number) => (avail - (k - 1) * col) / (k * bay);
    let n = Math.min(3, Math.max(2, Math.round((avail + col) / (bay + col))));
    if (stretchOf(n) > 2) n += 1;
    if (stretchOf(n) < 0.82 && n > 2) n -= 1;
    return { u, n, s: stretchOf(n), endL, endR, bay, col, inner: avail };
  })();
  const u = span ? span.u : room && room.w && room.h ? Math.min(room.w / f.W, room.h / f.H) : 0;
  // the free side stretched up to 12%, the books with it (the page lays them out unstretched):
  // the height always, so that the bookcase stands on the bottom of the screen; the width when
  // fitted to the screen
  const stretch =
    !span && u > 0 && room
      ? ([
          fit ? Math.min(1.12, room.w / (f.W * u)) : 1,
          Math.min(1.12, room.h / (f.H * u)),
        ] as const)
      : undefined;
  const nBays = span ? span.n : f.bays.length;
  const bayW = span ? span.bay * span.s : b1[1] - b1[0];
  const gapW = span ? span.col : b2 ? b2[0] - b1[1] : 0;
  // the shelves: equally spaced, as many as give the chosen books a compartment of their size
  // (the covers as wide as the bay allows, a little room above them)
  const inW = (span ? span.inner : f.x1 - f.x0) * u;
  const pad = inW >= 600 ? 56 : 28;
  const gap = inW >= 600 ? 22 : 14;
  const per = Math.max(1, perBay ?? 3);
  const bayPx = bayW * u - (nBays > 1 ? pad / 2 : pad);
  const coverH = (Math.max(20, bayPx - gap * (per - 1)) / per) * 1.5;
  const want = coverH / 0.84 + f.stand * u;
  const hPx = f.h * u;
  // at least two shelves: with few, large books the covers stop at the compartment's height
  let n = u > 0 ? Math.max(2, Math.round(hPx / want)) : 2;
  if (n > 2 && hPx / n < want * 0.8) n -= 1;
  const p = f.h / n;
  const bayImgs = span && f.bay ? f.bay : undefined;
  const vars = {
    ...(finishCssVars(finish) as CSSProperties),
    ...(u > 0 && {
      "--u": `${u}px`,
      "--pb-alto": `url(${bayImgs?.top ?? f.top_})`,
      "--pb-back": `url(${bayImgs?.back ?? f.back})`,
      "--pb-shelf": `url(${bayImgs?.shelf ?? f.shelf})`,
      "--pb-backh": f.backH,
      "--pb-sh": f.sh,
      "--pb-stand": f.stand,
      "--pb-h": f.h,
      "--pb-p": p,
      "--pb-s0": p,
      "--pb-th": f.stand,
      "--pb-w": bayW,
      "--pb-gap": nBays > 1 ? gapW : 0,
      "--pb-bay": `${bayW * u}px`,
    }),
  } as CSSProperties;
  // with more bays, the books shared out among them, a column in between each two
  const sel = ".bookcase[data-whole][data-bands]";
  let css = "";
  if (nBays > 1 && perBay) {
    const col = `repeat(${perBay}, minmax(0, ${bayW}fr))`;
    const between = `calc(${gapW} * var(--u) + 2 * var(--row-pad, 14px) - 2 * var(--book-gap, 14px))`;
    css += `\n${sel} .bc-books { grid-template-columns: ${Array.from({ length: nBays }, () => col).join(` ${between} `)}; }`;
    for (let k = 1; k < nBays; k++)
      css += `\n${sel} .bc-books > :nth-child(${k * perBay + 1}) { grid-column-start: ${k * (perBay + 1) + 1}; }`;
  }
  const frame = (left: number, width: number, from: number, sx = 1) => (
    <div
      key={left}
      className="bc-whole-frame"
      aria-hidden
      style={{
        left: left * u,
        width: width * u,
        right: "auto",
        top: f.top * u - 1,
        bottom: "auto",
        height: ((f.base ?? f.H) - f.top) * u + 2,
        backgroundImage: `url(${f.frame})`,
        backgroundSize: `${f.W * u * sx}px ${f.H * u}px`,
        backgroundPosition: `${-from * u * sx}px ${-f.top * u + 1}px`,
      }}
    />
  );
  const width = span ? room!.w : f.W * u;
  // built bay by bay: interior, back and shelves drawn once for each bay, exactly where it is
  if (span && bayImgs && u > 0) {
    const xs = Array.from({ length: span.n }, (_, i) => `${i * (bayW + span.col) * u}px`);
    const each = (v: string) => xs.map(() => v).join(", ");
    const bw = `${bayW * u}px`;
    css += `\n${sel}[data-span] .bc-interior {
  background-image: ${each(`url(${bayImgs.top})`)}, ${each(`url(${bayImgs.back})`)};
  background-repeat: ${each("no-repeat")}, ${each("repeat-y")};
  background-size: ${each(`${bw} auto`)}, ${each(`${bw} ${f.backH * u}px`)};
  background-position: ${xs.map((x) => `${x} 0`).join(", ")}, ${xs.map((x) => `${x} 0`).join(", ")};
  background-attachment: ${each("local")}, ${each("local")};
}
${sel}[data-span] .bc-row::after {
  background: none;
  background-image: ${each(`url(${bayImgs.shelf})`)};
  background-repeat: ${each("no-repeat")};
  background-size: ${each(`${bw} 100%`)};
  background-position: ${xs.map((x) => `${x} 0`).join(", ")};
}`;
  }
  return (
    <div
      ref={ref}
      className="bookcase bc-photo"
      data-style="fotorealistico"
      data-variant={variant.id}
      data-tone={finish.tone}
      data-bands
      data-whole
      data-span={span ? "" : undefined}
      data-bays={nBays}
      style={vars}
    >
      {u > 0 && css ? <style>{css}</style> : null}
      <div
        className="bc-whole"
        style={{
          width,
          height: f.H * u,
          ...(stretch && {
            transform: `scale(${stretch[0]}, ${stretch[1]})`,
            transformOrigin: "50% 100%",
          }),
        }}
      >
        <div
          className="bc-whole-in"
          style={{
            left: (span ? span.endL : f.x0) * u,
            top: f.top * u,
            width: inW,
            height: (f.deck - f.top) * u,
          }}
        >
          <div ref={interiorRef} className="bc-interior absolute inset-0">
            {children}
          </div>
        </div>
        {span && f.bay ? (
          <>
            {/* between cornice and plinth: the ends, the bays and the columns of the photo */}
            {frame(0, span.endL, 0)}
            {Array.from({ length: span.n }, (_, i) => {
              const x = span.endL + i * (bayW + span.col);
              return [
                frame(x, bayW, f.x0, span.s),
                i < span.n - 1 ? frame(x + bayW, span.col, f.x0 + b1[1]) : null,
              ];
            })}
            {frame(span.endL + span.inner, span.endR, f.x1)}
            {/* cornice and plinth: one piece across, the photo's ends at the sides */}
            {(
              [
                ["cornice", 0, f.top],
                ["plinth", f.base ?? f.deck, f.H],
              ] as const
            ).map(([part, y0, y1]) => (
              <div
                key={part}
                className="bc-whole-band"
                aria-hidden
                style={{
                  top: y0 * u,
                  height: (y1 - y0) * u,
                  ["--band" as string]: `url(${f.bay![part]})`,
                  ["--frame" as string]: `url(${f.frame})`,
                  ["--bw" as string]: `${(f.band ?? 300) * 2 * u}px`,
                  ["--end-l" as string]: `${(f.x0 + 40) * u}px`,
                  ["--end-r" as string]: `${(f.W - f.x1 + 40) * u}px`,
                  ["--fw" as string]: `${f.W * u}px`,
                  ["--fh" as string]: `${f.H * u}px`,
                  ["--fy" as string]: `${-y0 * u}px`,
                }}
              >
                <i className="l" />
                <i className="m" />
                <i className="r" />
              </div>
            ))}
          </>
        ) : (
          <div
            className="bc-whole-frame"
            aria-hidden
            style={{ backgroundImage: `url(${f.frame})` }}
          />
        )}
        {f.frieze && u > 0 ? (
          <div
            className="bc-whole-title"
            aria-hidden
            style={{
              top: f.frieze[0] * u,
              height: (f.frieze[1] - f.frieze[0]) * u,
              fontSize: (f.frieze[1] - f.frieze[0]) * u * 0.6,
              ...(span ? { left: 0, right: 0 } : { left: f.x0 * u, width: (f.x1 - f.x0) * u }),
            }}
          >
            LIBRARIVM
          </div>
        ) : null}
        {onCrownTap ? (
          <button
            type="button"
            className="bc-whole-crown"
            style={{ height: f.top * u }}
            onClick={onCrownTap}
            aria-label="LIBRARIVM"
          />
        ) : null}
      </div>
    </div>
  );
});

/** the books of a bookcase of n bays (Ionic): perBay in each, a middle column between each two */
function baysGrid(n: number, colW: number, perBay: number) {
  const col = `repeat(${perBay}, minmax(0, 1fr))`;
  const between = `calc(${colW} * var(--u) + 2 * var(--row-pad, 14px) - 2 * var(--book-gap, 14px))`;
  let css = `.bookcase[data-bays-n] .bc-books { grid-template-columns: ${Array.from({ length: n }, () => col).join(` ${between} `)}; }`;
  for (let k = 1; k < n; k++)
    css += `\n.bookcase[data-bays-n] .bc-books > :nth-child(${k * perBay + 1}) { grid-column-start: ${k * (perBay + 1) + 1}; }`;
  return css;
}

/** the books of a joined bookcase: half in each bay, the middle column in between */
function twinGrid(p: PhotoSet, tw: NonNullable<PhotoSet["twin"]>, perBay: number) {
  const g = p.geometry;
  const left = tw.cx - (g[4] + g[2]);
  const right = tw.w - (p.right?.ci ?? g[4]) - (p.right?.cw ?? g[2]) - (tw.cx + tw.cw);
  const col = (w: number) => `repeat(${perBay}, minmax(0, ${Math.max(1, w)}fr))`;
  return `.bookcase[data-double] .bc-books { grid-template-columns: ${col(left)} calc(${tw.cw} * var(--u) + 2 * var(--row-pad, 14px) - 2 * var(--book-gap, 14px)) ${col(right)}; }
.bookcase[data-double] .bc-books > :nth-child(${perBay + 1}) { grid-column-start: ${perBay + 2}; }`;
}

export const Bookcase = forwardRef<HTMLDivElement, Props>(function Bookcase(
  {
    style,
    variant,
    finish,
    title = "LIBRARIVM",
    children,
    onCrownTap,
    revealStrip,
    double,
    perBay,
    allowDouble = true,
    fit: fitScreen,
    bays: baysN,
  },
  interiorRef,
) {
  const tw = double && style === "fotorealistico" ? finish.photo?.twin : undefined;
  // no photo of two bays, but the middle pieces (Ionic): as many bays as asked, the bookcase as
  // wide as before, a middle column (with its capital in the cornice) between each two
  const mid =
    double && !tw && style === "fotorealistico" && (baysN ?? 0) > 1 ? finish.photo?.mid : undefined;
  const nMid = mid ? baysN! : 0;
  const twin = !!tw;
  const fit = usePhotoFit(style === "fotorealistico" ? finish.photo : undefined, tw?.w);
  // a model photographed only with two bays is used whole only where two bays fit (a landscape
  // window that allows them); elsewhere it keeps the pieces
  // a format for phones held upright (9:16) only there: elsewhere it would stand narrow in the
  // middle, and the pieces (or another format) fill better
  const shape = useWindowShape();
  // a bookcase that can be built bay by bay always fills a wide window (as many bays as fit)
  const fill = allowDouble || !!finish.photo?.whole?.some((f) => f.bay);
  const whole = usableFormats(finish.photo?.whole, shape, fill);
  if (style === "fotorealistico" && whole.length) {
    return (
      <WholeBookcase
        ref={interiorRef}
        formats={whole}
        finish={finish}
        variant={variant}
        allowDouble={fill}
        // Corinzio 2 is photographed a little narrower than an iPad: always fitted to the screen
        fit={fitScreen || variant.id === "corinzio2-foto"}
        perBay={perBay}
        onCrownTap={onCrownTap}
      >
        {children}
      </WholeBookcase>
    );
  }
  const vars = {
    ...(finishCssVars(finish) as CSSProperties),
    ...(style === "fotorealistico" ? photoVars(finish.photo) : {}),
    ...(fit.u !== undefined && { "--u": `${fit.u}px`, width: `${fit.width}px` }),
    ...(tw && {
      "--ph-crown": `url(${tw.crown})`,
      "--ph-base": `url(${tw.base})`,
      "--ph-column-c": `url(${tw.column})`,
      "--ph-mx": tw.cx,
      "--ph-mw": tw.cw,
      "--ph-mh": tw.ch,
    }),
  } as CSSProperties;
  const gilt = variant.gilt ? "true" : "false";

  let crown: ReactNode = null;
  let left: ReactNode = null;
  let right: ReactNode = null;
  let base: ReactNode = null;

  // "classico" is part of "antico" now: the classical orders are drawn by their variant
  const classical = (style === "antico" || style === "classico") && CLASSICAL.has(variant.id);
  if (style === "fotorealistico") {
    crown = (
      <PhotoCrown
        title={title}
        ink={finish.photo?.ink}
        plain={!!finish.photo && !finish.photo.geometry[9]}
      />
    );
    left = <PhotoColumn side="left" />;
    right = <PhotoColumn side="right" />;
    base = <PhotoBase />;
  } else if (classical && variant.id === "barocco") {
    crown = <BaroqueCrown title={title} texture={finish.texV} />;
    left = <BaroqueColumn texture={finish.texV} />;
    right = <BaroqueColumn texture={finish.texV} />;
    base = <BaroqueBase texture={finish.texV} />;
  } else if (classical && isGrand(variant.id)) {
    crown = <GrandCrown kind={variant.id} title={title} texture={finish.texV} />;
    left = <GrandColumn kind={variant.id} texture={finish.texV} />;
    right = <GrandColumn kind={variant.id} texture={finish.texV} />;
    base = <ClassicBase />;
  } else if (classical && isOrnate(variant.id)) {
    crown = <OrnateCrown kind={variant.id} title={title} />;
    left = <OrnateColumn kind={variant.id} texture={finish.texV} />;
    right = <OrnateColumn kind={variant.id} texture={finish.texV} />;
    base = <ClassicBase />;
  } else if (classical) {
    crown = <ClassicCrown variant={variant} title={title} />;
    left = (
      <ClassicColumn
        texture={finish.texV}
        gilded={variant.id === "ionico-dorato"}
        doric={variant.id === "dorico"}
      />
    );
    right = (
      <ClassicColumn
        texture={finish.texV}
        gilded={variant.id === "ionico-dorato"}
        doric={variant.id === "dorico"}
      />
    );
    base = <ClassicBase />;
  } else if (style === "antico" && isAntiqueExtra(variant.id)) {
    crown = <AntiqueExtraCrown kind={variant.id} title={title} />;
    left = <AntiqueExtraSide kind={variant.id} />;
    right = <AntiqueExtraSide kind={variant.id} />;
    base =
      variant.id === "rustico" ? (
        <AntiqueRustBase />
      ) : variant.id === "scanalato" || variant.id === "gotico" ? (
        <ClassicBase />
      ) : (
        <AntiqueBase />
      );
  } else if (style === "moderno" && isModernExtra(variant.id)) {
    const parts = ModernExtraParts({ kind: variant.id });
    crown = parts.crown;
    left = parts.left;
    right = parts.right;
    base = parts.base;
  } else if (style === "antico") {
    crown = <AntiqueCrown variant={variant} title={title} />;
    left = <AntiqueSide variant={variant} />;
    right = <AntiqueSide variant={variant} />;
    base = <AntiqueBase />;
  } else if (variant.id === "cornice") {
    crown = <div className="mod-frame crown crown-shadow h-[14px] sm:h-[22px]" />;
    left = <div className="mod-frame relative z-[6] w-[12px] flex-none sm:w-[20px]" />;
    right = <div className="mod-frame relative z-[6] w-[12px] flex-none sm:w-[20px]" />;
    base = <div className="mod-frame relative z-[8] h-[18px] flex-none sm:h-[28px]" />;
  } else if (variant.id === "minimal") {
    crown = <div className="mod-frame crown h-[6px]" />;
    left = <div className="mod-frame relative z-[6] w-[5px] flex-none sm:w-[8px]" />;
    right = <div className="mod-frame relative z-[6] w-[5px] flex-none sm:w-[8px]" />;
    base = <div className="mod-frame relative z-[8] h-[8px] flex-none" />;
  }

  return (
    <div
      ref={fit.ref}
      className={`bookcase${
        style === "fotorealistico"
          ? " bc-photo"
          : classical && !isGrand(variant.id) && !isOrnate(variant.id)
            ? " bc-ionic"
            : ""
      }`}
      data-style={style}
      data-variant={variant.id}
      data-tone={finish.tone}
      data-gilt={gilt}
      data-fit={finish.photo?.fitWidth !== undefined || undefined}
      data-double={twin || undefined}
      data-bays-n={nMid || undefined}
      data-wide={(style === "fotorealistico" && fit.wide) || undefined}
      data-wide-crown={
        (style === "fotorealistico" && fit.wide && !!finish.photo?.wide?.crown) || undefined
      }
      data-bands={(style === "fotorealistico" && !!finish.photo?.bands) || undefined}
      data-skip-first={
        (style === "fotorealistico" &&
          !!finish.photo?.bands &&
          finish.photo.bands.shelfTop <
            (finish.photo.bands.period - finish.photo.bands.thick) * 0.85) ||
        undefined
      }
      data-spiral={(style === "fotorealistico" && !!finish.photo?.spiral) || undefined}
      style={vars}
    >
      {tw && perBay && finish.photo ? <style>{twinGrid(finish.photo, tw, perBay)}</style> : null}
      {mid && perBay ? <style>{baysGrid(nMid, mid.colW, perBay)}</style> : null}
      {onCrownTap ? (
        <>
          <div style={{ display: "contents" }} onClick={onCrownTap}>
            {crown}
          </div>
          {/* also where the architrave is thin (modern styles): the top edge of the bookcase */}
          {revealStrip ? (
            <button
              type="button"
              className="bc-reveal"
              onClick={onCrownTap}
              aria-label="LIBRARIVM"
            />
          ) : null}
        </>
      ) : (
        crown
      )}
      <div className="bc-body">
        {left}
        <div className="bc-back relative min-w-0 flex-1">
          <div ref={interiorRef} className="bc-interior absolute inset-0">
            {children}
          </div>
          <div className="bc-interior-shadow" />
          {mid
            ? Array.from({ length: nMid - 1 }, (_, i) => (
                <div
                  key={i}
                  className="ph-mid-n"
                  aria-hidden
                  style={
                    {
                      "--mid-column": `url(${mid.column})`,
                      "--mid-capital": `url(${mid.capital})`,
                      "--mid-w": mid.colW,
                      "--mid-cw": mid.capW,
                      "--mid-ch": mid.capH,
                      "--mid-h": mid.colH,
                      left: `calc((100% - ${(nMid - 1) * mid.colW} * var(--u)) * ${(i + 1) / nMid} + ${i * mid.colW} * var(--u))`,
                    } as CSSProperties
                  }
                >
                  <div className="ph-mid-n-cap" />
                  <div className="ph-mid-n-shaft" />
                  <div className="ph-mid-n-foot" />
                </div>
              ))
            : null}
          {twin ? (
            <div className="ph-col-mid" aria-hidden>
              <div className="ph-mid-shaft" />
              <div className="ph-mid-foot" />
            </div>
          ) : null}
          {style === "antico" && variant.id === "gotico" ? (
            <GothicArcade kind={traceryKind()} />
          ) : null}
        </div>
        {right}
      </div>
      {base}
    </div>
  );
});
