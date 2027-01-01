import noceV from "@/assets/wood-noce.jpg";
import noceH from "@/assets/wood-noce-h.jpg";
import wengeV from "@/assets/wood-wenge.jpg";
import wengeH from "@/assets/wood-wenge-h.jpg";
import moganoV from "@/assets/wood-mogano.jpg";
import moganoH from "@/assets/wood-mogano-h.jpg";
import ciliegioV from "@/assets/wood-ciliegio.jpg";
import ciliegioH from "@/assets/wood-ciliegio-h.jpg";
import rovereV from "@/assets/wood-rovere.jpg";
import rovereH from "@/assets/wood-rovere-h.jpg";
import betullaV from "@/assets/wood-betulla.jpg";
import betullaH from "@/assets/wood-betulla-h.jpg";
import castagnoV from "@/assets/wood-castagno.jpg";
import castagnoH from "@/assets/wood-castagno-h.jpg";
import palissandroV from "@/assets/wood-palissandro.jpg";
import palissandroH from "@/assets/wood-palissandro-h.jpg";
import ebanoV from "@/assets/wood-ebano.jpg";
import ebanoH from "@/assets/wood-ebano-h.jpg";
import modernoV from "@/assets/wood-moderno.jpg";
import modernoH from "@/assets/wood-moderno-h.jpg";
import frassinoV from "@/assets/wood-frassino.jpg";
import frassinoH from "@/assets/wood-frassino-h.jpg";
import greigeV from "@/assets/wood-rovere-grigio.jpg";
import greigeH from "@/assets/wood-rovere-grigio-h.jpg";
import mieleV from "@/assets/wood-rovere-miele.jpg";
import mieleH from "@/assets/wood-rovere-miele-h.jpg";
import pinoV from "@/assets/wood-pino.jpg";
import pinoH from "@/assets/wood-pino-h.jpg";
import frassinoMV from "@/assets/wood-frassino-massello.jpg";
import frassinoMH from "@/assets/wood-frassino-massello-h.jpg";
import moganoSV from "@/assets/wood-mogano-scuro.jpg";
import moganoSH from "@/assets/wood-mogano-scuro-h.jpg";
import faggioV from "@/assets/wood-faggio.jpg";
import faggioH from "@/assets/wood-faggio-h.jpg";
import ulivoV from "@/assets/wood-ulivo.jpg";
import ulivoH from "@/assets/wood-ulivo-h.jpg";
import radicaV from "@/assets/wood-radica.jpg";
import radicaH from "@/assets/wood-radica-h.jpg";
// new versions, more defined: kept beside the old ones to compare them
import moganoNV from "@/assets/wood-mogano-nuovo.jpg";
import moganoNH from "@/assets/wood-mogano-nuovo-h.jpg";
import ulivoNV from "@/assets/wood-ulivo-nuovo.jpg";
import ulivoNH from "@/assets/wood-ulivo-nuovo-h.jpg";
import radicaNV from "@/assets/wood-radica-nuova.jpg";
import radicaNH from "@/assets/wood-radica-nuova-h.jpg";

import { CORINZIO2_WOODS, PHOTO_MODELS } from "./photo-models";
import { PHOTO_WOODS, PHOTO_WOODS_SIMPLE, type PhotoSet } from "./photo-woods";

export type ShelfStyle = "antico" | "classico" | "moderno" | "fotorealistico";

export interface Finish {
  id: string;
  label: string;
  /** CSS colour token used under (or instead of) the grain */
  color: string;
  /** vertical / horizontal grain textures; absent for solid tints */
  texV?: string;
  texH?: string;
  /** contrast of chrome drawn on top of this finish */
  tone: "dark" | "light";
  /** the pieces of the photographed bookcase (Fotorealistico) */
  photo?: PhotoSet;
}

export interface Variant {
  id: string;
  label: string;
  description: string;
  gilt?: boolean;
  /** woods of this variant only (otherwise those of the style) */
  finishes?: Finish[];
}

export interface StyleDef {
  id: ShelfStyle;
  label: string;
  description: string;
  variants: Variant[];
  finishes: Finish[];
}

const WOODS: Finish[] = [
  { id: "noce", label: "Noce", color: "var(--wood-noce)", texV: noceV, texH: noceH, tone: "dark" },
  {
    id: "wenge",
    label: "Wengé",
    color: "var(--wood-wenge)",
    texV: wengeV,
    texH: wengeH,
    tone: "dark",
  },
  {
    id: "mogano",
    label: "Mogano rosso",
    color: "var(--wood-mogano)",
    texV: moganoV,
    texH: moganoH,
    tone: "dark",
  },
  {
    id: "mogano-nuovo",
    label: "Mogano fiammato",
    color: "var(--wood-mogano)",
    texV: moganoNV,
    texH: moganoNH,
    tone: "dark",
  },
  {
    id: "ciliegio",
    label: "Ciliegio",
    color: "var(--wood-ciliegio)",
    texV: ciliegioV,
    texH: ciliegioH,
    tone: "dark",
  },
  {
    id: "rovere",
    label: "Rovere",
    color: "var(--wood-rovere)",
    texV: rovereV,
    texH: rovereH,
    tone: "dark",
  },
  {
    id: "castagno",
    label: "Castagno",
    color: "var(--wood-castagno)",
    texV: castagnoV,
    texH: castagnoH,
    tone: "dark",
  },
  {
    id: "betulla",
    label: "Betulla",
    color: "var(--wood-betulla)",
    texV: betullaV,
    texH: betullaH,
    tone: "light",
  },
  {
    id: "palissandro",
    label: "Palissandro",
    color: "var(--wood-palissandro)",
    texV: palissandroV,
    texH: palissandroH,
    tone: "dark",
  },
  {
    id: "ebano",
    label: "Ebano",
    color: "var(--wood-ebano)",
    texV: ebanoV,
    texH: ebanoH,
    tone: "dark",
  },
  {
    id: "pino",
    label: "Pino",
    color: "var(--wood-pino)",
    texV: pinoV,
    texH: pinoH,
    tone: "light",
  },
  {
    id: "frassino-massello",
    label: "Frassino",
    color: "var(--wood-frassino-massello)",
    texV: frassinoMV,
    texH: frassinoMH,
    tone: "light",
  },
  {
    id: "mogano-scuro",
    label: "Mogano scuro",
    color: "var(--wood-mogano-scuro)",
    texV: moganoSV,
    texH: moganoSH,
    tone: "dark",
  },
  {
    id: "faggio",
    label: "Faggio",
    color: "var(--wood-faggio)",
    texV: faggioV,
    texH: faggioH,
    tone: "light",
  },
  {
    id: "ulivo",
    label: "Ulivo",
    color: "var(--wood-ulivo)",
    texV: ulivoV,
    texH: ulivoH,
    tone: "dark",
  },
  {
    id: "ulivo-nuovo",
    label: "Ulivo chiaro",
    color: "var(--wood-ulivo)",
    texV: ulivoNV,
    texH: ulivoNH,
    tone: "dark",
  },
  {
    id: "radica",
    label: "Radica",
    color: "var(--wood-radica)",
    texV: radicaV,
    texH: radicaH,
    tone: "dark",
  },
  {
    id: "radica-nuova",
    label: "Radica bruna",
    color: "var(--wood-radica)",
    texV: radicaNV,
    texH: radicaNH,
    tone: "dark",
  },
];

const MODERN_FINISHES: Finish[] = [
  { id: "tortora", label: "Tortora", color: "var(--tint-tortora)", tone: "light" },
  { id: "bianco", label: "Bianco", color: "var(--tint-bianco)", tone: "light" },
  {
    id: "grigio-chiaro",
    label: "Grigio chiaro",
    color: "var(--tint-grigio-chiaro)",
    tone: "light",
  },
  { id: "grigio-scuro", label: "Grigio scuro", color: "var(--tint-grigio-scuro)", tone: "dark" },
  { id: "ocra", label: "Ocra", color: "var(--tint-ocra)", tone: "light" },
  {
    id: "legno-moderno",
    label: "Legno moderno",
    color: "var(--wood-moderno)",
    texV: modernoV,
    texH: modernoH,
    tone: "light",
  },
  { id: "salvia", label: "Verde salvia", color: "var(--tint-salvia)", tone: "light" },
  { id: "petrolio", label: "Blu petrolio", color: "var(--tint-petrolio)", tone: "dark" },
  {
    id: "frassino",
    label: "Frassino",
    color: "var(--wood-frassino)",
    texV: frassinoV,
    texH: frassinoH,
    tone: "light",
  },
  { id: "blu-notte", label: "Blu notte", color: "var(--tint-blu-notte)", tone: "dark" },
  { id: "rosa-cipria", label: "Rosa cipria", color: "var(--tint-rosa-cipria)", tone: "light" },
  {
    id: "rovere-grigio",
    label: "Rovere grigio",
    color: "var(--wood-rovere-grigio)",
    texV: greigeV,
    texH: greigeH,
    tone: "light",
  },
  { id: "terracotta", label: "Terracotta", color: "var(--tint-terracotta)", tone: "light" },
  { id: "verde-bosco", label: "Verde bosco", color: "var(--tint-verde-bosco)", tone: "dark" },
  {
    id: "rovere-miele",
    label: "Rovere miele",
    color: "var(--wood-rovere-miele)",
    texV: mieleV,
    texH: mieleH,
    tone: "light",
  },
];

/** photographed models no longer offered (their files are kept): Corinzio, replaced by Corinzio 2 */
const RETIRED = new Set(["corinzio"]);
const RETIRED_TO: Record<string, string> = { "corinzio-foto": "corinzio2-foto" };

export const STYLES: StyleDef[] = [
  {
    id: "antico",
    label: "Antico",
    description: "Mobili d'epoca: ordini classici, intagli e dorature",
    variants: [
      { id: "ionico", label: "Ionico", description: "Architrave, fregio e cornice a dentelli" },
      {
        id: "dorico",
        label: "Dorico",
        description: "Colonne più larghe, scanalature piatte e capitelli semplici",
      },
      {
        id: "ionico-dorato",
        label: "Ionico dorato",
        description: "Volute e modanature in foglia d'oro",
        gilt: true,
      },
      {
        id: "corinzio",
        label: "Corinzio",
        description:
          "Colonne scanalate, capitelli corinzi a foglie d'acanto e cornice a modiglioni",
      },
      {
        id: "tortile",
        label: "Colonne tortili",
        description: "Colonne a tortiglione e cornice a ovoli",
      },
      {
        id: "barocco",
        label: "Barocco",
        description: "Colonne tortili, frontone curvilineo spezzato con cartiglio e volute",
        gilt: true,
      },
      {
        id: "dorato",
        label: "Dorato",
        description: "Colonne tortili, girali e cornici in foglia d'oro",
        gilt: true,
      },
      { id: "intarsiato", label: "Intarsiato", description: "Ovoli e filetti dorati", gilt: true },
      { id: "biblioteca", label: "Decorato", description: "Lesene a pannello e fregio a rosette" },
      { id: "inciso", label: "Greche", description: "Greca e girali incisi a sgorbia sul legno" },
      { id: "scanalato", label: "Rigato", description: "Lesene scanalate e fregio a bacchette" },
      {
        id: "impero",
        label: "Impero",
        description: "Linee severe, palmette e corona d'alloro in bronzo dorato",
        gilt: true,
      },
    ],
    finishes: WOODS,
  },
  {
    id: "moderno",
    label: "Moderno",
    description: "Linee pulite, tinte unite e legni chiari",
    variants: [
      { id: "cornice", label: "Con cornice", description: "Struttura a giorno con telaio pieno" },
      { id: "minimal", label: "Minimal", description: "Ripiani sottili, fianchi leggeri" },
      { id: "sospese", label: "Mensole sospese", description: "Mensole a muro senza struttura" },
      {
        id: "shabby",
        label: "Shabby chic",
        description: "Legno dipinto, sfumato e consumato, fiocco con rosa",
      },
      {
        id: "country",
        label: "Country",
        description: "Assi grezze, croci da fienile e cuore traforato",
      },
      { id: "cubi", label: "A cubi", description: "Un libro in ogni cubo" },
      {
        id: "asimmetrica",
        label: "Asimmetrica",
        description: "Mensole alternate, una lunga e una corta",
      },
      {
        id: "industriale",
        label: "Industriale",
        description: "Telaio in tubo d'acciaio e ripiani in legno",
      },
    ],
    finishes: MODERN_FINISHES,
  },
  {
    // made of pieces of photographs of real bookcases (one photo per wood)
    id: "fotorealistico",
    label: "Classico",
    description: "Mobile classico realistico",
    variants: [
      {
        id: "ionico-semplice-foto",
        label: "Ionico",
        description: "Colonne su zoccolo continuo, linee sobrie",
        finishes: PHOTO_WOODS_SIMPLE,
      },
      {
        id: "ionico-foto",
        label: "Monumentale",
        description: "Colonne su piedistalli, noce venato",
      },
      // the others in historical order of their style
      ...PHOTO_MODELS.flatMap((m) => [
        // the first Corinzio is set aside (too squat): its pictures and measures stay, to bring
        // it back remove it from RETIRED; a saved choice of it opens the new one (getVariant)
        ...(RETIRED.has(m.id)
          ? []
          : [
              {
                id: `${m.id}-foto`,
                label: m.label,
                description: "Dalla fotografia di un vero mobile",
                finishes: [m.finish],
              },
            ]),
        // the new Corinzio, in the place of the first one
        ...(m.id === "corinzio"
          ? [
              {
                id: "corinzio2-foto",
                label: "Corinzio",
                description: "Dalla fotografia di un vero mobile, in tre legni",
                finishes: CORINZIO2_WOODS,
              },
            ]
          : []),
      ]),
    ],
    finishes: PHOTO_WOODS,
  },
];

/** Variant ids used before the styles were reorganised → their current id. */
const LEGACY_VARIANTS: Record<ShelfStyle, Record<string, string>> = {
  classico: { dorato: "ionico-dorato", barocco: "dorato" },
  antico: {},
  moderno: {},
  fotorealistico: {},
};

/** One-off migration of a saved choice (the old "barocco" is now "dorato", the old "dorato" is "ionico-dorato"). */
export function migrateVariantId(style: ShelfStyle, id: string): string {
  return LEGACY_VARIANTS[style][id] ?? id;
}

export function getStyle(id: ShelfStyle): StyleDef {
  // "classico" is now part of "antico"
  const want = id === "classico" ? "antico" : id;
  return STYLES.find((s) => s.id === want) ?? STYLES[0]!;
}

export function getVariant(style: ShelfStyle, variantId: string | undefined): Variant {
  const s = getStyle(style);
  if (variantId && RETIRED_TO[variantId]) variantId = RETIRED_TO[variantId];
  return s.variants.find((v) => v.id === variantId) ?? s.variants[0]!;
}

/** the woods offered for a style, or for one of its variants when it has its own */
export function finishesFor(style: ShelfStyle, variantId?: string): Finish[] {
  if (variantId !== undefined) {
    const own = getVariant(style, variantId).finishes;
    if (own) return own;
  }
  return getStyle(style).finishes;
}

export function getFinish(
  style: ShelfStyle,
  finishId: string | undefined,
  variantId?: string,
): Finish {
  const list = finishesFor(style, variantId);
  return list.find((f) => f.id === finishId) ?? list[0]!;
}

export function finishCssVars(finish: Finish): Record<string, string> {
  return {
    "--wood-color": finish.color,
    "--wood-v": finish.texV ? `url(${finish.texV})` : "none",
    "--wood-h": finish.texH ? `url(${finish.texH})` : "none",
  };
}
