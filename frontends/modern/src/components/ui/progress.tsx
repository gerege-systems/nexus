"use client";

import * as React from "react";
import { Progress as ProgressPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";

// shadcn/ui new-york-v4 `progress` (upstream's `h-2` track in the fill's colour at 20%), plus `size` sm | md | lg, `tone`
// accent | success | warning | danger, and `value={null}` for an indeterminate bar.
const heights = { sm: "h-1", md: "h-2", lg: "h-3" } as const;
const fills = { accent: "bg-primary", success: "bg-success", warning: "bg-warning", danger: "bg-destructive" } as const;
const tracks = { accent: "bg-primary/20", success: "bg-success/20", warning: "bg-warning/20", danger: "bg-destructive/20" } as const;

type ProgressProps = Omit<React.ComponentProps<typeof ProgressPrimitive.Root>, "value"> & {
  value?: number | null;
  size?: keyof typeof heights;
  tone?: keyof typeof fills;
};

function Progress({ className, value, max = 100, size = "md", tone = "accent", ...props }: ProgressProps) {
  const indeterminate = value == null || Number.isNaN(value);
  const top = max > 0 ? max : 100;
  const clamped = indeterminate ? 0 : Math.min(top, Math.max(0, value));
  const percent = (clamped / top) * 100;
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={indeterminate ? undefined : clamped}
      max={top}
      className={cn("relative w-full overflow-hidden rounded-full", tracks[tone], heights[size], className)}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={cn("h-full w-full flex-1 transition-all", fills[tone], indeterminate && "animate-progress-indeterminate origin-left")}
        data-motion-keep={indeterminate ? "" : undefined}
        style={indeterminate ? undefined : { transform: `translateX(-${100 - percent}%)` }}
      />
    </ProgressPrimitive.Root>
  );
}

export { Progress, type ProgressProps };
