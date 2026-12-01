"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2Icon } from "lucide-react";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";

// shadcn/ui new-york-v4 `button`. One height (tokens.css --h-btn: 44, a phone's 48; `sm` 36 inside a row), one corner.
// Upstream's class strings otherwise. `primary` and `md` are the names the code
// already uses (shadcn's `default`, same variant and size); `xl` (44px, touch-first screens) is this product's,
// drawn in shadcn's steps. shadcn's hover wash is written `bg-(--accent)`: the `bg-primary` utility is still the
// legacy brand name here (see theme.css).
const primary = "bg-primary text-primary-foreground shadow-xs hover:bg-primary/90";

const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap",
    "rounded-(--r-btn) text-sm font-bold",
    "transition-all outline-none",
    "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
    "disabled:pointer-events-none disabled:opacity-50",
    "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
    // Loading keeps focus (no `disabled`) but blocks interaction.
    "aria-busy:pointer-events-none",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        default: primary,
        primary,
        secondary: "bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80",
        outline:
          "border bg-background shadow-xs hover:bg-(--accent) hover:text-(--accent-foreground) dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
        ghost: "hover:bg-(--accent) hover:text-(--accent-foreground) dark:hover:bg-(--accent)/50",
        destructive:
          "bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:focus-visible:ring-destructive/40",
        link: [
          "text-primary underline-offset-4 hover:underline",
          // Text-sized, so a 24×24 target (WCAG 2.5.8) comes from an invisible hit area centred on the label.
          "relative before:absolute before:top-1/2 before:left-1/2 before:size-[max(100%,1.5rem)] before:-translate-x-1/2 before:-translate-y-1/2 before:content-['']",
        ],
      },
      size: {
        default: "h-(--h-btn) px-4 py-2 has-[>svg]:px-3",
        // 36px — a small button inside a row.
        sm: "h-(--h-btn-sm) gap-1.5 px-3 has-[>svg]:px-2.5",
        md: "h-(--h-btn) px-4 py-2 has-[>svg]:px-3",
        lg: "h-(--h-btn) px-6 has-[>svg]:px-4",
        // 44px — touch-first screens and marketing CTAs.
        xl: "h-(--h-btn) px-8 text-base has-[>svg]:px-6",
        icon: "size-11",
        "icon-sm": "size-9",
        "icon-lg": "size-11",
      },
    },
    compoundVariants: [
      // The `link` variant ignores the size's height and padding.
      { variant: "link", size: ["default", "sm", "md", "lg", "xl"], class: "h-auto px-0 py-0 has-[>svg]:px-0" },
    ],
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    /** Render the child instead (Radix Slot): `<Button asChild><a href="…">…</a></Button>`. */
    asChild?: boolean;
    /**
     * A spinner in place of the leading icon; interaction blocked while focus stays (`aria-busy` +
     * `aria-disabled`, not `disabled`). With `asChild` the child is only marked busy.
     */
    loading?: boolean;
    /** Icon before the label; replaced by the spinner while loading. */
    leadingIcon?: React.ReactNode;
    /** Icon after the label; hidden while loading. */
    trailingIcon?: React.ReactNode;
  };

function swallow(event: React.SyntheticEvent) {
  event.preventDefault();
  event.stopPropagation();
}

function swallowActivation(event: React.KeyboardEvent) {
  if (event.key === "Enter" || event.key === " ") swallow(event);
}

function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  leadingIcon,
  trailingIcon,
  disabled,
  children,
  type = "button",
  onClick,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className);
  const busy = loading || undefined;

  if (asChild) {
    return (
      <Slot.Root
        data-slot="button"
        aria-busy={busy}
        aria-disabled={busy}
        data-loading={busy}
        className={classes}
        onClick={onClick as React.MouseEventHandler<HTMLElement> | undefined}
        onClickCapture={loading ? swallow : undefined}
        onKeyDownCapture={loading ? swallowActivation : undefined}
        {...(props as React.HTMLAttributes<HTMLElement>)}
      >
        {children}
      </Slot.Root>
    );
  }

  return (
    <button
      data-slot="button"
      type={type}
      aria-busy={busy}
      aria-disabled={busy}
      disabled={disabled}
      data-loading={busy}
      className={classes}
      onClick={loading ? swallow : onClick}
      {...props}
    >
      {loading ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : leadingIcon}
      {children}
      {!loading && trailingIcon}
    </button>
  );
}

export { Button, buttonVariants, type ButtonProps };
