"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useEffect, useId, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, cn, useMediaQuery } from "@gerege-systems/ui";
import { keepTypedInput } from "@/shared/dialog";
import { useBrandAccentScope } from "@/shared/brand-accent";
import { sheetStack } from "./sheet-stack";

/**
 * A library Sheet that knows it is part of a stack.
 *
 * Open one from inside another — a confirmation over the form it confirms, a
 * reason over the account it freezes — and the one beneath steps back: a
 * little smaller, nudged away, dimmed, so a person can see they are one layer
 * deep and that closing this one returns them to the other. The page under the
 * first sheet recedes the same way when it carries `useSheetHost()`'s props.
 * The geometry is CSS (app/app-screens.css, «Stacked sheets»); this component
 * only says how many sheets stand on top of it.
 *
 * It rises from the bottom on a phone and slides in from the right from `sm`
 * up — a bottom sheet is where a thumb is, a side panel is where a desktop
 * reader's eye already goes.
 *
 * Everything else is the library's: focus trap, Escape closing only the top
 * one, the overlay. Typed input survives a stray click outside, as every
 * dialog in this shell does (src/shared/dialog.ts).
 */
export function StackedSheet({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  const stack = useSyncExternalStore(sheetStack.subscribe, sheetStack.snapshot, sheetStack.serverSnapshot);
  const wide = useMediaQuery("(min-width: 640px)");
  const side = wide ? "right" : "bottom";
  // Portalled to <body>, so the screen's brand colour has to be carried across.
  const scope = useBrandAccentScope();

  useEffect(() => {
    if (!open) return;
    sheetStack.push(id);
    return () => sheetStack.remove(id);
  }, [open, id]);

  const position = stack.indexOf(id);
  const behind = position < 0 ? 0 : stack.length - 1 - position;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={side}
        data-side={side}
        data-behind={behind}
        style={{ ...scope?.style, "--sheet-behind": behind } as CSSProperties}
        className={cn(
          scope?.className,
          "stacked-sheet overflow-y-auto",
          side === "bottom" ? "max-h-[92dvh] rounded-t-2xl" : "w-full sm:max-w-md",
          className,
        )}
        {...keepTypedInput()}
      >
        {side === "bottom" ? <span aria-hidden className="mx-auto -mt-3 h-1 w-10 shrink-0 rounded-full bg-line-strong" /> : null}
        <SheetHeader className="pe-8">
          <SheetTitle>{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4">{children}</div>
        {footer ? <SheetFooter className="mt-auto">{footer}</SheetFooter> : null}
      </SheetContent>
    </Sheet>
  );
}

/**
 * Props for the element the first sheet opens over — usually the screen's
 * root — so it recedes while any sheet is open.
 */
export function useSheetHost(): { "data-sheet-host": ""; "data-receded": "true" | "false" } {
  const stack = useSyncExternalStore(sheetStack.subscribe, sheetStack.snapshot, sheetStack.serverSnapshot);
  return { "data-sheet-host": "", "data-receded": stack.length > 0 ? "true" : "false" };
}
