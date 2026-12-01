"use client";

import { useId, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ShieldCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import { api } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";

const QRCodeSVG = dynamic(() => import("qrcode.react").then((m) => m.QRCodeSVG), { ssr: false });

type Step = { kind: "idle" } | { kind: "scan"; secret: string; uri: string } | { kind: "codes"; codes: string[] } | { kind: "disable" };

/**
 * «Хоёр шатлалт баталгаажуулалт» — нууц үгээр нэвтрэхэд authenticator-ийн код
 * нэмж асуух эсэх (backend/internal/workspace/profile/twofactor.go).
 *
 * Асаах: QR → эхний код → нөөц кодууд (зөвхөн нэг удаа харагдана).
 * Унтраах: одоогийн код эсвэл нөөц код — session дангаараа хангалтгүй.
 */
export function TwoFactorSection() {
  const { t } = useI18n();
  const id = useId();
  const [status, setStatus] = useState<{ enabled: boolean; recovery_codes_remaining: number } | null>(null);
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void api
      .twoFactorStatus()
      .then(setStatus)
      .catch(() => {});
  }, []);

  function fail(err: unknown) {
    const failure = err as { code?: string } | null;
    setError(failure?.code === "fresh_sign_in_required" ? t("profile.twofactor.fresh_sign_in_required") : describeError(err, t));
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  const start = () =>
    run(async () => {
      const res = await api.twoFactorSetup();
      setCode("");
      setStep({ kind: "scan", secret: res.secret, uri: res.otpauth_uri });
    });

  const confirm = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const res = await api.twoFactorConfirm(code.trim());
      setStatus({ enabled: true, recovery_codes_remaining: res.recovery_codes.length });
      setStep({ kind: "codes", codes: res.recovery_codes });
    });
  };

  const disable = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api.twoFactorDisable(code.trim());
      setStatus({ enabled: false, recovery_codes_remaining: 0 });
      setStep({ kind: "idle" });
    });
  };

  if (!status) return null;

  return (
    <>
      <div className="grid gap-3">
        <p className="text-sm text-muted">{t("profile.twofactor.lede")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-muted shrink-0" aria-hidden="true" />
          <Badge variant="subtle" tone={status.enabled ? "success" : undefined}>
            {status.enabled ? t("profile.twofactor.on") : t("profile.twofactor.off")}
          </Badge>
          {status.enabled && (
            <span className="text-sm text-muted">
              {t("profile.twofactor.remaining", { count: String(status.recovery_codes_remaining) })}
            </span>
          )}
          {step.kind === "idle" &&
            (status.enabled ? (
              <Button
                variant="outline"
                onClick={() => {
                  setCode("");
                  setStep({ kind: "disable" });
                }}
              >
                {t("profile.twofactor.disable")}
              </Button>
            ) : (
              <Button variant="outline" loading={busy} onClick={() => void start()}>
                {t("profile.twofactor.enable")}
              </Button>
            ))}
        </div>

        {error && (
          <Alert variant="danger" live>
            {error}
          </Alert>
        )}

        {step.kind === "scan" && (
          <form onSubmit={confirm} className="grid gap-3 max-w-sm">
            <p className="text-sm">{t("profile.twofactor.scan")}</p>
            <div className="bg-white p-3 rounded w-fit">
              <QRCodeSVG value={step.uri} size={160} />
            </div>
            <p className="text-sm text-muted">
              {t("profile.twofactor.manual")} <code className="break-all select-all">{step.secret}</code>
            </p>
            <Field>
              <FieldLabel htmlFor={`${id}-code`}>{t("auth.field.code")}</FieldLabel>
              <Input
                id={`${id}-code`}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" loading={busy}>
                {t("auth.action.verify")}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setStep({ kind: "idle" })}>
                {t("auth.action.back")}
              </Button>
            </div>
          </form>
        )}

        {step.kind === "codes" && (
          <div className="grid gap-3 max-w-sm">
            <h3 className="text-sm font-semibold">{t("profile.twofactor.recovery_title")}</h3>
            <Alert variant="warning">{t("profile.twofactor.recovery_note")}</Alert>
            <ul className="grid grid-cols-2 gap-1 font-mono text-sm select-all">
              {step.codes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <Button onClick={() => setStep({ kind: "idle" })}>{t("profile.twofactor.done")}</Button>
          </div>
        )}

        {step.kind === "disable" && (
          <form onSubmit={disable} className="grid gap-3 max-w-sm">
            <p className="text-sm">{t("profile.twofactor.disable_prompt")}</p>
            <Field>
              <FieldLabel htmlFor={`${id}-disable-code`}>{t("auth.field.code")}</FieldLabel>
              <Input
                id={`${id}-disable-code`}
                autoComplete="one-time-code"
                maxLength={24}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" variant="destructive" loading={busy}>
                {t("profile.twofactor.disable")}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setStep({ kind: "idle" })}>
                {t("auth.action.back")}
              </Button>
            </div>
          </form>
        )}
      </div>
    </>
  );
}
