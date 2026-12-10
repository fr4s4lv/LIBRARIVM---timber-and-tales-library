import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useT } from "@/lib/i18n";
import type { BookMeta } from "@/lib/library/types";

/** The yellow warning of a book whose file was incomplete: what is missing. */
export function DamageDialog({ book, onClose }: { book: BookMeta | null; onClose: () => void }) {
  const { t } = useT();
  const d = book?.damage;
  return (
    <Dialog open={!!book && !!d} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl">
            <TriangleAlert className="size-6 fill-amber-400 text-amber-900" /> {t("warn.title")}
          </DialogTitle>
          <DialogDescription className="text-left">{book?.title}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-sm leading-relaxed">
          <p>{t("warn.body")}</p>
          <ul className="list-disc space-y-1 pl-5">
            {d && d.missing > 0 ? <li>{t("warn.missing", { n: d.missing })}</li> : null}
            {d?.cut ? <li>{t("warn.cut")}</li> : null}
            {d && d.unreadable > 0 ? <li>{t("warn.unreadable", { n: d.unreadable })}</li> : null}
          </ul>
          <p className="text-muted-foreground">{t("warn.advice")}</p>
        </div>
        <Button type="button" onClick={onClose}>
          {t("warn.ok")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
