"use client";

import * as React from "react";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { uiStrings } from "@/components/ui/strings";

// A text field with a list of the usual answers: the field itself is the search — what is typed narrows
// the list — and what is on no list is kept as typed (where Combobox takes a listed option only). It stands
// where a native <datalist> would: that list is the browser's own to draw, dark and different in each.
// `onCommit` is the value that stays: a row picked, or the field left.
type AutocompleteProps = Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type" | "suffix"> & {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  onCommit?: (value: string) => void;
  /** Said under the field's text when nothing on the list matches. */
  emptyText?: string;
};

/** `text` with the part that matches `query` set apart, so the eye finds why a row is there. */
function Marked({ text, query }: { text: string; query: string }) {
  const start = query ? text.toLowerCase().indexOf(query) : -1;
  if (start < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, start)}
      <mark className="rounded-xs bg-(--accent) text-inherit">{text.slice(start, start + query.length)}</mark>
      {text.slice(start + query.length)}
    </>
  );
}

function Autocomplete({
  value,
  onChange,
  options,
  onCommit,
  emptyText,
  readOnly,
  disabled,
  onKeyDown,
  onBlur,
  ...props
}: AutocompleteProps) {
  const [open, setOpen] = React.useState(false);
  // Until something is typed the whole list shows: the kept answer is not a search for itself.
  const [typed, setTyped] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const anchor = React.useRef<HTMLDivElement>(null);
  const list = React.useRef<HTMLUListElement>(null);
  const listId = React.useId();
  const locked = !!readOnly || !!disabled;
  const query = typed ? value.trim().toLowerCase() : "";
  const shown = query ? options.filter((option) => option.toLowerCase().includes(query)) : options;

  const show = () => {
    if (locked) return;
    setOpen(true);
    setActive(-1);
  };
  const hide = () => {
    setOpen(false);
    setTyped(false);
    setActive(-1);
  };
  const pick = (option: string) => {
    onChange(option);
    onCommit?.(option);
    hide();
  };
  const move = (to: number) => {
    setActive(to);
    requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-index="${to}"]`)?.scrollIntoView({ block: "nearest" }));
  };
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (locked || event.defaultPrevented) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) show();
      else if (shown.length) move((active + (event.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length);
    } else if (event.key === "Enter" && open && active >= 0 && shown[active]) {
      event.preventDefault();
      pick(shown[active]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      hide();
    }
  };

  return (
    <PopoverPrimitive.Root open={open && !locked} onOpenChange={(next) => (next ? show() : hide())}>
      <PopoverPrimitive.Anchor asChild>
        <div ref={anchor} data-slot="autocomplete" className="w-full min-w-0">
          <Input
            {...props}
            role="combobox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
            autoComplete="off"
            value={value}
            readOnly={readOnly}
            disabled={disabled}
            onFocus={show}
            onClick={show}
            onKeyDown={handleKeyDown}
            onChange={(event) => {
              onChange(event.target.value);
              setTyped(true);
              setActive(-1);
              if (!open) show();
            }}
            onBlur={(event) => {
              onBlur?.(event);
              onCommit?.(value);
              hide();
            }}
            suffix={locked ? undefined : <ChevronDownIcon className={cn("transition-transform", open && "rotate-180")} aria-hidden />}
          />
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          data-slot="popover-content"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (anchor.current?.contains(event.target as Node)) event.preventDefault();
          }}
          className={cn(
            "z-[var(--z-popover)] max-h-[min(300px,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] min-w-56",
            "origin-(--radix-popover-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md outline-hidden",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          )}
        >
          {/* A press must not take the focus from the field: its blur would commit the half-typed word first. */}
          <ul ref={list} id={listId} role="listbox" onMouseDown={(event) => event.preventDefault()}>
            {shown.map((option, index) => (
              <li
                key={option}
                id={`${listId}-${index}`}
                data-index={index}
                role="option"
                aria-selected={option === value}
                onMouseEnter={() => setActive(index)}
                onClick={() => pick(option)}
                className={cn(
                  "relative flex cursor-default items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none",
                  index === active && "bg-(--accent) text-(--accent-foreground)",
                  option === value && "text-primary",
                )}
              >
                <span>
                  <Marked text={option} query={query} />
                </span>
                {option === value && <CheckIcon className="size-4 shrink-0" aria-hidden />}
              </li>
            ))}
          </ul>
          {shown.length === 0 && (
            <p data-slot="combobox-empty" className="py-6 text-center text-sm text-muted-foreground">
              {emptyText ?? uiStrings.autocomplete.keepTyped}
            </p>
          )}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

export { Autocomplete, type AutocompleteProps };
