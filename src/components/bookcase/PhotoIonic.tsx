// "Fotorealistico": the bookcase is made of pieces cut from a photograph of a carved Ionic
// bookcase, one photograph per wood. The cornice (with the capitals) widens by stretching its
// middle, the fluted shafts grow in height, the base widens like the cornice; back and shelves
// are the photo's own wood. The measures come from each photo (see photo-woods).
import type { CSSProperties } from "react";
import type { PhotoSet } from "@/lib/bookcase/photo-woods";
import { Inscription } from "./Inscription";

export const isPhotoIonic = (id: string) => id === "ionico-foto";

/** the pictures and the measures of one photo, for the CSS of the whole bookcase */
export function photoVars(p: PhotoSet | undefined): CSSProperties {
  if (!p) return {};
  const [ch, cs, cw, cb, ci, bh, bi, sh, ft, fh] = p.geometry;
  return {
    "--ph-crown": `url(${p.crown})`,
    "--ph-column": `url(${p.column})`,
    "--ph-column-r": `url(${p.columnRight})`,
    "--ph-base": `url(${p.base})`,
    "--ph-back": `url(${p.back})`,
    "--ph-shelf": `url(${p.shelf})`,
    "--ph-ch": ch,
    "--ph-cs": cs,
    "--ph-cw": cw,
    "--ph-cb": cb,
    "--ph-ci": ci,
    "--ph-bh": bh,
    "--ph-bi": bi,
    "--ph-sh": sh,
    "--ph-ft": ft,
    "--ph-fh": fh,
    ...(p.right && {
      "--ph-cs-r": p.right.cs,
      "--ph-cw-r": p.right.cw,
      "--ph-ci-r": p.right.ci,
      "--ph-bi-r": p.right.bi,
      "--ph-bs-r": p.right.bs,
    }),
    ...(p.baseSlice !== undefined && { "--ph-bs": p.baseSlice }),
    ...(p.fitWidth !== undefined && { "--ph-w": p.fitWidth }),
    ...(p.shaft && { "--ph-shaft": p.shaft }),
    ...(p.bands && {
      "--pb-top": `url(${p.bands.top})`,
      "--pb-mid": `url(${p.bands.mid})`,
      "--pb-h": p.bands.topH,
      "--pb-p": p.bands.period,
      "--pb-s0": p.bands.shelfTop,
      "--pb-th": p.bands.thick,
      "--pb-w": p.bands.w,
    }),
    ...(p.wide?.midM && {
      "--pw-tl": `url(${p.wide.topL})`,
      "--pw-tr": `url(${p.wide.topR})`,
      "--pw-tm": `url(${p.wide.topM})`,
      "--pw-ml": `url(${p.wide.midL})`,
      "--pw-mr": `url(${p.wide.midR})`,
      "--pw-mm": `url(${p.wide.midM})`,
      "--pw-side": p.wide.side,
      "--pw-tile": p.wide.tile,
    }),
    ...(p.wide?.crown && {
      "--pw-crown": `url(${p.wide.crown.src})`,
      "--pw-cs-r": p.wide.crown.right,
    }),
    ...(p.spiral && {
      "--ph-tile": `url(${p.spiral.tile})`,
      "--ph-tile-r": `url(${p.spiral.tileRight})`,
      "--ph-tp": p.spiral.period,
      "--ph-colh": p.spiral.height,
    }),
  } as CSSProperties;
}

export function PhotoCrown({
  title,
  ink,
  plain,
}: {
  title: string;
  ink?: "dark" | "light" | undefined;
  /** a frieze already carved with its own ornament: no inscription */
  plain?: boolean;
}) {
  return (
    <div className="ph-crown crown" data-ink={ink}>
      {!plain && (
        <div className="ph-title crown-frieze">
          <Inscription text={title} />
        </div>
      )}
    </div>
  );
}

export function PhotoColumn({ side }: { side: "left" | "right" }) {
  return <div className={`ph-col ph-col-${side}`} />;
}

export function PhotoBase() {
  return <div className="ph-base" />;
}
