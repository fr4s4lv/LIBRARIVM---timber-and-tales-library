// "Campata doppia" (computers): one bookcase whole, and next to it a second one without its left
// column, capital and pedestal. The middle column, with its capital, is the first one's right
// column, real and whole; the cornice over it and the pedestal under it face both bays (their
// outer returns give way to the inner side), so they line up with it without a visible join.
import type { PhotoSet } from "./photo-woods";

const files = import.meta.glob(
  "../../assets/photo-models/*-{cornice-doppia,base-doppia,colonna-dx}.webp",
  {
    eager: true,
    import: "default",
  },
) as Record<string, string>;
const pic = (file: string, part: string) =>
  files[`../../assets/photo-models/${file}-${part}.webp`] ?? "";

/** width of the joined bookcase, left edge, width and height of the middle column (photo pixels) */
const SIZES: Record<string, [number, number, number, number]> = {
  adam: [2169, 1018, 140, 667],
  "barocco-fiorentino": [2135, 1014, 124, 640],
  "barocco-romano": [2176, 1027, 137, 637],
  "barocco-veneziano": [2069, 993, 148, 634],
  biedermeier: [2198, 1039, 131, 707],
  chippendale: [2077, 1022, 117, 669],
  composito: [2100, 989, 136, 660],
  corinzio: [2118, 1007, 129, 746],
  giacomiano: [2131, 1009, 129, 654],
  "gotico-vittoriano": [1940, 901, 146, 707],
  "i-betulla-fiammata": [3532, 1663, 210, 1157],
  "i-castagno-toscano": [3531, 1663, 209, 1157],
  "i-ciliegio-americano": [2178, 1024, 137, 725],
  "i-ciliegio-europeo": [2182, 1025, 137, 729],
  "i-doussie": [3532, 1664, 209, 1156],
  "i-ebano-macassar": [3384, 1663, 208, 1156],
  "i-faggio-evaporato": [3531, 1663, 209, 1156],
  "i-frassino-olivato": [3532, 1664, 209, 1156],
  "i-mogano-honduras": [3530, 1663, 208, 1156],
  "i-mogano-rosso": [3531, 1663, 209, 1157],
  "i-noce-americano": [2183, 1025, 137, 731],
  "i-palissandro-santos": [3531, 1663, 209, 1157],
  "i-pino-cembro": [3532, 1664, 209, 1156],
  "i-radica-noce": [2183, 1025, 137, 728],
  "i-rovere-affumicato": [3533, 1664, 210, 1157],
  "i-rovere-sbiancato": [3531, 1663, 209, 1156],
  "i-rovere-slavonia": [3531, 1664, 208, 1155],
  "i-ulivo-toscano": [3532, 1663, 210, 1156],
  "i-wenge": [3522, 1663, 208, 1157],
  "i-wenge-satinato": [3529, 1663, 208, 1156],
  impero: [2114, 1011, 120, 690],
  "ionico-nn": [2164, 1018, 136, 726],
  "luigi-xvi": [2141, 1011, 132, 708],
  neorinascimentale: [2170, 1013, 147, 647],
  regency: [2105, 1000, 121, 691],
};

export function twinFor(file: string): NonNullable<PhotoSet["twin"]> | undefined {
  const s = SIZES[file];
  if (!s) return undefined;
  return {
    crown: pic(file, "cornice-doppia"),
    base: pic(file, "base-doppia"),
    column: pic(file, "colonna-dx"),
    w: s[0],
    cx: s[1],
    cw: s[2],
    ch: s[3],
  };
}
