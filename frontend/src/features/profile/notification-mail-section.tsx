"use client";

import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { Alert, Badge, Card, Switch } from "@gerege-systems/ui";
import { HomeCardHead } from "@/features/home/cards";

import { api } from "@/shell/api";
import type { NotificationEmailKind } from "@/shared/api/client";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";

/**
 * «И-мэйлээр ирэх мэдэгдэл» — хүнд ирсэн мэдэгдлийн төрөл бүрээр и-мэйлийг
 * асаах/унтраах (backend/internal/person/notify.go EmailKinds, email-mutes).
 * Модуль и-мэйлээр явуулдаггүй төрөл (nexus.Notification.SendEmail = false)
 * «Зөвхөн хонхоор» гэж харагдана — унтраах зүйл алга. Хонхонд бүгд ирсээр.
 */
export function NotificationMailSection() {
  const { t } = useI18n();
  const [kinds, setKinds] = useState<NotificationEmailKind[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        // An answer of another shape (an older server) is an empty list, not a broken home.
        setKinds((await api.notificationEmailKinds()).kinds ?? []);
      } catch {
        setKinds([]);
      }
    })();
  }, []);

  async function toggle(kind: string, on: boolean) {
    setError("");
    setKinds((current) => (current ?? []).map((k) => (k.kind === kind ? { ...k, muted: !on } : k)));
    try {
      await api.setNotificationEmail(kind, on);
    } catch (err) {
      setKinds((current) => (current ?? []).map((k) => (k.kind === kind ? { ...k, muted: on } : k)));
      setError(describeError(err, t));
    }
  }

  if (kinds === null) return null;

  return (
    <Card asChild padding="none" className="overflow-hidden rounded-3xl border-line shadow-none">
      <section>
        <HomeCardHead tone="blue" icon={<Mail />} title={t("profile.mail.title")} />
        <div className="p-4 grid gap-3">
          <p className="text-sm text-muted">{t("profile.mail.lede")}</p>
          {error && (
            <Alert variant="danger" live>
              {error}
            </Alert>
          )}
          {kinds.length === 0 ? (
            <p className="text-sm text-muted">{t("profile.mail.none")}</p>
          ) : (
            <ul className="divide-y divide-line">
              {kinds.map((k) => (
                <li key={k.kind} className="py-2 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="truncate">{k.title || k.kind}</div>
                    <div className="text-xs text-muted truncate">{k.kind}</div>
                  </div>
                  {k.send_email ? (
                    <Switch
                      checked={!k.muted}
                      onCheckedChange={(on) => void toggle(k.kind, on)}
                      aria-label={t("profile.mail.by_email", { title: k.title || k.kind })}
                    />
                  ) : (
                    <Badge tone="neutral">{t("profile.mail.bell_only")}</Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </Card>
  );
}
