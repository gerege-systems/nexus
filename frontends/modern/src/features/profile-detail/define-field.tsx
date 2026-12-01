"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Талбар нэмэх»: a detail the dictionary lacks, named by whoever needs it first (as a Wikidata
// property): the same name on the same side is the same code for everyone after, so a partner
// can ask for it too. The value stays the owner's.

import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { detailsApi, type Field } from "./api";

const KINDS: Field["kind"][] = ["text", "number", "date", "select", "phone", "email", "url", "textarea"];

export function DefineField({ open, onClose, onDefined }: { open: boolean; onClose: () => void; onDefined: (code: string) => void }) {
  const { t } = useI18n();
  const [label, setLabel] = useState("");
  const [kind, setKind] = useState<Field["kind"]>("text");
  const [options, setOptions] = useState("");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const save = async () => {
    setBusy(true);
    setFailure("");
    try {
      const opts = options
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean);
      const { code } = await detailsApi.define(label.trim(), kind, opts);
      if (value.trim()) await detailsApi.set(code, value.trim());
      setLabel("");
      setOptions("");
      setValue("");
      onDefined(code);
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent {...keepTypedInput()}>
        <DialogHeader>
          <DialogTitle>{t("details.custom.add")}</DialogTitle>
        </DialogHeader>
        <p className="m-0 text-sm text-subtle">{t("details.custom.hint")}</p>
        {failure ? <Alert variant="danger">{failure}</Alert> : null}
        <Input label={t("details.custom.label")} value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} autoFocus />
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-foreground">{t("details.custom.kind")}</span>
          <Select value={kind} onValueChange={(v) => setKind(v as Field["kind"])}>
            <SelectTrigger aria-label={t("details.custom.kind")} />
            <SelectContent>
              {KINDS.map((k) => (
                <SelectItem key={k} value={k}>
                  {t(`details.kind.${k}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {kind === "select" ? (
          <Input label={t("details.custom.options")} value={options} onChange={(e) => setOptions(e.target.value)} />
        ) : null}
        <Input label={t("details.custom.value")} value={value} maxLength={1000} onChange={(e) => setValue(e.target.value)} />
        <Button disabled={label.trim().length < 2} loading={busy} onClick={() => void save()}>
          {t("details.action.save")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
