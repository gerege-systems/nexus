"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { CircleCheckIcon, CircleXIcon, InfoIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import { Toast as ToastPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";
import { uiStrings } from "@/components/ui/strings";

// Not shadcn's `sonner`: Radix Toast with the former gerege-ui library's API, so a call site keeps
// `toast({ title, description?, variant?, duration?, action?, id? })` and the app keeps one
// <Toaster />. The store is this module's own: a toast pushed here is drawn only by this file's
// Toaster (the library's Toaster draws the library's store).

type ToastVariant = "default" | "success" | "warning" | "danger" | "info";

type ToastInput = {
  /** Same id → the toast is updated in place. */
  id?: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  variant?: ToastVariant;
  /** ms; 0 = until closed. Default per variant: 4s, warning 6s, danger until closed. */
  duration?: number;
  action?: { label: React.ReactNode; altText: string; onClick: () => void };
};

type ToastItem = ToastInput & { id: string; open: boolean; variant: ToastVariant; duration: number };

const MAX_TIMED = 3;
const TOAST_DURATIONS: Record<ToastVariant, number> = { default: 4000, success: 4000, info: 4000, warning: 6000, danger: 0 };

const EMPTY: ToastItem[] = [];
let toasts: ToastItem[] = EMPTY;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function push(input: ToastInput): string {
  const id = input.id ?? `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const existing = toasts.find((t) => t.id === id);
  let next: ToastItem[];
  if (existing) {
    next = toasts.map((t) => {
      if (t.id !== id) return t;
      const variant = input.variant ?? t.variant ?? "default";
      const duration = input.duration ?? (input.variant ? TOAST_DURATIONS[variant] : t.duration);
      return { ...t, ...input, id, variant, duration, open: true };
    });
  } else {
    const variant = input.variant ?? "default";
    next = [{ ...input, id, open: true, variant, duration: input.duration ?? TOAST_DURATIONS[variant] }, ...toasts];
  }
  // At most three timed toasts at once; ones that wait to be closed are never dropped.
  let timed = 0;
  toasts = next.filter((t) => t.duration === 0 || timed++ < MAX_TIMED);
  emit();
  return id;
}

function dismiss(id: string) {
  toasts = toasts.map((t) => (t.id === id ? { ...t, open: false } : t));
  emit();
}

function remove(id: string) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Show a toast from anywhere (no hook needed); returns its id. */
const toast = (input: ToastInput) => push(input);

function useToast() {
  const list = React.useSyncExternalStore(
    subscribe,
    () => toasts,
    () => EMPTY,
  );
  return { toasts: list, push, dismiss, remove };
}

function ToastProvider(props: React.ComponentProps<typeof ToastPrimitive.Provider>) {
  return <ToastPrimitive.Provider data-slot="toast-provider" {...props} />;
}

function ToastViewport({ className, label, ...props }: React.ComponentProps<typeof ToastPrimitive.Viewport>) {
  return (
    <ToastPrimitive.Viewport
      data-slot="toast-viewport"
      label={label ?? uiStrings.toast.region}
      className={cn(
        // pointer-events-none: the viewport is a box over the page even with no toast in it (its padding alone covered
        // the bar's top right — the workspace switch could not be pressed); only a toast itself takes the pointer.
        "pointer-events-none fixed right-0 bottom-0 z-[var(--z-toast)] flex max-h-dvh w-full flex-col-reverse gap-2 p-6",
        // Notch / home-indicator insets (viewport-fit=cover).
        "pr-[max(1.5rem,env(safe-area-inset-right))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(1.5rem,env(safe-area-inset-left))]",
        "sm:top-4 sm:right-4 sm:bottom-auto sm:max-w-sm sm:flex-col",
        className,
      )}
      {...props}
    />
  );
}

const toastVariants = cva(
  [
    "group pointer-events-auto relative flex w-full items-start gap-3",
    // shadcn's toast (sonner) surface: the popover colours, the tone carried by the icon and the title.
    "overflow-hidden rounded-lg border bg-popover p-4 pr-8 text-popover-foreground shadow-lg",
    "data-[state=open]:animate-in data-[state=closed]:animate-out",
    "data-[state=closed]:fade-out-80 data-[state=open]:slide-in-from-right-full",
    "data-[state=closed]:slide-out-to-right-full",
    "data-[swipe=move]:translate-x-[var(--radix-toast-swipe-move-x)]",
    "data-[swipe=cancel]:translate-x-0 data-[swipe=cancel]:transition-transform",
    "data-[swipe=end]:translate-x-[var(--radix-toast-swipe-end-x)]",
  ],
  {
    variants: {
      variant: {
        default: "",
        success: "**:data-[slot=toast-title]:text-success-text",
        warning: "**:data-[slot=toast-title]:text-warning-text",
        danger: "**:data-[slot=toast-title]:text-destructive",
        info: "**:data-[slot=toast-title]:text-info-text",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

const glyphs: Record<ToastVariant, React.ReactNode> = {
  default: null,
  success: <CircleCheckIcon className="text-success-text mt-0.5 size-5 shrink-0" aria-hidden />,
  warning: <TriangleAlertIcon className="text-warning-text mt-0.5 size-5 shrink-0" aria-hidden />,
  danger: <CircleXIcon className="text-destructive mt-0.5 size-5 shrink-0" aria-hidden />,
  info: <InfoIcon className="text-info-text mt-0.5 size-5 shrink-0" aria-hidden />,
};

function Toast({
  className,
  variant = "default",
  children,
  ...props
}: React.ComponentProps<typeof ToastPrimitive.Root> & VariantProps<typeof toastVariants>) {
  return (
    <ToastPrimitive.Root data-slot="toast" className={cn(toastVariants({ variant }), className)} {...props}>
      {glyphs[variant ?? "default"]}
      <div className="flex-1 space-y-1">{children}</div>
    </ToastPrimitive.Root>
  );
}

function ToastTitle({ className, ...props }: React.ComponentProps<typeof ToastPrimitive.Title>) {
  return <ToastPrimitive.Title data-slot="toast-title" className={cn("text-sm font-medium", className)} {...props} />;
}

function ToastDescription({ className, ...props }: React.ComponentProps<typeof ToastPrimitive.Description>) {
  return <ToastPrimitive.Description data-slot="toast-description" className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

function ToastAction({ className, ...props }: React.ComponentProps<typeof ToastPrimitive.Action>) {
  return (
    <ToastPrimitive.Action
      data-slot="toast-action"
      className={cn(
        // An outline Button, `sm`.
        "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md border bg-background px-3 text-sm font-medium shadow-xs",
        "transition-all outline-none hover:bg-(--accent) hover:text-(--accent-foreground) dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
        "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
        className,
      )}
      {...props}
    />
  );
}

function ToastClose({ className, ...props }: React.ComponentProps<typeof ToastPrimitive.Close>) {
  return (
    <ToastPrimitive.Close
      data-slot="toast-close"
      aria-label={props["aria-label"] ?? uiStrings.toast.close}
      className={cn(
        "absolute top-2 right-2 inline-flex size-6 items-center justify-center rounded-xs text-foreground/50",
        "opacity-0 transition-opacity group-hover:opacity-100 hover:text-foreground",
        "outline-none focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring/50",
        className,
      )}
      {...props}
    >
      <XIcon className="size-4" aria-hidden />
    </ToastPrimitive.Close>
  );
}

/** Mount once (src/app/providers.tsx); draws every `toast(…)` made through this module. */
function Toaster() {
  const { toasts: list, dismiss: close, remove: drop } = useToast();
  React.useEffect(() => {
    const closed = list.filter((t) => !t.open);
    if (closed.length === 0) return;
    const timers = closed.map((t) => window.setTimeout(() => drop(t.id), 200));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [list, drop]);
  return (
    <ToastProvider label={uiStrings.toast.region}>
      {list.map((t) => (
        <Toast
          key={t.id}
          variant={t.variant}
          open={t.open}
          duration={t.duration === 0 ? Infinity : t.duration}
          onOpenChange={(open) => {
            if (!open) close(t.id);
          }}
        >
          {t.title && <ToastTitle>{t.title}</ToastTitle>}
          {t.description && <ToastDescription>{t.description}</ToastDescription>}
          {t.action && (
            <ToastAction altText={t.action.altText} onClick={t.action.onClick} className="mt-1">
              {t.action.label}
            </ToastAction>
          )}
          <ToastClose />
        </Toast>
      ))}
      <ToastViewport />
    </ToastProvider>
  );
}

export {
  TOAST_DURATIONS,
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  Toaster,
  toast,
  toastVariants,
  useToast,
  type ToastInput,
  type ToastInput as ToastDescriptor,
  type ToastVariant,
};
