"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React from "react";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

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
