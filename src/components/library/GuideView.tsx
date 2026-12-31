// The guides (of the app and of the hidden books): sections that open one at a time, with
// bullets, sub-points, numbered steps and **bold** words.
import { Fragment, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { GuideItem, GuideSection } from "@/lib/guide-content";
import { cn } from "@/lib/utils";

/** **bold** → <strong> */
function rich(s: string): ReactNode {
  const parts = s.split(/\*\*(.+?)\*\*/g);
  return parts.map((part, i) =>
    i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>,
  );
}

function Items({ items, ordered }: { items: GuideItem[]; ordered?: boolean | undefined }) {
  // consecutive points form one list; a paragraph stands on its own
  const groups: Array<{ list: Extract<GuideItem, { text: string }>[] } | { p: string }> = [];
  for (const it of items) {
    if ("p" in it) groups.push({ p: it.p });
    else {
      const last = groups[groups.length - 1];
      if (last && "list" in last) last.list.push(it);
      else groups.push({ list: [it] });
    }
  }
  const List = ordered ? "ol" : "ul";
  return (
    <>
      {groups.map((g, gi) =>
        "p" in g ? (
          <p key={gi}>{rich(g.p)}</p>
        ) : (
          <List key={gi} className={cn("space-y-1.5 pl-5", ordered ? "list-decimal" : "list-disc")}>
            {g.list.map((it, i) => {
              const Sub = it.ordered ? "ol" : "ul";
              return (
                <li key={i} className="pl-0.5 marker:text-muted-foreground">
                  {rich(it.text)}
                  {it.sub?.length ? (
                    <Sub
                      className={cn(
                        "mt-1 space-y-1 pl-5",
                        it.ordered ? "list-decimal" : "list-[circle]",
                      )}
                    >
                      {it.sub.map((x, k) => (
                        <li key={k} className="marker:text-muted-foreground">
                          {rich(x)}
                        </li>
                      ))}
                    </Sub>
                  ) : null}
                </li>
              );
            })}
          </List>
        ),
      )}
    </>
  );
}

export function GuideView({ sections }: { sections: GuideSection[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="divide-y rounded-lg border">
      {sections.map((s, i) => {
        const isOpen = open === i;
        return (
          <section key={s.title}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
              className="flex w-full items-center gap-2 px-3 py-3 text-left font-semibold"
            >
              <span className="w-6 flex-none text-muted-foreground tabular-nums">{i + 1}.</span>
              <span className="min-w-0 flex-1">{s.title}</span>
              <ChevronDown
                className={cn(
                  "size-4 flex-none text-muted-foreground transition",
                  isOpen && "rotate-180",
                )}
              />
            </button>
            {isOpen ? (
              <div className="space-y-2 px-3 pb-3 text-sm leading-relaxed">
                <Items items={s.items} ordered={s.ordered} />
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
