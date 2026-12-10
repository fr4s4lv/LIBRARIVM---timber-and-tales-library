import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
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
import { formatBytes } from "@/lib/library/fileinfo";
import { extensionOf } from "@/lib/library/formats";
import type { BookMeta } from "@/lib/library/types";

/** Rename a book (the name shown in the library; the file extension is kept). */
export function BookRenameDialog({
  book,
  onClose,
  onSubmit,
}: {
  book: BookMeta | null;
  onClose: () => void;
  onSubmit: (book: BookMeta, name: string) => void;
}) {
  const { t } = useT();
  const [name, setName] = useState("");
  useEffect(() => {
    if (book) setName(book.title);
  }, [book]);

  const ext = book ? extensionOf(book.originalName) : "";
  const submit = () => {
    if (!book || !name.trim()) return;
    onSubmit(book, name);
    onClose();
  };

  return (
    <Dialog open={!!book} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{t("book.renameTitle")}</DialogTitle>
          <DialogDescription>{t("book.renameDesc")}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2">
          <Input
            autoFocus
            value={name}
            maxLength={120}
            placeholder={t("book.renamePlaceholder")}
            onChange={(e) => setName(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                submit();
              }
            }}
            className="min-w-0 flex-1 text-base"
          />
          {ext ? <span className="flex-none text-sm text-muted-foreground">.{ext}</span> : null}
        </div>
        <DialogFooter className="gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("col.cancel")}
          </Button>
          <Button type="button" disabled={!name.trim()} onClick={submit}>
            {t("col.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="min-w-0 break-words text-sm">{value}</dd>
    </div>
  );
}

/** File details: name, extension, size, dates and reading progress. */
export function BookInfoDialog({ book, onClose }: { book: BookMeta | null; onClose: () => void }) {
  const { t, language } = useT();
  const locale = localeOf(language);
  // keep the last book while the dialog fades out
  const [last, setLast] = useState<BookMeta | null>(book);
  useEffect(() => {
    if (book) setLast(book);
  }, [book]);
  const b = book ?? last;

  const rows = useMemo(() => {
    if (!b) return [];
    const date = (ts: number) => {
      try {
        return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(
          ts,
        );
      } catch {
        return new Date(ts).toLocaleString();
      }
    };
    const number = (n: number) => {
      try {
        return new Intl.NumberFormat(locale).format(n);
      } catch {
        return String(n);
      }
    };
    const ext = extensionOf(b.originalName);
    const pct = Math.round((b.progress?.fraction ?? 0) * 100);
    const list: [string, string][] = [
      [t("info.fileName"), b.originalName],
      [t("info.extension"), ext ? `.${ext}` : "—"],
      [t("info.format"), b.formatLabel],
      [t("info.size"), `${formatBytes(b.size, locale)} (${number(b.size)} B)`],
      [t("info.bookTitle"), b.title],
    ];
    if (b.author) list.push([t("info.author"), b.author]);
    list.push(
      [t("info.added"), date(b.addedAt)],
      [t("info.lastOpened"), b.lastOpenedAt ? date(b.lastOpenedAt) : t("info.never")],
      [t("info.progress"), `${pct}%`],
      [t("info.bookmarks"), number(b.bookmarks.length)],
    );
    return list;
  }, [b, locale, t]);

  return (
    <Dialog open={!!book} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{t("info.title")}</DialogTitle>
          <DialogDescription className="sr-only">{b?.title}</DialogDescription>
        </DialogHeader>
        <dl className="divide-y">
          {rows.map(([label, value]) => (
            <Row key={label} label={label} value={value} />
          ))}
        </dl>
        <DialogFooter>
          <Button type="button" onClick={onClose}>
            {t("info.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
