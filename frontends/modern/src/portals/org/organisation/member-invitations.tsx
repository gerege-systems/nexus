"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The «Ажилтан» screen's invitations: an administrator invites a person by registration number and name, with one of
// the organisation's roles or the default member role, and sees who has not signed in yet. The person becomes a member
// at their first e-ID sign-in — on a private platform too, where the invitation is what lets them in.

import { useId, useState, type FormEvent } from "react";
import { MailPlus, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Combobox } from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { describeError } from "@/shared/api/error";
import { formatDay } from "@/shared/datetime";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { invitationsApi, type MemberInvitation } from "@/portals/org/organisation/api";
import type { Role } from "@/portals/org/organisation/members-phone";
import { BoardSide, useBoardSide } from "@/shared/board-side";

// The select's value for «no role but the default member role».
const DEFAULT_ROLE = "-";

/** On a computer the right panel's (shared/board-side), which names it — no card, one column; elsewhere a card under the members. */
export function MemberInvitations({ roles }: { roles: Role[] }) {
  const slot = useBoardSide();
  const side = !!slot;
  const { t } = useI18n();
  const id = useId();
  const pending = useResource(async () => (await invitationsApi.list()).invitations || [], { initial: [] as MemberInvitation[] });
  const [reg, setReg] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState(DEFAULT_ROLE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // The administrator and root roles are the root's to give (root_admins.go); the server refuses them here too.
  const offered = roles.filter((r) => r.active && r.code !== "admin" && r.code !== "root");

  async function invite(ev: FormEvent) {
    ev.preventDefault();
    setBusy(true);
    setError("");
    try {
      await invitationsApi.create({ reg_number: reg.trim(), name: name.trim(), role_id: role === DEFAULT_ROLE ? undefined : role });
      toast({ title: t("access.message.invited", { name: name.trim() }), variant: "success" });
      setReg("");
      setName("");
      setRole(DEFAULT_ROLE);
      await pending.reload();
    } catch (err) {
      setError(describeError(err, t, t("access.message.invite_error")));
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    setError("");
    try {
      await invitationsApi.revoke(id);
      toast({ title: t("access.message.invite_revoked"), variant: "success" });
      await pending.reload();
    } catch (err) {
      setError(describeError(err, t, t("base.message.error")));
    }
  }

  function detail(invitation: MemberInvitation) {
    const roleName = invitation.role_name || t("access.field.invite_default_role");
    return `${invitation.reg_number} · ${roleName} · ${t("access.message.invite_until", { date: formatDay(invitation.expires_at) })}`;
  }

  const card = (
    <section className={side ? "-mx-6 -my-5" : "overflow-hidden rounded-3xl border border-line bg-surface"}>
      <div className="border-b border-line px-6 py-5">
        {side ? null : <h2 className="text-base font-bold text-foreground">{t("access.view.invite_title")}</h2>}
        <p className="text-sm text-subtle">{t("access.view.invite_hint")}</p>
      </div>
      <form onSubmit={invite} className={cn("grid gap-3 border-b border-line px-6 py-5", !side && "md:grid-cols-4 md:items-end")}>
        <Field>
          <FieldLabel htmlFor={`${id}-reg`}>{t("access.field.invite_reg")}</FieldLabel>
          <Input id={`${id}-reg`} required maxLength={16} autoComplete="off" value={reg} onChange={(e) => setReg(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-name`}>{t("access.field.invite_name")}</FieldLabel>
          <Input id={`${id}-name`} required maxLength={255} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-role`}>{t("access.field.invite_role")}</FieldLabel>
          <Combobox
            id={`${id}-role`}
            value={role}
            onChange={(v) => setRole(v ?? DEFAULT_ROLE)}
            options={[
              { value: DEFAULT_ROLE, label: t("access.field.invite_default_role") },
              ...offered.map((r) => ({ value: r.id, label: r.name })),
            ]}
          />
        </Field>
        <Button type="submit" loading={busy} leadingIcon={<MailPlus />}>
          {t("access.action.invite")}
        </Button>
      </form>
      {error && (
        <div className="px-6 pt-4">
          <Alert variant="danger">{error}</Alert>
        </div>
      )}
      <h3 className="px-6 pt-4 text-sm font-semibold text-foreground">{t("access.view.pending_invites")}</h3>
      {pending.loading ? (
        <div className="flex justify-center p-6">
          <Spinner decorative />
        </div>
      ) : pending.failed ? (
        <div className="space-y-3 p-6">
          <Alert variant="danger">{t("access.message.invites_failed")}</Alert>
          <Button size="sm" variant="outline" onClick={() => void pending.reload()}>
            {t("base.action.retry")}
          </Button>
        </div>
      ) : pending.data.length === 0 ? (
        <p className="px-6 py-5 text-sm text-subtle">{t("access.message.no_invites")}</p>
      ) : (
        <ul className="divide-y divide-line">
          {pending.data.map((invitation) => (
            <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
              <div className="min-w-0">
                <strong className="block truncate text-sm text-foreground">{invitation.name}</strong>
                <span className="block text-xs text-subtle">{detail(invitation)}</span>
              </div>
              <Button size="sm" variant="outline" leadingIcon={<Trash2 />} onClick={() => void revoke(invitation.id)}>
                {t("access.action.revoke_invite")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
  return side ? (
    <BoardSide title={t("board.side.invites")} sub={t("board.side.invites_sub")}>
      {card}
    </BoardSide>
  ) : (
    card
  );
}
