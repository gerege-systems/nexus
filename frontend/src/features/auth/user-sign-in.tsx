"use client";

/**
 * A visitor's sign-in widget on the public sites (the home page, the developer
 * site): the shared sign-in card (src/shared/sign-in-card.tsx) as a popup, with
 * e-ID Mongolia's widget drawn inline — the QR at once. e-ID only: a username and
 * password are /login's.
 */

import EIDWidget from "./eid-widget";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import { SignInCardDialog } from "@/shared/sign-in-card";

export default function UserSignIn({
  open,
  onOpenChange,
  next,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where a completed sign-in goes; the deployment's home by default. */
  next?: string;
}) {
  const { t } = useI18n();
  const brand = useBrand();
  const NEXT = next || brand.homeUrl || "/account/dashboard";
  return (
    <SignInCardDialog
      open={open}
      onOpenChange={onOpenChange}
      name={t("auth.signin.title")}
      title={t("auth.signin.title")}
      host={typeof window === "undefined" ? "" : window.location.host}
      eid={<EIDWidget next={NEXT} options={{ inline: true, switchSlot: "#eid-switch-slot" }} />}
      aside={<span id="eid-switch-slot" className="contents" />}
      form={null}
    />
  );
}
