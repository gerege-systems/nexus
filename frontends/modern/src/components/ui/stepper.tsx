"use client";

import * as React from "react";
import { CheckIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { uiStrings } from "@/components/ui/strings";

// Not in shadcn; kept with the former gerege-ui library's API: `steps`, `current` (0-based), `orientation`,
// `stateLabels` (the screen-reader words for complete / current / upcoming).
type Step = { title: React.ReactNode; description?: React.ReactNode };

type StepperProps = React.ComponentProps<"ol"> & {
  steps: Step[];
  current: number;
  orientation?: "horizontal" | "vertical";
  stateLabels?: { complete: string; current: string; upcoming: string };
};

function Stepper({ steps, current, orientation = "horizontal", stateLabels, className, "aria-label": ariaLabel, ...props }: StepperProps) {
  const words = stateLabels ?? {
    complete: uiStrings.stepper.complete,
    current: uiStrings.stepper.current,
    upcoming: uiStrings.stepper.upcoming,
  };
  const horizontal = orientation === "horizontal";
  return (
    <ol
      data-slot="stepper"
      aria-label={ariaLabel ?? uiStrings.stepper.label}
      className={cn(horizontal ? "flex w-full items-center" : "flex flex-col gap-6", className)}
      {...props}
    >
      {steps.map((step, index) => {
        const state = index < current ? "complete" : index === current ? "current" : "upcoming";
        const last = index === steps.length - 1;
        return (
          <li
            key={index}
            aria-current={state === "current" ? "step" : undefined}
            // min-w-0: without it the titles push the row past its container on a narrow screen.
            className={cn(horizontal ? "flex min-w-0 flex-1 items-center gap-3 last:flex-initial" : "flex items-start gap-3")}
          >
            <div className={cn(horizontal ? "flex items-center gap-3" : "flex flex-col items-center")}>
              <span
                aria-hidden
                className={cn(
                  "inline-flex size-7 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                  state === "complete" && "bg-primary text-primary-foreground",
                  state === "current" && "border-2 border-primary bg-background text-primary",
                  state === "upcoming" && "border bg-muted text-muted-foreground",
                )}
              >
                {state === "complete" ? <CheckIcon className="size-4" /> : index + 1}
              </span>
              {!horizontal && !last && <span className={cn("mt-1 min-h-6 w-px flex-1", index < current ? "bg-primary" : "bg-border")} />}
            </div>
            <div className={cn("flex flex-col", horizontal && "min-w-0")}>
              <span
                className={cn("truncate text-sm font-medium", state === "upcoming" ? "text-muted-foreground" : "text-foreground")}
                title={typeof step.title === "string" ? step.title : undefined}
              >
                {step.title}
                <span className="sr-only">, {words[state]}</span>
              </span>
              {!horizontal && step.description && <p className="mt-0.5 text-sm text-muted-foreground">{step.description}</p>}
            </div>
            {horizontal && !last && <span aria-hidden className={cn("mx-2 h-px flex-1", index < current ? "bg-primary" : "bg-border")} />}
          </li>
        );
      })}
    </ol>
  );
}

export { Stepper, type Step, type StepperProps };
