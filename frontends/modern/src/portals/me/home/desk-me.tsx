"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The person's «Нүүр» (shared/desk, esign's desk): what organisations ask of them and have not been answered, then what is
// left to make the account safe (e-ID, a passkey, two-step). Their overview and report are the bar's 📊 (/account/overview).

import { useSignInMethods } from "@/shared/hooks/sign-in-methods";
import "@/shared/i18n/apps/reports";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { IdCard, KeyRound, PenLine, ShieldCheck } from "lucide-react";
import { Desk, type DeskItem } from "@/shared/desk";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { asksSomething } from "@/shared/notification-asks";
import { openNotificationLink } from "@/shared/open-notification-link";
import { api } from "@/shell/api";
import { usePersonHome } from "./use-person-home";

export function PersonDesk() {
  const { t } = useI18n();
  const router = useRouter();
  const home = usePersonHome();
  // A passkey and a second step only where those ways in are switched on (off in the core).
  const methods = useSignInMethods();
  const [passkeys, setPasskeys] = useState<number | null>(null);
  const [twoFactor, setTwoFactor] = useState<boolean | null>(null);
  useEffect(() => {
    api.passkeys().then(
      (r) => setPasskeys(r.passkeys.length),
      () => setPasskeys(null),
    );
    api.twoFactorStatus().then(
      (r) => setTwoFactor(r.enabled),
      () => setTwoFactor(null),
    );
  }, []);

  const asks: DeskItem[] = (home.notifications ?? [])
    .filter((n) => asksSomething(n) && !n.read_at)
    .map((n) => ({
      id: n.id,
      icon: <PenLine />,
      title: n.title,
      sub: [n.sender, formatMoment(n.created_at)].filter(Boolean).join(" · "),
      sentence: n.body || n.title,
      facts: [
        [t("desk.from"), n.sender || t("desk.platform")],
        [t("desk.when"), formatMoment(n.created_at)],
      ],
      action: {
        label: t("desk.answer"),
        onClick: () => {
          if (!openNotificationLink(n.link, router.push)) router.push("/account/messages?f=requests");
        },
      },
      dot: "turn" as const,
    }));
  const eid = home.dashboard ? !!home.dashboard.eid_linked : null;
  const safety: DeskItem[] = [
    eid === false && {
      id: "eid",
      icon: <IdCard />,
      title: t("desk.me.eid_t"),
      sub: t("desk.me.eid_s"),
      sentence: t("desk.me.eid_d"),
      action: { label: t("desk.me.eid_a"), href: "/account/profile" },
      dot: "turn" as const,
    },
    methods?.passkey &&
      passkeys === 0 && {
        id: "passkey",
        icon: <KeyRound />,
        title: t("desk.me.passkey_t"),
        sub: t("desk.me.passkey_s"),
        sentence: t("desk.me.passkey_d"),
        action: { label: t("desk.me.passkey_a"), href: "/account/settings" },
        dot: "turn" as const,
      },
    methods?.password &&
      twoFactor === false && {
        id: "2fa",
        icon: <ShieldCheck />,
        title: t("desk.me.twofa_t"),
        sub: t("desk.me.twofa_s"),
        sentence: t("desk.me.twofa_d"),
        action: { label: t("desk.me.twofa_a"), href: "/account/settings" },
        dot: "turn" as const,
      },
  ].filter(Boolean) as DeskItem[];

  return (
    <Desk
      loading={home.notifications === null && !home.error}
      items={[...asks, ...safety]}
      normal={[
        { label: t("web.notifications.title"), href: "/account/messages/notifications" },
        { label: t("reports.home.title"), href: "/account/overview" },
      ]}
    />
  );
}
