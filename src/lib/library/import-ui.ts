import { toast } from "sonner";
import { t as translateNow, tn as translateNowPlural } from "@/lib/i18n";

/** Imports files into the library, telling how it goes with toasts. */
export async function importWithToasts(files: File[]): Promise<void> {
  if (!files.length) return;
  const id = toast.loading(
    files.length === 1
      ? translateNow("toast.importingOne", { name: files[0]?.name ?? "…" })
      : translateNow("toast.importingMany", { n: files.length }),
  );
  const { importFiles } = await import("@/lib/library/import");
  const res = await importFiles(files, (done, total, name) => {
    if (total > 1 && name)
      toast.loading(translateNow("toast.importingProgress", { i: done + 1, n: total, name }), {
        id,
      });
  });
  toast.dismiss(id);
  if (res.imported.length) {
    toast.success(
      res.imported.length === 1
        ? translateNow("toast.addedOne", { title: res.imported[0]?.title ?? "" })
        : translateNowPlural("toast.addedMany", res.imported.length),
    );
  }
  for (const b of res.imported.filter((x) => x.damage)) {
    toast.warning(translateNow("toast.importDamaged", { title: b.title }), {
      description: translateNow("toast.importDamagedHint"),
      duration: 10000,
    });
  }
  for (const f of res.failed) {
    toast.error(translateNow("toast.notImported", { name: f.name }), {
      description: f.reason,
      duration: 9000,
    });
  }
}
