import { usableFormats, windowShape } from "@/lib/bookcase/photo-whole";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowDownToLine,
  ArrowDownUp,
  ArrowUpToLine,
  BookHeart,
  BookPlus,
  CircleHelp,
  CloudDownload,
  CloudOff,
  Eye,
  EyeOff,
  Heart,
  Trash2,
  Check,
  ChevronLeft,
  MoreHorizontal,
  Landmark,
  ChevronDown,
  Pencil,
  Plus,
  Search,
  Cloud,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { toast } from "sonner";
import { Bookcase } from "@/components/bookcase/Bookcase";
import { desktop } from "@/lib/desktop";
import { CollectionShelves } from "@/components/bookcase/CollectionShelves";
import { Shelves } from "@/components/bookcase/Shelves";
import { SpineShelves } from "@/components/bookcase/SpineShelves";
import { ReorderContext, useReorder, type DropPlace } from "@/components/bookcase/reorder";
import { collectionSort, manualSort, moveIds, orderAfterMove } from "@/lib/library/order";
import { spinesSupported } from "@/lib/bookcase/spines";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useDeviceClass } from "@/hooks/use-device-class";
import { localeOf, t as translateNow, tn as translateNowPlural, useT } from "@/lib/i18n";
import { finishCssVars, getFinish, getVariant } from "@/lib/bookcase/catalog";
import { SUPPORTED_LABELS } from "@/lib/library/formats";
import { importWithToasts } from "@/lib/library/import-ui";
import {
  createCollection,
  deleteCollection,
  getLibrarySnapshot,
  removeBook,
  renameBook,
  renameCollection,
  setBookInCollection,
  setCollectionOrder,
  updateBook,
  updateBooks,
  useLibrary,
} from "@/lib/library/store";
import type { BookMeta, Collection } from "@/lib/library/types";
import { booksPerShelfFor, setLibrarySort, useSettings, type LibrarySort } from "@/lib/settings";
import { BookInfoDialog, BookRenameDialog } from "./BookDialogs";
import { BookCoverDialog, CollectionCoverDialog } from "./CoverDialog";
import { DamageDialog } from "./DamageDialog";
import {
  BookCollectionsDialog,
  CollectionBooksDialog,
  CollectionNameDialog,
} from "./CollectionDialogs";
import { pickBooksNative } from "@/lib/library/incoming";
import { InfoPanel } from "./InfoPanel";
import { OptionsPanel } from "./OptionsPanel";
import { StylePanel } from "./StylePanel";
import { VaultDialogs } from "./VaultDialogs";
import { requestHide, requestUnhide, requestUnhideMany, showVaultDialog } from "./vault-ui";
import { activeSlot, hideBook, lockVault, useVault } from "@/lib/library/vault";
import { refreshDiaryCover } from "@/lib/library/diary";
import { setStatusBarHidden } from "@/lib/screen-chrome";
import { NewDiaryDialog } from "./NewDiaryDialog";
import { chooseFolder, downloadBooks, useSyncStatus } from "@/lib/sync/engine";
import { useOnDemand } from "@/lib/sync/ondemand";
import { onAndroidBack } from "@/lib/android-back";
import { removeOne } from "@/lib/sync/download-ui";

type Filter = "all" | "favorites" | "reading" | "collections";
type Sort = LibrarySort;

/** a window clearly wider than tall (computers): room for two bookcases side by side */
function useWideWindow() {
  const [wide, setWide] = useState(false);
  const [w, setW] = useState(0);
  useEffect(() => {
    const update = () => {
      setWide(window.innerWidth > window.innerHeight * 1.3);
      setW(window.innerWidth);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return { wide, w };
}

/** the bar light or dark: as chosen, or as the device's theme (and following it when it changes) */
function useBarTheme(choice: "auto" | "light" | "dark" | undefined): "light" | "dark" {
  const query = "(prefers-color-scheme: dark)";
  // read after the first render: the page is prepared without knowing the device's theme
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(query);
    const on = () => setDark(mq.matches);
    on();
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return choice === "light"
    ? "light"
    : choice === "dark"
      ? "dark"
      : dark === false
        ? "light"
        : "dark";
}

/** the window's shape, as the bookcase sees it (it may change photo, or bays, when it changes) */
function useWindowShape() {
  const [shape, setShape] = useState(windowShape);
  useEffect(() => {
    // on iPhone and iPad the window's size can arrive late after a rotation: looked at again shortly after
    let late = 0;
    const on = () => {
      setShape(windowShape());
      window.clearTimeout(late);
      late = window.setTimeout(() => setShape(windowShape()), 350);
    };
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    return () => {
      window.clearTimeout(late);
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
    };
  }, []);
  return shape;
}

export function LibraryScreen() {
  const navigate = useNavigate();
  const settings = useSettings();
  const { t, language } = useT();
  const { books, collections, ready } = useLibrary();
  // the hidden books are in `books` only while their section is open, and then only there
  const vault = useVault();
  const sync = useSyncStatus();
  const inVault = vault.view !== "closed";
  const libBooks = useMemo(() => books.filter((b) => !b.hidden), [books]);
  const device = useDeviceClass();
  const { wide, w: windowW } = useWideWindow();
  const shape = useWindowShape();
  // two bays: on by default on iPhone and iPad (in landscape), a choice on computers
  const allowDouble = settings.doubleBay ?? desktop() === null;
  const fitScreen = settings.fitScreen ?? false;
  const spines =
    settings.shelfView === "spines" &&
    spinesSupported(settings.style, settings.variant[settings.style]);
  const variant = getVariant(settings.style, settings.variant[settings.style]);
  const finish = getFinish(
    settings.style,
    settings.finish[settings.style],
    settings.variant[settings.style],
  );
  // Realistico with the photo's own shelves: as many books per shelf as fit its height; the
  // measures come from the bookcase (the photo, and its format, are chosen there)
  const [band, setBand] = useState<{
    per: number;
    u: number;
    bays: number;
    p: number;
    th: number;
    gap: number;
    /** the most books a bay takes with covers still of a readable size */
    cap: number;
  } | null>(null);
  const photoShelves =
    settings.style === "fotorealistico" && !!(finish.photo?.bands || finish.photo?.whole);
  // the photographed formats usable in this window (as the bookcase chooses them)
  const whole =
    settings.style === "fotorealistico" &&
    usableFormats(
      finish.photo?.whole,
      shape,
      allowDouble || !!finish.photo?.whole?.some((f) => f.bay),
    ).length > 0;
  // no photo with two bays: two photographed pieces joined, in a wide window
  const twin =
    allowDouble && settings.style === "fotorealistico" && !whole && shape === "wide" && wide;
  const bandOn = photoShelves && band;
  // the chosen number of books per shelf (per bay), but never fewer than the photo's shelves
  // allow: a cover is never taller than its compartment
  // the chosen number of books per shelf (per bay); with fewer than fit, a cover never grows taller
  // than its compartment (see --book-max-w)
  // (never so many that the covers get tiny: a narrow bay of a bookcase built to fill the window)
  const perBay = Math.min(booksPerShelfFor(settings, device), band?.cap ?? 99);
  // no photo of two bays but the middle pieces (Ionic): as many bays as the window takes
  const midBays =
    twin && !finish.photo?.twin && finish.photo?.mid
      ? Math.max(2, Math.min(4, Math.round(windowW / 560)))
      : 0;
  const bays = whole ? (band?.bays ?? 1) : midBays || (twin ? 2 : 1);
  const perShelf = perBay * bays;
  // the spines on the photo's shelves: as tall as the books of a compartment; with two bays, a
  // run of books on each side of the middle column
  const spineH = bandOn ? (band.p - band.th) * band.u * 0.86 : undefined;
  const tw = twin && !whole ? finish.photo?.twin : undefined;
  const spineSplit =
    bandOn && bays > 1 ? (whole ? band.gap : (tw?.cw ?? 0)) * band.u + 2 : undefined;
  const photoKey = `${settings.style}/${variant.id}/${finish.id}`;

  const [filter, setFilter] = useState<Filter>("all");
  const filters: [Filter, string][] = [
    ["all", t("lib.tab.all")],
    ["reading", t("lib.tab.reading")],
    ["favorites", t("lib.tab.favorites")],
    ["collections", t("lib.tab.collections")],
  ];
  const sort: Sort = settings.librarySort ?? "recent";
  const setSort = setLibrarySort;
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set<string>());
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [editing, setEditing] = useState(false);
  // Android: Back leaves the edit mode
  useEffect(
    () =>
      editing
        ? onAndroidBack(() => {
            setEditing(false);
            return true;
          })
        : undefined,
    [editing],
  );
  // ---- the toolbar: always there, shown/hidden with a touch on LIBRARIVM (manual), or hidden
  // (the bookcase on the whole screen; a touch on LIBRARIVM brings it back for a few seconds) ----
  const rawMode = settings.toolbar as string | undefined;
  const toolbarMode: "always" | "manual" | "hidden" =
    rawMode === "hidden"
      ? "hidden"
      : rawMode === "manual" || rawMode === "scroll"
        ? "manual"
        : "always";
  const [peek, setPeek] = useState(false);
  const [barMoving, setBarMoving] = useState(false);
  const keepBar = searching || editing;
  const barHidden = !keepBar && toolbarMode !== "always" && !peek;

  useEffect(() => setPeek(false), [toolbarMode]);

  // while the bar slides, what sticks out of it is cut (no jump at the end)
  const firstBar = useRef(true);
  useEffect(() => {
    if (firstBar.current) {
      firstBar.current = false;
      return;
    }
    setBarMoving(true);
    const id = window.setTimeout(() => setBarMoving(false), 360);
    return () => window.clearTimeout(id);
  }, [barHidden]);

  // hidden: brought back by a touch, the bar goes away again after 10 quiet seconds
  // (not while a menu, a panel or a dialog opened from it is on screen)
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    if (toolbarMode !== "hidden" || !peek) return;
    let id = 0;
    const arm = () => {
      window.clearTimeout(id);
      id = window.setTimeout(() => {
        const busy = document.querySelector(
          "[role=dialog], [role=menu], [data-radix-popper-content-wrapper]",
        );
        if (busy || header.current?.contains(document.activeElement)) arm();
        else setPeek(false);
      }, 10_000);
    };
    arm();
    const el = header.current;
    el?.addEventListener("pointerdown", arm);
    return () => {
      window.clearTimeout(id);
      el?.removeEventListener("pointerdown", arm);
    };
  }, [toolbarMode, peek]);

  // Mac and Windows: the mouse at the top edge of the screen brings the bar back
  useEffect(() => {
    if (toolbarMode === "always") return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.clientY <= 6) setPeek(true);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [toolbarMode]);

  // iPhone/iPad: on the whole screen the status bar (time, battery) goes away too
  useEffect(() => {
    setStatusBarHidden(barHidden);
  }, [barHidden]);
  useEffect(() => () => setStatusBarHidden(false), []);

  const onCrownTap = toolbarMode === "always" ? undefined : () => setPeek((p) => !p);
  const [styleOpen, setStyleOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  // iPhone/iPad: the Files picker; elsewhere the file field
  const openImport = () => {
    if (!pickBooksNative()) fileInput.current?.click();
  };
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [minRows, setMinRows] = useState(4);
  const [openCollectionId, setOpenCollectionId] = useState<string | null>(null);
  const [newCollectionOpen, setNewCollectionOpen] = useState(false);
  const [newDiaryOpen, setNewDiaryOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [pickBooksOpen, setPickBooksOpen] = useState(false);
  const [bookForCollections, setBookForCollections] = useState<BookMeta | null>(null);
  const [bookForInfo, setBookForInfo] = useState<BookMeta | null>(null);
  const [bookForRename, setBookForRename] = useState<BookMeta | null>(null);
  const [bookForCover, setBookForCover] = useState<BookMeta | null>(null);
  const [bookForDamage, setBookForDamage] = useState<BookMeta | null>(null);
  const [collectionForCover, setCollectionForCover] = useState<Collection | null>(null);
  const openCollection = openCollectionId
    ? collections.find((c) => c.id === openCollectionId)
    : undefined;
  const showCollectionList = filter === "collections" && !openCollection;
  const fileInput = useRef<HTMLInputElement>(null);
  const interiorRef = useRef<HTMLDivElement>(null);

  // PDFs imported before get the first page as cover (runs once, in the background)
  useEffect(() => {
    if (!ready) return;
    void import("@/lib/sync/engine").then((m) => m.startSync());
    void import("@/lib/library/covers").then((m) => m.refreshPdfCovers());
  }, [ready]);

  // fill the visible bookcase with shelves, like the first iBooks
  useEffect(() => {
    const el = interiorRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const pad = w >= 600 ? 56 : 28;
      const gap = w >= 600 ? 22 : 14;
      if (photoShelves) {
        const box = el.closest<HTMLElement>(".bookcase");
        const cs = box ? getComputedStyle(box) : null;
        const num = (k: string) => (cs ? parseFloat(cs.getPropertyValue(k)) : NaN);
        const u = num("--u");
        const p = num("--pb-p");
        if (u > 0 && p > 0) {
          const th = num("--pb-th") || 0;
          const s0 = num("--pb-s0") || 0;
          // widened (Ionic, Corinthian): the whole interior is one compartment
          const bayW = (box?.dataset["wide"] !== undefined ? w : num("--pb-w") * u) - pad;
          const bookH = (p - th) * u * 0.82;
          // a cover never taller than its compartment, whatever number of books is chosen
          el.style.setProperty("--book-max-w", `${Math.floor(bookH / 1.5)}px`);
          setBand({
            per: Math.max(2, Math.ceil((bayW + gap) / (bookH / 1.5 + gap))),
            u,
            bays: Number(box?.dataset["bays"] ?? 1) || 1,
            p,
            th,
            gap: num("--pb-gap") || 0,
            // only in a bookcase built bay by bay to fill a wide window, whose bays can be narrow;
            // elsewhere the number chosen is kept as it is
            cap:
              box?.dataset["span"] !== undefined
                ? Math.max(2, Math.floor((num("--pb-w") * u - pad + gap) / (72 + gap)))
                : 99,
          });
          setMinRows(Math.max(2, Math.ceil((h - s0 * u) / (p * u)) + 1));
          return;
        }
      }
      el.style.removeProperty("--book-max-w");
      const cell = (w - pad - gap * (perShelf - 1)) / perShelf;
      const rowH = cell * 1.5 + (w >= 600 ? 68 : 50);
      setMinRows(Math.max(2, Math.ceil(h / Math.max(60, rowH))));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    // the bookcase can change format (one bay or two, another photo) after the interior has
    // already taken its size: measure again when its measures change
    const box = el.closest<HTMLElement>(".bookcase");
    const mo = new MutationObserver(() => requestAnimationFrame(measure));
    if (box) mo.observe(box, { attributes: true, attributeFilter: ["style", "data-bays"] });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [perShelf, photoShelves, photoKey, shape]);

  // entering or leaving the hidden section starts from a clean view
  useEffect(() => {
    setFilter("all");
    setOpenCollectionId(null);
    setEditing(false);
    setSearching(false);
    setQuery("");
  }, [inVault]);

  // the books in the chosen order (in a collection, the manual order is the collection's own)
  const sortBooks = useCallback(
    (list: BookMeta[]) => {
      if (sort === "manual")
        return openCollection ? collectionSort(list, openCollection.bookIds) : manualSort(list);
      return [...list].sort((a, b) => {
        if (sort === "title") return a.title.localeCompare(b.title, localeOf(language));
        if (sort === "author")
          return (a.author || "~").localeCompare(b.author || "~", localeOf(language));
        if (sort === "added") return b.addedAt - a.addedAt;
        return (b.lastOpenedAt ?? b.addedAt) - (a.lastOpenedAt ?? a.addedAt);
      });
    },
    [sort, openCollection, language],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = inVault ? (vault.view === "open" ? books.filter((b) => b.hidden) : []) : libBooks;
    const list = base.filter((b) => {
      if (filter === "collections" && !openCollection?.bookIds.includes(b.id)) return false;
      if (filter === "favorites" && !b.favorite) return false;
      if (
        filter === "reading" &&
        !((b.progress?.fraction ?? 0) > 0 && (b.progress?.fraction ?? 0) < 0.995)
      )
        return false;
      if (q && !`${b.title} ${b.author}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return sortBooks(list);
  }, [books, libBooks, inVault, vault.view, filter, query, openCollection, sortBooks]);

  // ── order by hand ──────────────────────────────────────────────────────────────────────────
  // all the books of the place on screen (library, hidden section or collection), in the order shown
  const fullList = useCallback(() => {
    const base = inVault ? books.filter((b) => b.hidden) : libBooks;
    if (openCollection) {
      const inside = new Set(openCollection.bookIds);
      return sortBooks(base.filter((b) => inside.has(b.id)));
    }
    return sortBooks(base);
  }, [books, libBooks, inVault, openCollection, sortBooks]);

  const applyMove = useCallback(
    (place: DropPlace) => {
      const full = fullList();
      if (openCollection) {
        void setCollectionOrder(
          openCollection.id,
          moveIds(
            full.map((b) => b.id),
            place.moving,
            place.beforeId,
            place.afterId,
          ),
        );
      } else {
        const changes = orderAfterMove(full, place.moving, place.beforeId, place.afterId);
        void updateBooks(new Map([...changes].map(([id, order]) => [id, { order }])));
      }
      if (sort !== "manual") {
        setSort("manual");
        toast(translateNow("lib.manualOn"));
      }
    },
    [fullList, openCollection, sort, setSort],
  );

  const toggleSelected = useCallback((id: string) => {
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const reorder = useReorder({
    enabled: editing && !showCollectionList,
    order: visible.map((b) => b.id),
    selected,
    onTap: toggleSelected,
    onDrop: applyMove,
  });
  const preview = reorder.preview;
  // while dragging, the shelves already show the books where they would land
  const shown = useMemo(() => {
    if (!preview) return visible;
    const ids = moveIds(
      visible.map((b) => b.id),
      preview.moving,
      preview.beforeId,
      preview.afterId,
    );
    const byId = new Map(visible.map((b) => [b.id, b]));
    return ids.map((id) => byId.get(id)!);
  }, [visible, preview]);
  const reorderState = useMemo(
    () => ({ selected, lifted: new Set(preview?.moving ?? []) }),
    [selected, preview],
  );

  useEffect(() => {
    if (!editing) setSelected(new Set());
  }, [editing]);
  useEffect(() => {
    setSelected(new Set());
  }, [openCollectionId, filter, inVault]);

  const selectedBooks = visible.filter((b) => selected.has(b.id));
  const moveSelected = (where: "top" | "bottom") => {
    const ids = selectedBooks.map((b) => b.id);
    const rest = fullList().filter((b) => !selected.has(b.id));
    applyMove(
      where === "top"
        ? { moving: ids, beforeId: rest[0]?.id ?? null, afterId: null }
        : { moving: ids, beforeId: null, afterId: rest[rest.length - 1]?.id ?? null },
    );
  };
  const favoriteSelected = () => {
    const on = !selectedBooks.every((b) => b.favorite);
    void updateBooks(new Map(selectedBooks.map((b) => [b.id, { favorite: on }])));
  };
  // into the hidden books (from the library) or back out of them (from the hidden section)
  const hideSelected = () => {
    if (!selectedBooks.length) return;
    const list = selectedBooks;
    if (inVault) {
      if (list.length === 1) void requestUnhide(list[0]!);
      else void requestUnhideMany(list);
      setSelected(new Set());
    } else requestHide(list, () => setSelected(new Set()));
  };
  // books on request: download the selected ones, or remove their downloads
  const od = useOnDemand();
  const selectedFiles = selectedBooks.filter((b) => !b.hidden && b.engine !== "diary");
  const anyInCloud = selectedFiles.some((b) => od.remote.includes(b.id));
  const canRemove = selectedFiles.some((b) => !od.remote.includes(b.id));
  const downloadSelected = async () => {
    const ids = selectedFiles.filter((b) => od.remote.includes(b.id)).map((b) => b.id);
    const n = await downloadBooks(ids);
    if (n < ids.length) toast.error(t("dl.failedSome", { n: ids.length - n }));
    else toast.success(t("dl.doneSome", { n }));
  };
  const removeSelected = async () => {
    const list = selectedFiles.filter((b) => !od.remote.includes(b.id));
    let n = 0;
    for (const b of list) if (await removeOne(b.id, true)) n++;
    if (n < list.length) toast.error(t("dl.removedSomeNot", { n: list.length - n }));
    else toast.success(t("dl.removedSome", { n }));
  };
  const deleteSelected = () => {
    if (!selectedBooks.length) return;
    if (!window.confirm(t("confirm.deleteBooks", { n: selectedBooks.length }))) return;
    for (const b of selectedBooks) void removeBook(b.id);
    setSelected(new Set());
  };

  const visibleCollections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? collections.filter((c) => c.name.toLowerCase().includes(q)) : collections;
  }, [collections, query]);

  const runImport = useCallback((files: File[]) => importWithToasts(files), []);

  const openBook = (b: BookMeta) => {
    void navigate({ to: "/leggi/$bookId", params: { bookId: b.id }, viewTransition: true });
  };
  const toggleFavorite = (b: BookMeta) => void updateBook(b.id, { favorite: !b.favorite });
  const deleteBook = (b: BookMeta) => {
    if (window.confirm(t("confirm.deleteBook", { title: b.title }))) {
      void removeBook(b.id);
      toast(t("toast.deleted", { title: b.title }));
    }
  };

  const removeFromOpenCollection = (b: BookMeta) => {
    if (openCollection) void setBookInCollection(openCollection.id, b.id, false);
  };
  const removeOpenCollection = () => {
    if (!openCollection) return;
    if (window.confirm(t("confirm.deleteCollection", { name: openCollection.name }))) {
      void deleteCollection(openCollection.id);
      setOpenCollectionId(null);
      toast(t("toast.collectionDeleted", { name: openCollection.name }));
    }
  };

  const shellVars = finishCssVars(finish) as CSSProperties;
  const barTheme = useBarTheme(settings.barTheme);
  const empty = ready && libBooks.length === 0 && !inVault;
  const noMatches =
    ready && !inVault && libBooks.length > 0 && visible.length === 0 && !showCollectionList;
  const vaultEmpty = inVault && visible.length === 0;

  return (
    <div
      className="bookcase-shell safe-bottom fixed inset-0 flex flex-col"
      data-bar-hidden={barHidden || undefined}
      data-tone={finish.tone}
      data-style={settings.style}
      data-bar-theme={barTheme}
      data-wall={settings.wall === "solid" ? "solid" : undefined}
      style={shellVars}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void runImport(Array.from(e.dataTransfer.files));
      }}
    >
      <div
        className="toolbar-wrap relative z-20 flex-none"
        data-hidden={barHidden || undefined}
        data-moving={barMoving || undefined}
      >
        <div className="toolbar-clip">
          <header
            ref={header}
            className="toolbar-surface safe-top relative z-20"
            data-shelf={`${settings.style}-${variant.id}`}
          >
            <div className="toolbar-row1 flex items-center gap-2">
              {searching ? (
                <div className="flex flex-1 items-center gap-2">
                  <Search className="size-4 opacity-70" />
                  <input
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t("lib.searchPlaceholder")}
                    className="h-9 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:opacity-60"
                  />
                  <button
                    type="button"
                    className="toolbar-btn"
                    onClick={() => {
                      setQuery("");
                      setSearching(false);
                    }}
                    aria-label={t("lib.closeSearch")}
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ) : inVault ? (
                <div className="grid min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <div className="flex min-w-0 items-center justify-start gap-2">
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={lockVault}
                      aria-label={t("vault.back")}
                    >
                      <ChevronLeft className="size-4" />
                      <span className="hidden sm:inline">{t("vault.back")}</span>
                    </button>
                    {vault.view === "open" && visible.length > 0 ? (
                      <button
                        type="button"
                        className="toolbar-btn"
                        onClick={() => setSearching(true)}
                        aria-label={t("lib.search")}
                      >
                        <Search className="size-4" />
                      </button>
                    ) : null}
                  </div>
                  <h1 className="truncate text-center font-display text-[1.3rem] font-semibold tracking-wide">
                    {t("vault.section")}
                  </h1>
                  <div className="flex min-w-0 items-center justify-end gap-2">
                    {vault.view === "open" && visible.length > 0 ? (
                      <button
                        type="button"
                        className="toolbar-btn"
                        data-active={editing}
                        onClick={() => setEditing((e) => !e)}
                        aria-label={editing ? t("lib.endEdit") : t("lib.edit")}
                      >
                        {editing ? <Check className="size-4" /> : <Pencil className="size-4" />}
                      </button>
                    ) : null}
                    {vault.view === "open" && libBooks.length > 0 ? (
                      <button
                        type="button"
                        className="toolbar-btn"
                        onClick={() => showVaultDialog({ kind: "addBooks" })}
                        aria-label={t("vault.addBooks")}
                      >
                        <BookPlus className="size-4" />
                      </button>
                    ) : null}
                    {vault.view === "open" ? (
                      <button
                        type="button"
                        className="toolbar-btn"
                        onClick={() => showVaultDialog({ kind: "settings" })}
                        aria-label={t("vault.settings")}
                      >
                        <ShieldCheck className="size-4" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => showVaultDialog({ kind: "guide" })}
                      aria-label={t("vault.guide")}
                      title={t("vault.guide")}
                    >
                      <CircleHelp className="size-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
                  {/* una riga sola: opzioni e stile, i filtri al centro, poi ricerca, ordine,
                      modifica e aggiungi (il nome è inciso sul mobile) */}
                  <button
                    type="button"
                    className="toolbar-btn"
                    onClick={() => setOptionsOpen(true)}
                    aria-label={t("lib.options")}
                  >
                    <SlidersHorizontal className="size-4" />
                  </button>
                  <button
                    type="button"
                    className="toolbar-btn"
                    onClick={() => setStyleOpen(true)}
                    aria-label={t("lib.styleAria")}
                  >
                    <Landmark className="size-4" />
                  </button>
                  {libBooks.length > 0 ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger className="toolbar-btn" aria-label={t("lib.sort")}>
                        <ArrowDownUp className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="start"
                        className="bar-menu"
                        data-bar-theme={barTheme}
                      >
                        <DropdownMenuLabel>{t("lib.sortBy")}</DropdownMenuLabel>
                        <DropdownMenuRadioGroup
                          value={sort}
                          onValueChange={(v) => setSort(v as Sort)}
                        >
                          <DropdownMenuRadioItem value="recent">
                            {t("lib.sort.recent")}
                          </DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="added">
                            {t("lib.sort.added")}
                          </DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="title">
                            {t("lib.sort.title")}
                          </DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="author">
                            {t("lib.sort.author")}
                          </DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="manual">
                            {t("lib.sort.manual")}
                          </DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                  <div className="flex min-w-0 flex-1 justify-center">
                    {libBooks.length > 0 ? (
                      <>
                        <div className="segmented bar-tabs" role="tablist">
                          {filters.map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              role="tab"
                              aria-selected={filter === id}
                              data-active={filter === id}
                              onClick={() => {
                                setFilter(id);
                                setOpenCollectionId(null);
                              }}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        {/* sul telefono i filtri in un menu a tendina */}
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            className="toolbar-btn toolbar-pick"
                            aria-label={t("lib.filter")}
                          >
                            {filters.find(([id]) => id === filter)?.[1]}
                            <ChevronDown className="toolbar-chev" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="center"
                            className="bar-menu min-w-[11rem]"
                            data-bar-theme={barTheme}
                          >
                            <DropdownMenuRadioGroup
                              value={filter}
                              onValueChange={(v) => {
                                setFilter(v as Filter);
                                setOpenCollectionId(null);
                              }}
                            >
                              {filters.map(([id, label]) => (
                                <DropdownMenuRadioItem key={id} value={id}>
                                  {label}
                                </DropdownMenuRadioItem>
                              ))}
                            </DropdownMenuRadioGroup>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </>
                    ) : null}
                  </div>
                  {libBooks.length > 0 ? (
                    <>
                      <button
                        type="button"
                        className="toolbar-btn"
                        onClick={() => setSearching(true)}
                        aria-label={t("lib.search")}
                      >
                        <Search className="size-4" />
                      </button>

                      <button
                        type="button"
                        className="toolbar-btn"
                        data-active={editing}
                        onClick={() => setEditing((e) => !e)}
                        aria-label={editing ? t("lib.endEdit") : t("lib.edit")}
                      >
                        {editing ? <Check className="size-4" /> : <Pencil className="size-4" />}
                      </button>
                    </>
                  ) : null}
                  <DropdownMenu>
                    <DropdownMenuTrigger className="toolbar-btn" aria-label={t("lib.importAria")}>
                      <Plus className="size-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="bar-menu" data-bar-theme={barTheme}>
                      <DropdownMenuItem onSelect={() => openImport()}>
                        <BookPlus className="size-4" /> {t("lib.importBooks")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => window.setTimeout(() => setNewDiaryOpen(true), 0)}
                      >
                        <BookHeart className="size-4" /> {t("diary.new")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )}
            </div>
            {filter === "collections" && openCollection ? (
              <div className="flex items-center gap-1 px-3 pb-2.5 sm:px-5">
                <button
                  type="button"
                  className="toolbar-btn"
                  onClick={() => setOpenCollectionId(null)}
                  aria-label={t("lib.backToCollections")}
                >
                  <ChevronLeft className="size-4" />
                  <span className="hidden sm:inline">{t("lib.tab.collections")}</span>
                </button>
                <h2 className="min-w-0 flex-1 truncate text-center font-display text-lg font-semibold">
                  {openCollection.name}
                </h2>
                <button
                  type="button"
                  className="toolbar-btn"
                  onClick={() => setPickBooksOpen(true)}
                  aria-label={t("lib.addRemoveBooks")}
                >
                  <BookPlus className="size-4" />
                  <span className="hidden sm:inline">{t("lib.books")}</span>
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger className="toolbar-btn" aria-label={t("lib.moreActions")}>
                    <MoreHorizontal className="size-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onSelect={() => window.setTimeout(() => setRenameOpen(true), 0)}
                    >
                      {t("lib.rename")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() =>
                        window.setTimeout(() => setCollectionForCover(openCollection), 0)
                      }
                    >
                      {t("book.changeCover")}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onSelect={removeOpenCollection}
                    >
                      {t("lib.deleteCollection")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ) : null}
          </header>
        </div>
      </div>

      <Bookcase
        ref={interiorRef}
        style={settings.style}
        variant={variant}
        finish={finish}
        onCrownTap={onCrownTap}
        revealStrip={barHidden}
        double={twin}
        perBay={perBay}
        bays={midBays || undefined}
        allowDouble={allowDouble}
        fit={fitScreen}
      >
        {showCollectionList ? (
          <CollectionShelves
            collections={visibleCollections}
            books={books}
            perShelf={perShelf}
            minRows={minRows}
            onOpen={(c) => setOpenCollectionId(c.id)}
            onCreate={() => setNewCollectionOpen(true)}
            onEditCover={(c) => window.setTimeout(() => setCollectionForCover(c), 0)}
          />
        ) : (
          <ReorderContext.Provider value={reorderState}>
            <div {...reorder.handlers} className={editing ? "reorder-area" : undefined}>
              {spines ? (
                <SpineShelves
                  books={shown}
                  perShelf={perShelf}
                  split={spineSplit}
                  spineHeight={spineH}
                  minRows={minRows}
                  editing={editing}
                  onOpen={openBook}
                  onToggleFavorite={toggleFavorite}
                  onDelete={deleteBook}
                  onManageCollections={(b) => window.setTimeout(() => setBookForCollections(b), 0)}
                  onShowInfo={(b) => window.setTimeout(() => setBookForInfo(b), 0)}
                  onRename={(b) => window.setTimeout(() => setBookForRename(b), 0)}
                  onChangeCover={(b) => window.setTimeout(() => setBookForCover(b), 0)}
                  onShowDamage={(b) => setBookForDamage(b)}
                  scope={openCollection?.id ?? "lib"}
                  onRemoveFromCollection={openCollection ? removeFromOpenCollection : undefined}
                  collectionName={openCollection?.name}
                />
              ) : (
                <Shelves
                  books={shown}
                  perShelf={perShelf}
                  minRows={minRows}
                  editing={editing}
                  onOpen={openBook}
                  onToggleFavorite={toggleFavorite}
                  onDelete={deleteBook}
                  onManageCollections={(b) => window.setTimeout(() => setBookForCollections(b), 0)}
                  onShowInfo={(b) => window.setTimeout(() => setBookForInfo(b), 0)}
                  onRename={(b) => window.setTimeout(() => setBookForRename(b), 0)}
                  onChangeCover={(b) => window.setTimeout(() => setBookForCover(b), 0)}
                  onShowDamage={(b) => setBookForDamage(b)}
                  scope={openCollection?.id ?? "lib"}
                  onRemoveFromCollection={openCollection ? removeFromOpenCollection : undefined}
                  collectionName={openCollection?.name}
                />
              )}
            </div>
          </ReorderContext.Provider>
        )}
      </Bookcase>

      {editing && !showCollectionList ? (
        <div className="reorder-bar" role="toolbar" aria-label={t("lib.selection")}>
          {selectedBooks.length ? (
            <>
              <span className="reorder-bar-count">
                {t("lib.selected", { n: selectedBooks.length })}
              </span>
              <button
                type="button"
                onClick={() => moveSelected("top")}
                aria-label={t("lib.moveTop")}
              >
                <ArrowUpToLine className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => moveSelected("bottom")}
                aria-label={t("lib.moveBottom")}
              >
                <ArrowDownToLine className="size-4" />
              </button>
              <button type="button" onClick={favoriteSelected} aria-label={t("book.addFav")}>
                <Heart
                  className={
                    selectedBooks.every((b) => b.favorite) ? "size-4 fill-current" : "size-4"
                  }
                />
              </button>
              <button
                type="button"
                onClick={hideSelected}
                aria-label={inVault ? t("vault.unhide") : t("vault.hide")}
              >
                {inVault ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
              </button>
              {sync.linked && anyInCloud ? (
                <button
                  type="button"
                  onClick={() => void downloadSelected()}
                  aria-label={t("dl.download")}
                >
                  <CloudDownload className="size-4" />
                </button>
              ) : sync.linked && canRemove ? (
                <button
                  type="button"
                  onClick={() => void removeSelected()}
                  aria-label={t("dl.remove")}
                >
                  <CloudOff className="size-4" />
                </button>
              ) : null}
              <button
                type="button"
                className="text-destructive"
                onClick={deleteSelected}
                aria-label={t("book.delete")}
              >
                <Trash2 className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                aria-label={t("lib.deselect")}
              >
                <X className="size-4" />
              </button>
            </>
          ) : (
            <span className="reorder-bar-hint">{t("lib.reorderHint")}</span>
          )}
        </div>
      ) : null}

      {empty ? (
        <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center px-6">
          <div className="plaque pointer-events-auto w-full max-w-sm px-6 py-6 text-center">
            <div className="mb-3 flex justify-between">
              <span className="plaque-screw" />
              <span className="plaque-screw" />
            </div>
            <h2 className="font-display text-3xl font-semibold">{t("lib.emptyTitle")}</h2>
            <p className="mt-2 text-sm opacity-80">{t("lib.emptyText")}</p>
            <button
              type="button"
              onClick={() => openImport()}
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground shadow-lg transition hover:brightness-110"
            >
              <Plus className="size-4" /> {t("lib.importBooks")}
            </button>
            <button
              type="button"
              onClick={() => setNewDiaryOpen(true)}
              className="mt-2 ml-2 inline-flex h-11 items-center gap-2 rounded-full border border-current/25 px-5 font-semibold transition hover:bg-black/10"
            >
              <BookHeart className="size-4" /> {t("diary.new")}
            </button>
            <p className="mt-4 text-[11px] leading-relaxed opacity-70">
              {SUPPORTED_LABELS.join(" · ")}
            </p>
            {sync.available && !sync.linked ? (
              <div className="mt-4 border-t border-current/15 pt-4">
                <button
                  type="button"
                  onClick={() => void chooseFolder()}
                  className="inline-flex h-11 items-center gap-2 rounded-full border-2 border-current/40 px-5 text-sm font-semibold transition hover:bg-black/10"
                >
                  <Cloud className="size-4" /> {t("sync.linkButton")}
                </button>
                <p className="mt-2 text-[11px] leading-relaxed opacity-70">
                  {t("sync.linkButtonHint")}
                </p>
              </div>
            ) : null}
            <div className="mt-3 flex justify-between">
              <span className="plaque-screw" />
              <span className="plaque-screw" />
            </div>
          </div>
        </div>
      ) : null}

      {vaultEmpty ? (
        <div className="pointer-events-none absolute inset-x-0 top-36 z-30 grid place-items-center px-6">
          <div className="plaque w-full max-w-sm px-6 py-5 text-center">
            <h2 className="font-display text-2xl font-semibold">
              {query ? t("lib.noMatch", { q: query }) : t("vault.empty")}
            </h2>
            {query ? null : <p className="mt-2 text-sm opacity-80">{t("vault.emptyHint")}</p>}
          </div>
        </div>
      ) : null}

      {noMatches ? (
        <div className="pointer-events-none absolute inset-x-0 top-40 z-30 grid place-items-center px-6">
          <div className="plaque px-5 py-3 text-center text-sm font-semibold">
            {query
              ? t("lib.noMatch", { q: query })
              : filter === "favorites"
                ? t("lib.noFavorites")
                : filter === "collections"
                  ? t("lib.emptyCollection")
                  : t("lib.noReading")}
          </div>
        </div>
      ) : null}

      {dragging ? (
        <div className="pointer-events-none absolute inset-3 z-40 grid place-items-center rounded-2xl border-4 border-dashed border-gilt bg-chrome/60">
          <p className="font-display text-3xl font-semibold text-chrome-foreground">
            {t("lib.drop")}
          </p>
        </div>
      ) : null}

      <input
        ref={fileInput}
        type="file"
        multiple
        // no "accept": the iOS picker greys out the formats it does not know (MOBI, AZW3…); the type is checked after
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          void runImport(files);
        }}
      />
      <StylePanel open={styleOpen} onOpenChange={setStyleOpen} device={device} />
      <VaultDialogs />
      <OptionsPanel
        open={optionsOpen}
        onOpenChange={setOptionsOpen}
        onOpenStyle={() => {
          setOptionsOpen(false);
          window.setTimeout(() => setStyleOpen(true), 200);
        }}
        onOpenInfo={() => {
          setOptionsOpen(false);
          window.setTimeout(() => setInfoOpen(true), 200);
        }}
      />
      <InfoPanel open={infoOpen} onOpenChange={setInfoOpen} />
      <CollectionNameDialog
        open={newCollectionOpen}
        onOpenChange={setNewCollectionOpen}
        title={t("col.new")}
        description={t("col.newDesc")}
        confirmLabel={t("col.create")}
        onSubmit={(name) => {
          void createCollection(name).then((c) => {
            if (c) setOpenCollectionId(c.id);
          });
        }}
      />
      <CollectionNameDialog
        open={renameOpen}
        onOpenChange={setRenameOpen}
        title={t("col.renameTitle")}
        initial={openCollection?.name ?? ""}
        confirmLabel={t("col.save")}
        onSubmit={(name) => {
          if (openCollection) void renameCollection(openCollection.id, name);
        }}
      />
      <CollectionBooksDialog
        collection={openCollection}
        books={books}
        open={pickBooksOpen}
        onOpenChange={setPickBooksOpen}
      />
      <BookInfoDialog book={bookForInfo} onClose={() => setBookForInfo(null)} />
      <DamageDialog book={bookForDamage} onClose={() => setBookForDamage(null)} />
      <CollectionCoverDialog
        collection={collectionForCover}
        onClose={() => setCollectionForCover(null)}
      />
      <BookCoverDialog
        book={bookForCover}
        scope={openCollection?.id ?? "lib"}
        onClose={() => setBookForCover(null)}
      />
      <BookRenameDialog
        book={bookForRename}
        onClose={() => setBookForRename(null)}
        onSubmit={(b, name) => {
          void renameBook(b.id, name).then(() =>
            b.engine === "diary" ? refreshDiaryCover(b.id) : undefined,
          );
          toast.success(t("toast.renamed"));
        }}
      />
      <NewDiaryDialog
        open={newDiaryOpen}
        onOpenChange={setNewDiaryOpen}
        onCreated={(b) => {
          // created from inside the hidden section: it goes there
          const slot = activeSlot();
          if (slot)
            void hideBook(b, slot).then(() => {
              const shown = getLibrarySnapshot().books.find((x) => x.id === b.id);
              if (shown) openBook(shown);
            });
          else openBook(b);
        }}
      />
      <BookCollectionsDialog
        book={bookForCollections}
        collections={collections}
        onClose={() => setBookForCollections(null)}
      />
    </div>
  );
}
