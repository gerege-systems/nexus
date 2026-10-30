"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState } from "react";
import { Alert, Button, Input, RadioGroup, RadioItem, Select, SelectContent, SelectItem, SelectTrigger } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import { APP_KINDS, CATEGORIES, MANIFEST_PATH, miniappApi, type AppKind, type DevApp } from "@/features/miniapp/api/miniapp";
import { StackedSheet } from "@/shared/motion";
import { codeOf, describeMiniappError, issuesByField, issuesOf, originOf, validateRegister } from "../form";

type Field = "slug" | "name" | "entry_url" | "icon_url" | "developer_name" | "developer_email";
const EMPTY: Record<Field, string> = { slug: "", name: "", entry_url: "", icon_url: "", developer_name: "", developer_email: "" };

/**
 * Registering a mini app: the smallest form that can be a draft — a slug, a
 * name and where it lives. Everything else starts from the module's defaults
 * (the origin of the entry URL as the one allowed origin, profile.basic, every
 * channel) and is edited afterwards; the manifest check narrows it.
 *
 * The slug is the app's name in every URL that opens it and does not change
 * after this, so the field says so.
 *
 * Two kinds (the module's 1.7.0): a mini app, opened in the launcher from its
 * entry URL, or a merchant — a shop's checkout, a kiosk, a vending machine —
 * that only takes payments and is opened by nobody, so it has no entry URL
 * and starts with the payments scope. The kind is sensitive afterwards (a
 * draft or a rejected app only), so it is chosen here.
 */
export function RegisterSheet({
  open,
  onOpenChange,
  onRegistered,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRegistered: (app: DevApp) => void;
}) {
  const { t } = useI18n();
  const [kind, setKind] = useState<AppKind>("miniapp");
  const [values, setValues] = useState(EMPTY);
  const [category, setCategory] = useState<string>("services");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);

  const origin = originOf(values.entry_url);

  function set(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  }

  function close() {
    onOpenChange(false);
    setKind("miniapp");
    setValues(EMPTY);
    setErrors({});
    setFailure("");
  }

  async function submit() {
    const local = validateRegister(values, kind);
    if (Object.keys(local).length > 0) {
      setErrors(Object.fromEntries(Object.entries(local).map(([field, key]) => [field, t(key)])));
      return;
    }
    setSaving(true);
    setFailure("");
    try {
      const app = await miniappApi.register({
        slug: values.slug.trim().toLowerCase(),
        name: values.name.trim(),
        // An older module knows no kind and registers a mini app: say it only when it is not one.
        ...(kind === "merchant" ? { kind, icon_url: values.icon_url.trim() || undefined } : { entry_url: values.entry_url.trim() }),
        category,
        developer_name: values.developer_name.trim() || undefined,
        developer_email: values.developer_email.trim() || undefined,
      });
      close();
      onRegistered(app);
    } catch (err) {
      if (codeOf(err) === "slug_taken") {
        setErrors({ slug: t("miniapp.refusal.slug_taken") });
      } else {
        const byField = issuesByField(issuesOf(err));
        if (Object.keys(byField).length > 0) setErrors(byField as Partial<Record<Field, string>>);
        setFailure(describeMiniappError(err, t, t("miniapp.register.failed")));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <StackedSheet
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title={t("miniapp.register.title")}
      description={t("miniapp.register.subtitle")}
      footer={
        <div className="flex w-full gap-2">
          <Button variant="outline" className="flex-1" disabled={saving} onClick={close}>
            {t("base.action.cancel")}
          </Button>
          <Button variant="primary" className="flex-1" loading={saving} onClick={() => void submit()}>
            {t("miniapp.register.submit")}
          </Button>
        </div>
      }
    >
      <form
        className="space-y-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium text-foreground">{t("miniapp.register.kind")}</legend>
          <RadioGroup
            value={kind}
            onValueChange={(value) => {
              setKind(value as AppKind);
              setErrors({});
            }}
          >
            {APP_KINDS.map((value) => (
              <RadioItem
                key={value}
                value={value}
                label={t(`miniapp.kind.${value}`)}
                description={t(`miniapp.register.kind_${value}_hint`)}
              />
            ))}
          </RadioGroup>
        </fieldset>
        <Input
          label={t("miniapp.field.slug")}
          placeholder="my-shop"
          className="[&_input]:font-mono"
          autoComplete="off"
          maxLength={32}
          value={values.slug}
          error={errors.slug}
          helperText={t("miniapp.register.slug_hint")}
          onChange={(event) => set("slug", event.target.value.toLowerCase())}
        />
        <Input
          label={t("miniapp.field.name")}
          placeholder={t("miniapp.register.name_placeholder")}
          maxLength={40}
          value={values.name}
          error={errors.name}
          onChange={(event) => set("name", event.target.value)}
        />
        {kind === "miniapp" ? (
          <Input
            label={t("miniapp.field.entry_url")}
            type="url"
            placeholder="https://shop.example.mn/"
            className="[&_input]:font-mono"
            autoComplete="off"
            value={values.entry_url}
            error={errors.entry_url}
            helperText={
              origin ? t("miniapp.register.entry_hint_origin", { origin, path: MANIFEST_PATH }) : t("miniapp.register.entry_hint")
            }
            onChange={(event) => set("entry_url", event.target.value)}
          />
        ) : (
          <Input
            label={t("miniapp.field.icon_url")}
            type="url"
            placeholder="https://shop.example.mn/icon-512.png"
            className="[&_input]:font-mono"
            autoComplete="off"
            value={values.icon_url}
            error={errors.icon_url}
            helperText={t("miniapp.register.icon_hint")}
            onChange={(event) => set("icon_url", event.target.value)}
          />
        )}
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-foreground">{t("miniapp.field.category")}</p>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger aria-label={t("miniapp.field.category")} />
            <SelectContent>
              {CATEGORIES.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`miniapp.category.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Input
          label={t("miniapp.field.developer_name")}
          maxLength={80}
          value={values.developer_name}
          error={errors.developer_name}
          onChange={(event) => set("developer_name", event.target.value)}
        />
        <Input
          label={t("miniapp.field.developer_email")}
          type="email"
          value={values.developer_email}
          error={errors.developer_email}
          helperText={t("miniapp.register.email_hint")}
          onChange={(event) => set("developer_email", event.target.value)}
        />
        {/* Enter in any field submits; the visible button is in the footer. */}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
      {failure ? (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}
