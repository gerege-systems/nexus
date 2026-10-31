"use client";

import { useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogTitle, cn } from "@gerege-systems/ui";

import { BrandAccent } from "@/shared/brand-accent";
import { useBrand } from "@/shared/brand-context";
import { keepTypedInput } from "@/shared/dialog";
import { Glyph, I, useSay } from "@/shared/landing-kit";
import "./sign-in-card.css";

type Tab = "password" | "eid";

export type SignInCardProps = {
  /** The eID widget, drawn inline in its tab; null where this door has no eID. */
  eid: ReactNode;
  /** The password form; null where this door has none. */
  form: ReactNode;
  /** What this door is, small above the title (the console's «Операторын консол»). */
  kicker: ReactNode;
  title: ReactNode;
  /** Where signing in really happens. */
  host?: string;
  /** The foot's one line. */
  note: ReactNode;
  passwordLabel: ReactNode;
  /** The tab open first, where there are two. */
  first?: Tab;
  className?: string;
  /** In a dialog: room in the head for the dialog's close button. */
  closable?: boolean;
};

/**
 * The sign-in widget: one card — its head with the deployment's mark, what the
 * door is and its host; the password and eID as two tabs where the door has
 * both, the one it has where it has one; a line at its foot. The operator's
 * console (src/features/console/operator-card.tsx) and the public sites (the
 * home page, the developer site) draw the same card with their own words.
 */
export function SignInCard({
  eid,
  form,
  kicker,
  title,
  host,
  note,
  passwordLabel,
  first = "password",
  className,
  closable = false,
}: SignInCardProps) {
  const say = useSay();
  const brand = useBrand();
  const [tab, setTab] = useState<Tab>(first);
  const both = Boolean(eid && form);
  const showing: Tab = both ? tab : eid ? "eid" : "password";
  const tabClass = "inline-flex items-center justify-center gap-2";
  return (
    <div className={cn("cp-card gap-0! overflow-hidden p-0!", className)}>
      <div
        className={cn(
          "flex items-start gap-3 border-b border-[var(--lx-line)] bg-[linear-gradient(180deg,var(--lx-accent-soft),transparent)] px-6 pt-6 pb-5",
          closable && "pr-12",
        )}
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[var(--lx-card)] shadow-[var(--lx-card-shadow)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- the deployment's logo URL is configured at runtime */}
          <img src={brand.logoUrl} width={28} height={28} alt="" className="size-7" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-start justify-between gap-2">
            <span className="shrink-0 pt-0.5 text-[11px] font-extrabold tracking-[0.08em] whitespace-nowrap text-[var(--lx-accent-ink)] uppercase">
              {kicker}
            </span>
            {host ? (
              <span className="lx-mono min-w-0 truncate rounded-full border border-[var(--lx-line)] bg-[var(--lx-card)] px-2.5 py-1 text-[11px] text-[var(--lx-ink)]">
                {host}
              </span>
            ) : null}
          </span>
          <b className="text-xl leading-tight font-extrabold text-[var(--lx-ink)]">{title}</b>
        </span>
      </div>
      <div className="flex flex-col gap-[1.125rem] px-6 py-5">
        {both ? (
          <div className="cp-tabs" role="tablist" aria-label={say("Нэвтрэх арга", "Way to sign in")}>
            {(first === "eid" ? (["eid", "password"] as const) : (["password", "eid"] as const)).map((which) => (
              <button
                key={which}
                type="button"
                role="tab"
                id={`cp-tab-${which}`}
                aria-controls="cp-panel"
                aria-selected={tab === which}
                onClick={() => setTab(which)}
                className={tabClass}
              >
                {which === "eid" ? (
                  <>
                    <i aria-hidden="true" className="size-2.5 rounded-full bg-[var(--lx-eid)] ring-3 ring-[var(--lx-accent-soft)]" />
                    eID Mongolia
                  </>
                ) : (
                  <>
                    <Glyph d={I.shield} size={15} width={2.2} />
                    {passwordLabel}
                  </>
                )}
              </button>
            ))}
          </div>
        ) : null}
        <div id="cp-panel" {...(both ? { role: "tabpanel", "aria-labelledby": `cp-tab-${tab}` } : {})}>
          {showing === "eid" ? <div className="cp-card__eid">{eid}</div> : form}
        </div>
      </div>
      <div className="flex items-center gap-2.5 border-t border-[var(--lx-line)] bg-[var(--lx-canvas-2)] px-6 py-3.5 text-[13px] leading-snug text-[var(--lx-ink-muted)]">
        <span
          aria-hidden="true"
          className="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--lx-teal-soft)] text-[var(--lx-teal)]"
        >
          <Glyph d={I.shield} size={14} width={2.4} />
        </span>
        {note}
      </div>
    </div>
  );
}

/** The card as a popup over a page: the page stays where it is. */
export function SignInCardDialog({
  open,
  onOpenChange,
  name,
  ...card
}: Omit<SignInCardProps, "closable" | "className"> & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The dialog's accessible name. */
  name: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        {...keepTypedInput()}
        aria-describedby={undefined}
        // The first field, not the first tab: that is where typing starts.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).querySelector<HTMLInputElement>("input")?.focus();
        }}
        className="h-auto! max-h-[95dvh]! w-[min(27rem,calc(100vw-2rem))]! max-w-none! overflow-y-auto border-0! bg-transparent! p-0! shadow-none!"
      >
        <DialogTitle className="sr-only">{name}</DialogTitle>
        <BrandAccent className="lx min-h-0! bg-transparent!">
          <SignInCard {...card} className="w-full! flex-none!" closable />
        </BrandAccent>
      </DialogContent>
    </Dialog>
  );
}
