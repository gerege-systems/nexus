"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input } from "@gerege-systems/ui";
import { keepTypedInput } from "@/shared/dialog";

/**
 * The signer's own signature and stamp, adopted once and put on documents as
 * images (DocuSign's "Adopt Your Signature" / "Adopt Stamp"). Kept in this
 * browser only.
 */
// ponytail: localStorage, this browser only; the person's profile if they want it on every device.
const ADOPTED = "esign-adopted";
export type Adopted = { signature?: string; stamp?: string; name?: string };
export const loadAdopted = (): Adopted => {
  try {
    return JSON.parse(localStorage.getItem(ADOPTED) || "{}") as Adopted;
  } catch {
    return {};
  }
};
const saveAdopted = (a: Adopted) => localStorage.setItem(ADOPTED, JSON.stringify(a));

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

const tab = (on: boolean) =>
  `border-b-2 px-3 py-2 text-sm font-bold tracking-wide ${on ? "border-accent text-accent" : "border-transparent text-muted hover:text-foreground"}`;

/** A free-hand pad: the pointer draws, «Арилгах» wipes it. */
function Pad({ onChange }: { onChange: (src: string | null) => void }) {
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
        Арилгах
      </Button>
    </div>
  );
}

function Upload({ onChange }: { onChange: (src: string) => void }) {
  return (
    <input
      type="file"
      accept="image/png,image/jpeg"
      className="block w-full text-sm"
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (!f || f.size > 1 << 20) return;
        const reader = new FileReader();
        reader.onload = () => onChange(String(reader.result));
        reader.readAsDataURL(f);
      }}
    />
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
  const [name, setName] = useState("");
  const [dept, setDept] = useState("");
  const [mode, setMode] = useState<"style" | "draw" | "upload">("style");
  const [hand, setHand] = useState(0);
  const [shape, setShape] = useState<"round" | "square">("round");
  const [own, setOwn] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!kind) return;
    setName(loadAdopted().name ?? "");
    setMode(kind === "stamp" ? "draw" : "style");
    setOwn(null);
  }, [kind]);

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
        ["style", "Загвар сонгох"],
        ["draw", "Зурах"],
        ["upload", "Оруулах"],
      ] as const)
    : ([
        ["draw", "Үүсгэх"],
        ["upload", "Оруулах"],
      ] as const);

  return (
    <Dialog open={!!kind} onOpenChange={(open) => !open && onClose()}>
      <DialogContent {...keepTypedInput()} className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{signature ? "Гарын үсгээ батлах" : "Тамга батлах"}</DialogTitle>
          <DialogDescription>
            {signature ? "Нэр, гарын үсгээ баталгаажуулна уу." : "Баримтад дарах тамгаа үүсгэх эсвэл оруулна уу."}
          </DialogDescription>
        </DialogHeader>
        <div className="mt-4 flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input id="adopt-name" label={signature ? "Бүтэн нэр *" : "Нэр"} value={name} onChange={(e) => setName(e.target.value)} />
            {!signature ? (
              <Input id="adopt-dept" label="Хэлтэс (заавал биш)" value={dept} onChange={(e) => setDept(e.target.value)} />
            ) : null}
          </div>
          <div role="tablist" className="flex gap-1 border-b border-line">
            {modes.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={mode === key}
                className={tab(mode === key)}
                onClick={() => setMode(key)}
              >
                {label}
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
                  {name.trim() || "Нэр"}
                </button>
              ))}
            </div>
          ) : null}
          {signature && mode === "draw" ? <Pad onChange={setOwn} /> : null}
          {!signature && mode === "draw" ? (
            <div className="flex gap-4 text-sm">
              {(["round", "square"] as const).map((s) => (
                <label key={s} className="flex items-center gap-2">
                  <input type="radio" checked={shape === s} onChange={() => setShape(s)} />
                  {s === "round" ? "Дугуй" : "Дөрвөлжин"}
                </label>
              ))}
            </div>
          ) : null}
          {mode === "upload" ? <Upload onChange={setOwn} /> : null}

          <div>
            <p className="m-0 mb-1.5 text-xs font-bold text-muted">УРЬДЧИЛАН ХАРАХ</p>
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
            «Батлах» дарснаар энэ тэмдэг нь миний {signature ? "гарын үсгийн" : "тамганы"} цахим дүрс болохыг зөвшөөрнө. Баримтын хүчинтэй
            гарын үсэг нь eID-ийн PIN2 гарын үсэг хэвээр.
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              disabled={!preview}
              onClick={() => {
                if (!preview) return;
                saveAdopted({ ...loadAdopted(), name: name.trim() || loadAdopted().name, [kind!]: preview });
                onAdopted(preview);
              }}
            >
              Батлах
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>
              Болих
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
