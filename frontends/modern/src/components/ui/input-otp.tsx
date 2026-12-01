"use client";

import * as React from "react";
import { MinusIcon } from "lucide-react";

import { cn } from "@/lib/utils";

// shadcn/ui new-york-v4 `input-otp`'s look (InputOTPGroup / InputOTPSlot / InputOTPSeparator, upstream's class
// strings) without its `input-otp` package: one real <input> (numeric, one-time-code, pasted codes kept) lies over
// the slots, which only draw it — the typed digits, a caret in the next empty slot while focused.

type InputOTPProps = Omit<React.ComponentProps<"input">, "value" | "onChange" | "maxLength" | "type"> & {
  value: string;
  onChange: (value: string) => void;
  /** Called once the last slot is filled. */
  onComplete?: (value: string) => void;
  /** How many digits (6 by default); a separator splits an even count in half. */
  length?: number;
  containerClassName?: string;
};

const slotClass = cn(
  "relative flex h-9 w-9 items-center justify-center border-y border-r border-input text-sm shadow-xs transition-all outline-none",
  "first:rounded-l-md first:border-l last:rounded-r-md dark:bg-input/30",
  "data-[active=true]:z-10 data-[active=true]:border-ring data-[active=true]:ring-[3px] data-[active=true]:ring-ring/50",
  "data-[invalid=true]:border-destructive data-[active=true]:data-[invalid=true]:border-destructive data-[active=true]:data-[invalid=true]:ring-destructive/20",
  "dark:data-[active=true]:data-[invalid=true]:ring-destructive/40",
);

function InputOTP({
  value,
  onChange,
  onComplete,
  length = 6,
  className,
  containerClassName,
  disabled,
  onFocus,
  onBlur,
  onPaste,
  ref,
  ...props
}: InputOTPProps) {
  const [focused, setFocused] = React.useState(false);
  const invalid = props["aria-invalid"] === true || props["aria-invalid"] === "true";
  const take = (raw: string) => {
    const next = raw.replace(/\D/g, "").slice(0, length);
    if (next === value) return;
    onChange(next);
    if (next.length === length) onComplete?.(next);
  };
  const slot = (i: number) => (
    <div
      key={i}
      data-slot="input-otp-slot"
      data-active={focused && !disabled && i === Math.min(value.length, length - 1)}
      data-invalid={invalid}
      className={slotClass}
    >
      {value[i] ?? ""}
      {focused && !disabled && i === value.length && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-4 w-px animate-pulse bg-foreground" />
        </div>
      )}
    </div>
  );
  const half = length % 2 === 0 ? length / 2 : length;
  const all = Array.from({ length }, (_, i) => i);
  return (
    <div data-slot="input-otp" className={cn("relative flex w-fit items-center gap-2 has-disabled:opacity-50", containerClassName)}>
      <div data-slot="input-otp-group" className="flex items-center" aria-hidden>
        {all.slice(0, half).map(slot)}
      </div>
      {half < length && (
        <>
          <div data-slot="input-otp-separator" aria-hidden>
            <MinusIcon className="size-4" />
          </div>
          <div data-slot="input-otp-group" className="flex items-center" aria-hidden>
            {all.slice(half).map(slot)}
          </div>
        </>
      )}
      <input
        ref={ref}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d*"
        maxLength={length}
        spellCheck={false}
        value={value}
        disabled={disabled}
        // Over the slots, unseen; 16px so iOS Safari does not zoom on focus. The caret always sits after the last digit.
        className={cn(
          "absolute inset-0 h-full w-full cursor-text bg-transparent text-[16px] text-transparent caret-transparent opacity-0 outline-none disabled:cursor-not-allowed",
          className,
        )}
        onChange={(e) => take(e.target.value)}
        // A pasted «123 456» or «Код: 123456» keeps its digits (maxLength would cut it before they are picked out).
        onPaste={(e) => {
          onPaste?.(e);
          if (e.defaultPrevented) return;
          e.preventDefault();
          take(e.clipboardData.getData("text"));
        }}
        onSelect={(e) => {
          const n = e.currentTarget.value.length;
          if (e.currentTarget.selectionStart !== n) e.currentTarget.setSelectionRange(n, n);
        }}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        {...props}
      />
    </div>
  );
}

export { InputOTP, type InputOTPProps };
