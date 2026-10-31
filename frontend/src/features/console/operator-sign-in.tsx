"use client";

import { LogIn } from "lucide-react";
import { Button } from "@gerege-systems/ui";

import { useSay } from "@/shared/landing-kit";

/**
 * The way in on a console app's own host (monitoring.*, reports.*, backups.*):
 * one button to the console's sign-in, which sends the operator back here
 * (app/cp/return-to-app.tsx). The app has no form of its own — the session is
 * the console's either way, and one door means one place a password is typed.
 *
 * `account` is the console's "My account" address (console-app.ts); its origin
 * is the console's.
 */
export function OperatorSignIn({ account }: { account: string }) {
  const say = useSay();
  function go() {
    const origin = new URL(account, window.location.href).origin;
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- the console's host, another origin
    window.location.assign(`${origin}/cp?next=${encodeURIComponent(window.location.href)}`);
  }
  return (
    <div className="flex flex-col gap-3">
      <Button size="lg" className="w-full" leadingIcon={<LogIn aria-hidden="true" />} onClick={go}>
        {say("Консолоор нэвтрэх", "Sign in with the console")}
      </Button>
      <p className="m-0 text-center text-sm text-muted">
        {say(
          "Нэг операторын данс: консол дээр нэвтэрч, энд буцаж ирнэ.",
          "One operator account: sign in at the console and come back here.",
        )}
      </p>
    </div>
  );
}
