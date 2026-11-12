"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A person's phone and email are proven by a code, right on their row of the details (they were rows
// of «Миний тохиргоо» of their own): the core's own code-checked rows, in a dialog.

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@gerege-systems/ui";
import { EmailRow } from "@/features/profile/email-row";
import { PhoneRow } from "@/features/profile/phone-row";
import { useI18n } from "@/shared/i18n";

export type Verifying = "person.phone" | "person.email" | "";

export function VerifyDialog({ which, onClose }: { which: Verifying; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Dialog open={which !== ""} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(which === "person.email" ? "profile.email.verify_title" : "profile.phone.title")}</DialogTitle>
        </DialogHeader>
        <p className="m-0 text-sm text-subtle">{t(which === "person.email" ? "profile.email.page_sub" : "profile.phone.page_sub")}</p>
        {which === "person.phone" ? <PhoneRow /> : null}
        {which === "person.email" ? <EmailRow onChange={() => undefined} /> : null}
      </DialogContent>
    </Dialog>
  );
}
