"use client";

/**
 * Access audit — what this tenant's clients currently hold.
 *
 * Two questions this answers that nothing did before: which credential is
 * nobody using any more (delete it), and which user granted a client access
 * they have since forgotten about (withdraw it).
 */

import { AppWindow } from "lucide-react";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Spinner } from "@/components/ui/spinner";
import { useResource } from "@/shared/hooks/use-resource";
import { api, type ClientActivity, type ConsentRecord } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { ReadOnlyNote, useAccess } from "@/shell/permissions";
import { formatDay, relativeDate } from "@/shared/datetime";
import { DevPage, DevSide, initials, Label, Notice, SideAction, SideHint, SideInfo, SideTitle, Table, Tiles } from "@/features/dev/dev-kit";
import { SideConfirm } from "../shared";

const consentID = (c: ConsentRecord) => `${c.client_id}:${c.user_id}`;

export default function AccessAuditPage() {
  const { t, locale } = useI18n();
  const say = (mn: string, en: string) => (locale === "mn" ? mn : en);
  const path = usePathname();
  // Revoking a token and withdrawing a consent are both mutations.
  const { allowed: canManage } = useAccess("sso_clients.manage");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [picked, setPicked] = useState("");
  const [confirming, setConfirming] = useState(false);

  const {
    data,
    loading,
    reload: load,
  } = useResource<{ clients: ClientActivity[]; consents: ConsentRecord[] }>(
    async () => {
      setError("");
      const res = await api.getSSOClientAudit();
      return { clients: res.clients || [], consents: res.consents || [] };
    },
    { initial: { clients: [], consents: [] }, onError: (err) => setError(describeError(err, t, t("base.message.error"))) },
  );
  const { clients, consents } = data;
  const app = clients.find((c) => c.client_id === picked);
  const consent = consents.find((c) => consentID(c) === picked);
  const sum = (f: (c: ClientActivity) => number) => clients.reduce((n, c) => n + f(c), 0);
  const users = (n: number) => say(`${n} хэрэглэгч`, `${n} user${n === 1 ? "" : "s"}`);

  function pick(id: string) {
    setPicked(id);
    setConfirming(false);
  }

  async function run() {
    setConfirming(false);
    setError("");
    try {
      if (app) {
        const { revoked } = await api.revokeSSOClientTokens(app.client_id);
        setNotice(t("sso_clients.audit.revoked_count", { n: revoked }));
        setTimeout(() => setNotice(""), 4000);
      } else if (consent) {
        await api.withdrawSSOClientConsent(consent.client_id, consent.user_id);
        setPicked("");
      }
      await load();
    } catch (err) {
      setError(describeError(err, t, t("base.message.error")));
    }
  }

  return (
    <DevPage
      path={path}
      title={say("Хэрэглээ", "Usage")}
      sub={say(
        "Хандалтын аудит — танай аппуудын олгосон амьд токен ба хэрэглэгчийн зөвшөөрөл.",
        "Access audit — the live tokens your apps have issued and the consents users have given.",
      )}
    >
      {!canManage && (
        <div className="mb-3.5">
          <ReadOnlyNote permission="sso_clients.manage" />
        </div>
      )}
      {error && <Notice tone="danger">{error}</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}

      {loading ? (
        <p className="flex items-center justify-center gap-2 p-12 text-subtle" role="status">
          <Spinner size="md" decorative />
          {t("sso_clients.message.loading")}
        </p>
      ) : (
        <>
          <Tiles
            items={[
              { value: sum((c) => c.active_access_tokens), label: t("sso_clients.audit.active_access") },
              { value: sum((c) => c.active_refresh_tokens), label: t("sso_clients.audit.active_refresh") },
              { value: consents.length, label: t("sso_clients.audit.consented") },
            ]}
          />

          <Label>
            {say("Аппаар", "By app")} · {clients.length}
          </Label>
          <Table
            cols={[
              say("Апп", "App"),
              say("Амьд access · refresh", "Live access · refresh"),
              say("Зөвшөөрсөн", "Consented"),
              say("Төлөв", "Status"),
            ]}
            rows={clients.map((c) => ({
              id: c.client_id,
              title: c.client_name,
              mark: <AppWindow className="size-4" aria-hidden />,
              tone: c.disabled ? "gray" : "green",
              sub: c.last_used_at
                ? say("Сүүлд ", "Last used ") + relativeDate(c.last_used_at, "", locale)
                : t("sso_clients.message.never_used"),
              c2: `${c.active_access_tokens} · ${c.active_refresh_tokens}`,
              c3: users(c.consented_users),
              pill: c.disabled
                ? { tone: "gray", label: t("sso_clients.message.disabled") }
                : { tone: "green", label: say("Хэвийн", "Normal") },
            }))}
            picked={picked}
            onPick={pick}
            empty={t("sso_clients.audit.no_activity")}
          />

          <Label>
            {t("sso_clients.audit.consents_title")} · {consents.length}
          </Label>
          <Table
            cols={[say("Хэрэглэгч", "User"), say("Апп", "App"), say("Хэзээ", "When"), ""]}
            rows={consents.map((c) => ({
              id: consentID(c),
              title: c.user_name || c.user_email,
              mark: initials(c.user_name || c.user_email),
              tone: "amber",
              sub: c.user_name ? c.user_email : undefined,
              c2: c.client_name,
              c3: formatDay(c.granted_at),
              pill: { tone: "green", label: say("Зөвшөөрсөн", "Granted") },
            }))}
            picked={picked}
            onPick={pick}
            empty={t("sso_clients.audit.no_consents")}
          />
        </>
      )}

      <DevSide>
        {app ? (
          <>
            <SideTitle title={app.client_name} sub={say("Аппын олгосон амьд токен", "Live tokens this app has issued")} />
            <SideInfo
              rows={[
                [
                  "client_id",
                  <span key="id" className="font-mono text-xs">
                    {app.client_id}
                  </span>,
                ],
                [t("sso_clients.field.last_used"), relativeDate(app.last_used_at, t("sso_clients.message.never_used"), locale)],
                [t("sso_clients.audit.consented"), String(app.consented_users)],
              ]}
            />
            {canManage &&
              (confirming ? (
                <SideConfirm
                  text={t("sso_clients.audit.revoke_warning")}
                  label={t("sso_clients.audit.revoke_tokens")}
                  onConfirm={() => void run()}
                  onCancel={() => setConfirming(false)}
                />
              ) : (
                <SideAction
                  tone="danger"
                  disabled={app.active_access_tokens + app.active_refresh_tokens === 0}
                  onClick={() => setConfirming(true)}
                >
                  {t("sso_clients.audit.revoke_tokens")}
                </SideAction>
              ))}
          </>
        ) : consent ? (
          <>
            <SideTitle title={consent.user_name || consent.user_email} sub={`${consent.client_name} · ${formatDay(consent.granted_at)}`} />
            <SideInfo
              rows={[
                [say("И-мэйл", "E-mail"), consent.user_email],
                [
                  say("Зөвшөөрсөн scope", "Granted scopes"),
                  <span key="s" className="font-mono text-xs">
                    {consent.scopes.join(" ")}
                  </span>,
                ],
              ]}
            />
            {canManage &&
              (confirming ? (
                <SideConfirm
                  text={t("sso_clients.audit.withdraw_warning")}
                  label={t("sso_clients.audit.withdraw")}
                  onConfirm={() => void run()}
                  onCancel={() => setConfirming(false)}
                />
              ) : (
                <SideAction tone="danger" onClick={() => setConfirming(true)}>
                  {t("sso_clients.audit.withdraw")}
                </SideAction>
              ))}
          </>
        ) : (
          <SideHint>
            {say(
              "Апп сонгож бүх токеныг цуцлах, хэрэглэгч сонгож зөвшөөрлийг нь цуцална.",
              "Pick an app to revoke all its tokens, or a user to withdraw their consent.",
            )}
          </SideHint>
        )}
      </DevSide>
    </DevPage>
  );
}
