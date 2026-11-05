"use client";

import { useEffect, useState } from "react";
import { FileText, Loader2, PenLine, Stamp } from "lucide-react";
import { Button } from "@gerege-systems/ui";
import { esign, type SignLook, type SignSession } from "@/features/esign/api";
import { AdoptMark, loadAdopted } from "./adopt-mark";
import { DocumentView, FIELD_DRAG, STAMP, type PlacedMark } from "./document-view";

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
  const [marks, setMarks] = useState<PlacedMark[]>([]);
  // A field waiting for its image: the signer adopts a signature or stamp first.
  const [adopting, setAdopting] = useState<{ kind: PlacedMark["kind"]; at: { page: number; x: number; y: number } } | null>(null);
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
    const src = loadAdopted()[kind];
    if (src) put(kind, at, src);
    else setAdopting({ kind, at });
  };
  // Clicked rather than dragged: on the first page, high on the left.
  const near = { page: 1, x: 140, y: 600 };
  const field =
    "flex w-full cursor-grab items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-foreground hover:bg-background-muted active:cursor-grabbing";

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

      <div className="flex flex-col gap-3 lg:flex-row">
        <aside className="flex shrink-0 flex-col gap-1 rounded-2xl border border-line bg-surface p-2 lg:w-48 lg:self-start">
          <p className="m-0 px-3 pt-1.5 pb-1 text-xs font-bold tracking-wider text-muted">ТАЛБАР</p>
          {(
            [
              ["signature", "Гарын үсэг"],
              ["stamp", "Тамга"],
            ] as const
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              draggable
              disabled={busy}
              onDragStart={(e) => e.dataTransfer.setData(FIELD_DRAG, kind)}
              onClick={() => add(kind, near)}
              className={field}
            >
              {kind === "signature" ? (
                <PenLine className="size-4.5 text-accent" aria-hidden />
              ) : (
                <Stamp className="size-4.5 text-accent" aria-hidden />
              )}
              {label}
            </button>
          ))}
          <p className="m-0 px-3 pb-1.5 text-xs text-muted">Баримт руу чирж тавина.</p>
        </aside>
        <DocumentView file={file} onMove={setMoved} marks={marks} onMarks={setMarks} onDropField={add} />
      </div>
      <AdoptMark
        kind={adopting?.kind ?? null}
        onClose={() => setAdopting(null)}
        onAdopted={(src) => {
          if (adopting) put(adopting.kind, adopting.at, src);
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
            marks: marks.map(({ page, x, y, width, src }) => ({ page, x, y, width, src })),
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
