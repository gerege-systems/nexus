"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A person's phone and email are proven by a code, right on their row of the details (they were rows
// of «Миний тохиргоо» of their own): the core's own code-checked rows, in a dialog.

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@gerege-systems/ui";
import { keepTypedInput } from "@/shared/dialog";
import { EmailRow } from "@/portals/me/profile/email-row";
import { PhoneRow } from "@/portals/me/profile/phone-row";
import { useI18n } from "@/shared/i18n";
import { OrgEmail } from "./org-email";

export type Verifying = "person.phone" | "person.email" | "org.email" | "";

export function VerifyDialog({ which, current, onClose }: { which: Verifying; current: string; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Dialog open={which !== ""} onOpenChange={(next) => !next && onClose()}>
      <DialogContent {...keepTypedInput()}>
        <DialogHeader>
          <DialogTitle>{t(which === "person.phone" ? "profile.phone.title" : "profile.email.verify_title")}</DialogTitle>
        </DialogHeader>
        <p className="m-0 text-sm text-subtle">
          {t(
            which === "person.phone"
              ? "profile.phone.page_sub"
              : which === "org.email"
                ? "details.org_email.sub"
                : "profile.email.page_sub",
          )}
        </p>
        {which === "person.phone" ? <PhoneRow /> : null}
        {which === "person.email" ? <EmailRow onChange={() => undefined} /> : null}
        {which === "org.email" ? <OrgEmail current={current} onDone={onClose} /> : null}
      </DialogContent>
    </Dialog>
  );
}
