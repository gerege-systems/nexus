"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Дүр ба эрх»'s roles and a new one (app/(organisation)/org/[org]/settings/access): on a computer the right panel
// (shared/board-side), beside the role's rights; elsewhere the column before them.

import React, { useId } from "react";
import { Info, Plus } from "lucide-react";

import { cn } from "@/lib/utils";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BoardSide, useBoardSide } from "@/shared/board-side";
import { useI18n } from "@/shared/i18n";
import { roleLook, type Role } from "./members-phone";

type NewRole = { code: string; name: string; description: string };

export function RolesAside({
  roles,
  selected,
  onSelect,
  newRole,
  onNewRole,
  onCreate,
  saving,
}: {
  roles: Role[];
  selected: string;
  onSelect: (id: string) => void;
  newRole: NewRole;
  onNewRole: (next: NewRole) => void;
  onCreate: () => void;
  saving: boolean;
}) {
  const { t } = useI18n();
  const id = useId();
  const slot = useBoardSide();
  const aside = (
    <aside className="flex flex-col gap-3">
      <section className="flex flex-col gap-1 rounded-3xl border border-line bg-surface p-2">
        <span className="flex items-center justify-between px-3 pt-2.5 pb-1.5">
          <b className="text-sm text-foreground">{t("access.view.roles_list")}</b>
          <span className="org-faint font-mono text-xs font-semibold">{roles.length}</span>
        </span>
        {roles.map((role, index) => {
          const on = selected === role.id,
            look = roleLook(role, index);
          return (
            <button
              key={role.id}
              type="button"
              aria-pressed={on}
              onClick={() => onSelect(role.id)}
              className={cn(
                "flex items-center gap-3 rounded-2xl border p-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring",
                on ? "border-accent-border bg-accent-soft dark:border-accent/40" : "border-transparent hover:bg-background-subtle",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-[12px] bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-[18px]",
                  `tone-${look.tone}`,
                )}
              >
                {look.icon}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                <span className="flex items-center justify-between gap-2">
                  <b className={cn("truncate text-sm", on ? "text-accent-subtle-foreground" : "text-foreground")}>{role.name}</b>
                  <code className="org-faint shrink-0 font-mono text-[11px] font-semibold">{role.code}</code>
                </span>
                <span className="truncate text-xs text-subtle">
                  {role.code === "admin"
                    ? t("access.message.role_meta_admin")
                    : `${t("access.message.role_summary", { count: role.permissions.length })} · ${role.active ? t("base.state.active") : t("base.state.inactive")}`}
                </span>
              </span>
            </button>
          );
        })}
      </section>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onCreate();
        }}
        className="flex flex-col gap-2.5 rounded-3xl border border-line bg-surface p-4"
      >
        <span className="flex items-center gap-2.5">
          <span aria-hidden className="grid size-[30px] place-items-center rounded-[9px] bg-accent-soft text-accent [&>svg]:size-4">
            <Plus />
          </span>
          <h2 className="text-sm font-bold text-foreground">{t("access.view.create_role")}</h2>
        </span>
        <Field>
          <FieldLabel htmlFor={`${id}-code`}>{t("access.field.code")}</FieldLabel>
          <Input
            id={`${id}-code`}
            required
            value={newRole.code}
            onChange={(e) => onNewRole({ ...newRole, code: e.target.value })}
            placeholder={t("access.field.code_placeholder")}
            className="font-mono"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-name`}>{t("access.field.name")}</FieldLabel>
          <Input
            id={`${id}-name`}
            required
            value={newRole.name}
            onChange={(e) => onNewRole({ ...newRole, name: e.target.value })}
            placeholder={t("access.field.name_placeholder")}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-description`}>{t("access.field.description")}</FieldLabel>
          <Textarea
            id={`${id}-description`}
            value={newRole.description}
            onChange={(e) => onNewRole({ ...newRole, description: e.target.value })}
            placeholder={t("access.field.description_placeholder")}
            rows={2}
          />
        </Field>
        <button
          type="submit"
          disabled={saving}
          className="motion-press inline-flex h-10 items-center justify-center gap-2 rounded-full bg-accent-soft text-sm font-bold text-accent-subtle-foreground disabled:opacity-60 [&>svg]:size-4"
        >
          <Plus aria-hidden />
          {t("access.action.create_role")}
        </button>
      </form>
      <p className="flex gap-2.5 rounded-2xl border border-dashed border-line bg-surface px-3.5 py-3 text-xs leading-normal text-subtle dark:border-line-strong">
        <Info className="org-faint mt-px size-4 shrink-0" aria-hidden />
        <span>
          {t("access.message.additive")
            .split("{strong}")
            .flatMap((part, i) =>
              i
                ? [
                    <b key={i} className="text-foreground">
                      {t("access.message.additive_strong")}
                    </b>,
                    part,
                  ]
                : [part],
            )}
        </span>
      </p>
    </aside>
  );
  return slot ? (
    <BoardSide title={t("access.view.roles_list")} sub={t("access.view.create_role")}>
      {aside}
    </BoardSide>
  ) : (
    aside
  );
}
