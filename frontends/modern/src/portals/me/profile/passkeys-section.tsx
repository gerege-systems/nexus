"use client";

import { useEffect, useId, useState } from "react";
import { KeyRound, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import { api } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { createPasskey, passkeyCancelled, passkeysSupported } from "@/features/auth/passkey";

type Passkey = { id: string; name: string; created_at: string; last_used_at: string | null };

/**
 * «Passkey» — энэ дансны passkey-үүд: нэмэх, устгах
 * (backend/internal/workspace/auth/passkey.go). Нэмэхэд сүүлийн 10 минутад
 * нэвтэрсэн session хэрэгтэй.
 */
export function PasskeysSection() {
  const { t } = useI18n();
  const id = useId();
  const [list, setList] = useState<Passkey[] | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    setSupported(passkeysSupported());
    // Passkey sign-in off on the console (auth.passkey_login, or no username sign-in): nothing to add.
    void Promise.all([api.ssoConfig(), api.passkeys()])
      .then(([sso, r]) => setList(sso.passkey_login === false ? null : r.passkeys))
      .catch(() => setList([]));
  }, []);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const begun = await api.passkeyRegisterBegin();
      const credential = await createPasskey(begun.options);
      await api.passkeyRegisterFinish(begun.ceremony, name.trim(), credential);
      setName("");
      setList((await api.passkeys()).passkeys);
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === "fresh_sign_in_required") setError(t("profile.passkeys.fresh_sign_in_required"));
      else if (!passkeyCancelled(err)) setError(t("profile.passkeys.failed"));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await api.passkeyDelete(id);
      setList((current) => (current ?? []).filter((p) => p.id !== id));
    } catch (err) {
      setError(describeError(err, t));
    }
  }

  if (list === null) return null;

  return (
    <>
      <div className="grid gap-3">
        <p className="text-sm text-muted">{t("profile.passkeys.lede")}</p>
        {error && (
          <Alert variant="danger" live>
            {error}
          </Alert>
        )}
        {list.length === 0 ? (
          <p className="text-sm text-muted">{t("profile.passkeys.none")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {list.map((p) => (
              <li key={p.id} className="py-2 flex items-center gap-3">
                <KeyRound className="w-5 h-5 text-muted shrink-0" aria-hidden="true" />
                <div className="flex-1 min-w-0">
                  <div className="truncate">{p.name}</div>
                  <div className="text-xs text-muted">
                    {p.last_used_at
                      ? t("profile.passkeys.last_used", { date: new Date(p.last_used_at).toLocaleDateString() })
                      : t("profile.passkeys.never_used")}
                  </div>
                </div>
                <Button variant="ghost" aria-label={t("profile.passkeys.remove")} onClick={() => void remove(p.id)}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {supported ? (
          <form onSubmit={add} className="flex flex-wrap items-end gap-3">
            <Field className="flex-1 min-w-0">
              <FieldLabel htmlFor={`${id}-name`}>{t("profile.passkeys.name")}</FieldLabel>
              <Input id={`${id}-name`} maxLength={64} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Button type="submit" variant="outline" loading={busy}>
              {t("profile.passkeys.add")}
            </Button>
          </form>
        ) : (
          <p className="text-sm text-muted">{t("profile.passkeys.unsupported")}</p>
        )}
      </div>
    </>
  );
}
