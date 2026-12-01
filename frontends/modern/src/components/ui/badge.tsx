"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

// shadcn/ui new-york-v4 `badge`, with the API the code uses: `variant` is the shape (subtle | outline)
// and `tone` the colour (neutral, accent, success, warning, danger, info), plus `dot` and `icon`.
// shadcn's colour-as-variant names (default/secondary/destructive) are not carried: nothing here uses them.
// Drawn with upstream's badge box; the tones are shadcn's `secondary` (neutral), the primary and destructive
// washes, and the status colours in the same form.
const badgeVariants = cva(
  [
    "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 py-0.5",
    "text-xs font-medium whitespace-nowrap transition-[color,box-shadow]",
    "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>svg]:pointer-events-none [&>svg]:size-3",
  ],
  {
    variants: {
      variant: {
        subtle: "",
        outline: "bg-transparent",
      },
      tone: {
        neutral: "",
        accent: "",
        success: "",
        warning: "",
        danger: "",
        info: "",
      },
    },
    compoundVariants: [
      // Subtle — coloured fill + matching text.
      { variant: "subtle", tone: "neutral", class: "bg-secondary text-secondary-foreground" },
      { variant: "subtle", tone: "accent", class: "bg-primary/10 text-primary" },
      { variant: "subtle", tone: "success", class: "bg-success-soft text-success-text" },
      { variant: "subtle", tone: "warning", class: "bg-warning-soft text-warning-text" },
      { variant: "subtle", tone: "danger", class: "bg-destructive/10 text-destructive dark:bg-destructive/20" },
      { variant: "subtle", tone: "info", class: "bg-info-soft text-info-text" },
      // Outline — coloured border + text, transparent fill.
      { variant: "outline", tone: "neutral", class: "border-border text-foreground" },
      { variant: "outline", tone: "accent", class: "border-primary/40 text-primary" },
      { variant: "outline", tone: "success", class: "border-success-border-soft text-success-text" },
      { variant: "outline", tone: "warning", class: "border-warning-border-soft text-warning-text" },
      { variant: "outline", tone: "danger", class: "border-destructive/40 text-destructive" },
      { variant: "outline", tone: "info", class: "border-info-border-soft text-info-text" },
    ],
    defaultVariants: { variant: "subtle", tone: "neutral" },
  },
);

const dots = {
  neutral: "bg-muted-foreground",
  accent: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
  info: "bg-info",
} as const;

type BadgeProps = React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    /** A small dot in the tone's colour before the label (ignored when `icon` is given). */
    dot?: boolean;
    icon?: React.ReactNode;
  };

function Badge({ className, variant, tone = "neutral", dot, icon, children, ...props }: BadgeProps) {
  return (
    <span data-slot="badge" className={cn(badgeVariants({ variant, tone }), className)} {...props}>
      {icon && (
        <span aria-hidden className="inline-flex shrink-0 [&_svg]:size-3">
          {icon}
        </span>
      )}
      {dot && !icon && <span aria-hidden className={cn("inline-block size-1.5 rounded-full", dots[tone ?? "neutral"])} />}
      {children}
    </span>
  );
}

export { Badge, badgeVariants, type BadgeProps };
