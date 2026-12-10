import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { loadPaperTexture, READER_PAPERS, type ReaderPaper } from "@/lib/reader-options";
import { cn } from "@/lib/utils";

interface Props {
  value: ReaderPaper;
  onChange: (paper: ReaderPaper) => void;
}

/** Grid of paper types, each shown with a small preview of its texture. */
export function PaperPicker({ value, onChange }: Props) {
  const { t, td } = useT();
  const [textures, setTextures] = useState<Partial<Record<ReaderPaper, string>>>({});

  useEffect(() => {
    let alive = true;
    for (const id of READER_PAPERS) {
      void loadPaperTexture(id)
        .then((url) => {
          if (alive && url) setTextures((prev) => ({ ...prev, [id]: url }));
        })
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t("rs.paper")}>
      {READER_PAPERS.map((id) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          onClick={() => onChange(id)}
          className="group text-center"
        >
          <span
            className={cn(
              "paper-swatch mx-auto grid aspect-[4/3] w-full place-items-center rounded-lg border-2 font-reading text-lg font-semibold",
              value === id
                ? "border-primary ring-2 ring-primary/30"
                : "border-border group-hover:scale-[1.03]",
            )}
            style={textures[id] ? { backgroundImage: `url("${textures[id]}")` } : undefined}
          >
            Aa
          </span>
          <span
            className={cn(
              "mt-1 block text-[11px] leading-tight",
              value === id ? "font-bold text-primary" : "text-muted-foreground",
            )}
          >
            {td(`paper.${id}`)}
          </span>
        </button>
      ))}
    </div>
  );
}
