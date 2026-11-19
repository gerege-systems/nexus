"use client";

/**
 * The developer site's page parts, drawn from one design: a page is a header
 * (its path, title, lede and one action), an optional notice, a row of tiles,
 * then blocks under small capital labels — a table whose rows open in the
 * side panel, cards, key–value rows, code, a bullet list, a dashed «add» row.
 * The side panel («Дэлгэрэнгүй») is the shell's right column; a page fills it
 * with <DevSide>. Colours are the theme's tokens, so every distribution's
 * accent shows through.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Plus } from "lucide-react";

import { cn } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";

// ---------------------------------------------------------------------------
// Side panel

// undefined: no developer frame around (a shared screen drawn elsewhere); null: the frame, not mounted yet.
export const DevSideContext = createContext<HTMLElement | null | undefined>(undefined);

/**
 * Puts its children in the shell's «Дэлгэрэнгүй» column (below the page on a narrow screen).
 * Outside the developer frame — a screen it shares with the workspace — they are drawn in place.
 */
export function DevSide({ children }: { children: ReactNode }) {
  const el = useContext(DevSideContext);
  if (el === undefined) return <div className="mt-4 rounded-[18px] border border-line bg-surface px-[18px] pt-3 pb-5">{children}</div>;
  return el ? createPortal(children, el) : null;
}

/** What the side panel says when nothing is chosen. */
export function SideHint({ children }: { children: ReactNode }) {
  return <p className="mt-2.5 text-sm leading-relaxed text-subtle">{children}</p>;
}

export function SideTitle({ title, sub }: { title: ReactNode; sub?: ReactNode }) {
  return (
    <>
      <div className="mt-1.5 text-lg leading-snug font-bold break-words">{title}</div>
      {sub ? <div className="mt-1 text-[13px] leading-normal text-subtle">{sub}</div> : null}
    </>
  );
}

export function SideInfo({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <div className="mt-3 border-t border-line">
      {rows.map(([k, v], i) => (
        <div key={i} className="flex gap-3 border-b border-line py-2.5 text-[13px]">
          <span className="flex-1 text-subtle">{k}</span>
          <span className="max-w-[62%] text-right font-semibold break-words">{v}</span>
        </div>
      ))}
    </div>
  );
}

/** A secret shown once: copy it, then say it is kept. */
export function SideSecret({ label, value, onDone }: { label: ReactNode; value: string; onDone: () => void }) {
  const { t } = useI18n();
  return (
    <div className="mt-3 rounded-xl border border-warning-border bg-warning-soft p-3">
      <div className="text-xs font-bold text-warning">{label}</div>
      <div className="mt-1.5 font-mono text-xs leading-relaxed font-semibold break-all">{value}</div>
      <div className="mt-2.5 flex gap-2">
        <button
          type="button"
          onClick={() => void navigator.clipboard?.writeText(value)}
          className="h-9 flex-1 rounded-[10px] border border-warning-border bg-surface text-[13px] font-semibold text-warning"
        >
          {t("base.action.copy")}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="h-9 flex-1 rounded-[10px] border border-warning-border bg-surface text-[13px] font-semibold text-warning"
        >
          {t("developer.kit.understood")}
        </button>
      </div>
    </div>
  );
}

/** A full-width action at the side panel's foot. */
export function SideAction({
  children,
  onClick,
  tone = "plain",
  disabled,
  href,
}: {
  children: ReactNode;
  onClick?: () => void;
  tone?: "plain" | "primary" | "danger";
  disabled?: boolean;
  href?: string;
}) {
  const cls = cn(
    "mt-3 flex min-h-11 w-full items-center justify-center rounded-xl border px-2.5 py-1.5 text-sm font-semibold disabled:opacity-50",
    tone === "primary" && "border-accent-border bg-accent-soft text-accent",
    tone === "danger" && "border-danger-border bg-danger-soft text-danger",
    tone === "plain" && "border-line-strong bg-surface text-foreground",
  );
  if (href)
    return (
      <a href={href} className={cls}>
        {children}
      </a>
    );
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cls}>
      {children}
    </button>
  );
}

export function SideLabel({ children }: { children: ReactNode }) {
  return <div className="mt-4 text-sm font-semibold">{children}</div>;
}

export function SideCode({ title, children }: { title?: ReactNode; children: string }) {
  return (
    <>
      {title ? <SideLabel>{title}</SideLabel> : null}
      <pre className="mt-1.5 rounded-xl border border-line bg-background p-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
        {children}
      </pre>
    </>
  );
}

// ---------------------------------------------------------------------------
// Inputs, in the design's size

export function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <div className="mt-3 text-sm font-semibold">{label}</div>
      {children}
    </label>
  );
}

export const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-input bg-surface px-3.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";

export function Chips<T extends string>({
  options,
  value,
  onToggle,
}: {
  options: { id: T; label: ReactNode }[];
  value: T[];
  onToggle: (id: T) => void;
}) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(o.id)}
            className={cn(
              "h-9 rounded-[10px] border px-3 text-[13px] whitespace-nowrap",
              on ? "border-accent bg-accent-soft font-bold text-accent" : "border-line-strong bg-surface font-medium",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** A radio choice as a card: a ring, a label, a line under it. */
export function Option({ on, label, sub, onPick }: { on: boolean; label: ReactNode; sub?: ReactNode; onPick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className={cn(
        "mt-1.5 flex min-h-14 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left",
        on ? "border-accent bg-accent-soft" : "border-line-strong bg-surface",
      )}
    >
      <span className={cn("size-[22px] shrink-0 rounded-full", on ? "border-[7px] border-accent" : "border-2 border-line-strong")} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-semibold">{label}</span>
        {sub ? <span className="text-xs leading-snug text-subtle">{sub}</span> : null}
      </span>
    </button>
  );
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  type = "button",
  className,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "h-11 rounded-xl border border-accent-border bg-accent-soft px-[18px] text-sm font-semibold whitespace-nowrap text-accent disabled:opacity-50",
        className,
      )}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Page

export function DevPage({
  path,
  title,
  sub,
  action,
  children,
}: {
  path: string;
  title: ReactNode;
  sub?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-x-6 gap-y-2.5">
        <div className="min-w-0 flex-[1_1_320px]">
          <div className="font-mono text-xs font-medium text-accent">{path}</div>
          <h1 className="mt-1 text-[22px] font-bold">{title}</h1>
          {sub ? <div className="mt-1 max-w-[760px] text-[13px] leading-normal text-subtle">{sub}</div> : null}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warning" | "danger" | "success" }) {
  return (
    <div
      role={tone === "danger" ? "alert" : undefined}
      className={cn(
        "mb-3.5 rounded-xl border px-3.5 py-2.5 text-[13px] leading-normal",
        tone === "info" && "border-info-border bg-info-soft text-info",
        tone === "warning" && "border-warning-border bg-warning-soft text-warning",
        tone === "danger" && "border-danger-border bg-danger-soft text-danger",
        tone === "success" && "border-success-border bg-success-soft text-success",
      )}
    >
      {children}
    </div>
  );
}

export function Tiles({ items }: { items: { value: ReactNode; label: ReactNode; mono?: boolean }[] }) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(180px,1fr))]">
      {items.map((x, i) => (
        <div key={i} className="rounded-[18px] border border-line bg-surface px-4 py-3.5">
          <div className={cn("leading-tight break-words", x.mono ? "font-mono text-[13px] font-bold" : "text-[22px] font-bold")}>
            {x.value}
          </div>
          <div className="mt-0.5 text-[13px] text-subtle">{x.label}</div>
        </div>
      ))}
    </div>
  );
}

export function Label({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex items-baseline gap-2 px-1 pb-2">
      <span className="flex-1 text-xs font-semibold tracking-[.06em] text-subtle uppercase">{children}</span>
      {note ? <span className="text-xs text-subtle">{note}</span> : null}
    </div>
  );
}

export type Tone = "green" | "blue" | "amber" | "gray" | "red" | "violet";
const PILL: Record<Tone, string> = {
  green: "bg-success-soft text-success",
  blue: "bg-info-soft text-info",
  amber: "bg-warning-soft text-warning",
  gray: "bg-neutral-soft text-neutral",
  red: "bg-danger-soft text-danger",
  violet: "bg-accent-soft text-accent",
};

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap", PILL[tone])}>{children}</span>;
}

/** The two letters a row's square shows. */
export const initials = (s: string) =>
  s
    .replace(/^https?:\/\//, "")
    .split(/[\s.\-_/]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "•";

export interface Row {
  id: string;
  title: ReactNode;
  sub?: ReactNode;
  /** The square at the row's start: two letters, or an icon. */
  mark?: ReactNode;
  tone?: Tone;
  c2?: ReactNode;
  c3?: ReactNode;
  pill?: { tone: Tone; label: ReactNode };
}

/** A table of rows that open in the side panel. Columns: the row's title, then up to two, then a status. */
export function Table({
  cols,
  rows,
  picked,
  onPick,
  empty,
}: {
  cols: [ReactNode, ReactNode?, ReactNode?, ReactNode?];
  rows: Row[];
  picked?: string;
  onPick?: (id: string) => void;
  empty?: ReactNode;
}) {
  // In the developer frame a table is never without a pick: nothing chosen, its first row is — the side
  // column always shows something (the design, 2026-11-19).
  const inFrame = useContext(DevSideContext) !== undefined;
  const first = rows[0]?.id;
  useEffect(() => {
    if (inFrame && onPick && !picked && first) onPick(first);
  }, [inFrame, onPick, picked, first]);
  return (
    <div className="mb-3.5 overflow-hidden rounded-[18px] border border-line bg-surface">
      <div className="hidden h-[38px] items-center gap-3 border-b border-line bg-background px-4 text-[11px] font-semibold tracking-[.06em] text-subtle uppercase sm:flex">
        <span className="w-10 shrink-0" />
        <span className="flex-[3_1_0]">{cols[0]}</span>
        <span className="flex-[2_1_0]">{cols[1]}</span>
        <span className="flex-[1.4_1_0]">{cols[2]}</span>
        <span className="flex-[0_0_120px]">{cols[3]}</span>
      </div>
      {rows.map((r) => {
        const on = picked === r.id;
        const Tag = onPick ? "button" : "div";
        return (
          <Tag
            key={r.id}
            {...(onPick ? { type: "button" as const, onClick: () => onPick(r.id), "aria-pressed": on } : {})}
            className={cn(
              "flex min-h-[60px] w-full items-center gap-3 border-b border-line px-4 py-2 text-left last:border-b-0",
              on ? "bg-accent-soft shadow-[inset_3px_0_0_var(--accent)]" : "bg-surface",
              onPick && !on && "hover:bg-surface-hover",
            )}
          >
            <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold", PILL[r.tone ?? "green"])}>
              {r.mark ?? initials(String(r.title))}
            </span>
            <span className="flex min-w-0 flex-[3_1_0] flex-col gap-0.5">
              <span className="truncate text-sm font-semibold">{r.title}</span>
              {r.sub ? <span className="text-xs break-words text-subtle">{r.sub}</span> : null}
            </span>
            {cols[1] !== undefined ? (
              <span className="hidden min-w-0 flex-[2_1_0] text-[13px] font-semibold break-words sm:block">{r.c2}</span>
            ) : null}
            {cols[2] !== undefined ? <span className="hidden min-w-0 flex-[1.4_1_0] text-[13px] break-words sm:block">{r.c3}</span> : null}
            {cols[3] !== undefined ? (
              <span className="flex shrink-0 sm:flex-[0_0_120px]">{r.pill ? <Pill tone={r.pill.tone}>{r.pill.label}</Pill> : null}</span>
            ) : null}
          </Tag>
        );
      })}
      {rows.length === 0 && empty ? <div className="px-4 py-[22px] text-center text-[13px] text-subtle">{empty}</div> : null}
    </div>
  );
}

export function Cards({
  items,
}: {
  items: { icon: ReactNode; tone?: Tone; title: ReactNode; text?: ReactNode; href?: string; onClick?: () => void }[];
}) {
  return (
    <div className="mb-[18px] grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
      {items.map((x, i) => {
        const body = (
          <>
            <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl [&_svg]:size-5", CARD[x.tone ?? "green"])}>
              {x.icon}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-[15px] leading-tight font-bold">{x.title}</span>
              {x.text ? <span className="text-[13px] leading-normal text-subtle">{x.text}</span> : null}
            </span>
          </>
        );
        const cls = "flex min-h-24 items-start gap-3 rounded-[18px] border border-line bg-surface p-4 text-left hover:border-line-strong";
        return x.href ? (
          <a key={i} href={x.href} className={cls}>
            {body}
          </a>
        ) : (
          <button key={i} type="button" onClick={x.onClick} className={cls}>
            {body}
          </button>
        );
      })}
    </div>
  );
}
const CARD: Record<Tone, string> = {
  green: "bg-accent text-on-accent",
  blue: "bg-info text-white",
  amber: "bg-warning-solid text-foreground",
  violet: "bg-[#6B4BA6] text-white",
  gray: "bg-neutral-soft text-neutral",
  red: "bg-danger-solid text-white",
};

export function KV({ rows }: { rows: [ReactNode, ReactNode, { mono?: boolean }?][] }) {
  return (
    <div className="mb-[18px] overflow-hidden rounded-[18px] border border-line bg-surface">
      {rows.map(([k, v, o], i) => (
        <div
          key={i}
          className="flex min-h-11 flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-line px-4 py-2.5 text-sm last:border-b-0"
        >
          <span className="flex-[1_1_200px] font-medium">{k}</span>
          <span className={cn("flex-[2_1_280px] break-words", o?.mono && "font-mono text-[13px] font-semibold")}>{v}</span>
        </div>
      ))}
    </div>
  );
}

export function Code({ lang, children }: { lang: ReactNode; children: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  return (
    <div className="mb-[18px] overflow-hidden rounded-[18px] border border-line bg-background">
      <div className="flex items-center gap-2 border-b border-line py-1.5 pr-2 pl-4 text-xs font-semibold text-subtle">
        <span className="flex-1">{lang}</span>
        <button
          type="button"
          onClick={() => void navigator.clipboard?.writeText(children).then(() => setCopied(true))}
          className="h-8 rounded-[9px] border border-line-strong bg-surface px-2.5 text-xs font-semibold text-foreground"
        >
          {copied ? t("developer.kit.copied") : t("base.action.copy")}
        </button>
      </div>
      <pre className="m-0 px-4 py-3.5 font-mono text-[13px] leading-[1.65] font-medium break-words whitespace-pre-wrap">{children}</pre>
    </div>
  );
}

export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <div className="mb-[18px] rounded-[18px] border border-line bg-surface px-4 py-1.5">
      {items.map((x, i) => (
        <div key={i} className="flex gap-2.5 py-2 text-sm leading-normal">
          <span className="font-bold text-accent">•</span>
          <span>{x}</span>
        </div>
      ))}
    </div>
  );
}

/** A white card for a form or anything else that is not one of the blocks above. */
export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mb-[18px] rounded-[18px] border border-line bg-surface px-4 pt-1.5 pb-4", className)}>{children}</div>;
}

export function AddRow({ label, sub, onClick }: { label: ReactNode; sub?: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-[18px] flex min-h-16 w-full items-center gap-3 rounded-[18px] border-[1.5px] border-dashed border-line-strong bg-surface px-4 py-2.5 text-left hover:border-accent"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
        <Plus className="size-5" />
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-bold">{label}</span>
        {sub ? <span className="text-xs text-subtle">{sub}</span> : null}
      </span>
    </button>
  );
}
