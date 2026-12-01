"use client";

// The username sign-in: the login and password, then — when the account has a second factor — its code.

import { useId } from "react";
import { Lock, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/shared/i18n";
import { PASSWORD_MAX_LENGTH } from "@/portals/me/profile/password-dialog";

// The login field takes a username (at most 32, migration 00122) or an e-mail
// address — registry.users.email is varchar(320) — so the e-mail bounds it.
const LOGIN_MAX = 320;

type Text = [string, (value: string) => void];

export function PasswordForm({
  challenge,
  busy,
  code: [code, setCode],
  login: [login, setLogin],
  password: [password, setPassword],
  onPassword,
  onSecondFactor,
  onBack,
}: {
  challenge: boolean;
  busy: boolean;
  code: Text;
  login: Text;
  password: Text;
  onPassword: (event: React.FormEvent) => void;
  onSecondFactor: (event: React.FormEvent) => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const id = useId();
  return challenge ? (
    <form className="grid gap-3 text-start" onSubmit={onSecondFactor}>
      <p className="text-sm text-muted">{t("auth.hint.second_factor")}</p>
      <Field>
        <FieldLabel htmlFor={`${id}-code`}>{t("auth.field.code")}</FieldLabel>
        <Input
          id={`${id}-code`}
          type="text"
          prefix={<Lock aria-hidden="true" />}
          inputMode="text"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="one-time-code"
          maxLength={24}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoFocus
          required
        />
      </Field>
      <Button type="submit" size="lg" loading={busy} className="w-full">
        {t("auth.action.verify")}
      </Button>
      <Button type="button" variant="ghost" onClick={onBack}>
        {t("auth.action.back")}
      </Button>
    </form>
  ) : (
    <form className="grid gap-3 text-start" onSubmit={onPassword}>
      <Field>
        <FieldLabel htmlFor={`${id}-login`}>{t("auth.field.login")}</FieldLabel>
        <Input
          id={`${id}-login`}
          type="text"
          prefix={<UserRound aria-hidden="true" />}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="username"
          maxLength={LOGIN_MAX}
          value={login}
          onChange={(e) => setLogin(e.target.value)}
          required
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-password`}>{t("auth.field.password")}</FieldLabel>
        <Input
          id={`${id}-password`}
          type="password"
          prefix={<Lock aria-hidden="true" />}
          autoComplete="current-password"
          maxLength={PASSWORD_MAX_LENGTH}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </Field>
      <Button type="submit" size="lg" loading={busy} className="mt-1 w-full max-lg:h-14 max-lg:text-base">
        {t("auth.action.sign_in_password")}
      </Button>
    </form>
  );
}
