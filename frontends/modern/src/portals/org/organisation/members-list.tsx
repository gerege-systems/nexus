"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// /org/settings/members («Ажилтан») on a wide screen: each member and the roles they hold, a chip per active role.
// Granting `admin` is asked about by the screen (onToggleRole); this list only draws the chips.

import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { initialsOf } from "@/shell/user-menu";
import { useI18n } from "@/shared/i18n";
import type { Member, Role } from "@/portals/org/organisation/members-phone";

export function MembersList({
  members,
  roles,
  onToggleRole,
}: {
  members: Member[];
  roles: Role[];
  onToggleRole: (member: Member, roleID: string) => void;
}) {
  const { t } = useI18n();
  return (
    <section className="overflow-hidden rounded-3xl border border-line bg-surface">
      <div className="border-b border-line px-6 py-5">
        <h2 className="text-base font-bold text-foreground">{t("access.view.members_title")}</h2>
        <p className="text-sm text-subtle">{t("access.view.members_hint")}</p>
      </div>
      <div className="divide-y divide-line">
        {members.map((member) => (
          <div key={member.membership_id} className="grid items-center gap-3 px-6 py-4 lg:grid-cols-[minmax(200px,1fr)_2fr]">
            <div className="flex min-w-0 items-center gap-3">
              <span aria-hidden className="initials grid size-10 shrink-0 place-items-center text-xs">
                {initialsOf(member.name || member.email)}
              </span>
              <div className="min-w-0">
                <strong className="block truncate text-sm text-foreground">
                  {member.name}
                  {member.is_admin && (
                    <span className="tone-violet ms-2 rounded-md bg-[var(--tone-soft)] px-1.5 py-px align-middle text-[11px] font-bold text-[var(--tone-ink)]">
                      {t("web.role.admin")}
                    </span>
                  )}
                </strong>
                <span className="block truncate text-xs text-subtle">{member.email}</span>
              </div>
            </div>
            <fieldset className="flex flex-wrap gap-2">
              <legend className="sr-only">{t("access.view.tab_roles")}</legend>
              {roles
                .filter((r) => r.active)
                .map((role) => (
                  <Checkbox
                    key={role.id}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-sm font-semibold",
                      member.roles.includes(role.id)
                        ? "border-accent-border bg-accent-soft text-accent-subtle-foreground dark:border-accent/40"
                        : "border-line text-muted",
                    )}
                    checked={member.roles.includes(role.id)}
                    onCheckedChange={() => onToggleRole(member, role.id)}
                    label={role.name}
                  />
                ))}
            </fieldset>
          </div>
        ))}
      </div>
    </section>
  );
}
