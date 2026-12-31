import { Capacitor } from "@capacitor/core";
import {
  Cloud,
  Copy,
  Crown,
  KeyRound,
  Layers,
  CircleHelp,
  Lock,
  ScanFace,
  Share2,
  Trash2,
  UserRoundX,
  VenetianMask,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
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
import { t as translateNow } from "@/lib/i18n";
import { biometry } from "@/lib/library/biometry";
import { syncNow, useSyncStatus } from "@/lib/sync/engine";
import { Checkbox } from "@/components/ui/checkbox";
import { localeOf } from "@/lib/i18n";
import { getLibrarySnapshot } from "@/lib/library/store";
import {
  rememberSection,
  canMakeMain,
  deleteFromMainSection,
  isMainOpen,
  linkToMain,
  makeMain,
  openFromMainSection,
  otherSections,
  type OtherSection,
  createAndOpen,
  noteWrong,
  createSection,
  sectionForPassword,
  sectionFromFaceId,
  type Slot,
  activeSlot,
  coverOfOpenSection,
  createCoverSection,
  deleteCoverSection,
  faceIdOnHere,
  hideBook,
  faceIdOn,
  hiddenSyncOn,
  setHiddenSync,
  RECOVERY_AFTER,
  renewRecoveryKey,
  cancelReset,
  onResetCancelled,
  pendingResetAt,
  scheduleReset,
  setFaceId,
  setPassword,
  setUpVault,
  unlockWithFaceId,
  unlockWithPassword,
  unlockWithRecoveryKey,
  wrongAttempts,
} from "@/lib/library/vault";
import { doHide, showVaultDialog, useVaultDialog, type VaultDialog } from "./vault-ui";
import { guides } from "@/lib/guide-content";
import { GuideView } from "./GuideView";

onResetCancelled(() => toast(translateNow("vault.resetCancelled")));

const MIN_LENGTH = 4;
const close = () => showVaultDialog(null);

const isAndroid = () => {
  try {
    return Capacitor.getPlatform() === "android";
  } catch {
    return false;
  }
};

function useBiometryLabel() {
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    void biometry
      .status()
      .then((s) =>
        setLabel(
          s.available
            ? s.kind === "biometric"
              ? translateNow("vault.bioAndroid")
              : s.kind === "touchID"
                ? "Touch ID"
                : s.kind === "opticID"
                  ? "Optic ID"
                  : "Face ID"
            : null,
        ),
      );
  }, []);
  return label;
}

/** Password + repeat, with the checks; used to create and to change it. */
function NewPassword({
  busy,
  submitLabel,
  onSubmit,
}: {
  busy: boolean;
  submitLabel: string;
  onSubmit: (password: string) => void;
}) {
  const { t } = useT();
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [tried, setTried] = useState(false);
  const error = a.length < MIN_LENGTH ? t("vault.tooShort") : a !== b ? t("vault.mismatch") : null;
  const submit = () => {
    setTried(true);
    if (!error && !busy) onSubmit(a);
  };
  return (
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
        autoComplete="new-password"
        placeholder={t("vault.newPassword")}
        value={a}
        onChange={(e) => setA(e.target.value)}
      />
      <Input
        type="password"
        autoComplete="new-password"
        placeholder={t("vault.confirmPassword")}
        value={b}
        onChange={(e) => setB(e.target.value)}
      />
      {tried && error ? <p className="text-sm text-destructive">{error}</p> : null}
      <DialogFooter>
        <Button type="submit" disabled={busy}>
          {busy ? t("vault.working") : submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * After a password that opens nothing: the same password again creates a new section, «Annulla»
 * goes back. The same answer whether sections exist or not; whoever mistyped understands at once.
 */
function ConfirmNew({
  password,
  busy,
  error,
  submitLabel,
  onCreate,
  onCancel,
}: {
  password: string;
  busy: boolean;
  error?: string | null | undefined;
  submitLabel: string;
  onCreate: () => void;
  onCancel: () => void;
}) {
  const { t } = useT();
  const [again, setAgain] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const submit = () => {
    if (busy) return;
    if (again !== password) return setProblem(t("vault.mismatch"));
    if (password.length < MIN_LENGTH) return setProblem(t("vault.tooShort"));
    onCreate();
  };
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <p className="text-sm leading-relaxed text-muted-foreground">{t("vault.confirmNewDesc")}</p>
      <Input
        type="password"
        autoFocus
        autoComplete="new-password"
        placeholder={t("vault.confirmPassword")}
        value={again}
        onChange={(e) => {
          setAgain(e.target.value);
          setProblem(null);
        }}
      />
      {problem || error ? <p className="text-sm text-destructive">{problem ?? error}</p> : null}
      <DialogFooter className="gap-2 sm:gap-2">
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
          {t("vault.cancel")}
        </Button>
        <Button type="submit" disabled={busy || !again}>
          {busy ? t("vault.working") : submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * The padlock of a diary: the password of a section of the hidden books (the same answer whether
 * sections exist or not), with the link to create one, as for "Hide".
 */
function LockDiaryDialog({ title, onSlot }: { title: string; onSlot: (slot: Slot) => void }) {
  const { t } = useT();
  const bio = useBiometryLabel();
  const [step, setStep] = useState<"password" | "confirm">("password");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = (slot: Slot) => {
    rememberSection(slot);
    close();
    onSlot(slot);
  };
  const check = () => {
    if (busy || !pw) return;
    setBusy(true);
    void sectionForPassword(pw).then((slot) => {
      setBusy(false);
      if (slot) return done(slot);
      setStep("confirm");
    });
  };
  const create = () => {
    setBusy(true);
    setError(null);
    void (async () => {
      const r = await createSection(pw);
      if (!r.ok) {
        setBusy(false);
        setError(t("vault.hideFailed"));
        return;
      }
      rememberSection(r.slot);
      showVaultDialog({ kind: "key", recoveryKey: r.recoveryKey, after: () => onSlot(r.slot) });
    })();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && close()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl">
            <Lock className="size-5" /> {t("diary.lockTitle")}
          </DialogTitle>
          <DialogDescription>{t("diary.lockEnter", { title })}</DialogDescription>
        </DialogHeader>
        {step === "password" ? (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              check();
            }}
          >
            <Input
              type="password"
              autoFocus
              autoComplete="off"
              placeholder={t("vault.password")}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
            />
            <DialogFooter className="gap-2 sm:gap-2">
              {bio && faceIdOn() ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    void sectionFromFaceId(t("vault.faceIdReason")).then(
                      (slot) => slot && done(slot),
                    )
                  }
                >
                  <ScanFace className="size-4" /> {t("vault.useBio", { bio })}
                </Button>
              ) : null}
              <Button type="submit" disabled={busy || !pw}>
                {busy ? t("vault.working") : t("diary.lockConfirm")}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <ConfirmNew
            password={pw}
            busy={busy}
            error={error}
            submitLabel={t("diary.createLock")}
            onCreate={create}
            onCancel={() => {
              setPw("");
              setError(null);
              setStep("password");
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** The recovery key, shown once. */
function KeyDialog({
  recoveryKey,
  then,
  into,
  after,
}: {
  recoveryKey: string;
  then?: import("@/lib/library/types").BookMeta[] | undefined;
  into?: Slot | undefined;
  after?: (() => void) | undefined;
}) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const done = () => {
    close();
    if (then && into) void doHide(then, into);
    after?.();
  };
  return (
    // it closes only with "I saved it": the key must not be lost by a tap outside
    <Dialog open onOpenChange={() => undefined}>
      <DialogContent
        className="max-w-sm [&>button:last-child]:hidden"
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl">
            <KeyRound className="size-5" /> {t("vault.keyTitle")}
          </DialogTitle>
          <DialogDescription>{t("vault.keyDesc")}</DialogDescription>
        </DialogHeader>
        <p className="select-all break-all rounded-lg border bg-muted px-3 py-3 text-center font-mono text-[15px] font-semibold tracking-wider">
          {recoveryKey}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            onClick={() => {
              void navigator.clipboard?.writeText(recoveryKey).then(() => setCopied(true));
            }}
          >
            <Copy className="size-4" /> {copied ? t("vault.copied") : t("vault.copy")}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              void navigator
                .share?.({ title: "Librarium", text: recoveryKey })
                .catch(() => undefined);
            }}
          >
            <Share2 className="size-4" /> {t("vault.share")}
          </Button>
        </div>
        <DialogFooter>
          <Button onClick={done}>{t("vault.saved")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function UnlockDialog() {
  const { t } = useT();
  const bio = useBiometryLabel();
  const [step, setStep] = useState<"password" | "confirm">("password");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [askedBio, setAskedBio] = useState(false);
  const offerRecovery = wrongAttempts() >= RECOVERY_AFTER;

  // Face ID first, when it was turned on; cancelling it leaves the password
  useEffect(() => {
    if (askedBio || !faceIdOn()) return;
    setAskedBio(true);
    void unlockWithFaceId(t("vault.faceIdReason")).then((ok) => ok && close());
  }, [askedBio, t]);

  const submit = () => {
    if (busy || !pw) return;
    setBusy(true);
    void unlockWithPassword(pw).then((ok) => {
      setBusy(false);
      if (ok) close();
      else setStep("confirm");
    });
  };
  const create = () => {
    setBusy(true);
    void createAndOpen(pw).then((recoveryKey) => showVaultDialog({ kind: "key", recoveryKey }));
  };
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (o || busy) return;
        if (step === "confirm") noteWrong();
        close();
      }}
    >
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl">
            <Lock className="size-5" /> {t("vault.section")}
          </DialogTitle>
          <DialogDescription className="sr-only">{t("vault.unlockHint")}</DialogDescription>
        </DialogHeader>
        {step === "confirm" ? (
          <ConfirmNew
            password={pw}
            busy={busy}
            submitLabel={t("vault.createConfirm")}
            onCreate={create}
            onCancel={() => {
              noteWrong();
              setPw("");
              setStep("password");
            }}
          />
        ) : (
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
              onChange={(e) => setPw(e.target.value)}
            />
            <p className="text-xs leading-relaxed text-muted-foreground">{t("vault.unlockHint")}</p>
            {offerRecovery ? (
              <button
                type="button"
                className="text-left text-sm font-semibold text-primary underline-offset-2 hover:underline"
                onClick={() => showVaultDialog({ kind: "recovery" })}
              >
                {t("vault.forgot")}
              </button>
            ) : null}
            <button
              type="button"
              className="flex items-center gap-1.5 text-left text-sm text-muted-foreground underline-offset-2 hover:underline"
              onClick={() => showVaultDialog({ kind: "guide", back: { kind: "unlock" } })}
            >
              <CircleHelp className="size-4" /> {t("vault.guide")}
            </button>
            <DialogFooter className="gap-2 sm:gap-2">
              {bio && faceIdOn() ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    void unlockWithFaceId(t("vault.faceIdReason")).then((ok) => ok && close())
                  }
                >
                  <ScanFace className="size-4" /> {t("vault.useBio", { bio })}
                </Button>
              ) : null}
              <Button type="submit" disabled={busy || !pw}>
                {busy ? t("vault.working") : t("vault.enter")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function RecoveryDialog() {
  const { t } = useT();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && close()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl">
            <KeyRound className="size-5" /> {t("vault.recoveryTitle")}
          </DialogTitle>
          <DialogDescription>{t("vault.recoveryDesc")}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            void unlockWithRecoveryKey(key).then((ok) => {
              setBusy(false);
              if (ok) showVaultDialog({ kind: "newPassword", afterRecovery: true });
              else setWrong(true);
            });
          }}
        >
          <Input
            autoFocus
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            className="font-mono tracking-wider"
            placeholder="XXXX-XXXX-XXXX-…"
            value={key}
            onChange={(e) => {
              setKey(e.target.value);
              setWrong(false);
            }}
          />
          {wrong ? <p className="text-sm text-destructive">{t("vault.recoveryWrong")}</p> : null}
          <DialogFooter>
            <Button type="submit" disabled={busy}>
              {busy ? t("vault.working") : t("vault.enter")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function NewPasswordDialog({ afterRecovery }: { afterRecovery: boolean }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && !afterRecovery && close()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{t("vault.changePassword")}</DialogTitle>
          <DialogDescription>
            {afterRecovery ? t("vault.recoveredSetPassword") : t("vault.changePasswordDesc")}
          </DialogDescription>
        </DialogHeader>
        <NewPassword
          busy={busy}
          submitLabel={t("vault.save")}
          onSubmit={(pw) => {
            setBusy(true);
            void setPassword(pw)
              .then((ok) => {
                if (!ok) {
                  setBusy(false);
                  toast.error(t("vault.passwordTaken"));
                  return;
                }
                toast.success(t("vault.passwordChanged"));
                close();
              })
              .catch(() => setBusy(false));
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Inside the main section: the other sections, to look into, link or delete. */
function SectionsBlock() {
  const { t, language } = useT();
  const [list, setList] = useState<OtherSection[] | null>(null);
  const [linking, setLinking] = useState<Slot | null>(null);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const reload = () => void otherSections().then(setList);
  useEffect(reload, []);
  if (!list?.length) return null;
  const label = (s: OtherSection) =>
    s.cover
      ? t("vault.sectionCover")
      : s.born
        ? t("vault.sectionBorn", { date: new Date(s.born).toLocaleDateString(localeOf(language)) })
        : t("vault.sectionOld");
  return (
    <div className="rounded-lg border p-3">
      <p className="flex items-center gap-2 font-semibold">
        <Layers className="size-4" /> {t("vault.sections")}
      </p>
      <p className="mt-1.5 text-xs text-muted-foreground">{t("vault.sectionsHint")}</p>
      <ul className="mt-2 space-y-2">
        {list.map((s) => (
          <li key={s.slot} className="rounded-md bg-muted/60 px-2.5 py-2">
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{label(s)}</span>
                <span className="block text-xs text-muted-foreground">
                  {t("vault.sectionBooks", { n: s.books })}
                  {s.linked ? "" : ` · ${t("vault.sectionUnlinked")}`}
                </span>
              </span>
              {s.linked ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setBusy(true);
                    void openFromMainSection(s.slot).then((ok) => {
                      setBusy(false);
                      if (ok) close();
                    });
                  }}
                >
                  {t("vault.sectionOpen")}
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setLinking(linking === s.slot ? null : s.slot);
                    setPw("");
                  }}
                >
                  {t("vault.sectionLink")}
                </Button>
              )}
              <Button
                size="icon"
                variant="ghost"
                className="size-8 text-destructive"
                disabled={busy}
                aria-label={t("vault.sectionDelete")}
                onClick={() => {
                  if (!window.confirm(t("vault.sectionDeleteConfirm"))) return;
                  setBusy(true);
                  void deleteFromMainSection(s.slot).then(() => {
                    setBusy(false);
                    reload();
                  });
                }}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
            {linking === s.slot ? (
              <form
                className="mt-2 space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  setBusy(true);
                  void linkToMain(s.slot, pw).then((ok) => {
                    setBusy(false);
                    if (!ok) {
                      toast.error(t("vault.sectionWrong"));
                      return;
                    }
                    toast.success(t("vault.sectionLinked"));
                    setLinking(null);
                    reload();
                  });
                }}
              >
                <p className="text-xs text-muted-foreground">{t("vault.sectionLinkDesc")}</p>
                <div className="flex gap-2">
                  <Input
                    type="password"
                    autoFocus
                    autoComplete="off"
                    placeholder={t("vault.password")}
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                  />
                  <Button type="submit" size="sm" className="h-9" disabled={busy || !pw}>
                    {busy ? t("vault.working") : "OK"}
                  </Button>
                </div>
              </form>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Sections made before there was a main one: the real one becomes it, from inside. */
function MakeMainBlock({ onDone }: { onDone: () => void }) {
  const { t } = useT();
  return (
    <div className="rounded-lg border border-primary/40 p-3">
      <p className="flex items-center gap-2 font-semibold">
        <Crown className="size-4" /> {t("vault.mainTitle")}
      </p>
      <p className="mt-1.5 text-xs text-muted-foreground">{t("vault.makeMainHint")}</p>
      <Button
        size="sm"
        className="mt-2 w-full"
        onClick={() => {
          if (!window.confirm(t("vault.makeMainConfirm"))) return;
          void makeMain().then(() => {
            toast.success(t("vault.mainSet"));
            onDone();
          });
        }}
      >
        {t("vault.makeMain")}
      </Button>
    </div>
  );
}

function SettingsDialog() {
  const { t } = useT();
  const bio = useBiometryLabel();
  const sync = useSyncStatus();
  const [on, setOn] = useState(faceIdOnHere());
  const [shared, setShared] = useState(hiddenSyncOn());
  const [cover, setCover] = useState(coverOfOpenSection());
  const [busy, setBusy] = useState(false);
  const [mainState, setMainState] = useState({ can: canMakeMain(), is: isMainOpen() });
  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[88vh] max-w-sm overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl">
            <Lock className="size-5" /> {t("vault.settings")}
          </DialogTitle>
          <DialogDescription>{t("vault.settingsDesc")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {mainState.can ? (
            <MakeMainBlock onDone={() => setMainState({ can: canMakeMain(), is: isMainOpen() })} />
          ) : null}
          {mainState.is ? <SectionsBlock /> : null}
          <div className="rounded-lg border p-3">
            <label className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 font-semibold">
                <ScanFace className="size-4" /> {t("vault.useBio", { bio: bio ?? "Face ID" })}
              </span>
              <Switch
                checked={on}
                disabled={!bio || busy}
                onCheckedChange={(v) => {
                  setBusy(true);
                  void setFaceId(v)
                    .then((ok) => ok && setOn(v))
                    .finally(() => setBusy(false));
                }}
              />
            </label>
            <p className="mt-2 text-xs text-muted-foreground">
              {bio
                ? t("vault.bioHint", { bio })
                : t(isAndroid() ? "vault.bioUnavailableAndroid" : "vault.bioUnavailable")}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <label className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 font-semibold">
                <Cloud className="size-4" /> {t("vault.syncToggle")}
              </span>
              <Switch
                checked={shared}
                disabled={!sync.linked}
                onCheckedChange={(v) => {
                  setHiddenSync(v);
                  setShared(v);
                  if (v) void syncNow();
                }}
              />
            </label>
            <p className="mt-2 text-xs text-muted-foreground">
              {!sync.linked ? t("vault.syncNeedsFolder") : t("vault.syncHint")}
            </p>
            {shared && sync.hiddenConflict ? (
              <p className="mt-2 text-xs font-semibold text-destructive">
                {t("vault.syncConflict")}
              </p>
            ) : null}
          </div>
          <div className="rounded-lg border p-3">
            <p className="flex items-center gap-2 font-semibold">
              <VenetianMask className="size-4" /> {t("vault.cover")}
            </p>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {cover ? t("vault.coverActive") : t("vault.coverHint")}
            </p>
            {cover ? (
              <Button
                variant="outline"
                size="sm"
                className="mt-2 w-full justify-start text-destructive"
                onClick={() => {
                  if (!window.confirm(t("vault.coverDeleteConfirm"))) return;
                  void deleteCoverSection().then(() => setCover(null));
                }}
              >
                <UserRoundX className="size-4" /> {t("vault.coverDelete")}
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="mt-2 w-full justify-start"
                onClick={() => showVaultDialog({ kind: "cover" })}
              >
                <VenetianMask className="size-4" /> {t("vault.coverCreate")}
              </Button>
            )}
          </div>
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={() => showVaultDialog({ kind: "newPassword", afterRecovery: false })}
          >
            <Lock className="size-4" /> {t("vault.changePassword")}
          </Button>
          <div>
            <Button
              variant="outline"
              className="w-full justify-start"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void renewRecoveryKey()
                  .then((recoveryKey) => showVaultDialog({ kind: "key", recoveryKey }))
                  .catch(() => setBusy(false));
              }}
            >
              <KeyRound className="size-4" /> {t("vault.newKey")}
            </Button>
            <p className="mt-1.5 text-xs text-muted-foreground">{t("vault.newKeyHint")}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ResetDialog() {
  const { t, language } = useT();
  const [busy, setBusy] = useState(false);
  const [at, setAt] = useState(pendingResetAt);
  const day = (ms: number) =>
    new Date(ms).toLocaleDateString(localeOf(language), {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  const confirm = async () => {
    setBusy(true);
    const owner = await biometry.owner(t("vault.resetOwnerReason"));
    setBusy(false);
    if (owner === "failed") {
      toast.error(t("vault.resetOwnerFailed"));
      return;
    }
    const when = scheduleReset();
    setAt(when);
    toast(t("vault.resetScheduled", { date: day(when) }));
    close();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && close()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">
            {at ? t("vault.resetPendingTitle") : t("vault.resetTitle")}
          </DialogTitle>
          <DialogDescription>
            {at ? t("vault.resetPendingDesc", { date: day(at) }) : t("vault.resetDesc")}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-2">
          {at ? (
            <>
              <Button variant="outline" onClick={close}>
                {t("info.close")}
              </Button>
              <Button
                onClick={() => {
                  cancelReset();
                  toast(t("vault.resetCancelled"));
                  close();
                }}
              >
                {t("vault.resetCancel")}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={close} disabled={busy}>
                {t("vault.cancel")}
              </Button>
              <Button variant="destructive" disabled={busy} onClick={() => void confirm()}>
                {t("vault.resetConfirm")}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CoverDialog() {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && close()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl">
            <VenetianMask className="size-5" /> {t("vault.coverTitle")}
          </DialogTitle>
          <DialogDescription>{t("vault.coverDesc")}</DialogDescription>
        </DialogHeader>
        <NewPassword
          busy={busy}
          submitLabel={t("vault.next")}
          onSubmit={(pw) => {
            setBusy(true);
            void createCoverSection(pw).then((r) => {
              if (!r.ok) {
                setBusy(false);
                toast.error(t(r.reason === "taken" ? "vault.passwordTaken" : "vault.coverFull"));
                return;
              }
              toast.success(t("vault.coverCreated"), { duration: 8000 });
              showVaultDialog({ kind: "key", recoveryKey: r.recoveryKey });
            });
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Inside a section: library books to move into it. */
function AddBooksDialog() {
  const { t, language } = useT();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const books = getLibrarySnapshot()
    .books.filter((b) => !b.hidden)
    .sort((a, b) => a.title.localeCompare(b.title, localeOf(language)));
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && close()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{t("vault.addBooksTitle")}</DialogTitle>
          <DialogDescription>{t("vault.addBooksDesc")}</DialogDescription>
        </DialogHeader>
        <div className="max-h-[55vh] space-y-1 overflow-y-auto">
          {books.map((b) => (
            <label
              key={b.id}
              className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-accent"
            >
              <Checkbox
                checked={picked.has(b.id)}
                onCheckedChange={(v) => {
                  const next = new Set(picked);
                  if (v === true) next.add(b.id);
                  else next.delete(b.id);
                  setPicked(next);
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
          ))}
        </div>
        <DialogFooter>
          <Button
            disabled={busy || !picked.size}
            onClick={() => {
              setBusy(true);
              const slot = activeSlot();
              void (async () => {
                for (const b of books.filter((x) => picked.has(x.id))) {
                  try {
                    await hideBook(b, slot);
                  } catch (e) {
                    console.warn("hide failed", e);
                  }
                }
                toast.success(t("vault.added"));
                close();
              })();
            }}
          >
            {busy ? t("vault.working") : t("vault.addBooksConfirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** All the windows of the hidden books; one at a time. */
/** the guide of the hidden books (from the section's bar or from the password dialog) */
function GuideDialog({ back }: { back?: VaultDialog | undefined }) {
  const { t, language } = useT();
  const leave = () => (back ? showVaultDialog(back) : close());
  return (
    <Dialog open onOpenChange={(o) => !o && leave()}>
      <DialogContent className="max-h-[88vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl">
            <CircleHelp className="size-5" /> {t("vault.guide")}
          </DialogTitle>
          <DialogDescription className="sr-only">{t("vault.guide")}</DialogDescription>
        </DialogHeader>
        <GuideView sections={guides(language).vault} />
        <DialogFooter>
          <Button type="button" onClick={leave}>
            {back ? t("vault.goBack") : t("info.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function VaultDialogs() {
  const d = useVaultDialog();
  if (!d) return null;
  switch (d.kind) {
    case "key":
      return (
        <KeyDialog
          key="key"
          recoveryKey={d.recoveryKey}
          then={d.then}
          into={d.into}
          after={d.after}
        />
      );
    case "lockDiary":
      return <LockDiaryDialog key="lockDiary" title={d.title} onSlot={d.onSlot} />;
    case "unlock":
      return <UnlockDialog key="unlock" />;
    case "recovery":
      return <RecoveryDialog key="recovery" />;
    case "newPassword":
      return <NewPasswordDialog key="np" afterRecovery={d.afterRecovery} />;
    case "settings":
      return <SettingsDialog key="settings" />;
    case "reset":
      return <ResetDialog key="reset" />;
    case "cover":
      return <CoverDialog key="cover" />;
    case "addBooks":
      return <AddBooksDialog key="addBooks" />;
    case "guide":
      return <GuideDialog key="guide" back={d.back} />;
  }
}
