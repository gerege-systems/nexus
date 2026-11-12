"use client";

import { useRef, useState } from "react";
import { AtSign, KeyRound } from "lucide-react";
import { Alert, Button, Input } from "@gerege-systems/ui";
import { ProfileCard } from "./profile-card";

import { api } from "@/shell/api";
import { describeError, errorStatus } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { EmailRow } from "./email-row";
import { PasswordDialog } from "./password-dialog";

// The shape backend/internal/workspace/profile/username.go (and migration
// 00122's CHECK) holds a username to, checked here too so a malformed one
// never leaves the browser.
const USERNAME = /^[a-z0-9][a-z0-9._-]{2,31}$/;

/**
 * «Нэвтрэх нэр ба нууц үг» — хүн өөрийнхөө нэвтрэх нэр, нууц үгийг тохируулна.
 *
 * Нэвтрэх нэр и-мэйлийн оронд нэвтрэхэд хэрэглэгдэнэ; нууц үг нь e-ID-ээр л
 * ирсэн хүнд анхных (одоогийнхыг асуухгүй), бусдад солих. Нэвтрэх картанд
 * нэр/нууц үгийн таб харагдах эсэхийг консол шийднэ — энд тохируулсан ч
 * тэр унтраалттай бол зөвхөн e-ID-ээр нэвтэрнэ.
 */
export function CredentialsSection({
  username,
  hasPassword,
  onChange,
}: {
  username: string;
  hasPassword: boolean;
  onChange: (next: { username?: string; has_password?: boolean; email?: string }) => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(username);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  // What is wrong with the name itself — its shape, or that somebody has it —
  // is the field's own error: the library's Input marks the field invalid and
  // points it at the words, and the field is focused so they are read where
  // they apply. Anything else the server refuses stays the form's alert.
  const [wrong, setWrong] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const [changingPassword, setChangingPassword] = useState(false);
  const typed = draft.trim().toLowerCase();

  const refuse = (text: string) => {
    setWrong(text);
    field.current?.focus();
  };

  async function saveUsername(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (!USERNAME.test(typed)) {
      refuse(t("profile.username.invalid"));
      return;
    }
    setBusy(true);
    setWrong("");
    try {
      const res = await api.setUsername(typed);
      setDraft(res.username);
      onChange({ username: res.username });
      setMessage({ tone: "success", text: t("profile.username.saved") });
    } catch (err) {
      const status = errorStatus(err);
      if (status === 409) refuse(t("profile.username.taken"));
      else if (status === 400) refuse(t("profile.username.invalid"));
      else setMessage({ tone: "danger", text: describeError(err, t) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ProfileCard tone="violet" icon={<KeyRound />} title={t("profile.credentials.title")} sub={t("home.profile.methods_sub")}>
      <p className="px-4 pt-3 text-sm text-muted">{t("profile.credentials.lede")}</p>
      <div className="divide-y divide-line">
        {/* The address signs in too, and is where a reset code goes. */}
        <EmailRow onChange={(email) => onChange({ email })} />

        <form onSubmit={saveUsername} className="p-4 flex flex-wrap items-end gap-3">
          <AtSign className="mb-2.5 w-5 h-5 text-muted shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <Input
              ref={field}
              label={t("profile.username.label")}
              placeholder={username ? undefined : t("profile.username.not_set")}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              // "username" invites the browser to fill in the saved e-mail,
              // which this field refuses with a 400.
              autoComplete="off"
              maxLength={32}
              value={draft}
              error={wrong || undefined}
              onChange={(event) => {
                setDraft(event.target.value);
                setWrong("");
              }}
            />
            {/* One line under the field either way, so Save stays level with it. */}
            {!wrong && <p className="mt-1 text-xs text-muted">{t("profile.username.hint")}</p>}
          </div>
          {/* The username form's own answer, under it — not above the password row too. */}
          {message && (
            <div className="basis-full">
              <Alert variant={message.tone} live>
                {message.text}
              </Alert>
            </div>
          )}
          <Button type="submit" variant="outline" className="mb-6" loading={busy} disabled={!typed || typed === username}>
            {t("base.action.save")}
          </Button>
        </form>

        <div className="p-4 flex flex-wrap items-center gap-3">
          <KeyRound className="w-5 h-5 text-muted shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <p className="font-medium text-foreground">{t("profile.password.label")}</p>
            <p className="text-sm text-muted">{hasPassword ? t("profile.password.is_set") : t("profile.password.not_set")}</p>
          </div>
          <Button variant="outline" onClick={() => setChangingPassword(true)}>
            {hasPassword ? t("profile.security.change_password") : t("profile.password.set_title")}
          </Button>
        </div>
      </div>
      {changingPassword && (
        <PasswordDialog
          hasPassword={hasPassword}
          onClose={() => setChangingPassword(false)}
          onSaved={() => onChange({ has_password: true })}
        />
      )}
    </ProfileCard>
  );
}
