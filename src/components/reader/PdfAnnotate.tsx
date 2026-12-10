import { useEffect, useRef, useState } from "react";
import {
  Highlighter,
  Loader2,
  PenLine,
  Search,
  RotateCcw,
  StickyNote,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/lib/i18n";
import { HIGHLIGHT_COLORS, type PageAnnotation, type Rgb } from "@/lib/library/pdf-annotate";
import { cn } from "@/lib/utils";
import type { PdfTools, SearchHit } from "./types";

const css = (c: Rgb | null) => (c ? `rgb(${c[0]} ${c[1]} ${c[2]})` : "transparent");

/** Under the selected words of a PDF: highlight (a colour), correct, write a note. */
export function SelectionBar({
  busy,
  onHighlight,
  onClear,
  onCorrect,
  onNote,
}: {
  busy: boolean;
  onHighlight: (c: Rgb) => void;
  onClear: () => void;
  onCorrect: () => void;
  onNote: () => void;
}) {
  const { t } = useT();
  return (
    <div
      className="pdf-tools-bar fixed inset-x-0 z-30 mx-auto flex w-max max-w-[95vw] items-center gap-1 rounded-full border px-2 py-1.5 shadow-xl"
      style={{ bottom: "calc(env(safe-area-inset-bottom) + 96px)" }}
      onPointerDown={(e) => e.preventDefault()}
    >
      {busy ? <Loader2 className="mx-2 size-4 animate-spin" /> : null}
      <Highlighter className="ml-1 size-4 opacity-60" aria-hidden />
      {HIGHLIGHT_COLORS.map((c) => (
        <button
          key={c.id}
          type="button"
          disabled={busy}
          className="size-7 rounded-full border border-black/20"
          style={{ background: css(c.rgb) }}
          aria-label={t("pdf.highlight")}
          onClick={() => onHighlight(c.rgb)}
        />
      ))}
      <button
        type="button"
        disabled={busy}
        className="reader-btn size-8"
        aria-label={t("pdf.clear")}
        title={t("pdf.clear")}
        onClick={onClear}
      >
        <Trash2 className="size-4" />
      </button>
      <span className="mx-1 h-6 w-px bg-current opacity-20" />
      <button
        type="button"
        disabled={busy}
        className="reader-btn h-8 gap-1 px-2 text-xs"
        onClick={onCorrect}
      >
        <PenLine className="size-4" />
        {t("pdf.correct")}
      </button>
      <button
        type="button"
        disabled={busy}
        className="reader-btn h-8 gap-1 px-2 text-xs"
        onClick={onNote}
      >
        <StickyNote className="size-4" />
        {t("pdf.note")}
      </button>
    </div>
  );
}

const KIND_KEY = {
  highlight: "pdf.kind.highlight",
  underline: "pdf.kind.underline",
  strike: "pdf.kind.strike",
  squiggly: "pdf.kind.underline",
  note: "pdf.kind.note",
  text: "pdf.kind.text",
  ink: "pdf.kind.ink",
  shape: "pdf.kind.shape",
  correction: "pdf.kind.correction",
} as const satisfies Record<PageAnnotation["kind"], string>;

/** A tap on an annotation of the page: remove it, or give a highlight another colour. */
export function AnnotationBar({
  annotation,
  busy,
  onRemove,
  onRecolor,
  onClose,
}: {
  annotation: PageAnnotation;
  busy: boolean;
  onRemove: () => void;
  onRecolor: (c: Rgb) => void;
  onClose: () => void;
}) {
  const { t } = useT();
  const marking = annotation.kind === "highlight";
  return (
    <div
      className="pdf-tools-bar fixed inset-x-0 z-30 mx-auto flex w-max max-w-[95vw] items-center gap-1 rounded-full border px-2 py-1.5 shadow-xl"
      style={{ bottom: "calc(env(safe-area-inset-bottom) + 96px)" }}
    >
      {busy ? <Loader2 className="mx-2 size-4 animate-spin" /> : null}
      <span className="px-2 text-xs font-semibold">{t(KIND_KEY[annotation.kind])}</span>
      {marking
        ? HIGHLIGHT_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={busy}
              className="size-7 rounded-full border border-black/20"
              style={{ background: css(c.rgb) }}
              aria-label={t("pdf.recolor")}
              onClick={() => onRecolor(c.rgb)}
            />
          ))
        : null}
      <button
        type="button"
        disabled={busy}
        className="reader-btn h-8 gap-1 px-2 text-xs"
        onClick={onRemove}
      >
        <Trash2 className="size-4" />
        {t("pdf.remove")}
      </button>
      <button
        type="button"
        className="reader-btn h-8 w-8"
        onClick={onClose}
        aria-label={t("rs.close")}
      >
        <X className="size-4" />
      </button>
    </div>
  );
}

/** Correcting words, or writing a note on the page. */
export function TextDialog({
  mode,
  initial,
  onSave,
  onClose,
}: {
  mode: "correct" | "note";
  initial: string;
  onSave: (text: string) => void;
  onClose: () => void;
}) {
  const { t } = useT();
  const [text, setText] = useState(initial);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t(mode === "correct" ? "pdf.correctTitle" : "pdf.noteTitle")}</DialogTitle>
          <DialogDescription>
            {t(mode === "correct" ? "pdf.correctHint" : "pdf.noteHint")}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          autoFocus
          rows={mode === "correct" ? 3 : 5}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("pdf.cancel")}
          </Button>
          <Button disabled={!text.trim()} onClick={() => onSave(text)}>
            {t("pdf.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The search and the list of the annotations of a PDF (from the header of the reader). */
export function PdfToolsPanel({
  tools,
  onGo,
  onDone,
}: {
  tools: PdfTools;
  onGo: (page: number) => void;
  onDone: () => void;
}) {
  const { t } = useT();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [list, setList] = useState<PageAnnotation[] | null>(null);
  const [tab, setTab] = useState("search");
  const run = useRef(0);

  useEffect(() => {
    if (tab !== "notes" || list) return;
    let alive = true;
    void tools.annotations().then((l) => alive && setList(l));
    return () => {
      alive = false;
    };
  }, [tab, list, tools]);

  const search = async () => {
    const id = ++run.current;
    if (!q.trim()) return setHits(null);
    setHits(null);
    setProgress([0, 1]);
    const r = await tools.search(q, (d, n) => id === run.current && setProgress([d, n]));
    if (id !== run.current) return;
    setProgress(null);
    setHits(r);
  };

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="search">
          <Search className="mr-1 size-4" />
          {t("pdf.search")}
        </TabsTrigger>
        <TabsTrigger value="notes">
          <Highlighter className="mr-1 size-4" />
          {t("pdf.annotations")}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="search" className="space-y-2">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void search();
          }}
        >
          <input
            className="h-9 min-w-0 flex-1 rounded-md border bg-transparent px-3 text-sm"
            value={q}
            placeholder={t("pdf.searchPlaceholder")}
            onChange={(e) => setQ(e.target.value)}
            enterKeyHint="search"
          />
          <Button type="submit" size="sm" disabled={!q.trim()}>
            <Search className="size-4" />
          </Button>
        </form>
        {progress ? (
          <p className="text-xs opacity-70">
            {t("pdf.searching", { done: progress[0], total: progress[1] })}
          </p>
        ) : null}
        {hits ? (
          <p className="text-xs opacity-70">{t("pdf.results", { count: hits.length })}</p>
        ) : null}
        <div className="max-h-[50vh] space-y-1 overflow-y-auto">
          {hits?.slice(0, 500).map((h, i) => (
            <button
              key={i}
              type="button"
              className="block w-full rounded-md px-2 py-1.5 text-left text-xs hover:bg-black/5"
              onClick={() => {
                tools.showHit(h, q);
                onDone();
              }}
            >
              <span className="mr-2 font-semibold tabular-nums opacity-60">{h.page}</span>
              {h.before}
              <mark className="rounded-sm px-0.5">{h.match}</mark>
              {h.after}
            </button>
          ))}
        </div>
      </TabsContent>
      <TabsContent value="notes">
        <FileActions tools={tools} onDone={onDone} />
        {!list ? (
          <Loader2 className="mx-auto my-4 size-5 animate-spin opacity-60" />
        ) : list.length === 0 ? (
          <p className="py-3 text-center text-xs opacity-70">{t("pdf.noAnnotations")}</p>
        ) : (
          <div className="max-h-[55vh] space-y-1 overflow-y-auto">
            {list.map((a) => (
              <div
                key={`${a.page}-${a.id}`}
                className="flex items-center gap-2 rounded-md px-1 py-1"
              >
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs"
                  onClick={() => {
                    onGo(a.page);
                    onDone();
                  }}
                >
                  <span
                    className="size-3 flex-none rounded-full border border-black/20"
                    style={{ background: css(a.color) }}
                  />
                  <span className="font-semibold tabular-nums opacity-60">{a.page}</span>
                  <span className="truncate">
                    {t(KIND_KEY[a.kind])}
                    {a.contents ? ` — ${a.contents}` : ""}
                  </span>
                </button>
                <button
                  type="button"
                  className={cn("reader-btn h-8 w-8 flex-none")}
                  aria-label={t("pdf.remove")}
                  onClick={async () => {
                    await tools.remove(a);
                    setList((l) => l?.filter((x) => x !== a) ?? null);
                  }}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </TabsContent>
    </Tabs>
  );
}

/** Undo the last change, or go back to the file as it was before all of them. */
function FileActions({ tools, onDone }: { tools: PdfTools; onDone: () => void }) {
  const { t } = useT();
  const [orig, setOrig] = useState(false);
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    let alive = true;
    void tools.hasOriginal().then((v) => alive && setOrig(v));
    return () => {
      alive = false;
    };
  }, [tools]);
  if (!tools.canUndo() && !orig) return null;
  return (
    <div className="mb-2 flex flex-wrap gap-2 border-b pb-2">
      {tools.canUndo() ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            void tools.undo();
            onDone();
          }}
        >
          <Undo2 className="mr-1 size-4" />
          {t("pdf.undoLast")}
        </Button>
      ) : null}
      {orig ? (
        asking ? (
          <Button
            size="sm"
            variant="destructive"
            onClick={() => {
              void tools.restore();
              onDone();
            }}
          >
            {t("pdf.restoreConfirm")}
          </Button>
        ) : (
          <Button size="sm" variant="outline" onClick={() => setAsking(true)}>
            <RotateCcw className="mr-1 size-4" />
            {t("pdf.restore")}
          </Button>
        )
      ) : null}
    </div>
  );
}
