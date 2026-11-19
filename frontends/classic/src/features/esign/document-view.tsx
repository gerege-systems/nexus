"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, X } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { openPDF } from "./signature-placer";

/**
 * The e-ID stamp the backend draws for this signer (eidsign autoStamp): the foot
 * of the last page, the first signer on the left, the second on the right, a
 * row up from the third. Points from the page's lower-left corner.
 */
export const STAMP = { w: 220, h: 64, margin: 36, gap: 8 };

/** The drag payload a field carries from the «Талбар» panel onto a page. */
export const FIELD_DRAG = "application/x-esign-field";

/** A handwritten signature or a stamp the signer put on a page; points, from the page's lower-left. */
export type PlacedMark = {
  id: string;
  kind: "signature" | "stamp";
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  src: string;
  /** On every page at this place — a contract signed or stamped page by page. */
  all?: boolean;
};

type Spot = { page: number; x: number; y: number };

/** Where this signer's stamp lands: their turn is the signatures the PDF already carries. */
async function stampFor(file: File, pages: number) {
  // ponytail: counts /ByteRange markers, as the backend does; an unsigned field left by an editor would count too.
  const turn = ((await file.text()).match(/\/ByteRange\s*\[/g) ?? []).length;
  // Once signed through e-ID the document ends with its verification page, which takes no stamp.
  return { turn, page: turn > 0 && pages > 1 ? pages - 1 : pages };
}

/**
 * The document, every page drawn with pdf.js: where the e-ID signature will go,
 * and the signer's own signature and stamp fields, each dragged into place.
 */
export function DocumentView({
  file,
  onMove,
  marks,
  onMarks,
  onDropField,
}: {
  file: File;
  onMove: (p: Spot | null) => void;
  marks: PlacedMark[];
  onMarks: (next: PlacedMark[]) => void;
  /** A field dropped from the panel at a spot (its centre). */
  onDropField: (kind: PlacedMark["kind"], at: Spot) => void;
}) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = useState<{ w: number; h: number }[]>([]);
  const [stamp, setStamp] = useState<{ turn: number; page: number } | null>(null);
  // Where the signer moved the e-ID stamp; null while it is where their turn puts it.
  const [moved, setMoved] = useState<Spot | null>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [failed, setFailed] = useState(false);
  useEffect(() => onMove(moved), [moved, onMove]);

  useEffect(() => {
    let live = true;
    let observer: IntersectionObserver | undefined;
    setFailed(false);
    setSizes([]);
    setMoved(null);
    void (async () => {
      try {
        const doc = await openPDF(await file.arrayBuffer());
        const all: { w: number; h: number }[] = [];
        for (let n = 1; n <= doc.numPages; n++) {
          const page = await doc.getPage(n);
          const v = page.getViewport({ scale: 1, rotation: ((page.rotate % 360) + 360) % 360 });
          all.push({ w: v.width, h: v.height });
        }
        if (!live) return;
        setSizes(all);
        setStamp(await stampFor(file, doc.numPages));
        // The canvases exist from the next render on. A page is drawn when it
        // nears the view, once, sharp enough for the screen and a little zoom:
        // drawing every page at once at twice the size made long documents crawl.
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
        const width = (box.current?.clientWidth || 600) * Math.min(window.devicePixelRatio || 1, 2) * 1.25;
        const drawn = new Set<number>();
        const draw = async (n: number) => {
          if (drawn.has(n) || !live) return;
          drawn.add(n);
          const page = await doc.getPage(n);
          const rotation = ((page.rotate % 360) + 360) % 360;
          const view = page.getViewport({ scale: width / all[n - 1].w, rotation });
          const c = box.current?.querySelector<HTMLCanvasElement>(`canvas[data-page="${n}"]`);
          if (!c || !live) return;
          c.width = view.width;
          c.height = view.height;
          await page.render({ canvas: c, viewport: view, background: "#ffffff" }).promise;
        };
        observer = new IntersectionObserver(
          (entries) => {
            for (const e of entries) if (e.isIntersecting) void draw(Number((e.target as HTMLElement).dataset.page));
          },
          { root: box.current, rootMargin: "600px 0px" },
        );
        box.current?.querySelectorAll("canvas[data-page]").forEach((c) => observer?.observe(c));
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
      observer?.disconnect();
    };
  }, [file]);
  if (failed) return null;

  const tool = "grid h-9 min-w-9 place-items-center rounded-lg px-2 text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-40";
  return (
    <div className="min-w-0 flex-1 overflow-hidden rounded-2xl border border-line">
      <div className="flex items-center gap-2 bg-[#323639] px-3 py-1.5 text-white">
        <span className="font-mono text-xs">{sizes.length ? t("esign.message.pages_n", { n: sizes.length }) : "…"}</span>
        {moved ? (
          <button type="button" className={`${tool} text-xs`} onClick={() => setMoved(null)}>
            {t("esign.action.reset_position")}
          </button>
        ) : null}
        <span className="ms-auto flex items-center gap-1">
          <button
            type="button"
            className={tool}
            disabled={zoom <= 0.5}
            onClick={() => setZoom(zoom - 0.25)}
            aria-label={t("esign.action.zoom_out")}
          >
            −
          </button>
          <span className="w-14 rounded bg-black/30 py-1 text-center font-mono text-xs">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className={tool}
            disabled={zoom >= 2}
            onClick={() => setZoom(zoom + 0.25)}
            aria-label={t("esign.action.zoom_in")}
          >
            +
          </button>
        </span>
      </div>
      <div
        ref={box}
        data-viewer
        className="relative flex max-h-[75vh] flex-col items-center gap-3 overflow-auto bg-[#525659] p-3"
        aria-label={t("esign.view.document")}
      >
        {sizes.length === 0 ? <p className="p-6 text-sm text-white/80">{t("esign.message.loading_document")}</p> : null}
        {sizes.map((size, i) => {
          const page = i + 1;
          const auto = !moved && stamp?.page === page ? stamp : null;
          const eid = moved
            ? moved.page === page
              ? moved
              : null
            : auto && {
                x: auto.turn % 2 === 0 ? STAMP.margin : size.w - STAMP.margin - STAMP.w,
                y: STAMP.margin + Math.floor(auto.turn / 2) * (STAMP.h + STAMP.gap),
              };
          // Pointer → page points (y from the bottom).
          const toPage = (el: HTMLElement, clientX: number, clientY: number) => {
            const r = el.getBoundingClientRect();
            return { x: ((clientX - r.left) / r.width) * size.w, y: ((r.bottom - clientY) / r.height) * size.h };
          };
          const keep = (v: number, room: number) => Math.round(Math.min(Math.max(0, v), Math.max(0, room)));
          // A field, the e-ID stamp included ("eid"), moved to a spot on this page.
          const moveTo = (id: string, x: number, y: number) => {
            if (id === "eid") return setMoved({ page, x: keep(x, size.w - STAMP.w), y: keep(y, size.h - STAMP.h) });
            onMarks(marks.map((m) => (m.id === id ? { ...m, page, x: keep(x, size.w - m.width), y: keep(y, size.h - m.height) } : m)));
          };
          const grab = (id: string, at: { x: number; y: number }) => (e: React.PointerEvent<HTMLElement>) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            const p = toPage(e.currentTarget.parentElement!, e.clientX, e.clientY);
            drag.current = { id, dx: p.x - at.x, dy: p.y - at.y };
          };
          const follow = (e: React.PointerEvent<HTMLElement>) => {
            if (!drag.current) return;
            const p = toPage(e.currentTarget.parentElement!, e.clientX, e.clientY);
            moveTo(drag.current.id, p.x - drag.current.dx, p.y - drag.current.dy);
          };
          const box = (x: number, y: number, w: number, h: number) => ({
            left: `${(x / size.w) * 100}%`,
            bottom: `${(y / size.h) * 100}%`,
            width: `${(w / size.w) * 100}%`,
            height: `${(h / size.h) * 100}%`,
          });
          return (
            <div
              key={i}
              className="relative shrink-0 bg-white shadow-md"
              style={{ width: `${zoom * 100}%`, aspectRatio: `${size.w} / ${size.h}` }}
              // The page and its size in points, for a field clicked in (sign-form inView).
              data-sheet={page}
              data-w={size.w}
              data-h={size.h}
              onDragOver={(e) => e.dataTransfer.types.includes(FIELD_DRAG) && e.preventDefault()}
              onDrop={(e) => {
                const kind = e.dataTransfer.getData(FIELD_DRAG);
                if (kind !== "signature" && kind !== "stamp") return;
                e.preventDefault();
                onDropField(kind, { page, ...toPage(e.currentTarget, e.clientX, e.clientY) });
              }}
            >
              <canvas data-page={page} aria-label={t("esign.view.page_n", { page })} className="block size-full" />
              {eid ? (
                <div
                  role="img"
                  data-stamp
                  aria-label={t("esign.message.eid_stamp_drag")}
                  className="absolute flex cursor-grab touch-none items-center justify-center rounded-none border-2 border-dashed border-accent bg-accent-soft/80 text-center text-[clamp(9px,1.4vw,13px)] font-bold text-accent select-none active:cursor-grabbing"
                  onPointerDown={grab("eid", eid)}
                  onPointerMove={follow}
                  onPointerUp={() => (drag.current = null)}
                  style={box(eid.x, eid.y, STAMP.w, STAMP.h)}
                >
                  {t("esign.view.eid_stamp")}
                </div>
              ) : null}
              {marks
                .filter((m) => m.all || m.page === page)
                .map((m) => (
                  <div
                    key={m.id}
                    role="img"
                    aria-label={t(m.kind === "signature" ? "esign.message.signature_drag" : "esign.message.stamp_drag")}
                    className="group absolute cursor-grab touch-none rounded-none outline-1 outline-accent/60 outline-dashed select-none hover:outline-2 active:cursor-grabbing"
                    onPointerDown={grab(m.id, m)}
                    onPointerMove={follow}
                    onPointerUp={() => (drag.current = null)}
                    style={box(m.x, m.y, m.width, m.height)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL drawn here, nothing for next/image to optimise */}
                    <img src={m.src} alt="" draggable={false} className="pointer-events-none size-full object-contain" />
                    <button
                      type="button"
                      aria-pressed={!!m.all}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => onMarks(marks.map((x) => (x.id === m.id ? { ...x, all: !x.all } : x)))}
                      aria-label={t("esign.action.all_pages")}
                      title={t("esign.action.all_pages")}
                      // A card before the mark, on its left: the mark on every page, or on this one.
                      className={`absolute top-1/2 right-full mr-1.5 flex w-16 -translate-y-1/2 touch-manipulation flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-[10px] leading-tight font-bold shadow-md ${m.all ? "border-accent bg-accent text-on-accent" : "border-line bg-surface text-accent"}`}
                    >
                      <Copy className="size-5" aria-hidden />
                      {t("esign.action.all_pages")}
                    </button>
                    <button
                      type="button"
                      aria-label={t("esign.action.remove_mark")}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => onMarks(marks.filter((x) => x.id !== m.id))}
                      className="absolute -top-3 -right-3 grid size-6 place-items-center rounded-full bg-danger text-on-accent shadow"
                    >
                      <X className="size-3.5" aria-hidden />
                    </button>
                  </div>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
