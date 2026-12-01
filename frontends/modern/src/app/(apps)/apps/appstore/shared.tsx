"use client";

/**
 * What App Publishing's three screens share: loading, failing, a version's
 * status, and a labelled select.
 */

import { useId } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/ui/error-state";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { describeError, errorStatus } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";

export type LoadFailure = { message: string; forbidden: boolean };

export function loadFailure(err: unknown, t: ReturnType<typeof useI18n>["t"]): LoadFailure {
  return { message: describeError(err, t, t("base.message.error")), forbidden: errorStatus(err) === 403 };
}

/**
 * A 403 here is most often a person standing in their own home workspace,
 * where no organisation app runs — so it says where to go, not only no.
 */
export function LoadFailed({ failure, onRetry }: { failure: LoadFailure; onRetry: () => void }) {
  const { t } = useI18n();
  if (failure.forbidden) {
    return (
      <div className="space-y-3">
        <Alert variant="info">{t("appstore.not_here")}</Alert>
        <ErrorState variant="403" description={failure.message} live />
      </div>
    );
  }
  return <ErrorState variant="generic" description={failure.message} onRetry={onRetry} live />;
}

export function Loading() {
  const { t } = useI18n();
  return (
    <p className="flex items-center justify-center gap-2 p-12 text-center text-muted" role="status">
      <Spinner size="md" decorative />
      {t("base.message.loading")}
    </p>
  );
}

const tones: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  published: "success",
  in_review: "warning",
  rejected: "danger",
  yanked: "danger",
  draft: "neutral",
};

export function StatusBadge({ status }: { status: string }) {
  const { t } = useI18n();
  return <Badge tone={tones[status] || "neutral"}>{t(`appstore.status.${status}`)}</Badge>;
}

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <Select value={value} onValueChange={(next) => onChange(next as T)} disabled={disabled}>
        <SelectTrigger id={id} />
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
