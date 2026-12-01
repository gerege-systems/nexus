"use client";

// One question of an organisation's join form: a list is a Combobox, a long answer a Textarea, anything else an Input.

import { useId } from "react";
import { Combobox } from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { JoinField } from "@/shared/api/client";

const INPUT_TYPE: Partial<Record<JoinField["type"], string>> = { phone: "tel", email: "email", date: "date", number: "number" };

export function JoinAnswer({ field: f, value, onChange }: { field: JoinField; value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>
        {f.label}
        {f.required ? " *" : ""}
      </FieldLabel>
      {f.type === "select" ? (
        <Combobox
          id={id}
          value={value || null}
          onChange={(v) => onChange(v ?? "")}
          options={(f.options || []).map((o) => ({ value: o, label: o }))}
        />
      ) : f.type === "textarea" ? (
        <Textarea id={id} required={f.required} rows={4} maxLength={1000} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <Input
          id={id}
          required={f.required}
          type={INPUT_TYPE[f.type] || "text"}
          maxLength={1000}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  );
}
