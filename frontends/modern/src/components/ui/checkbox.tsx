"use client";

import * as React from "react";
import { CheckIcon, MinusIcon } from "lucide-react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";
import { fieldErrorClass, fieldHelperClass, fieldLabelClass } from "@/components/ui/input";

// shadcn/ui new-york-v4 `checkbox` (upstream's class strings), grown into the field the code uses:
// `label` (+ `hideLabel`), `description`, `error`, an indeterminate dash. Unlike upstream shadcn,
// `className` styles the wrapper; `ref` reaches the checkbox button.
type CheckboxProps = Omit<React.ComponentProps<typeof CheckboxPrimitive.Root>, "asChild"> & {
  label?: React.ReactNode;
  description?: React.ReactNode;
  error?: React.ReactNode;
  hideLabel?: boolean;
};

function Checkbox({
  className,
  label,
  description,
  error,
  hideLabel,
  id,
  disabled,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: CheckboxProps) {
  const generated = React.useId();
  const fieldId = id ?? generated;
  const descId = description ? `${fieldId}-desc` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [errorId, descId, ariaDescribedBy].filter(Boolean).join(" ") || undefined;
  const invalid = !!error || ariaInvalid === true || ariaInvalid === "true";
  return (
    <div data-slot="checkbox-field" className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-start gap-3">
        <CheckboxPrimitive.Root
          data-slot="checkbox"
          id={fieldId}
          disabled={disabled}
          aria-describedby={describedBy}
          aria-invalid={invalid ? true : ariaInvalid}
          className={cn(
            // shadcn's `checkbox`.
            "peer relative flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-input shadow-xs dark:bg-input/30",
            // WCAG 2.5.8: 16px visual box, ≥24px hit area via an invisible inset halo.
            'before:absolute before:-inset-1.5 before:content-[""]',
            "transition-shadow outline-none",
            "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
            "data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground dark:data-[state=checked]:bg-primary",
            "data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground",
            "disabled:cursor-not-allowed disabled:opacity-50",
            "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
          )}
          {...props}
        >
          <CheckboxPrimitive.Indicator data-slot="checkbox-indicator" className="grid place-content-center text-current transition-none">
            {props.checked === "indeterminate" ? (
              <MinusIcon className="size-3.5" aria-hidden />
            ) : (
              <CheckIcon className="size-3.5" aria-hidden />
            )}
          </CheckboxPrimitive.Indicator>
        </CheckboxPrimitive.Root>
        {label && (
          <div className="grid gap-2">
            <label htmlFor={fieldId} className={cn(fieldLabelClass, disabled && "cursor-not-allowed opacity-50", hideLabel && "sr-only")}>
              {label}
            </label>
            {description && (
              <p id={descId} className={fieldHelperClass}>
                {description}
              </p>
            )}
          </div>
        )}
      </div>
      {error && (
        <p id={errorId} className={fieldErrorClass}>
          {error}
        </p>
      )}
    </div>
  );
}

export { Checkbox, type CheckboxProps };
