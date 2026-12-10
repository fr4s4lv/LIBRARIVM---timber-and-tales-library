import {
  ArrowDownToLine,
  ArrowRightToLine,
  GalleryHorizontal,
  Maximize2,
  MoveHorizontal,
  Minus,
  Plus,
  RectangleVertical,
} from "lucide-react";
import { useState, type CSSProperties } from "react";
import { PaperPicker } from "@/components/PaperPicker";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useT, type Key } from "@/lib/i18n";
import {
  FONT_SCALE_MAX,
  FONT_SCALE_MIN,
  FONT_SCALE_STEP,
  availableReaderFonts,
  READER_MARGINS,
} from "@/lib/reader-options";
import { READER_THEMES, updateReader, type ReaderTheme } from "@/lib/settings";
import { cn } from "@/lib/utils";
import type { ReaderPrefs } from "./types";

const THEMES: ReaderTheme[] = READER_THEMES;
const SPACING: { v: number; key: Key }[] = [
  { v: 1.3, key: "rs.compact" },
  { v: 1.5, key: "rs.normal" },
  { v: 1.8, key: "rs.wide" },
];

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
      {children}
    </p>
  );
}

export function ReaderSettings({
  prefs,
  fixedLayout,
  pdf = false,
  update = updateReader,
  extra,
}: {
  prefs: ReaderPrefs;
  fixedLayout: boolean;
  pdf?: boolean;
  /** where a change goes (the diary keeps its own look) */
  update?: (patch: Partial<ReaderPrefs>) => void;
  /** more options, shown first (the diary's own) */
  extra?: React.ReactNode;
}) {
  const { t, td } = useT();
  // while the slider is dragged the size is only shown; the book is updated when the finger lifts
  const [drag, setDrag] = useState<number | null>(null);
  const scale = drag ?? prefs.fontScale;
  return (
    <div className="space-y-5">
      {extra}
      <div>
        <Label>{t("rs.flow")}</Label>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["paginated", t("rs.pages"), ArrowRightToLine],
              ["scrolled", t("rs.vertical"), ArrowDownToLine],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => update({ flow: id })}
              className={cn(
                "flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-semibold transition",
                prefs.flow === id ? "border-primary bg-accent text-primary" : "hover:bg-muted",
              )}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      {pdf ? (
        <div>
          <Label>{t("rs.pdfFit")}</Label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["page", t("rs.pdfFit.page"), RectangleVertical],
                ["screen", t("rs.pdfFit.screen"), Maximize2],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => update({ pdfFit: id })}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-lg border px-2 py-2.5 text-sm font-semibold transition",
                  prefs.pdfFit === id ? "border-primary bg-accent text-primary" : "hover:bg-muted",
                )}
              >
                <Icon className="size-4 flex-none" /> {label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {pdf ? (
        <div>
          <Label>{t("rs.scrubber")}</Label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["linear", t("rs.scrubber.linear"), MoveHorizontal],
                ["thumbs", t("rs.scrubber.thumbs"), GalleryHorizontal],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => update({ pageScrubber: id })}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-lg border px-2 py-2.5 text-sm font-semibold transition",
                  (prefs.pageScrubber ?? "linear") === id
                    ? "border-primary bg-accent text-primary"
                    : "hover:bg-muted",
                )}
              >
                <Icon className="size-4 flex-none" /> {label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {!fixedLayout ? (
        <>
          <div>
            <Label>{t("rs.textSize")}</Label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={t("rs.smaller")}
                onClick={() =>
                  update({
                    fontScale: Math.max(FONT_SCALE_MIN, prefs.fontScale - FONT_SCALE_STEP),
                  })
                }
                className="grid size-10 place-items-center rounded-lg border hover:bg-muted"
              >
                <Minus className="size-4" />
              </button>
              <div className="flex-1 text-center font-display text-xl font-semibold tabular-nums">
                {scale}%
              </div>
              <button
                type="button"
                aria-label={t("rs.larger")}
                onClick={() =>
                  update({
                    fontScale: Math.min(FONT_SCALE_MAX, prefs.fontScale + FONT_SCALE_STEP),
                  })
                }
                className="grid size-10 place-items-center rounded-lg border hover:bg-muted"
              >
                <Plus className="size-4" />
              </button>
            </div>
            <Slider
              className="mt-3"
              min={FONT_SCALE_MIN}
              max={FONT_SCALE_MAX}
              step={FONT_SCALE_STEP}
              value={[scale]}
              onValueChange={([v]) => setDrag(v ?? null)}
              onValueCommit={([v]) => {
                setDrag(null);
                if (v) update({ fontScale: v });
              }}
              aria-label={t("rs.textSize")}
            />
          </div>

          <div>
            <Label>{t("rs.font")}</Label>
            <div className="max-h-64 overflow-y-auto pr-1">
              {[false, true].map((script) => (
                <div key={String(script)}>
                  {script ? (
                    <p className="mt-3 mb-1.5 text-[11px] font-semibold text-muted-foreground">
                      {t("rs.fontScript")}
                    </p>
                  ) : null}
                  <div className="grid grid-cols-2 gap-2">
                    {availableReaderFonts()
                      .filter((f) => !!f.script === script)
                      .map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => update({ font: f.id })}
                          style={f.stack ? ({ fontFamily: f.stack } as CSSProperties) : undefined}
                          className={cn(
                            "rounded-lg border px-1 py-2 leading-tight transition",
                            f.script ? "text-[17px]" : "text-[15px]",
                            !f.stack && "font-sans text-sm",
                            prefs.font === f.id
                              ? "border-primary bg-accent text-primary"
                              : "hover:bg-muted",
                          )}
                        >
                          {f.label ?? t("rs.fontOriginal")}
                        </button>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <Label>{t("rs.lineHeight")}</Label>
            <div className="grid grid-cols-3 gap-2">
              {SPACING.map((s) => (
                <button
                  key={s.v}
                  type="button"
                  onClick={() => update({ lineHeight: s.v })}
                  className={cn(
                    "rounded-lg border py-2 text-xs font-semibold transition",
                    prefs.lineHeight === s.v
                      ? "border-primary bg-accent text-primary"
                      : "hover:bg-muted",
                  )}
                >
                  {t(s.key)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label>{t("rs.margins")}</Label>
            <div className="grid grid-cols-3 gap-2">
              {READER_MARGINS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => update({ margin: m })}
                  className={cn(
                    "rounded-lg border py-2 text-xs font-semibold transition",
                    prefs.margin === m ? "border-primary bg-accent text-primary" : "hover:bg-muted",
                  )}
                >
                  {td(`rs.margin.${m}`)}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between text-sm font-semibold">
            {t("rs.justify")}
            <Switch checked={prefs.justify} onCheckedChange={(v) => update({ justify: v })} />
          </label>
        </>
      ) : null}

      {prefs.flow === "paginated" ? (
        <label className="flex items-start justify-between gap-3 text-sm font-semibold">
          <span className="min-w-0">
            {t("rs.spread")}
            <span className="mt-0.5 block text-xs font-normal leading-relaxed text-muted-foreground">
              {t("rs.spreadDesc")}
            </span>
          </span>
          <Switch
            checked={prefs.spread !== false}
            onCheckedChange={(v) => update({ spread: v })}
            className="mt-0.5"
          />
        </label>
      ) : null}

      <label className="flex items-start justify-between gap-3 text-sm font-semibold">
        <span className="min-w-0">
          {t("rs.swipe")}
          <span className="mt-0.5 block text-xs font-normal leading-relaxed text-muted-foreground">
            {t("rs.swipeDesc")}
          </span>
        </span>
        <Switch
          checked={prefs.swipe}
          onCheckedChange={(v) => update({ swipe: v })}
          className="mt-0.5"
        />
      </label>

      <div>
        <Label>{t("rs.theme")}</Label>
        <div className="grid grid-cols-4 gap-2">
          {THEMES.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => update({ theme: id })}
              className="text-center"
              aria-label={t("rs.themeAria", { name: td(`rs.theme.${id}`) })}
            >
              <span
                className={cn(
                  "theme-dot mx-auto grid size-11 place-items-center rounded-full border-2 font-reading text-base font-semibold",
                  prefs.theme === id ? "border-primary ring-2 ring-primary/30" : "border-border",
                )}
                style={
                  {
                    "--dot-bg": `var(--reader-${id}-bg)`,
                    "--dot-fg": `var(--reader-${id}-fg)`,
                  } as CSSProperties
                }
              >
                Aa
              </span>
              <span className="mt-1 block text-[11px] text-muted-foreground">
                {td(`rs.theme.${id}`)}
              </span>
            </button>
          ))}
        </div>
      </div>

      {pdf ? (
        <div>
          <Label>{t("rs.pdfPaper")}</Label>
          <div className="grid grid-cols-5 gap-2">
            {(["same", "white", ...THEMES] as const).map((id) => {
              const on = (prefs.pdfPaper ?? "same") === id;
              const bg =
                id === "same"
                  ? `var(--reader-${prefs.theme}-bg)`
                  : id === "white"
                    ? "#fff"
                    : `var(--reader-${id}-bg)`;
              const fg =
                id === "same"
                  ? `var(--reader-${prefs.theme}-fg)`
                  : id === "white"
                    ? "#111"
                    : `var(--reader-${id}-fg)`;
              const name =
                id === "same"
                  ? t("rs.pdfPaper.same")
                  : id === "white"
                    ? t("rs.pdfPaper.white")
                    : td(`rs.theme.${id}`);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => update({ pdfPaper: id })}
                  className="text-center"
                  aria-label={name}
                >
                  <span
                    className={cn(
                      "theme-dot mx-auto grid size-9 place-items-center rounded-md border-2 font-reading text-sm font-semibold",
                      on ? "border-primary ring-2 ring-primary/30" : "border-border",
                    )}
                    style={{ "--dot-bg": bg, "--dot-fg": fg } as CSSProperties}
                  >
                    Aa
                  </span>
                  <span className="mt-1 block text-[10px] leading-tight text-muted-foreground">
                    {name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div>
        <Label>{t("rs.paper")}</Label>
        <PaperPicker value={prefs.paper} onChange={(paper) => update({ paper })} />
      </div>
    </div>
  );
}
