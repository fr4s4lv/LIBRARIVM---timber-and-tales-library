import type { CSSProperties } from "react";
import { toShelfRows } from "@/lib/bookcase/shelf";
import type { BookMeta } from "@/lib/library/types";
import { BookCover } from "./BookCover";

interface Props {
  books: BookMeta[];
  perShelf: number;
  minRows: number;
  editing: boolean;
  onOpen: (b: BookMeta) => void;
  onToggleFavorite: (b: BookMeta) => void;
  onDelete: (b: BookMeta) => void;
  onManageCollections?: ((b: BookMeta) => void) | undefined;
  onRemoveFromCollection?: ((b: BookMeta) => void) | undefined;
  onShowInfo?: ((b: BookMeta) => void) | undefined;
  onRename?: ((b: BookMeta) => void) | undefined;
  onChangeCover?: ((b: BookMeta) => void) | undefined;
  onShowDamage?: ((b: BookMeta) => void) | undefined;
  scope?: string | undefined;
  collectionName?: string | undefined;
}

export function Shelves({
  books,
  perShelf,
  minRows,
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
  scope,
  collectionName,
}: Props) {
  const rows = toShelfRows(books, perShelf, minRows);
  return (
    <div className="pb-6">
      {rows.map((row, i) => (
        <div className="bc-row" key={i} style={{ "--per-shelf": perShelf } as CSSProperties}>
          <div className="bc-books" style={{ "--per-shelf": perShelf } as CSSProperties}>
            {row.map((book) => (
              <BookCover
                key={book.id}
                book={book}
                editing={editing}
                onOpen={onOpen}
                onToggleFavorite={onToggleFavorite}
                onDelete={onDelete}
                onManageCollections={onManageCollections}
                onRemoveFromCollection={onRemoveFromCollection}
                onShowInfo={onShowInfo}
                onRename={onRename}
                onChangeCover={onChangeCover}
                onShowDamage={onShowDamage}
                scope={scope}
                collectionName={collectionName}
              />
            ))}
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
