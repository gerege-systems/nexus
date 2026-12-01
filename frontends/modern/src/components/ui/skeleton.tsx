"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

// shadcn/ui new-york-v4 `skeleton` (upstream's `bg-accent` wash) plus what the code uses: `variant` (text | circle | avatar | card)
// and the anti-flicker timing — nothing is drawn for `delay` ms (300), and once drawn it stays at
// least `minVisible` ms (500). shadcn's skeleton draws at once; pass `delay={0}` for that.

/** True once `delay` ms have passed; once true, stays true for at least `minVisible` ms. */
function useDelayedLoading(delay: number, { minVisible = 500 }: { minVisible?: number } = {}) {
  const [visible, setVisible] = React.useState(delay <= 0);
  const shownAt = React.useRef<number | null>(null);
  React.useEffect(() => {
    const show = () => {
      shownAt.current = Date.now();
      setVisible(true);
    };
    if (delay <= 0) {
      shownAt.current ??= Date.now();
      setVisible(true);
      return;
    }
    const hold = shownAt.current === null ? 0 : Math.max(0, minVisible - (Date.now() - shownAt.current));
    const timers: number[] = [];
    if (hold > 0) timers.push(window.setTimeout(() => setVisible(false), hold));
    else setVisible(false);
    timers.push(window.setTimeout(show, hold + delay));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [delay, minVisible]);
  return visible;
}

type SkeletonProps = React.ComponentProps<"div"> & {
  variant?: "text" | "circle" | "card" | "avatar";
  /** ms before it is drawn (default 300). */
  delay?: number;
  /** ms it stays once drawn (default 500). */
  minVisible?: number;
};

function Skeleton({ className, variant, delay = 300, minVisible = 500, ...props }: SkeletonProps) {
  const visible = useDelayedLoading(delay, { minVisible });
  if (!visible) return null;
  return (
    <div
      data-slot="skeleton"
      aria-hidden
      className={cn(
        "animate-pulse bg-(--accent)",
        variant === "text" && "h-3 rounded-sm",
        variant === "circle" && "aspect-square rounded-full",
        variant === "avatar" && "size-8 rounded-full",
        variant === "card" && "rounded-lg",
        !variant && "rounded-md",
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton, useDelayedLoading, type SkeletonProps };
