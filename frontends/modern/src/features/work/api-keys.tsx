"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useId, useState } from "react";
import { Plus } from "lucide-react";
import { Combobox } from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { api, type WorkAPIKey } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { formatDay } from "@/shared/datetime";
import { Failure, WorkScreen, ui } from "./screen";

/** «API түлхүүр» (/work/api-keys, backend person/work_tools.go): a key is shown once. */
export function WorkAPIKeys() {
  const { t } = useI18n();
  const id = useId();
  const [keys, setKeys] = useState<WorkAPIKey[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [scope, setScope] = useState<"read" | "tasks">("read");
  const [made, setMade] = useState("");
  const [copied, setCopied] = useState(false);
  const [failure, setFailure] = useState("");
  const read = () =>
    api
      .workAPIKeys()
      .then((r) => setKeys(r.items))
      .catch(() => setKeys([]));
  useEffect(() => {
    void read();
  }, []);

  return (
    <WorkScreen
      title={t("work.nav.api_keys")}
      lede={t("work.keys.lede")}
      action={
        <button type="button" className={ui.primary} onClick={() => setAdding((open) => !open)} aria-expanded={adding}>
          <Plus aria-hidden />
          {t("work.keys.new")}
        </button>
      }
    >
      {adding && (
        <form
          className={cn(ui.form, "flex-row flex-wrap items-end")}
          onSubmit={(event) => {
            event.preventDefault();
            setFailure("");
            void api
              .makeWorkAPIKey(name, scope)
              .then((k) => {
                setMade(k.key || "");
                setCopied(false);
                setAdding(false);
                setName("");
                return read();
              })
              .catch(() => setFailure(t("work.common.failed")));
          }}
        >
          <Field className="min-w-[220px] flex-1">
            <FieldLabel htmlFor={`${id}-name`}>{t("work.keys.name")}</FieldLabel>
            <Input id={`${id}-name`} required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field className="w-56">
            <FieldLabel htmlFor={`${id}-scope`}>{t("work.keys.scope")}</FieldLabel>
            <Combobox
              id={`${id}-scope`}
              value={scope}
              onChange={(v) => setScope((v as "read" | "tasks" | null) ?? scope)}
              options={[
                { value: "read", label: t("work.keys.scope_read") },
                { value: "tasks", label: t("work.keys.scope_tasks") },
              ]}
            />
          </Field>
          <button type="submit" className={ui.primary}>
            {t("work.keys.new")}
          </button>
        </form>
      )}
      <Failure text={failure} />
      {made && (
        <div className="flex flex-wrap items-center gap-3 rounded-[12px] border border-warning-border bg-warning-soft p-4">
          <span className="min-w-[220px] flex-1 text-[13px] text-foreground">{t("work.keys.once")}</span>
          <code className="rounded-[8px] border border-warning-border bg-surface px-2.5 py-1.5 font-mono text-sm break-all">{made}</code>
          <button
            type="button"
            className={ui.small}
            onClick={() =>
              void navigator.clipboard
                .writeText(made)
                .then(() => setCopied(true))
                .catch(() => {})
            }
          >
            {copied ? t("work.common.copied") : t("work.common.copy")}
          </button>
        </div>
      )}
      {keys && !keys.length && <p className="m-0 text-sm text-subtle">{t("work.common.empty")}</p>}
      {!!keys?.length && (
        <div className={cn(ui.card, "overflow-x-auto")}>
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="text-start text-xs text-subtle">
                <th className="px-[18px] py-3 text-start font-semibold">{t("work.keys.name")}</th>
                <th className="px-3 py-3 text-start font-semibold">{t("work.keys.scope")}</th>
                <th className="px-3 py-3 text-start font-semibold">{t("work.keys.created")}</th>
                <th className="px-3 py-3 text-start font-semibold">{t("work.keys.last_used")}</th>
                <th className="px-[18px] py-3">
                  <span className="sr-only">{t("work.keys.revoke")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => (
                <tr key={k.id} className="border-t border-line">
                  <td className="px-[18px] py-3">
                    <span className="font-semibold text-foreground">{k.name}</span>{" "}
                    <code className="font-mono text-xs text-subtle">{k.prefix}…</code>
                  </td>
                  <td className="px-3 py-3">{k.scope === "read" ? t("work.keys.scope_read") : t("work.keys.scope_tasks")}</td>
                  <td className="px-3 py-3 text-subtle">{formatDay(new Date(k.created_at))}</td>
                  <td className="px-3 py-3 text-subtle">{k.last_used_at ? formatDay(new Date(k.last_used_at)) : t("work.keys.never")}</td>
                  <td className="px-[18px] py-3 text-end">
                    <button
                      type="button"
                      className={cn(ui.ghost, "text-danger")}
                      onClick={() =>
                        void api
                          .revokeWorkAPIKey(k.id)
                          .then(read)
                          .catch(() => setFailure(t("work.common.failed")))
                      }
                    >
                      {t("work.keys.revoke")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </WorkScreen>
  );
}
