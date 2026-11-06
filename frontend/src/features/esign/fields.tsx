"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React from "react";
import { useI18n } from "@/shared/i18n";
import { EmptyState, Select, SelectContent, SelectItem, SelectTrigger, Skeleton } from "@gerege-systems/ui";

/**
 * What a listing shows while its first load is outstanding: rows of the right
 * shape, so the page does not jump when the real ones land. The library's
 * Skeleton holds itself back for 300ms and, once drawn, stays for 500, so a
 * fast reply renders straight to content. The label is still announced,
 * because a skeleton says nothing to a screen reader.
 */
export function ListSkeleton({ label, rows = 4 }: { label?: string; rows?: number }) {
  const { t } = useI18n();
  return (
    <div className="py-4" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label || t("base.message.loading")}</span>
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="flex items-center gap-3">
            <Skeleton variant="circle" className="size-4 shrink-0" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * A labelled single-choice field over the design system's Select. Radix cannot
 * carry an empty string as a value, so a "not chosen" option travels as
 * `SELECT_NONE` and comes back to the caller as "".
 */
export const SELECT_NONE = "__none__";

export function SelectField({
  id,
  label,
  hideLabel,
  value,
  onValueChange,
  options,
  disabled,
  helperText,
  size,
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
  size?: "sm" | "md" | "lg";
  className?: string;
  placeholder?: string;
}) {
  const autoId = React.useId();
  const fieldId = id ?? autoId;
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <label htmlFor={fieldId} className={`text-sm font-medium text-foreground ${hideLabel ? "sr-only" : ""}`}>
        {label}
      </label>
      <Select
        value={value === "" ? SELECT_NONE : value}
        onValueChange={(next) => onValueChange(next === SELECT_NONE ? "" : next)}
        disabled={disabled}
      >
        <SelectTrigger id={fieldId} size={size} placeholder={placeholder} />
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value || SELECT_NONE} value={option.value === "" ? SELECT_NONE : option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {helperText && <p className="text-xs text-subtle">{helperText}</p>}
    </div>
  );
}

/** A listing that has nothing to show, on its own card. */
export function ListEmpty({ icon, title, description }: { icon: React.ReactNode; title: string; description?: string }) {
  return <EmptyState icon={icon} title={title} description={description} />;
}

/** A day field's "YYYY-MM-DD" and the date picker's Date, each way. */
export function dayToDate(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return undefined;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function dateToDay(value: Date | undefined): string {
  if (!value) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}
