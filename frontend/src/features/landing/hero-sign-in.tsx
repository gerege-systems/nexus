"use client";

/**
 * The hero's sign-in card for a visitor: the username and password (when the
 * console has that way in on), and the eID button under it — the eID login
 * widget, the same as on /login. An account with a second factor finishes on
 * /login, which carries that step.
 *
 * `bare` draws the same form without its card and heading, for a dialog that
 * already has both (the landing hero opens it from its call to action).
 */

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, UserRound } from "lucide-react";
import { Alert, Button, Card, Input } from "@gerege-systems/ui";
import EIDWidget from "@/features/auth/eid-widget";
import { api } from "@/shell/api";
import { resetAccess } from "@/shell/access";
import { describeError, errorStatus } from "@/shared/api/error";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import { PASSWORD_MAX_LENGTH } from "@/features/profile/password-dialog";

export default function HeroSignIn({ usernameLogin, bare = false }: { usernameLogin: boolean; bare?: boolean }) {
  const { t } = useI18n();
  const NEXT = useBrand().homeUrl || "/account/dashboard";
  const router = useRouter();
  const [login, setLogin] = useState(""),
    [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const res = await api.login(login.trim(), password);
      if (res.second_factor_required) {
        router.push(`/login?next=${encodeURIComponent(NEXT)}`);
        return;
      }
      resetAccess();
      router.push(NEXT);
    } catch (err) {
      setBusy(false);
      setError(errorStatus(err) === 401 ? t("auth.message.error_password") : describeError(err, t, t("auth.message.error_password")));
    }
  }

  const body = (
    <>
      {error && (
        <Alert variant="danger" live>
          {error}
        </Alert>
      )}
      {usernameLogin && (
        <form className="grid gap-3 text-start" onSubmit={submit}>
          <Input
            type="text"
            label={t("auth.field.login")}
            prefix={<UserRound aria-hidden="true" />}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="username"
            maxLength={320}
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            required
          />
          <Input
            type="password"
            label={t("auth.field.password")}
            prefix={<Lock aria-hidden="true" />}
            autoComplete="current-password"
            maxLength={PASSWORD_MAX_LENGTH}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button type="submit" size="lg" loading={busy} className="w-full">
            {t("auth.action.sign_in_password")}
          </Button>
          <Link href="/login/set-password" className="text-center text-sm text-accent hover:underline">
            {t("auth.action.have_code")}
          </Link>
        </form>
      )}
      {usernameLogin && (
        <div className="flex items-center gap-2 text-xs text-muted before:flex-1 before:border-t before:border-line after:flex-1 after:border-t after:border-line">
          {t("auth.signin.or")}
        </div>
      )}
      <EIDWidget next={NEXT} />
    </>
  );
  if (bare) return <div className="signin-card flex w-full flex-col gap-4">{body}</div>;
  return (
    <Card padding="none" className="signin-card flex w-full flex-col gap-4 p-6">
      <h2 className="m-0 text-lg font-semibold text-foreground">{t("auth.signin.title")}</h2>
      {body}
    </Card>
  );
}
