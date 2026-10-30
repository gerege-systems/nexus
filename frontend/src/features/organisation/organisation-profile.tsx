"use client";

import React, { useCallback, useEffect, useState } from "react";
import { api } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/permissions";
import { JoinDoor } from "@/features/organisation/join-door";
import { Alert, Button, Select, SelectContent, SelectItem, SelectTrigger, Spinner, cn } from "@gerege-systems/ui";
import { AlertTriangle, Check, RefreshCw } from "lucide-react";
import { profileCompleteness } from "@/shared/org-profile";

// Radix Select refuses an empty-string item value, so "no parent" is carried
// under a sentinel and translated back to "" on the way to the draft.
const NO_PARENT = "__none__";

/**
 * The organisation as it is, rather than as it is labelled.
 *
 * The name in the sidebar has always existed; none of the rest has, and every
 * app that has to print who this organisation is — a signed document, an
 * invoice, a request to a ministry — has been going without it.
 */
type Organisation = Awaited<ReturnType<typeof api.getOrganisation>>;

// Grouped the way somebody fills them in, not the way they are stored.
const GROUPS: Array<{ title: string; fields: Array<{ key: keyof Organisation; label: string; placeholder?: string }> }> = [
  {
    title: "core.group.identity",
    fields: [
      { key: "name", label: "core.field.name" },
      { key: "legal_name", label: "core.field.legal_name" },
      { key: "registration_number", label: "core.field.registration_number", placeholder: "1234567" },
      { key: "tax_number", label: "core.field.tax_number", placeholder: "1234567" },
    ],
  },
  {
    title: "core.group.address",
    fields: [
      { key: "province", label: "core.field.province" },
      { key: "district", label: "core.field.district" },
      { key: "khoroo", label: "core.field.khoroo" },
      { key: "address_line", label: "core.field.address_line" },
      { key: "postal_code", label: "core.field.postal_code", placeholder: "14200" },
    ],
  },
  {
    title: "core.group.contact",
    fields: [
      { key: "phone", label: "base.field.phone", placeholder: "+976 ····-····" },
      { key: "email", label: "base.field.email", placeholder: "info@…" },
      { key: "website", label: "core.field.website", placeholder: "https://" },
      { key: "logo_url", label: "core.field.logo_url", placeholder: "https://…/logo.png" },
    ],
  },
  {
    title: "core.group.defaults",
    fields: [
      { key: "timezone", label: "core.field.timezone", placeholder: "Asia/Ulaanbaatar" },
      { key: "locale", label: "base.field.language", placeholder: "mn" },
      { key: "currency", label: "core.field.currency", placeholder: "MNT" },
    ],
  },
];

export default function OrganisationPage() {
  const { t } = useI18n();
  const { isAdmin: canManage } = useAccess();
  const [organisation, setOrganisation] = useState<Organisation | null>(null);
  // Only organisations this person belongs to can be offered: the server will
  // refuse any other, and a selector full of choices that all fail is worse
  // than a short one.
  const [candidates, setCandidates] = useState<Array<{ id: string; name: string }>>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const [current, mine] = await Promise.all([api.getOrganisation(), api.getTenants().catch(() => null)]);
      setOrganisation(current);
      setCandidates((mine?.tenants || []).filter((x) => x.id !== current.tenant_id).map((x) => ({ id: x.id, name: x.name })));
    } catch (err) {
      setMessage({ type: "error", text: describeError(err, t, t("base.message.error")) });
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  // Only what was touched is sent. The server merges field by field, so an
  // edit to a phone number cannot blank a registration number.
  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await api.updateOrganisation(draft);
      setDraft({});
      await load();
      setMessage({ type: "success", text: t("core.message.saved") });
    } catch (err) {
      setMessage({ type: "error", text: describeError(err, t, t("base.message.error")) });
    } finally {
      setSaving(false);
    }
  };

  // What the register holds, rather than what somebody typed once. Deliberately
  // a button: it overwrites fields an administrator can see on the screen in
  // front of them, and doing that on a timer would mean Tuesday's edit quietly
  // disappearing on Wednesday.
  const syncFromCore = async () => {
    setSyncing(true);
    setMessage(null);
    try {
      await api.syncOrganisationFromCore();
      setDraft({});
      await load();
      setMessage({ type: "success", text: t("core.message.core_synced") });
    } catch (err) {
      setMessage({ type: "error", text: describeError(err, t, t("base.message.error")) });
    } finally {
      setSyncing(false);
    }
  };

  if (!organisation) {
    if (message?.type === "error") {
      return (
        <Alert variant="danger" live>
          {message.text}
        </Alert>
      );
    }
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-muted text-sm" role="status">
        <Spinner size="md" decorative /> {t("base.message.loading")}
      </div>
    );
  }

  const value = (key: keyof Organisation) => draft[key] ?? (organisation[key] as string) ?? "";
  // The aside counts what is on screen, edits included, so it moves as you type.
  const progress = profileCompleteness({ ...organisation, ...draft } as Organisation);
  const changes = Object.keys(draft).length;

  // The dashboard's «Профайл» tab scrolls here (?#organisation-profile).
  return (
    <div id="organisation-profile" className="grid scroll-mt-6 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex min-w-0 flex-col gap-4">
        {message && (
          <Alert variant={message.type === "error" ? "danger" : "success"} live dismissible onDismiss={() => setMessage(null)}>
            {message.text}
          </Alert>
        )}
        {!canManage && <Alert variant="info">{t("base.message.admin_only_edit")}</Alert>}

        {canManage && (
          <div
            className={cn(
              "flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 text-[13px]",
              value("registration_number")
                ? "border-line bg-surface text-muted"
                : "tone-amber border-[var(--tone-line)] bg-[var(--tone-soft)] text-[var(--tone-ink)]",
            )}
          >
            {value("registration_number") ? (
              <RefreshCw className="size-4 shrink-0 text-accent" aria-hidden />
            ) : (
              <AlertTriangle className="size-4 shrink-0" aria-hidden />
            )}
            <span className="min-w-0 flex-1">
              {value("registration_number") ? (
                t("core.hint.core_sync")
              ) : (
                <>
                  <b>{t("core.profile.banner_b")}</b> {t("core.profile.banner_d")}
                </>
              )}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => void syncFromCore()}
              loading={syncing}
              disabled={!value("registration_number")}
              title={t("core.hint.core_sync")}
              leadingIcon={<RefreshCw />}
            >
              {t("core.action.core_sync")}
            </Button>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {GROUPS.map((group) => (
            <section key={group.title} className="flex flex-col gap-3 rounded-[22px] border border-line bg-surface p-5">
              <h2 className="text-[15px] font-bold text-foreground">{t(group.title)}</h2>
              {group.fields.map((field) => {
                const current = value(field.key);
                return (
                  <label key={field.key} className="flex flex-col gap-1.5">
                    <span className="text-xs font-bold text-muted">{t(field.label)}</span>
                    <input
                      value={current}
                      placeholder={field.placeholder}
                      disabled={!canManage}
                      onChange={(e) => setDraft((d) => ({ ...d, [field.key]: e.target.value }))}
                      className={cn(
                        "h-[42px] rounded-[12px]! border border-[#e3e8f2] bg-surface px-3 text-sm font-semibold text-foreground outline-none placeholder:font-medium placeholder:text-[#b4bbd0] focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-70 dark:border-line",
                        !current && group.title !== "core.group.defaults" && "org-field-empty",
                      )}
                    />
                  </label>
                );
              })}
              {group.title === "core.group.defaults" ? (
                <p className="text-xs leading-normal text-subtle">{t("core.profile.defaults_note")}</p>
              ) : null}
            </section>
          ))}

          {/* Kept apart from the grouped fields, and last: it is the one field on
          this screen that names somebody else, and it is a statement about the
          world rather than a setting — recording it grants nothing and changes
          nothing about what this organisation can see. */}
          <section className="flex flex-col gap-3 rounded-[22px] border border-line bg-surface p-5">
            <h2 className="text-[15px] font-bold text-foreground">{t("core.group.affiliation")}</h2>
            <p className="text-xs leading-normal text-subtle">{t("core.message.parent_hint")}</p>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="org-parent" className="text-xs font-bold text-muted">
                {t("core.field.parent_organisation")}
              </label>
              <Select
                value={draft.parent_tenant_id ?? organisation.parent_tenant_id ?? NO_PARENT}
                disabled={!canManage}
                onValueChange={(next) => setDraft((d) => ({ ...d, parent_tenant_id: next === NO_PARENT ? "" : next }))}
              >
                <SelectTrigger id="org-parent" />
                <SelectContent>
                  <SelectItem value={NO_PARENT}>{t("core.state.independent")}</SelectItem>
                  {/* The organisation currently recorded stays on offer even if the
                    person has since left it, or the selector would silently read
                    as "independent" and the next save would make that true. */}
                  {organisation.parent_tenant_id && !candidates.some((c) => c.id === organisation.parent_tenant_id) && (
                    <SelectItem value={organisation.parent_tenant_id}>{organisation.parent_name}</SelectItem>
                  )}
                  {candidates.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </section>
        </div>

        {/* Хаалга: хүн яаж орох вэ (админ батлах эсвэл шууд), QR, нэмэлт
            маягт — нэг картад, өөрийн хадгалах товчтой. Жагсаалт нь дээрх
            draft-ийн талбар биш, QR нь хуудсыг харж буй бүх хүнд хэрэгтэй. */}
        <JoinDoor
          slug={organisation.slug}
          name={organisation.name}
          fields={organisation.join_fields || []}
          policy={organisation.join_policy || "on_request"}
          canManage={canManage}
        />
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-4">
        <section className="flex flex-col gap-3.5 rounded-[22px] border border-line bg-surface p-5">
          <div className="flex items-center gap-3.5">
            <span
              className="grid size-16 shrink-0 place-items-center rounded-full"
              style={{
                background: `conic-gradient(${progress.filled === progress.total ? "#0f9e8a" : "#e58a00"} 0 ${progress.percent}%, var(--background-muted) ${progress.percent}% 100%)`,
              }}
            >
              <span className="grid size-12 place-items-center rounded-full bg-surface text-sm font-extrabold text-foreground">
                {progress.percent}%
              </span>
            </span>
            <span className="flex flex-col gap-0.5">
              <b className="text-[15px] text-foreground">{t("core.profile.completeness")}</b>
              <span className="text-xs text-subtle">{t("core.profile.filled", { total: progress.total, n: progress.filled })}</span>
            </span>
          </div>
          <ul className="flex flex-col gap-0.5">
            {progress.items.map((item) => (
              <li
                key={item.id}
                className={cn("flex items-center gap-2.5 px-1 py-[7px] text-[13px]", item.done ? "org-faint" : "text-foreground")}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-[18px] shrink-0 place-items-center rounded-full border-[1.5px] text-white",
                    item.done ? "border-[#0f9e8a] bg-[#0f9e8a]" : "border-[#fbe3b8] bg-surface dark:border-line-strong",
                  )}
                >
                  {item.done ? <Check className="size-2.5" strokeWidth={3.5} /> : null}
                </span>
                {t(item.label)}
              </li>
            ))}
          </ul>
        </section>

        {canManage && (
          <section className="flex flex-col gap-2.5 rounded-[22px] border border-line bg-surface p-4">
            <span className="text-xs text-subtle">
              {changes ? t("core.profile.changes", { n: changes }) : t("core.profile.no_changes")}
            </span>
            <Button className="h-11 w-full rounded-full" onClick={() => void save()} loading={saving} disabled={changes === 0}>
              {saving ? t("base.message.saving") : t("base.action.save")}
            </Button>
            {changes > 0 && (
              <Button variant="ghost" className="w-full rounded-full" onClick={() => setDraft({})}>
                {t("base.action.cancel")}
              </Button>
            )}
            <span className="org-faint text-[11px] leading-normal">{t("core.profile.save_note")}</span>
          </section>
        )}
      </aside>
    </div>
  );
}
