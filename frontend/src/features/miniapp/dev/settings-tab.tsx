"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState, type ReactNode } from "react";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Textarea,
  cn,
  toast,
} from "@gerege-systems/ui";
import { Code2, Lock, RefreshCw, Save, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { CATEGORIES, CHANNELS, SCOPES, kindOf, miniappApi, type DevApp } from "@/features/miniapp/api/miniapp";
import { appear } from "@/shared/motion";
import { IconChip } from "../parts";
import {
  codeOf,
  describeMiniappError,
  isDirty,
  isEditable,
  isSensitiveEditable,
  issuesByField,
  issuesOf,
  toPatch,
  toValues,
  touchesSensitive,
  validateSettings,
  type SettingsField,
  type SettingsValues,
} from "../form";

/**
 * The fields a developer may PATCH, in three cards: how the app looks, where it
 * lives and what it asks for, and who stands behind it.
 *
 * Two rules from the module shape the screen rather than just its errors. An
 * app in review or suspended is frozen — the operator is looking at a
 * particular version — so every field is read-only and says why. And the
 * middle card is what review approved: editable in draft or after a
 * rejection, locked with a padlock once approved, because an approved app that
 * could point itself at a new origin would be an app nobody reviewed.
 *
 * `version` is the optimistic lock. The form remembers the version it started
 * from; a save against any other is refused (409 version_conflict) and the
 * screen offers the newer copy rather than quietly overwriting somebody else's
 * edit with this one.
 */
export function SettingsTab({
  app,
  manage,
  onChange,
  reload,
}: {
  app: DevApp;
  manage: boolean;
  onChange: (app: DevApp) => void;
  reload: () => Promise<DevApp | null>;
}) {
  const { t } = useI18n();
  // The app the form started from. A newer copy from elsewhere on the screen (a
  // rotation, a manifest check) replaces it only while the form is clean — an
  // edit in progress keeps its base, and finds out at save time.
  const [base, setBase] = useState(app);
  const [values, setValues] = useState<SettingsValues>(() => toValues(app));
  const [errors, setErrors] = useState<Partial<Record<SettingsField, string>>>({});
  const [conflict, setConflict] = useState(false);
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);

  // The copy last handed down, to notice when a new one arrives.
  const [received, setReceived] = useState(app);

  const dirty = isDirty(base, values);
  if (app !== received) {
    setReceived(app);
    if (!dirty && !conflict && (app.id !== base.id || app.version !== base.version)) {
      setBase(app);
      setValues(toValues(app));
    }
  }

  const editable = manage && isEditable(app);
  const sensitive = editable && isSensitiveEditable(app);

  function set<K extends SettingsField>(field: K, value: SettingsValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  }

  function reset(to: DevApp) {
    setBase(to);
    setValues(toValues(to));
    setErrors({});
    setConflict(false);
    setFailure("");
  }

  async function save() {
    const local = validateSettings(values, kindOf(app));
    if (Object.keys(local).length > 0) {
      setErrors(Object.fromEntries(Object.entries(local).map(([field, key]) => [field, t(key)])));
      setFailure(t("miniapp.settings.check_fields"));
      return;
    }
    const patch = toPatch(base, values);
    if (Object.keys(patch).length === 0) return;
    setSaving(true);
    setFailure("");
    try {
      const saved = await miniappApi.update(base.id, base.version, patch);
      reset(saved);
      onChange(saved);
      toast({
        variant: "success",
        title: t("miniapp.settings.saved"),
        description:
          touchesSensitive(patch) && base.manifest_checked_at
            ? t("miniapp.settings.saved_recheck")
            : t("miniapp.editor.version", { version: saved.version }),
      });
    } catch (err) {
      if (codeOf(err) === "version_conflict") {
        setConflict(true);
      } else {
        const byField = issuesByField(issuesOf(err));
        if (Object.keys(byField).length > 0) setErrors(byField as Partial<Record<SettingsField, string>>);
        setFailure(describeMiniappError(err, t));
      }
    } finally {
      setSaving(false);
    }
  }

  async function takeTheirs() {
    const fresh = await reload();
    if (fresh) reset(fresh);
  }

  const field = (name: SettingsField) => ({
    value: values[name] as string,
    error: errors[name],
    onChange: (event: { target: { value: string } }) => set(name, event.target.value),
  });

  return (
    <form
      className="space-y-4 pb-2"
      noValidate
      aria-label={t("miniapp.tab.settings")}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      {conflict ? (
        <Alert variant="warning" live title={t("miniapp.settings.conflict_title")}>
          <p>{t("miniapp.settings.conflict_body")}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-3"
            leadingIcon={<RefreshCw aria-hidden />}
            onClick={() => void takeTheirs()}
          >
            {t("miniapp.settings.conflict_reload")}
          </Button>
        </Alert>
      ) : null}
      {!manage ? <Alert variant="info">{t("miniapp.dev.manage_hint")}</Alert> : null}
      {manage && !isEditable(app) ? (
        <Alert variant="info">
          {t(app.review_status === "in_review" ? "miniapp.settings.locked_review" : "miniapp.settings.locked_suspended")}
        </Alert>
      ) : null}

      <Section index={0} icon={<Sparkles />} title={t("miniapp.settings.look_title")} subtitle={t("miniapp.settings.look_subtitle")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t("miniapp.field.name")} maxLength={40} disabled={!editable} {...field("name")} />
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-foreground">{t("miniapp.field.category")}</p>
            <Select value={values.category} onValueChange={(value) => set("category", value)} disabled={!editable}>
              <SelectTrigger aria-label={t("miniapp.field.category")} tone={errors.category ? "error" : "default"} />
              <SelectContent>
                {CATEGORIES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`miniapp.category.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Input label={t("miniapp.field.subtitle")} maxLength={80} disabled={!editable} className="sm:col-span-2" {...field("subtitle")} />
          <Input
            label={t("miniapp.field.icon_url")}
            type="url"
            className="[&_input]:font-mono"
            helperText={t("miniapp.settings.icon_hint")}
            disabled={!editable}
            {...field("icon_url")}
          />
          <Input
            label={t("miniapp.field.accent_color")}
            className="[&_input]:font-mono"
            maxLength={7}
            disabled={!editable}
            prefix={
              <span
                aria-hidden
                className="size-4 rounded-full border border-line"
                style={{ background: /^#[0-9a-fA-F]{6}$/.test(values.accent_color) ? values.accent_color : "transparent" }}
              />
            }
            {...field("accent_color")}
          />
        </div>
      </Section>

      {/* A merchant has no entry URL, origins or channels to review (registerMerchant). */}
      {kindOf(app) === "merchant" ? null : (
        <Section
          index={1}
          icon={<ShieldCheck />}
          title={t("miniapp.settings.access_title")}
          subtitle={sensitive ? t("miniapp.settings.access_subtitle") : t("miniapp.settings.access_locked")}
          locked={editable && !sensitive}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={t("miniapp.field.entry_url")}
              type="url"
              className="[&_input]:font-mono"
              helperText={t("miniapp.settings.entry_hint")}
              disabled={!sensitive}
              {...field("entry_url")}
            />
            <Textarea
              label={t("miniapp.field.allowed_origins")}
              className="[&_textarea]:font-mono [&_textarea]:text-xs"
              minRows={2}
              autoResize
              helperText={t("miniapp.settings.origins_hint")}
              disabled={!sensitive}
              {...field("allowed_origins")}
            />
            <Textarea
              label={t("miniapp.field.external_urls")}
              minRows={2}
              autoResize
              helperText={t("miniapp.settings.external_hint")}
              disabled={!sensitive}
              className="sm:col-span-2 [&_textarea]:font-mono [&_textarea]:text-xs"
              {...field("external_urls")}
            />
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium text-foreground">{t("miniapp.field.scopes")}</legend>
              {SCOPES.map((scope) => (
                <Checkbox
                  key={scope}
                  label={<span className="font-mono text-xs">{scope}</span>}
                  description={t(`miniapp.scope.${scope}`)}
                  checked={values.scopes.includes(scope)}
                  // profile.basic is what opening an app is; the registry refuses an app without it.
                  disabled={!sensitive || scope === "profile.basic"}
                  onCheckedChange={(on) =>
                    set(
                      "scopes",
                      on === true ? [...values.scopes.filter((s) => s !== scope), scope] : values.scopes.filter((s) => s !== scope),
                    )
                  }
                />
              ))}
              {errors.scopes ? <p className="text-xs text-danger">{errors.scopes}</p> : null}
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium text-foreground">{t("miniapp.field.channels")}</legend>
              {CHANNELS.map((channel) => (
                <Checkbox
                  key={channel}
                  label={t(`miniapp.channel.${channel}`)}
                  checked={values.channels.includes(channel)}
                  disabled={!sensitive}
                  onCheckedChange={(on) =>
                    set(
                      "channels",
                      on === true
                        ? [...values.channels.filter((c) => c !== channel), channel]
                        : values.channels.filter((c) => c !== channel),
                    )
                  }
                />
              ))}
              {errors.channels ? <p className="text-xs text-danger">{errors.channels}</p> : null}
            </fieldset>
          </div>
        </Section>
      )}

      <Section
        index={2}
        icon={<UserRound />}
        title={t("miniapp.settings.developer_title")}
        subtitle={t("miniapp.settings.developer_subtitle")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t("miniapp.field.developer_name")} maxLength={80} disabled={!editable} {...field("developer_name")} />
          <Input label={t("miniapp.field.developer_email")} type="email" disabled={!editable} {...field("developer_email")} />
          <Input
            label={t("miniapp.field.privacy_url")}
            type="url"
            className="[&_input]:font-mono"
            placeholder="https://…"
            disabled={!editable}
            {...field("privacy_url")}
          />
          <Input
            label={t("miniapp.field.terms_url")}
            type="url"
            className="[&_input]:font-mono"
            placeholder="https://…"
            disabled={!editable}
            {...field("terms_url")}
          />
          <Input
            label={t("miniapp.field.support_url")}
            className="[&_input]:font-mono"
            placeholder={t("miniapp.settings.support_placeholder")}
            disabled={!editable}
            {...field("support_url")}
          />
          {kindOf(app) === "merchant" ? null : (
            <Input
              label={t("miniapp.field.manifest_url")}
              type="url"
              className="[&_input]:font-mono"
              helperText={t("miniapp.settings.manifest_hint")}
              disabled={!editable}
              {...field("manifest_url")}
            />
          )}
        </div>
      </Section>

      {failure && !conflict ? (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      ) : null}

      {editable ? (
        <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-end gap-3 rounded-xl border border-line bg-surface/95 px-4 py-3 shadow-sm backdrop-blur">
          <p className={cn("me-auto flex items-center gap-2 text-sm", dirty ? "text-foreground" : "text-muted")}>
            <Code2 className="size-4" aria-hidden />
            {dirty ? t("miniapp.settings.unsaved") : t("miniapp.settings.no_changes")}
          </p>
          {dirty ? (
            <Button type="button" variant="ghost" disabled={saving} onClick={() => reset(base)}>
              {t("miniapp.settings.discard")}
            </Button>
          ) : null}
          <Button type="submit" variant="primary" leadingIcon={<Save aria-hidden />} loading={saving} disabled={!dirty || conflict}>
            {t("miniapp.settings.save")}
          </Button>
        </div>
      ) : null}
    </form>
  );
}

function Section({
  index,
  icon,
  title,
  subtitle,
  locked,
  children,
}: {
  index: number;
  icon: ReactNode;
  title: string;
  subtitle: string;
  locked?: boolean;
  children: ReactNode;
}) {
  const anim = appear(index);
  return (
    <Card padding="lg" className={cn("space-y-5", anim.className)} style={anim.style}>
      <div className="flex items-start gap-3">
        <IconChip tone="accent">{icon}</IconChip>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <p className="text-xs text-muted">{subtitle}</p>
        </div>
        {locked ? <Lock className="size-4 shrink-0 text-muted" aria-hidden /> : null}
      </div>
      {children}
    </Card>
  );
}
