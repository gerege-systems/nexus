"use client";

import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";

import { openOperatorSignIn } from "@/portals/admin/console/operator-card";
import { EidButtonFace } from "@/shared/eid-button";
import { useSay } from "@/shared/landing-kit";

/**
 * «Консолоор нэвтрэх» on a console app's own host (monitoring.*, reports.*,
 * backups.*): opens the console's sign-in widget as a popup on this page
 * (SignInPopup). The app has no sign-in of its own — the session is the
 * console's. e-ID's button where the console signs operators in with e-ID.
 */
export function OperatorSignIn({ eid = false }: { eid?: boolean }) {
  const say = useSay();
  if (eid)
    return (
      <button type="button" className="eid-btn w-full justify-center" onClick={openOperatorSignIn}>
        <EidButtonFace label={say("Консолоор нэвтрэх", "Sign in with the console")} />
      </button>
    );
  return (
    <Button size="lg" className="w-full" leadingIcon={<LogIn aria-hidden="true" />} onClick={openOperatorSignIn}>
      {say("Консолоор нэвтрэх", "Sign in with the console")}
    </Button>
  );
}
