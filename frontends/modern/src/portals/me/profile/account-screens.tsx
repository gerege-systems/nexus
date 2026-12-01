"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Two of «Миний тохиргоо»'s screens, once cards of «Миний мэдээлэл»: the organisations the person belongs
// to (register one, join one, open one) and how they sign in (username, password, passkeys, mail).

import { Building2, Lock } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { ScreenTitle } from "@/shell/page-header";
import { OrganisationsSection } from "./organisations-section";
import { SecurityCard } from "./security-card";
import type { Profile } from "./types";
import { BoardSide, SideFacts, SideNote } from "@/shared/board-side";

const useProfile = () => useResource(() => api.profile() as Promise<Profile>, { initial: null as Profile | null });

/** «Харьяалагдах байгууллага». */
export function MyOrganisations() {
  const { t } = useI18n();
  const profile = useProfile();
  return (
    <>
      <ScreenTitle icon={<Building2 />} title={t("web.settings.organisations")} subtitle={t("web.settings.organisations_sub")} />
      {profile.data ? <OrganisationsSection organisations={profile.data.organisations} askToJoin /> : <Skeleton className="h-64" />}
      <BoardSide title={t("web.settings.organisations")} sub={t("board.side.glance")}>
        <SideFacts
          rows={[
            [t("board.side.orgs_count"), profile.data ? String(profile.data.organisations.length) : "…"],
            ...(profile.data?.organisations ?? []).map((o) => [o.name, o.slug] as [string, string]),
          ]}
        />
        <SideNote>{t("board.side.orgs_note")}</SideNote>
      </BoardSide>
    </>
  );
}

/** «Аюулгүй байдал». */
export function Security() {
  const { t } = useI18n();
  const profile = useProfile();
  return (
    <>
      <ScreenTitle icon={<Lock />} title={t("web.settings.security")} subtitle={t("web.settings.security_sub")} />
      {profile.data ? (
        <SecurityCard
          username={profile.data.username ?? ""}
          hasPassword={!!profile.data.has_password}
          onChange={() => void profile.reload()}
        />
      ) : (
        <Skeleton className="h-48" />
      )}
    </>
  );
}
