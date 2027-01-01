import {
  Check,
  ChevronRight,
  Cloud,
  Info,
  Lock,
  Paintbrush,
  RefreshCw,
  Trash2,
  Unlink,
} from "lucide-react";
import { PaperPicker } from "@/components/PaperPicker";
import { useLibrary } from "@/lib/library/store";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { LANGUAGES, useT } from "@/lib/i18n";
import { toast } from "sonner";
import { updateReader, updateSettings, useSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { showVaultDialog } from "./vault-ui";
import { chooseFolder, syncNow, unlinkFolder, useSyncStatus } from "@/lib/sync/engine";
import {
  EVICT_CHOICES,
  getOnDemand,
  setDownloadMode,
  setEvictAfter,
  useOnDemand,
} from "@/lib/sync/ondemand";
import { localeOf } from "@/lib/i18n";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** closes this panel and opens the library style panel */
  onOpenStyle: () => void;
  /** closes this panel and opens the app information */
  onOpenInfo: () => void;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
      {children}
    </h3>
  );
}

/** books on request: what this device keeps of the shared folder (this device only) */
function OnDemandChoices() {
  const { t } = useT();
  const od = useOnDemand();
  const { books } = useLibrary();
  const remote = new Set(od.remote);
  const onDevice = books.filter((b) => !remote.has(b.id)).length;
  const choice = (active: boolean) =>
    cn(
      "rounded-lg border py-2 text-sm font-semibold transition",
      active ? "border-primary bg-accent text-primary" : "hover:bg-muted",
    );
  return (
    <div className="mt-4 border-t pt-3">
      <p className="text-sm font-semibold">{t("dl.mode")}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {(["all", "demand"] as const).map((m) => (
          <button
            key={m}
            type="button"
            className={choice(od.mode === m)}
            onClick={() => {
              setDownloadMode(m);
              void syncNow();
            }}
          >
            {t(`dl.mode.${m}`)}
          </button>
        ))}
      </div>
      {od.mode === "demand" ? (
        <p className="mt-2 text-xs text-muted-foreground">{t("dl.modeHint.demand")}</p>
      ) : null}
      {od.mode === "demand" ? (
        <>
          <p className="mt-3 text-sm font-semibold">{t("dl.evict")}</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {EVICT_CHOICES.map((e) => (
              <button
                key={e}
                type="button"
                className={choice(od.evictAfter === e)}
                onClick={() => {
                  setEvictAfter(e);
                  void syncNow();
                }}
              >
                {t(`dl.evict.${e}`)}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t("dl.evictHint")}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("dl.count", { n: onDevice })}</p>
        </>
      ) : null}
    </div>
  );
}

function SyncSection() {
  const { t, language } = useT();
  const sync = useSyncStatus();
  if (!sync.available) return null;
  const when = (ms: number) =>
    new Intl.DateTimeFormat(localeOf(language), { dateStyle: "short", timeStyle: "short" }).format(
      ms,
    );
  return (
    <section>
      <SectionTitle>{t("sync.title")}</SectionTitle>
      {!sync.linked ? (
        <>
          <button
            type="button"
            onClick={() => void chooseFolder()}
            className="flex w-full items-center gap-3 rounded-lg border px-3 py-3 text-left transition hover:bg-muted"
          >
            <Cloud className="size-4 flex-none text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t("sync.choose")}</span>
              <span className="block text-xs text-muted-foreground">{t("sync.chooseHint")}</span>
            </span>
            <ChevronRight className="size-4 flex-none text-muted-foreground" />
          </button>
          <p className="mt-2 text-xs text-muted-foreground">{t("sync.hint")}</p>
        </>
      ) : (
        <div className="rounded-lg border p-3">
          <p className="flex items-center gap-2 font-semibold">
            <Cloud className="size-4 flex-none text-muted-foreground" />
            <span className="truncate">{sync.folderName}</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {sync.busy
              ? t("sync.busy")
              : sync.lastAt
                ? t("sync.last", { when: when(sync.lastAt) })
                : t("sync.never")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {sync.devices.length
              ? t("sync.also", {
                  names: Array.from(new Set(sync.devices.map((d) => d.name))).join(", "),
                })
              : t("sync.alone")}
          </p>
          {sync.error ? <p className="mt-1 text-xs text-destructive">{t("sync.error")}</p> : null}
          <OnDemandChoices />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={sync.busy}
              onClick={() => void syncNow()}
              className="flex items-center justify-center gap-2 rounded-lg border py-2 text-sm font-semibold transition hover:bg-muted disabled:opacity-50"
            >
              <RefreshCw className={cn("size-4", sync.busy && "animate-spin")} /> {t("sync.now")}
            </button>
            <button
              type="button"
              onClick={() => {
                const n = getOnDemand().remote.length;
                const msg = n
                  ? `${t("sync.unlinkConfirm")}\n\n${t("dl.unlinkWarn", { n })}`
                  : t("sync.unlinkConfirm");
                if (window.confirm(msg)) void unlinkFolder();
              }}
              className="flex items-center justify-center gap-2 rounded-lg border py-2 text-sm font-semibold text-muted-foreground transition hover:bg-muted"
            >
              <Unlink className="size-4" /> {t("sync.unlink")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function OptionsPanel({ open, onOpenChange, onOpenStyle, onOpenInfo }: Props) {
  const settings = useSettings();
  const { t } = useT();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        overlayClassName="bg-foreground/15"
        className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-sm"
      >
        <SheetHeader className="border-b px-5 pb-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] text-left">
          <SheetTitle className="pr-10 font-display text-2xl">{t("opt.title")}</SheetTitle>
          <SheetDescription className="sr-only">{t("opt.subtitle")}</SheetDescription>
        </SheetHeader>

        <div className="space-y-7 px-5 pt-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
          <section>
            <SectionTitle>{t("about.title")}</SectionTitle>
            <button
              type="button"
              onClick={onOpenInfo}
              className="flex w-full items-center gap-3 rounded-lg border px-3 py-3 text-left transition hover:bg-muted"
            >
              <Info className="size-4 flex-none text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t("about.title")}</span>
                <span className="block text-xs text-muted-foreground">{t("about.entryHint")}</span>
              </span>
              <ChevronRight className="size-4 flex-none text-muted-foreground" />
            </button>
          </section>
          <section>
            <SectionTitle>{t("opt.style")}</SectionTitle>
            <button
              type="button"
              onClick={onOpenStyle}
              className="flex w-full items-center gap-3 rounded-lg border px-3 py-3 text-left transition hover:bg-muted"
            >
              <Paintbrush className="size-4 flex-none text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t("opt.style")}</span>
              </span>
              <span className="text-xs font-semibold text-primary">{t("opt.open")}</span>
              <ChevronRight className="size-4 flex-none text-muted-foreground" />
            </button>
          </section>

          <section>
            <SectionTitle>{t("opt.toolbar")}</SectionTitle>
            <div className="space-y-2">
              {(["always", "manual", "hidden"] as const).map((m) => {
                const cur = settings.toolbar as string | undefined;
                const active = (cur === "scroll" ? "manual" : (cur ?? "always")) === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      updateSettings((s) => ({ ...s, toolbar: m }));
                      if (m !== "always" && !active) toast(t("opt.toolbarHiddenHint"));
                    }}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition",
                      active ? "border-primary bg-accent" : "hover:bg-muted",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-sm font-semibold", active && "text-primary")}>
                        {t(`opt.toolbar.${m}`)}
                      </span>
                      {m !== "always" ? (
                        <span className="block text-xs leading-snug text-muted-foreground">
                          {t(`opt.toolbar.${m}Desc`)}
                        </span>
                      ) : null}
                    </span>
                    {active ? <Check className="mt-0.5 size-4 flex-none text-primary" /> : null}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <SectionTitle>{t("opt.barTheme")}</SectionTitle>
            <div className="grid grid-cols-3 gap-2">
              {(["auto", "light", "dark"] as const).map((m) => {
                const active = (settings.barTheme ?? "auto") === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateSettings((s) => ({ ...s, barTheme: m }))}
                    className={cn(
                      "rounded-lg border py-2.5 text-sm font-semibold transition",
                      active ? "border-primary bg-accent text-primary" : "hover:bg-muted",
                    )}
                  >
                    {t(`opt.barTheme.${m}`)}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t("opt.barThemeHint")}</p>
          </section>

          <section>
            <SectionTitle>{t("opt.wall")}</SectionTitle>
            <div className="grid grid-cols-2 gap-2">
              {(["wood", "solid"] as const).map((m) => {
                const active = (settings.wall ?? "wood") === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateSettings((s) => ({ ...s, wall: m }))}
                    className={cn(
                      "rounded-lg border py-2.5 text-sm font-semibold transition",
                      active ? "border-primary bg-accent text-primary" : "hover:bg-muted",
                    )}
                  >
                    {t(`opt.wall.${m}`)}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t("opt.wallHint")}</p>
          </section>

          <section>
            <SectionTitle>{t("opt.paper")}</SectionTitle>
            <PaperPicker
              value={settings.reader.paper}
              onChange={(paper) => updateReader({ paper })}
            />
            <p className="mt-2 text-xs text-muted-foreground">{t("opt.paperHint")}</p>
          </section>

          <SyncSection />

          <section>
            <SectionTitle>{t("opt.language")}</SectionTitle>
            <div className="grid grid-cols-2 gap-2">
              {LANGUAGES.map((l) => {
                const active = settings.language === l.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    lang={l.id}
                    onClick={() => updateSettings((s) => ({ ...s, language: l.id }))}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-sm font-semibold transition",
                      active ? "border-primary bg-accent text-primary" : "hover:bg-muted",
                    )}
                  >
                    <span className="truncate">{l.name}</span>
                    {active ? <Check className="size-4 flex-none" /> : null}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <SectionTitle>{t("vault.section")}</SectionTitle>
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                window.setTimeout(() => showVaultDialog({ kind: "unlock" }), 250);
              }}
              className="flex w-full items-center gap-3 rounded-lg border px-3 py-3 text-left transition hover:bg-muted"
            >
              <Lock className="size-4 flex-none text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t("vault.section")}</span>
                <span className="block text-xs text-muted-foreground">
                  {t("vault.sectionHint")}
                </span>
              </span>
              <ChevronRight className="size-4 flex-none text-muted-foreground" />
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                window.setTimeout(() => showVaultDialog({ kind: "reset" }), 250);
              }}
              className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-muted-foreground transition hover:bg-muted"
            >
              <Trash2 className="size-4 flex-none" />
              <span>{t("vault.reset")}</span>
            </button>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
