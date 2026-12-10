import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { localeOf, useT } from "@/lib/i18n";
import { createCollection, setBookInCollection } from "@/lib/library/store";
import type { BookMeta, Collection } from "@/lib/library/types";

interface NameDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  initial?: string;
  confirmLabel: string;
  onSubmit: (name: string) => void;
}

/** Ask for a collection name (used both to create and to rename). */
export function CollectionNameDialog({
  open,
  onOpenChange,
  title,
  description,
  initial = "",
  confirmLabel,
  onSubmit,
}: NameDialogProps) {
  const { t } = useT();
  const [name, setName] = useState(initial);
  useEffect(() => {
    if (open) setName(initial);
  }, [open, initial]);

  const submit = () => {
    if (!name.trim()) return;
    onSubmit(name);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <Input
          autoFocus
          value={name}
          maxLength={60}
          placeholder={t("col.namePlaceholder")}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
          }}
          className="text-base"
        />
        <DialogFooter className="gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            {t("col.cancel")}
          </Button>
          <Button type="button" disabled={!name.trim()} onClick={submit}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface BookCollectionsProps {
  book: BookMeta | null;
  collections: Collection[];
  onClose: () => void;
}

/** Choose which collections a single book belongs to (changes apply immediately). */
export function BookCollectionsDialog({ book, collections, onClose }: BookCollectionsProps) {
  const { t } = useT();
  const [newName, setNewName] = useState("");
  useEffect(() => {
    setNewName("");
  }, [book?.id]);

  const create = () => {
    if (!book || !newName.trim()) return;
    void createCollection(newName, [book.id]);
    setNewName("");
  };

  return (
    <Dialog open={book !== null} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{t("col.dialogTitle")}</DialogTitle>
          <DialogDescription className="line-clamp-2">
            {book ? t("col.chooseFor", { title: book.title }) : ""}
          </DialogDescription>
        </DialogHeader>
        {book ? (
          <div className="max-h-[45vh] space-y-1 overflow-y-auto">
            {collections.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">{t("col.none")}</p>
            ) : null}
            {collections.map((c) => {
              const inside = c.bookIds.includes(book.id);
              return (
                <label
                  key={c.id}
                  className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2.5 hover:bg-accent"
                >
                  <Checkbox
                    checked={inside}
                    onCheckedChange={(v) => void setBookInCollection(c.id, book.id, v === true)}
                    className="size-5"
                  />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span className="text-xs text-muted-foreground">{c.bookIds.length}</span>
                </label>
              );
            })}
          </div>
        ) : null}
        <div className="flex gap-2">
          <Input
            value={newName}
            maxLength={60}
            placeholder={t("col.new")}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                create();
              }
            }}
            className="text-base"
          />
          <Button type="button" disabled={!newName.trim()} onClick={create}>
            {t("col.create")}
          </Button>
        </div>
        <DialogFooter>
          <Button type="button" onClick={onClose}>
            {t("col.done")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface CollectionBooksProps {
  collection: Collection | undefined;
  books: BookMeta[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Choose which books are inside one collection (changes apply immediately). */
export function CollectionBooksDialog({
  collection,
  books,
  open,
  onOpenChange,
}: CollectionBooksProps) {
  const { t, language } = useT();
  const sorted = useMemo(
    () => [...books].sort((a, b) => a.title.localeCompare(b.title, localeOf(language))),
    [books, language],
  );
  return (
    <Dialog open={open && collection !== undefined} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{t("col.booksOf")}</DialogTitle>
          <DialogDescription className="line-clamp-1">{collection?.name ?? ""}</DialogDescription>
        </DialogHeader>
        <div className="max-h-[55vh] space-y-1 overflow-y-auto">
          {sorted.map((b) => {
            const inside = collection?.bookIds.includes(b.id) ?? false;
            return (
              <label
                key={b.id}
                className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-accent"
              >
                <Checkbox
                  checked={inside}
                  onCheckedChange={(v) => {
                    if (collection) void setBookInCollection(collection.id, b.id, v === true);
                  }}
                  className="size-5"
                />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 text-sm font-medium">{b.title}</span>
                  {b.author ? (
                    <span className="line-clamp-1 text-xs text-muted-foreground">{b.author}</span>
                  ) : null}
                </span>
              </label>
            );
          })}
        </div>
        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            {t("col.done")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
