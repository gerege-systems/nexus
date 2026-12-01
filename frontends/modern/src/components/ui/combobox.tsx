"use client";

import * as React from "react";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";
import { Input, fieldErrorClass, fieldHelperClass, fieldLabelClass, useFieldIds } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { uiStrings } from "@/components/ui/strings";

// shadcn's Combobox (ComboboxInput + ComboboxContent + ComboboxList + ComboboxItem + ComboboxEmpty), where the
// field itself is the input: focus or click it, type to narrow the list that drops below it, ↑↓ Enter Esc; the
// chevron on the right opens it; the picked option's label is the field's text. Upstream builds it on
// @base-ui/react; this is the same behaviour on the Radix Popover and Input already here (cmdk's Command.Input
// insists on its own id and aria-expanded, which breaks <label htmlFor>). Takes a listed option only — for a
// field that keeps free text, see Autocomplete. Text emptied and left clears the value; text that matches no
// option and is left gives the picked option's label back.
// API: `value`/`onChange` (string | null), `options` or async `loadOptions`, `selectedLabel`, `label`,
// `helperText`, `error`, `placeholder`, `emptyText`, `loadErrorText`, `disabled`, `size`.
// `searchPlaceholder` and `clearable` are accepted for old callers and do nothing.
type ComboboxOption = { value: string; label: string; description?: string; disabled?: boolean };

type ComboboxProps = {
  value: string | null;
  onChange: (value: string | null) => void;
  options?: ComboboxOption[];
  loadOptions?: (query: string) => Promise<ComboboxOption[]>;
  selectedLabel?: string;
  label?: React.ReactNode;
  helperText?: React.ReactNode;
  error?: React.ReactNode;
  placeholder?: string;
  /** @deprecated The field is the search; nothing reads this. */
  searchPlaceholder?: string;
  emptyText?: string;
  loadErrorText?: string;
  /** @deprecated Emptying the text clears; nothing reads this. */
  clearable?: boolean;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  ref?: React.Ref<HTMLDivElement>;
};

function Combobox({
  value,
  onChange,
  options,
  loadOptions,
  selectedLabel,
  label,
  helperText,
  error,
  placeholder,
  emptyText,
  loadErrorText,
  disabled,
  size = "md",
  id,
  className,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
  ref,
}: ComboboxProps) {
  const words = uiStrings.combobox;
  const shownPlaceholder = placeholder ?? words.placeholder;
  const invalid = !!error;
  const { fieldId, helperId, errorId, describedBy } = useFieldIds(id, {
    hasHelper: !!helperText,
    hasError: invalid,
    extra: ariaDescribedBy,
  });
  const listId = React.useId();
  const anchor = React.useRef<HTMLDivElement>(null);
  const field = React.useRef<HTMLInputElement>(null);
  const list = React.useRef<HTMLUListElement>(null);
  const [open, setOpen] = React.useState(false);
  // What is typed; null while nothing is, and the field shows the picked option's label.
  const [text, setText] = React.useState<string | null>(null);
  const [active, setActive] = React.useState(-1);
  const [loaded, setLoaded] = React.useState<ComboboxOption[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [picked, setPicked] = React.useState<ComboboxOption | null>(null);
  const query = (text ?? "").trim().toLowerCase();
  const isAsync = !!loadOptions;
  const all = React.useMemo(() => (loadOptions ? loaded : (options ?? [])), [loadOptions, loaded, options]);
  const shown = React.useMemo(
    () =>
      isAsync || !query ? all : all.filter((o) => o.label.toLowerCase().includes(query) || !!o.description?.toLowerCase().includes(query)),
    [all, isAsync, query],
  );

  const loader = React.useRef(loadOptions);
  React.useEffect(() => {
    loader.current = loadOptions;
  });
  React.useEffect(() => {
    const load = loader.current;
    if (!load || !open) return;
    let stale = false;
    setLoading(true);
    setLoadFailed(false);
    load(query)
      .then((result) => {
        if (!stale) setLoaded(result);
      })
      .catch(() => {
        if (!stale) {
          setLoaded([]);
          setLoadFailed(true);
        }
      })
      .finally(() => {
        if (!stale) setLoading(false);
      });
    return () => {
      stale = true;
    };
  }, [query, open, isAsync]);

  const selected = React.useMemo(() => {
    if (value == null) return null;
    const found = all.find((o) => o.value === value);
    if (found) return found;
    if (picked?.value === value) return picked;
    return selectedLabel !== undefined ? { value, label: selectedLabel } : null;
  }, [all, value, picked, selectedLabel]);

  const show = () => {
    if (disabled) return;
    if (!open) setActive(text === null && selected ? shown.findIndex((o) => o.value === selected.value) : -1);
    setOpen(true);
  };
  const hide = () => {
    setOpen(false);
    setText(null);
    setActive(-1);
  };
  const pick = (option: ComboboxOption) => {
    if (option.disabled) return;
    setPicked(option);
    if (option.value !== value) onChange(option.value);
    hide();
  };
  const move = (to: number) => {
    setActive(to);
    requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-index="${to}"]`)?.scrollIntoView({ block: "nearest" }));
  };
  // Leaving the field: an emptied text clears, a text that names an option exactly picks it, anything else
  // gives the picked option's label back.
  const leave = () => {
    if (text !== null) {
      const typed = text.trim().toLowerCase();
      const exact = typed ? all.find((o) => !o.disabled && o.label.toLowerCase() === typed) : undefined;
      if (!typed && value != null) {
        setPicked(null);
        onChange(null);
      } else if (exact) {
        pick(exact);
        return;
      }
    }
    hide();
  };
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled || event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) show();
      else if (shown.length) move((active + (event.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length);
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (active >= 0 && shown[active]) pick(shown[active]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      hide();
    }
  };

  return (
    <div ref={ref} className={cn("flex flex-col gap-2", className)}>
      {label && (
        <label id={`${fieldId}-label`} htmlFor={fieldId} className={fieldLabelClass}>
          {label}
        </label>
      )}
      <PopoverPrimitive.Root open={open && !disabled} onOpenChange={(next) => (next ? show() : hide())}>
        <PopoverPrimitive.Anchor asChild>
          <div ref={anchor} data-slot="combobox" className="w-full min-w-0">
            <Input
              ref={field}
              id={fieldId}
              size={size}
              role="combobox"
              aria-expanded={open}
              aria-haspopup="listbox"
              aria-controls={open ? listId : undefined}
              aria-autocomplete="list"
              aria-activedescendant={open && active >= 0 && shown[active] ? `${listId}-${active}` : undefined}
              aria-labelledby={label ? `${fieldId}-label` : undefined}
              aria-label={label ? undefined : (ariaLabel ?? (id ? undefined : shownPlaceholder))}
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              autoComplete="off"
              spellCheck={false}
              disabled={disabled}
              placeholder={shownPlaceholder}
              title={text === null && selected ? selected.label : undefined}
              value={text ?? selected?.label ?? ""}
              onFocus={show}
              onClick={show}
              onKeyDown={handleKeyDown}
              onChange={(event) => {
                setText(event.target.value);
                setActive(0);
                if (!open) setOpen(true);
              }}
              onBlur={leave}
              suffix={
                <>
                  {loading && <Spinner decorative tone="neutral" />}
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden
                    disabled={disabled}
                    // The press must not take the focus from the field: its blur would settle the typed text.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      field.current?.focus();
                      if (open) hide();
                      else show();
                    }}
                    className="-m-2.5 flex size-11 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground disabled:pointer-events-none"
                  >
                    <ChevronDownIcon className={cn("size-4 transition-transform", open && "rotate-180")} />
                  </button>
                </>
              }
            />
          </div>
        </PopoverPrimitive.Anchor>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            data-slot="popover-content"
            align="start"
            sideOffset={4}
            collisionPadding={12}
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
            onInteractOutside={(event) => {
              if (anchor.current?.contains(event.target as Node)) event.preventDefault();
            }}
            className={cn(
              "z-[var(--z-popover)] max-h-[min(300px,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] min-w-48",
              "origin-(--radix-popover-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md outline-hidden",
              "data-[state=open]:animate-in data-[state=closed]:animate-out",
              "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
              "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
            )}
          >
            <ul
              ref={list}
              id={listId}
              role="listbox"
              aria-labelledby={label ? `${fieldId}-label` : undefined}
              aria-label={label ? undefined : (ariaLabel ?? shownPlaceholder)}
              onMouseDown={(event) => event.preventDefault()}
            >
              {shown.map((option, index) => (
                <li
                  key={option.value}
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={option.value === value}
                  aria-disabled={option.disabled || undefined}
                  data-disabled={option.disabled || undefined}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => pick(option)}
                  className={cn(
                    "relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none",
                    index === active && "bg-(--accent) text-(--accent-foreground)",
                    "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
                  )}
                >
                  <span className="flex-1">{option.label}</span>
                  {option.description && <span className="text-xs text-muted-foreground">{option.description}</span>}
                  {option.value === value && <CheckIcon className="ml-auto size-4 shrink-0" aria-hidden />}
                </li>
              ))}
            </ul>
            {loadFailed && !loading && (
              <p data-slot="combobox-empty" className="py-6 text-center text-sm text-destructive">
                {loadErrorText ?? words.loadError}
              </p>
            )}
            {!loading && !loadFailed && shown.length === 0 && (
              <p data-slot="combobox-empty" className="py-6 text-center text-sm text-muted-foreground">
                {emptyText ?? words.empty}
              </p>
            )}
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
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

export { Combobox, type ComboboxOption, type ComboboxProps };
