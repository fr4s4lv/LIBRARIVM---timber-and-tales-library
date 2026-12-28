import { useNavigate } from "@tanstack/react-router";
import {
  Bookmark as BookmarkIcon,
  ChevronLeft,
  Highlighter,
  List,
  Loader2,
  Lock,
  NotebookPen,
  TriangleAlert,
  Type,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger, PopoverCloseX } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { t as translateNow, useT } from "@/lib/i18n";
import {
  getAnyBookFile,
  getBookSync,
  initLibrary,
  originalBookFile,
  restoreOriginalFile,
  saveBookFile,
  updateBook,
  useLibrary,
} from "@/lib/library/store";
import { keyAtHand, useVault } from "@/lib/library/vault";
import { fetchIfRemote, isRemote, setOpenBook } from "@/lib/sync/ondemand";
import {
  buildDiaryEpub,
  DIARY_STYLE_KEYS,
  entryFile,
  entryIdFromTarget,
  isDiary,
  liveEntries,
  newEntry,
  sealEntries,
  todayIso,
  unlockEntries,
  upsertEntry,
  type DiaryData,
  type DiaryEntry,
  type OpenDiary,
} from "@/lib/library/diary";
import { DiaryEditor } from "./DiaryEditor";
import { DiaryOptions, UnlockDiaryDialog } from "./DiaryPanels";
import type { Bookmark } from "@/lib/library/types";
import { loadPaperTexture, type ReaderPaper } from "@/lib/reader-options";
import { updateReader, useSettings } from "@/lib/settings";
import { readAloud, useReadAloud } from "@/lib/tts/controller";
import { cn } from "@/lib/utils";
import { DamageDialog } from "@/components/library/DamageDialog";
import { VaultDialogs } from "@/components/library/VaultDialogs";
import { AudiobookButton, AudiobookMiniPlayer } from "./Audiobook";
import { ReaderSettings } from "./ReaderSettings";
import { PageScrubber } from "./PageScrubber";
import { PdfToolsPanel } from "./PdfAnnotate";
import { TocPanel } from "./TocPanel";
import type { EngineReady, Location, ReaderHandle, TapZone } from "./types";

const FoliateView = lazy(() => import("./FoliateView"));
const PdfView = lazy(() => import("./PdfView"));

const DARK_THEMES = new Set(["gray", "night"]);

export function ReaderScreen({ bookId }: { bookId: string }) {
  const navigate = useNavigate();
  const { books, ready } = useLibrary();
  const book = books.find((b) => b.id === bookId);
  const globalPrefs = useSettings().reader;
  // a diary keeps its own look (paper, colour, typeface…)
  const diary: DiaryData | null = isDiary(book) ? book.diary : null;
  // (the same object while only the pages change: writing does not restyle the open view)
  const diaryStyle = diary?.style;
  const prefs = useMemo(() => {
    if (!diaryStyle) return globalPrefs;
    const own = Object.fromEntries(
      Object.entries(diaryStyle).filter(([, v]) => v !== undefined),
    ) as Partial<typeof globalPrefs>;
    return { ...globalPrefs, ...own };
  }, [globalPrefs, diaryStyle]);
  // a hidden book closes with its section (e.g. when the app goes to the background)
  const vault = useVault();
  const wasHidden = useRef(false);
  if (book?.hidden) wasHidden.current = true;
  useEffect(() => {
    if (wasHidden.current && vault.view === "closed") void navigate({ to: "/" });
  }, [vault.view, navigate]);
  const { t, td } = useT();

  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [engine, setEngine] = useState<EngineReady | null>(null);
  const [loc, setLoc] = useState<Location | null>(null);
  const [chrome, setChrome] = useState(true);
  const [panelOpen, setPanelOpen] = useState(false);
  const [tab, setTab] = useState<"toc" | "bookmarks">("toc");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pdfToolsOpen, setPdfToolsOpen] = useState(false);
  // PDF: the colour of the paper (white, the background's, or another theme's): light or dark
  const paperTheme = (() => {
    const p = prefs.pdfPaper ?? "same";
    return p === "same" ? prefs.theme : p;
  })();
  const pdfPaperKind =
    paperTheme === "white" ? "white" : DARK_THEMES.has(paperTheme) ? "dark" : "light";
  const pdfPaperStyle =
    paperTheme === "white"
      ? undefined
      : ({ "--pdf-paper": `var(--reader-${paperTheme}-bg)` } as React.CSSProperties);
  const [audioOpen, setAudioOpen] = useState(false);
  const [damageOpen, setDamageOpen] = useState(false);
  const speech = useReadAloud();
  const [zoom, setZoom] = useState(1);
  const [scrub, setScrub] = useState<number | null>(null);
  const handle = useRef<ReaderHandle | null>(null);
  const getSpeechSource = useCallback(() => handle.current?.speech ?? null, []);
  const [initial] = useState(() => getBookSync(bookId)?.progress);
  const initialRef = useRef(initial);
  // last known reading position: a re-opened view (theme or paper change) starts from here
  const latestPos = useRef<{
    cfi?: string | undefined;
    page?: number | undefined;
    fraction?: number | undefined;
  } | null>(null);
  const [paper, setPaper] = useState<{ id: ReaderPaper; url: string | null } | null>(
    prefs.paper === "plain" ? { id: "plain", url: null } : null,
  );

  // the audiobook stops when the book is closed
  useEffect(() => () => readAloud.stop(), []);

  // end of the book, nothing to read, speech not available
  useEffect(() => {
    if (!speech.notice) return;
    toast(td(`tts.${speech.notice}`));
    readAloud.clearNotice();
  }, [speech.notice, td]);

  // load the chosen paper texture; the book is (re)opened only once it is ready
  useEffect(() => {
    if (paper?.id === prefs.paper) return;
    let alive = true;
    loadPaperTexture(prefs.paper)
      .then((url) => alive && setPaper({ id: prefs.paper, url }))
      .catch(() => alive && setPaper({ id: prefs.paper, url: null }));
    return () => {
      alive = false;
    };
  }, [prefs.paper, paper?.id]);

  const [fetching, setFetching] = useState(false);
  // the book open here is never removed by the cleanup of the downloads
  useEffect(() => {
    setOpenBook(bookId);
    return () => setOpenBook(null);
  }, [bookId]);
  useEffect(() => {
    let alive = true;
    (async () => {
      await initLibrary();
      void import("@/lib/sync/engine").then((m) => m.startSync());
      const meta = getBookSync(bookId);
      if (!meta) return alive && setError(translateNow("reader.errNotInLibrary"));
      initialRef.current = meta.progress;
      if (meta.engine === "diary") {
        void updateBook(bookId, { lastOpenedAt: Date.now() });
        return; // its pages are made into a book below
      }
      let file = await getAnyBookFile(bookId);
      if (!file && isRemote(bookId)) {
        // a book on request: its file comes now from the shared folder
        setFetching(true);
        file = (await fetchIfRemote(bookId)) ?? undefined;
        if (!alive) return;
        setFetching(false);
        if (!file) return setError(translateNow("reader.errRemote"));
      }
      if (!alive) return;
      if (!file) return setError(translateNow("reader.errFileMissing"));
      setBlob(file);
      void updateBook(bookId, { lastOpenedAt: Date.now() });
    })();
    return () => {
      alive = false;
    };
  }, [bookId]);

  // ---- diary ----
  // the pages: from the book data, or (with the padlock) decrypted here while it is open
  const [opened, setOpened] = useState<OpenDiary | null>(null);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [editing, setEditing] = useState<DiaryEntry | null>(null);
  const [penOpen, setPenOpen] = useState(false);
  const [diaryRev, setDiaryRev] = useState(0);
  const goToHref = useRef<string | undefined>(undefined);
  const locked = !!diary?.lock;
  const entries: DiaryEntry[] | null = diary
    ? locked
      ? (opened?.entries ?? null)
      : (diary.entries ?? [])
    : null;
  const entriesRef = useRef(entries);
  entriesRef.current = entries;

  // padlock: opened at once if the key is at hand (a moment ago), otherwise the password is asked
  const lockPub = diary?.lock?.pub;
  useEffect(() => {
    if (!locked || opened || !diary?.lock) return;
    const key = keyAtHand(diary.lock.pub);
    if (!key) return setUnlockOpen(true);
    void unlockEntries(diary.lock, key).then((o) => (o ? setOpened(o) : setUnlockOpen(true)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked, opened, lockPub]);

  // a diary with the padlock closes when the app goes to the background
  useEffect(() => {
    if (!locked) return;
    const onHide = () => {
      if (document.visibilityState !== "hidden") return;
      window.setTimeout(() => {
        setEditing(null);
        setOpened(null);
        setBlob(null);
      }, 300);
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [locked]);

  // the pages become a book to read (again after writing); not while a page is being written
  const diaryTitle = book?.title ?? "";
  const ruling = diary?.ruling;
  useEffect(() => {
    if (!diary || !entries || editing) return;
    setBlob(buildDiaryEpub(diaryTitle, diary, entries, prefs.lineHeight));
    setDiaryRev((r) => r + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, editing, diaryTitle, ruling, prefs.lineHeight, !!diary]);

  // an empty diary opens on a new page
  const autoNew = useRef(false);
  useEffect(() => {
    if (!diary || !entries || autoNew.current) return;
    autoNew.current = true;
    if (!liveEntries(entries).length)
      setEditing(newEntry(diary.mode === "days" ? todayIso() : undefined));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!diary, entries]);

  const saveEntries = useCallback(
    async (list: DiaryEntry[]) => {
      const b = getBookSync(bookId);
      if (!isDiary(b)) return;
      if (b.diary.lock) {
        if (!opened?.key) return;
        // shown at once; encrypted and stored right after
        setOpened((o) => (o ? { ...o, entries: list } : o));
        entriesRef.current = list;
        const lock = await sealEntries(b.diary.lock, opened.key, list);
        await updateBook(bookId, (m) => ({ diary: { ...m.diary!, lock } }));
      } else {
        entriesRef.current = list;
        await updateBook(bookId, (m) => ({ diary: { ...m.diary!, entries: list } }));
      }
    },
    [bookId, opened?.key],
  );
  const saveEntry = useCallback(
    (e: DiaryEntry) => void saveEntries(upsertEntry(entriesRef.current ?? [], e)),
    [saveEntries],
  );
  const closeEditor = (e: DiaryEntry) => {
    const empty = !e.text.trim() && !e.title?.trim();
    const known = (entriesRef.current ?? []).some((x) => x.id === e.id);
    if (empty) {
      // nothing written: a page saved a moment ago while typing is taken away again
      if (known)
        void saveEntries(upsertEntry(entriesRef.current ?? [], { ...e, deleted: true, text: "" }));
    } else {
      void saveEntries(upsertEntry(entriesRef.current ?? [], e));
      goToHref.current = `OEBPS/${entryFile(e.id)}.xhtml`;
    }
    setEditing(null);
  };
  const deleteEntry = (e: DiaryEntry) => {
    void saveEntries(
      upsertEntry(entriesRef.current ?? [], {
        ...e,
        deleted: true,
        text: "",
        title: undefined,
        updatedAt: Date.now(),
      }),
    );
    goToHref.current = undefined;
    setEditing(null);
  };
  const currentEntryId = entryIdFromTarget(loc?.tocTarget);
  const currentEntry = currentEntryId
    ? (entries ?? []).find((e) => e.id === currentEntryId && !e.deleted)
    : undefined;
  const writeToday = () => {
    const today = todayIso();
    const existing = liveEntries(entries ?? [])
      .filter((e) => e.date === today)
      .at(-1);
    setEditing(existing ?? newEntry(today));
  };
  const updateLook = useCallback(
    (patch: Partial<typeof prefs>) => {
      if (!diary) return updateReader(patch);
      const own: Record<string, unknown> = {};
      const rest: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(patch))
        ((DIARY_STYLE_KEYS as readonly string[]).includes(k) ? own : rest)[k] = v;
      if (Object.keys(rest).length) updateReader(rest);
      if (Object.keys(own).length)
        void updateBook(bookId, (m) => ({
          diary: { ...m.diary!, style: { ...m.diary!.style, ...own } },
        }));
    },
    [diary, bookId],
  );

  // the bars go away by themselves after 10 quiet seconds (also after a swipe up has shown them),
  // not while one of their panels is open
  const [chromeTick, setChromeTick] = useState(0);
  const touchBars = useCallback(() => setChromeTick((n) => n + 1), []);
  useEffect(() => {
    if (!chrome || !engine || settingsOpen || audioOpen || penOpen || panelOpen || editing) return;
    const id = setTimeout(() => setChrome(false), 10_000);
    return () => clearTimeout(id);
  }, [chrome, engine, settingsOpen, audioOpen, penOpen, panelOpen, editing, chromeTick]);

  // hide chrome a moment after opening, like a real book
  useEffect(() => {
    if (!engine || settingsOpen) return;
    const timer = setTimeout(() => setChrome(false), 2200);
    return () => clearTimeout(timer);
  }, [engine, settingsOpen]);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onRelocate = useCallback(
    (l: Location) => {
      setLoc(l);
      // the page just written was opened: from now on the reader goes where one reads
      goToHref.current = undefined;
      latestPos.current = { cfi: l.cfi, page: l.page, fraction: l.fraction };
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        void updateBook(bookId, {
          progress: { fraction: l.fraction, cfi: l.cfi, page: l.page, label: l.label },
        });
      }, 400);
    },
    [bookId],
  );

  const onTap = useCallback((z: TapZone) => {
    if (z === "left") handle.current?.prev();
    else if (z === "right") handle.current?.next();
    else setChrome((c) => !c);
  }, []);

  const goBack = () => void navigate({ to: "/", viewTransition: true });
  const onSwipe = useCallback(
    (dir: "up" | "down") => {
      if (dir === "up") setChrome(true);
      else void navigate({ to: "/", viewTransition: true });
    },
    [navigate],
  );

  const bookmarks = book?.bookmarks ?? [];
  const current = loc ? bookmarks.find((b) => loc.contains(b)) : undefined;

  const toggleBookmark = async () => {
    if (!loc) return;
    if (current) {
      await updateBook(bookId, (b) => ({
        bookmarks: b.bookmarks.filter((x) => x.id !== current.id),
      }));
      toast(t("reader.bookmarkRemoved"));
      return;
    }
    const excerpt = await handle.current?.excerpt().catch(() => "");
    const bm: Bookmark = {
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      label: loc.page
        ? t("reader.pageN", { n: loc.page })
        : loc.label || t("reader.position", { pct: Math.round(loc.fraction * 100) }),
      excerpt: excerpt || undefined,
      fraction: loc.fraction,
      cfi: loc.cfi,
      page: loc.page,
    };
    await updateBook(bookId, (b) => ({ bookmarks: [...b.bookmarks, bm] }));
    toast.success(t("reader.pageMarked"));
  };

  const pct = Math.round((loc?.fraction ?? 0) * 100);
  const sliderMax = loc?.totalPages ? loc.totalPages : 1000;
  const sliderValue = scrub ?? (loc?.totalPages ? (loc.page ?? 1) : (loc?.fraction ?? 0) * 1000);

  if (ready && !book && !error) {
    return <ReaderMessage message={t("reader.errNotInLibrary")} onBack={goBack} />;
  }
  if (error) return <ReaderMessage message={error} onBack={goBack} />;

  const Engine = book?.engine === "pdf" ? PdfView : FoliateView;

  return (
    <div
      className="reader fixed inset-0 overflow-hidden"
      data-theme={prefs.theme}
      data-pdf-paper={pdfPaperKind}
      data-engine={book?.engine === "pdf" ? "pdf" : "book"}
      data-paper={paper?.id ?? "plain"}
      style={
        {
          "--paper-tex": paper?.url ? `url("${paper.url}")` : "none",
          ...pdfPaperStyle,
        } as React.CSSProperties
      }
    >
      <div className="absolute inset-0">
        {blob && book && paper ? (
          <Suspense fallback={null}>
            <Engine
              key={book.engine === "pdf" ? "pdf" : `${prefs.theme}-${diaryRev}`}
              blob={blob}
              fileName={book.engine === "diary" ? "diario.epub" : book.fileName}
              initial={
                goToHref.current
                  ? { href: goToHref.current }
                  : (latestPos.current ?? initialRef.current)
              }
              prefs={prefs}
              paperUrl={paper.url}
              handleRef={handle}
              onReady={setEngine}
              onRelocate={onRelocate}
              onTap={onTap}
              onSwipe={onSwipe}
              onZoom={setZoom}
              onError={setError}
              onSaveFile={
                book.engine === "pdf"
                  ? (bytes) => saveBookFile(book.id, bytes, "application/pdf")
                  : undefined
              }
              onRestoreOriginal={
                book.engine === "pdf" ? () => restoreOriginalFile(book.id) : undefined
              }
              hasOriginal={
                book.engine === "pdf" ? async () => !!(await originalBookFile(book.id)) : undefined
              }
            />
          </Suspense>
        ) : null}
      </div>

      {/* paper texture: one layer over the whole page, margins included, so it never shows a seam */}
      {book?.engine !== "pdf" && paper?.url ? (
        <div className="paper-overlay" aria-hidden="true" />
      ) : null}

      {!engine ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="flex flex-col items-center gap-3 opacity-70">
            <Loader2 className="size-6 animate-spin" />
            <p className="font-display text-lg">{book?.title ?? t("reader.opening")}</p>
            {fetching ? (
              <>
                <p className="text-sm">{t("reader.downloading")}</p>
                <span className="dl-bar" aria-hidden>
                  <span />
                </span>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* top bar */}
      <header
        onPointerDown={touchBars}
        className={cn(
          "reader-bar safe-top absolute inset-x-0 top-0 z-20 border-b",
          chrome ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-full opacity-0",
        )}
      >
        <div className="flex h-14 items-center gap-1 px-2">
          <button
            type="button"
            className="reader-btn pr-3"
            onClick={goBack}
            aria-label={t("reader.backToLibrary")}
          >
            <ChevronLeft className="size-5" />
            <span className="hidden text-sm font-semibold sm:inline">{t("reader.library")}</span>
          </button>
          <button
            type="button"
            className="reader-btn"
            aria-label={t("reader.toc")}
            onClick={() => {
              setTab("toc");
              setPanelOpen(true);
            }}
          >
            <List className="size-5" />
          </button>
          <div className="min-w-0 flex-1 px-2 text-center">
            <p className="truncate font-display text-lg font-semibold leading-tight">
              {book?.title}
            </p>
            {book?.author ? <p className="truncate text-[11px] opacity-60">{book.author}</p> : null}
          </div>
          {book?.damage ? (
            <button
              type="button"
              className="reader-btn text-amber-400"
              onClick={() => setDamageOpen(true)}
              aria-label={t("warn.badge")}
            >
              <TriangleAlert className="size-5 fill-amber-400 text-amber-950" />
            </button>
          ) : null}
          {diary ? (
            <Popover open={penOpen} onOpenChange={setPenOpen}>
              <PopoverTrigger
                className="reader-btn"
                aria-label={t("diary.write")}
                disabled={!entries}
              >
                <NotebookPen className="size-5" />
              </PopoverTrigger>
              <PopoverContent align="end" className="w-60 p-1.5">
                {diary.mode === "days" ? (
                  <button
                    type="button"
                    className="diary-menu-item"
                    onClick={() => {
                      setPenOpen(false);
                      writeToday();
                    }}
                  >
                    {t("diary.writeToday")}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="diary-menu-item"
                  onClick={() => {
                    setPenOpen(false);
                    setEditing(newEntry(diary.mode === "days" ? todayIso() : undefined));
                  }}
                >
                  {t("diary.newPage")}
                </button>
                {currentEntry ? (
                  <button
                    type="button"
                    className="diary-menu-item"
                    onClick={() => {
                      setPenOpen(false);
                      setEditing(currentEntry);
                    }}
                  >
                    {t("diary.editPage")}
                  </button>
                ) : null}
              </PopoverContent>
            </Popover>
          ) : null}
          {locked ? <Lock className="size-4 opacity-60" aria-label={t("diary.locked")} /> : null}
          {book?.engine === "pdf" && engine ? (
            <Popover open={pdfToolsOpen} onOpenChange={setPdfToolsOpen}>
              <PopoverTrigger className="reader-btn" aria-label={t("pdf.tools")}>
                <Highlighter className="size-5" />
              </PopoverTrigger>
              <PopoverContent align="end" className="relative w-[22rem] max-w-[92vw]">
                {handle.current?.pdfTools ? (
                  <PdfToolsPanel
                    tools={handle.current.pdfTools}
                    onGo={(n) => handle.current?.goTo(n)}
                    onDone={() => setPdfToolsOpen(false)}
                  />
                ) : null}
              </PopoverContent>
            </Popover>
          ) : null}
          <AudiobookButton
            open={audioOpen}
            onOpenChange={setAudioOpen}
            getSource={getSpeechSource}
            disabled={!engine}
          />
          <Popover open={settingsOpen} onOpenChange={setSettingsOpen}>
            <PopoverTrigger className="reader-btn" aria-label={t("reader.settings")}>
              <Type className="size-5" />
            </PopoverTrigger>
            <PopoverContent align="end" className="relative max-h-[75vh] w-80 overflow-y-auto">
              <PopoverCloseX label={t("rs.close")} />
              <ReaderSettings
                prefs={prefs}
                fixedLayout={!!engine?.fixedLayout}
                pdf={book?.engine === "pdf"}
                update={updateLook}
                extra={
                  diary && book ? (
                    <DiaryOptions
                      book={book}
                      diary={diary}
                      entries={entries}
                      onLocked={(o) => setOpened(o)}
                    />
                  ) : undefined
                }
              />
            </PopoverContent>
          </Popover>
          <button
            type="button"
            className="reader-btn"
            onClick={() => void toggleBookmark()}
            aria-label={current ? t("reader.removeBookmark") : t("reader.addBookmark")}
            aria-pressed={!!current}
          >
            <BookmarkIcon className={cn("size-5", current && "bookmark-ribbon fill-current")} />
          </button>
        </div>
      </header>

      {/* ribbon visible even when chrome is hidden */}
      {current && !chrome ? (
        <BookmarkIcon className="bookmark-ribbon pointer-events-none absolute top-0 right-5 z-10 size-7 fill-current" />
      ) : null}

      {/* bottom bar */}
      <footer
        onPointerDown={touchBars}
        className={cn(
          "reader-bar safe-bottom absolute inset-x-0 bottom-0 z-20 border-t",
          chrome ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0",
        )}
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-2 px-5 pt-3 pb-3">
          {prefs.pageScrubber === "thumbs" &&
          book?.engine === "pdf" &&
          loc?.totalPages &&
          handle.current?.pdfTools ? (
            <PageScrubber
              total={loc.totalPages}
              current={loc.page ?? 1}
              thumbnail={handle.current.pdfTools.thumbnail}
              onGo={(n) => handle.current?.goTo(n)}
              label={(n) => t("reader.pageN", { n })}
            />
          ) : (
            <Slider
              min={loc?.totalPages ? 1 : 0}
              max={sliderMax}
              step={1}
              value={[sliderValue]}
              onValueChange={([v]) => setScrub(v ?? null)}
              onValueCommit={([v = 0]) => {
                setScrub(null);
                if (loc?.totalPages) handle.current?.goTo(v);
                else handle.current?.goToFraction(v / 1000);
              }}
              aria-label={t("reader.positionAria")}
            />
          )}
          <div className="flex items-center justify-between gap-3 text-xs opacity-75">
            <span className="truncate">{loc?.page ? (loc.label ?? "") : (loc?.label ?? "")}</span>
            {book?.engine === "pdf" ? (
              <span className="flex flex-none items-center gap-0.5">
                <button
                  type="button"
                  className="reader-btn h-8 min-w-8"
                  onClick={() => handle.current?.zoom?.("out")}
                  disabled={zoom <= 1}
                  aria-label={t("reader.zoomOut")}
                >
                  <ZoomOut className="size-4" />
                </button>
                <button
                  type="button"
                  className="reader-btn h-8 min-w-12 tabular-nums"
                  onClick={() => handle.current?.zoom?.("reset")}
                  aria-label={t("reader.zoomReset")}
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  className="reader-btn h-8 min-w-8"
                  onClick={() => handle.current?.zoom?.("in")}
                  disabled={zoom >= 5}
                  aria-label={t("reader.zoomIn")}
                >
                  <ZoomIn className="size-4" />
                </button>
              </span>
            ) : null}
            <span className="flex-none tabular-nums">
              {scrub != null
                ? loc?.totalPages
                  ? t("reader.pageN", { n: scrub })
                  : `${Math.round(scrub / 10)}%`
                : loc?.totalPages
                  ? `${pct}%`
                  : t("reader.pctRead", { pct })}
            </span>
          </div>
        </div>
      </footer>

      <AudiobookMiniPlayer chrome={chrome} getSource={getSpeechSource} />

      {editing && diary ? (
        <DiaryEditor
          key={editing.id}
          entry={editing}
          mode={diary.mode}
          ruling={diary.ruling}
          prefs={prefs}
          onSave={saveEntry}
          onClose={closeEditor}
          onDelete={deleteEntry}
        />
      ) : null}
      {diary?.lock ? (
        <UnlockDiaryDialog
          open={unlockOpen && !opened}
          title={book?.title ?? ""}
          lock={diary.lock}
          onOpened={(o) => {
            setUnlockOpen(false);
            setOpened(o);
          }}
          onCancel={goBack}
        />
      ) : null}

      <TocPanel
        open={panelOpen}
        onOpenChange={setPanelOpen}
        tab={tab}
        onTabChange={setTab}
        title={book?.title ?? ""}
        toc={engine?.toc ?? []}
        current={loc?.page ?? loc?.tocTarget}
        bookmarks={bookmarks}
        onSelect={(t) => {
          handle.current?.goTo(t);
          setPanelOpen(false);
          setChrome(false);
        }}
        onSelectBookmark={(b) => {
          if (b.page) handle.current?.goTo(b.page);
          else if (b.cfi) handle.current?.goTo(b.cfi);
          else handle.current?.goToFraction(b.fraction);
          setPanelOpen(false);
          setChrome(false);
        }}
        onDeleteBookmark={(b) =>
          void updateBook(bookId, (m) => ({ bookmarks: m.bookmarks.filter((x) => x.id !== b.id) }))
        }
      />
      <DamageDialog
        book={damageOpen ? (book ?? null) : null}
        onClose={() => setDamageOpen(false)}
      />
      {diary ? <VaultDialogs /> : null}
    </div>
  );
}

function ReaderMessage({ message, onBack }: { message: string; onBack: () => void }) {
  const { t } = useT();
  return (
    <div className="reader fixed inset-0 grid place-items-center px-6" data-theme="paper">
      <div className="max-w-sm text-center">
        <p className="font-display text-2xl font-semibold">{message}</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground"
        >
          <ChevronLeft className="size-4" /> {t("reader.backToLibrary")}
        </button>
      </div>
    </div>
  );
}
