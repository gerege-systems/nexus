"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { EyeIcon, EyeOffIcon, SearchIcon, XIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { uiStrings } from "@/components/ui/strings";

// shadcn/ui new-york-v4 `input` grown into the field the code uses: `label` (+ `hideLabel`),
// `helperText`, `error`, `prefix`/`suffix`, `clearable`/`onClear`, a show-password toggle for
// type="password", a search glyph for type="search", and `size` sm | md | lg.
// Unlike upstream shadcn, `className` styles the outer wrapper (label + field + help), not the <input>;
// `ref` still reaches the <input>.

/** Ids for a field and its help/error text, and the aria-describedby that joins them. */
function useFieldIds(id: string | undefined, { hasHelper, hasError, extra }: { hasHelper?: boolean; hasError?: boolean; extra?: string }) {
  const generated = React.useId();
  const fieldId = id ?? generated;
  const helperId = `${fieldId}-desc`;
  const errorId = `${fieldId}-error`;
  const parts = [hasError ? errorId : hasHelper ? helperId : undefined, extra].filter(Boolean);
  return { fieldId, helperId, errorId, describedBy: parts.length ? parts.join(" ") : undefined };
}

function assignRef<T>(ref: React.Ref<T> | undefined, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) (ref as React.RefObject<T | null>).current = value;
}

// A field's words in shadcn's form language: the `label` primitive, `FormDescription` and `FormMessage`.
const fieldLabelClass =
  "flex items-center gap-2 text-sm leading-none font-medium text-foreground select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50";
const fieldHelperClass = "text-sm text-muted-foreground";
const fieldErrorClass = "text-sm text-destructive";

const fieldVariants = cva(
  [
    // shadcn's `input` box, drawn on the wrapper so the adornments sit inside it.
    "group inline-flex w-full min-w-0 items-center",
    "rounded-(--r-btn) border border-input bg-transparent text-sm shadow-xs dark:bg-input/30",
    "transition-[color,box-shadow]",
    "has-disabled:pointer-events-none has-disabled:cursor-not-allowed has-disabled:opacity-50",
    "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
    // Invalid state comes from the input's aria-invalid so form wiring needs no extra prop.
    "has-aria-invalid:border-destructive has-aria-invalid:ring-destructive/20 dark:has-aria-invalid:ring-destructive/40",
  ],
  {
    variants: {
      size: {
        sm: "h-(--h-field) gap-1.5 px-2.5",
        md: "h-(--h-field) gap-2 px-3",
        lg: "h-(--h-field) gap-2 px-3",
      },
      tone: {
        default: "",
        error: "border-destructive ring-destructive/20 dark:ring-destructive/40",
      },
    },
    defaultVariants: {
      size: "md",
      tone: "default",
    },
  },
);

const inputClass = cn(
  "flex-1 min-w-0 bg-transparent outline-hidden",
  // Fill the field's height so the focusable target is the full control, not the text box.
  "self-stretch",
  "placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground",
  "text-foreground",
  // 16px below md so iOS Safari does not zoom the page on focus (shadcn's `text-base md:text-sm`; this theme's
  // type scale is a step smaller, so 16px is `text-lg` here).
  "text-lg md:text-sm",
  "disabled:cursor-not-allowed",
  "file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
  // type="search" draws a native clear button; `clearable` draws ours.
  "[&::-webkit-search-cancel-button]:appearance-none",
  "[&::-webkit-search-decoration]:appearance-none",
);

const adornmentButton = cn(
  "relative -m-2.5 flex size-11 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground",
  'before:absolute before:-inset-0.5 before:content-[""]',
  "outline-hidden focus-visible:ring-[3px] focus-visible:ring-ring/50",
  "disabled:pointer-events-none",
);

type InputProps = Omit<React.ComponentProps<"input">, "size" | "prefix" | "value"> &
  VariantProps<typeof fieldVariants> & {
    /** `null` is drawn as empty. */
    value?: React.ComponentProps<"input">["value"] | null;
    label?: React.ReactNode;
    helperText?: React.ReactNode;
    /** Shown under the field instead of `helperText`; marks the input aria-invalid. */
    error?: React.ReactNode;
    prefix?: React.ReactNode;
    suffix?: React.ReactNode;
    /** A ✕ that empties the field while it holds text. */
    clearable?: boolean;
    onClear?: () => void;
    /** Keep the label for assistive technology only. */
    hideLabel?: boolean;
  };

function Input({
  className,
  type = "text",
  size,
  tone,
  label,
  helperText,
  error,
  prefix,
  suffix,
  clearable,
  onClear,
  hideLabel,
  id,
  disabled,
  value,
  defaultValue,
  onInput,
  ref,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: InputProps) {
  const invalid = !!error || ariaInvalid === true || ariaInvalid === "true";
  const { fieldId, helperId, errorId, describedBy } = useFieldIds(id, {
    hasHelper: !!helperText,
    hasError: !!error,
    extra: ariaDescribedBy,
  });
  const shownValue = value === null ? "" : value;
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const setRef = (node: HTMLInputElement | null) => {
    inputRef.current = node;
    assignRef(ref, node);
  };
  const [revealed, setRevealed] = React.useState(false);
  const inputType = type === "password" ? (revealed ? "text" : "password") : type;
  const lead = prefix ?? (type === "search" ? <SearchIcon className="text-muted-foreground size-4" aria-hidden /> : null);
  const controlled = shownValue !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = React.useState(defaultValue == null ? "" : String(defaultValue));
  const current = controlled ? shownValue : uncontrolledValue;
  const hasText = current !== undefined && current !== "" && current !== null;

  const handleInput = (event: Parameters<NonNullable<React.ComponentProps<"input">["onInput"]>>[0]) => {
    if (!controlled) setUncontrolledValue(event.currentTarget.value);
    onInput?.(event);
  };

  const clear = () => {
    const node = inputRef.current;
    if (!controlled && node) {
      // Through the native setter, so React's onChange sees the change.
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(node, "");
      node.dispatchEvent(new Event("input", { bubbles: true }));
      setUncontrolledValue("");
    }
    onClear?.();
    inputRef.current?.focus();
  };

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {label && (
        <label htmlFor={fieldId} className={cn(fieldLabelClass, hideLabel && "sr-only")}>
          {label}
        </label>
      )}
      <div data-slot="input-field" className={cn(fieldVariants({ size, tone: invalid ? "error" : tone }))}>
        {lead && <span className="flex items-center text-muted-foreground [&_svg]:size-4">{lead}</span>}
        <input
          data-slot="input"
          ref={setRef}
          id={fieldId}
          type={inputType}
          disabled={disabled}
          value={shownValue}
          defaultValue={defaultValue}
          onInput={handleInput}
          aria-invalid={invalid ? true : ariaInvalid}
          aria-describedby={describedBy}
          className={inputClass}
          {...props}
        />
        {clearable && hasText && (
          <button
            type="button"
            onClick={clear}
            disabled={disabled}
            tabIndex={disabled ? -1 : undefined}
            aria-label={uiStrings.input.clear}
            className={adornmentButton}
          >
            <XIcon className="size-4" aria-hidden />
          </button>
        )}
        {type === "password" && (
          <button
            type="button"
            onClick={() => setRevealed((r) => !r)}
            disabled={disabled}
            tabIndex={disabled ? -1 : undefined}
            aria-label={revealed ? uiStrings.input.hidePassword : uiStrings.input.showPassword}
            aria-pressed={revealed}
            className={adornmentButton}
          >
            {revealed ? <EyeOffIcon className="size-4" aria-hidden /> : <EyeIcon className="size-4" aria-hidden />}
          </button>
        )}
        {suffix && <span className="flex items-center text-muted-foreground [&_svg]:size-4">{suffix}</span>}
      </div>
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

export { Input, fieldErrorClass, fieldHelperClass, fieldLabelClass, fieldVariants, useFieldIds, type InputProps };
