import { CalendarDays, Check, Mic, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useT } from "@/lib/i18n";
import { desktop } from "@/lib/desktop";
import {
  formatDiaryDate,
  todayIso,
  type DiaryEntry,
  type DiaryMode,
  type DiaryRuling,
} from "@/lib/library/diary";
import { fontStack } from "@/lib/reader-options";
import { cn } from "@/lib/utils";
import type { ReaderPrefs } from "./types";

/**
 * Writing a diary page: the same paper, colour, typeface and size as the pages read, with the
 * ruling under the text. Saved as one writes (a moment after each pause) and when closing.
 * Dictation is the system's own (keyboard microphone on iPhone/iPad, Win + H on Windows).
 */
export function DiaryEditor({
  entry,
  mode,
  ruling,
  prefs,
  onSave,
  onClose,
  onDelete,
}: {
  entry: DiaryEntry;
  mode: DiaryMode;
  ruling: DiaryRuling;
  prefs: ReaderPrefs;
  onSave: (e: DiaryEntry) => void;
  onClose: (e: DiaryEntry) => void;
  onDelete: (e: DiaryEntry) => void;
}) {
  const { t } = useT();
  const [draft, setDraft] = useState(entry);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const text = useRef<HTMLTextAreaElement>(null);

  const change = (patch: Partial<DiaryEntry>) => {
    dirty.current = true;
    setDraft((d) => ({ ...d, ...patch, updatedAt: Date.now() }));
  };

  // saved a moment after each pause
  useEffect(() => {
    if (!dirty.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      dirty.current = false;
      onSave(draftRef.current);
    }, 700);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [draft, onSave]);

  // the app goes to the background: what was written is saved at once
  useEffect(() => {
    const flush = () => {
      if (document.visibilityState !== "hidden" || !dirty.current) return;
      dirty.current = false;
      onSave(draftRef.current);
    };
    document.addEventListener("visibilitychange", flush);
    return () => document.removeEventListener("visibilitychange", flush);
  }, [onSave]);

  // the cursor at the end of what is already written
  useEffect(() => {
    const el = text.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  const close = () => {
    if (timer.current) clearTimeout(timer.current);
    onClose(draftRef.current);
  };

  const size = (16 * prefs.fontScale) / 100;
  const ink = "color-mix(in srgb, currentColor 20%, transparent)";
  const lines = `linear-gradient(to bottom, transparent calc(var(--lh) - 1px), ${ink} calc(var(--lh) - 1px), ${ink} var(--lh))`;
  const cols = `linear-gradient(to right, transparent calc(var(--lh) - 1px), ${ink} calc(var(--lh) - 1px), ${ink} var(--lh))`;
  const paperStyle = {
    "--lh": `${size * prefs.lineHeight}px`,
    fontFamily: fontStack(prefs.font) ?? "var(--font-reading)",
    fontSize: `${size}px`,
    lineHeight: "var(--lh)",
    textAlign: prefs.justify ? "justify" : "start",
    backgroundImage:
      ruling === "lines" ? lines : ruling === "grid" ? `${lines}, ${cols}` : undefined,
    backgroundSize: ruling === "grid" ? "100% var(--lh), var(--lh) var(--lh)" : "100% var(--lh)",
    backgroundAttachment: "local",
  } as CSSProperties;

  const platform = desktop()?.platform;

  return (
    <div className="diary-editor absolute inset-0 z-40 flex flex-col">
      <header className="reader-bar safe-top flex-none border-b">
        <div className="flex h-14 items-center gap-1 px-2">
          <button
            type="button"
            className="reader-btn pr-3"
            onClick={close}
            aria-label={t("diary.done")}
          >
            <Check className="size-5" />
            <span className="text-sm font-semibold">{t("diary.done")}</span>
          </button>
          <div className="flex min-w-0 flex-1 items-center justify-center gap-1">
            {draft.date ? (
              <label className="relative flex min-w-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold hover:bg-black/5">
                <CalendarDays className="size-4 flex-none opacity-70" />
                <span className="truncate">{formatDiaryDate(draft.date)}</span>
                <input
                  type="date"
                  value={draft.date}
                  onChange={(e) => e.target.value && change({ date: e.target.value })}
                  className="absolute inset-0 cursor-pointer opacity-0"
                  aria-label={t("diary.date")}
                />
              </label>
            ) : (
              <button
                type="button"
                className="reader-btn text-sm"
                onClick={() => change({ date: todayIso() })}
              >
                <CalendarDays className="size-4" /> {t("diary.addDate")}
              </button>
            )}
            {draft.date && mode === "free" ? (
              <button
                type="button"
                className="reader-btn h-8 min-w-8"
                onClick={() => change({ date: undefined })}
                aria-label={t("diary.removeDate")}
              >
                <X className="size-4" />
              </button>
            ) : null}
          </div>
          {confirmDelete ? (
            <span className="flex items-center gap-1 text-sm">
              <button
                type="button"
                className="reader-btn px-3 font-semibold text-destructive"
                onClick={() => onDelete(draftRef.current)}
              >
                {t("diary.deleteYes")}
              </button>
              <button
                type="button"
                className="reader-btn px-3"
                onClick={() => setConfirmDelete(false)}
              >
                {t("diary.deleteNo")}
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="reader-btn"
              onClick={() => setConfirmDelete(true)}
              aria-label={t("diary.deletePage")}
            >
              <Trash2 className="size-5" />
            </button>
          )}
        </div>
      </header>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="mx-auto flex h-full max-w-[44rem] flex-col px-5 pt-5 sm:px-8">
          <input
            value={draft.title ?? ""}
            onChange={(e) => change({ title: e.target.value || undefined })}
            placeholder={t("diary.titlePlaceholder")}
            className="diary-input mb-3 w-full flex-none bg-transparent italic outline-none"
            style={{
              fontFamily: fontStack(prefs.font) ?? "var(--font-reading)",
              fontSize: `${size * 1.12}px`,
            }}
          />
          <textarea
            ref={text}
            value={draft.text}
            onChange={(e) => change({ text: e.target.value })}
            placeholder={t("diary.textPlaceholder")}
            spellCheck
            className={cn(
              "diary-input min-h-0 w-full flex-1 resize-none bg-transparent pb-24 outline-none",
            )}
            style={paperStyle}
          />
        </div>
        <p className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-[11px] opacity-55">
          <Mic className="size-3.5" />
          {platform === "darwin"
            ? t("diary.dictateMac")
            : platform
              ? t("diary.dictateWin")
              : t("diary.dictateIos")}
        </p>
      </div>
    </div>
  );
}
