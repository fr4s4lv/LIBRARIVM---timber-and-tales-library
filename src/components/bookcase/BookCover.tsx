import {
  Check,
  CloudDownload,
  CloudOff,
  Eye,
  EyeOff,
  FolderMinus,
  FolderPlus,
  Heart,
  ImagePlus,
  Info,
  PencilLine,
  Trash2,
  TriangleAlert,
  Lock,
  Pin,
  X,
} from "lucide-react";
import { useOnDemand, setPinned } from "@/lib/sync/ondemand";
import { useSyncStatus } from "@/lib/sync/engine";
import { downloadOne, removeOne } from "@/lib/sync/download-ui";
import { t as translateNow } from "@/lib/i18n";
import { useReorderState } from "./reorder";
import { useT } from "@/lib/i18n";
import type { CSSProperties } from "react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { requestHide, requestUnhide } from "@/components/library/vault-ui";
import { coverKey, useCoverUrl } from "@/lib/library/store";
import type { BookMeta } from "@/lib/library/types";

function hashIndex(s: string, n: number) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h) % n;
}

export function FallbackCover({ book }: { book: BookMeta }) {
  return (
    <div className={`book-fallback cover-${hashIndex(book.title, 7)}`}>
      <div className="book-fallback-frame px-[8%] py-[10%] text-center">
        <p className="line-clamp-4 font-display text-[clamp(10px,2.6cqw,18px)] font-semibold leading-tight">
          {book.title}
        </p>
      </div>
      <p className="line-clamp-2 text-center font-display text-[clamp(8px,1.8cqw,13px)] italic opacity-85">
        {book.author || book.formatLabel}
      </p>
    </div>
  );
}

export interface BookActions {
  book: BookMeta;
  editing: boolean;
  onOpen: (book: BookMeta) => void;
  onToggleFavorite: (book: BookMeta) => void;
  onDelete: (book: BookMeta) => void;
  /** open the "which collections?" dialog for this book */
  onManageCollections?: ((book: BookMeta) => void) | undefined;
  /** when viewing a collection: take this book out of it (it stays in the library) */
  onRemoveFromCollection?: ((book: BookMeta) => void) | undefined;
  /** show the file details (name, extension, size…) */
  onShowInfo?: ((book: BookMeta) => void) | undefined;
  /** ask a new name for the book */
  onRename?: ((book: BookMeta) => void) | undefined;
  /** change the cover of the book */
  onChangeCover?: ((book: BookMeta) => void) | undefined;
  /** open the explanation of the yellow warning of a damaged book */
  onShowDamage?: ((book: BookMeta) => void) | undefined;
  /** the view the book is shown in: the library or a collection id (a cover can be set for one view only) */
  scope?: string | undefined;
  collectionName?: string | undefined;
}

export function BookCover({
  book,
  editing,
  onOpen,
  onToggleFavorite,
  onDelete,
  onManageCollections,
  onRemoveFromCollection,
  onShowInfo,
  onRename,
  onChangeCover,
  onShowDamage,
  scope = "lib",
  collectionName,
}: BookActions) {
  const { t } = useT();
  const localRatio = book.coverOverrides?.[scope];
  const url = useCoverUrl(book.id, book.hasCover, book.coverVersion, {
    key: localRatio ? coverKey(book.id, scope) : book.id,
    rev: book.coverRev,
  });
  const ratio = Math.min(1.62, Math.max(1.25, localRatio ?? book.coverRatio ?? 1.5));
  const pct = Math.round((book.progress?.fraction ?? 0) * 100);
  const { selected, lifted } = useReorderState();
  const isSelected = editing && selected.has(book.id);
  const od = useOnDemand();
  const inCloud = od.remote.includes(book.id);
  const fetching = od.downloading.includes(book.id);
  const sync = useSyncStatus();
  const canFile = sync.linked && !book.hidden && book.engine !== "diary";

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild disabled={editing}>
        <div
          className="relative"
          data-book-id={book.id}
          data-selected={isSelected}
          data-lifted={lifted.has(book.id)}
          style={{ containerType: "inline-size" } as CSSProperties}
        >
          <button
            type="button"
            className="book"
            data-edit={editing}
            style={{ aspectRatio: `1 / ${ratio}` }}
            onClick={() => (editing ? undefined : onOpen(book))}
            aria-label={t("book.open", { title: book.title })}
            title={book.author ? `${book.title} — ${book.author}` : book.title}
          >
            {url ? <img src={url} alt="" draggable={false} /> : <FallbackCover book={book} />}
            {!book.lastOpenedAt ? <span className="book-ribbon">{t("book.new")}</span> : null}
            {editing ? (
              <span className="book-check" data-on={isSelected} aria-hidden>
                <Check className="size-3.5" strokeWidth={3} />
              </span>
            ) : null}
            {pct > 0 && pct < 100 ? (
              <span className="book-progress">
                <span style={{ width: `${pct}%` }} />
              </span>
            ) : null}
          </button>
          {book.damage ? (
            <button
              type="button"
              onClick={() => onShowDamage?.(book)}
              aria-label={t("warn.badge")}
              className="absolute top-1 left-1 z-10 grid size-6 place-items-center rounded-full bg-amber-400 text-amber-950 shadow-md ring-1 ring-amber-700/40 sm:size-7"
            >
              <TriangleAlert className="size-3.5 sm:size-4" strokeWidth={2.4} />
            </button>
          ) : null}
          {(inCloud || fetching) && !(editing && canFile) ? (
            <span
              className="book-cloud"
              data-busy={fetching}
              title={translateNow(fetching ? "dl.downloading" : "dl.inCloud")}
              aria-label={translateNow(fetching ? "dl.downloading" : "dl.inCloud")}
            >
              <CloudDownload className="size-3 sm:size-3.5" strokeWidth={2.4} />
            </span>
          ) : null}
          {book.diary?.lock ? (
            <Lock className="pointer-events-none absolute bottom-2 left-1.5 z-10 size-3.5 text-gilt drop-shadow sm:size-4" />
          ) : null}
          {book.favorite && !editing ? (
            <Heart className="pointer-events-none absolute right-1 bottom-2 z-10 size-3.5 fill-gilt text-gilt drop-shadow sm:size-4" />
          ) : null}
          {editing ? (
            <>
              <button
                type="button"
                onClick={() => onDelete(book)}
                aria-label={t("book.deleteAria", { title: book.title })}
                className="absolute -top-2 -left-2 z-10 grid size-6 place-items-center rounded-full bg-destructive text-destructive-foreground shadow-md"
              >
                <X className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onToggleFavorite(book)}
                aria-label={book.favorite ? t("book.removeFav") : t("book.addFav")}
                className="absolute -top-2 -right-2 z-10 grid size-6 place-items-center rounded-full bg-card text-primary shadow-md"
              >
                <Heart className={book.favorite ? "size-3.5 fill-primary" : "size-3.5"} />
              </button>
              {canFile ? (
                <button
                  type="button"
                  disabled={fetching}
                  onClick={() => void (inCloud ? downloadOne(book.id) : removeOne(book.id))}
                  aria-label={t(inCloud ? "dl.download" : "dl.remove")}
                  title={t(inCloud ? "dl.download" : "dl.remove")}
                  className="absolute -bottom-2 -left-2 z-10 grid size-6 place-items-center rounded-full bg-card text-primary shadow-md disabled:opacity-60"
                >
                  {inCloud ? (
                    <CloudDownload className={fetching ? "size-3.5 animate-pulse" : "size-3.5"} />
                  ) : (
                    <CloudOff className="size-3.5" />
                  )}
                </button>
              ) : null}
              {onManageCollections ? (
                <button
                  type="button"
                  onClick={() => onManageCollections(book)}
                  aria-label={t("book.collectionsOf", { title: book.title })}
                  className="absolute -top-2 left-1/2 z-10 grid size-6 -translate-x-1/2 place-items-center rounded-full bg-card text-primary shadow-md"
                >
                  <FolderPlus className="size-3.5" />
                </button>
              ) : null}
            </>
          ) : null}
        </div>
      </ContextMenuTrigger>
      <BookMenu
        book={book}
        onOpen={onOpen}
        onToggleFavorite={onToggleFavorite}
        onDelete={onDelete}
        onManageCollections={onManageCollections}
        onRemoveFromCollection={onRemoveFromCollection}
        onShowInfo={onShowInfo}
        onRename={onRename}
        onChangeCover={onChangeCover}
        collectionName={collectionName}
      />
    </ContextMenu>
  );
}

/** The long-press menu of a book (same for the covers and the spines). */
export function BookMenu({
  book,
  onOpen,
  onToggleFavorite,
  onDelete,
  onManageCollections,
  onRemoveFromCollection,
  onShowInfo,
  onRename,
  onChangeCover,
  collectionName,
}: Omit<BookActions, "editing" | "onShowDamage" | "scope">) {
  const { t } = useT();
  const od = useOnDemand();
  const sync = useSyncStatus();
  const onRequest = sync.linked && !book.hidden && book.engine !== "diary";
  const inCloud = od.remote.includes(book.id);
  const pinned = od.pinned.includes(book.id);
  return (
    <ContextMenuContent className="w-56">
      <div className="px-2 py-1.5">
        <p className="line-clamp-2 font-display text-base font-semibold leading-tight">
          {book.title}
        </p>
        <p className="text-xs text-muted-foreground">
          {[book.author, book.formatLabel].filter(Boolean).join(" · ")}
        </p>
      </div>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => onOpen(book)}>{t("book.read")}</ContextMenuItem>
      <ContextMenuItem onSelect={() => onToggleFavorite(book)}>
        <Heart className="size-4" /> {book.favorite ? t("book.removeFav") : t("book.addFav")}
      </ContextMenuItem>
      {onManageCollections && !book.hidden ? (
        <ContextMenuItem onSelect={() => onManageCollections(book)}>
          <FolderPlus className="size-4" /> {t("book.collections")}
        </ContextMenuItem>
      ) : null}
      {onRemoveFromCollection && !book.hidden ? (
        <ContextMenuItem onSelect={() => onRemoveFromCollection(book)}>
          <FolderMinus className="size-4" />{" "}
          {t("book.removeFromCollection", { name: collectionName ?? t("book.defaultCollection") })}
        </ContextMenuItem>
      ) : null}
      {onRename ? (
        <ContextMenuItem onSelect={() => onRename(book)}>
          <PencilLine className="size-4" /> {t("book.rename")}
        </ContextMenuItem>
      ) : null}
      {onChangeCover && !book.hidden ? (
        <ContextMenuItem onSelect={() => onChangeCover(book)}>
          <ImagePlus className="size-4" /> {t("book.changeCover")}
        </ContextMenuItem>
      ) : null}
      {onShowInfo ? (
        <ContextMenuItem onSelect={() => onShowInfo(book)}>
          <Info className="size-4" /> {t("book.info")}
        </ContextMenuItem>
      ) : null}
      {onRequest && inCloud ? (
        <ContextMenuItem onSelect={() => void downloadOne(book.id)}>
          <CloudDownload className="size-4" /> {t("dl.download")}
        </ContextMenuItem>
      ) : null}
      {onRequest && !inCloud ? (
        <ContextMenuItem onSelect={() => void removeOne(book.id)}>
          <CloudOff className="size-4" /> {t("dl.remove")}
        </ContextMenuItem>
      ) : null}
      {onRequest && !inCloud && od.mode === "demand" ? (
        <ContextMenuItem onSelect={() => setPinned(book.id, !pinned)}>
          <Pin className={pinned ? "size-4 fill-current" : "size-4"} />{" "}
          {pinned ? t("dl.unpin") : t("dl.pin")}
        </ContextMenuItem>
      ) : null}
      <ContextMenuSeparator />
      {book.hidden ? (
        <ContextMenuItem onSelect={() => void requestUnhide(book)}>
          <Eye className="size-4" /> {t("vault.unhide")}
        </ContextMenuItem>
      ) : (
        <ContextMenuItem onSelect={() => window.setTimeout(() => requestHide(book), 0)}>
          <EyeOff className="size-4" /> {t("vault.hide")}
        </ContextMenuItem>
      )}
      <ContextMenuItem
        className="text-destructive focus:text-destructive"
        onSelect={() => onDelete(book)}
      >
        <Trash2 className="size-4" /> {t("book.delete")}
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
