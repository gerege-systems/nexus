"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ConnectionLost, Locked, NotFound, ServerError } from "@/components/ui/illustrations";
import { uiStrings } from "@/components/ui/strings";

// Not in shadcn; kept with the former gerege-ui library's API: `variant` 403 | 404 | 500 | generic (each with a
// drawing, title and description that `illustration`/`title`/`description` override), `action` or
// `onRetry` (draws «Дахин оролдох»), `headingLevel`, `live` (role=alert).
const presets = {
  403: { Art: Locked, title: uiStrings.errorState.forbiddenTitle, description: uiStrings.errorState.forbiddenDescription },
  404: { Art: NotFound, title: uiStrings.errorState.notFoundTitle, description: uiStrings.errorState.notFoundDescription },
  500: { Art: ServerError, title: uiStrings.errorState.serverTitle, description: uiStrings.errorState.serverDescription },
  generic: { Art: ConnectionLost, title: uiStrings.errorState.genericTitle, description: uiStrings.errorState.genericDescription },
} as const;

type ErrorStateProps = Omit<React.ComponentProps<"div">, "title"> & {
  variant?: "403" | "404" | "500" | "generic";
  title?: React.ReactNode;
  description?: React.ReactNode;
  illustration?: React.ReactNode;
  action?: React.ReactNode;
  onRetry?: () => void;
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  live?: boolean;
};

function ErrorState({
  variant = "generic",
  title,
  description,
  illustration,
  action,
  onRetry,
  headingLevel = 3,
  live,
  className,
  ...props
}: ErrorStateProps) {
  const preset = presets[variant];
  const Heading = `h${headingLevel}` as const;
  return (
    <div
      data-slot="error-state"
      className={cn(
        "flex min-w-0 flex-col items-center justify-center gap-3 rounded-lg border p-6 text-center text-balance md:p-12",
        className,
      )}
      role={live ? "alert" : undefined}
      {...props}
    >
      {illustration ?? <preset.Art className="size-32" />}
      <Heading className="text-lg font-medium tracking-tight text-foreground">{title ?? preset.title}</Heading>
      <p className="max-w-sm text-sm/relaxed text-muted-foreground">{description ?? preset.description}</p>
      {(action || onRetry) && (
        <div className="mt-3 flex items-center gap-2">
          {action ?? (
            <Button onClick={onRetry} variant="outline">
              {uiStrings.errorState.tryAgain}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export { ErrorState, type ErrorStateProps };
