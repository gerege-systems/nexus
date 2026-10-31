"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogTitle } from "@gerege-systems/ui";

import { consoleAPI } from "@/features/console/api";
import { BrandAccent } from "@/shared/brand-accent";
import { Glyph, I, useSay } from "@/shared/landing-kit";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";

/**
 * The operator's sign-in widget: one card. ConsoleSignIn fills it — the
 * password form with its TOTP code, and the eID widget where the console has
 * eID — on the console's front page (ConsoleLanding) and alone (CardDoor) for a
 * console app that sent the operator here. The host shown is the console's,
 * where signing in really happens.
 */
export function OperatorCard({ eid, form, className }: { eid: ReactNode; form: ReactNode; className?: string }) {
  const say = useSay();
  const { t } = useI18n();
  const [tab, setTab] = useState<"password" | "eid">("password");
  let host = "";
  try {
    host = typeof window === "undefined" ? "" : new URL(consoleAPI(), window.location.href).host;
  } catch {
    host = "";
  }
  return (
    <div className={className ? `cp-card ${className}` : "cp-card"}>
      <span className="lx-headrow">
        <span className="lx-icon lx-icon--soft t-amber">
          <Glyph d={I.shield} size={22} />
        </span>
        <span>
          <b className="lx-b18">{t("cp.login.title")}</b>
          {host ? <span className="lx-mono cp-card__host">{host}</span> : null}
        </span>
      </span>
      {eid ? (
        <div className="cp-tabs" role="tablist" aria-label={say("Нэвтрэх арга", "Way to sign in")}>
          <button
            type="button"
            role="tab"
            id="cp-tab-password"
            aria-controls="cp-panel"
            aria-selected={tab === "password"}
            onClick={() => setTab("password")}
          >
            {say("Нууц үг + TOTP", "Password + TOTP")}
          </button>
          <button
            type="button"
            role="tab"
            id="cp-tab-eid"
            aria-controls="cp-panel"
            aria-selected={tab === "eid"}
            onClick={() => setTab("eid")}
          >
            eID Mongolia
          </button>
        </div>
      ) : null}
      <div id="cp-panel" {...(eid ? { role: "tabpanel", "aria-labelledby": tab === "eid" ? "cp-tab-eid" : "cp-tab-password" } : {})}>
        {eid && tab === "eid" ? <div className="cp-card__eid">{eid}</div> : form}
      </div>
      <span className="cp-card__foot t-teal">
        <Glyph d={I.shield} size={14} width={2.4} />
        {say(
          "Энэ хаалга хэрэглэгчийн нэвтрэлтээс тусдаа · оролдлого бүр бүртгэгдэнэ",
          "This door is apart from the users' sign-in · every attempt is recorded",
        )}
      </span>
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
        className="w-[min(25rem,100%)]! flex-none! border border-[var(--lx-line)] shadow-[var(--lx-card-shadow)]!"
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
        className="h-auto! max-h-[95dvh]! w-[min(25rem,calc(100vw-2rem))]! max-w-none! overflow-y-auto border-0! bg-transparent! p-0! shadow-none!"
      >
        <DialogTitle className="sr-only">{t("cp.login.title")}</DialogTitle>
        <BrandAccent className="lx min-h-0! bg-transparent!">
          <OperatorCard eid={eid} form={form} className="w-full! flex-none!" />
        </BrandAccent>
      </DialogContent>
    </Dialog>
  );
}
