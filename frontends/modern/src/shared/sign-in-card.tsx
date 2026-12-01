"use client";

import { useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import { BrandAccent } from "@/shared/brand-accent";
import { useBrand } from "@/shared/brand-context";
import "@/shared/eid-button.css";
import { EidWordmark } from "@/shared/eid-wordmark";
import { keepTypedInput } from "@/shared/dialog";
import { Glyph, I, useSay } from "@/shared/landing-kit";
import "./sign-in-card.css";

type Tab = "password" | "eid";

export type SignInCardProps = {
  /** The e-ID widget, drawn inline in its tab; null where this door has no e-ID. */
  eid: ReactNode;
  /** The password form; null where this door has none. */
  form: ReactNode;
  /** What this door is, small above the title (the console's «Операторын консол»); none where the mark says it. */
  kicker?: ReactNode;
  title: ReactNode;
  /** Where signing in really happens. */
  host?: string;
  /** The foot's one line; none where the door has nothing to add. */
  note?: ReactNode;
  /** The password tab's name, where the door has both. */
  passwordLabel?: ReactNode;
  /** The tab open first, where there are two. */
  first?: Tab;
  className?: string;
  /** In a dialog: room in the head for the dialog's close button. */
  closable?: boolean;
  /** Drawn at the head's end (the e-ID widget's «Хувь хүн | Байгууллага» switch). */
  aside?: ReactNode;
};

/**
 * The sign-in widget: one card — its head with the deployment's mark, what the
 * door is and its host; the password and e-ID as two tabs where the door has
 * both, the one it has where it has one; a line at its foot. The operator's
 * console (src/portals/admin/console/operator-card.tsx) and the public sites (the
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
  aside,
}: SignInCardProps) {
  const say = useSay();
  const brand = useBrand();
  const [tab, setTab] = useState<Tab>(first);
  const both = Boolean(eid && form);
  const showing: Tab = both ? tab : eid ? "eid" : "password";
  const tabClass = "inline-flex items-center justify-center gap-2";
  return (
    <div className={cn("cp-card cp-card--wide gap-0! overflow-hidden p-0!", className)}>
      <div
        className={cn(
          "flex items-center gap-3 border-b border-[var(--lx-line)] bg-[linear-gradient(180deg,var(--lx-accent-soft),transparent)] px-5 py-3.5",
          closable && "pr-12",
        )}
      >
        {form ? (
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--lx-card)] shadow-[var(--lx-card-shadow)]">
            {/* eslint-disable-next-line @next/next/no-img-element -- the deployment's logo URL is configured at runtime */}
            <img src={brand.logoUrl} width={24} height={24} alt="" className="size-6" />
          </span>
        ) : (
          // An e-ID-only card is e-ID's, so it wears e-ID's wordmark (public/eid-login.js draws the same).
          <span className="eid-head-chip">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/eid-wordmark.svg" width={45} height={16} alt="e-ID" />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          {kicker ? (
            <span className="text-[11px] font-extrabold tracking-[0.08em] whitespace-nowrap text-[var(--lx-accent-ink)] uppercase">
              {kicker}
            </span>
          ) : null}
          <b className="text-lg leading-tight font-extrabold text-[var(--lx-ink)]">{title}</b>
          {host ? <span className="lx-mono truncate text-xs text-[var(--lx-ink-muted)]">{host}</span> : null}
        </span>
        {aside}
      </div>
      <div className="flex flex-col gap-3.5 px-5 py-4">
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
                    {/* e-ID's own: its wordmark in blue, then «Mongolia» (the secondary button's face). */}
                    <span className="eid-tab-mark">
                      <EidWordmark height={11} />
                    </span>
                    {" Mongolia"}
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
      {note ? (
        <div className="flex items-center gap-2.5 border-t border-[var(--lx-line)] bg-[var(--lx-canvas-2)] px-6 py-3.5 text-[13px] leading-snug text-[var(--lx-ink-muted)]">
          <span
            aria-hidden="true"
            className="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--lx-teal-soft)] text-[var(--lx-teal)]"
          >
            <Glyph d={I.shield} size={14} width={2.4} />
          </span>
          {note}
        </div>
      ) : null}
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
        className="h-auto! max-h-[95dvh]! w-[min(40rem,calc(100vw-2rem))]! max-w-none! overflow-y-auto border-0! bg-transparent! p-0! shadow-none!"
      >
        <DialogTitle className="sr-only">{name}</DialogTitle>
        <BrandAccent className="lx min-h-0! bg-transparent!">
          <SignInCard {...card} className="w-full! flex-none!" closable />
        </BrandAccent>
      </DialogContent>
    </Dialog>
  );
}
