import {
  Check,
  ChevronDown,
  Headphones,
  Loader2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Popover, PopoverCloseX, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { localeOf, useT } from "@/lib/i18n";
import { setTtsVoice, updateTts, useSettings } from "@/lib/settings";
import { readAloud, useReadAloud, type SleepSetting } from "@/lib/tts/controller";
import type { SpeechSource } from "@/lib/tts/types";
import { primaryLang, useVoices, voicesForLang, type VoiceInfo } from "@/lib/tts/voices";
import { cn } from "@/lib/utils";

type GetSource = () => SpeechSource | null;

function Label({ children }: { children: ReactNode }) {
  return (
    <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
      {children}
    </p>
  );
}

const SLEEP_MINUTES = [15, 30, 45, 60];

function sameSleep(a: SleepSetting, b: SleepSetting) {
  return (
    a.kind === b.kind && (a.kind !== "minutes" || (b.kind === "minutes" && a.minutes === b.minutes))
  );
}

function VoiceRow({
  info,
  selected,
  onPick,
  quality,
}: {
  info: VoiceInfo;
  selected: boolean;
  onPick: () => void;
  quality: string;
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      className={cn(
        "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition",
        selected ? "border-primary bg-accent text-primary" : "hover:bg-muted",
      )}
    >
      <span className="min-w-0 flex-1 truncate font-semibold">
        {info.sex === "female" ? "♀ " : info.sex === "male" ? "♂ " : ""}
        {info.name}
      </span>
      <span className="flex-none text-[10px] uppercase tracking-wider opacity-60">
        {info.lang.replace("_", "-")} · {quality}
      </span>
      {selected ? <Check className="size-4 flex-none" /> : null}
    </button>
  );
}

function AudiobookPanel({ getSource }: { getSource: GetSource }) {
  const { t, td, language } = useT();
  const snap = useReadAloud();
  const settings = useSettings();
  const voices = useVoices();
  const [others, setOthers] = useState(false);
  const [rateDrag, setRateDrag] = useState<number | null>(null);
  const [pitchDrag, setPitchDrag] = useState<number | null>(null);

  const source = getSource();
  const lang = source?.language() || settings.language;
  const primary = primaryLang(lang);
  const mine = useMemo(() => voicesForLang(voices, lang), [voices, lang]);
  const rest = useMemo(() => voices.filter((v) => !mine.includes(v)), [voices, mine]);
  const sexCount = useMemo(
    () => ({
      female: mine.filter((v) => v.sex === "female").length,
      male: mine.filter((v) => v.sex === "male").length,
    }),
    [mine],
  );
  const saved = settings.tts.voices[primary];
  const savedExists = !!saved && voices.some((v) => v.uri === saved);
  const rate = rateDrag ?? settings.tts.rate;
  const pitch = pitchDrag ?? settings.tts.pitch;
  const active = snap.status !== "idle";
  const hasPremium = mine.some((v) => v.quality !== "standard");

  const pick = (uri: string | null) => {
    setTtsVoice(primary, uri);
    readAloud.preview(lang);
  };

  const sleepOptions: { s: SleepSetting; label: string }[] = [
    { s: { kind: "off" }, label: t("tts.sleep.off") },
    ...SLEEP_MINUTES.map((m) => ({
      s: { kind: "minutes", minutes: m } as SleepSetting,
      label: t("tts.sleep.min", { n: m }),
    })),
    ...(source?.hasChapters
      ? [{ s: { kind: "chapter" } as SleepSetting, label: t("tts.sleep.chapter") }]
      : []),
  ];
  const sleepAt =
    snap.sleepEndsAt != null
      ? new Intl.DateTimeFormat(localeOf(language), { hour: "2-digit", minute: "2-digit" }).format(
          snap.sleepEndsAt,
        )
      : null;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!source}
          onClick={() => source && readAloud.toggle(source)}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {snap.status === "loading" ? (
            <Loader2 className="size-4 animate-spin" />
          ) : snap.status === "playing" ? (
            <Pause className="size-4" />
          ) : (
            <Play className="size-4" />
          )}
          {snap.status === "playing"
            ? t("tts.pause")
            : snap.status === "paused"
              ? t("tts.resume")
              : t("tts.start")}
        </button>
        {active ? (
          <>
            <button
              type="button"
              className="grid size-11 place-items-center rounded-full border hover:bg-muted"
              aria-label={t("tts.prev")}
              onClick={() => void readAloud.skip(-1)}
            >
              <SkipBack className="size-4" />
            </button>
            <button
              type="button"
              className="grid size-11 place-items-center rounded-full border hover:bg-muted"
              aria-label={t("tts.next")}
              onClick={() => void readAloud.skip(1)}
            >
              <SkipForward className="size-4" />
            </button>
            <button
              type="button"
              className="grid size-11 place-items-center rounded-full border hover:bg-muted"
              aria-label={t("tts.stop")}
              onClick={() => readAloud.stop()}
            >
              <Square className="size-4" />
            </button>
          </>
        ) : null}
      </div>

      <div>
        <Label>
          {t("tts.speed")} · {rate.toFixed(2)}×
        </Label>
        <Slider
          min={0.6}
          max={2}
          step={0.05}
          value={[rate]}
          onValueChange={([v]) => setRateDrag(v ?? null)}
          onValueCommit={([v]) => {
            setRateDrag(null);
            if (v) {
              updateTts({ rate: v });
              readAloud.refresh();
            }
          }}
          aria-label={t("tts.speed")}
        />
      </div>

      <div>
        <Label>
          {t("tts.pitch")} · {pitch.toFixed(2)}
        </Label>
        <Slider
          min={0.8}
          max={1.2}
          step={0.05}
          value={[pitch]}
          onValueChange={([v]) => setPitchDrag(v ?? null)}
          onValueCommit={([v]) => {
            setPitchDrag(null);
            if (v) {
              updateTts({ pitch: v });
              readAloud.refresh();
            }
          }}
          aria-label={t("tts.pitch")}
        />
      </div>

      <div>
        <Label>{t("tts.gender")}</Label>
        <div className="mb-3 flex gap-2">
          {(["auto", "female", "male"] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                updateTts({ gender: g });
                readAloud.preview(lang);
              }}
              className={cn(
                "flex-1 rounded-lg border px-3 py-2 text-xs font-semibold transition",
                settings.tts.gender === g
                  ? "border-primary bg-accent text-primary"
                  : "hover:bg-muted",
              )}
            >
              {td(`tts.gender.${g}`)}
              {g === "auto" ? "" : ` (${sexCount[g]})`}
            </button>
          ))}
        </div>
        {settings.tts.gender !== "auto" && sexCount[settings.tts.gender] === 0 ? (
          <p className="-mt-1 mb-3 text-xs leading-relaxed text-amber-700 dark:text-amber-400">
            {t(settings.tts.gender === "female" ? "tts.noFemale" : "tts.noMale")}
          </p>
        ) : null}
        <Label>{t("tts.voice")}</Label>
        {voices.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("tts.noVoices")}</p>
        ) : (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => pick(null)}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-semibold transition",
                !savedExists ? "border-primary bg-accent text-primary" : "hover:bg-muted",
              )}
            >
              <span className="min-w-0 flex-1">{t("tts.voiceAuto")}</span>
              {!savedExists ? <Check className="size-4 flex-none" /> : null}
            </button>
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-0.5">
              {mine.map((v) => (
                <VoiceRow
                  key={v.uri}
                  info={v}
                  selected={saved === v.uri}
                  onPick={() => pick(v.uri)}
                  quality={td(`tts.quality.${v.quality}`)}
                />
              ))}
            </div>
            {rest.length ? (
              <>
                <button
                  type="button"
                  onClick={() => setOthers((o) => !o)}
                  className="flex w-full items-center justify-between px-1 pt-1 text-xs font-semibold text-muted-foreground"
                >
                  {t("tts.otherLangs")}
                  <ChevronDown className={cn("size-4 transition", others && "rotate-180")} />
                </button>
                {others ? (
                  <div className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
                    {rest.map((v) => (
                      <VoiceRow
                        key={v.uri}
                        info={v}
                        selected={saved === v.uri}
                        onPick={() => pick(v.uri)}
                        quality={td(`tts.quality.${v.quality}`)}
                      />
                    ))}
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          {t("tts.voicesFound", { all: voices.length, mine: mine.length })}
        </p>
        {!hasPremium ? (
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t("tts.tip")}</p>
        ) : null}
      </div>

      <label className="flex items-start gap-3 rounded-lg border p-3">
        <Switch
          checked={settings.tts.skipNotes}
          onCheckedChange={(v) => updateTts({ skipNotes: v })}
          className="mt-0.5"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{t("tts.skipNotes")}</span>
          <span className="block text-xs leading-relaxed text-muted-foreground">
            {t("tts.skipNotesDesc")}
          </span>
        </span>
      </label>

      <div>
        <Label>{t("tts.sleep")}</Label>
        <div className="flex flex-wrap gap-2">
          {sleepOptions.map(({ s, label }) => (
            <button
              key={label}
              type="button"
              onClick={() => readAloud.setSleep(s)}
              className={cn(
                "rounded-lg border px-3 py-2 text-xs font-semibold transition",
                sameSleep(snap.sleep, s)
                  ? "border-primary bg-accent text-primary"
                  : "hover:bg-muted",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {sleepAt ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {t("tts.sleepAt", { time: sleepAt })}
          </p>
        ) : null}
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">{t("tts.note")}</p>
    </div>
  );
}

/** Headphones button of the top bar, with the audiobook settings. */
export function AudiobookButton({
  open,
  onOpenChange,
  getSource,
  disabled,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  getSource: GetSource;
  disabled?: boolean;
}) {
  const { t } = useT();
  const snap = useReadAloud();
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        className="reader-btn"
        aria-label={t("tts.title")}
        data-active={snap.status !== "idle"}
        disabled={disabled}
      >
        <Headphones className="size-5" />
      </PopoverTrigger>
      <PopoverContent align="end" className="relative max-h-[80vh] w-80 overflow-y-auto">
        <PopoverCloseX label={t("rs.close")} />
        <AudiobookPanel getSource={getSource} />
      </PopoverContent>
    </Popover>
  );
}

/** Small player that stays on screen while the book is being read, even with the bars hidden. */
export function AudiobookMiniPlayer({
  chrome,
  getSource,
}: {
  chrome: boolean;
  getSource: GetSource;
}) {
  const { t } = useT();
  const snap = useReadAloud();
  if (snap.status === "idle") return null;
  const playing = snap.status === "playing";
  const toggle = () => {
    const source = getSource();
    if (playing) readAloud.pause();
    else if (source) readAloud.toggle(source);
  };
  return (
    <div
      className="pointer-events-none absolute inset-x-0 z-30 flex justify-center px-3 transition-[bottom] duration-300"
      style={{
        bottom: chrome
          ? "calc(env(safe-area-inset-bottom) + 6rem)"
          : "calc(env(safe-area-inset-bottom) + 1rem)",
      }}
    >
      <div className="reader-bar pointer-events-auto flex max-w-full items-center gap-1 rounded-full border px-2 py-1.5 shadow-lg">
        <button
          type="button"
          className="reader-btn"
          aria-label={t("tts.prev")}
          onClick={() => void readAloud.skip(-1)}
        >
          <SkipBack className="size-5" />
        </button>
        <button
          type="button"
          className="reader-btn"
          aria-label={playing ? t("tts.pause") : t("tts.resume")}
          onClick={toggle}
        >
          {snap.status === "loading" ? (
            <Loader2 className="size-5 animate-spin" />
          ) : playing ? (
            <Pause className="size-5" />
          ) : (
            <Play className="size-5" />
          )}
        </button>
        <button
          type="button"
          className="reader-btn"
          aria-label={t("tts.next")}
          onClick={() => void readAloud.skip(1)}
        >
          <SkipForward className="size-5" />
        </button>
        <button
          type="button"
          className="reader-btn"
          aria-label={t("tts.stop")}
          onClick={() => readAloud.stop()}
        >
          <Square className="size-4" />
        </button>
        <p className="hidden min-w-0 max-w-[18rem] truncate px-2 text-xs opacity-70 sm:block">
          {snap.sentence || t("tts.reading")}
        </p>
      </div>
    </div>
  );
}
