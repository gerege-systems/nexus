"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Loader2, PenLine } from "lucide-react";
import { Button } from "@gerege-systems/ui";
import { esign, type SignLook, type SignSession } from "@/features/esign/api";
import { openPDF } from "./signature-placer";

// A ceremony left for eID's app (Web2App): picked up again when the app returns here.
const AWAY_KEY = "esign-web2app";

/** Opens eID's app in this tab for a Web2App ceremony, remembering it for the return. */
export function leaveForApp(session: SignSession, orgName?: string) {
  localStorage.setItem(AWAY_KEY, JSON.stringify({ id: session.session_id, orgName }));
  window.location.href = session.device_link!;
}

/** Calls back with the ceremony this tab left for eID's app, once, when the app has returned here. */
export function useReturnFromApp(back: (session: SignSession | null, orgName?: string) => void) {
  useEffect(() => {
    const away = localStorage.getItem(AWAY_KEY);
    if (!away) return;
    localStorage.removeItem(AWAY_KEY);
    const { id, orgName } = JSON.parse(away) as { id: string; orgName?: string };
    esign.session(id).then(
      (session) => back(session, orgName),
      () => back(null),
    );
  }, [back]);
}

/** A phone's browser opens eID's app itself (Web2App) rather than waiting for a push — as the demo decides. */
export const isPhoneBrowser = () => typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

/**
 * The chosen PDF's options, worded as eID's demo words them: the visible
 * signature and where it goes, the verification page first, then PIN2.
 */
export function SignForm({
  file,
  busy,
  onOtherFile,
  onSign,
}: {
  file: File;
  busy: boolean;
  onOtherFile: () => void;
  onSign: (look: SignLook) => void;
}) {
  const [moved, setMoved] = useState<{ page: number; x: number; y: number } | null>(null);
  return (
    <div className="flex flex-col gap-4 text-start">
      <div className="flex flex-wrap items-start gap-3">
        <h2 className="m-0 flex min-w-0 flex-1 items-center gap-2.5 text-xl font-bold break-all text-foreground">
          <FileText className="size-6 shrink-0 text-accent" aria-hidden />
          {file.name}
        </h2>
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onOtherFile}>
          Өөр файл сонгох
        </Button>
      </div>

      <DocumentView file={file} onMove={setMoved} />

      <button
        type="button"
        disabled={busy}
        onClick={() =>
          onSign({
            // Left where the signer's turn puts it: the backend places it (autoStamp); moved: exactly there.
            appearance: moved ? { ...moved, width: STAMP.w, height: STAMP.h } : "auto",
            verifyPageFirst: false,
            web2app: isPhoneBrowser(),
          })
        }
        className="flex w-full touch-manipulation items-center gap-4 rounded-2xl border-2 border-accent bg-accent-soft p-5 text-start transition-colors outline-none hover:bg-accent hover:text-on-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 [&:hover_*]:text-on-accent"
      >
        <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-accent text-on-accent">
          {busy ? <Loader2 className="size-7 animate-spin" aria-hidden /> : <PenLine className="size-7" aria-hidden />}
        </span>
        <span className="min-w-0">
          <b className="block text-lg text-foreground">Гарын үсэг зурах</b>
          <span className="text-sm text-muted">eID аппдаа PIN2-оор баталгаажуулна</span>
        </span>
      </button>
    </div>
  );
}

// The stamp the backend draws for this signer (eidsign autoStamp): the foot of
// the last page, the first signer on the left, the second on the right, a row
// up from the third. Points from the page's lower-left corner.
const STAMP = { w: 220, h: 64, margin: 36, gap: 8 };

/** Where this signer's stamp lands: their turn is the signatures the PDF already carries. */
async function stampFor(file: File, pages: number) {
  // ponytail: counts /ByteRange markers, as the backend does; an unsigned field left by an editor would count too.
  const turn = ((await file.text()).match(/\/ByteRange\s*\[/g) ?? []).length;
  // Once signed through eID the document ends with its verification page, which takes no stamp.
  return { turn, page: turn > 0 && pages > 1 ? pages - 1 : pages };
}

/** The document, every page drawn with pdf.js, with where the signature will go marked on its page. */
function DocumentView({ file, onMove }: { file: File; onMove: (p: { page: number; x: number; y: number } | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = useState<{ w: number; h: number }[]>([]);
  const [stamp, setStamp] = useState<{ turn: number; page: number } | null>(null);
  // Where the signer moved the stamp; null while it is where their turn puts it.
  const [moved, setMoved] = useState<{ page: number; x: number; y: number } | null>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  useEffect(() => onMove(moved), [moved, onMove]);
  // Opened on the signature's place, not the top of the document: centred in the frame, once per file.
  const centred = useRef(false);
  useEffect(() => {
    if (!stamp || !sizes.length || centred.current) return;
    centred.current = true;
    requestAnimationFrame(() => {
      const frame = box.current;
      const mark = frame?.querySelector<HTMLElement>("[data-stamp]");
      if (!frame || !mark) return;
      const f = frame.getBoundingClientRect();
      const m = mark.getBoundingClientRect();
      frame.scrollTop += m.top - f.top - (frame.clientHeight - m.height) / 2;
      frame.scrollLeft += m.left - f.left - (frame.clientWidth - m.width) / 2;
    });
  }, [stamp, sizes]);
  const [zoom, setZoom] = useState(1);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setFailed(false);
    setSizes([]);
    setMoved(null);
    centred.current = false;
    void (async () => {
      try {
        const doc = await openPDF(await file.arrayBuffer());
        const all = [];
        for (let n = 1; n <= doc.numPages; n++) {
          const page = await doc.getPage(n);
          const v = page.getViewport({ scale: 1, rotation: ((page.rotate % 360) + 360) % 360 });
          all.push({ w: v.width, h: v.height });
        }
        if (!live) return;
        setSizes(all);
        setStamp(await stampFor(file, doc.numPages));
        // The canvases exist from the next render on; drawn sharp enough to zoom to 200%.
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
        const width = (box.current?.clientWidth || 600) * Math.min(window.devicePixelRatio || 1, 2) * 2;
        for (let n = 1; n <= doc.numPages && live; n++) {
          const page = await doc.getPage(n);
          const rotation = ((page.rotate % 360) + 360) % 360;
          const view = page.getViewport({ scale: width / all[n - 1].w, rotation });
          const c = box.current?.querySelector<HTMLCanvasElement>(`canvas[data-page="${n}"]`);
          if (!c) continue;
          c.width = view.width;
          c.height = view.height;
          await page.render({ canvas: c, viewport: view, background: "#ffffff" }).promise;
        }
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [file]);
  if (failed) return null;

  const tool = "grid h-9 min-w-9 place-items-center rounded-lg px-2 text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-40";
  return (
    <div className="overflow-hidden rounded-2xl border border-line">
      <div className="flex items-center gap-2 bg-[#323639] px-3 py-1.5 text-white">
        <span className="font-mono text-xs">{sizes.length ? `${sizes.length} хуудас` : "…"}</span>
        {moved ? (
          <button type="button" className={`${tool} text-xs`} onClick={() => setMoved(null)}>
            Анхны байрлал
          </button>
        ) : null}
        <span className="ms-auto flex items-center gap-1">
          <button type="button" className={tool} disabled={zoom <= 0.5} onClick={() => setZoom(zoom - 0.25)} aria-label="Жижигрүүлэх">
            −
          </button>
          <span className="w-14 rounded bg-black/30 py-1 text-center font-mono text-xs">{Math.round(zoom * 100)}%</span>
          <button type="button" className={tool} disabled={zoom >= 2} onClick={() => setZoom(zoom + 0.25)} aria-label="Томруулах">
            +
          </button>
        </span>
      </div>
      <div ref={box} className="flex max-h-[75vh] flex-col items-center gap-3 overflow-auto bg-[#525659] p-3" aria-label="Баримт">
        {sizes.length === 0 ? <p className="p-6 text-sm text-white/80">Баримтыг ачаалж байна…</p> : null}
        {sizes.map((size, i) => {
          const auto = !moved && stamp?.page === i + 1 ? stamp : null;
          const at = moved
            ? moved.page === i + 1
              ? moved
              : null
            : auto && {
                x: auto.turn % 2 === 0 ? STAMP.margin : size.w - STAMP.margin - STAMP.w,
                y: STAMP.margin + Math.floor(auto.turn / 2) * (STAMP.h + STAMP.gap),
              };
          // Pointer → page points (y from the bottom), the stamp kept on the page.
          const place = (el: HTMLElement, clientX: number, clientY: number, dx: number, dy: number) => {
            const r = el.getBoundingClientRect();
            const px = ((clientX - r.left) / r.width) * size.w - dx;
            const py = ((r.bottom - clientY) / r.height) * size.h - dy;
            setMoved({
              page: i + 1,
              x: Math.round(Math.min(Math.max(0, px), size.w - STAMP.w)),
              y: Math.round(Math.min(Math.max(0, py), size.h - STAMP.h)),
            });
          };
          return (
            <div
              key={i}
              className="relative shrink-0 cursor-crosshair touch-none bg-white shadow-md"
              style={{ width: `${zoom * 100}%`, aspectRatio: `${size.w} / ${size.h}` }}
              // A click puts the stamp there, centred.
              onPointerDown={(e) => place(e.currentTarget, e.clientX, e.clientY, STAMP.w / 2, STAMP.h / 2)}
            >
              <canvas data-page={i + 1} aria-label={`${i + 1}-р хуудас`} className="block size-full" />
              {at ? (
                <div
                  role="img"
                  data-stamp
                  aria-label="Таны гарын үсгийн байрлал — чирж зөөнө"
                  className="absolute flex cursor-grab items-center justify-center rounded-md border-2 border-dashed border-accent bg-accent-soft/80 text-center text-[clamp(9px,1.4vw,13px)] font-bold text-accent select-none active:cursor-grabbing"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const r = e.currentTarget.parentElement!.getBoundingClientRect();
                    drag.current = {
                      dx: ((e.clientX - r.left) / r.width) * size.w - at.x,
                      dy: ((r.bottom - e.clientY) / r.height) * size.h - at.y,
                    };
                  }}
                  onPointerMove={(e) => {
                    if (drag.current) place(e.currentTarget.parentElement!, e.clientX, e.clientY, drag.current.dx, drag.current.dy);
                  }}
                  onPointerUp={() => (drag.current = null)}
                  style={{
                    left: `${(at.x / size.w) * 100}%`,
                    bottom: `${(at.y / size.h) * 100}%`,
                    width: `${(STAMP.w / size.w) * 100}%`,
                    height: `${(STAMP.h / size.h) * 100}%`,
                  }}
                >
                  Таны гарын үсэг · чирж зөөнө
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Where a signature is, as eID's demo walks it: the document readied, the phone, the PDF. */
export function WaitSteps({ step }: { step: 0 | 1 | 2 }) {
  const steps = [
    ["Баримтыг бэлтгэж байна", "Гарын үсгийн гэрчилгээг e-ID-ээс уншиж, баталгаажуулах хуудас ба гарын үсгийн хэсгийг нэмж байна."],
    ["Утсаа хүлээж байна", "Утсандаа ирсэн мэдэгдлийг нээж PIN2-оор баталгаажуулна уу."],
    ["Гарын үсэг зурж байна", "Цагийн тэмдэг ба гэрчилгээний хүчинтэй эсэхийн мэдээллийг (OCSP/CRL) нэмж, e-ID-д бүртгэж байна."],
  ];
  return (
    <ol className="mx-auto mt-5 flex max-w-md flex-col gap-2 text-start" aria-label="Явц">
      {steps.map(([title, text], i) => (
        <li
          key={title}
          aria-current={i === step ? "step" : undefined}
          className={`flex gap-3 rounded-xl border p-3 ${i === step ? "border-accent bg-accent-soft" : "border-line opacity-60"}`}
        >
          <span
            className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${i < step ? "bg-success text-on-accent" : i === step ? "bg-accent text-on-accent" : "bg-background-muted text-muted"}`}
          >
            {i < step ? "✓" : i + 1}
          </span>
          <span>
            <b className={`block text-sm ${i === step ? "text-foreground" : "text-muted"}`}>
              {title}
              {i === step ? "…" : ""}
            </b>
            {i === step ? <span className="text-xs text-muted">{text}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
