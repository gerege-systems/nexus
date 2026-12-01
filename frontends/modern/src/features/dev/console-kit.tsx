"use client";

/**
 * The developer console's parts, in the modern frame's look (docs/FRONTEND_MODERN.md, shared/desk.tsx): the middle's
 * head with its stage line «Тохируулах → Турших → Амьд», the one tool row (a segment and one «try» button), code to
 * copy beside its result, and the step panel — ✓ done (pressed: opened again), the yellow «Одоо — таны ээлж» card, ○
 * next — with ONE main button at its foot that saves and moves on. On a phone the panel is a sheet holding only the
 * current step. Popups are the one-time secret and the confirmations; nothing else.
 */
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, Copy, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { useDev } from "@/features/dev/console-data";

export const panel = "rounded-[var(--r-panel)] border border-line bg-surface";
export const eyebrow = "m-0 text-[length:var(--t-12)] font-extrabold tracking-[0.06em] text-muted-foreground uppercase";
const ring = "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
export const lineButton = cn(
  "inline-flex h-[var(--h-btn)] shrink-0 items-center gap-2 rounded-[var(--r-btn)] border border-line bg-surface px-4 text-[length:var(--t-14)] font-bold text-foreground hover:bg-muted disabled:opacity-50 [&>svg]:size-4",
  ring,
);
export const mainButton = cn(
  "flex h-[var(--h-btn)] w-full items-center justify-center gap-2 rounded-[var(--r-btn)] bg-primary px-4 text-[length:var(--t-16)] font-extrabold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 [&>svg]:size-5",
  ring,
);

/** A goal's state on its row: not begun, N steps left, ready. */
export function GoalPill({ done }: { done: boolean[] }) {
  const { t } = useI18n();
  const n = done.filter(Boolean).length;
  const [cls, label] =
    n === done.length
      ? ["bg-[var(--success-subtle)] text-[var(--success-foreground)]", t("devc.state.ready")]
      : n === 0
        ? ["bg-muted text-muted-foreground", t("devc.state.new")]
        : ["bg-[var(--c-yellow-soft)] text-[var(--c-ink)]", t("devc.state.left", { n: done.length - n })];
  return (
    <em
      className={cn("inline-flex h-6 items-center rounded-[var(--r-pill)] px-2.5 text-[length:var(--t-12)] font-extrabold not-italic", cls)}
    >
      {label}
    </em>
  );
}

/** A tiny fixed switch (a language, a platform): the reports' segment. */
export function Segs<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex max-w-full shrink-0 gap-1 overflow-x-auto rounded-[var(--r-btn)] bg-muted p-1">
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => onChange(key)}
          className={cn(
            "h-10 rounded-[9px] px-4 text-[length:var(--t-14)] whitespace-nowrap",
            ring,
            key === value ? "bg-surface font-extrabold text-foreground shadow-sm" : "font-bold text-muted-foreground hover:text-foreground",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** The middle panel: hidden on a phone's front page, where the goals are the screen. */
export function Mid({ children }: { children: ReactNode }) {
  const { home } = useDev();
  return (
    <main className={cn(panel, "flex min-h-0 min-w-0 flex-col max-lg:pb-72 lg:overflow-y-auto", home && "max-lg:hidden")}>{children}</main>
  );
}

/** The middle's head: the goal's name and line, × on a phone (back to the list), the three stages. */
export function MidHead({ title, sub, at }: { title: string; sub: string; at?: number }) {
  const { t } = useI18n();
  const stages = [t("devc.stage.setup"), t("devc.stage.try"), t("devc.stage.live")];
  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line px-5 py-4">
      <span className="flex min-w-0 flex-1 flex-col">
        <h1 className="m-0 text-[length:var(--t-20)] leading-tight font-extrabold text-foreground">{title}</h1>
        <small className="text-[length:var(--t-12)] text-muted-foreground">{sub}</small>
      </span>
      <Link
        href="/"
        aria-label={t("devc.close")}
        className={cn("order-first grid size-12 shrink-0 place-items-center rounded-full text-foreground hover:bg-muted lg:hidden", ring)}
      >
        <X aria-hidden className="size-5" />
      </Link>
      {at !== undefined && (
        <ol aria-label={t("devc.stage.label")} className="m-0 flex list-none items-center gap-2 p-0">
          {stages.map((name, i) => (
            <li
              key={name}
              aria-current={i + 1 === at ? "step" : undefined}
              className={cn(
                "flex items-center gap-1.5 text-[length:var(--t-12)] font-extrabold",
                i + 1 > at ? "text-muted-foreground" : "text-foreground",
              )}
            >
              {i > 0 && <span aria-hidden className="h-px w-4 bg-line" />}
              <i
                aria-hidden
                className={cn(
                  "grid size-6 place-items-center rounded-full not-italic",
                  i + 1 < at
                    ? "bg-success-solid text-primary-foreground"
                    : i + 1 === at
                      ? "bg-[var(--c-yellow)] text-[var(--c-ink)]"
                      : "bg-muted",
                )}
              >
                {i + 1 < at ? <Check className="size-3.5" /> : i + 1}
              </i>
              {name}
            </li>
          ))}
        </ol>
      )}
    </header>
  );
}

/** The one tool row: a segment and, at its end, the one «try» button. */
export function ToolRow({ children, tryIt }: { children: ReactNode; tryIt?: { label: string; run: () => void; disabled?: boolean } }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
      {children}
      {tryIt && (
        <button type="button" className={cn(lineButton, "ms-auto")} disabled={tryIt.disabled} onClick={tryIt.run}>
          ▷ {tryIt.label}
        </button>
      )}
    </div>
  );
}

/** The middle's body: code on the left, its result beside it. */
export function Body({ code, result }: { code: ReactNode; result?: ReactNode }) {
  return (
    <div className={cn("grid gap-4 p-5", result ? "@container xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]" : "")}>
      <div className="flex min-w-0 flex-col gap-4">{code}</div>
      {result ? <div className="flex min-w-0 flex-col gap-4">{result}</div> : null}
    </div>
  );
}

/** A card: its name in small caps, maybe an action at its end. */
export function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-[var(--r-card)] border border-line bg-surface">
      <header className="flex min-h-12 items-center gap-2 border-b border-line px-4">
        <h3 className={cn(eyebrow, "flex-1")}>{title}</h3>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

/** A block of code to copy: its name, «Хуулах», the code. */
export function CodeCard({ title, code }: { title: string; code: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const copy = () =>
    void navigator.clipboard?.writeText(code).then(
      () => setCopied(true),
      () => {},
    );
  return (
    <Card
      title={title}
      action={
        <button
          type="button"
          onClick={copy}
          className={cn(
            "-me-2 inline-flex h-11 items-center gap-1.5 rounded-[var(--r-btn)] px-2 text-[length:var(--t-12)] font-extrabold text-primary",
            ring,
          )}
        >
          {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
          {copied ? t("devc.copied") : t("base.action.copy")}
        </button>
      }
    >
      <pre className="m-0 overflow-x-auto font-mono text-[length:var(--t-12)] leading-relaxed whitespace-pre text-foreground">{code}</pre>
    </Card>
  );
}

/** Facts, label and value. */
export function KV({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="m-0 flex flex-col gap-3">
      {rows.map(([k, v], i) => (
        <div key={i} className="flex min-w-0 flex-col gap-0.5">
          <dt className="font-mono text-[length:var(--t-12)] break-words text-muted-foreground">{k}</dt>
          <dd className="m-0 text-[length:var(--t-14)] break-words text-foreground">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export type Row = { id: string; name: ReactNode; what?: ReactNode; pill?: ReactNode; action?: { label: string; run: () => void } };

/** A small list (apps, keys, applications): a name, a line, one quiet action. */
export function MiniRows({ rows }: { rows: Row[] }) {
  if (!rows.length) return null;
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {rows.map((r) => (
        <li key={r.id} className="flex min-h-12 items-center gap-3 border-b border-line py-1.5 last:border-0">
          <span className="flex min-w-0 flex-1 flex-col">
            <b className="truncate text-[length:var(--t-14)] font-bold text-foreground">{r.name}</b>
            {r.what ? <small className="truncate text-[length:var(--t-12)] text-muted-foreground">{r.what}</small> : null}
          </span>
          {r.pill}
          {r.action && (
            <button
              type="button"
              onClick={r.action.run}
              className={cn(
                "h-11 shrink-0 rounded-[var(--r-btn)] px-3 text-[length:var(--t-14)] font-bold text-primary hover:bg-muted",
                ring,
              )}
            >
              {r.action.label}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Choices that are on or off (what a sign-in asks, a key's scopes): one switch a row, the whole row pressable. */
export function Toggles({
  items,
  value,
  onChange,
  disabled,
}: {
  items: { id: string; name: string; what?: string }[];
  value: string[];
  onChange: (v: string[]) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col">
      {items.map((it) => {
        const on = value.includes(it.id);
        return (
          <label key={it.id} className="flex min-h-12 cursor-pointer items-center gap-3 py-1">
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="text-[length:var(--t-14)] font-bold text-foreground">{it.name}</b>
              {it.what && <small className="text-[length:var(--t-12)] text-muted-foreground">{it.what}</small>}
            </span>
            <Switch
              checked={on}
              disabled={disabled}
              aria-label={it.name}
              onCheckedChange={() => onChange(on ? value.filter((x) => x !== it.id) : [...value, it.id])}
            />
          </label>
        );
      })}
    </div>
  );
}

/** The one-time secret: shown once, copied, closed — an app's, a machine key's. */
export function SecretPop({ title, value, onClose }: { title: string; value: string; onClose: () => void }) {
  const { t } = useI18n();
  const close = () => {
    void navigator.clipboard?.writeText(value).catch(() => {});
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent {...keepTypedInput({ dismissible: false })} className="w-[calc(100vw-32px)] max-w-md rounded-[var(--r-panel)] p-6">
        <DialogTitle className="text-[length:var(--t-20)] font-extrabold">{title}</DialogTitle>
        <p className="m-0 text-[length:var(--t-14)] text-muted-foreground">{t("devc.secret.once")}</p>
        <code className="block rounded-[var(--r-btn)] border border-line bg-muted px-4 py-3 font-mono text-[length:var(--t-14)] break-all">
          {value}
        </code>
        <button type="button" className={mainButton} onClick={close}>
          <Copy aria-hidden />
          {t("devc.secret.copy_close")}
        </button>
      </DialogContent>
    </Dialog>
  );
}
