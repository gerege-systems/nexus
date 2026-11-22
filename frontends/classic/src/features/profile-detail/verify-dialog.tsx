"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A person's phone and email are proven by a code, right where the detail is shown (the panel beside the
// details): the core's own code-checked rows; an organisation's email by ./org-email.

import { EmailRow } from "@/portals/me/profile/email-row";
import { PhoneRow } from "@/portals/me/profile/phone-row";
import { useI18n } from "@/shared/i18n";
import { OrgEmail } from "./org-email";

export type Verifying = "person.phone" | "person.email" | "org.email";

export function VerifyBody({ which, current, onDone }: { which: Verifying; current: string; onDone: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-subtle">
        {t(
          which === "person.phone" ? "profile.phone.page_sub" : which === "org.email" ? "details.org_email.sub" : "profile.email.page_sub",
        )}
      </p>
      {which === "person.phone" ? <PhoneRow /> : null}
      {which === "person.email" ? <EmailRow onChange={onDone} /> : null}
      {which === "org.email" ? <OrgEmail current={current} onDone={onDone} /> : null}
    </div>
  );
}
