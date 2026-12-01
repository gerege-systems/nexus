"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2Icon } from "lucide-react";

import { cn } from "@/lib/utils";

// Not in shadcn (there it is `<Button size="icon">`); kept because the code passes `icon` and a
// required `aria-label`. Drawn as shadcn's icon button (Button `size="icon"`): sm 32 / md 36 / lg 40 / xl 44.
const iconButtonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center",
    "rounded-md",
    "transition-all outline-none",
    "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
    "disabled:pointer-events-none disabled:opacity-50",
    "aria-busy:pointer-events-none",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground shadow-xs hover:bg-primary/90",
        secondary: "bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80",
        outline:
          "border bg-background shadow-xs hover:bg-(--accent) hover:text-(--accent-foreground) dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
        ghost: "text-muted-foreground hover:bg-(--accent) hover:text-(--accent-foreground) dark:hover:bg-(--accent)/50",
        destructive:
          "bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:focus-visible:ring-destructive/40",
      },
      size: {
        sm: "size-8",
        md: "size-9",
        lg: "size-10",
        xl: "size-11",
      },
    },
    defaultVariants: {
      variant: "ghost",
      size: "md",
    },
  },
);

type IconButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof iconButtonVariants> & {
    "aria-label": string;
    icon: React.ReactNode;
    loading?: boolean;
  };

function swallow(event: React.SyntheticEvent) {
  event.preventDefault();
  event.stopPropagation();
}

function IconButton({ className, variant, size, icon, loading, disabled, type = "button", onClick, ...props }: IconButtonProps) {
  return (
    <button
      data-slot="icon-button"
      type={type}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      disabled={disabled}
      className={cn(iconButtonVariants({ variant, size }), className)}
      onClick={loading ? swallow : onClick}
      {...props}
    >
      {loading ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : icon}
    </button>
  );
}

export { IconButton, iconButtonVariants, type IconButtonProps };
