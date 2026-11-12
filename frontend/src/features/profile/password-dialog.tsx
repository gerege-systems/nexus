"use client";

import { useRef, useState } from "react";
import { Alert, Button, Dialog, DialogContent, DialogHeader, DialogTitle, Input } from "@gerege-systems/ui";

import { api } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";

// The same twelve characters backend/internal/workspace/profile/password.go's
// MinPasswordLength holds the account to; checked here too so a too-short
// password never leaves the browser at all.
export const MIN_PASSWORD_LENGTH = 12;

// Nothing in the API caps a password below its request body, and argon2id takes
// any length; this only stops a pasted file. /login bounds its field the same,
// so every password that can be set here can be typed there.
export const PASSWORD_MAX_LENGTH = 1024;

/**
 * Нууц үг тохируулах / солих цонх — /account хянах самбар ашиглана.
 *
 * `hasPassword` false бол (e-ID-ээр л ирсэн данс) энэ нь анхны нууц үг:
 * одоогийнхыг асуух зүйл байхгүй, сервер ч асуухгүй. true бол консолын
 * PasswordDialog-той ижил дүрэм — одоогийнхоо баталгаажуулж байж шинийг
 * тохируулна. Шинэ хоёр талбар таарахгүй бол серверт хүсэлт огт явахгүй.
 */
export function PasswordDialog({
  hasPassword: hadPassword,
  onClose,
  onSaved,
}: {
  hasPassword: boolean;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const { t } = useI18n();
  // The mode is the one the dialog opened in. onSaved makes the parent flip
  // has_password while this is still on screen, and a first password must not
  // turn into "change" in its own success message.
  const [hasPassword] = useState(hadPassword);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [failure, setFailure] = useState("");
  // What is wrong with one field is that field's own: the library's Input turns
  // `error` into aria-invalid, aria-describedby and the words under the field,
  // and the field is focused so the complaint is read where it applies. Only
  // what the server refuses is the form's (the alert above the fields).
  const [wrong, setWrong] = useState<{ field: string; text: string } | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const title = hasPassword ? t("profile.password.title") : t("profile.password.set_title");

  const refuse = (field: string, text: string) => {
    setWrong({ field, text });
    inputs.current[field]?.focus();
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFailure("");
    if (next.length < MIN_PASSWORD_LENGTH) {
      refuse("next", t("profile.password.too_short", { min: String(MIN_PASSWORD_LENGTH) }));
      return;
    }
    if (next !== again) {
      refuse("again", t("auth.message.password_mismatch"));
      return;
    }
    setWrong(null);
    setBusy(true);
    try {
      await api.changePassword(hasPassword ? current : "", next);
      setSaved(true);
      onSaved?.();
    } catch (err) {
      // A first password needs a fresh e-ID sign-in; the generic 403 text
      // ("not allowed") would not tell anybody what to do about it.
      setFailure(
        (err as { code?: string } | null)?.code === "fresh_sign_in_required"
          ? t("profile.password.fresh_sign_in_required")
          : describeError(err, t),
      );
    } finally {
      setBusy(false);
    }
  }

  const fields = [
    ...(hasPassword
      ? [
          {
            name: "current",
            label: t("profile.password.current"),
            value: current,
            set: setCurrent,
            autoComplete: "current-password",
            minLength: undefined,
            maxLength: PASSWORD_MAX_LENGTH,
          },
        ]
      : []),
    {
      name: "next",
      label: t("auth.field.new_password"),
      value: next,
      set: setNext,
      autoComplete: "new-password",
      minLength: MIN_PASSWORD_LENGTH,
      maxLength: PASSWORD_MAX_LENGTH,
    },
    {
      name: "again",
      label: t("auth.field.repeat_password"),
      value: again,
      set: setAgain,
      autoComplete: "new-password",
      minLength: MIN_PASSWORD_LENGTH,
      maxLength: PASSWORD_MAX_LENGTH,
    },
  ];

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent {...keepTypedInput()} showClose={false} aria-describedby={undefined}>
        {saved ? (
          <div className="p-5 space-y-4">
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
            </DialogHeader>
            <Alert variant="success" live>
              {hasPassword ? t("profile.password.saved") : t("profile.password.set_saved")}
            </Alert>
            <div className="flex justify-end">
              <Button variant="outline" onClick={onClose}>
                {t("base.action.close")}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="p-5 space-y-4">
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
            </DialogHeader>
            {failure && (
              <Alert variant="danger" live>
                {failure}
              </Alert>
            )}
            {fields.map((field) => (
              <Input
                key={field.label}
                ref={(node) => {
                  inputs.current[field.name] = node;
                }}
                type="password"
                label={field.label}
                required
                minLength={field.minLength}
                maxLength={field.maxLength}
                autoComplete={field.autoComplete}
                value={field.value}
                error={wrong?.field === field.name ? wrong.text : undefined}
                onChange={(event) => {
                  field.set(event.target.value);
                  setWrong(null);
                }}
              />
            ))}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={onClose}>
                {t("base.action.cancel")}
              </Button>
              <Button type="submit" loading={busy}>
                {t("base.action.save")}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
