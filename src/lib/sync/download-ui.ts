// The actions of the books on request, with their messages (book menu and selection).
import { toast } from "sonner";
import { t as translateNow } from "@/lib/i18n";
import { fetchRemoteBook, removeDownload } from "./engine";

/** downloads the file of a book on request (from its menu) */
export async function downloadOne(id: string) {
  const blob = await fetchRemoteBook(id);
  if (!blob) toast.error(translateNow("dl.failed"));
}

/** removes the download of a book, keeping it in the library (from its menu or the selection) */
export async function removeOne(id: string, quiet = false): Promise<boolean> {
  let r = await removeDownload(id);
  if (r === "changedHere") {
    if (!window.confirm(translateNow("dl.changedConfirm"))) return false;
    r = await removeDownload(id, true);
  }
  if (r === "done") return true;
  if (!quiet) toast.error(translateNow(r === "noFolder" ? "dl.noFolder" : "dl.notInFolder"));
  return false;
}
