"use client";

import { Spinner } from "@/components/ui/spinner";
import { useI18n } from "@/shared/i18n";

/**
 * The whole screen while the shell is not there yet: its code is on the way
 * (app/providers.tsx fetches it for a signed-in address only), or it is asking
 * who is looking (shell/layout). One component for both, so the wait reads as
 * one wait.
 */
export function ShellLoading() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-dvh items-center justify-center gap-3 bg-background text-sm font-medium text-foreground-muted" role="status">
      <Spinner decorative />
      {t("web.message.loading_platform")}
    </div>
  );
}
