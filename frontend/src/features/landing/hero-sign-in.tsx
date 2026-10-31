"use client";

/**
 * A visitor's sign-in widget on the public sites (the home page, the developer
 * site): the shared sign-in card (src/shared/sign-in-card.tsx) — the one the
 * operator's console draws — as a popup, in the users' words. eID Mongolia's
 * widget is drawn inline in its tab, the QR at once; the username and password
 * are the other tab when the console has that way in on. An account with a
 * second factor finishes on /login, which carries that step.
 */

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, UserRound } from "lucide-react";
import { Alert, Button, Input } from "@gerege-systems/ui";
import EIDWidget from "@/features/auth/eid-widget";
import { api } from "@/shell/api";
import { resetAccess } from "@/shell/access";
import { describeError, errorStatus } from "@/shared/api/error";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import { useSay } from "@/shared/landing-kit";
import { SignInCardDialog } from "@/shared/sign-in-card";
import { PASSWORD_MAX_LENGTH } from "@/features/profile/password-dialog";

export default function UserSignIn({
  open,
  onOpenChange,
  usernameLogin,
  next,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  usernameLogin: boolean;
  /** Where a completed sign-in goes; the deployment's home by default. */
  next?: string;
}) {
  const { t } = useI18n();
  const say = useSay();
  const brand = useBrand();
  const NEXT = next || brand.homeUrl || "/account/requests";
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

  const form = usernameLogin ? (
    <form className="grid gap-3 text-start" onSubmit={submit}>
      {error && (
        <Alert variant="danger" live>
          {error}
        </Alert>
      )}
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
  ) : null;

  return (
    <SignInCardDialog
      open={open}
      onOpenChange={onOpenChange}
      name={t("auth.signin.title")}
      first="eid"
      kicker={brand.name}
      title={t("auth.signin.title")}
      host={typeof window === "undefined" ? "" : window.location.host}
      passwordLabel={say("Нууц үг", "Password")}
      note={say("Нэг удаа нэвтэрч, бүх системд хүрнэ", "Sign in once, reach every system")}
      // Inline: the QR is there as soon as the tab is — no second dialog.
      eid={<EIDWidget next={NEXT} options={{ inline: true }} />}
      form={form}
    />
  );
}
