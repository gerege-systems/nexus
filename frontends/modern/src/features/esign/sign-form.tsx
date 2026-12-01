"use client";

import { useEffect, useState } from "react";
import { ChevronsDown, ChevronsUp, FileText, Loader2, Pencil, PenLine, Stamp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { esign, type SignLook, type SignSession } from "@/features/esign/api";
import { loadAdopted, type Adopted } from "@/shared/adopted-mark";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { AdoptMark } from "./adopt-mark";
import { DocumentView, FIELD_DRAG, STAMP, type PlacedMark } from "./document-view";
import { openEidApp } from "@/shared/eid-app";

// A ceremony left for e-ID's app (Web2App): picked up again when the app returns here.
const AWAY_KEY = "esign-web2app";

/** Opens e-ID's app in this tab for a Web2App ceremony, remembering it for the return. */
export function leaveForApp(session: SignSession, orgName?: string) {
  localStorage.setItem(AWAY_KEY, JSON.stringify({ id: session.session_id, orgName }));
  openEidApp(session.device_link!);
}

/** Calls back with the ceremony this tab left for e-ID's app, once, when the app has returned here. */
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

/** A phone's browser opens e-ID's app itself (Web2App) rather than waiting for a push — as the demo decides. */
export const isPhoneBrowser = () => typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

/**
 * The chosen PDF's options, worded as e-ID's demo words them: the visible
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
  const { t } = useI18n();
  const [moved, setMoved] = useState<{ page: number; x: number; y: number } | null>(null);
  const [marks, setMarks] = useState<PlacedMark[]>([]);
  // Signed already (a /ByteRange in the file): no signature or stamp image may be added.
  const [signed, setSigned] = useState(false);
  useEffect(() => {
    let live = true;
    void file.text().then((text) => live && setSigned(/\/ByteRange\s*\[/.test(text)));
    return () => {
      live = false;
    };
  }, [file]);
  // A field waiting for its image: the signer adopts a signature or stamp first.
  // at: put on the page once adopted; none: an edit of the one already adopted.
  const [adopting, setAdopting] = useState<{ kind: PlacedMark["kind"]; at?: { page: number; x: number; y: number } } | null>(null);
  const [adopted, setAdopted] = useState<Adopted>({});
  // The marks are kept for the person who adopted them (src/shared/adopted-mark.ts).
  const owner = useAccess().me?.id;
  useEffect(() => setAdopted(loadAdopted(owner)), [adopting, owner]);
  useEffect(() => setMarks([]), [file]);

  // Signatures 160 pt wide (the image is 3:1), stamps 90 pt square; centred on the spot.
  const put = (kind: PlacedMark["kind"], at: { page: number; x: number; y: number }, src: string) => {
    const [width, height] = kind === "signature" ? [160, 160 / 3] : [90, 90];
    setMarks((all) => [
      ...all,
      {
        id: crypto.randomUUID(),
        kind,
        page: at.page,
        x: Math.max(0, at.x - width / 2),
        y: Math.max(0, at.y - height / 2),
        width,
        height,
        src,
      },
    ]);
  };
  const add = (kind: PlacedMark["kind"], at: { page: number; x: number; y: number }) => {
    const src = loadAdopted(owner)[kind];
    if (src) put(kind, at, src);
    else setAdopting({ kind, at });
  };
  // The viewer scrolled to its first or last page: a long PDF is a long scroll.
  const goPage = (which: "first" | "last") => {
    const frame = document.querySelector<HTMLElement>("[data-viewer]");
    const pages = frame?.querySelectorAll<HTMLElement>("canvas[data-page]");
    const page = pages?.[which === "first" ? 0 : pages.length - 1]?.parentElement;
    if (frame && page) frame.scrollTo({ top: page.offsetTop - 12, behavior: "smooth" });
  };
  // Clicked rather than dragged: on the page in view, at the middle of what is seen of it.
  const inView = () => {
    const frame = document.querySelector<HTMLElement>("[data-viewer]");
    if (!frame) return { page: 1, x: 140, y: 600 };
    const f = frame.getBoundingClientRect();
    const cx = f.left + f.width / 2;
    const cy = f.top + f.height / 2;
    let best: { el: HTMLElement; d: number } | null = null;
    for (const el of frame.querySelectorAll<HTMLElement>("[data-sheet]")) {
      const r = el.getBoundingClientRect();
      const d = cy < r.top ? r.top - cy : cy > r.bottom ? cy - r.bottom : 0;
      if (!best || d < best.d) best = { el, d };
    }
    if (!best) return { page: 1, x: 140, y: 600 };
    const r = best.el.getBoundingClientRect();
    const [w, h] = [Number(best.el.dataset.w), Number(best.el.dataset.h)];
    const x = Math.min(Math.max(cx, r.left), r.right);
    const y = Math.min(Math.max(cy, Math.max(r.top, f.top)), Math.min(r.bottom, f.bottom));
    return { page: Number(best.el.dataset.sheet), x: ((x - r.left) / r.width) * w, y: ((r.bottom - y) / r.height) * h };
  };
  // A finger taps: large buttons side by side on a phone, a list beside the document on a computer.
  const field =
    "flex aspect-square w-full touch-manipulation cursor-grab flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-surface p-3 text-sm font-semibold text-foreground transition-colors hover:border-accent hover:bg-accent-soft active:cursor-grabbing max-lg:aspect-auto max-lg:min-h-24";

  return (
    <div className="flex flex-col gap-4 text-start">
      <div className="flex flex-wrap items-start gap-3">
        <h2 className="m-0 flex min-w-0 flex-1 items-center gap-2.5 text-xl font-bold break-all text-foreground">
          <FileText className="size-6 shrink-0 text-accent" aria-hidden />
          {file.name}
        </h2>
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onOtherFile}>
          {t("esign.action.other_file")}
        </Button>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row">
        <aside className="grid shrink-0 grid-cols-2 content-start gap-2 rounded-2xl border border-line bg-surface p-2 lg:w-36 lg:grid-cols-1 lg:self-start">
          <p className="col-span-2 m-0 px-1 pt-1 text-xs font-bold tracking-wider text-muted lg:col-span-1">{t("esign.view.fields")}</p>
          {signed ? (
            // Already signed: an image drawn now would break the earlier signature (backend ErrMarksOnSigned).
            <p className="col-span-2 m-0 rounded-xl bg-background-muted p-3 text-xs leading-relaxed text-muted lg:col-span-1">
              <b className="mb-1 block text-foreground">{t("esign.view.already_signed")}</b>
              {t("esign.message.already_signed")}
            </p>
          ) : (
            <>
              {(
                [
                  ["signature", "esign.field.mark_signature"],
                  ["stamp", "esign.field.mark_stamp"],
                ] as const
              ).map(([kind, label]) => (
                <div key={kind} className="flex flex-col gap-1">
                  <button
                    key={kind}
                    type="button"
                    disabled={busy}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData(FIELD_DRAG, kind)}
                    onClick={() => add(kind, inView())}
                    className={field}
                  >
                    {kind === "signature" ? (
                      <PenLine className="size-8 text-accent" aria-hidden />
                    ) : (
                      <Stamp className="size-8 text-accent" aria-hidden />
                    )}
                    {adopted[kind] ? (
                      // eslint-disable-next-line @next/next/no-img-element -- the adopted data: URL, nothing to optimise
                      <img src={adopted[kind]} alt="" className="h-8 max-w-full object-contain" />
                    ) : null}
                    {t(label)}
                  </button>
                  {adopted[kind] ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setAdopting({ kind })}
                      className="flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-xl border border-accent/30 bg-accent-soft text-sm font-semibold text-accent hover:border-accent"
                    >
                      <Pencil className="size-4" aria-hidden />
                      {t("base.action.edit")}
                    </button>
                  ) : null}
                </div>
              ))}
              <p className="col-span-2 m-0 px-1 pb-1 text-xs text-muted lg:col-span-1">{t("esign.message.drag_field")}</p>
            </>
          )}
          {(
            [
              ["first", "esign.action.first_page"],
              ["last", "esign.action.last_page"],
            ] as const
          ).map(([which, label]) => (
            <button
              key={which}
              type="button"
              onClick={() => goPage(which)}
              // A card like the fields above it, though it is pressed, not dragged.
              className={field.replace("cursor-grab", "cursor-pointer").replace("active:cursor-grabbing", "")}
            >
              {which === "first" ? (
                <ChevronsUp className="size-8 text-accent" aria-hidden />
              ) : (
                <ChevronsDown className="size-8 text-accent" aria-hidden />
              )}
              {t(label)}
            </button>
          ))}
        </aside>
        <DocumentView file={file} onMove={setMoved} marks={marks} onMarks={setMarks} onDropField={add} />
      </div>
      <AdoptMark
        kind={adopting?.kind ?? null}
        onClose={() => setAdopting(null)}
        onAdopted={(src) => {
          if (adopting?.at) put(adopting.kind, adopting.at, src);
          // An edit: what is already on the document changes with it.
          else if (adopting) setMarks((all) => all.map((m) => (m.kind === adopting.kind ? { ...m, src } : m)));
          setAdopting(null);
        }}
      />

      <button
        type="button"
        disabled={busy}
        onClick={() =>
          onSign({
            // Left where the signer's turn puts it: the backend places it (autoStamp); moved: exactly there.
            appearance: moved ? { ...moved, width: STAMP.w, height: STAMP.h } : "auto",
            verifyPageFirst: false,
            web2app: isPhoneBrowser(),
            marks: marks.map(({ page, x, y, width, src, all }) => ({ page, x, y, width, src, all: !!all })),
          })
        }
        className="flex w-full touch-manipulation items-center gap-4 rounded-2xl border-2 border-accent bg-accent-soft p-5 text-start transition-colors outline-none hover:bg-accent hover:text-on-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 [&:hover_*]:text-on-accent"
      >
        <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-accent text-on-accent">
          {busy ? <Loader2 className="size-7 animate-spin" aria-hidden /> : <PenLine className="size-7" aria-hidden />}
        </span>
        <span className="min-w-0">
          <b className="block text-lg text-foreground">{t("esign.action.sign_document")}</b>
          <span className="text-sm text-muted">{t("esign.message.sign_document_hint")}</span>
        </span>
      </button>
    </div>
  );
}

/** Where a signature is, as e-ID's demo walks it: the document readied, the phone, the PDF. */
export function WaitSteps({ step }: { step: 0 | 1 | 2 }) {
  const { t } = useI18n();
  const steps = [
    ["esign.step.wait_prepare", "esign.message.wait_prepare"],
    ["esign.step.wait_phone", "esign.message.wait_phone"],
    ["esign.step.wait_sign", "esign.message.wait_sign"],
  ];
  return (
    <ol className="mx-auto mt-5 flex max-w-md flex-col gap-2 text-start" aria-label={t("esign.field.progress")}>
      {steps.map(([title, text], i) => (
        <li
          key={title}
          aria-current={i === step ? "step" : undefined}
          className={`flex gap-3 rounded-xl border p-3 ${i === step ? "border-accent bg-accent-soft" : "border-line opacity-60"}`}
        >
          <span
            className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${i < step ? "bg-success text-on-accent" : i === step ? "bg-accent text-on-accent" : "bg-background-muted text-muted"}`}
          >
            {i < step ? "✓" : i === step ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : i + 1}
          </span>
          <span>
            <b className={`block text-sm ${i === step ? "text-foreground" : "text-muted"}`}>
              {t(title)}
              {i === step ? "…" : ""}
            </b>
            {i === step ? <span className="text-xs text-muted">{t(text)}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
