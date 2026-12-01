"use client";

/**
 * Which apps an organisation is allowed — every app, or a chosen list.
 *
 * One picker for the two places the console decides it: when an organisation
 * is opened (with "install" beside each app) and later from its page. The list
 * is the organisation store's own (GET /tenants/apps), so it offers exactly
 * what an organisation could install here. The server enforces the answer
 * everywhere an app is offered, installed, opened or drawn in a menu
 * (backend/internal/workspace/appinstall/allowed.go).
 */

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioItem } from "@/components/ui/radio-group";

import type { OrganisationApp } from "@/portals/admin/console/api";
import { useI18n } from "@/shared/i18n";

export interface AllowedAppsValue {
  all: boolean;
  allowed: string[];
}

export function AllowedAppsPicker({
  apps,
  value,
  onChange,
  install,
  onInstallChange,
  installed,
  titled = true,
}: {
  apps: OrganisationApp[];
  value: AllowedAppsValue;
  onChange: (next: AllowedAppsValue) => void;
  /** With these, each app also carries an "install" box (opening an organisation). */
  install?: string[];
  onInstallChange?: (next: string[]) => void;
  /** The organisation's installed apps, marked on the list (its page). */
  installed?: Record<string, boolean>;
  /** False where a dialog's own title already says what this is. */
  titled?: boolean;
}) {
  const { t } = useI18n();
  const isAllowed = (id: string) => value.all || value.allowed.includes(id);

  function toggleAllowed(id: string, on: boolean) {
    const allowed = on ? [...new Set([...value.allowed, id])] : value.allowed.filter((app) => app !== id);
    onChange({ all: false, allowed });
    // An app that is no longer allowed cannot be installed either.
    if (!on && install && onInstallChange) onInstallChange(install.filter((app) => app !== id));
  }

  function toggleInstall(id: string, on: boolean) {
    if (!install || !onInstallChange) return;
    onInstallChange(on ? [...new Set([...install, id])] : install.filter((app) => app !== id));
  }

  return (
    <fieldset className="space-y-3">
      <legend className={titled ? "text-sm font-medium text-foreground" : "sr-only"}>{t("cp.field.allowed_apps")}</legend>
      <RadioGroup
        value={value.all ? "all" : "chosen"}
        onValueChange={(mode) =>
          onChange(
            mode === "all"
              ? { all: true, allowed: value.allowed }
              : // Starting a list from "every app" starts from what is allowed now.
                { all: false, allowed: value.all ? apps.map((app) => app.id) : value.allowed },
          )
        }
        className="grid sm:grid-cols-2 gap-2"
      >
        {(["all", "chosen"] as const).map((mode) => (
          <RadioItem
            key={mode}
            value={mode}
            className={`border rounded-lg p-3 ${(value.all ? "all" : "chosen") === mode ? "border-accent bg-accent-soft" : "border-line"}`}
            label={
              <span className="text-xs font-semibold text-foreground">
                {mode === "all" ? t("cp.allowed_apps.all") : t("cp.allowed_apps.chosen")}
              </span>
            }
            description={mode === "all" ? t("cp.allowed_apps.all_hint") : t("cp.allowed_apps.chosen_hint")}
          />
        ))}
      </RadioGroup>

      {apps.length === 0 ? (
        <p className="m-0 text-xs text-muted">{t("cp.allowed_apps.none_offered")}</p>
      ) : (
        <ul className="m-0 p-0 list-none divide-y divide-line rounded-lg border border-line">
          {apps.map((app) => (
            <li key={app.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm text-foreground">
                  {app.name}
                  {app.default && <Badge tone="neutral">{t("cp.allowed_apps.default")}</Badge>}
                  {installed && app.id in installed && (
                    <Badge tone={installed[app.id] ? "success" : "neutral"}>
                      {installed[app.id] ? t("cp.field.installed") : t("cp.state.off")}
                    </Badge>
                  )}
                </span>
                <span className="block text-xs text-muted truncate">{app.slug}</span>
              </span>
              {!value.all && (
                <Checkbox
                  checked={isAllowed(app.id)}
                  onCheckedChange={(checked) => toggleAllowed(app.id, checked === true)}
                  label={t("cp.allowed_apps.allow")}
                />
              )}
              {install && (
                <Checkbox
                  checked={install.includes(app.id)}
                  disabled={!isAllowed(app.id)}
                  onCheckedChange={(checked) => toggleInstall(app.id, checked === true)}
                  label={t("cp.allowed_apps.install")}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {!value.all && installed && Object.keys(installed).some((id) => !isAllowed(id)) && (
        <p className="m-0 text-xs rounded-lg bg-warning-soft text-warning border border-warning-border px-3 py-2">
          {t("cp.allowed_apps.closing")}
        </p>
      )}
    </fieldset>
  );
}
