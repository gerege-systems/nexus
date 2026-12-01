"use client";

import { useEffect, useState, type ReactNode } from "react";

import { consoleAPI } from "@/portals/admin/console/api";
import { BrandAccent } from "@/shared/brand-accent";
import { useSay } from "@/shared/landing-kit";
import { SignInCard, SignInCardDialog } from "@/shared/sign-in-card";
import { useI18n } from "@/shared/i18n";

/**
 * The operator's sign-in widget: the shared sign-in card (src/shared/sign-in-card.tsx)
 * in the console's words. ConsoleSignIn fills it — the password form with its
 * TOTP code, and the e-ID widget where the console has e-ID — on the console's
 * front page (ConsoleLanding) and alone (CardDoor) for a console app that sent
 * the operator here. Its head carries the console's host, where signing in
 * really happens.
 */
function useOperatorWords() {
  const say = useSay();
  const { t } = useI18n();
  let host = "";
  try {
    host = typeof window === "undefined" ? "" : new URL(consoleAPI(), window.location.href).host;
  } catch {
    host = "";
  }
  return {
    kicker: say("Операторын консол", "Operator console"),
    title: t("cp.login.title"),
    host,
    passwordLabel: say("Нууц үг + TOTP", "Password + TOTP"),
    note: say(
      "Хэрэглэгчийн нэвтрэлтээс тусдаа хаалга · оролдлого бүр аудитын мөрд",
      "A door apart from the users' sign-in · every attempt in the audit trail",
    ),
  };
}

export function OperatorCard({ eid, form, className }: { eid: ReactNode; form: ReactNode; className?: string }) {
  return <SignInCard eid={eid} form={form} className={className} {...useOperatorWords()} />;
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
  const words = useOperatorWords();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN, show);
    return () => window.removeEventListener(OPEN, show);
  }, []);
  return <SignInCardDialog open={open} onOpenChange={setOpen} name={t("cp.login.title")} eid={eid} form={form} {...words} />;
}
