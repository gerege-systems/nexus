"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useId, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Lock, Mail } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import EIDWidget from "@/features/auth/eid-widget";
import CodeBoxes from "@/portals/admin/console/code-boxes";
import ConsoleLanding from "@/portals/admin/console/console-landing";
import { OperatorMockLogin } from "@/portals/admin/console/operator-mock-login";
import { PasswordNote } from "@/portals/admin/console/password-note";
import { CardDoor } from "@/portals/admin/console/operator-card";
import { consoleAPI, cp, type Operator } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { ApiError } from "@/shared/api/request";
import { useI18n } from "@/shared/i18n";

/**
 * The operator's way in: password, TOTP and — where the server has it — e-ID,
 * in the operator's sign-in widget (OperatorCard) inside a door. The console's
 * door is ConsoleLanding. The console apps on hosts of their own (monitoring,
 * reports, backups) draw the same widget as a popup over their own front page
 * (app-frame.tsx). A visitor sent here with `?next=` meets the widget alone
 * (CardDoor) and is sent back once signed in (app/cp/return-to-app.tsx).
 */
export function ConsoleSignIn({
  onSignedIn,
  Landing,
  withEID = true,
  eidNext,
}: {
  onSignedIn: (operator: Operator) => void;
  Landing?: React.ComponentType<{ eid: React.ReactNode; form: React.ReactNode }>;
  withEID?: boolean;
  /** Where e-ID's same-device return lands on the console's host; this page by default. */
  eidNext?: string;
}) {
  const { t, locale } = useI18n();
  const id = useId();
  const pathname = usePathname();
  // Kept whole: `?next=` is where a console app sent the operator from (app/cp/return-to-app.tsx).
  const search = useSearchParams().toString();
  // Sent here by a console app (`?next=`): the sign-in widget alone, not the console's front page.
  const Door = Landing ?? (new URLSearchParams(search).has("next") ? CardDoor : ConsoleLanding);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  // Offered only where the server has e-ID: off until asked, and a failed ask
  // leaves the door out rather than drawing one that answers 404.
  const [eidEnabled, setEIDEnabled] = useState(false);
  // The mock e-ID rail outside production (the API says so): a one-click dev sign-in.
  const [mock, setMock] = useState(false);
  // The console answers 404 to every address outside its allowlist
  // (CONTROL_PLANE_ALLOWED_CIDRS, operator.HostGate), and /session/eid always
  // exists: a 404 there means this network is not let in. Nothing on this card
  // could work from here — the password is refused the same way — so the card
  // says so instead of drawing a form that cannot succeed.
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!withEID) return;
    cp.eidAvailable()
      .then((a) => {
        setEIDEnabled(a.enabled);
        setMock(a.mock === true);
      })
      .catch((error) => {
        setEIDEnabled(false);
        setClosed(error instanceof ApiError && error.status === 404);
      });
  }, [withEID]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      const result = await cp.signIn(email, password, code);
      onSignedIn(result.operator);
    } catch (error) {
      // A refusal says one thing. Which of the three was wrong is
      // deliberately not said — the API does not distinguish them either.
      // What the platform can explain better (a rate limit, a server that is
      // down) is said in the reader's language instead.
      setFailure(describeError(error, t, t("cp.login.failed")));
      setCode("");
    } finally {
      setBusy(false);
    }
  }

  const form = closed ? (
    <Alert variant="warning" live>
      {t("cp.login.closed_network")}
    </Alert>
  ) : (
    // Two columns on the card's wide body, 40/60 as the e-ID tab's: what this way in
    // asks on the left, its three fields and the buttons on the right. One on a phone.
    <form onSubmit={submit} className="grid gap-x-5 gap-y-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      {/* The note, and under it the dev sign-in in the room the note leaves (after the form on a phone). */}
      <div className="flex flex-col gap-3 max-sm:order-last">
        <div className="flex-1 max-sm:hidden">
          <PasswordNote />
        </div>
        {mock && <OperatorMockLogin onSignedIn={onSignedIn} />}
      </div>
      <div className="flex flex-col gap-4">
        {failure && (
          <Alert variant="danger" live>
            {failure}
          </Alert>
        )}
        <Field>
          <FieldLabel htmlFor={`${id}-email`}>{t("cp.field.email")}</FieldLabel>
          <Input
            id={`${id}-email`}
            type="email"
            prefix={<Mail aria-hidden="true" />}
            placeholder="operator@gerege.mn"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-password`}>{t("cp.field.password")}</FieldLabel>
          <Input
            id={`${id}-password`}
            type="password"
            prefix={<Lock aria-hidden="true" />}
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        <CodeBoxes
          label={t("cp.field.code")}
          meta={locale === "mn" ? "6 орон" : "6 digits"}
          digitLabel={(n) => (locale === "mn" ? `${n}-р орон` : `Digit ${n}`)}
          hint={locale === "mn" ? "Authenticator апп дээрх одоогийн код" : "The current code in your authenticator app"}
          value={code}
          onChange={setCode}
        />
        <Button type="submit" size="lg" loading={busy} className="mt-1 w-full">
          {t("cp.action.sign_in")}
        </Button>
      </div>
    </form>
  );

  // The front door is src/portals/admin/console/console-landing.tsx; this keeps the way in.
  // e-ID is the same widget as the public sign-in (public/eid-login.js),
  // pointed at the console's own routes and drawn inline in the card's e-ID
  // tab: the QR is there as soon as the tab is. QR only — an operator has no
  // registration-number door. The password with its authenticator code is the
  // card's other tab, and the whole card where the server has no e-ID.
  return (
    <Door
      eid={
        eidEnabled ? (
          <EIDWidget
            api={consoleAPI()}
            // Drawn in the card's e-ID tab itself, the QR at once: no button, no dialog.
            options={{
              startPath: "/session/eid/start",
              pollPath: "/session/eid",
              qrPath: "/session/eid/qr",
              mockApprovePath: "/session/eid/mock-approve",
              mePath: "/me",
              registration: false,
              inline: true,
            }}
            kind="cp-signin"
            next={eidNext ?? (search ? `${pathname}?${search}` : pathname)}
            onSuccess={(result) => {
              if (result.operator) onSignedIn(result.operator as Operator);
              else window.location.reload();
            }}
          />
        ) : null
      }
      form={form}
    />
  );
}
