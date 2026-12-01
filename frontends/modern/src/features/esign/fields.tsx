"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React from "react";
import { Combobox } from "@/components/ui/combobox";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/shared/i18n";

/** A labelled single choice; an option may carry "" (e.g. «not chosen»), and a cleared field comes back as "". */
export function SelectField({
  id,
  label,
  hideLabel,
  value,
  onValueChange,
  options,
  disabled,
  helperText,
  className,
  placeholder,
}: {
  id?: string;
  label: string;
  hideLabel?: boolean;
  value: string;
  onValueChange: (value: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
  helperText?: string;
  className?: string;
  placeholder?: string;
}) {
  const autoId = React.useId();
  const fieldId = id ?? autoId;
  return (
    <Field className={className}>
      <FieldLabel htmlFor={fieldId} className={hideLabel ? "sr-only" : undefined}>
        {label}
      </FieldLabel>
      <Combobox
        id={fieldId}
        value={value}
        onChange={(next) => onValueChange(next ?? "")}
        options={options}
        disabled={disabled}
        placeholder={placeholder}
      />
      {helperText && <FieldDescription>{helperText}</FieldDescription>}
    </Field>
  );
}

/** The signer's registration number, typed upper-case, for signing on another person's phone. */
export function SignerIdField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useI18n();
  return (
    <Field>
      <FieldLabel htmlFor="esign-signer-id">{`${t("esign.field.signer_id")} *`}</FieldLabel>
      <Input
        id="esign-signer-id"
        value={value}
        onChange={(event) => onChange(event.target.value.toUpperCase())}
        placeholder={t("esign.field.signer_id_placeholder")}
        autoFocus
      />
      <FieldDescription>{t("esign.message.signer_id_hint")}</FieldDescription>
    </Field>
  );
}
