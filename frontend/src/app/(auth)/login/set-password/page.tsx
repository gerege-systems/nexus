"use client";

/**
 * Choosing a password from an invitation or a reset.
 *
 * The operator console asks the verification service to mail the person a
 * six-digit code; this page is where it is spent, with the address it was
 * mailed to and the password they choose. The mail is the service's own and
 * carries no link here, so the console shows this address to pass on and the
 * sign-in page links to it. A public route by necessity — somebody who cannot
 * sign in is by definition not signed in — and everything that makes it safe
 * is on the server: the code is checked by the service, each grant takes a few
 * tries only, and the sign-in budget sits in front of the route.
 */

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound } from "lucide-react";
import { Alert, Button, Card, Input } from "@gerege-systems/ui";

import { apiBase } from "@/shared/api/base";
import { takeCode } from "@/features/auth/redeem-code";
import { useI18n } from "@/shared/i18n";

export default function SetPasswordPage() {
  // useSearchParams needs a Suspense boundary in the app router; without it
  // the build refuses to prerender the route.
  return (
    <Suspense fallback={null}>
      <SetPassword />
    </Suspense>
  );
}

const MIN_LENGTH = 10;

function SetPassword() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [code, setCode] = useState("");
  // A code typed into the sign-in page's code box (src/features/auth/redeem-code).
  useEffect(() => {
    const handed = takeCode();
    if (handed) setCode(handed);
  }, []);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [failure, setFailure] = useState("");
  // Set by Save, not by typing: flagging the repeat field while somebody is
  // still halfway through typing it says "wrong" about a value they have not
  // finished giving.
  const [mismatch, setMismatch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password !== again) {
      setFailure(t("auth.message.password_mismatch"));
      setMismatch(true);
      return;
    }
    setBusy(true);
    setFailure("");
    setMismatch(false);
    try {
      const response = await fetch(`${apiBase()}/auth/credential/redeem-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: code.trim(), password }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setFailure(
          response.status === 400 && /code/i.test(body.error ?? "")
            ? t("auth.message.code_wrong")
            : response.status === 410
              ? t("auth.message.code_dead")
              : body.error || t("auth.message.password_failed"),
        );
        return;
      }
      setDone(true);
      // Straight to the sign-in screen: the password they have just chosen is
      // the one they are about to use, and every session the account had was
      // ended by the server a moment ago.
      setTimeout(() => router.push("/login"), 1500);
    } catch {
      setFailure(t("auth.message.password_failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh grid place-items-center bg-surface-2 px-4">
      <Card padding="lg" className="w-full max-w-sm space-y-4">
        <div className="flex items-center gap-2 text-foreground">
          <KeyRound className="w-5 h-5 text-accent" />
          <h1 className="text-lg font-semibold">{t("auth.view.set_password_code")}</h1>
        </div>

        {done ? (
          <Alert variant="success" live>
            {t("auth.message.password_saved")}
          </Alert>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <p className="text-sm text-muted">{t("auth.hint.set_password_code")}</p>

            {/* role="alert" because the message is written after the page has
                loaded, in response to Save. */}
            {failure && (
              <Alert id="password-failure" variant="danger" live>
                {failure}
              </Alert>
            )}

            <Input
              type="email"
              label={t("auth.field.email")}
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <Input
              label={t("auth.field.mailed_code")}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={8}
              required
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
              className="[&_input]:font-mono [&_input]:tracking-[0.4em]"
            />
            <Input
              type="password"
              label={t("auth.field.new_password")}
              autoComplete="new-password"
              required
              minLength={MIN_LENGTH}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setMismatch(false);
              }}
              aria-describedby="password-length-hint"
            />
            {/* The mismatch is a fact about this field, so it is this field
                that carries the invalid state and points at the message. */}
            <Input
              type="password"
              label={t("auth.field.repeat_password")}
              autoComplete="new-password"
              required
              minLength={MIN_LENGTH}
              value={again}
              onChange={(event) => {
                setAgain(event.target.value);
                setMismatch(false);
              }}
              aria-invalid={mismatch || undefined}
              aria-describedby={mismatch ? "password-failure password-length-hint" : "password-length-hint"}
            />
            <p id="password-length-hint" className="text-xs text-muted">
              {t("auth.hint.password_length")}
            </p>

            <Button type="submit" loading={busy} className="w-full">
              {t("auth.action.save_password")}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
