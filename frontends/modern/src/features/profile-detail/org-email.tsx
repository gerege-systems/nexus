"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The organisation's email, proven by a code before it is kept: the platform's verification
// service mails a code to the address (/verify/send, purpose org_email), the administrator types
// it back (/verify/check), and only then is the address written to the record — the server
// refuses one it has not seen proven (backend profile/organisation.go, email_unverified).

import { useId, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { request } from "@/shared/api/request";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";

export function OrgEmail({ current, onDone }: { current: string; onDone: () => void }) {
  const { t } = useI18n();
  const id = useId();
  const [email, setEmail] = useState(current);
  const [sent, setSent] = useState<{ id: string; to: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const run = async (step: () => Promise<void>) => {
    setBusy(true);
    setFailure("");
    try {
      await step();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  const send = () =>
    run(async () => {
      const to = email.trim().toLowerCase();
      const v = await request<{ id: string }>("/verify/send", {
        method: "POST",
        body: JSON.stringify({ email: to, purpose: "org_email" }),
      });
      setSent({ id: v.id, to });
      setCode("");
    });

  const confirm = () =>
    run(async () => {
      await request("/verify/check", { method: "POST", body: JSON.stringify({ id: sent!.id, code: code.trim() }) });
      await request("/tenant/profile", { method: "PUT", body: JSON.stringify({ email: sent!.to }) });
      onDone();
    });

  return (
    <div className="flex flex-col gap-3">
      {failure ? <Alert variant="danger">{failure}</Alert> : null}
      {sent ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void confirm();
          }}
        >
          <p className="m-0 text-sm text-subtle">{t("details.org_email.sent", { email: sent.to })}</p>
          <Field>
            <FieldLabel htmlFor={`${id}-code`}>{t("details.org_email.code")}</FieldLabel>
            <Input
              id={`${id}-code`}
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              maxLength={12}
              onChange={(e) => setCode(e.target.value)}
              autoFocus
            />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" loading={busy} disabled={code.trim().length < 4}>
              {t("details.action.verify")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setSent(null)}>
              {t("details.org_email.other")}
            </Button>
          </div>
        </form>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <Field>
            <FieldLabel htmlFor={`${id}-email`}>{t("details.org_email.address")}</FieldLabel>
            <Input id={`${id}-email`} type="email" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} autoFocus />
          </Field>
          <Button type="submit" loading={busy} disabled={!/^\S+@\S+\.\S+$/.test(email.trim())}>
            {t("details.org_email.send")}
          </Button>
        </form>
      )}
    </div>
  );
}
