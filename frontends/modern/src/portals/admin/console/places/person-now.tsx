"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A person's «Одоо» (c7): one main button, «Дотор нь орж харах» — in which of their organisations, and why — and
// «Бусад»: their organisation, the help desk's three (unlock, mail a way back in, end every session — red), each
// one popup with its reason, recorded with the operator (backend/internal/console/support). Access only: nothing
// they keep is read here. What the role may not do is not drawn.

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Combobox } from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import { useI18n } from "@/shared/i18n";
import { cp, request, type PersonDetail } from "../api";
import { useMay } from "../capabilities";
import { MainButton, Now, NowCard, Others, ReasonDialog, k, type Other } from "./kit";
import { listChanged } from "./orgs-list";

// The help desk's writes (backend/internal/console/support), each with its reason.
const help = {
  unlock: (id: string, reason: string) =>
    request<{ status: string }>(`/people/${encodeURIComponent(id)}/unlock`, { method: "POST", body: JSON.stringify({ reason }) }),
  revokeSessions: (id: string, reason: string) =>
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

type Pop = "" | "enter" | "unlock" | "revoke" | "link";

export function PersonNow({ person, onDone }: { person: PersonDetail; onDone: () => void }) {
  const { t } = useI18n();
  const may = useMay();
  const router = useRouter();
  const [pop, setPop] = useState<Pop>("");
  const [sent, setSent] = useState("");
  const [where, setWhere] = useState(person.memberships[0]?.tenant_id ?? "");
  const name = person.name || person.email;
  // The link is mailed on behalf of an organisation (its quota): the first they belong to.
  const tenant = person.memberships[0]?.tenant_id ?? "";
  const done = () => {
    onDone();
    listChanged();
  };
  const others: Other[] = [
    ...(tenant ? [{ id: "org", label: t(k("cp.x.o_open_org")), onClick: () => router.push(`/cp/tenants/${tenant}`) }] : []),
    ...(may("support.act") && person.locked_until
      ? [{ id: "unlock", label: t("cp.support.unlock"), onClick: () => setPop("unlock") }]
      : []),
    ...(may("support.act") && tenant && person.email ? [{ id: "link", label: t("cp.support.link"), onClick: () => setPop("link") }] : []),
    ...(may("support.act") && person.sessions > 0
      ? [{ id: "revoke", label: t(k("cp.x.o_revoke")), red: true, onClick: () => setPop("revoke") }]
      : []),
  ];
  return (
    <Now>
      <Others items={others} />
      {sent ? <NowCard tone="calm" title={t("cp.support.link")} text={t("cp.support.link_sent", { url: sent })} /> : null}
      {may("user.impersonate") && person.memberships.length ? (
        <MainButton label={t(k("cp.x.enter"))} note={t(k("cp.x.enter_note"))} onClick={() => setPop("enter")} />
      ) : null}
      {pop === "enter" ? (
        <ReasonDialog
          calm
          title={t(k("cp.x.enter_q"), { name })}
          text={t(k("cp.x.enter_text"))}
          yes={t(k("cp.x.enter"))}
          onYes={async (reason) => {
            const { url } = await cp.impersonate(where, person.id, reason);
            window.open(url, "_blank", "noopener");
          }}
          onClose={() => setPop("")}
        >
          <Field>
            <FieldLabel htmlFor="cpx-where">{t(k("cp.x.enter_where"))}</FieldLabel>
            <Combobox
              id="cpx-where"
              value={where}
              onChange={(v) => setWhere(v ?? "")}
              options={person.memberships.map((m) => ({ value: m.tenant_id, label: m.tenant_name }))}
            />
          </Field>
        </ReasonDialog>
      ) : null}
      {pop === "unlock" ? (
        <ReasonDialog
          calm
          title={t("cp.support.unlock")}
          text={t("cp.support.unlock_detail")}
          yes={t("cp.support.unlock")}
          onYes={(reason) => help.unlock(person.id, reason).then(done)}
          onClose={() => setPop("")}
        />
      ) : null}
      {pop === "revoke" ? (
        <ReasonDialog
          title={t(k("cp.x.revoke_q"), { name })}
          text={t("cp.support.revoke_detail")}
          yes={t(k("cp.x.o_revoke"))}
          onYes={(reason) => help.revokeSessions(person.id, reason).then(done)}
          onClose={() => setPop("")}
        />
      ) : null}
      {pop === "link" ? (
        <ReasonDialog
          calm
          title={t("cp.support.link")}
          text={t("cp.support.link_detail")}
          yes={t("cp.support.link")}
          onYes={async (reason) => {
            const answer = await help.credentialLink(person.id, { tenant_id: tenant, purpose: "reset", reason });
            setSent(answer.set_password_url ?? "");
          }}
          onClose={() => setPop("")}
        />
      ) : null}
    </Now>
  );
}
