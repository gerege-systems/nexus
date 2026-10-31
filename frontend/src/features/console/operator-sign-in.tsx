"use client";

import { LogIn } from "lucide-react";
import { Button } from "@gerege-systems/ui";

import { openOperatorSignIn } from "@/features/console/operator-card";
import { useSay } from "@/shared/landing-kit";

/**
 * «Консолоор нэвтрэх» on a console app's own host (monitoring.*, reports.*,
 * backups.*): opens the console's sign-in widget as a popup on this page
 * (SignInPopup). The app has no sign-in of its own — the session is the
 * console's.
 */
export function OperatorSignIn() {
  const say = useSay();
  return (
    <Button size="lg" className="w-full" leadingIcon={<LogIn aria-hidden="true" />} onClick={openOperatorSignIn}>
      {say("Консолоор нэвтрэх", "Sign in with the console")}
    </Button>
  );
}
