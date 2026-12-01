"use client";

// The new password and its repeat. The mismatch is a fact about the repeat field: it is marked invalid, points at
// the words under it, and Save focuses it (`repeat`).

import { useId, type Ref } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/shared/i18n";

export function NewPasswordFields({
  password,
  again,
  onPassword,
  onAgain,
  mismatch,
  minLength,
  repeat,
}: {
  password: string;
  again: string;
  onPassword: (value: string) => void;
  onAgain: (value: string) => void;
  mismatch: boolean;
  minLength: number;
  repeat: Ref<HTMLInputElement>;
}) {
  const { t } = useI18n();
  const id = useId();
  const hint = `${id}-hint`;
  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${id}-new`}>{t("auth.field.new_password")}</FieldLabel>
        <Input
          id={`${id}-new`}
          type="password"
          autoComplete="new-password"
          required
          minLength={minLength}
          value={password}
          onChange={(event) => onPassword(event.target.value)}
          aria-describedby={hint}
        />
      </Field>
      <Field data-invalid={mismatch ? true : undefined}>
        <FieldLabel htmlFor={`${id}-repeat`}>{t("auth.field.repeat_password")}</FieldLabel>
        <Input
          ref={repeat}
          id={`${id}-repeat`}
          type="password"
          autoComplete="new-password"
          required
          minLength={minLength}
          value={again}
          onChange={(event) => onAgain(event.target.value)}
          aria-invalid={mismatch ? true : undefined}
          aria-describedby={mismatch ? `${id}-repeat-error ${hint}` : hint}
        />
        <FieldDescription id={hint}>{t("auth.hint.password_length")}</FieldDescription>
        <FieldError id={`${id}-repeat-error`}>{mismatch ? t("auth.message.password_mismatch") : undefined}</FieldError>
      </Field>
    </>
  );
}
