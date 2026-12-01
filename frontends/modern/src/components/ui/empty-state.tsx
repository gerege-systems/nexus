"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { InboxEmpty } from "@/components/ui/illustrations";

// shadcn's nearest is `empty` (composed parts); this keeps the former gerege-ui library's one-component API:
// `title` (required), `description`, `icon` (in a round tile) or `illustration` (an empty inbox by
// default), `action`, `secondaryAction`, `headingLevel`.
type EmptyStateProps = Omit<React.ComponentProps<"div">, "title"> & {
  icon?: React.ReactNode;
  illustration?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
};

function EmptyState({
  icon,
  illustration,
  title,
  description,
  action,
  secondaryAction,
  headingLevel = 3,
  className,
  ...props
}: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div
      data-slot="empty-state"
      className={cn(
        // shadcn's `empty`: no fill, a dashed hairline, the icon in a muted tile, a medium-weight title.
        "flex min-w-0 flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-6 text-center text-balance md:p-12",
        className,
      )}
      {...props}
    >
      {illustration ||
        (icon ? (
          <div className="mb-2 flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground [&_svg:not([class*='size-'])]:size-6">
            {icon}
          </div>
        ) : (
          <InboxEmpty className="size-24" />
        ))}
      <Heading className="text-lg font-medium tracking-tight text-foreground">{title}</Heading>
      {description && <p className="max-w-sm text-sm/relaxed text-muted-foreground">{description}</p>}
      {(action || secondaryAction) && (
        <div className="mt-3 flex items-center gap-2">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}

export { EmptyState, type EmptyStateProps };
