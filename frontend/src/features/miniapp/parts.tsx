"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { CSSProperties, ReactNode } from "react";
import { Badge, EmptyState, ErrorState, IconButton, cn, toast } from "@gerege-systems/ui";
import { Copy, LayoutGrid, PackageOpen, ShieldOff } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { errorStatus } from "@/shared/api/error";
import type { AppKind, AppStatus, Issue, ReviewStatus } from "@/features/miniapp/api/miniapp";
import { appear } from "@/shared/motion/appear";
import { describeMiniappError } from "./form";

// The round icon a card's title sits beside; shared with every overview screen.
export { IconChip } from "@/shared/card-parts";

/**
 * A mini app's own icon, or its initial on its own colour when it has none (or
 * the image fails). The colour is the app's accent_color — #RRGGBB, checked by
 * the registry — so it is the developer's brand, not this deployment's.
 */
export function AppIcon({ name, iconUrl, accent, size = 44 }: { name: string; iconUrl?: string; accent?: string; size?: number }) {
  const colour = /^#[0-9a-fA-F]{6}$/.test(accent || "") ? accent : undefined;
  const initial = (name.trim()[0] || "?").toUpperCase();
  return (
    <span
      aria-hidden
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-xl bg-accent-soft font-semibold text-accent"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42), ...(colour ? { background: colour, color: "#fff" } : null) }}
    >
      {initial}
      {iconUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- a mini app's icon is a URL its developer chose, on their own origin
        <img
          src={iconUrl}
          alt=""
          width={size}
          height={size}
          className="absolute inset-0 size-full object-cover"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      ) : null}
    </span>
  );
}

const REVIEW_TONE: Record<ReviewStatus, "neutral" | "info" | "success" | "danger" | "warning"> = {
  draft: "neutral",
  in_review: "info",
  approved: "success",
  rejected: "danger",
  suspended: "warning",
};

export function ReviewBadge({ status }: { status: ReviewStatus }) {
  const { t } = useI18n();
  return (
    <Badge variant="subtle" tone={REVIEW_TONE[status] ?? "neutral"} dot>
      {t(`miniapp.review_status.${status}`)}
    </Badge>
  );
}

const STATUS_TONE: Record<AppStatus, "neutral" | "success" | "warning" | "danger"> = {
  draft: "neutral",
  active: "success",
  maintenance: "warning",
  disabled: "danger",
};

export function StatusBadge({ status }: { status: AppStatus }) {
  const { t } = useI18n();
  return (
    <Badge variant="outline" tone={STATUS_TONE[status] ?? "neutral"}>
      {t(`miniapp.status.${status}`)}
    </Badge>
  );
}

/** What an app is — said only for a merchant, since every app was a mini app before there were two kinds. */
export function KindBadge({ kind }: { kind: AppKind }) {
  const { t } = useI18n();
  if (kind !== "merchant") return null;
  return (
    <Badge variant="outline" tone="info">
      {t("miniapp.kind.merchant")}
    </Badge>
  );
}

/** Copies `value` and says so. The label names *what* is copied, for a screen reader. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const { t } = useI18n();
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast({ variant: "success", title: t("miniapp.message.copied") });
    } catch {
      toast({ variant: "danger", title: t("miniapp.message.copy_failed") });
    }
  }
  return <IconButton variant="ghost" size="sm" aria-label={label} icon={<Copy aria-hidden />} onClick={() => void copy()} />;
}

/** A read-only value in monospace, with a copy button when there is something to copy. */
export function CopyField({
  label,
  value,
  copyLabel,
  hint,
}: {
  label: string;
  value: string | null;
  copyLabel?: string;
  hint?: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-foreground">{label}</p>
      <div className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 py-1 ps-3 pe-1">
        <code className="min-w-0 flex-1 truncate py-1 font-mono text-xs text-foreground">{value || "—"}</code>
        {value && copyLabel ? <CopyButton value={value} label={copyLabel} /> : null}
      </div>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

/** The server's issues, each at its path, so a developer fixes them all in one pass. */
export function IssueList({ issues, tone = "danger" }: { issues: readonly Issue[]; tone?: "danger" | "warning" }) {
  const { t } = useI18n();
  if (issues.length === 0) return null;
  return (
    <ul
      className={cn(
        "space-y-1 rounded-lg border px-4 py-3 text-sm",
        tone === "danger" ? "border-danger-border bg-danger-soft text-danger" : "border-warning-border bg-warning-soft text-warning",
      )}
    >
      {issues.map((issue, i) => (
        <li key={`${issue.path}-${i}`} className="flex gap-2">
          <span aria-hidden>•</span>
          <span className="min-w-0">
            <span className="font-mono text-xs">{fieldLabel(issue.path, t)}</span>
            <span className="text-xs">: </span>
            {issue.message}
          </span>
        </li>
      ))}
    </ul>
  );
}

// The registry's field names as the form labels them; a manifest's JSON pointer
// stays as it is, because that is what the developer searches their file for.
function fieldLabel(path: string, t: ReturnType<typeof useI18n>["t"]): string {
  if (!path) return t("miniapp.manifest.document");
  if (path.startsWith("/")) return path;
  const key = `miniapp.field.${path}`;
  const label = t(key);
  return label === key ? path : label;
}

/**
 * What a screen shows when its first request failed.
 *
 * 403 is not drawn as a fault on the review queue: it belongs to the operator
 * organisation (MINIAPP_OPERATOR_TENANT_ID), and every organisation that
 * installed the app reaches its menu without reaching the queue — the safe
 * answer to "who may put a stranger's app in front of every person" is nobody
 * else. Elsewhere a 403 is the member's role, and the platform's sentence says so.
 */
export function MiniappState({
  error,
  onRetry,
  operator,
  feature,
}: {
  error: unknown;
  onRetry: () => void;
  operator?: boolean;
  feature?: boolean;
}) {
  const { t } = useI18n();
  const status = errorStatus(error);
  // `feature`: a route the module gained in a later release. On a deployment
  // still running an older module it is a 404, which is not a fault to retry.
  if (status === 404 && feature) {
    return (
      <EmptyState
        className="motion-appear rounded-xl border border-line bg-surface py-16"
        icon={<PackageOpen />}
        title={t("miniapp.state.unsupported_title")}
        description={t("miniapp.state.unsupported_body")}
      />
    );
  }
  if (status === 503) {
    return (
      <EmptyState
        className="motion-appear rounded-xl border border-line bg-surface py-16"
        icon={<LayoutGrid />}
        title={t("miniapp.state.off_title")}
        description={t("miniapp.state.off_body")}
      />
    );
  }
  if (status === 403 && operator) {
    return (
      <EmptyState
        className="motion-appear rounded-xl border border-line bg-surface py-16"
        icon={<ShieldOff />}
        title={t("miniapp.review.operator_only_title")}
        description={t("miniapp.review.operator_only_body")}
      />
    );
  }
  return <ErrorState variant="generic" description={describeMiniappError(error, t)} onRetry={onRetry} />;
}

/** A label/value row in a definition list. */
export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-3 py-2">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-end font-medium text-foreground">{children}</dd>
    </div>
  );
}

/**
 * `appear(i)` with the element's own classes kept: spreading appear() after a
 * className replaces it, and a card that lost its spacing to an animation is
 * the kind of bug nobody notices until the screenshot.
 */
export function appearing(index: number, className?: string): { className: string; style: CSSProperties } {
  const anim = appear(index);
  return { className: cn(anim.className, className), style: anim.style };
}
