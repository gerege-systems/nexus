"use client";

import { createElement, use } from "react";
import { notFound } from "next/navigation";
// The screen is the account route's page, without that route's layout: its dictionary is loaded here.
import "@/shared/i18n/apps/integrations";
import IntegrationsPage from "@/app/(account)/account/settings/integrations/page";
import ProfilePage from "@/app/(account)/account/(home)/profile/page";
import ProfileDetailsPage from "@/app/(account)/account/profile-details/page";
import { InstallApp } from "@/features/board/me-install";
import { BoardVerify } from "@/features/board/me-profile";
import { ME_PARTS, MeSettingsFrame, type MePart } from "@/features/board/me-settings";

const SCREENS: Record<MePart, () => React.ReactNode> = {
  // The core's own «Профайл» and «Мэдээлэл ба хуваалцалт», as they are.
  profile: ProfilePage,
  details: ProfileDetailsPage,
  verify: BoardVerify,
  integrations: IntegrationsPage,
  install: InstallApp,
};

// «2 самбар» › «Тохиргоо»: the board's menu, the core's screen for the part.
export default function MeSettingsPage({ params }: { params: Promise<{ part?: string[] }> }) {
  const part = (use(params).part?.[0] ?? "profile") as MePart;
  if (!ME_PARTS.includes(part)) notFound();
  return <MeSettingsFrame part={part}>{createElement(SCREENS[part], { key: part })}</MeSettingsFrame>;
}
