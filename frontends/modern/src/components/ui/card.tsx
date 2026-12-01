"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";

// shadcn/ui new-york-v4 `card`, with upstream's surface (rounded-xl, border, shadow-sm). Differences from upstream shadcn the
// code relies on: `padding` (none | sm | md (default) | lg) on Card itself instead of shadcn's py-6 +
// px-6 on each part, `variant="interactive"` (hover, focus ring, Enter/Space click), `asChild`,
// and CardTitle is an <h3>, CardDescription a <p>. CardAction is shadcn's, kept for new code.
const cardVariants = cva(["rounded-xl border bg-card text-card-foreground shadow-sm", "transition-[color,background-color,box-shadow]"], {
  variants: {
    variant: {
      default: "",
      interactive: [
        "cursor-pointer hover:bg-(--accent)/50",
        "outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
      ],
    },
    padding: {
      none: "",
      sm: "p-4",
      /* 16 compact/mobile, 24 desktop — never 20. */
      md: "p-4 md:p-6",
      lg: "p-6",
    },
  },
  defaultVariants: {
    variant: "default",
    padding: "md",
  },
});

type CardProps = React.ComponentProps<"div"> & VariantProps<typeof cardVariants> & { asChild?: boolean };

function Card({ className, variant, padding, onClick, onKeyDown, role, tabIndex, asChild, ...props }: CardProps) {
  const Comp: React.ElementType = asChild ? Slot.Root : "div";
  const clickable = variant === "interactive" && typeof onClick === "function";
  return (
    <Comp
      data-slot="card"
      role={role ?? (clickable ? "button" : undefined)}
      tabIndex={tabIndex ?? (clickable ? 0 : undefined)}
      onClick={onClick}
      onKeyDown={
        clickable || onKeyDown
          ? (event: React.KeyboardEvent<HTMLDivElement>) => {
              onKeyDown?.(event);
              if (event.defaultPrevented || !clickable) return;
              if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
                event.preventDefault();
                event.currentTarget.click();
              }
            }
          : undefined
      }
      className={cn(cardVariants({ variant, padding }), className)}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 pb-6 has-data-[slot=card-action]:grid-cols-[1fr_auto]",
        className,
      )}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 data-slot="card-title" className={cn("leading-none font-semibold", className)} {...props} />;
}

function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="card-description" className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="card-action" className={cn("col-start-2 row-span-2 row-start-1 self-start justify-self-end", className)} {...props} />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("text-sm", className)} {...props} />;
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-footer" className={cn("flex items-center gap-2 pt-6", className)} {...props} />;
}

export { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, cardVariants, type CardProps };
