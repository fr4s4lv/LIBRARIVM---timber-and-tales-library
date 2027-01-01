// The woods of the "Fotorealistico" style: one photograph of the same Ionic bookcase per wood,
// cut into cornice, column, base, back panel and shelf (see PhotoIonic), plus a square sample of
// the back panel for the previews. The measures are the photo's pixels.
import type { Finish } from "./catalog";
import { redoneIonic } from "./photo-models";
import type { WholeFormat } from "./photo-whole";

const files = import.meta.glob("../../assets/photo-woods/*.webp", {
  eager: true,
  import: "default",
}) as Record<string, string>;
const pic = (id: string, part: string) =>
  files[`../../assets/photo-woods/${id}-${part}.webp`] ?? "";

export interface PhotoSet {
  crown: string;
  column: string;
  /** the right column, already mirrored (a mirrored element with a border image sometimes is not drawn by Safari) */
  columnRight: string;
  base: string;
  back: string;
  shelf: string;
  /** crown height, crown end width (kept whole), column width, column foot (kept whole),
   *  column inset from the crown edge, base height, base inset, shelf thickness,
   *  top and height of the smooth frieze where LIBRARIVM is engraved */
  geometry: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  ink: "dark" | "light";
  /** measures of the right side, when the photo is not mirrored (otherwise as the left) */
  right?: { cs: number; cw: number; ci: number; bi: number; bs: number };
  /** width kept whole at the ends of the base (photo pixels; 150 when absent) */
  baseSlice?: number;
  /** width of the whole bookcase in the photo: scale it to the screen width instead of a fixed size */
  fitWidth?: number;
  /** the two bays joined (computers, wide windows): cornice and base, middle column, measures */
  twin?:
    | { crown: string; base: string; column: string; w: number; cx: number; cw: number; ch: number }
    | undefined;
  /** more bays side by side (Ionic): a middle column (shaft and foot, both sides clean) and its
   *  capital, set into the cornice (widths and heights in photo pixels) */
  mid?:
    | { column: string; capital: string; capW: number; capH: number; colW: number; colH: number }
    | undefined;
  /** photographed whole, in the format of each screen: see photo-whole */
  whole?: WholeFormat[] | undefined;
  /** widened to the whole row (Ionic, Corinthian): the interior bands split in sides and a
   *  middle tile (see photo-bands); a cornice whose plain middle is one dentil, repeated */
  wide?:
    | {
        side?: number;
        tile?: number;
        topL?: string;
        topR?: string;
        topM?: string;
        midL?: string;
        midR?: string;
        midM?: string;
        crown?: { src: string; right: number };
      }
    | undefined;
  /** the inside of the photo (back, shelves, brackets) in bands: see photo-bands */
  bands?:
    | {
        top: string;
        mid: string;
        topH: number;
        period: number;
        shelfTop: number;
        thick: number;
        w: number;
      }
    | undefined;
  /** twisted shafts: one turn of the spiral, repeated upwards above the column piece (anchored at
   *  the foot, so the turns join exactly and nothing is stretched) */
  spiral?: { tile: string; tileRight: string; period: number; height: number } | undefined;
  /** the middle of the column: stretched, or repeated (carved panels) */
  shaft?: "stretch" | "round";
}

const LIST: {
  id: string;
  label: string;
  color: string;
  tone: "dark" | "light";
  g: PhotoSet["geometry"];
  /** colour of the engraved LIBRARIVM: dark letters on a light frieze, light ones on a dark one */
  ink: "dark" | "light";
}[] = [
  {
    id: "noce-nazionale",
    label: "Noce nazionale",
    color: "#673f28",
    tone: "dark",
    g: [140, 197, 154, 52, 27, 135, 8, 25, 68, 28],
    ink: "light",
  },
  {
    id: "noce-americano",
    label: "Noce americano",
    color: "#533221",
    tone: "dark",
    g: [139, 198, 156, 52, 26, 137, 8, 24, 67, 28],
    ink: "light",
  },
  {
    id: "radica-noce",
    label: "Radica di noce",
    color: "#603318",
    tone: "dark",
    g: [138, 188, 144, 52, 28, 141, 7, 25, 72, 33],
    ink: "light",
  },
  {
    id: "ciliegio-europeo",
    label: "Ciliegio europeo",
    color: "#763416",
    tone: "dark",
    g: [141, 197, 155, 53, 26, 135, 8, 24, 66, 35],
    ink: "light",
  },
  {
    id: "ciliegio-americano",
    label: "Ciliegio americano",
    color: "#813917",
    tone: "dark",
    g: [140, 195, 150, 52, 29, 135, 9, 25, 69, 28],
    ink: "light",
  },
  {
    id: "castagno-toscano",
    label: "Castagno toscano",
    color: "#79401d",
    tone: "dark",
    g: [137, 199, 153, 52, 30, 135, 11, 22, 67, 34],
    ink: "light",
  },
  {
    id: "rovere-slavonia",
    label: "Rovere di Slavonia",
    color: "#a06b3f",
    tone: "dark",
    g: [139, 193, 148, 52, 29, 142, 9, 24, 86, 29],
    ink: "dark",
  },
  {
    id: "rovere-sbiancato",
    label: "Rovere sbiancato",
    color: "#bba38b",
    tone: "light",
    g: [158, 192, 149, 52, 27, 146, 3, 29, 83, 40],
    ink: "dark",
  },
  {
    id: "rovere-affumicato",
    label: "Rovere affumicato",
    color: "#453427",
    tone: "dark",
    g: [140, 197, 153, 52, 28, 139, 9, 25, 69, 28],
    ink: "light",
  },
  {
    id: "faggio-evaporato",
    label: "Faggio evaporato",
    color: "#b56d3b",
    tone: "dark",
    g: [147, 197, 149, 52, 32, 147, 8, 24, 82, 34],
    ink: "dark",
  },
  {
    id: "frassino-olivato",
    label: "Frassino olivato",
    color: "#b6753d",
    tone: "dark",
    g: [155, 194, 146, 54, 32, 144, 11, 24, 86, 35],
    ink: "dark",
  },
  {
    id: "betulla-fiammata",
    label: "Betulla fiammata",
    color: "#d69c60",
    tone: "light",
    g: [142, 197, 152, 52, 29, 146, 6, 22, 75, 27],
    ink: "dark",
  },
  {
    id: "pino-cembro",
    label: "Pino cembro",
    color: "#c88549",
    tone: "dark",
    g: [142, 196, 151, 52, 29, 146, 8, 32, 67, 28],
    ink: "dark",
  },
  {
    id: "ulivo-toscano",
    label: "Ulivo toscano",
    color: "#b06428",
    tone: "dark",
    g: [148, 191, 146, 52, 29, 144, 9, 22, 80, 36],
    ink: "light",
  },
  {
    id: "doussie",
    label: "Doussié",
    color: "#9f4d1d",
    tone: "dark",
    g: [142, 195, 149, 52, 30, 150, 10, 24, 79, 35],
    ink: "light",
  },
  {
    id: "mogano-honduras",
    label: "Mogano Honduras",
    color: "#4c170c",
    tone: "dark",
    g: [144, 195, 150, 55, 29, 146, 7, 24, 73, 35],
    ink: "light",
  },
  {
    id: "mogano-rosso",
    label: "Mogano rosso",
    color: "#541d13",
    tone: "dark",
    g: [143, 197, 151, 52, 30, 139, 11, 26, 70, 29],
    ink: "light",
  },
  {
    id: "palissandro-santos",
    label: "Palissandro Santos",
    color: "#562b19",
    tone: "dark",
    g: [140, 199, 154, 52, 29, 134, 13, 24, 67, 29],
    ink: "light",
  },
  {
    id: "wenge",
    label: "Wengé",
    color: "#2c221c",
    tone: "dark",
    g: [138, 192, 151, 52, 25, 135, 5, 25, 67, 29],
    ink: "light",
  },
  {
    id: "wenge-satinato",
    label: "Wengé satinato",
    color: "#452d24",
    tone: "dark",
    g: [140, 196, 151, 52, 29, 147, 10, 24, 73, 29],
    ink: "light",
  },
  {
    id: "ebano-macassar",
    label: "Ebano Macassar",
    color: "#33231b",
    tone: "dark",
    g: [140, 199, 152, 52, 31, 140, 10, 25, 65, 31],
    ink: "light",
  },
];

/** the woods as first photographed ("Ionico semplice") */
/** the middle column of each wood: capital width and height, column width and height (photo pixels) */
const MID: Record<string, [number, number, number, number]> = {
  "noce-nazionale": [160, 80, 136, 878],
  "noce-americano": [166, 79, 138, 879],
  "radica-noce": [156, 79, 128, 875],
  "ciliegio-europeo": [158, 80, 136, 876],
  "ciliegio-americano": [158, 80, 132, 876],
  "castagno-toscano": [162, 78, 136, 882],
  "rovere-slavonia": [154, 79, 130, 878],
  "rovere-sbiancato": [160, 90, 132, 863],
  "rovere-affumicato": [164, 80, 136, 878],
  "faggio-evaporato": [162, 84, 132, 868],
  "frassino-olivato": [160, 88, 128, 867],
  "betulla-fiammata": [162, 81, 134, 871],
  "pino-cembro": [160, 81, 134, 871],
  "ulivo-toscano": [156, 84, 128, 867],
  doussie: [160, 81, 132, 871],
  "mogano-honduras": [164, 82, 132, 868],
  "mogano-rosso": [162, 82, 134, 943],
  "palissandro-santos": [164, 80, 136, 879],
  wenge: [160, 79, 134, 874],
  "wenge-satinato": [160, 80, 134, 875],
  "ebano-macassar": [168, 80, 134, 876],
};

export const PHOTO_WOODS_SIMPLE: (Finish & { photo: PhotoSet })[] = LIST.map((w) => ({
  id: w.id,
  label: w.label,
  color: w.color,
  tone: w.tone,
  texV: pic(w.id, "campione"),
  texH: pic(w.id, "campione-h"),
  photo: {
    crown: pic(w.id, "cornice"),
    column: pic(w.id, "colonna"),
    columnRight: pic(w.id, "colonna-dx"),
    base: pic(w.id, "base"),
    back: pic(w.id, "fondo"),
    shelf: pic(w.id, "ripiano"),
    geometry: w.g,
    ink: w.ink,
    ...(MID[w.id] && {
      mid: {
        column: pic(w.id, "colonna-mezzo"),
        capital: pic(w.id, "capitello-mezzo"),
        capW: MID[w.id]![0],
        capH: MID[w.id]![1],
        colW: MID[w.id]![2],
        colH: MID[w.id]![3],
      },
    }),
  },
}));

/** the Ionic woods: the new photographs where there are, otherwise the first ones */
export const PHOTO_WOODS: (Finish & { photo: PhotoSet })[] = PHOTO_WOODS_SIMPLE.map((f) => {
  const r = redoneIonic(f.id);
  return r ? { ...f, ...r } : f;
});
