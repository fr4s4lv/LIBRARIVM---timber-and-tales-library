import {
  BookOpen,
  Check,
  CloudDownload,
  FolderPlus,
  Heart,
  Lock,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useOnDemand } from "@/lib/sync/ondemand";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import {
  hash01,
  packSpines,
  spineDirection,
  spineShelfHeight,
  spineAuthor,
  spineSize,
  type SpineDirection,
  type SpineSize,
} from "@/lib/bookcase/spines";
import { useT } from "@/lib/i18n";
import { useSpineColors } from "@/lib/library/cover-color";
import { coverKey, useCoverUrl } from "@/lib/library/store";
import type { BookMeta } from "@/lib/library/types";
import { useSettings } from "@/lib/settings";
import { BookMenu, FallbackCover, type BookActions } from "./BookCover";
import { useReorderState } from "./reorder";

type Props = Omit<BookActions, "book"> & {
  books: BookMeta[];
  perShelf: number;
  /** two bays (Realistico, campata doppia): width of the middle column between them, in px */
  split?: number | undefined;
  /** height of the tallest spines (Realistico: from the photo's compartments), in px */
  spineHeight?: number | undefined;
  minRows: number;
};

/** space between two spines, px */
const GAP = 2;

/** Leather and cloth colours for the books without a cover picture. */
const BINDINGS = [
  { bg: "#6b2a24", fg: "#e9cf8a", accent: "#3a1512" },
  { bg: "#273a5c", fg: "#e9cf8a", accent: "#141f33" },
  { bg: "#2f4b3a", fg: "#e9cf8a", accent: "#18281e" },
  { bg: "#b48a4a", fg: "#2a1d10", accent: "#7a5a2c" },
  { bg: "#4e2a43", fg: "#e9cf8a", accent: "#2a1424" },
  { bg: "#e4dac4", fg: "#3a2a1c", accent: "#9b7b52" },
  { bg: "#3a312b", fg: "#e9cf8a", accent: "#1d1814" },
  { bg: "#7d3b1f", fg: "#f1dfb3", accent: "#4a2010" },
];

function useBookCover(book: BookMeta, scope: string) {
  const localRatio = book.coverOverrides?.[scope];
  const url = useCoverUrl(book.id, book.hasCover, book.coverVersion, {
    key: localRatio ? coverKey(book.id, scope) : book.id,
    rev: book.coverRev,
  });
  const ratio = Math.min(1.62, Math.max(1.25, localRatio ?? book.coverRatio ?? 1.5));
  return { url, ratio };
}

function Spine({
  book,
  size,
  dir,
  active,
  editing,
  scope,
  actions,
  register,
}: {
  book: BookMeta;
  size: SpineSize;
  dir: SpineDirection;
  active: boolean;
  editing: boolean;
  scope: string;
  actions: Omit<BookActions, "book" | "editing" | "scope">;
  register: (id: string, el: HTMLButtonElement | null) => void;
}) {
  const { t } = useT();
  const { url } = useBookCover(book, scope);
  const picked = useSpineColors(url);
  const colors = picked ?? BINDINGS[Math.floor(hash01(book.title, 7) * BINDINGS.length)]!;
  const fontSize = Math.max(8, Math.min(15, size.width * 0.44));
  const pct = Math.round((book.progress?.fraction ?? 0) * 100);
  const surname = spineAuthor(book.author);
  const { selected, lifted } = useReorderState();
  const isSelected = editing && selected.has(book.id);
  const od = useOnDemand();
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild disabled={editing}>
        <button
          type="button"
          ref={(el) => register(book.id, el)}
          data-spine={book.id}
          data-book-id={book.id}
          data-selected={isSelected}
          data-lifted={lifted.has(book.id)}
          data-look={size.look}
          data-active={active}
          data-edit={editing}
          className="spine"
          style={
            {
              width: size.width,
              height: size.height,
              "--sb": colors.bg,
              "--sf": colors.fg,
              "--sa": colors.accent,
              fontSize,
            } as CSSProperties
          }
          // keyboard only: touch and mouse are handled by the shelf (see SpineShelves)
          onClick={(e) => (e.detail === 0 && !editing ? actions.onOpen(book) : undefined)}
          aria-label={t("book.open", { title: book.title })}
          title={book.author ? `${book.title} — ${book.author}` : book.title}
        >
          <span className="spine-label" data-dir={dir}>
            <span className="spine-title">{book.title}</span>
            {surname && size.width >= 24 ? <span className="spine-author">{surname}</span> : null}
          </span>
          {!book.lastOpenedAt ? <span className="spine-ribbon" aria-hidden /> : null}
          {book.favorite ? <Heart className="spine-heart" aria-hidden /> : null}
          {book.damage ? <span className="spine-damage" aria-hidden /> : null}
          {book.diary?.lock ? <Lock className="spine-lock" aria-hidden /> : null}
          {od.remote.includes(book.id) || od.downloading.includes(book.id) ? (
            <CloudDownload
              className="spine-cloud"
              data-busy={od.downloading.includes(book.id)}
              aria-hidden
            />
          ) : null}
          {isSelected ? (
            <span className="spine-check" aria-hidden>
              <Check strokeWidth={3} />
            </span>
          ) : null}
          {pct > 0 && pct < 100 ? (
            <span className="spine-progress" aria-hidden>
              <span style={{ height: `${pct}%` }} />
            </span>
          ) : null}
        </button>
      </ContextMenuTrigger>
      <BookMenu book={book} {...actions} />
    </ContextMenu>
  );
}

/** The cover of the book under the finger, shown big next to its spine. */
function Peek({
  book,
  anchor,
  editing,
  scope,
  actions,
  onClose,
}: {
  book: BookMeta;
  anchor: DOMRect;
  editing: boolean;
  scope: string;
  actions: Omit<BookActions, "book" | "editing" | "scope">;
  onClose: () => void;
}) {
  const { t } = useT();
  const { url, ratio } = useBookCover(book, scope);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.round(Math.min(vw >= 640 ? 230 : 150, vw * 0.45));
  const h = Math.round(w * ratio) + 58;
  const left = Math.min(vw - w - 10, Math.max(10, anchor.left + anchor.width / 2 - w / 2));
  let top = anchor.top - h - 10;
  if (top < 70) top = Math.min(vh - h - 16, anchor.bottom + 10);
  top = Math.max(70, top);
  const pct = Math.round((book.progress?.fraction ?? 0) * 100);
  return createPortal(
    <div
      className="spine-peek"
      style={{ left, top, width: w }}
      role="dialog"
      aria-label={book.title}
    >
      <button
        type="button"
        className="spine-peek-cover"
        style={{ aspectRatio: `1 / ${ratio}`, containerType: "inline-size" } as CSSProperties}
        onClick={() => {
          if (editing) return;
          onClose();
          actions.onOpen(book);
        }}
        aria-label={t("book.open", { title: book.title })}
      >
        {url ? <img src={url} alt="" draggable={false} /> : <FallbackCover book={book} />}
        {pct > 0 && pct < 100 ? (
          <span className="book-progress">
            <span style={{ width: `${pct}%` }} />
          </span>
        ) : null}
      </button>
      <div className="spine-peek-info">
        <p className="line-clamp-1 font-display text-[15px] font-semibold leading-tight">
          {book.title}
        </p>
        <p className="line-clamp-1 text-[11px] opacity-75">{book.author || book.formatLabel}</p>
      </div>
      <div className="spine-peek-actions">
        {editing ? (
          <>
            <button
              type="button"
              onClick={() => actions.onToggleFavorite(book)}
              aria-label={book.favorite ? t("book.removeFav") : t("book.addFav")}
            >
              <Heart className={book.favorite ? "size-4 fill-current" : "size-4"} />
            </button>
            {actions.onManageCollections ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  actions.onManageCollections?.(book);
                }}
                aria-label={t("book.collectionsOf", { title: book.title })}
              >
                <FolderPlus className="size-4" />
              </button>
            ) : null}
            <button
              type="button"
              className="text-destructive"
              onClick={() => {
                onClose();
                actions.onDelete(book);
              }}
              aria-label={t("book.deleteAria", { title: book.title })}
            >
              <Trash2 className="size-4" />
            </button>
          </>
        ) : (
          <>
            {book.damage ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  actions.onShowDamage?.(book);
                }}
                aria-label={t("warn.badge")}
                className="text-amber-500"
              >
                <TriangleAlert className="size-4" />
              </button>
            ) : null}
            <button
              type="button"
              className="spine-peek-read"
              onClick={() => {
                onClose();
                actions.onOpen(book);
              }}
            >
              <BookOpen className="size-4" /> {t("book.read")}
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

/**
 * The library seen as a real shelf: the books stand upright and show their spines. Sliding the
 * finger along a shelf pulls out the book under it and shows its cover; a tap does the same, and
 * a tap on the pulled-out book (or on its cover) opens it.
 */
export function SpineShelves({
  books,
  perShelf,
  minRows,
  editing,
  scope = "lib",
  split,
  spineHeight,
  ...rest
}: Props) {
  const { onOpen } = rest;
  const actions = rest;
  const language = useSettings().language;
  const dir = spineDirection(language);
  const wrap = useRef<HTMLDivElement>(null);
  const [inner, setInner] = useState(0);
  const [wide, setWide] = useState(false);

  useLayoutEffect(() => {
    const el = wrap.current!;
    const measure = () => {
      const row = el.querySelector<HTMLElement>(".bc-row");
      const cs = row ? getComputedStyle(row) : null;
      const pad = cs ? parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) : 28;
      setInner(Math.max(0, el.clientWidth - pad));
      setWide(window.innerWidth >= 640);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const maxH = spineHeight ?? spineShelfHeight(inner || 300, perShelf, wide ? 22 : 14);
  const bay = split ? Math.max(0, (inner - split) / 2) : inner;
  const sizes = useMemo(() => books.map((b) => spineSize(b.id, b.size, maxH)), [books, maxH]);
  // with two bays each shelf holds two runs of books, one on each side of the middle column
  const rows = useMemo(() => {
    if (!bay) return Array.from({ length: minRows }, () => [[]] as number[][]);
    const runs = packSpines(
      sizes.map((s) => s.width),
      bay,
      GAP,
      split ? minRows * 2 : minRows,
    );
    if (!split) return runs.map((r) => [r]);
    const out: number[][][] = [];
    for (let i = 0; i < runs.length; i += 2) out.push([runs[i] ?? [], runs[i + 1] ?? []]);
    return out;
  }, [sizes, bay, split, minRows]);

  // the pulled-out book
  const [active, setActive] = useState<string | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const els = useRef(new Map<string, HTMLButtonElement>());
  const register = useCallback((id: string, el: HTMLButtonElement | null) => {
    if (el) els.current.set(id, el);
    else els.current.delete(id);
  }, []);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    // the spine rises while pulled out: measure it once it is in place
    if (!active) return setAnchor(null);
    const el = els.current.get(active);
    setAnchor(el ? el.getBoundingClientRect() : null);
  }, [active, rows]);
  const close = useCallback(() => setActive(null), []);

  // close when the library scrolls, the window changes, or a tap lands elsewhere
  useEffect(() => {
    if (!active) return;
    const onScroll = () => {
      if (!drag.current?.scrub) setActive(null);
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest("[data-spine], .spine-peek")) return;
      setActive(null);
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    window.addEventListener("pointerdown", onDown, true);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("pointerdown", onDown, true);
    };
  }, [active, close]);
  useEffect(() => {
    if (active && !books.some((b) => b.id === active)) setActive(null);
  }, [books, active]);
  useEffect(() => {
    if (editing) setActive(null);
  }, [editing]);

  const drag = useRef<{
    x: number;
    y: number;
    t: number;
    row: HTMLElement | null;
    id: string | null;
    scrub: boolean;
    moved: boolean;
  } | null>(null);

  const spineAt = (row: HTMLElement, x: number) => {
    const list = Array.from(row.querySelectorAll<HTMLElement>("[data-spine]"));
    if (!list.length) return null;
    for (const el of list) {
      const r = el.getBoundingClientRect();
      if (x >= r.left - GAP && x <= r.right + GAP) return el.dataset["spine"] ?? null;
    }
    const first = list[0]!.getBoundingClientRect();
    if (x < first.left) return list[0]!.dataset["spine"] ?? null;
    return list[list.length - 1]!.dataset["spine"] ?? null;
  };

  // the cover card is drawn in a portal, but React still bubbles its events up to the shelf:
  // they belong to the card (its buttons), not to the shelf
  const fromPeek = (e: ReactPointerEvent) => !!(e.target as HTMLElement).closest?.(".spine-peek");

  const onPointerDown = (e: ReactPointerEvent) => {
    if (editing) return;
    if (fromPeek(e)) {
      drag.current = null;
      return;
    }
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target as HTMLElement;
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      t: Date.now(),
      row: target.closest<HTMLElement>(".bc-row"),
      id: target.closest<HTMLElement>("[data-spine]")?.dataset["spine"] ?? null,
      scrub: false,
      moved: false,
    };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (editing || fromPeek(e)) return;
    const d = drag.current;
    if (!d) {
      // mouse or trackpad: the book under the pointer comes out
      if (e.pointerType === "mouse") {
        const id = (e.target as HTMLElement).closest<HTMLElement>("[data-spine]")?.dataset["spine"];
        if (id && id !== activeRef.current) setActive(id);
      }
      return;
    }
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) d.moved = true;
    if (!d.scrub) {
      if (!d.row || Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      d.scrub = true;
      try {
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
      } catch {
        /* not all browsers allow it here */
      }
    }
    const id = spineAt(d.row!, e.clientX);
    if (id && id !== activeRef.current) setActive(id);
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.scrub || d.moved) return;
    // a long press opens the menu of the book: nothing else to do
    if (Date.now() - d.t > 450) return;
    if (!d.id) return setActive(null);
    if (activeRef.current === d.id && !editing) {
      const book = books.find((b) => b.id === d.id);
      setActive(null);
      if (book) onOpen(book);
    } else setActive(d.id);
  };
  const onPointerCancel = () => {
    drag.current = null;
  };

  const activeBook = active ? books.find((b) => b.id === active) : undefined;

  return (
    <div
      ref={wrap}
      className="spine-shelves pb-6"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      {rows.map((row, i) => (
        <div className="bc-row" key={i}>
          <div className="bc-books spine-books" style={{ height: maxH }}>
            {row.map((run, r) => (
              <Fragment key={r}>
                {r > 0 ? (
                  <span aria-hidden className="spine-split" style={{ width: split }} />
                ) : null}
                <span
                  className={split ? "spine-run" : "contents"}
                  style={split ? { width: bay } : undefined}
                >
                  {run.map((idx) => {
                    const book = books[idx]!;
                    return (
                      <Spine
                        key={book.id}
                        book={book}
                        size={sizes[idx]!}
                        dir={dir}
                        active={active === book.id}
                        editing={editing}
                        scope={scope}
                        actions={actions}
                        register={register}
                      />
                    );
                  })}
                </span>
              </Fragment>
            ))}
          </div>
          <div className="bc-plank" aria-hidden>
            <div className="bc-plank-top" />
            <div className="bc-plank-front" />
          </div>
        </div>
      ))}
      {activeBook && anchor ? (
        <Peek
          book={activeBook}
          anchor={anchor}
          editing={editing}
          scope={scope}
          actions={actions}
          onClose={close}
        />
      ) : null}
    </div>
  );
}
