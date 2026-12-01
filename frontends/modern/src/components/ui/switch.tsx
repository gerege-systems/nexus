"use client";

import * as React from "react";
import { Switch as SwitchPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";
import { fieldHelperClass, fieldLabelClass } from "@/components/ui/input";

// shadcn/ui new-york-v4 `switch` (upstream's class strings; `md` is its `default` size), plus `label` (+ `hideLabel`,
// `labelPosition`), `description` and `size` sm | md. Unlike upstream shadcn, `className` styles the
// wrapper; `ref` reaches the switch button.
const tracks = {
  sm: 'h-3.5 w-6 before:absolute before:-inset-x-1 before:-inset-y-1.5 before:content-[""]',
  md: 'h-[1.15rem] w-8 before:absolute before:-inset-x-1 before:-inset-y-1 before:content-[""]',
} as const;
const thumbs = {
  sm: "size-3",
  md: "size-4",
} as const;

type SwitchProps = Omit<React.ComponentProps<typeof SwitchPrimitive.Root>, "asChild"> & {
  label?: React.ReactNode;
  description?: React.ReactNode;
  labelPosition?: "before" | "after";
  size?: "sm" | "md";
  hideLabel?: boolean;
};

function Switch({
  className,
  label,
  description,
  labelPosition = "after",
  size = "md",
  hideLabel,
  id,
  disabled,
  "aria-describedby": ariaDescribedBy,
  ...props
}: SwitchProps) {
  const generated = React.useId();
  const fieldId = id ?? generated;
  const descId = description ? `${fieldId}-desc` : undefined;
  const describedBy = [descId, ariaDescribedBy].filter(Boolean).join(" ") || undefined;
  const control = (
    <SwitchPrimitive.Root
      data-slot="switch"
      id={fieldId}
      disabled={disabled}
      aria-describedby={describedBy}
      className={cn(
        "peer relative inline-flex shrink-0 items-center rounded-full border border-transparent shadow-xs",
        "transition-all outline-none",
        "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "data-[state=checked]:bg-primary data-[state=unchecked]:bg-input dark:data-[state=unchecked]:bg-input/80",
        "aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20",
        tracks[size],
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none block rounded-full bg-background ring-0 transition-transform",
          "data-[state=checked]:translate-x-[calc(100%-2px)] data-[state=unchecked]:translate-x-0",
          "dark:data-[state=checked]:bg-primary-foreground dark:data-[state=unchecked]:bg-foreground",
          thumbs[size],
        )}
      />
    </SwitchPrimitive.Root>
  );
  const text = label && (
    <div className="grid gap-2 select-none">
      <label htmlFor={fieldId} className={cn(fieldLabelClass, disabled && "cursor-not-allowed opacity-50", hideLabel && "sr-only")}>
        {label}
      </label>
      {description && (
        <p id={descId} className={fieldHelperClass}>
          {description}
        </p>
      )}
    </div>
  );
  return (
    <div className={cn("inline-flex items-center gap-2", className)}>
      {labelPosition === "before" && text}
      {control}
      {labelPosition === "after" && text}
    </div>
  );
}

export { Switch, type SwitchProps };
