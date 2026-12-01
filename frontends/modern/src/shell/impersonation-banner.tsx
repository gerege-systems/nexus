"use client";

import { ShieldCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { useI18n } from "@/shared/i18n";

/**
 * The banner an operator's borrowed session wears.
 *
 * Rendered above everything, in a colour nothing else on this platform uses,
 * with no way to dismiss it. That is the whole specification: the person whose
 * account this is — and anybody standing behind them — must be able to see at
 * a glance that what is on the screen is not an ordinary session. It is drawn
 * from `impersonated` on /me, which comes from the session row itself, so no
 * client-side state can turn it off.
 */
export function ImpersonationBanner({ active }: { active: boolean }) {
  // Its own useI18n rather than the translate function passed down: the type of
  // `t` is the dictionary's key union, and threading it through a prop turns
  // every call site into a cast.
  const { t } = useI18n();
  if (!active) return null;
  return (
    <Alert
      variant="warning"
      live
      icon={<ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />}
      className="shrink-0 rounded-none border-x-0 border-t-0 px-4 py-2 font-medium"
    >
      {t("web.message.impersonated")}
    </Alert>
  );
}
