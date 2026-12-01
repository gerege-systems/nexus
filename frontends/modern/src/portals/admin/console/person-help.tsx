"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The help desk on a person's page (app/cp/people/[id]): unlock the account, end every session, mail a way
// back in — each one action, confirmed, recorded with the operator (backend/internal/console/support).
// Access only: nothing they keep is read here.

import { useState } from "react";
import { KeyRound, LockOpen, LogOut } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { useI18n } from "@/shared/i18n";
import { request, type PersonDetail } from "./api";
import { useAction } from "./action";

// The help desk's writes (backend/internal/console/support), each with its reason.
const help = {
  unlock: (id: string, reason = "") =>
    request<{ status: string }>(`/people/${encodeURIComponent(id)}/unlock`, { method: "POST", body: JSON.stringify({ reason }) }),
  revokeSessions: (id: string, reason = "") =>
    request<{ status: string; sessions: number }>(`/people/${encodeURIComponent(id)}/sessions/revoke`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  credentialLink: (id: string, body: { tenant_id: string; purpose: "invite" | "reset"; reason?: string }) =>
    request<{ status: string; set_password_url?: string }>(`/people/${encodeURIComponent(id)}/credential-link`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
};

export function PersonHelp({ person, onDone }: { person: PersonDetail; onDone: () => void }) {
  const { t } = useI18n();
  const action = useAction();
  const [sent, setSent] = useState("");
  // The link is mailed on behalf of an organisation (its quota): the first they belong to.
  const tenant = person.memberships[0]?.tenant_id ?? "";
  return (
    <Card padding="none" className="overflow-hidden">
      <CardHeader className="flex-col items-start gap-0.5 border-b border-border px-4 py-3">
        <h2 className="text-base leading-tight font-semibold text-foreground">{t("cp.support.title")}</h2>
        <p className="text-xs text-muted">{t("cp.support.sub")}</p>
      </CardHeader>
      <div className="flex flex-wrap gap-2 p-4">
        {person.locked_until ? (
          <Button
            variant="outline"
            leadingIcon={<LockOpen />}
            onClick={() =>
              action.run({
                title: t("cp.support.unlock"),
                detail: t("cp.support.unlock_detail"),
                perform: () => help.unlock(person.id),
                onDone,
              })
            }
          >
            {t("cp.support.unlock")}
          </Button>
        ) : null}
        <Button
          variant="outline"
          leadingIcon={<LogOut />}
          disabled={person.sessions === 0}
          onClick={() =>
            action.run({
              title: t("cp.support.revoke"),
              detail: t("cp.support.revoke_detail"),
              danger: true,
              perform: () => help.revokeSessions(person.id),
              onDone,
            })
          }
        >
          {t("cp.support.revoke")}
        </Button>
        <Button
          variant="outline"
          leadingIcon={<KeyRound />}
          disabled={!tenant || !person.email}
          onClick={() =>
            action.run({
              title: t("cp.support.link"),
              detail: t("cp.support.link_detail"),
              perform: async () => {
                const answer = await help.credentialLink(person.id, { tenant_id: tenant, purpose: "reset" });
                setSent(answer.set_password_url ?? "");
              },
            })
          }
        >
          {t("cp.support.link")}
        </Button>
      </div>
      {sent ? (
        <Alert variant="success" className="m-4 mt-0">
          {t("cp.support.link_sent", { url: sent })}
        </Alert>
      ) : null}
      {action.dialog}
    </Card>
  );
}
