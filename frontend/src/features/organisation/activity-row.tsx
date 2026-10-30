/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// One entry of an organisation's trail, as the dashboard draws it: its mark,
// what happened, what it carried, who and when. Shared by the overview's
// recent list and the activity tab (app/(organisation)/organisation/dashboard).

import React from "react";
import { Activity, ChevronDown, LayoutGrid, LogIn, Pencil, ShieldCheck, UserPlus, X } from "lucide-react";

import { cn } from "@gerege-systems/ui";
import { auditAction, auditTarget } from "@/features/console/audit-action";
import { formatTime } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { KIND_TONE, activityKind, isNegative, type ActivityKind } from "@/shared/org-profile";
import type { Tone } from "@/shared/tones";
import { api } from "@/shell/api";
import { useTenants } from "@/shell/tenant-choices";
import { initialsOf } from "@/shell/user-menu";

type Entry = Awaited<ReturnType<typeof api.getOrganisationDashboard>>["activity"][number];

const toneOf = (action: string): Tone => (isNegative(action) ? "red" : KIND_TONE[activityKind(action)]);

/** An action's mark: its kind's icon on its kind's wash, a cross where something was taken away. */
export function Glyph({ action }: { action: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-[12px] bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-[18px]",
        `tone-${toneOf(action)}`,
      )}
    >
      {isNegative(action) ? <X /> : KIND_ICON[activityKind(action)]}
    </span>
  );
}

/** What happened, and to what, with the kind as a tag. */
export function What({ entry }: { entry: Entry }) {
  const { t } = useI18n();
  const kind = activityKind(entry.action);
  return (
    <span className={cn("flex min-w-0 flex-col gap-0.5", `tone-${toneOf(entry.action)}`)}>
      <b className="truncate text-sm text-foreground">{auditAction(entry.action, t)}</b>
      <span className="flex min-w-0 items-center gap-2 text-xs text-subtle">
        <span className="truncate">{auditTarget(entry, t) || "—"}</span>
        <span className="shrink-0 rounded-md bg-[var(--tone-soft)] px-[7px] py-px text-[11px] font-bold text-[var(--tone-ink)]">
          {t(`core.dashboard.kind.${kind}`)}
        </span>
      </span>
    </span>
  );
}

export function Who({ user }: { user: string }) {
  if (!user) return <span className="text-subtle">—</span>;
  return (
    <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
      <span aria-hidden className="initials grid size-7 shrink-0 place-items-center text-[11px]">
        {initialsOf(user)}
      </span>
      <span className="truncate">{user}</span>
    </span>
  );
}

const KIND_ICON: Record<ActivityKind, React.ReactNode> = {
  app: <LayoutGrid />,
  members: <UserPlus />,
  access: <ShieldCheck />,
  profile: <Pencil />,
  auth: <LogIn />,
  other: <Activity />,
};

export function Row({ entry, open, onToggle }: { entry: Entry; open: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  const time = formatTime(entry.created_at);
  const details: [string, string][] = [
    ...(entry.target_type ? [[t("core.dashboard.detail.target_type"), entry.target_type] as [string, string]] : []),
    ...(entry.target_id ? [[t("core.dashboard.detail.target"), entry.target_id] as [string, string]] : []),
    ...Object.entries(entry.details ?? {}).map(
      ([key, value]) => [key, typeof value === "string" ? value : JSON.stringify(value)] as [string, string],
    ),
  ];
  return (
    <div
      className={cn(
        "border-t border-line",
        `tone-${toneOf(entry.action)}`,
        open && "bg-[#fbfcff] shadow-[inset_3px_0_0_var(--tone-fg)] dark:bg-background-subtle",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="grid w-full grid-cols-[40px_minmax(0,1fr)_20px] items-center gap-3.5 px-5 py-3 text-start md:grid-cols-[40px_minmax(0,1fr)_170px_70px_20px] lg:grid-cols-[40px_minmax(0,1fr)_minmax(0,1.2fr)_170px_70px_20px]"
      >
        <Glyph action={entry.action} />
        <What entry={entry} />
        <Summary entry={entry} />
        <span className="max-md:hidden">
          <Who user={entry.user} />
        </span>
        <span className="text-end text-xs font-semibold text-subtle max-md:hidden">{time}</span>
        <ChevronDown className={cn("org-ghost size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open ? (
        <div className="ms-[74px] me-5 mb-3.5 grid grid-cols-2 gap-4 rounded-[14px] border border-[var(--tone-line)] bg-surface px-4 py-3 max-sm:mx-4 md:grid-cols-4">
          <span className="flex flex-col gap-[3px] md:hidden">
            <span className="org-faint text-[11px] font-bold">{t("core.dashboard.field.who")}</span>
            <span className="text-xs font-semibold text-foreground">
              {entry.user || "—"} · <span className="font-mono">{time}</span>
            </span>
          </span>
          {details.map(([key, value]) => (
            <span key={key} className="flex min-w-0 flex-col gap-[3px]">
              <span className="org-faint text-[11px] font-bold">{key}</span>
              <span className="truncate font-mono text-xs font-semibold text-foreground" title={value}>
                {value}
              </span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * What the entry carried, in words: the details are ids and codes, so a switch
 * reads as the two organisations' names (the switcher's own list) and an app
 * change as its slug and version. Wide screens only — the row's details, a
 * click away, hold everything on a narrow one.
 */
function Summary({ entry }: { entry: Entry }) {
  const { tenants } = useTenants(true);
  const details = entry.details ?? {};
  const text = (key: string) => (typeof details[key] === "string" ? (details[key] as string) : "");
  const nameOf = (id: string) => tenants?.find((tenant) => tenant.id === id)?.name || "…";
  const parts =
    text("from") || text("to")
      ? [`${nameOf(text("from"))} → ${nameOf(text("to"))}`]
      : [text("app_slug") || text("slug"), text("version") && `v${text("version")}`, text("email"), text("method")];
  const line = parts.filter(Boolean).join(" · ");
  return (
    <span className="truncate text-xs text-subtle max-lg:hidden" title={line}>
      {line}
    </span>
  );
}
