"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, QrCode, RotateCcw } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/**
 * Where the visible signature goes, as e-ID's demo places it (rp-eidmongolia-demo
 * SignaturePlacer): the page drawn with pdf.js and a 220 × 64 pt stamp dragged,
 * clicked or moved with the keys onto it. Points from the page's lower-left
 * corner, y up — what the backend's pades.Appearance takes.
 */
export type Placement = { page: number; x: number; y: number; width: number; height: number };

const STAMP = { width: 220, height: 64 };
// The demo's starting spot: low on the right of the last page.
const START = { x: 340, y: 36 };

export type Doc = { numPages: number; getPage: (n: number) => Promise<PdfPage> };
type PdfPage = {
  rotate: number;
  getViewport: (o: { scale: number; rotation?: number }) => { width: number; height: number };
  render: (o: { canvas: HTMLCanvasElement; viewport: unknown; background?: string }) => { promise: Promise<void> };
};

export async function openPDF(bytes: ArrayBuffer): Promise<Doc> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  // A classic worker, not { type: "module" }: Turbopack bundles the worker into a classic
  // script whose bootstrap calls importScripts(), which a module worker refuses. pdf.js then
  // never hears "ready" and getDocument() never settles: the viewer stays on «ачаалж байна».
  pdfjs.GlobalWorkerOptions.workerPort ??= new Worker(new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url));
  const task = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
    useWasm: false,
    useWorkerFetch: false,
    enableXfa: false,
  });
  return (await task.promise) as unknown as Doc;
}

const clamp = (r: { x: number; y: number }, page: { w: number; h: number }) => ({
  x: Math.round(Math.min(Math.max(0, r.x), Math.max(0, page.w - STAMP.width))),
  y: Math.round(Math.min(Math.max(0, r.y), Math.max(0, page.h - STAMP.height))),
});

export function SignaturePlacer({ file, disabled, onChange }: { file: File; disabled?: boolean; onChange: (p: Placement | null) => void }) {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [scale, setScale] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);

  // The file: opened once, on its last page.
  useEffect(() => {
    let live = true;
    setDoc(null);
    setFailed(false);
    setAt(null);
    file
      .arrayBuffer()
      .then(openPDF)
      .then((d) => {
        if (!live) return;
        setDoc(d);
        setPage(d.numPages);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [file]);

  // The page: drawn to fit the width, at most 70% of the screen tall.
  useEffect(() => {
    if (!doc) return;
    let live = true;
    void (async () => {
      try {
        const pg = await doc.getPage(page);
        const rotation = ((pg.rotate % 360) + 360) % 360;
        const base = pg.getViewport({ scale: 1, rotation });
        const room = box.current?.clientWidth || base.width;
        const s = Math.min(room / base.width, Math.max(320, window.innerHeight * 0.7) / base.height);
        const dpr = Math.min(window.devicePixelRatio || 1, 3);
        const view = pg.getViewport({ scale: s * dpr, rotation });
        const c = canvas.current;
        if (!live || !c) return;
        c.width = view.width;
        c.height = view.height;
        c.style.width = `${base.width * s}px`;
        c.style.height = `${base.height * s}px`;
        await pg.render({ canvas: c, viewport: view, background: "#ffffff" }).promise;
        if (!live) return;
        const next = { w: base.width, h: base.height };
        setScale(s);
        setSize(next);
        setAt((cur) => clamp(cur ?? START, next));
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [doc, page]);

  useEffect(() => {
    onChange(failed ? null : at && size ? { page, x: at.x, y: at.y, ...STAMP } : null);
  }, [at, size, page, failed, onChange]);

  // Screen ↔ page points (y flips: the page's origin is its lower-left corner).
  const toPage = useCallback(
    (clientX: number, clientY: number) => {
      const r = canvas.current!.getBoundingClientRect();
      return { x: (clientX - r.left) / scale, y: size!.h - (clientY - r.top) / scale };
    },
    [scale, size],
  );

  const move = (x: number, y: number) => size && setAt(clamp({ x, y }, size));

  if (failed)
    return (
      <Alert variant="warning">
        Баримтын хуудсыг энд харуулж чадсангүй. Гарын үсгийг сүүлийн хуудасны баруун доод хэсэгт, агуулгаас зайтай байрлуулна.
      </Alert>
    );

  return (
    <div className="flex flex-col gap-2.5 text-start">
      <div className="flex flex-wrap items-center gap-2">
        <b className="text-sm text-foreground">Гарын үсгийн байрлал</b>
        <span className="ms-auto flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || page <= 1}
            onClick={() => setPage(page - 1)}
            aria-label="Өмнөх хуудас"
          >
            <ChevronLeft />
          </Button>
          <span className="min-w-12 text-center font-mono text-xs text-muted">{doc ? `${page} / ${doc.numPages}` : "…"}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || !doc || page >= doc.numPages}
            onClick={() => setPage(page + 1)}
            aria-label="Дараагийн хуудас"
          >
            <ChevronRight />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => move(START.x, START.y)}
            leadingIcon={<RotateCcw />}
          >
            Анхны байрлал
          </Button>
        </span>
      </div>
      <p className="m-0 text-xs text-muted">
        Тэмдгийг чирж эсвэл хуудсан дээр товшиж байрлуулна. Гараас: сум (Shift — том алхам), PageUp/PageDown — хуудас.
      </p>
      <div ref={box} className="relative w-full overflow-hidden rounded-xl border border-line bg-background-muted">
        {!size ? <p className="p-6 text-center text-sm text-muted">Баримтын хуудсыг ачаалж байна…</p> : null}
        <div className="relative mx-auto w-fit">
          <canvas
            ref={canvas}
            className="block touch-none"
            onPointerDown={(e) => {
              if (disabled || !size) return;
              const p = toPage(e.clientX, e.clientY);
              move(p.x - STAMP.width / 2, p.y - STAMP.height / 2);
            }}
          />
          {at && size ? (
            <div
              role="slider"
              tabIndex={disabled ? -1 : 0}
              aria-label="Гарын үсэг"
              aria-valuetext={`Гарын үсэг: ${page}-р хуудас, зүүнээс ${Math.round(at.x * 0.3528)} мм, доороос ${Math.round(at.y * 0.3528)} мм`}
              aria-valuenow={page}
              className="absolute flex cursor-grab touch-none items-center justify-center gap-1.5 rounded-md border-2 border-accent bg-accent-soft/85 text-xs font-bold text-accent outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
              style={{
                left: at.x * scale,
                top: (size.h - at.y - STAMP.height) * scale,
                width: STAMP.width * scale,
                height: STAMP.height * scale,
              }}
              onPointerDown={(e) => {
                if (disabled) return;
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                const p = toPage(e.clientX, e.clientY);
                drag.current = { dx: p.x - at.x, dy: p.y - at.y };
              }}
              onPointerMove={(e) => {
                if (!drag.current) return;
                const p = toPage(e.clientX, e.clientY);
                move(p.x - drag.current.dx, p.y - drag.current.dy);
              }}
              onPointerUp={() => (drag.current = null)}
              onKeyDown={(e) => {
                const step = e.shiftKey ? 10 : 1;
                const keys: Record<string, () => void> = {
                  ArrowLeft: () => move(at.x - step, at.y),
                  ArrowRight: () => move(at.x + step, at.y),
                  ArrowUp: () => move(at.x, at.y + step),
                  ArrowDown: () => move(at.x, at.y - step),
                  PageUp: () => page > 1 && setPage(page - 1),
                  PageDown: () => doc && page < doc.numPages && setPage(page + 1),
                };
                if (keys[e.key] && !disabled) {
                  e.preventDefault();
                  keys[e.key]();
                }
              }}
            >
              <QrCode className="size-4" aria-hidden />
              Гарын үсэг
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
