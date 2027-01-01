import { Switch } from "@/components/ui/switch";
import { Check, Columns3, LibraryBig, Smartphone, BookImage, Square, Tablet } from "lucide-react";
import type { CSSProperties } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import {
  STYLES,
  finishCssVars,
  finishesFor,
  getFinish,
  getStyle,
  getVariant,
  type ShelfStyle,
} from "@/lib/bookcase/catalog";
import { BOOKS_PER_SHELF_RANGE, type DeviceClass } from "@/lib/bookcase/shelf";
import { spinesSupported } from "@/lib/bookcase/spines";
import { desktop } from "@/lib/desktop";
import { useT } from "@/lib/i18n";
import { booksPerShelfFor, perShelfKey, updateSettings, useSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  device: DeviceClass;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
      {children}
    </h3>
  );
}

export function StylePanel({ open, onOpenChange, device }: Props) {
  const settings = useSettings();
  const { t, td } = useT();
  const styleDef = getStyle(settings.style);
  // the models listed by name only, two per row (as for the photographed ones)
  const compact = true;
  const variant = getVariant(settings.style, settings.variant[settings.style]);
  const finish = getFinish(
    settings.style,
    settings.finish[settings.style],
    settings.variant[settings.style],
  );

  const setStyle = (style: ShelfStyle) => updateSettings((s) => ({ ...s, style }));
  const setVariant = (id: string) =>
    updateSettings((s) => ({ ...s, variant: { ...s.variant, [s.style]: id } }));
  const setFinish = (id: string) =>
    updateSettings((s) => ({ ...s, finish: { ...s.finish, [s.style]: id } }));
  const setPerShelf = (d: DeviceClass, n: number) =>
    updateSettings((s) => {
      // each bookcase (style and model) keeps its own number
      const k = perShelfKey(s);
      return { ...s, perShelfFor: { ...s.perShelfFor, [k]: { ...s.perShelfFor?.[k], [d]: n } } };
    });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        overlayClassName="bg-foreground/15"
        className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-sm"
      >
        <SheetHeader className="border-b px-5 pb-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] text-left">
          <SheetTitle className="pr-10 font-display text-2xl">{t("style.title")}</SheetTitle>
          <SheetDescription className="sr-only">{t("style.title")}</SheetDescription>
        </SheetHeader>

        <div className="space-y-7 px-5 pt-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
          <section>
            <SectionTitle>{t("style.section")}</SectionTitle>
            <div className="grid grid-cols-2 gap-2">
              {STYLES.map((s) => {
                const f = getFinish(s.id, settings.finish[s.id], settings.variant[s.id]);
                const active = s.id === settings.style;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStyle(s.id)}
                    className={cn(
                      "overflow-hidden rounded-lg border-2 text-left transition",
                      active
                        ? "border-primary shadow-md"
                        : "border-transparent hover:border-border",
                    )}
                  >
                    <div className="swatch h-14" style={finishCssVars(f) as CSSProperties} />
                    <div className="bg-card px-2 py-1.5">
                      <p className="font-display text-base font-semibold leading-none">
                        {td(`cat.style.${s.id}`)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{td(`cat.style.${styleDef.id}.d`)}</p>
          </section>

          <section>
            <SectionTitle>{t("style.variant")}</SectionTitle>
            {/* Classico realistico: tutte foto di mobili veri, la descrizione non aggiunge nulla */}
            <div className={compact ? "grid grid-cols-2 gap-1.5" : "space-y-1.5"}>
              {styleDef.variants.map((v) => {
                const active = v.id === variant.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVariant(v.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg border px-3 text-left transition",
                      compact ? "py-2" : "py-2.5",
                      active ? "border-primary bg-accent" : "hover:bg-muted",
                    )}
                  >
                    <div className="flex-1">
                      <p className={cn("font-semibold", compact && "text-sm leading-tight")}>
                        {td(`cat.variant.${v.id}`)}
                      </p>
                      {compact ? null : (
                        <p className="text-xs text-muted-foreground">
                          {td(`cat.variant.${v.id}.d`)}
                        </p>
                      )}
                    </div>
                    {active ? <Check className="size-4 text-primary" /> : null}
                  </button>
                );
              })}
            </div>
          </section>

          {settings.style === "fotorealistico" ? (
            <section>
              <SectionTitle>{t("style.bays")}</SectionTitle>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    [false, t("style.bays.one"), Square],
                    [true, t("style.bays.two"), Columns3],
                  ] as const
                ).map(([two, label, Icon]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => updateSettings((s) => ({ ...s, doubleBay: two }))}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-semibold transition",
                      (settings.doubleBay ?? desktop() === null) === two
                        ? "border-primary bg-accent text-primary"
                        : "hover:bg-muted",
                    )}
                  >
                    <Icon className="size-4" /> {label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{t("style.bays.d")}</p>
              <label className="mt-3 flex items-center justify-between gap-3 text-sm font-semibold">
                {t("style.fit")}
                <Switch
                  checked={!!settings.fitScreen}
                  onCheckedChange={(on) => updateSettings((s) => ({ ...s, fitScreen: on }))}
                />
              </label>
            </section>
          ) : null}

          <section>
            <SectionTitle>
              {settings.style === "moderno" ? t("style.finish") : t("style.wood")}
            </SectionTitle>
            <div className="grid grid-cols-3 items-start gap-3">
              {finishesFor(settings.style, variant.id).map((f) => {
                const active = f.id === finish.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFinish(f.id)}
                    className="group text-center"
                  >
                    <div
                      className={cn(
                        "swatch mx-auto aspect-square w-full rounded-xl border-2 shadow-sm transition",
                        active
                          ? "border-primary ring-2 ring-primary/30"
                          : "border-border group-hover:scale-[1.03]",
                      )}
                      style={finishCssVars(f) as CSSProperties}
                    />
                    <p
                      className={cn(
                        "mt-1 line-clamp-2 h-8 text-xs leading-4",
                        active ? "font-bold text-primary" : "text-muted-foreground",
                      )}
                    >
                      {td(`cat.finish.${f.id}`)}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <SectionTitle>{t("style.view")}</SectionTitle>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["covers", t("style.view.covers"), BookImage],
                  ["spines", t("style.view.spines"), LibraryBig],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateSettings((s) => ({ ...s, shelfView: id }))}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-semibold transition",
                    settings.shelfView === id
                      ? "border-primary bg-accent text-primary"
                      : "hover:bg-muted",
                  )}
                >
                  <Icon className="size-4" /> {label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {settings.shelfView === "spines" && !spinesSupported(settings.style, variant.id)
                ? t("style.view.unsupported")
                : settings.shelfView === "spines"
                  ? t("style.view.spinesHint")
                  : t("style.view.coversHint")}
            </p>
          </section>

          <section>
            <SectionTitle>{t("style.perShelf")}</SectionTitle>
            <div className="space-y-4">
              {(["phone", "tablet"] as DeviceClass[]).map((d) => {
                const r = BOOKS_PER_SHELF_RANGE[d];
                const value = booksPerShelfFor(settings, d);
                const Icon = d === "phone" ? Smartphone : Tablet;
                return (
                  <div
                    key={d}
                    className={cn(
                      "rounded-lg border px-3 py-3",
                      d === device ? "border-primary bg-accent/60" : "",
                    )}
                  >
                    <div className="mb-3 flex items-center gap-2">
                      <Icon className="size-4 text-muted-foreground" />
                      <p className="flex-1 text-sm font-semibold">
                        {d === "phone" ? t("style.onPhone") : t("style.onTablet")}
                        {d === device ? (
                          <span className="ml-2 text-xs font-normal text-primary">
                            {t("style.thisDevice")}
                          </span>
                        ) : null}
                      </p>
                      <span className="font-display text-2xl font-semibold tabular-nums leading-none">
                        {value}
                      </span>
                    </div>
                    <Slider
                      min={r.min}
                      max={r.max}
                      step={1}
                      value={[value]}
                      onValueChange={([n]) => setPerShelf(d, n ?? value)}
                      aria-label={d === "phone" ? t("style.phoneAria") : t("style.tabletAria")}
                    />
                    <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
                      <span>{r.min}</span>
                      <span>{r.max}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t("style.perShelf.own")}</p>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
