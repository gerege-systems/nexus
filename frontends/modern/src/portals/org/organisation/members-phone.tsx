"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// /org/settings/access on a phone (the 2026-10 prototype's «Гишүүд»): the members
// as person rows under the organisation's join link, a member's sheet with
// their roles to switch, the join requests to answer, and the roles' rights
// (the board's own panel, which stacks to one column at this width).

import React, { Fragment, useEffect, useState } from "react";
import { Briefcase, Check, DoorOpen, KeyRound, ShieldCheck, UserRound, Users, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { initialsOf } from "@/shell/user-menu";
import { useI18n } from "@/shared/i18n";
import {
  PhoneCard,
  PhoneEmpty,
  PhoneLabel,
  PhonePageHead,
  PhonePersonRow,
  PhoneSearch,
  PhoneSegmented,
  PhoneSettingsGroup,
  PhoneSheet,
} from "@/shared/phone-ui";
import type { Tone } from "@/shared/tones";
import { joinPolicyFact } from "@/shared/org-profile";
import { MemberInvitations } from "@/portals/org/organisation/member-invitations";

export type Role = { id: string; code: string; name: string; description: string; active: boolean; system: boolean; permissions: string[] };
export type Permission = { code: string; name: string; description: string; app: string };
export type Member = { membership_id: string; user_id: string; name: string; email: string; is_admin: boolean; roles: string[] };
export type JoinRequest = {
  id: string;
  user_id: string;
  name: string;
  email: string;
  message: string;
  status: string;
  created_at: string;
  answers?: Array<{ label: string; value: string }>;
};

// A role's mark: the three the platform ships in the tones the design gives
// them, any other in a tone of its own.
const OTHER_ROLE_TONES: Tone[] = ["amber", "sky", "red"];
export function roleLook(role: Role, index: number): { tone: Tone; icon: React.ReactNode } {
  if (role.code === "admin") return { tone: "violet", icon: <ShieldCheck /> };
  if (role.code === "manager") return { tone: "teal", icon: <Briefcase /> };
  if (role.code === "user") return { tone: "blue", icon: <UserRound /> };
  return { tone: OTHER_ROLE_TONES[index % OTHER_ROLE_TONES.length], icon: <KeyRound /> };
}

type Part = "members" | "requests" | "roles";

export function MembersPhone({
  isAdmin,
  members,
  roles,
  queue,
  saving,
  error,
  rolesPanel,
  onDecide,
  onToggleRole,
}: {
  isAdmin: boolean;
  members: Member[];
  roles: Role[];
  queue: JoinRequest[];
  saving: boolean;
  error: string;
  /** The board's roles and rights. */
  rolesPanel: React.ReactNode;
  onDecide: (request: JoinRequest, accept: boolean) => void;
  onToggleRole: (member: Member, roleID: string) => void;
}) {
  const { t } = useI18n();
  const { me } = useAccess();
  const [part, setPart] = useState<Part>(isAdmin ? "members" : "requests");
  const [query, setQuery] = useState("");
  const [openID, setOpenID] = useState<string | null>(null);
  const [door, setDoor] = useState<{ slug: string; policy: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");

  // The join link is the organisation's door (/join/<slug>, join-door.tsx); its
  // profile is an administrator's to read.
  useEffect(() => {
    setOrigin(window.location.origin);
    if (!isAdmin) return;
    void api
      .getOrganisation()
      .then((org) => setDoor({ slug: org.slug, policy: org.join_policy || "on_request" }))
      .catch(() => undefined);
  }, [isAdmin]);

  const policy = door ? t(joinPolicyFact(door.policy)) : "";
  const link = door ? `${origin}/join/${door.slug}` : "";
  const tagsOf = (member: Member) =>
    member.roles.flatMap((id) => {
      const index = roles.findIndex((r) => r.id === id);
      return index < 0 ? [] : [{ label: roles[index].name, tone: roleLook(roles[index], index).tone }];
    });
  const needle = query.trim().toLowerCase();
  const shown = members.filter((m) => `${m.name} ${m.email}`.toLowerCase().includes(needle));
  const open = members.find((m) => m.membership_id === openID);
  const count = t("web.phone.members.count", { n: members.length });

  return (
    <>
      <PhonePageHead
        title={isAdmin ? t("web.phone.members.title") : t("access.view.requests_title")}
        sub={isAdmin ? [count, policy && `${t("core.dashboard.fact.join")}: ${policy}`].filter(Boolean).join(" · ") : undefined}
      />
      {isAdmin ? (
        <PhoneSegmented
          label={t("web.phone.members.title")}
          value={part}
          onChange={(key) => setPart(key as Part)}
          options={[
            { key: "members", label: t("web.phone.members.title") },
            { key: "requests", label: queue.length ? `${t("access.view.tab_requests")} · ${queue.length}` : t("access.view.tab_requests") },
            { key: "roles", label: t("web.phone.members.roles") },
          ]}
        />
      ) : null}
      {error ? (
        <Alert variant="danger" live>
          {error}
        </Alert>
      ) : null}

      {part === "members" ? (
        <>
          <PhoneSearch value={query} onChange={setQuery} placeholder={t("web.phone.search_people")} />
          {door ? (
            <section className="flex flex-col gap-2.5 rounded-[20px] border border-accent-border bg-accent-soft p-4 dark:border-accent/40">
              <span className="text-[13px] text-muted">
                {t("web.phone.members.invite_link")} · {t("core.dashboard.fact.join")}:{" "}
                <b className="font-bold text-foreground">{policy}</b>
              </span>
              <div className="flex gap-2">
                <span className="flex h-11 min-w-0 flex-1 items-center overflow-hidden rounded-xl border border-accent-border bg-surface px-3 font-mono text-xs font-semibold whitespace-nowrap text-muted dark:border-accent/40">
                  {link}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void navigator.clipboard.writeText(link).then(() => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    })
                  }
                  className="h-11 shrink-0 rounded-xl bg-accent px-3.5 text-[13px] font-bold text-on-accent"
                >
                  {copied ? t("join.message.copied") : t("web.phone.members.copy")}
                </button>
              </div>
            </section>
          ) : null}
          <PhoneLabel>{count}</PhoneLabel>
          <PhoneCard>
            {shown.length === 0 ? (
              <PhoneEmpty icon={<Users />} title={t("web.phone.members.none")} />
            ) : (
              shown.map((member) => (
                <PhonePersonRow
                  key={member.membership_id}
                  name={member.name || member.email}
                  sub={member.email}
                  initials={initialsOf(member.name || member.email)}
                  you={!!me && me.id === member.user_id}
                  tags={tagsOf(member)}
                  onClick={() => setOpenID(member.membership_id)}
                />
              ))
            )}
          </PhoneCard>
          <MemberInvitations roles={roles} />
        </>
      ) : part === "requests" ? (
        queue.length === 0 ? (
          <PhoneEmpty icon={<DoorOpen />} title={t("access.message.no_requests")} dashed />
        ) : (
          queue.map((request) => (
            <PhoneCard key={request.id} className="flex flex-col gap-3 p-4">
              <span className="flex min-w-0 items-center gap-3">
                <span className="grid size-[46px] shrink-0 place-items-center rounded-full border border-line bg-background-muted text-sm font-extrabold text-muted">
                  {initialsOf(request.name || request.email)}
                </span>
                <span className="flex min-w-0 flex-col gap-1">
                  <b className="truncate text-[15px] font-bold text-foreground">{request.name}</b>
                  <span className="truncate text-xs text-subtle">{request.email}</span>
                </span>
              </span>
              {request.message ? <p className="m-0 text-sm text-foreground">{request.message}</p> : null}
              {request.answers?.length ? (
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[13px]">
                  {request.answers.map((a) => (
                    <Fragment key={a.label}>
                      <dt className="text-subtle">{a.label}</dt>
                      <dd className="m-0 text-foreground">{a.value}</dd>
                    </Fragment>
                  ))}
                </dl>
              ) : null}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => onDecide(request, true)}
                  className="flex h-12 items-center justify-center gap-1.5 rounded-[14px] bg-accent text-sm font-bold text-on-accent disabled:opacity-60 [&>svg]:size-4"
                >
                  <Check aria-hidden />
                  {t("access.action.accept")}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => onDecide(request, false)}
                  className="flex h-12 items-center justify-center gap-1.5 rounded-[14px] bg-background-muted text-sm font-bold text-foreground disabled:opacity-60 [&>svg]:size-4"
                >
                  <X aria-hidden />
                  {t("access.action.decline")}
                </button>
              </div>
            </PhoneCard>
          ))
        )
      ) : (
        rolesPanel
      )}

      <PhoneSheet
        open={!!open}
        onOpenChange={(next) => !next && setOpenID(null)}
        title={
          open ? (
            <span className="flex items-center gap-3.5">
              <span className="grid size-[60px] shrink-0 place-items-center rounded-full border border-line bg-background-muted text-xl font-extrabold text-muted">
                {initialsOf(open.name || open.email)}
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="truncate">{open.name || open.email}</span>
                <span className="truncate text-[13px] font-normal text-subtle">{open.email}</span>
              </span>
            </span>
          ) : (
            ""
          )
        }
      >
        {open ? (
          <div className="flex flex-col gap-4 pt-2">
            <div className="overflow-hidden rounded-2xl border border-line bg-background-subtle">
              {[
                [t("web.phone.members.email"), open.email],
                [
                  t("web.phone.members.roles"),
                  tagsOf(open)
                    .map((tag) => tag.label)
                    .join(", ") || "—",
                ],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="flex min-h-[46px] items-center justify-between gap-3 border-b border-line px-3.5 text-[13px] last:border-b-0"
                >
                  <span className="text-subtle">{k}</span>
                  <b className="min-w-0 truncate text-end font-bold text-foreground">{v}</b>
                </div>
              ))}
            </div>
            <PhoneSettingsGroup
              title={t("web.phone.members.change_roles")}
              rows={roles
                .filter((r) => r.active)
                .map((role) => ({
                  label: role.name,
                  toggle: { on: open.roles.includes(role.id), onChange: () => onToggleRole(open, role.id) },
                }))}
            />
          </div>
        ) : null}
      </PhoneSheet>
    </>
  );
}
