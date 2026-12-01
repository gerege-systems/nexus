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

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import { ApiError } from "@/shared/api/request";
import { redeemCode } from "@/features/auth/api";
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
  // Set by Save, not by typing: flagging the repeat field while somebody is still
  // halfway through typing it says "wrong" about a value they have not finished giving.
  const [mismatch, setMismatch] = useState(false);
  const repeat = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password !== again) {
      setFailure("");
      setMismatch(true);
      repeat.current?.focus();
      return;
    }
    setBusy(true);
    setFailure("");
    setMismatch(false);
    try {
      try {
        await redeemCode(email.trim(), code.trim(), password);
      } catch (err) {
        if (!(err instanceof ApiError)) throw err;
        const said = typeof err.body?.error === "string" ? err.body.error : "";
        setFailure(
          err.status === 400 && /code/i.test(said)
            ? t("auth.message.code_wrong")
            : err.status === 410
              ? t("auth.message.code_dead")
              : said || t("auth.message.password_failed"),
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

            {/* What the server refused. Live: it is written after Save, not on load. */}
            {failure && (
              <Alert variant="danger" live>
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
            {/* The mismatch is a fact about this field: the library's Input marks it
                invalid, points it at the words under it, and Save focuses it. */}
            <Input
              ref={repeat}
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
              error={mismatch ? t("auth.message.password_mismatch") : undefined}
              aria-describedby="password-length-hint"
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
