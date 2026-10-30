"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState } from "react";

import { Alert, Button, Select, SelectContent, SelectItem, SelectTrigger, Skeleton } from "@gerege-systems/ui";
import { JoinDoor } from "@/features/organisation/join-door";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { intlChoices } from "@/shared/intl-choices";
import { LOCALES, useI18n, type TranslationKey } from "@/shared/i18n";
import type { Organisation } from "@/shared/org-profile";
import { api } from "@/shell/api";
import { useAccess } from "@/shell/permissions";

const DEFAULTS: { key: "timezone" | "locale" | "currency"; label: TranslationKey }[] = [
  { key: "timezone", label: "core.field.timezone" },
  { key: "locale", label: "base.field.language" },
  { key: "currency", label: "core.field.currency" },
];

/**
 * The organisation's «Тохиргоо» › «Ерөнхий»: how it works rather than who it is
 * — its defaults (time zone, language, currency for those who set none) and its
 * door (how people join). The record stays on the dashboard's «Профайл»
 * (features/organisation/organisation-profile). An administrator's, as the
 * record's editing is.
 */
export function OrganisationSettings() {
  const { t, availableLocales } = useI18n();
  const { isAdmin } = useAccess();
  const organisation = useResource(async () => (await api.getOrganisation()) as Organisation, {
    initial: null as Organisation | null,
  });
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const org = organisation.data;
  // The record above is read-only to a manager; these are an administrator's alone, as their API is.
  if (!isAdmin) return null;
  if (!org) return <Skeleton variant="card" className="h-64" />;

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      await api.updateOrganisation(draft);
      organisation.setData((current) => (current ? { ...current, ...draft } : current));
      setDraft({});
      setMessage({ tone: "success", text: t("core.message.saved") });
    } catch (err) {
      setMessage({ tone: "danger", text: describeError(err, t) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-3 rounded-[22px] border border-line bg-surface p-5">
        <h2 className="text-[15px] font-bold text-foreground">{t("core.group.defaults")}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {DEFAULTS.map((field) => {
            const value = draft[field.key] ?? (org[field.key] as string) ?? "";
            const options =
              field.key === "locale"
                ? LOCALES.filter((locale) => availableLocales.includes(locale.code)).map((locale) => ({
                    value: locale.code,
                    label: locale.label,
                  }))
                : intlChoices(field.key, value);
            return (
              <label key={field.key} className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
                {t(field.label)}
                <Select value={value} onValueChange={(next) => setDraft((d) => ({ ...d, [field.key]: next }))}>
                  <SelectTrigger aria-label={t(field.label)} />
                  <SelectContent className="max-h-72">
                    {options.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            );
          })}
        </div>
        <p className="text-xs leading-normal text-subtle">{t("core.profile.defaults_note")}</p>
        {message ? (
          <Alert variant={message.tone} live>
            {message.text}
          </Alert>
        ) : null}
        <Button
          className="justify-self-start self-start rounded-full"
          onClick={() => void save()}
          loading={saving}
          disabled={!Object.keys(draft).length}
        >
          {t("base.action.save")}
        </Button>
      </section>
      <JoinDoor slug={org.slug} name={org.name} fields={org.join_fields || []} policy={org.join_policy || "on_request"} canManage />
    </div>
  );
}
