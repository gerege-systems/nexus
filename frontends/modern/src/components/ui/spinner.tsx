"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { uiStrings } from "@/components/ui/strings";

// Not in shadcn's new-york-v4 as this API (its `spinner` is a bare Loader2Icon); kept as the code
// uses it: `tone`, `size`, `label`, `decorative`. Drawn as upstream's (lucide Loader2, `size-4 animate-spin`).
const sizes = { sm: "size-3.5", md: "size-4", lg: "size-6" } as const;
const tones = { accent: "text-primary", neutral: "text-muted-foreground", "on-accent": "text-primary-foreground" } as const;

type SpinnerProps = React.ComponentProps<"svg"> & {
  tone?: keyof typeof tones;
  size?: keyof typeof sizes;
  /** The accessible name; «Ачаалж байна» when not given. */
  label?: string;
  /** Hidden from assistive technology — the surrounding text already says it is loading. */
  decorative?: boolean;
};

function Spinner({ className, tone = "accent", size = "md", label, decorative, ...props }: SpinnerProps) {
  return (
    <svg
      data-slot="spinner"
      viewBox="0 0 24 24"
      role={decorative ? undefined : "status"}
      aria-label={decorative ? undefined : (label ?? uiStrings.spinner.loading)}
      aria-hidden={decorative || undefined}
      data-motion-keep=""
      className={cn("animate-spin", sizes[size], tones[tone], className)}
      {...props}
    >
      {/* shadcn's spinner is lucide's Loader2Icon; this is its path, drawn here so the props stay an <svg>'s. */}
      <path
        d="M21 12a9 9 0 1 1-6.219-8.56"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

export { Spinner, type SpinnerProps };
