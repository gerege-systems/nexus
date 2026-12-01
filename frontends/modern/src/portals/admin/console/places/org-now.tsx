"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An organisation's «Одоо» (c3, c5): one main button, «Дотор нь орж харах» — as which member, and why (kept in the
// audit) — and «Бусад»: limits, apps, maintenance, export, usage CSV, suspend or resume, ask for deletion or cancel
// it; the dangerous ones red, each in one popup with a sentence, a required reason and a red button named by the
// action. What the operator's role may not do is not drawn.

import { useState } from "react";

import { Combobox } from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import { useI18n } from "@/shared/i18n";
import { cp, type TenantDetail } from "../api";
import { useMay } from "../capabilities";
import { MainButton, Now, Others, ReasonDialog, k, type Other } from "./kit";
import { listChanged } from "./orgs-list";

type Pop = "" | "impersonate" | "suspend" | "resume" | "delete" | "undelete" | "maintenance";

export function OrgNow({
  tenant,
  onLimits,
  onApps,
  onChanged,
}: {
  tenant: TenantDetail;
  /** Opens the limits form, absent where the role may not set them. */
  onLimits?: () => void;
  /** Opens the allowed apps, absent where the role may not choose them. */
  onApps?: () => void;
  onChanged: () => void;
}) {
  const { t } = useI18n();
  const may = useMay();
  const [pop, setPop] = useState<Pop>("");
  const [who, setWho] = useState(tenant.members[0]?.user_id ?? "");
  const suspended = !!tenant.suspended_at;
  const deleting = !!tenant.deletion_scheduled_at;
  const done = () => {
    onChanged();
    listChanged();
  };
  const name = tenant.name;
  const others: Other[] = [
    ...(onLimits ? [{ id: "limits", label: t(k("cp.x.o_limits")), onClick: onLimits }] : []),
    ...(onApps ? [{ id: "apps", label: t(k("cp.x.o_apps")), onClick: onApps }] : []),
    ...(may("settings.write")
      ? [
          {
            id: "maintenance",
            label: t(k(tenant.maintenance_at ? "cp.action.maintenance_off" : "cp.action.maintenance_on")),
            onClick: () => setPop("maintenance"),
          },
        ]
      : []),
    ...(may("tenant.delete") ? [{ id: "export", label: t(k("cp.x.o_export")), href: cp.exportURL(tenant.id) }] : []),
    { id: "usage", label: t(k("cp.x.o_usage_csv")), href: cp.usageCSVURL(tenant.id) },
    ...(may("tenant.suspend") && !suspended && !tenant.root
      ? [{ id: "suspend", label: t(k("cp.action.suspend")), red: true, onClick: () => setPop("suspend") }]
      : []),
    ...(may("tenant.suspend") && suspended && !deleting
      ? [{ id: "resume", label: t(k("cp.action.resume")), onClick: () => setPop("resume") }]
      : []),
    ...(may("tenant.delete") && !deleting && !tenant.root
      ? [{ id: "delete", label: t(k("cp.x.o_delete")), red: true, onClick: () => setPop("delete") }]
      : []),
    ...(may("tenant.suspend") && deleting
      ? [{ id: "undelete", label: t(k("cp.action.cancel_deletion")), onClick: () => setPop("undelete") }]
      : []),
  ];
  const canEnter = may("user.impersonate") && !suspended && tenant.members.length > 0;
  return (
    <Now>
      <Others items={others} />
      {canEnter ? <MainButton label={t(k("cp.x.enter"))} note={t(k("cp.x.enter_note"))} onClick={() => setPop("impersonate")} /> : null}
      {pop === "impersonate" ? (
        <ReasonDialog
          calm
          title={t(k("cp.x.enter_q"), { name })}
          text={t(k("cp.x.enter_text"))}
          yes={t(k("cp.x.enter"))}
          onYes={async (reason) => {
            const { url } = await cp.impersonate(tenant.id, who, reason);
            // A new tab, so the console stays where it is and can end the visit.
            window.open(url, "_blank", "noopener");
          }}
          onClose={() => setPop("")}
        >
          <Field>
            <FieldLabel htmlFor="cpx-as">{t(k("cp.x.enter_as"))}</FieldLabel>
            <Combobox
              id="cpx-as"
              value={who}
              onChange={(v) => setWho(v ?? "")}
              options={tenant.members.map((m) => ({ value: m.user_id, label: m.name ? `${m.name} · ${m.email}` : m.email }))}
            />
          </Field>
        </ReasonDialog>
      ) : null}
      {pop === "suspend" ? (
        <ReasonDialog
          title={t(k("cp.x.suspend_q"), { name })}
          text={t(k("cp.x.suspend_text"), { n: String(tenant.quota.users) })}
          yes={t(k("cp.action.suspend"))}
          onYes={(reason) => cp.suspend(tenant.id, reason).then(done)}
          onClose={() => setPop("")}
        />
      ) : null}
      {pop === "resume" ? (
        <ReasonDialog
          calm
          title={t(k("cp.x.resume_q"), { name })}
          text={t(k("cp.x.resume_text"))}
          yes={t(k("cp.action.resume"))}
          onYes={(reason) => cp.resume(tenant.id, reason).then(done)}
          onClose={() => setPop("")}
        />
      ) : null}
      {pop === "delete" ? (
        <ReasonDialog
          title={t(k("cp.x.delete_q"), { name })}
          text={t(k("cp.message.deletion_requested"))}
          yes={t(k("cp.x.o_delete"))}
          onYes={(reason) => cp.requestDeletion(tenant.id, reason).then(done)}
          onClose={() => setPop("")}
        />
      ) : null}
      {pop === "undelete" ? (
        <ReasonDialog
          calm
          title={t(k("cp.action.cancel_deletion"))}
          text={name}
          yes={t(k("cp.action.cancel_deletion"))}
          onYes={(reason) => cp.cancelDeletion(tenant.id, reason).then(done)}
          onClose={() => setPop("")}
        />
      ) : null}
      {pop === "maintenance" ? (
        <ReasonDialog
          calm
          title={t(k(tenant.maintenance_at ? "cp.action.maintenance_off" : "cp.action.maintenance_on"))}
          text={name}
          yes={t(k(tenant.maintenance_at ? "cp.action.maintenance_off" : "cp.action.maintenance_on"))}
          onYes={(reason) => cp.maintenance(tenant.id, !tenant.maintenance_at, "", reason).then(done)}
          onClose={() => setPop("")}
        />
      ) : null}
    </Now>
  );
}
