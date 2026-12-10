import { BookHeart } from "lucide-react";
import { useState } from "react";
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
import { useT } from "@/lib/i18n";
import {
  createDiary,
  LEATHERS,
  type DiaryLeather,
  type DiaryMode,
  type DiaryRuling,
} from "@/lib/library/diary";
import type { BookMeta } from "@/lib/library/types";
import { cn } from "@/lib/utils";

export function Choice<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string; desc?: string | undefined }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className={cn("grid gap-2", options.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-lg border px-2 py-2 text-left text-xs transition",
            value === o.id ? "border-primary bg-accent text-primary" : "hover:bg-muted",
          )}
        >
          <span className="block font-semibold">{o.label}</span>
          {o.desc ? (
            <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
              {o.desc}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function useDiaryChoices() {
  const { t } = useT();
  const modes: { id: DiaryMode; label: string; desc: string }[] = [
    { id: "days", label: t("diary.modeDays"), desc: t("diary.modeDaysDesc") },
    { id: "free", label: t("diary.modeFree"), desc: t("diary.modeFreeDesc") },
  ];
  const rulings: { id: DiaryRuling; label: string }[] = [
    { id: "none", label: t("diary.rulingNone") },
    { id: "lines", label: t("diary.rulingLines") },
    { id: "grid", label: t("diary.rulingGrid") },
  ];
  return { modes, rulings };
}

/** "New diary": name, colour of the leather, pages by day or free, ruling. */
export function NewDiaryDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: (b: BookMeta) => void;
}) {
  const { t, td } = useT();
  const { modes, rulings } = useDiaryChoices();
  const [title, setTitle] = useState("");
  const [leather, setLeather] = useState<DiaryLeather>("bordeaux");
  const [mode, setMode] = useState<DiaryMode>("days");
  const [ruling, setRuling] = useState<DiaryRuling>("lines");
  const [busy, setBusy] = useState(false);

  const create = () => {
    if (busy) return;
    setBusy(true);
    void createDiary({ title, leather, mode, ruling })
      .then((b) => {
        onOpenChange(false);
        setTitle("");
        onCreated(b);
      })
      .finally(() => setBusy(false));
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl">
            <BookHeart className="size-5" /> {t("diary.newTitle")}
          </DialogTitle>
          <DialogDescription>{t("diary.newDesc")}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          <Input
            autoFocus
            placeholder={t("diary.defaultTitle")}
            value={title}
            maxLength={80}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              {t("diary.leather")}
            </p>
            <div className="flex flex-wrap gap-2.5">
              {LEATHERS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLeather(l.id)}
                  aria-label={td(`diary.leather.${l.id}`)}
                  title={td(`diary.leather.${l.id}`)}
                  className={cn(
                    "size-9 rounded-md border-2 shadow-inner transition",
                    leather === l.id
                      ? "border-primary ring-2 ring-primary/30"
                      : "border-transparent",
                  )}
                  style={{
                    background: `radial-gradient(circle at 30% 25%, ${l.base}, ${l.dark})`,
                  }}
                />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              {t("diary.pages")}
            </p>
            <Choice value={mode} options={modes} onChange={setMode} />
          </div>
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              {t("diary.ruling")}
            </p>
            <Choice value={ruling} options={rulings} onChange={setRuling} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy}>
              {t("diary.create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
