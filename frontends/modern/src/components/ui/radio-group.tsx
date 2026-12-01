"use client";

import * as React from "react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";
import { fieldHelperClass, fieldLabelClass } from "@/components/ui/input";

// shadcn/ui new-york-v4 `radio-group`, with upstream's class strings. Difference the code relies on: the
// item is `RadioItem` with `label` (+ `hideLabel`) and `description`, and its `className` styles the
// item's row; shadcn's bare `RadioGroupItem` is exported too. RadioGroup defaults to vertical.
function RadioGroup({ className, orientation = "vertical", ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      orientation={orientation}
      className={cn("flex gap-3", orientation === "vertical" ? "flex-col" : "flex-row flex-wrap", className)}
      {...props}
    />
  );
}

const itemClass = cn(
  // shadcn's `radio-group-item`.
  "relative aspect-square size-4 shrink-0 rounded-full border border-input text-primary shadow-xs dark:bg-input/30",
  // WCAG 2.5.8: 16px visual box, ≥24px hit area via an invisible inset halo.
  'before:absolute before:-inset-1.5 before:rounded-full before:content-[""]',
  "transition-[color,box-shadow] outline-none",
  "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
);

function RadioGroupItem({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item data-slot="radio-group-item" className={cn(itemClass, className)} {...props}>
      <RadioGroupPrimitive.Indicator data-slot="radio-group-indicator" className="relative flex items-center justify-center">
        <span className="absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" aria-hidden />
      </RadioGroupPrimitive.Indicator>
    </RadioGroupPrimitive.Item>
  );
}

type RadioItemProps = Omit<React.ComponentProps<typeof RadioGroupPrimitive.Item>, "asChild"> & {
  label?: React.ReactNode;
  description?: React.ReactNode;
  hideLabel?: boolean;
};

function RadioItem({
  className,
  label,
  description,
  hideLabel,
  id,
  disabled,
  "aria-describedby": ariaDescribedBy,
  ...props
}: RadioItemProps) {
  const generated = React.useId();
  const fieldId = id ?? generated;
  const descId = description ? `${fieldId}-desc` : undefined;
  const describedBy = [descId, ariaDescribedBy].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <RadioGroupItem id={fieldId} disabled={disabled} aria-describedby={describedBy} {...props} />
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
  );
}

export { RadioGroup, RadioGroupItem, RadioItem, type RadioItemProps };
