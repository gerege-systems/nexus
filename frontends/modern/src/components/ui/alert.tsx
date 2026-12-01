"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { CircleCheckIcon, CircleXIcon, InfoIcon, TriangleAlertIcon, XIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { uiStrings } from "@/components/ui/strings";

// shadcn/ui new-york-v4 `alert`, with the API the code uses: `variant` default | info | success |
// warning | danger (shadcn: default | destructive — `destructive` is accepted as `danger`), `title`,
// a per-variant icon (`icon={false}` hides it), `dismissible`/`onDismiss`/`open`/`onOpenChange`,
// `live` (role=alert for danger, status otherwise) and `headingLevel`. AlertTitle and
// AlertDescription are shadcn's parts, for new code that composes instead of passing `title`.
// Drawn as upstream's: a card-coloured box, the tone in the title and icon, the description a step quieter.
const alertVariants = cva(["relative flex w-full items-start gap-3 rounded-lg border bg-card px-4 py-3 text-sm"], {
  variants: {
    variant: {
      default: "text-card-foreground",
      info: "text-info-text **:data-[slot=alert-description]:text-info-text/90",
      success: "text-success-text **:data-[slot=alert-description]:text-success-text/90",
      warning: "text-warning-text **:data-[slot=alert-description]:text-warning-text/90",
      danger: "text-destructive **:data-[slot=alert-description]:text-destructive/90",
      destructive: "text-destructive **:data-[slot=alert-description]:text-destructive/90",
    },
  },
  defaultVariants: { variant: "default" },
});

const iconClass = "mt-0.5 size-4 shrink-0 text-current";
const icons = {
  default: null,
  info: <InfoIcon className={iconClass} aria-hidden />,
  success: <CircleCheckIcon className={iconClass} aria-hidden />,
  warning: <TriangleAlertIcon className={iconClass} aria-hidden />,
  danger: <CircleXIcon className={iconClass} aria-hidden />,
  destructive: <CircleXIcon className={iconClass} aria-hidden />,
} as const;

type AlertProps = Omit<React.ComponentProps<"div">, "title"> &
  VariantProps<typeof alertVariants> & {
    title?: React.ReactNode;
    dismissible?: boolean;
    onDismiss?: () => void;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    /** The variant's icon by default; `false` draws none. */
    icon?: React.ReactNode | false;
    /** Announce it: role="alert" for danger, role="status" otherwise. */
    live?: boolean;
    headingLevel?: 2 | 3 | 4 | 5 | 6;
  };

function Alert({
  className,
  variant = "default",
  title,
  dismissible,
  onDismiss,
  open,
  onOpenChange,
  icon,
  live = false,
  headingLevel = 3,
  children,
  ...props
}: AlertProps) {
  const [shown, setShown] = React.useState(true);
  if (!(open ?? shown)) return null;

  const dismiss = () => {
    if (open === undefined) setShown(false);
    onOpenChange?.(false);
    onDismiss?.();
  };
  const tone = variant ?? "default";
  const glyph = icon === false ? null : (icon ?? icons[tone]);
  const danger = tone === "danger" || tone === "destructive";
  const Heading = `h${headingLevel}` as const;

  return (
    <div
      data-slot="alert"
      role={live ? (danger ? "alert" : "status") : undefined}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      {glyph}
      <div className="min-w-0 flex-1">
        {title && <Heading className="mb-0.5 line-clamp-1 min-h-4 font-medium tracking-tight">{title}</Heading>}
        <div data-slot="alert-description" className="text-sm text-muted-foreground [&_p]:leading-relaxed">
          {children}
        </div>
      </div>
      {dismissible && (
        <button
          type="button"
          aria-label={uiStrings.alert.dismiss}
          onClick={dismiss}
          className={cn(
            "relative inline-flex size-6 shrink-0 items-center justify-center rounded-md",
            // 24px visual, 44px hit area (WCAG 2.5.8) via an invisible halo.
            'before:absolute before:-inset-2.5 before:content-[""]',
            "opacity-70 outline-none transition-opacity hover:opacity-100",
            "focus-visible:ring-[3px] focus-visible:ring-ring/50",
          )}
        >
          <XIcon className="size-3.5" aria-hidden />
        </button>
      )}
    </div>
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-title" className={cn("line-clamp-1 min-h-4 font-medium tracking-tight", className)} {...props} />;
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-description" className={cn("text-sm text-muted-foreground [&_p]:leading-relaxed", className)} {...props} />;
}

export { Alert, AlertDescription, AlertTitle, alertVariants, type AlertProps };
