"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The parts the console's three places share (docs/FRONTEND_MODERN.md, esign's console): a row card with its state
// dot, the middle's head, sentence and facts, «Одоо»'s card, the one main button, the «Бусад» tiles, and the popup
// that asks a reason with a red button named by the action (c5). The right column is the frame's (place-frame); a
// screen puts its «Одоо» there with <Now> — inline under the middle where the screen is narrower than a computer's.

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { describeError } from "@/shared/api/error";
import { useBoardSide } from "@/shared/board-side";
import { Main } from "@/shared/desk";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n, type TranslationKey } from "@/shared/i18n";

export type T = ReturnType<typeof useI18n>["t"];
/** The console's words are its own dictionary (shared/i18n/addons/cp-places), not typed with the core's. */
export const k = (key: string) => key as TranslationKey;

/** Red, yellow: waits or is wrong. Green: normal. Grey: nothing measures it — normal, and said so. */
export type Tone = "r" | "y" | "g" | "n";

const DOT: Record<Tone, string> = {
  r: "bg-[var(--c-red)]",
  y: "bg-[var(--c-yellow)]",
  g: "bg-success-solid",
  n: "bg-muted-foreground/40",
};

export function Dot({ tone, label }: { tone: Tone; label?: string }) {
  return <i aria-label={label} aria-hidden={label ? undefined : true} className={cn("size-2.5 shrink-0 rounded-full", DOT[tone])} />;
}

/** «2 цаг», «1 өдөр», «14 минут» — how long something has waited. */
export function ago(t: T, at: string | null | undefined): string {
  if (!at) return "";
  const min = Math.max(1, Math.round((Date.now() - new Date(at).getTime()) / 60_000));
  if (min < 60) return t(k("cp.x.ago_min"), { n: String(min) });
  if (min < 48 * 60) return t(k("cp.x.ago_hour"), { n: String(Math.round(min / 60)) });
  return t(k("cp.x.ago_day"), { n: String(Math.round(min / 1440)) });
}
/** «2 цагийн өмнө» — when something last happened. */
export function before(t: T, at: string | null | undefined): string {
  if (!at) return "";
  const min = Math.max(1, Math.round((Date.now() - new Date(at).getTime()) / 60_000));
  if (min < 60) return t(k("cp.x.before_min"), { n: String(min) });
  if (min < 48 * 60) return t(k("cp.x.before_hour"), { n: String(Math.round(min / 60)) });
  return t(k("cp.x.before_day"), { n: String(Math.round(min / 1440)) });
}
export const pct = (x: number) => `${(x * 100).toFixed(x < 0.001 ? 0 : 1)}%`;
export const sec = (x: number) => x.toFixed(1);

/** One row of a place's list: the icon on a soft tile, the name, one line under it, the state dot. */
export function Row({
  href,
  on,
  icon,
  name,
  line,
  tone,
  onClick,
}: {
  href: string;
  on: boolean;
  icon: ReactNode;
  name: string;
  line: string;
  tone: Tone;
  onClick?: () => void;
}) {
  const { t } = useI18n();
  return (
    <Link
      href={href}
      scroll={false}
      onClick={onClick}
      aria-current={on ? "page" : undefined}
      className={cn(
        "flex min-h-[60px] items-center gap-3 rounded-[var(--r-card)] border bg-surface px-3 text-start outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        on ? "border-2 border-foreground bg-[var(--c-yellow-soft)] px-[11px]" : "border-line hover:bg-muted/60",
      )}
    >
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[var(--c-brand-soft)] text-primary [&>svg]:size-4"
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <b className="truncate text-[length:var(--t-14)] font-extrabold text-foreground">{name}</b>
        <small className="truncate text-[length:var(--t-12)] text-muted-foreground">{line}</small>
      </span>
      <Dot tone={tone} label={t(k(`cp.x.tone_${tone}`))} />
    </Link>
  );
}

/** A list's small heading («ПЛАТФОРМ», «БҮГД ХЭВИЙН · 6»). */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <h3 className="m-0 px-1 pt-3 pb-1 text-[length:var(--t-12)] font-extrabold tracking-[0.07em] text-muted-foreground uppercase">
      {children}
    </h3>
  );
}

/** The middle's head: its title and the line under it, over a hairline the width of the panel. */
export function MidHead({ title, sub }: { title: ReactNode; sub?: ReactNode }) {
  return (
    <header className="-mx-4 -mt-4 mb-5 border-b border-line px-5 py-4 sm:-mx-6 sm:-mt-6 sm:px-6">
      <h1 className="m-0 text-[length:var(--t-20)] leading-tight font-extrabold text-foreground">{title}</h1>
      {sub ? <p className="m-0 mt-1 text-[length:var(--t-12)] text-muted-foreground">{sub}</p> : null}
    </header>
  );
}

/** The middle's one plain sentence: what is happening, what users feel. */
export function Sentence({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 mb-4 rounded-[var(--r-card)] border border-line bg-surface px-4 py-3.5 text-[length:var(--t-16)] font-bold text-foreground">
      {children}
    </p>
  );
}

/** A fact row: a name, what it is, and — for a list of systems — a second value and a dot. */
export type Fact = { k: ReactNode; v: ReactNode; v2?: ReactNode; tone?: Tone; key?: string };

export function Facts({ title, rows }: { title?: string; rows: Fact[] }) {
  if (!rows.length) return null;
  const wide = rows.some((r) => r.v2 !== undefined || r.tone);
  return (
    <section className="mb-4 overflow-hidden rounded-[var(--r-card)] border border-line bg-surface">
      {title ? (
        <h3 className="m-0 border-b border-line px-4 py-3 text-[length:var(--t-12)] font-extrabold tracking-[0.07em] text-muted-foreground uppercase">
          {title}
        </h3>
      ) : null}
      <dl className="m-0">
        {rows.map((r, n) => (
          <div
            key={r.key ?? n}
            className={cn(
              "grid items-center gap-x-4 gap-y-1 border-b border-line px-4 py-3 last:border-0",
              // A row with no label (a warning's sentence) takes the whole width.
              wide
                ? "grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_12px]"
                : r.k
                  ? "grid-cols-[minmax(0,180px)_minmax(0,1fr)]"
                  : "grid-cols-1",
            )}
          >
            <dt
              hidden={!r.k && !wide}
              className={cn(
                "min-w-0 truncate",
                wide ? "text-[length:var(--t-14)] font-bold text-foreground" : "text-[length:var(--t-12)] text-muted-foreground",
              )}
            >
              {r.k}
            </dt>
            <dd
              className={cn(
                "m-0 min-w-0 text-[length:var(--t-14)] text-foreground",
                !wide && (r.k ? "font-bold break-words" : "break-words"),
              )}
            >
              {r.v}
            </dd>
            {wide ? <dd className="m-0 min-w-0 truncate text-[length:var(--t-14)] text-muted-foreground">{r.v2}</dd> : null}
            {wide ? <dd className="m-0">{r.tone ? <Dot tone={r.tone} /> : null}</dd> : null}
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * «Одоо»: on a computer, in the frame's right column (its heading is the frame's); narrower, under the middle.
 */
export function Now({ children }: { children: ReactNode }) {
  const slot = useBoardSide();
  const body = <div className="flex min-h-full flex-col gap-3">{children}</div>;
  return slot ? createPortal(body, slot) : <div className="mt-6 flex flex-col gap-3 lg:hidden">{children}</div>;
}

/** «Одоо»'s card: the small line, the heading, one line, what to write. `turn` is yellow — the operator's turn. */
export function NowCard({
  tone = "turn",
  eyebrow,
  title,
  text,
  children,
}: {
  tone?: "turn" | "calm";
  eyebrow?: string;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 rounded-[var(--r-card)] p-4",
        tone === "turn" ? "border border-[var(--c-yellow)] bg-[var(--c-yellow-soft)]" : "bg-[var(--c-brand-soft)]",
      )}
    >
      {eyebrow ? (
        <small className="text-[length:var(--t-12)] font-extrabold tracking-[0.06em] text-[var(--c-ink)] uppercase">{eyebrow}</small>
      ) : null}
      <b className="text-[length:var(--t-20)] leading-tight font-extrabold text-foreground">{title}</b>
      {text ? <p className="m-0 text-[length:var(--t-14)] text-muted-foreground">{text}</p> : null}
      {children}
    </div>
  );
}

/** The panel's one main button, at its foot, with the line under it. */
export function MainButton({
  label,
  note,
  href,
  onClick,
  busy,
}: {
  label: string;
  note?: string;
  href?: string;
  onClick?: () => void;
  busy?: boolean;
}) {
  return (
    <div className={cn("mt-auto flex flex-col gap-1.5 pt-4", busy && "pointer-events-none opacity-60")}>
      {href && /^https?:/.test(href) ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="flex h-[var(--h-btn)] w-full items-center justify-center gap-2 rounded-[var(--r-btn)] bg-primary text-[length:var(--t-16)] font-extrabold text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>svg]:size-5"
        >
          {label}
          <ArrowRight aria-hidden />
        </a>
      ) : (
        <Main action={{ label, href, onClick }} />
      )}
      {note ? <p className="m-0 text-center text-[length:var(--t-12)] text-muted-foreground">{note}</p> : null}
    </div>
  );
}

/** A quiet red link under the main button: the refusal («Татгалзах»). */
export function RedLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-11 rounded-[var(--r-btn)] text-[length:var(--t-14)] font-extrabold text-[var(--c-red)] outline-none hover:bg-[var(--c-red-soft)] focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {children}
    </button>
  );
}

export type Other = { id: string; label: string; red?: boolean; href?: string; onClick?: () => void };

/** «Бусад»: the rest of what can be done, one tile each; the dangerous ones red. */
export function Others({ items }: { items: Other[] }) {
  const { t } = useI18n();
  if (!items.length) return null;
  const tile = (o: Other) =>
    cn(
      "flex min-h-11 items-center justify-between gap-2 rounded-[var(--r-card)] border border-line bg-surface px-3 text-start text-[length:var(--t-14)] font-extrabold outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50",
      o.red ? "text-[var(--c-red)]" : "text-foreground",
    );
  return (
    <section className="flex flex-col gap-2">
      <Eyebrow>{t(k("cp.x.others"))}</Eyebrow>
      {items.map((o) =>
        o.href ? (
          <a key={o.id} href={o.href} className={tile(o)}>
            {o.label}
            <ArrowRight aria-hidden className="size-4" />
          </a>
        ) : (
          <button key={o.id} type="button" onClick={o.onClick} className={tile(o)}>
            {o.label}
            <ArrowRight aria-hidden className="size-4" />
          </button>
        ),
      )}
    </section>
  );
}

/**
 * A dangerous action, or one kept in the audit with its reason (c5): what it does in one sentence, the reason
 * (required), the button named by the action — red, unless `calm` (resume, approve).
 */
export function ReasonDialog({
  title,
  text,
  yes,
  calm,
  onYes,
  onClose,
  children,
}: {
  title: string;
  text: string;
  yes: string;
  calm?: boolean;
  onYes: (reason: string) => Promise<unknown>;
  onClose: () => void;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const id = useId();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const go = async () => {
    setBusy(true);
    setError("");
    try {
      await onYes(reason.trim());
      onClose();
    } catch (e) {
      setError(describeError(e, t));
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent {...keepTypedInput()} showClose={false} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{text}</DialogDescription>
        </div>
        {children}
        <Field>
          <FieldLabel htmlFor={id}>{t(k("cp.x.reason"))}</FieldLabel>
          <Textarea id={id} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        {error ? (
          <p role="alert" className="m-0 text-[length:var(--t-14)] text-[var(--c-red)]">
            {error}
          </p>
        ) : null}
        <Button variant={calm ? "primary" : "destructive"} size="lg" loading={busy} disabled={!reason.trim()} onClick={() => void go()}>
          {yes}
        </Button>
        <Button variant="outline" size="lg" disabled={busy} onClick={onClose}>
          {t(k("cp.action.cancel"))}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
