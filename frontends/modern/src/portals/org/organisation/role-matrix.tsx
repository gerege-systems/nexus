"use client";

import { Fragment, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/components/ui/toast";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import type { Permission, Role } from "./members-phone";

/**
 * Every role against every permission at once: a row per permission (by app), a column per role,
 * a box in each cell. Changes collect across roles and are saved together, one request a role
 * (PUT the role's permissions, as the role editor does). The administrator holds everything and
 * is not edited here, as there.
 */
export function RoleMatrix({ roles, groups, onSaved }: { roles: Role[]; groups: [string, Permission[]][]; onSaved: () => Promise<void> }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const of = (role: Role) => draft[role.id] ?? role.permissions;
  const toggle = (role: Role, code: string) =>
    setDraft((all) => {
      const now = all[role.id] ?? role.permissions;
      return { ...all, [role.id]: now.includes(code) ? now.filter((x) => x !== code) : [...now, code] };
    });
  const changed = Object.keys(draft);
  const appName = (app: string) => {
    const key = `access.app.${app}`;
    const text = t(key);
    return text === key ? app : text;
  };

  async function save() {
    setSaving(true);
    setError("");
    try {
      for (const id of changed) await api.setRolePermissions(id, draft[id]);
      setDraft({});
      await onSaved();
      toast({ title: t("access.message.saved"), variant: "success" });
    } catch (e) {
      setError(describeError(e, t, t("access.message.error_save")));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-6 py-5">
        <div>
          <h2 className="text-base font-bold text-foreground">{t("access.view.matrix_title")}</h2>
          <p className="text-sm text-subtle">{t("access.view.matrix_hint")}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" disabled={changed.length === 0 || saving} onClick={() => setDraft({})}>
            {t("base.action.cancel")}
          </Button>
          <Button disabled={changed.length === 0} loading={saving} onClick={() => void save()}>
            {t("base.action.save")}
          </Button>
        </div>
      </div>
      {error && (
        <div className="px-6 pt-4">
          <Alert variant="danger" live>
            {error}
          </Alert>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-surface px-6 py-3 text-start text-xs font-bold text-subtle">
                {t("access.view.matrix_permission")}
              </th>
              {roles.map((role) => (
                <th key={role.id} scope="col" className="min-w-28 px-3 py-3 text-center text-sm font-bold text-foreground">
                  {role.name}
                  <span className="block font-mono text-[11px] font-normal text-subtle">{role.code}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map(([app, permissions]) => (
              <Fragment key={app}>
                <tr>
                  <th
                    colSpan={roles.length + 1}
                    scope="colgroup"
                    className="sticky left-0 bg-background-subtle px-6 py-2 text-start text-[11px] font-extrabold tracking-[0.08em] text-subtle uppercase"
                  >
                    {appName(app)}
                  </th>
                </tr>
                {permissions.map((permission) => (
                  <tr key={permission.code} className="border-t border-line">
                    <th scope="row" className="sticky left-0 z-10 bg-surface px-6 py-2.5 text-start font-semibold text-foreground">
                      {permission.name}
                      <span className="block font-mono text-[11px] font-normal text-subtle">{permission.code}</span>
                    </th>
                    {roles.map((role) => (
                      <td key={role.id} className="px-3 py-2.5 text-center">
                        <span className="inline-flex justify-center">
                          <Checkbox
                            checked={role.code === "admin" || of(role).includes(permission.code)}
                            disabled={role.code === "admin" || saving}
                            onCheckedChange={() => toggle(role, permission.code)}
                            aria-label={`${role.name}: ${permission.name}`}
                          />
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
