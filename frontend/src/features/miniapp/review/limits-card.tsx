"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState, type FormEvent } from "react";
import { Alert, Button, Input, toast } from "@gerege-systems/ui";
import { Gauge } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { formatMoney } from "@/shared/datetime";
import type { DevApp } from "@/features/miniapp/api/miniapp";
import { miniappConsoleApi } from "@/features/miniapp/api/miniapp-console";
import { describeMiniappError, issuesByField, issuesOf } from "../form";
import { MAX_AMOUNT, MIN_AMOUNT, amountOk, parseAmount } from "../sandbox";

/**
 * The most one payment intent of this app may be (OMAS max_amount) — the
 * operator's to set, never the developer's, and checked when an intent is
 * created. Empty is "no ceiling of our own": the ledger's still applies.
 */
export function LimitsCard({ app, canEdit, onChanged }: { app: DevApp; canEdit: boolean; onChanged: (app: DevApp) => void }) {
  const { t } = useI18n();
  const current = app.max_amount ?? null;
  const [value, setValue] = useState(current === null ? "" : String(current));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<"save" | "clear" | null>(null);
  const parsed = parseAmount(value);
  const changed = value.trim() === "" ? current !== null : parsed !== current;

  async function apply(next: number | null, kind: "save" | "clear") {
    setSaving(kind);
    setError("");
    try {
      const updated = await miniappConsoleApi.setLimits(app.id, next);
      setValue(updated.max_amount == null ? "" : String(updated.max_amount));
      toast({ variant: "success", title: t(next === null ? "miniapp.limits.cleared" : "miniapp.limits.saved") });
      onChanged(updated);
    } catch (err) {
      setError(issuesByField(issuesOf(err)).max_amount || describeMiniappError(err, t));
    } finally {
      setSaving(null);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (value.trim() === "") {
      void apply(null, "clear");
      return;
    }
    if (!amountOk(parsed)) {
      setError(t("miniapp.limits.error_range", { min: formatMoney(MIN_AMOUNT), max: formatMoney(MAX_AMOUNT) }));
      return;
    }
    void apply(parsed, "save");
  }

  return (
    <section className="space-y-3 rounded-lg border border-line p-3" aria-labelledby={`limits-${app.id}`}>
      <h3 id={`limits-${app.id}`} className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Gauge className="size-4 text-muted" aria-hidden />
        {t("miniapp.limits.title")}
      </h3>
      <p className="text-xs text-muted">
        {current === null ? t("miniapp.limits.none") : t("miniapp.limits.current", { amount: formatMoney(current) })}
      </p>
      {app.max_amount === undefined ? <Alert variant="info">{t("miniapp.limits.unsupported")}</Alert> : null}
      {canEdit ? (
        <form className="flex flex-wrap items-start gap-2" onSubmit={submit} noValidate>
          <Input
            label={t("miniapp.limits.max_amount")}
            hideLabel
            inputMode="numeric"
            suffix="₮"
            placeholder={t("miniapp.limits.placeholder")}
            className="min-w-40 flex-1 [&_input]:tabular"
            value={value}
            error={error || undefined}
            onChange={(event) => {
              setValue(event.target.value);
              setError("");
            }}
          />
          <Button type="submit" variant="primary" loading={saving === "save"} disabled={!changed || saving !== null}>
            {t("miniapp.limits.save")}
          </Button>
          {current !== null ? (
            <Button
              type="button"
              variant="ghost"
              loading={saving === "clear"}
              disabled={saving !== null}
              onClick={() => void apply(null, "clear")}
            >
              {t("miniapp.limits.clear")}
            </Button>
          ) : null}
        </form>
      ) : null}
      <p className="text-xs text-muted">{t("miniapp.limits.hint", { min: formatMoney(MIN_AMOUNT), max: formatMoney(MAX_AMOUNT) })}</p>
    </section>
  );
}
