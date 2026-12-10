import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * The page selector with previews (as in Apple Books): a row of small pages across the bar; under
 * the finger the pages grow, and a large preview of the page shows above, with its number. On
 * release the reader goes there.
 */
export function PageScrubber({
  total,
  current,
  thumbnail,
  onGo,
  label,
}: {
  total: number;
  current: number;
  thumbnail: (page: number, width: number) => Promise<string | null>;
  onGo: (page: number) => void;
  label: (page: number) => string;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState<{ x: number; page: number } | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [big, setBig] = useState<string | null>(null);

  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // one small page every ~26px, the pages of the book spread evenly over them
  const slots = Math.max(2, Math.min(total, Math.floor(width / 26)));
  const pages = useMemo(
    () =>
      Array.from({ length: slots }, (_, i) =>
        Math.round(1 + (i * (total - 1)) / Math.max(1, slots - 1)),
      ),
    [slots, total],
  );

  useEffect(() => {
    let alive = true;
    for (const p of pages) {
      void thumbnail(p, 64).then((u) => {
        if (alive && u) setUrls((m) => (m[p] === u ? m : { ...m, [p]: u }));
      });
    }
    return () => {
      alive = false;
    };
  }, [pages, thumbnail]);

  // the large preview of the page under the finger (sharper, rendered on demand)
  useEffect(() => {
    if (!drag) return setBig(null);
    let alive = true;
    const t = setTimeout(() => {
      void thumbnail(drag.page, 320).then((u) => alive && setBig(u));
    }, 40);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [drag?.page, thumbnail]); // eslint-disable-line react-hooks/exhaustive-deps

  const pageAt = (clientX: number) => {
    const r = bar.current!.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    return { x: clientX - r.left, page: Math.round(1 + f * (total - 1)) };
  };

  const step = width / slots;
  const activeX = drag ? drag.x : ((current - 1) / Math.max(1, total - 1)) * width;

  return (
    <div className="relative select-none">
      {drag ? (
        <div
          className="page-scrub-preview pointer-events-none absolute bottom-full z-30 mb-4 flex flex-col items-center"
          style={{
            left: Math.min(Math.max(drag.x, 90), width - 90),
            transform: "translateX(-50%)",
          }}
        >
          <div
            className="overflow-hidden rounded-md border bg-white shadow-2xl"
            style={{ width: 160 }}
          >
            {big || urls[drag.page] ? (
              <img src={big ?? urls[drag.page]} alt="" className="block w-full" />
            ) : (
              <div className="aspect-[3/4] w-full" />
            )}
          </div>
          <span className="mt-1.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums reader-bar">
            {label(drag.page)}
          </span>
        </div>
      ) : null}
      <div
        ref={bar}
        className="flex h-12 items-end touch-none"
        role="slider"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={current}
        tabIndex={0}
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture?.(e.pointerId);
          setDrag(pageAt(e.clientX));
        }}
        onPointerMove={(e) => drag && setDrag(pageAt(e.clientX))}
        onPointerUp={(e) => {
          const at = pageAt(e.clientX);
          setDrag(null);
          onGo(at.page);
        }}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") onGo(Math.min(total, current + 1));
          if (e.key === "ArrowLeft") onGo(Math.max(1, current - 1));
        }}
      >
        {pages.map((p, i) => {
          const cx = (i + 0.5) * step;
          // the pages near the finger (or the current page) grow
          const d = Math.abs(cx - activeX) / Math.max(step, 1);
          const grow = drag ? Math.max(0, 1.9 - d * 0.55) : Math.max(0, 0.5 - d * 0.5);
          return (
            <div key={i} className="flex flex-1 justify-center" style={{ minWidth: 0 }}>
              <div
                className={cn(
                  "origin-bottom overflow-hidden rounded-[2px] bg-white/80 shadow-sm ring-1 ring-black/15 transition-transform duration-75",
                )}
                style={{
                  width: Math.min(20, step - 4),
                  aspectRatio: "3 / 4",
                  transform: `scale(${1 + grow})`,
                }}
              >
                {urls[p] ? (
                  <img src={urls[p]} alt="" className="block h-full w-full object-cover" />
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
