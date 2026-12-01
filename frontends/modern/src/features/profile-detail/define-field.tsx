"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Талбар нэмэх»: a detail the dictionary lacks, named by whoever needs it first (as a Wikidata
// property): the same name on the same side is the same code for everyone after, so a partner
// can ask for it too. The value stays the owner's.

import { useId, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Combobox } from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { detailsApi, type Field as DetailField } from "./api";

const KINDS: DetailField["kind"][] = ["text", "number", "date", "select", "phone", "email", "url", "textarea"];

export function DefineField({ open, onClose, onDefined }: { open: boolean; onClose: () => void; onDefined: (code: string) => void }) {
  const { t } = useI18n();
  const id = useId();
  const [label, setLabel] = useState("");
  const [kind, setKind] = useState<DetailField["kind"]>("text");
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
        <Field>
          <FieldLabel htmlFor={`${id}-label`}>{t("details.custom.label")}</FieldLabel>
          <Input id={`${id}-label`} value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} autoFocus />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-kind`}>{t("details.custom.kind")}</FieldLabel>
          <Combobox
            id={`${id}-kind`}
            value={kind}
            onChange={(v) => setKind((v as DetailField["kind"] | null) ?? kind)}
            options={KINDS.map((k) => ({ value: k, label: t(`details.kind.${k}`) }))}
          />
        </Field>
        {kind === "select" ? (
          <Field>
            <FieldLabel htmlFor={`${id}-options`}>{t("details.custom.options")}</FieldLabel>
            <Input id={`${id}-options`} value={options} onChange={(e) => setOptions(e.target.value)} />
          </Field>
        ) : null}
        <Field>
          <FieldLabel htmlFor={`${id}-value`}>{t("details.custom.value")}</FieldLabel>
          <Input id={`${id}-value`} value={value} maxLength={1000} onChange={(e) => setValue(e.target.value)} />
        </Field>
        <Button disabled={label.trim().length < 2} loading={busy} onClick={() => void save()}>
          {t("details.action.save")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
