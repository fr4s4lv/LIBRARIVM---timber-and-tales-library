import { Lock, ScanFace } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Choice, useDiaryChoices } from "@/components/library/NewDiaryDialog";
import { showVaultDialog } from "@/components/library/vault-ui";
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
import { Switch } from "@/components/ui/switch";
import { useT } from "@/lib/i18n";
import { biometry } from "@/lib/library/biometry";
import {
  lockEntries,
  unlockEntries,
  type DiaryData,
  type DiaryEntry,
  type DiaryLock,
  type OpenDiary,
} from "@/lib/library/diary";
import { updateBook } from "@/lib/library/store";
import type { BookMeta } from "@/lib/library/types";
import { faceIdFor, keyForPassword, keyFromFaceId, sectionPublicKey } from "@/lib/library/vault";

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
      {children}
    </p>
  );
}

/** The diary's own options, at the top of the reading settings. */
export function DiaryOptions({
  book,
  diary,
  entries,
  onLocked,
}: {
  book: BookMeta;
  diary: DiaryData;
  entries: DiaryEntry[] | null;
  onLocked: (o: OpenDiary | null) => void;
}) {
  const { t } = useT();
  const { modes, rulings } = useDiaryChoices();
  const set = (patch: Partial<DiaryData>) =>
    void updateBook(book.id, (m) => ({ diary: { ...m.diary!, ...patch } }));

  const lock = () =>
    showVaultDialog({
      kind: "lockDiary",
      title: book.title,
      onSlot: (slot) => {
        const pub = sectionPublicKey(slot);
        if (!pub || !entries) return;
        void lockEntries(pub, entries).then(async ({ lock, key }) => {
          await updateBook(book.id, (m) => ({
            diary: { ...m.diary!, lock, entries: undefined },
          }));
          onLocked({ entries, key });
          toast.success(t("diary.lockedToast"));
        });
      },
    });
  const unlock = () => {
    if (!entries) return;
    void updateBook(book.id, (m) => ({
      diary: { ...m.diary!, lock: undefined, entries },
    })).then(() => {
      onLocked(null);
      toast(t("diary.unlockedToast"));
    });
  };

  return (
    <div className="space-y-4 rounded-xl border bg-muted/40 p-3">
      <div>
        <Label>{t("diary.pages")}</Label>
        <Choice value={diary.mode} options={modes} onChange={(mode) => set({ mode })} />
      </div>
      <div>
        <Label>{t("diary.ruling")}</Label>
        <Choice value={diary.ruling} options={rulings} onChange={(ruling) => set({ ruling })} />
      </div>
      <label className="flex items-start justify-between gap-3 text-sm font-semibold">
        <span className="min-w-0">
          <span className="flex items-center gap-1.5">
            <Lock className="size-4" /> {t("diary.padlock")}
          </span>
          <span className="mt-0.5 block text-xs font-normal leading-relaxed text-muted-foreground">
            {t("diary.padlockDesc")}
          </span>
        </span>
        <Switch
          checked={!!diary.lock}
          disabled={!entries}
          onCheckedChange={(v) => (v ? lock() : unlock())}
          className="mt-0.5"
        />
      </label>
    </div>
  );
}

/** Opening a diary with the padlock: the password of its section (or Face ID). */
export function UnlockDiaryDialog({
  open,
  title,
  lock,
  onOpened,
  onCancel,
}: {
  open: boolean;
  title: string;
  lock: DiaryLock;
  onOpened: (o: OpenDiary) => void;
  onCancel: () => void;
}) {
  const { t } = useT();
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bio, setBio] = useState<string | null>(null);
  useEffect(() => {
    if (!open || !faceIdFor(lock.pub)) return;
    void biometry
      .status()
      .then((s) =>
        setBio(
          s.available
            ? s.kind === "touchID"
              ? "Touch ID"
              : s.kind === "opticID"
                ? "Optic ID"
                : "Face ID"
            : null,
        ),
      );
  }, [open, lock.pub]);

  const tryKey = async (key: Uint8Array | null) => {
    const o = key ? await unlockEntries(lock, key) : null;
    setBusy(false);
    if (o) {
      setPw("");
      onOpened(o);
    } else setError(t("diary.wrongPassword"));
  };
  const submit = () => {
    if (busy || !pw) return;
    setBusy(true);
    setError(null);
    void keyForPassword(lock.pub, pw).then(tryKey);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onCancel()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl">
            <Lock className="size-5" /> {title}
          </DialogTitle>
          <DialogDescription>{t("diary.unlockDesc")}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Input
            type="password"
            autoFocus
            autoComplete="off"
            placeholder={t("vault.password")}
            value={pw}
            onChange={(e) => {
              setPw(e.target.value);
              setError(null);
            }}
          />
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <DialogFooter className="gap-2 sm:gap-2">
            {bio ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setBusy(true);
                  void keyFromFaceId(lock.pub, t("vault.faceIdReason")).then(tryKey);
                }}
              >
                <ScanFace className="size-4" /> {t("vault.useBio", { bio })}
              </Button>
            ) : null}
            <Button type="submit" disabled={busy || !pw}>
              {busy ? t("vault.working") : t("diary.open")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
