"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogTitle, cn } from "@gerege-systems/ui";

import { consoleAPI } from "@/features/console/api";
import { BrandAccent } from "@/shared/brand-accent";
import { useBrand } from "@/shared/brand-context";
import { Glyph, I, useSay } from "@/shared/landing-kit";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import "./operator-card.css";

/**
 * The operator's sign-in widget: one card. ConsoleSignIn fills it — the
 * password form with its TOTP code, and the eID widget where the console has
 * eID — on the console's front page (ConsoleLanding) and alone (CardDoor) for a
 * console app that sent the operator here. Its head carries the deployment's
 * mark and the console's host, where signing in really happens.
 */
export function OperatorCard({
  eid,
  form,
  className,
  closable = false,
}: {
  eid: ReactNode;
  form: ReactNode;
  className?: string;
  /** In a dialog: room in the head for the dialog's close button. */
  closable?: boolean;
}) {
  const say = useSay();
  const { t } = useI18n();
  const brand = useBrand();
  const [tab, setTab] = useState<"password" | "eid">("password");
  let host = "";
  try {
    host = typeof window === "undefined" ? "" : new URL(consoleAPI(), window.location.href).host;
  } catch {
    host = "";
  }
  const tabClass = "inline-flex items-center justify-center gap-2";
  return (
    <div className={cn("cp-card gap-0! overflow-hidden p-0!", className)}>
      {/* The head: the deployment's mark, what this door is, and the console's host. */}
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
              {say("Операторын консол", "Operator console")}
            </span>
            {host ? (
              <span className="lx-mono min-w-0 truncate rounded-full border border-[var(--lx-line)] bg-[var(--lx-card)] px-2.5 py-1 text-[11px] text-[var(--lx-ink)]">
                {host}
              </span>
            ) : null}
          </span>
          <b className="text-xl leading-tight font-extrabold text-[var(--lx-ink)]">{t("cp.login.title")}</b>
        </span>
      </div>
      <div className="flex flex-col gap-[1.125rem] px-6 py-5">
        {eid ? (
          <div className="cp-tabs" role="tablist" aria-label={say("Нэвтрэх арга", "Way to sign in")}>
            <button
              type="button"
              role="tab"
              id="cp-tab-password"
              aria-controls="cp-panel"
              aria-selected={tab === "password"}
              onClick={() => setTab("password")}
              className={tabClass}
            >
              <Glyph d={I.shield} size={15} width={2.2} />
              {say("Нууц үг + TOTP", "Password + TOTP")}
            </button>
            <button
              type="button"
              role="tab"
              id="cp-tab-eid"
              aria-controls="cp-panel"
              aria-selected={tab === "eid"}
              onClick={() => setTab("eid")}
              className={tabClass}
            >
              <i aria-hidden="true" className="size-2.5 rounded-full bg-[var(--lx-eid)] ring-3 ring-[var(--lx-accent-soft)]" />
              eID Mongolia
            </button>
          </div>
        ) : null}
        <div id="cp-panel" {...(eid ? { role: "tabpanel", "aria-labelledby": tab === "eid" ? "cp-tab-eid" : "cp-tab-password" } : {})}>
          {eid && tab === "eid" ? <div className="cp-card__eid">{eid}</div> : form}
        </div>
      </div>
      <div className="flex items-center gap-2.5 border-t border-[var(--lx-line)] bg-[var(--lx-canvas-2)] px-6 py-3.5 text-[13px] leading-snug text-[var(--lx-ink-muted)]">
        <span
          aria-hidden="true"
          className="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--lx-teal-soft)] text-[var(--lx-teal)]"
        >
          <Glyph d={I.shield} size={14} width={2.4} />
        </span>
        {say(
          "Хэрэглэгчийн нэвтрэлтээс тусдаа хаалга · оролдлого бүр аудитын мөрд",
          "A door apart from the users' sign-in · every attempt in the audit trail",
        )}
      </div>
    </div>
  );
}

/**
 * The console's sign-in page for a console app (monitoring, reports, backups)
 * that sent the operator here with `?next=`: the widget alone, in the middle of
 * the page. Their own front pages stay theirs; this page only lets in.
 */
export function CardDoor({ eid, form }: { eid: ReactNode; form: ReactNode }) {
  return (
    <BrandAccent className="lx grid min-h-dvh place-items-center bg-[var(--lx-canvas-2)] p-4">
      <OperatorCard
        eid={eid}
        form={form}
        className="w-[min(27rem,100%)]! flex-none! border border-[var(--lx-line)] shadow-[var(--lx-card-shadow)]!"
      />
    </BrandAccent>
  );
}

const OPEN = "operator-sign-in";

/** Opens the sign-in popup (SignInPopup) on this page; nothing navigates. */
export function openOperatorSignIn() {
  window.dispatchEvent(new Event(OPEN));
}

/**
 * The widget as a popup over a console app's own front page: every «Консолоор
 * нэвтрэх» on the page opens it (openOperatorSignIn), and signing in there is
 * signing in to the console's one session — the page stays where it is.
 */
export function SignInPopup({ eid, form }: { eid: ReactNode; form: ReactNode }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN, show);
    return () => window.removeEventListener(OPEN, show);
  }, []);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        {...keepTypedInput()}
        aria-describedby={undefined}
        // The e-mail field, not the first tab: that is where typing starts.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).querySelector<HTMLInputElement>("input")?.focus();
        }}
        className="h-auto! max-h-[95dvh]! w-[min(27rem,calc(100vw-2rem))]! max-w-none! overflow-y-auto border-0! bg-transparent! p-0! shadow-none!"
      >
        <DialogTitle className="sr-only">{t("cp.login.title")}</DialogTitle>
        <BrandAccent className="lx min-h-0! bg-transparent!">
          <OperatorCard eid={eid} form={form} className="w-full! flex-none!" closable />
        </BrandAccent>
      </DialogContent>
    </Dialog>
  );
}
