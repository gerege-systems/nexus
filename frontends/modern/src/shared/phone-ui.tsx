"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The parts of the 2026-10 mobile prototype («Mobile App — нэгдсэн prototype»)
// that its screens share: a screen's title row, the segmented sub-tabs, the
// filter (three short options or fewer as a segmented control, four or more as
// one button and a bottom sheet), the search field, a bottom sheet, a list
// card, a person's row and a group of setting rows. A screen draws these on a
// phone (usePhone) in place of its board; the phone frames
// (shell/phone-frame) hold them.

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { BadgeCheck, ChevronDown, ChevronRight, ListFilter, Plus, Search, X } from "lucide-react";

import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useI18n } from "@/shared/i18n";
import { PhoneBack, useInPhoneFrame } from "@/shared/phone-bar";
import type { Tone } from "@/shared/tones";

type Go = { href?: string; onClick?: () => void };

function Press({
  href,
  onClick,
  className,
  children,
  ...rest
}: Go & { className?: string; children: ReactNode } & Record<string, unknown>) {
  return href ? (
    <Link href={href} className={className} {...rest}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={className} {...rest}>
      {children}
    </button>
  );
}

/** A screen's title, its sentence, a way back to the menu and its one action. */
export function PhonePageHead({
  title,
  sub,
  action,
  back,
}: {
  title: ReactNode;
  sub?: ReactNode;
  action?: Go & { label: string; icon?: ReactNode };
  back?: Go & { label: string };
}) {
  const inFrame = useInPhoneFrame();
  return (
    <>
      {back ? <PhoneBack {...back} title={typeof title === "string" ? title : back.label} /> : null}
      {back && inFrame && !sub && !action ? null : (
        <div className="flex items-end gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {/* With a way back the title is the bar's (PhoneBack); here it would say it twice. */}
            {back && inFrame ? null : (
              <h1 className="m-0 text-2xl leading-[1.2] font-extrabold tracking-[-0.02em] break-words text-foreground">{title}</h1>
            )}
            {sub ? <p className="m-0 text-[13px] leading-[1.45] text-muted">{sub}</p> : null}
          </div>
          {action ? (
            <Press
              href={action.href}
              onClick={action.onClick}
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-[14px] bg-accent px-3.5 text-[13px] font-bold text-on-accent [&>svg]:size-4"
            >
              {action.icon ?? <Plus aria-hidden strokeWidth={2.2} />}
              {action.label}
            </Press>
          ) : null}
        </div>
      )}
    </>
  );
}

export type PhoneTab = Go & { key: string; label: string; on: boolean };

/** A screen's parts as pills in a white track — the dashboard's Профайл / Үйл явдал / Эрүүл мэнд. */
export function PhoneSubTabs({ label, items }: { label: string; items: PhoneTab[] }) {
  return (
    <nav aria-label={label} className="flex gap-1 rounded-full border border-line bg-surface p-1">
      {items.map((item) => (
        <Press
          key={item.key}
          href={item.href}
          onClick={item.onClick}
          aria-current={item.on ? "page" : undefined}
          className={cn(
            "flex h-10 min-w-0 flex-1 items-center justify-center truncate rounded-full px-2 text-[13px] whitespace-nowrap",
            item.on ? "bg-accent-soft font-bold text-accent-subtle-foreground" : "font-semibold text-muted",
          )}
        >
          {item.label}
        </Press>
      ))}
    </nav>
  );
}

export type PhoneOption = { key: string; label: string; n?: number };

/** Three short options or fewer: pills in a white track, as the sub-tabs are — one look for every switch on a phone. */
export function PhoneSegmented({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: PhoneOption[];
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-full border border-line bg-surface p-1">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          role="radio"
          aria-checked={value === option.key}
          onClick={() => onChange(option.key)}
          className={cn(
            "h-10 min-w-0 flex-1 truncate rounded-full px-2 text-[13px] whitespace-nowrap",
            value === option.key ? "bg-accent-soft font-bold text-accent-subtle-foreground" : "font-semibold text-muted",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * The prototype's one filter rule: up to three options a segmented control,
 * four or more a «Шүүх: …» button that opens them in a bottom sheet, with how
 * many are shown at the end of the row.
 */
export function PhoneFilter({
  options,
  value,
  onChange,
  summary,
}: {
  options: PhoneOption[];
  value: string;
  onChange: (key: string) => void;
  /** «5 үйлдэл»: what the rows below are, counted. */
  summary?: string;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const label = t("web.phone.filter");
  if (options.length <= 3) return <PhoneSegmented label={label} options={options} value={value} onChange={onChange} />;
  const current = options.find((option) => option.key === value) ?? options[0];
  const active = current.key !== options[0].key;
  const pick = (key: string) => {
    onChange(key);
    setOpen(false);
  };
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn(
          "flex h-10 max-w-60 shrink-0 items-center gap-1.5 rounded-full border ps-3 pe-2.5 text-[13px] font-bold [&>svg]:size-[15px] [&>svg]:shrink-0",
          active ? "border-accent bg-accent-soft text-accent-subtle-foreground" : "border-line bg-surface text-foreground",
        )}
      >
        <ListFilter aria-hidden />
        <span className="truncate">{t("web.phone.filter_current", { label: current.label })}</span>
        {current.n !== undefined ? <span className="font-mono text-[11px] opacity-75">{current.n}</span> : null}
        <ChevronDown aria-hidden />
      </button>
      {active ? (
        <button
          type="button"
          aria-label={t("web.phone.clear_filter")}
          onClick={() => onChange(options[0].key)}
          className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted [&>svg]:size-3.5"
        >
          <X aria-hidden strokeWidth={2.4} />
        </button>
      ) : null}
      <span className="flex-1" />
      {summary ? <span className="text-xs font-semibold whitespace-nowrap text-subtle">{summary}</span> : null}
      <PhoneSheet
        open={open}
        onOpenChange={setOpen}
        title={label}
        action={
          <button type="button" onClick={() => pick(options[0].key)} className="h-9 px-2 text-sm font-bold text-accent-subtle-foreground">
            {t("web.phone.clear")}
          </button>
        }
      >
        <div role="radiogroup" aria-label={label} className="flex flex-col gap-1">
          {options.map((option) => {
            const on = option.key === value;
            return (
              <button
                key={option.key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => pick(option.key)}
                className={cn(
                  "flex min-h-[52px] items-center gap-3 rounded-[14px] border px-3.5 text-start text-foreground",
                  on ? "border-accent-border bg-accent-soft dark:border-accent/40" : "border-line bg-surface",
                )}
              >
                <span className={cn("flex-1 text-[15px]", on ? "font-extrabold" : "font-semibold")}>{option.label}</span>
                {option.n !== undefined ? <span className="font-mono text-xs font-bold text-subtle">{option.n}</span> : null}
                <span
                  aria-hidden
                  className={cn("grid size-[22px] place-items-center rounded-full border-2", on ? "border-accent" : "border-line-strong")}
                >
                  {on ? <span className="size-2.5 rounded-full bg-accent" /> : null}
                </span>
              </button>
            );
          })}
        </div>
      </PhoneSheet>
    </div>
  );
}

/** The search field over a list. */
export function PhoneSearch({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  const { t } = useI18n();
  return (
    <label className="flex h-12 items-center gap-2.5 rounded-[14px] border border-line bg-surface ps-3.5 pe-1.5 text-subtle">
      <Search className="size-[18px] shrink-0" aria-hidden />
      <span className="sr-only">{t("base.action.search")}</span>
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-subtle [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          aria-label={t("web.phone.clear_search")}
          onClick={() => onChange("")}
          className="grid size-9 place-items-center rounded-full bg-background-muted text-muted [&>svg]:size-3.5"
        >
          <X aria-hidden strokeWidth={2.4} />
        </button>
      ) : null}
    </label>
  );
}

/** A bottom sheet: the grabber, a title with room for one action, and what it holds. */
export function PhoneSheet({
  open,
  onOpenChange,
  title,
  action,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showClose={false}
        aria-describedby={undefined}
        className="flex max-h-[85dvh] flex-col gap-2 overflow-y-auto rounded-t-[28px] border-0 bg-surface px-4 pt-2.5 pb-[max(34px,env(safe-area-inset-bottom))]"
      >
        <span aria-hidden className="h-[5px] w-10 shrink-0 self-center rounded-full bg-line-strong" />
        <div className="flex items-center px-1 pt-1.5 pb-1">
          <SheetTitle className="m-0 flex-1 text-lg font-extrabold text-foreground">{title}</SheetTitle>
          {action}
        </div>
        {children}
      </SheetContent>
    </Sheet>
  );
}

/** The white card a list's rows sit in. */
export function PhoneCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("overflow-hidden rounded-[20px] border border-line bg-surface", className)}>{children}</div>;
}

/** «1 ОПЕРАТОР»: the small heading over a list. */
export function PhoneLabel({ children }: { children: ReactNode }) {
  return <h2 className="m-0 -mb-1.5 px-1 text-xs font-extrabold tracking-[0.06em] text-subtle uppercase dark:text-subtle">{children}</h2>;
}

export type PhoneTag = { label: string; tone: Tone | "slate" };

/** One person in a list: the face with whether they are about, the name, a line under it and their tags. */
export function PhonePersonRow({
  name,
  sub,
  initials,
  online,
  you,
  eid,
  tags = [],
  last,
  ...go
}: Go & {
  name: string;
  sub?: string;
  initials: string;
  online?: boolean;
  you?: boolean;
  eid?: boolean;
  tags?: PhoneTag[];
  last?: string;
}) {
  const { t } = useI18n();
  return (
    <Press
      {...go}
      className="flex min-h-[84px] w-full items-center gap-3 border-b border-line py-3.5 ps-4 pe-3 text-start text-foreground last:border-b-0"
    >
      <span
        className={cn(
          "relative grid size-[46px] shrink-0 place-items-center rounded-full border text-sm font-extrabold",
          online
            ? "border-accent-border bg-accent-soft text-accent-subtle-foreground dark:border-accent/40"
            : "border-line bg-background-muted text-muted",
        )}
      >
        {initials}
        <span
          aria-hidden
          className={cn(
            "absolute -right-0.5 -bottom-0.5 size-[11px] rounded-full border-2 border-surface",
            online ? "bg-success-solid" : "bg-line-strong",
          )}
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 items-center gap-1.5">
          <b className="truncate text-[15px] font-bold">{name}</b>
          {you ? (
            <span className="shrink-0 rounded-md bg-background-muted px-1.5 py-px text-[11px] font-bold text-muted">
              {t("web.phone.you")}
            </span>
          ) : null}
        </span>
        {sub ? <span className="truncate text-xs text-subtle">{sub}</span> : null}
        {eid || tags.length || last ? (
          <span className="flex flex-wrap items-center gap-1.5">
            {eid ? (
              <span className="tone-teal flex items-center gap-[3px] rounded-full bg-[var(--tone-soft)] px-[7px] py-0.5 text-[11px] font-bold text-[var(--tone-ink)] [&>svg]:size-[11px]">
                <BadgeCheck aria-hidden />
                e-ID
              </span>
            ) : null}
            {tags.map((tag) => (
              <span
                key={tag.label}
                className={cn(
                  "rounded-full bg-[var(--tone-soft)] px-[7px] py-0.5 text-[11px] font-bold text-[var(--tone-ink)]",
                  `tone-${tag.tone}`,
                )}
              >
                {tag.label}
              </span>
            ))}
            {last ? <span className="text-[11px] text-subtle dark:text-subtle">· {last}</span> : null}
          </span>
        ) : null}
      </span>
      {go.href || go.onClick ? <ChevronRight className="size-[18px] shrink-0 text-subtle" aria-hidden /> : null}
    </Press>
  );
}

export type PhoneSettingRow = Go & {
  label: string;
  value?: ReactNode;
  /** The value's colour when it says something: teal for a good state, the faint grey for an empty one. */
  valueTone?: "good" | "empty";
  toggle?: { on: boolean; onChange: (on: boolean) => void };
};

/** A switch drawn as the prototype draws it. */
export function PhoneSwitch({ on, small }: { on: boolean; small?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 rounded-full",
        small ? "h-[22px] w-9 p-0.5" : "h-7 w-12 p-[3px]",
        on ? "justify-end bg-accent" : "justify-start bg-line-strong",
      )}
    >
      <span className={cn("rounded-full bg-white shadow-[0_1px_2px_rgb(15_26_74/25%)]", small ? "size-[18px]" : "size-[22px]")} />
    </span>
  );
}

/** «ЕРӨНХИЙ» and its rows: a label, and a value, a switch or a way on. */
export function PhoneSettingsGroup({ title, rows }: { title: string; rows: PhoneSettingRow[] }) {
  return (
    <section className="flex flex-col gap-2">
      <PhoneLabel>{title}</PhoneLabel>
      <PhoneCard>
        {rows.map((row) => {
          const body = (
            <>
              <span className="min-w-0 flex-1 text-[15px] font-semibold text-foreground">{row.label}</span>
              {row.toggle ? (
                <PhoneSwitch on={row.toggle.on} />
              ) : (
                <span
                  className={cn(
                    "min-w-0 truncate text-[13px] font-semibold",
                    row.valueTone === "good"
                      ? "tone-teal text-[var(--tone-ink)]"
                      : row.valueTone === "empty"
                        ? "text-subtle"
                        : "text-subtle",
                  )}
                >
                  {row.value}
                </span>
              )}
            </>
          );
          const row_ = "flex min-h-14 w-full items-center gap-3 border-b border-line px-4 text-start last:border-b-0";
          if (row.toggle)
            return (
              <button
                key={row.label}
                type="button"
                role="switch"
                aria-checked={row.toggle.on}
                onClick={() => row.toggle!.onChange(!row.toggle!.on)}
                className={row_}
              >
                {body}
              </button>
            );
          return row.href || row.onClick ? (
            <Press key={row.label} href={row.href} onClick={row.onClick} className={row_}>
              {body}
            </Press>
          ) : (
            <div key={row.label} className={row_}>
              {body}
            </div>
          );
        })}
      </PhoneCard>
    </section>
  );
}

/** A list with nothing in it: a mark, what is missing, and what to do. */
export function PhoneEmpty({ icon, title, note, dashed }: { icon: ReactNode; title: string; note?: string; dashed?: boolean }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2 px-5 py-8 text-center",
        dashed && "rounded-[20px] border border-dashed border-accent-border bg-surface dark:border-accent/40",
      )}
    >
      <span aria-hidden className="grid size-12 place-items-center rounded-full bg-background-muted text-subtle [&>svg]:size-5">
        {icon}
      </span>
      <b className="text-[15px] font-bold text-foreground">{title}</b>
      {note ? <span className="text-[13px] text-subtle">{note}</span> : null}
    </div>
  );
}
