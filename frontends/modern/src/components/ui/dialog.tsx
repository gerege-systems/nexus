"use client";

import * as React from "react";
import { XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";
import { uiStrings } from "@/components/ui/strings";

// shadcn/ui new-york-v4 `dialog`, with upstream's class strings. Additions the code relies on:
// DialogContent `size` (sm 400 / md 512 / lg 720), `showClose` (alias of shadcn's `showCloseButton`)
// and `returnFocusTo` (where focus goes when the dialog closes).

/** Where focus goes when a dialog or sheet closes, instead of the trigger Radix would pick. */
type ReturnFocusRef = React.RefObject<HTMLElement | null>;

function withReturnFocus(target: ReturnFocusRef | undefined, handler: ((event: Event) => void) | undefined) {
  if (!target) return handler;
  return (event: Event) => {
    handler?.(event);
    if (event.defaultPrevented) return;
    const node = target.current;
    if (node) {
      event.preventDefault();
      node.focus();
    }
  };
}

function Dialog(props: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger(props: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal(props: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose(props: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 z-[var(--z-overlay)] bg-overlay",
        "data-[state=open]:animate-in data-[state=closed]:animate-out",
        "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
        className,
      )}
      {...props}
    />
  );
}

type DialogContentProps = React.ComponentProps<typeof DialogPrimitive.Content> & {
  /** The corner ✕. Default true. */
  showClose?: boolean;
  /** shadcn's name for `showClose`. */
  showCloseButton?: boolean;
  /** Max width from 640px up: sm 400px, md 512px (shadcn's `sm:max-w-lg`, default), lg 720px. */
  size?: "sm" | "md" | "lg";
  returnFocusTo?: ReturnFocusRef;
};

function DialogContent({
  className,
  children,
  showClose,
  showCloseButton,
  size = "md",
  returnFocusTo,
  onCloseAutoFocus,
  ...props
}: DialogContentProps) {
  const close = showClose ?? showCloseButton ?? true;
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        onCloseAutoFocus={withReturnFocus(returnFocusTo, onCloseAutoFocus)}
        className={cn(
          // shadcn's `dialog-content` (on `bg-background`), over this product's z-index scale and sizes.
          "fixed top-[50%] left-[50%] z-[var(--z-modal)] grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4",
          "rounded-lg border bg-background p-6 text-foreground shadow-lg duration-200 outline-none",
          "data-[state=open]:animate-in data-[state=closed]:animate-out",
          "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
          "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
          size === "sm" && "sm:max-w-[400px]",
          size === "md" && "sm:max-w-lg",
          size === "lg" && "sm:max-w-[720px]",
          className,
        )}
        {...props}
      >
        {children}
        {close && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            aria-label={uiStrings.dialog.close}
            className={cn(
              // shadcn's close: a bare ✕ at 70% that firms on hover — on a 44px target (the owner's standard,
              // 2026-11-27: everything pressed is 44px), the ✕ where it stood.
              "absolute top-1.5 right-1.5 inline-flex size-11 items-center justify-center rounded-xs opacity-70 ring-offset-background transition-opacity hover:opacity-100",
              "focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none",
              "data-[state=open]:bg-(--accent) data-[state=open]:text-muted-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0",
            )}
          >
            <XIcon className="size-4" aria-hidden />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="dialog-header" className={cn("flex flex-col gap-2 text-center sm:text-left", className)} {...props} />;
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="dialog-footer" className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)} {...props} />;
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title data-slot="dialog-title" className={cn("text-lg leading-none font-semibold", className)} {...props} />;
}

function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description data-slot="dialog-description" className={cn("text-sm text-muted-foreground", className)} {...props} />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  withReturnFocus,
  type DialogContentProps,
  type ReturnFocusRef,
};
