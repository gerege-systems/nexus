"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { Skeleton } from "@gerege-systems/ui";
import { useResource } from "@/shared/hooks/use-resource";
import { api } from "@/shell/api";
import { CredentialsSection } from "./credentials-section";
import { LeaveSection } from "./leave-section";
import { PasskeysSection } from "./passkeys-section";
import { NotificationMailSection } from "./notification-mail-section";
import { TwoFactorSection } from "./two-factor-section";
import type { Profile } from "./types";
import { AccountSettingsPhone } from "./settings-phone";
import { usePhone } from "@/shared/hooks/use-phone";

/**
 * The person's account, everything they may set about themselves in one tab:
 * how they sign in, the mail they get, and leaving. The language is the user
 * menu's; the time zone is Ulaanbaatar's. The profile — who they are, their e-ID record — stays on the home's
 * «Профайл».
 */
export function AccountSettings() {
  // The full record, as the home reads it (features/home/use-person-home).
  const profile = useResource(async () => (await api.profile()) as Profile, { initial: null as Profile | null });
  const phone = usePhone();
  if (!profile.data) return <Skeleton variant="card" className="h-64" />;
  if (phone)
    return <AccountSettingsPhone profile={profile.data} onChange={(next) => profile.setData((p) => (p ? { ...p, ...next } : p))} />;
  const { username, has_password: hasPassword } = profile.data;
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <CredentialsSection
        username={username ?? ""}
        hasPassword={!!hasPassword}
        onChange={(next) => profile.setData((p) => (p ? { ...p, ...next } : p))}
      />
      <PasskeysSection />
      {hasPassword && <TwoFactorSection />}
      <NotificationMailSection />
      <LeaveSection />
    </div>
  );
}
