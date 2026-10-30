"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The console's Хянах самбар in the user dashboard's design: the figures as
// stat cards, then the trail in the home's own activity card
// (features/home/cards). The operator's account — name, password, eID — is
// Тохиргоо › Бүртгэл (/cp/config/account), as a person's is theirs.

import Link from "next/link";
import { Activity, BadgeCheck, LogIn, ShieldCheck, UserCog } from "lucide-react";

import { ActivityCard } from "@/features/home/cards";
import { StatCard } from "@/shared/card-parts";
import { formatMoment } from "@/shared/datetime";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import type { ProfileDashboard } from "@/shell/api";
import type { MyActivity } from "./api";

/** The console's answer in the shape the home's activity card reads. */
function asDashboard(data: MyActivity): ProfileDashboard {
  return {
    account: { ...data.account, workspace_kind: "none" },
    last_login_at: data.account.last_login_at,
    eid_linked: data.account.eid_linked,
    actions_last_7_days: data.actions_last_7_days,
    activity: data.activity.map((entry) => ({
      id: entry.id,
      action: entry.action,
      target_type: entry.target_type,
      target_id: entry.target_id,
      details: {},
      created_at: entry.created_at,
      // Who or what the target is, in words (auditTarget reads it); the console names its targets.
      target_name: entry.target_name,
    })),
  } as ProfileDashboard;
}

export function OperatorOverview({ data, onActivity }: { data: MyActivity; onActivity: () => void }) {
  const { t } = useI18n();
  const { account } = data;
  // The console dictionary (shared/i18n/addons/cp) is registered with the console, not typed with the core.
  const k = (key: string) => t(key as TranslationKey);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard index={0} tone="blue" icon={<Activity />} label={k("cp.profile.actions_7d")} value={data.actions_last_7_days} />
        <StatCard index={1} tone="violet" icon={<ShieldCheck />} label={k("cp.field.role")} value={k(`cp.role.${account.role}`)} />
        <StatCard
          index={2}
          tone={account.eid_linked ? "teal" : "amber"}
          icon={<BadgeCheck />}
          label={k("cp.profile.eid")}
          value={account.eid_linked ? k("cp.profile.eid_linked") : k("cp.profile.eid_not_linked")}
        />
        <StatCard
          index={3}
          tone="sky"
          icon={<LogIn />}
          label={k("cp.profile.last_login")}
          value={<span className="text-base">{account.last_login_at ? formatMoment(account.last_login_at) : "—"}</span>}
        />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ActivityCard dashboard={asDashboard(data)} error="" onSeeAll={onActivity} />
        <Link
          href="/cp/config/account"
          className="motion-press flex items-center gap-3 rounded-3xl border border-line bg-surface p-5 hover:bg-surface-hover"
        >
          <span aria-hidden className="tone-tile tone-violet grid size-10 place-items-center rounded-[12px] [&_svg]:size-[18px]">
            <UserCog />
          </span>
          <span className="flex min-w-0 flex-col">
            <b className="text-sm text-foreground">{k("cp.section.account")}</b>
            <span className="truncate text-xs text-subtle">{account.email}</span>
          </span>
        </Link>
      </div>
    </div>
  );
}

export function OperatorActivity({ data }: { data: MyActivity }) {
  return <ActivityCard dashboard={asDashboard(data)} error="" full />;
}
