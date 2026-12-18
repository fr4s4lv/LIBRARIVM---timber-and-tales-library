// The other models of the "Fotorealistico" style: one photograph each (all walnut for now).
// Unlike the Ionic one they are not mirrored: the ornaments in the middle (medallions, eagles,
// the sun) must stay as they are, so the left and right measures are kept apart. They are also
// scaled to the width of the screen ("fit"), so the friezes and the bases are not stretched.
import type { Finish } from "./catalog";
import type { PhotoSet } from "./photo-woods";
import { bandsFor, wideFor } from "./photo-bands";
import { C2_WOODS, wholeFor } from "./photo-whole";
import { twinFor } from "./photo-twins";

const files = import.meta.glob("../../assets/photo-models/*.webp", {
  eager: true,
  import: "default",
}) as Record<string, string>;
const pic = (id: string, part: string) =>
  files[`../../assets/photo-models/${id}-${part}.webp`] ?? "";

const LIST: {
  id: string;
  label: string;
  color: string;
  w: number;
  g: PhotoSet["geometry"];
  right: NonNullable<PhotoSet["right"]>;
  bs: number;
  shaft: "stretch" | "round";
  /** twisted shafts: height of one turn of the spiral and of the whole column piece */
  spiral?: [number, number];
}[] = [
  {
    id: "corinzio",
    label: "Corinzio",
    color: "#784a2a",
    w: 1205,
    g: [286, 211, 130, 77, 69, 177, 38, 26, 98, 36],
    right: { cs: 210, cw: 129, ci: 69, bi: 37, bs: 171 },
    bs: 171,
    shaft: "stretch",
  },
  {
    id: "composito",
    label: "Composito romano",
    color: "#6c4228",
    w: 1171,
    g: [358, 191, 133, 84, 46, 173, 17, 23, 168, 28],
    right: { cs: 194, cw: 136, ci: 46, bi: 17, bs: 175 },
    bs: 172,
    shaft: "stretch",
  },
  {
    id: "giacomiano",
    label: "Giacobiano inglese",
    color: "#512e1a",
    w: 1185,
    g: [314, 187, 129, 466, 46, 247, 12, 20, 0, 0],
    right: { cs: 188, cw: 129, ci: 47, bi: 15, bs: 171 },
    bs: 173,
    shaft: "round",
    spiral: [182, 654],
  },
  {
    id: "barocco-romano",
    label: "Barocco romano",
    color: "#512d1b",
    w: 1209,
    g: [330, 195, 139, 406, 44, 259, 18, 24, 0, 0],
    right: { cs: 194, cw: 137, ci: 45, bi: 18, bs: 174 },
    bs: 175,
    shaft: "round",
    spiral: [225, 637],
  },
  {
    id: "barocco-fiorentino",
    label: "Barocco fiorentino",
    color: "#532f1b",
    w: 1182,
    g: [335, 182, 129, 79, 41, 250, 7, 22, 0, 0],
    right: { cs: 180, cw: 124, ci: 44, bi: 11, bs: 167 },
    bs: 173,
    shaft: "stretch",
  },
  {
    id: "barocco-veneziano",
    label: "Barocco veneziano",
    color: "#56331f",
    w: 1195,
    g: [330, 215, 151, 108, 52, 260, 14, 22, 0, 0],
    right: { cs: 214, cw: 148, ci: 54, bi: 15, bs: 197 },
    bs: 199,
    shaft: "stretch",
  },
  {
    id: "chippendale",
    label: "Chippendale",
    color: "#59311c",
    w: 1181,
    g: [284, 170, 117, 313, 41, 240, 8, 22, 0, 0],
    right: { cs: 171, cw: 117, ci: 42, bi: 9, bs: 160 },
    bs: 160,
    shaft: "stretch",
  },
  {
    id: "adam",
    label: "Adam Style",
    color: "#552f18",
    w: 1219,
    g: [286, 216, 144, 121, 60, 269, 27, 19, 0, 0],
    right: { cs: 213, cw: 140, ci: 61, bi: 28, bs: 183 },
    bs: 187,
    shaft: "stretch",
  },
  {
    id: "luigi-xvi",
    label: "Luigi XVI",
    color: "#693f26",
    w: 1186,
    g: [285, 187, 132, 315, 43, 225, 16, 25, 0, 0],
    right: { cs: 187, cw: 132, ci: 43, bi: 17, bs: 168 },
    bs: 169,
    shaft: "stretch",
  },
  {
    id: "impero",
    label: "Impero francese",
    color: "#552e1b",
    w: 1163,
    g: [284, 165, 122, 144, 31, 225, 1, 23, 0, 0],
    right: { cs: 164, cw: 120, ci: 32, bi: 2, bs: 160 },
    bs: 162,
    shaft: "stretch",
  },
  {
    id: "regency",
    label: "Regency",
    color: "#5f3a23",
    w: 1171,
    g: [287, 180, 118, 95, 50, 223, 17, 23, 0, 0],
    right: { cs: 183, cw: 121, ci: 50, bi: 17, bs: 164 },
    bs: 161,
    shaft: "stretch",
  },
  {
    id: "biedermeier",
    label: "Biedermeier",
    color: "#5f341b",
    w: 1213,
    g: [276, 187, 132, 88, 43, 234, 17, 21, 0, 0],
    right: { cs: 186, cw: 131, ci: 43, bi: 19, bs: 165 },
    bs: 168,
    shaft: "stretch",
  },
  {
    id: "gotico-vittoriano",
    label: "Gotico vittoriano",
    color: "#5d351e",
    w: 1054,
    g: [300, 169, 148, 52, 9, 206, -12, 22, 0, 0],
    right: { cs: 165, cw: 146, ci: 7, bi: -12, bs: 175 },
    bs: 179,
    shaft: "stretch",
  },
  {
    id: "neorinascimentale",
    label: "Neorinascimentale",
    color: "#6b3f23",
    w: 1201,
    g: [344, 199, 147, 96, 40, 213, 18, 21, 0, 0],
    right: { cs: 200, cw: 147, ci: 41, bi: 18, bs: 180 },
    bs: 179,
    shaft: "round",
  },
];

export interface PhotoModel {
  id: string;
  label: string;
  /** the only wood of the model, for now */
  finish: Finish & { photo: PhotoSet };
}

export const PHOTO_MODELS: PhotoModel[] = LIST.map((m) => ({
  id: m.id,
  label: m.label,
  finish: {
    id: "noce",
    label: "Noce",
    color: m.color,
    tone: "dark",
    texV: pic(m.id, "campione"),
    texH: pic(m.id, "campione-h"),
    photo: {
      crown: pic(m.id, "cornice"),
      column: pic(m.id, "colonna"),
      columnRight: pic(m.id, "colonna-dx"),
      base: pic(m.id, "base"),
      back: pic(m.id, "fondo"),
      shelf: pic(m.id, "ripiano"),
      geometry: m.g,
      ink: "light",
      right: m.right,
      baseSlice: m.bs,
      fitWidth: m.w,
      shaft: m.shaft,
      spiral: m.spiral && {
        tile: pic(m.id, "colonna-giro"),
        tileRight: pic(m.id, "colonna-dx-giro"),
        period: m.spiral[0],
        height: m.spiral[1],
      },
      twin: twinFor(m.id),
      bands: bandsFor(m.id),
      whole: wholeFor(m.id),
      wide:
        m.id === "corinzio"
          ? { ...wideFor(m.id), crown: { src: pic(m.id, "cornice-larga"), right: 212 } }
          : undefined,
    },
  },
}));

/** Ionic woods photographed again with the architrave resting on the capitals (the others will
 *  follow): they replace the pieces of the first photographs, with the same measures as the models. */
const IONIC_REDONE: Record<
  string,
  {
    file: string;
    ink?: "dark" | "light";
    color: string;
    w: number;
    g: PhotoSet["geometry"];
    right: NonNullable<PhotoSet["right"]>;
    bs: number;
  }
> = {
  "noce-nazionale": {
    file: "ionico-nn",
    color: "#6e4123",
    w: 1202,
    g: [257, 196, 137, 82, 47, 237, 19, 24, 87, 42],
    right: { cs: 196, cw: 136, ci: 48, bi: 20, bs: 174 },
    bs: 175,
  },
  "rovere-affumicato": {
    file: "i-rovere-affumicato",
    ink: "light",
    color: "#3f322b",
    w: 1965,
    g: [420, 314, 210, 103, 92, 408, 31, 41, 142, 69],
    right: { cs: 313, cw: 210, ci: 91, bi: 32, bs: 279 },
    bs: 281,
  },
  "rovere-sbiancato": {
    file: "i-rovere-sbiancato",
    ink: "dark",
    color: "#a28169",
    w: 1964,
    g: [420, 313, 211, 102, 90, 409, 30, 41, 142, 69],
    right: { cs: 313, cw: 209, ci: 92, bi: 32, bs: 279 },
    bs: 281,
  },
  "rovere-slavonia": {
    file: "i-rovere-slavonia",
    ink: "dark",
    color: "#a66e3e",
    w: 1965,
    g: [421, 314, 209, 101, 93, 411, 31, 41, 142, 69],
    right: { cs: 313, cw: 208, ci: 93, bi: 31, bs: 280 },
    bs: 281,
  },
  "castagno-toscano": {
    file: "i-castagno-toscano",
    ink: "light",
    color: "#864f28",
    w: 1964,
    g: [421, 313, 211, 103, 90, 409, 30, 41, 142, 69],
    right: { cs: 313, cw: 209, ci: 92, bi: 32, bs: 279 },
    bs: 281,
  },
  "radica-noce": {
    file: "i-radica-noce",
    ink: "light",
    color: "#703919",
    w: 1216,
    g: [258, 203, 137, 84, 54, 237, 25, 26, 87, 42],
    right: { cs: 203, cw: 137, ci: 54, bi: 26, bs: 175 },
    bs: 176,
  },
  "ciliegio-americano": {
    file: "i-ciliegio-americano",
    ink: "light",
    color: "#7b3316",
    w: 1214,
    g: [256, 202, 137, 81, 53, 239, 24, 26, 87, 42],
    right: { cs: 202, cw: 137, ci: 53, bi: 24, bs: 176 },
    bs: 176,
  },
  "ciliegio-europeo": {
    file: "i-ciliegio-europeo",
    ink: "light",
    color: "#90441c",
    w: 1216,
    g: [257, 203, 137, 85, 54, 236, 25, 26, 87, 42],
    right: { cs: 203, cw: 137, ci: 54, bi: 27, bs: 174 },
    bs: 176,
  },
  "noce-americano": {
    file: "i-noce-americano",
    ink: "light",
    color: "#58321c",
    w: 1216,
    g: [257, 203, 137, 87, 54, 234, 25, 26, 87, 42],
    right: { cs: 203, cw: 137, ci: 54, bi: 26, bs: 175 },
    bs: 176,
  },
  doussie: {
    file: "i-doussie",
    ink: "dark",
    color: "#9b4b21",
    w: 1965,
    g: [421, 314, 209, 102, 93, 410, 31, 41, 142, 69],
    right: { cs: 313, cw: 209, ci: 92, bi: 32, bs: 279 },
    bs: 281,
  },
  "ulivo-toscano": {
    file: "i-ulivo-toscano",
    ink: "dark",
    color: "#8b4f26",
    w: 1964,
    g: [421, 313, 210, 102, 91, 410, 30, 41, 142, 69],
    right: { cs: 313, cw: 210, ci: 91, bi: 32, bs: 279 },
    bs: 281,
  },
  "pino-cembro": {
    file: "i-pino-cembro",
    ink: "dark",
    color: "#c4895a",
    w: 1965,
    g: [421, 314, 210, 102, 92, 410, 31, 41, 142, 69],
    right: { cs: 313, cw: 209, ci: 92, bi: 32, bs: 279 },
    bs: 281,
  },
  "betulla-fiammata": {
    file: "i-betulla-fiammata",
    ink: "dark",
    color: "#c8966a",
    w: 1964,
    g: [421, 313, 210, 103, 91, 408, 30, 41, 142, 69],
    right: { cs: 313, cw: 210, ci: 91, bi: 32, bs: 279 },
    bs: 281,
  },
  "frassino-olivato": {
    file: "i-frassino-olivato",
    ink: "dark",
    color: "#986b45",
    w: 1965,
    g: [421, 314, 211, 102, 91, 410, 31, 41, 142, 69],
    right: { cs: 313, cw: 209, ci: 92, bi: 32, bs: 279 },
    bs: 281,
  },
  "faggio-evaporato": {
    file: "i-faggio-evaporato",
    ink: "dark",
    color: "#ae6640",
    w: 1964,
    g: [421, 313, 210, 102, 91, 410, 30, 41, 142, 69],
    right: { cs: 313, cw: 209, ci: 92, bi: 32, bs: 279 },
    bs: 281,
  },
  "palissandro-santos": {
    file: "i-palissandro-santos",
    ink: "light",
    color: "#522820",
    w: 1964,
    g: [420, 313, 210, 103, 91, 408, 30, 41, 142, 69],
    right: { cs: 313, cw: 209, ci: 92, bi: 32, bs: 279 },
    bs: 281,
  },
  "mogano-rosso": {
    file: "i-mogano-rosso",
    ink: "light",
    color: "#562218",
    w: 1964,
    g: [420, 313, 211, 103, 90, 408, 30, 41, 142, 69],
    right: { cs: 313, cw: 209, ci: 92, bi: 32, bs: 279 },
    bs: 281,
  },
  "mogano-honduras": {
    file: "i-mogano-honduras",
    ink: "light",
    color: "#622d1b",
    w: 1964,
    g: [420, 313, 209, 102, 92, 410, 30, 41, 142, 69],
    right: { cs: 313, cw: 208, ci: 93, bi: 32, bs: 279 },
    bs: 281,
  },
  wenge: {
    file: "i-wenge",
    ink: "light",
    color: "#221a17",
    w: 1964,
    g: [419, 313, 211, 103, 90, 409, 30, 41, 142, 69],
    right: { cs: 313, cw: 208, ci: 93, bi: 32, bs: 279 },
    bs: 281,
  },
  "wenge-satinato": {
    file: "i-wenge-satinato",
    ink: "light",
    color: "#1f1715",
    w: 1963,
    g: [419, 313, 210, 102, 91, 409, 30, 41, 142, 69],
    right: { cs: 312, cw: 208, ci: 92, bi: 31, bs: 279 },
    bs: 281,
  },
  "ebano-macassar": {
    file: "i-ebano-macassar",
    ink: "light",
    color: "#322119",
    w: 1962,
    g: [420, 313, 210, 102, 91, 409, 31, 41, 142, 69],
    right: { cs: 311, cw: 208, ci: 91, bi: 30, bs: 279 },
    bs: 280,
  },
};

export function redoneIonic(id: string):
  | {
      color: string;
      tone: "dark" | "light";
      texV: string;
      texH: string;
      photo: PhotoSet;
    }
  | undefined {
  const r = IONIC_REDONE[id];
  if (!r) return undefined;
  return {
    color: r.color,
    // light wood (dark letters on the frieze): light bars and sides too
    tone: r.ink === "dark" ? "light" : "dark",
    texV: pic(r.file, "campione"),
    texH: pic(r.file, "campione-h"),
    photo: {
      crown: pic(r.file, "cornice"),
      column: pic(r.file, "colonna"),
      columnRight: pic(r.file, "colonna-dx"),
      base: pic(r.file, "base"),
      back: pic(r.file, "fondo"),
      shelf: pic(r.file, "ripiano"),
      geometry: r.g,
      ink: r.ink ?? "light",
      right: r.right,
      baseSlice: r.bs,
      fitWidth: r.w,
      twin: twinFor(r.file),
      bands: bandsFor(r.file),
      wide: wideFor(r.file),
    },
  };
}

const wholeFiles = import.meta.glob("../../assets/photo-whole/c2-*-campione.webp", {
  eager: true,
  import: "default",
}) as Record<string, string>;

/** Corinzio 2: the same bookcase photographed in three woods, used whole in every format */
const C2_COLORS: Record<(typeof C2_WOODS)[number], [string, string]> = {
  "ciliegio-americano": ["Ciliegio americano", "#8a4f2c"],
  "mogano-sapelli": ["Mogano Sapelli", "#6a2e1c"],
  noce: ["Noce", "#6b4227"],
};
export const CORINZIO2_WOODS: (Finish & { photo: PhotoSet })[] = C2_WOODS.map((w) => {
  const sample = wholeFiles[`../../assets/photo-whole/c2-${w}-campione.webp`] ?? "";
  return {
    id: w,
    label: C2_COLORS[w][0],
    color: C2_COLORS[w][1],
    tone: "dark",
    texV: sample,
    texH: sample,
    photo: {
      // only the whole photographs are used: every window has a format
      crown: "",
      column: "",
      columnRight: "",
      base: "",
      back: "",
      shelf: "",
      geometry: LIST[0]!.g,
      ink: "light",
      whole: wholeFor(`corinzio2-${w}`),
    },
  };
});
