"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { fieldErrorClass, fieldHelperClass, fieldLabelClass, useFieldIds } from "@/components/ui/input";

// shadcn/ui new-york-v4 `textarea` grown into the field the code uses: `label` (+ `hideLabel`),
// `helperText`, `error`, and `autoResize` between `minRows` (3) and `maxRows` (12).
// As with Input, `className` styles the wrapper; `ref` reaches the <textarea>.
type TextareaProps = React.ComponentProps<"textarea"> & {
  label?: React.ReactNode;
  helperText?: React.ReactNode;
  error?: React.ReactNode;
  autoResize?: boolean;
  minRows?: number;
  maxRows?: number;
  hideLabel?: boolean;
};

function Textarea({
  className,
  label,
  helperText,
  error,
  autoResize,
  minRows = 3,
  maxRows = 12,
  hideLabel,
  id,
  onChange,
  value,
  defaultValue,
  ref,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: TextareaProps) {
  const invalid = !!error || ariaInvalid === true || ariaInvalid === "true";
  const { fieldId, helperId, errorId, describedBy } = useFieldIds(id, {
    hasHelper: !!helperText,
    hasError: !!error,
    extra: ariaDescribedBy,
  });
  const areaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const setRef = (node: HTMLTextAreaElement | null) => {
    areaRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  const resize = React.useCallback(() => {
    const node = areaRef.current;
    if (!node || !autoResize) return;
    const style = getComputedStyle(node);
    const line = parseFloat(style.lineHeight) || 20;
    const padding = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
    const border = (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
    const min = line * minRows + padding + border;
    const max = line * maxRows + padding + border;
    node.style.height = "auto";
    const wanted = node.scrollHeight + border;
    node.style.height = `${Math.min(Math.max(wanted, min), max)}px`;
    node.style.overflowY = wanted > max ? "auto" : "hidden";
  }, [autoResize, minRows, maxRows]);

  React.useEffect(() => {
    if (autoResize) resize();
  }, [autoResize, resize, value, defaultValue]);

  React.useEffect(() => {
    const node = areaRef.current;
    if (!autoResize || !node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => resize());
    observer.observe(node);
    return () => observer.disconnect();
  }, [autoResize, resize]);

  return (
    <div data-slot="textarea-field" className={cn("flex flex-col gap-2", className)}>
      {label && (
        <label htmlFor={fieldId} className={cn(fieldLabelClass, hideLabel && "sr-only")}>
          {label}
        </label>
      )}
      <textarea
        data-slot="textarea"
        ref={setRef}
        id={fieldId}
        rows={minRows}
        value={value}
        defaultValue={defaultValue}
        onChange={(event) => {
          onChange?.(event);
          if (autoResize) resize();
        }}
        aria-invalid={invalid ? true : ariaInvalid}
        aria-describedby={describedBy}
        className={cn(
          // shadcn's `textarea`.
          "flex w-full rounded-(--r-btn) border border-input bg-transparent px-3 py-2 text-lg text-foreground shadow-xs md:text-sm dark:bg-input/30",
          "placeholder:text-muted-foreground",
          "transition-[color,box-shadow] outline-none",
          "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
          autoResize ? "resize-none" : "min-h-16 resize-y",
        )}
        {...props}
      />
      {error ? (
        <p id={errorId} className={fieldErrorClass}>
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className={fieldHelperClass}>
          {helperText}
        </p>
      ) : null}
    </div>
  );
}

export { Textarea, type TextareaProps };
