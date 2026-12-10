// The inside of the photographed bookcases is the photo's own: the back, the shelves and their
// brackets. It comes in two bands: the top one (from under the cornice to the bottom of the first
// shelf) and a compartment with its shelf, repeated downwards as many times as rows are needed.
// Nothing is stretched: the books stand on the shelves of the photo.
import type { PhotoSet } from "./photo-woods";

const files = import.meta.glob(
  "../../assets/photo-models/*-{vano,vano-alto,vano-l,vano-r,vano-m,vano-alto-l,vano-alto-r,vano-alto-m}.webp",
  {
    eager: true,
    import: "default",
  },
) as Record<string, string>;
const pic = (file: string, part: string) =>
  files[`../../assets/photo-models/${file}-${part}.webp`] ?? "";

/** height of the top band, height of a compartment, top of the first shelf, thickness of a
 *  shelf, width of the inside (photo pixels) */
const SIZES: Record<string, [number, number, number, number, number]> = {
  adam: [153, 229, 137, 16, 814],
  "barocco-fiorentino": [99, 237, 82, 17, 844],
  "barocco-romano": [111, 229, 92, 19, 844],
  "barocco-veneziano": [118, 221, 100, 18, 790],
  biedermeier: [148, 241, 131, 17, 864],
  chippendale: [130, 233, 113, 17, 864],
  composito: [108, 238, 90, 18, 810],
  corinzio: [142, 270, 122, 20, 808],
  giacomiano: [105, 243, 87, 18, 834],
  "gotico-vittoriano": [173, 235, 156, 17, 744],
  "i-betulla-fiammata": [288, 386, 257, 31, 1362],
  "i-castagno-toscano": [288, 386, 257, 31, 1362],
  "i-ciliegio-americano": [176, 234, 159, 17, 834],
  "i-ciliegio-europeo": [177, 235, 158, 19, 834],
  "i-doussie": [288, 386, 257, 31, 1362],
  "i-ebano-macassar": [287, 387, 256, 31, 1362],
  "i-faggio-evaporato": [288, 386, 257, 31, 1362],
  "i-frassino-olivato": [288, 386, 257, 31, 1362],
  "i-mogano-honduras": [288, 386, 257, 31, 1362],
  "i-mogano-rosso": [288, 386, 257, 31, 1362],
  "i-noce-americano": [181, 236, 161, 20, 834],
  "i-palissandro-santos": [288, 386, 257, 31, 1362],
  "i-pino-cembro": [288, 386, 257, 31, 1362],
  "i-radica-noce": [178, 235, 158, 20, 834],
  "i-rovere-affumicato": [288, 386, 257, 31, 1362],
  "i-rovere-sbiancato": [288, 386, 257, 31, 1362],
  "i-rovere-slavonia": [288, 386, 257, 31, 1362],
  "i-ulivo-toscano": [288, 386, 257, 31, 1362],
  "i-wenge": [288, 386, 257, 31, 1362],
  "i-wenge-satinato": [287, 386, 257, 30, 1362],
  impero: [124, 253, 105, 19, 858],
  "ionico-nn": [176, 236, 157, 19, 834],
  "luigi-xvi": [137, 246, 120, 17, 836],
  neorinascimentale: [92, 234, 75, 17, 826],
  regency: [131, 249, 113, 18, 832],
};

export function bandsFor(file: string): NonNullable<PhotoSet["bands"]> | undefined {
  const s = SIZES[file];
  if (!s) return undefined;
  return {
    top: pic(file, "vano-alto"),
    mid: pic(file, "vano"),
    topH: s[0],
    period: s[1],
    shelfTop: s[2],
    thick: s[3],
    w: s[4],
  };
}

/** Ionic and Corinthian, widened to the whole row: each band split into its two sides (natural
 *  size, feathered towards the middle) and a bookmatched middle tile repeated between them, so the
 *  back is never stretched. [side width, tile width] in photo pixels */
const WIDE: Record<string, [number, number]> = {
  corinzio: [258, 226],
  "i-betulla-fiammata": [435, 380],
  "i-castagno-toscano": [435, 380],
  "i-ciliegio-americano": [266, 232],
  "i-ciliegio-europeo": [266, 232],
  "i-doussie": [435, 380],
  "i-ebano-macassar": [435, 380],
  "i-faggio-evaporato": [435, 380],
  "i-frassino-olivato": [435, 380],
  "i-mogano-honduras": [435, 380],
  "i-mogano-rosso": [435, 380],
  "i-noce-americano": [266, 232],
  "i-palissandro-santos": [435, 380],
  "i-pino-cembro": [435, 380],
  "i-radica-noce": [266, 232],
  "i-rovere-affumicato": [435, 380],
  "i-rovere-sbiancato": [435, 380],
  "i-rovere-slavonia": [435, 380],
  "i-ulivo-toscano": [435, 380],
  "i-wenge": [435, 380],
  "i-wenge-satinato": [435, 380],
  "ionico-nn": [266, 232],
};
export function wideFor(file: string): NonNullable<PhotoSet["wide"]> | undefined {
  const w = WIDE[file];
  if (!w) return undefined;
  return {
    side: w[0],
    tile: w[1],
    topL: pic(file, "vano-alto-l"),
    topR: pic(file, "vano-alto-r"),
    topM: pic(file, "vano-alto-m"),
    midL: pic(file, "vano-l"),
    midR: pic(file, "vano-r"),
    midM: pic(file, "vano-m"),
  };
}
