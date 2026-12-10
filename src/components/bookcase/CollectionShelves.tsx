import { Folder, ImagePlus, Plus } from "lucide-react";
import type { CSSProperties } from "react";
import { toShelfRows } from "@/lib/bookcase/shelf";
import { useT } from "@/lib/i18n";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { collectionCoverKey, useCoverUrl } from "@/lib/library/store";
import type { BookMeta, Collection } from "@/lib/library/types";

function hashIndex(s: string, n: number) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h) % n;
}

type Item = { kind: "new" } | { kind: "collection"; collection: Collection };

function CollectionTile({
  collection,
  books,
  onOpen,
  onEditCover,
}: {
  collection: Collection;
  books: BookMeta[];
  onOpen: (c: Collection) => void;
  onEditCover: (c: Collection) => void;
}) {
  const { t, tn } = useT();
  const count = books.filter((b) => collection.bookIds.includes(b.id)).length;
  const cover = useCoverUrl(collectionCoverKey(collection.id), !!collection.hasCover, undefined, {
    rev: collection.coverRev,
  });
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div className="relative" style={{ containerType: "inline-size" } as CSSProperties}>
          <button
            type="button"
            className="book"
            style={{ aspectRatio: "1 / 1.5" }}
            onClick={() => onOpen(collection)}
            aria-label={t("col.openAria", { name: collection.name })}
          >
            {collection.hasCover && cover ? (
              <div className="book-fallback collection-covered">
                <img src={cover} alt="" draggable={false} className="collection-cover-img" />
                <div className="collection-label">
                  <p className="collection-name">{collection.name}</p>
                </div>
                <p className="collection-count">{tn("n.books", count)}</p>
              </div>
            ) : (
              <div className={`book-fallback cover-${hashIndex(collection.name, 7)}`}>
                <Folder className="collection-icon" strokeWidth={1.4} aria-hidden />
                <div className="collection-label">
                  <p className="collection-name">{collection.name}</p>
                </div>
                <p className="collection-count">{tn("n.books", count)}</p>
              </div>
            )}
          </button>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={() => onEditCover(collection)}>
          <ImagePlus className="size-4" /> {t("book.changeCover")}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

interface Props {
  collections: Collection[];
  books: BookMeta[];
  perShelf: number;
  minRows: number;
  onOpen: (c: Collection) => void;
  onCreate: () => void;
  onEditCover: (c: Collection) => void;
}

/** Shelves of collections: the first slot is always a "new collection" tile. */
export function CollectionShelves({
  collections,
  books,
  perShelf,
  minRows,
  onOpen,
  onCreate,
  onEditCover,
}: Props) {
  const { t } = useT();
  const items: Item[] = [
    { kind: "new" },
    ...collections.map((collection) => ({ kind: "collection" as const, collection })),
  ];
  const rows = toShelfRows(items, perShelf, minRows);
  return (
    <div className="pb-6">
      {rows.map((row, i) => (
        <div className="bc-row" key={i} style={{ "--per-shelf": perShelf } as CSSProperties}>
          <div className="bc-books" style={{ "--per-shelf": perShelf } as CSSProperties}>
            {row.map((item) =>
              item.kind === "new" ? (
                <div key="new" className="relative">
                  <button
                    type="button"
                    className="book-new"
                    style={{ aspectRatio: "1 / 1.5" }}
                    onClick={onCreate}
                    aria-label={t("col.new")}
                  >
                    <Plus className="size-6" />
                    <span>{t("col.new")}</span>
                  </button>
                </div>
              ) : (
                <CollectionTile
                  key={item.collection.id}
                  collection={item.collection}
                  books={books}
                  onOpen={onOpen}
                  onEditCover={onEditCover}
                />
              ),
            )}
            {row.length === 0 ? (
              <div aria-hidden className="invisible" style={{ aspectRatio: "1 / 1.5" }} />
            ) : null}
          </div>
          <div className="bc-plank" aria-hidden>
            <div className="bc-plank-top" />
            <div className="bc-plank-front" />
          </div>
        </div>
      ))}
    </div>
  );
}
