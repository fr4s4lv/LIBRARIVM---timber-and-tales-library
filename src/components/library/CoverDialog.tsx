import { ImagePlus, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useT } from "@/lib/i18n";
import {
  applyCustomCover,
  hasCustomCover,
  LIBRARY_SCOPE,
  resetCustomCover,
} from "@/lib/library/customCover";
import { normalizeCover } from "@/lib/library/import";
import {
  BOOK_PRESETS,
  COLLECTION_PRESETS,
  drawPreset,
  presetBlob,
  type CoverPreset,
} from "@/lib/library/presets";
import {
  collectionCoverKey,
  coverKey,
  setCollectionCover,
  useCoverUrl,
  useLibrary,
} from "@/lib/library/store";
import type { BookMeta, Collection } from "@/lib/library/types";

function PresetThumb({
  id,
  disabled,
  onPick,
}: {
  id: CoverPreset;
  disabled: boolean;
  onPick: (id: CoverPreset) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawPreset(ref.current, id);
  }, [id]);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onPick(id)}
      aria-label={id}
      className="overflow-hidden rounded-md border shadow-sm transition active:scale-95 disabled:opacity-50"
      style={{ aspectRatio: "2 / 3" }}
    >
      <canvas ref={ref} className="block h-full w-full" />
    </button>
  );
}

function Preview({ url, fallback }: { url: string | undefined; fallback: string }) {
  return (
    <div
      className="mx-auto grid w-36 place-items-center overflow-hidden rounded-lg border bg-muted shadow-md"
      style={{ aspectRatio: "2 / 3" }}
    >
      {url ? (
        <img src={url} alt="" className="h-full w-full object-cover" draggable={false} />
      ) : (
        <span className="px-3 text-center font-display text-sm font-semibold">{fallback}</span>
      )}
    </div>
  );
}

function Body({
  presets,
  url,
  fallback,
  busy,
  canReset,
  everywhere,
  onEverywhere,
  onImage,
  onPreset,
  onReset,
  onClose,
}: {
  presets: readonly CoverPreset[];
  url: string | undefined;
  fallback: string;
  busy: boolean;
  canReset: boolean;
  /** books only: whether the cover applies to every view */
  everywhere: boolean | null;
  onEverywhere: (v: boolean) => void;
  onImage: (file: File) => void;
  onPreset: (id: CoverPreset) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const { t } = useT();
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-center font-display text-3xl">{t("cover.title")}</DialogTitle>
        <DialogDescription className="text-center">{t("cover.desc")}</DialogDescription>
      </DialogHeader>
      <Preview url={url} fallback={fallback} />
      <Button
        type="button"
        className="w-full"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        <ImagePlus className="size-4" /> {t("cover.choose")}
      </Button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImage(f);
          e.target.value = "";
        }}
      />
      {canReset ? (
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={busy}
          onClick={onReset}
        >
          <RotateCcw className="size-4" /> {t("cover.reset")}
        </Button>
      ) : null}
      {everywhere !== null ? (
        <label className="flex items-start gap-3 rounded-lg border p-3">
          <Switch checked={everywhere} onCheckedChange={onEverywhere} className="mt-0.5" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{t("cover.sync")}</span>
            <span className="block text-xs leading-relaxed text-muted-foreground">
              {everywhere ? t("cover.syncOn") : t("cover.syncOff")}
            </span>
          </span>
        </label>
      ) : null}
      <div>
        <p className="mb-2 text-sm font-semibold">{t("cover.presets")}</p>
        <div className="grid grid-cols-5 gap-2">
          {presets.map((id) => (
            <PresetThumb key={id} id={id} disabled={busy} onPick={onPreset} />
          ))}
        </div>
      </div>
      <Button type="button" variant="ghost" className="w-full" onClick={onClose}>
        {t("cover.close")}
      </Button>
    </>
  );
}

/** Edit the cover of a book: an image of your own or a preset, for every view or only the current one. */
export function BookCoverDialog({
  book,
  scope,
  onClose,
}: {
  book: BookMeta | null;
  /** the view the menu was opened from: the library or a collection id */
  scope: string;
  onClose: () => void;
}) {
  const { t } = useT();
  const { books } = useLibrary();
  const live = (book && books.find((b) => b.id === book.id)) || book;
  const [everywhere, setEverywhere] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setEverywhere(true);
    setBusy(false);
  }, [book?.id]);

  const overridden = !!live?.coverOverrides?.[scope];
  const url = useCoverUrl(live?.id ?? "", live?.hasCover ?? false, live?.coverVersion, {
    key: live && overridden ? coverKey(live.id, scope) : live?.id,
    rev: live?.coverRev,
  });

  const run = async (make: () => Promise<Blob | null>) => {
    if (!live) return;
    setBusy(true);
    const image = await make().catch(() => null);
    const ok = image
      ? await applyCustomCover(live, image, scope, everywhere).catch(() => false)
      : false;
    setBusy(false);
    if (ok) toast.success(t("toast.coverChanged"));
    else toast.error(t("cover.error"));
  };

  return (
    <Dialog open={!!book} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-sm gap-4 overflow-y-auto">
        <Body
          presets={BOOK_PRESETS}
          url={url}
          fallback={live?.title ?? ""}
          busy={busy}
          canReset={!!live && hasCustomCover(live, scope)}
          everywhere={everywhere}
          onEverywhere={setEverywhere}
          onImage={(f) => void run(async () => f)}
          onPreset={(id) => void run(() => presetBlob(id, live?.title))}
          onReset={() => {
            if (!live) return;
            setBusy(true);
            void resetCustomCover(live, scope)
              .catch(() => undefined)
              .then(() => {
                setBusy(false);
                toast.success(t("toast.coverReset"));
              });
          }}
          onClose={onClose}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Edit the cover of a collection: plain classic presets or an image of your own. */
export function CollectionCoverDialog({
  collection,
  onClose,
}: {
  collection: Collection | null;
  onClose: () => void;
}) {
  const { t } = useT();
  const { collections } = useLibrary();
  const live = (collection && collections.find((c) => c.id === collection.id)) || collection;
  const [busy, setBusy] = useState(false);
  const url = useCoverUrl(collectionCoverKey(live?.id ?? ""), !!live?.hasCover, undefined, {
    rev: live?.coverRev,
  });

  const set = async (make: () => Promise<Blob | null>) => {
    if (!live) return;
    setBusy(true);
    const image = await make().catch(() => null);
    if (image) await setCollectionCover(live.id, image).catch(() => undefined);
    setBusy(false);
    if (image) toast.success(t("toast.coverChanged"));
    else toast.error(t("cover.error"));
  };

  return (
    <Dialog open={!!collection} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-sm gap-4 overflow-y-auto">
        <Body
          presets={COLLECTION_PRESETS}
          url={live?.hasCover ? url : undefined}
          fallback={live?.name ?? ""}
          busy={busy}
          canReset={!!live?.hasCover}
          everywhere={null}
          onEverywhere={() => undefined}
          onImage={(f) => void set(async () => (await normalizeCover(f))?.blob ?? null)}
          onPreset={(id) => void set(() => presetBlob(id))}
          onReset={() => {
            if (!live) return;
            setBusy(true);
            void setCollectionCover(live.id, null).then(() => {
              setBusy(false);
              toast.success(t("toast.coverReset"));
            });
          }}
          onClose={onClose}
        />
      </DialogContent>
    </Dialog>
  );
}
