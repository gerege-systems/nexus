"use client";

/**
 * The first screen a deployment ever shows, in the operator console where the
 * sign-in form would be (Console). It sets up the console and nothing else —
 * system check, the console's first operator, its authenticator — and ends at
 * the console's sign-in, where e-ID, the sign-in methods, the developer organisation's admin
 * and opening the site are done (backend/internal/console/setup).
 *
 * It asks first for the setup token the server printed once in its start-up
 * log: every step sends it, and the steps answer only while the deployment has
 * no operator and no organisation. Nothing is written until the last step,
 * which creates the account already confirmed.
 */

import { useId, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Stepper } from "@/components/ui/stepper";

import { SignInFrame, SignInHeading } from "@/features/auth/sign-in-frame";
import { cp, type SetupCheck } from "@/portals/admin/console/api";
import { errorStatus } from "@/shared/api/error";
import "@/shared/i18n/apps/setup";
import { useI18n } from "@/shared/i18n";
import { MIN_SETUP_PASSWORD } from "@/shared/setup";

const QRCodeSVG = dynamic(() => import("qrcode.react").then((m) => m.QRCodeSVG), { ssr: false });

type Step = 1 | 2 | 3;

type FieldName = "token" | "name" | "email" | "password" | "again" | "code";

const STEP_TITLES = ["setup.view.step_check", "setup.view.step_account", "setup.view.step_totp"] as const;

const CHECK_ICON = {
  ok: <CircleCheck className="size-5 shrink-0 text-success" aria-hidden="true" />,
  warning: <CircleAlert className="size-5 shrink-0 text-warning" aria-hidden="true" />,
  blocking: <CircleX className="size-5 shrink-0 text-danger" aria-hidden="true" />,
} as const;

export default function SetupWizard({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();

  const [done, setDone] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // What is wrong with one field is that field's own error: its Field marks the
  // input invalid and points it at the words under it, and the field
  // is focused so they are read where they apply. What the server refuses is
  // the wizard's (the alert above the step).
  const [wrong, setWrong] = useState<{ field: FieldName; text: string } | null>(null);
  const wrongAt = (field: FieldName) => (wrong?.field === field ? wrong.text : undefined);
  const id = useId();
  const inputs = useRef<Partial<Record<FieldName, HTMLInputElement | null>>>({});

  const refuse = (field: FieldName, text: string) => {
    setWrong({ field, text });
    inputs.current[field]?.focus();
  };

  // 1 · Setup token, then the system check
  const [token, setToken] = useState("");
  const [checks, setChecks] = useState<SetupCheck[] | undefined>();
  const [checksReady, setChecksReady] = useState(false);

  // 2 · Console account
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");

  // 3 · Authenticator
  const [enrolment, setEnrolment] = useState<{ secret: string; uri: string; email: string } | undefined>();
  const [code, setCode] = useState("");

  // 404 from any step: somebody else finished setting this deployment up, so
  // the console's sign-in is what is left. 403: the setup token is not right
  // (or the server restarted and printed a new one), so back to its field.
  function fail(err: unknown) {
    const status = errorStatus(err);
    if (status === 404) {
      onDone();
    } else if (status === 403) {
      setStep(1);
      setChecks(undefined);
      setChecksReady(false);
      setWrong({ field: "token", text: t("setup.message.token_wrong") });
    } else {
      setError(String((err as Error)?.message ?? err));
    }
  }

  async function runChecks() {
    setError("");
    if (!token.trim()) {
      refuse("token", t("setup.message.token_required"));
      return;
    }
    setWrong(null);
    setBusy(true);
    try {
      const res = await cp.setupChecks(token.trim());
      setChecks(res.checks);
      setChecksReady(res.ready);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  function accountProblem(): { field: FieldName; text: string } | null {
    if (!name.trim()) return { field: "name", text: t("setup.message.name_required") };
    if (!/^[^\s@]+@[^\s@]+$/.test(email.trim())) return { field: "email", text: t("setup.message.email_invalid") };
    if (password.length < MIN_SETUP_PASSWORD) return { field: "password", text: t("setup.message.password_rule") };
    if (password !== again) return { field: "again", text: t("setup.message.password_mismatch") };
    return null;
  }

  async function next() {
    setError("");
    if (step === 2) {
      const problem = accountProblem();
      if (problem) {
        refuse(problem.field, problem.text);
        return;
      }
      setWrong(null);
      // The secret is named after the address, so a changed address gets a
      // fresh one; going back and forth otherwise keeps what was scanned.
      if (enrolment?.email !== email.trim()) {
        setBusy(true);
        try {
          setEnrolment({ ...(await cp.setupEnrol(token.trim(), email.trim())), email: email.trim() });
          setCode("");
        } catch (err) {
          fail(err);
          return;
        } finally {
          setBusy(false);
        }
      }
    }
    setStep((s) => Math.min(3, s + 1) as Step);
  }

  async function finish() {
    if (!enrolment) return;
    if (!/^\d{6}$/.test(code.trim())) {
      setError("");
      refuse("code", t("setup.message.code_invalid"));
      return;
    }
    setBusy(true);
    setError("");
    setWrong(null);
    try {
      await cp.setupComplete(token.trim(), {
        name: name.trim(),
        email: email.trim(),
        password,
        confirm_password: again,
        secret: enrolment.secret,
        code: code.trim(),
      });
      setDone(true);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <SignInFrame linkHome={false}>
        <SignInHeading title={t("setup.view.title")} />
        <Alert variant="success" live>
          {t("setup.message.done")}
        </Alert>
        <Button size="xl" className="w-full" onClick={onDone}>
          {t("setup.action.console")}
        </Button>
      </SignInFrame>
    );
  }

  return (
    <SignInFrame linkHome={false} wide>
      <SignInHeading title={t("setup.view.title")} lede={t("setup.view.subtitle")} />

      <Stepper
        aria-label={t("setup.view.steps")}
        current={step - 1}
        stateLabels={{
          complete: t("setup.state.step_complete"),
          current: t("setup.state.step_current"),
          upcoming: t("setup.state.step_upcoming"),
        }}
        steps={STEP_TITLES.map((key) => ({ title: t(key) }))}
      />

      {/* The stepper truncates its titles on a card this narrow, so the step
          being done is named in full here. */}
      <h2 className="m-0 text-lg font-semibold">
        <span className="font-normal text-muted">{t("setup.view.step_of", { n: String(step) })} · </span>
        {t(STEP_TITLES[step - 1])}
      </h2>

      {error && (
        <Alert variant="danger" live>
          {error}
        </Alert>
      )}

      {step === 1 && (
        <section className="flex flex-col gap-4">
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void runChecks();
            }}
            id="setup-token"
          >
            <p className="m-0 text-sm text-muted">{t("setup.token.lede")}</p>
            <Field data-invalid={wrongAt("token") ? true : undefined}>
              <FieldLabel htmlFor={`${id}-token`}>{t("setup.field.token")}</FieldLabel>
              <Input
                id={`${id}-token`}
                aria-invalid={wrongAt("token") ? true : undefined}
                aria-describedby={wrongAt("token") ? `${id}-token-error` : undefined}
                ref={(node) => {
                  inputs.current.token = node;
                }}
                value={token}
                required
                autoFocus
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => {
                  setToken(e.target.value);
                  setWrong(null);
                }}
              />
              <FieldError id={`${id}-token-error`}>{wrongAt("token")}</FieldError>
            </Field>
          </form>
          <p className="m-0 text-sm text-muted">{t("setup.check.lede")}</p>
          {busy && !checks && <Skeleton className="h-48 w-full" />}
          {checks && (
            <ul className="m-0 flex list-none flex-col divide-y divide-line rounded-xl border border-line p-0">
              {checks.map((check) => (
                <li key={check.id} className="flex items-start gap-3 px-4 py-3">
                  {CHECK_ICON[check.status] ?? CHECK_ICON.warning}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="font-semibold">{t(`setup.check.${check.id}` as never)}</span>
                      <span className="text-sm text-muted">{t(`setup.check.${check.status}` as never)}</span>
                    </div>
                    {check.detail && <p className="m-0 break-words text-sm text-muted">{check.detail}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {checks && !checksReady && <Alert variant="warning">{t("setup.check.blocked")}</Alert>}
        </section>
      )}

      {step === 2 && (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void next();
          }}
          id="setup-account"
        >
          <p className="m-0 text-sm text-muted">{t("setup.account.lede")}</p>
          <Field data-invalid={wrongAt("name") ? true : undefined}>
            <FieldLabel htmlFor={`${id}-name`}>{t("setup.field.name")}</FieldLabel>
            <Input
              id={`${id}-name`}
              aria-invalid={wrongAt("name") ? true : undefined}
              aria-describedby={wrongAt("name") ? `${id}-name-error` : undefined}
              ref={(node) => {
                inputs.current.name = node;
              }}
              value={name}
              required
              autoFocus
              maxLength={200}
              autoComplete="name"
              onChange={(e) => {
                setName(e.target.value);
                setWrong(null);
              }}
            />
            <FieldError id={`${id}-name-error`}>{wrongAt("name")}</FieldError>
          </Field>
          <Field data-invalid={wrongAt("email") ? true : undefined}>
            <FieldLabel htmlFor={`${id}-email`}>{t("setup.field.email")}</FieldLabel>
            <Input
              id={`${id}-email`}
              aria-invalid={wrongAt("email") ? true : undefined}
              aria-describedby={wrongAt("email") ? `${id}-email-error` : undefined}
              ref={(node) => {
                inputs.current.email = node;
              }}
              type="email"
              value={email}
              required
              autoComplete="email"
              onChange={(e) => {
                setEmail(e.target.value);
                setWrong(null);
              }}
            />
            <FieldError id={`${id}-email-error`}>{wrongAt("email")}</FieldError>
          </Field>
          <Field data-invalid={wrongAt("password") ? true : undefined}>
            <FieldLabel htmlFor={`${id}-password`}>{t("auth.field.password")}</FieldLabel>
            <Input
              id={`${id}-password`}
              aria-invalid={wrongAt("password") ? true : undefined}
              aria-describedby={wrongAt("password") ? `${id}-password-error` : `${id}-password-desc`}
              ref={(node) => {
                inputs.current.password = node;
              }}
              type="password"
              value={password}
              required
              autoComplete="new-password"
              minLength={MIN_SETUP_PASSWORD}
              onChange={(e) => {
                setPassword(e.target.value);
                setWrong(null);
              }}
            />
            <FieldDescription id={`${id}-password-desc`}>{t("setup.message.password_rule")}</FieldDescription>
            <FieldError id={`${id}-password-error`}>{wrongAt("password")}</FieldError>
          </Field>
          <Field data-invalid={wrongAt("again") ? true : undefined}>
            <FieldLabel htmlFor={`${id}-again`}>{t("setup.field.password_again")}</FieldLabel>
            <Input
              id={`${id}-again`}
              aria-invalid={wrongAt("again") ? true : undefined}
              aria-describedby={wrongAt("again") ? `${id}-again-error` : undefined}
              ref={(node) => {
                inputs.current.again = node;
              }}
              type="password"
              value={again}
              required
              autoComplete="new-password"
              onChange={(e) => {
                setAgain(e.target.value);
                setWrong(null);
              }}
            />
            <FieldError id={`${id}-again-error`}>{wrongAt("again")}</FieldError>
          </Field>
        </form>
      )}

      {step === 3 && enrolment && (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void finish();
          }}
          id="setup-totp"
        >
          <p className="m-0 text-sm text-muted">{t("setup.totp.lede")}</p>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="w-fit shrink-0 rounded-lg bg-white p-3">
              <QRCodeSVG value={enrolment.uri} size={168} />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              <p className="m-0 text-sm text-muted">
                {t("setup.totp.manual")} <code className="break-all select-all">{enrolment.secret}</code>
              </p>
              <Field data-invalid={wrongAt("code") ? true : undefined}>
                <FieldLabel htmlFor={`${id}-code`}>{t("setup.field.code")}</FieldLabel>
                <Input
                  id={`${id}-code`}
                  aria-invalid={wrongAt("code") ? true : undefined}
                  aria-describedby={wrongAt("code") ? `${id}-code-error` : undefined}
                  ref={(node) => {
                    inputs.current.code = node;
                  }}
                  value={code}
                  required
                  autoFocus
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setWrong(null);
                  }}
                />
                <FieldError id={`${id}-code-error`}>{wrongAt("code")}</FieldError>
              </Field>
            </div>
          </div>
        </form>
      )}

      <div className="flex items-center justify-between gap-3">
        {step > 1 ? (
          <Button
            variant="ghost"
            onClick={() => {
              setError("");
              setWrong(null);
              setStep((s) => (s - 1) as Step);
            }}
            disabled={busy}
          >
            {t("setup.action.back")}
          </Button>
        ) : (
          <Button variant="outline" type="submit" form="setup-token" loading={busy}>
            {t(checks ? "setup.action.recheck" : "setup.action.check")}
          </Button>
        )}
        {step === 1 && (
          <Button size="lg" onClick={() => void next()} disabled={!checksReady || busy}>
            {t("setup.action.next")}
          </Button>
        )}
        {step === 2 && (
          <Button size="lg" type="submit" form="setup-account" loading={busy}>
            {t("setup.action.next")}
          </Button>
        )}
        {step === 3 && (
          <Button size="lg" type="submit" form="setup-totp" loading={busy}>
            {t("setup.action.finish")}
          </Button>
        )}
      </div>
    </SignInFrame>
  );
}
