"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { loadAdopted, saveAdopted } from "@/shared/adopted-mark";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";

/**
 * The signer's own signature and stamp, adopted once and put on documents as
 * images (DocuSign's "Adopt Your Signature" / "Adopt Stamp"). Kept for this
 * tab's session only, for the person who adopted them (src/shared/adopted-mark.ts).
 */
// ponytail: this tab only; the person's profile if they want it on every device.

const INK = "#1d3fbf";
const STAMP_RED = "#d0342c";
// Handwriting from the device's own fonts: no font is fetched.
const HANDS = [
  '"Segoe Script", "Snell Roundhand", "Apple Chancery", cursive',
  '"Brush Script MT", "Bradley Hand", "Comic Sans MS", cursive',
  '"Lucida Handwriting", "Savoye LET", "Noteworthy", cursive',
];

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = fail;
    img.src = src;
  });

/** The signature as DocuSign frames it: a bracket, «Гарын үсэг зурсан:», the hand. */
function framed(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement("canvas");
  c.width = 600;
  c.height = 200;
  const ctx = c.getContext("2d")!;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(40, 30);
  ctx.lineTo(14, 30);
  ctx.lineTo(14, 176);
  ctx.lineTo(40, 176);
  ctx.stroke();
  ctx.fillStyle = "#111";
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.fillText("Гарын үсэг зурсан:", 50, 38);
  draw(ctx, c.width, c.height);
  return c.toDataURL("image/png");
}

function handwritten(name: string, hand: string) {
  return framed((ctx) => {
    ctx.fillStyle = INK;
    let size = 84;
    do ctx.font = `${size--}px ${hand}`;
    while (ctx.measureText(name).width > 520 && size > 24);
    ctx.fillText(name, 50, 138);
  });
}

async function fitted(src: string) {
  const img = await loadImage(src);
  return framed((ctx) => {
    const s = Math.min(520 / img.width, 120 / img.height);
    ctx.drawImage(img, 50, 50 + (120 - img.height * s) / 2, img.width * s, img.height * s);
  });
}

/** A red stamp from a name: round (the name around a ring) or square (its letters in a grid). */
function stampOf(shape: "round" | "square", name: string, dept: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 400;
  const ctx = c.getContext("2d")!;
  ctx.strokeStyle = ctx.fillStyle = STAMP_RED;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const text = name.trim() || "Нэр";
  if (shape === "round") {
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(200, 200, 186, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(200, 200, 112, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = "bold 46px Georgia, serif";
    const chars = [...text];
    const step = Math.min((Math.PI * 2) / Math.max(chars.length, 1), 0.42);
    chars.forEach((ch, i) => {
      const a = -Math.PI / 2 + (i - (chars.length - 1) / 2) * step;
      ctx.save();
      ctx.translate(200 + Math.cos(a) * 150, 200 + Math.sin(a) * 150);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    });
    ctx.font = "bold 34px Georgia, serif";
    fitText(ctx, dept.trim(), 200, 200, 190);
  } else {
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.roundRect(14, 14, 372, 372, 36);
    ctx.stroke();
    const chars = [...text.replace(/\s+/g, "")].slice(0, 9);
    const cols = Math.ceil(Math.sqrt(chars.length));
    const cell = 320 / cols;
    ctx.font = `bold ${Math.round(cell * 0.78)}px Georgia, serif`;
    // Read top to bottom, right to left, as a seal is.
    chars.forEach((ch, i) => ctx.fillText(ch, 360 - cell * (Math.floor(i / cols) + 0.5), 40 + cell * ((i % cols) + 0.5)));
    if (dept.trim()) {
      ctx.font = "bold 26px Georgia, serif";
      fitText(ctx, dept.trim(), 200, 372, 330);
    }
  }
  return c.toDataURL("image/png");
}

function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number) {
  if (!text) return;
  ctx.save();
  const w = ctx.measureText(text).width;
  if (w > max) {
    ctx.translate(x, y);
    ctx.scale(max / w, 1);
    ctx.fillText(text, 0, 0);
  } else ctx.fillText(text, x, y);
  ctx.restore();
}

// Tabs a finger can hit: a full-width segmented row, every segment 44 px tall.
const tab = (on: boolean) =>
  `min-h-11 flex-1 touch-manipulation rounded-xl px-3 text-sm font-bold transition-colors ${on ? "bg-surface text-accent shadow-sm" : "text-muted hover:text-foreground"}`;

/** A free-hand pad: the pointer draws, «Арилгах» wipes it. */
function Pad({ onChange }: { onChange: (src: string | null) => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLCanvasElement>(null);
  const down = useRef(false);
  const inked = useRef(false);
  const at = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 600, ((e.clientY - r.top) / r.height) * 200] as const;
  };
  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={ref}
        width={600}
        height={200}
        className="aspect-[3/1] w-full touch-none rounded-xl border border-dashed border-line bg-surface"
        onPointerDown={(e) => {
          down.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          const ctx = e.currentTarget.getContext("2d")!;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4;
          ctx.lineCap = ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(...at(e));
        }}
        onPointerMove={(e) => {
          if (!down.current) return;
          const ctx = e.currentTarget.getContext("2d")!;
          ctx.lineTo(...at(e));
          ctx.stroke();
          inked.current = true;
        }}
        onPointerUp={() => {
          down.current = false;
          if (inked.current) onChange(ref.current!.toDataURL("image/png"));
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        onClick={() => {
          ref.current!.getContext("2d")!.clearRect(0, 0, 600, 200);
          inked.current = false;
          onChange(null);
        }}
      >
        {t("esign.action.clear")}
      </Button>
    </div>
  );
}

/** An image of one's own: a large card to click, or to drop the file on. */
function Upload({ onChange }: { onChange: (src: string) => void }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [over, setOver] = useState(false);
  const [tooBig, setTooBig] = useState(false);
  const take = (f?: File) => {
    if (!f || !/^image\/(png|jpeg)$/.test(f.type)) return;
    setTooBig(f.size > 1 << 20);
    if (f.size > 1 << 20) return;
    setName(f.name);
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result));
    reader.readAsDataURL(f);
  };
  return (
    <>
      <input ref={input} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => take(e.target.files?.[0])} />
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files?.[0]);
        }}
        className={`flex w-full touch-manipulation flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 transition-colors outline-none hover:border-accent hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring ${over ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}
      >
        <span className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent">
          <Plus className="size-6" aria-hidden />
        </span>
        <b className="text-sm text-foreground">{name || t("esign.action.pick_image")}</b>
        <span className="text-xs text-muted">{name ? t("esign.message.pick_image_again") : t("esign.message.drop_image")}</span>
        {tooBig ? <span className="text-xs text-danger-text">{t("esign.message.image_too_big")}</span> : null}
      </button>
    </>
  );
}

/** «Гарын үсгээ батлах» / «Тамга батлах»: what the signer adopts, then puts on the page. */
export function AdoptMark({
  kind,
  onClose,
  onAdopted,
}: {
  kind: "signature" | "stamp" | null;
  onClose: () => void;
  onAdopted: (src: string) => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [dept, setDept] = useState("");
  const [mode, setMode] = useState<"style" | "draw" | "upload">("style");
  const [hand, setHand] = useState(0);
  const [shape, setShape] = useState<"round" | "square">("round");
  const [own, setOwn] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  // The signed-in person's name, filled in for them: the one their e-ID certificate carries.
  const { me } = useAccess();

  useEffect(() => {
    if (!kind) return;
    setName(loadAdopted(me?.id).name || me?.name || "");
    setMode(kind === "stamp" ? "draw" : "style");
    setOwn(null);
  }, [kind, me?.id, me?.name]);

  // What will be adopted, redrawn as the signer edits.
  useEffect(() => {
    if (!kind) return;
    let live = true;
    void (async () => {
      let src: string | null = null;
      if (kind === "stamp") src = mode === "upload" ? own : stampOf(shape, name, dept);
      else if (mode === "style") src = name.trim() ? handwritten(name.trim(), HANDS[hand]) : null;
      else src = own ? await fitted(own) : null;
      if (live) setPreview(src);
    })();
    return () => {
      live = false;
    };
  }, [kind, mode, name, dept, hand, shape, own]);

  const signature = kind === "signature";
  const modes = signature
    ? ([
        ["style", "esign.action.adopt_style"],
        ["draw", "esign.action.adopt_draw"],
        ["upload", "esign.action.adopt_upload"],
      ] as const)
    : ([
        ["draw", "esign.action.adopt_create"],
        ["upload", "esign.action.adopt_upload"],
      ] as const);

  return (
    <Dialog open={!!kind} onOpenChange={(open) => !open && onClose()}>
      <DialogContent {...keepTypedInput()} className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t(signature ? "esign.view.adopt_signature" : "esign.view.adopt_stamp")}</DialogTitle>
          <DialogDescription>{t(signature ? "esign.message.adopt_signature_hint" : "esign.message.adopt_stamp_hint")}</DialogDescription>
        </DialogHeader>
        <div className="mt-4 flex flex-col gap-4">
          <div role="tablist" className="flex gap-1 rounded-2xl bg-background-muted p-1">
            {modes.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={mode === key}
                className={tab(mode === key)}
                onClick={() => setMode(key)}
              >
                {t(label)}
              </button>
            ))}
          </div>

          {signature && mode === "style" ? (
            <div className="grid gap-2 sm:grid-cols-3">
              {HANDS.map((h, i) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHand(i)}
                  className={`truncate rounded-xl border-2 px-3 py-4 text-2xl ${i === hand ? "border-accent bg-accent-soft" : "border-line"}`}
                  style={{ fontFamily: h, color: INK }}
                >
                  {name.trim() || t("base.field.name")}
                </button>
              ))}
            </div>
          ) : null}
          {signature && mode === "draw" ? <Pad onChange={setOwn} /> : null}
          {!signature && mode === "draw" ? (
            // The department and the shape on one row.
            <div className="flex flex-wrap items-end gap-4">
              <Field className="min-w-48 flex-1">
                <FieldLabel htmlFor="adopt-dept">{t("esign.field.department")}</FieldLabel>
                <Input id="adopt-dept" value={dept} onChange={(e) => setDept(e.target.value)} />
              </Field>
              <div role="radiogroup" aria-label={t("esign.field.stamp_shape")} className="flex gap-1 rounded-2xl bg-background-muted p-1">
                {(["round", "square"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={shape === v}
                    onClick={() => setShape(v)}
                    className={`flex min-h-11 touch-manipulation items-center gap-2 px-4 ${tab(shape === v)}`}
                  >
                    <span aria-hidden className={`size-4 border-2 border-current ${v === "round" ? "rounded-full" : "rounded-[3px]"}`} />
                    {t(v === "round" ? "esign.field.shape_round" : "esign.field.shape_square")}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {mode === "upload" ? <Upload onChange={setOwn} /> : null}

          <div>
            <p className="m-0 mb-1.5 text-xs font-bold text-muted">{t("esign.view.preview")}</p>
            <div className="grid min-h-28 place-items-center rounded-xl border border-line bg-surface p-3">
              {preview ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL drawn here, nothing for next/image to optimise */}
                  <img src={preview} alt="" className={signature ? "h-24 w-auto" : "size-32 object-contain"} />
                </>
              ) : (
                <span className="text-sm text-muted">—</span>
              )}
            </div>
          </div>
          <p className="m-0 text-xs text-muted">
            {t(signature ? "esign.message.adopt_consent_signature" : "esign.message.adopt_consent_stamp")}
          </p>
          {/* Two cards a finger can hit: confirm, and back out. */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-16 touch-manipulation items-center justify-center gap-2 rounded-2xl border border-line bg-surface text-base font-bold text-foreground transition-colors hover:bg-background-muted"
            >
              <X className="size-5" aria-hidden />
              {t("base.action.cancel")}
            </button>
            <button
              type="button"
              disabled={!preview}
              onClick={() => {
                if (!preview) return;
                const kept = loadAdopted(me?.id);
                saveAdopted(me?.id, { ...kept, name: name.trim() || kept.name, [kind!]: preview });
                onAdopted(preview);
              }}
              className="flex min-h-16 touch-manipulation items-center justify-center gap-2 rounded-2xl bg-accent text-base font-bold text-on-accent shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Check className="size-5" aria-hidden />
              {t("esign.action.adopt")}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
