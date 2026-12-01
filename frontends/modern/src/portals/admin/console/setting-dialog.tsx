"use client";

/** Changing one setting: its value, and a reason when the AI data policy loosens. */

import React, { useState } from "react";

import { cp, type Setting } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { configLabel } from "@/portals/admin/console/config-label";
import { useUnsavedChanges } from "@/shared/hooks/use-unsaved-changes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { keepTypedInput } from "@/shared/dialog";

/** The AI data policies, strictest first: a move to the right loosens (llm.Policies). */
const AI_POLICIES = ["off", "blind", "public", "local"];

export default function SettingDialog({ setting, onClose, onSaved }: { setting: Setting; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [value, setValue] = useState(setting.current);
  const [reason, setReason] = useState("");
  // Letting more data reach a model is said in words (the server refuses it otherwise).
  const loosens = setting.key === "ai.data_policy" && AI_POLICIES.indexOf(value) > AI_POLICIES.indexOf(setting.current);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  useUnsavedChanges(value !== setting.current);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      await cp.setSetting(setting.key, value, reason.trim());
      onSaved();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent {...keepTypedInput()} className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader className="pb-0">
            <DialogTitle>{configLabel("setting", setting.key, t)}</DialogTitle>
            <DialogDescription>{setting.description}</DialogDescription>
          </DialogHeader>

          {failure && <p className="text-sm rounded-lg bg-warning-soft text-warning border border-warning-border px-3 py-2">{failure}</p>}

          {setting.kind === "enum" || setting.kind === "bool" ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="setting-value" className="text-sm font-medium text-foreground">
                {t("cp.field.value")}
              </label>
              <Select value={value} onValueChange={setValue}>
                <SelectTrigger id="setting-value" aria-describedby="setting-value-default" />
                <SelectContent>
                  {(setting.kind === "bool" ? ["false", "true"] : (setting.options ?? [])).map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span id="setting-value-default" className="text-xs text-muted">
                {t("cp.field.default")}: <span className="font-mono">{setting.default || "—"}</span>
                {setting.env ? ` · ${setting.env}` : ""}
              </span>
            </div>
          ) : (
            <Input
              label={t("cp.field.value")}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              className="[&_input]:font-mono [&_input]:text-sm"
              helperText={
                <>
                  {t("cp.field.default")}: <span className="font-mono">{setting.default || "—"}</span>
                  {setting.env ? ` · ${setting.env}` : ""}
                </>
              }
            />
          )}

          {loosens && (
            <Input
              label={t("cp.field.reason")}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              helperText={t("cp.hint.ai_policy_loosens")}
              required
            />
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t("cp.action.cancel")}
            </Button>
            <Button type="submit" loading={busy} disabled={loosens && !reason.trim()}>
              {t("cp.action.confirm")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
