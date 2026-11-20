"use client";

import { createElement, use } from "react";
import { notFound } from "next/navigation";
// The screen is the account route's page, without that route's layout: its dictionary is loaded here.
import "@/shared/i18n/apps/integrations";
import { Storage } from "@/features/integrations/storage";
import ProfilePage from "@/app/(account)/account/(home)/profile/page";
import { InstallApp } from "@/portals/me/board/me-install";
import { BoardVerify } from "@/portals/me/board/me-profile";
import { ME_PARTS, MeSettingsFrame, type MePart } from "@/portals/me/board/me-settings";

const SCREENS: Record<MePart, () => React.ReactNode> = {
  // The core's own «Миний мэдээлэл», as it is.
  profile: ProfilePage,
  verify: BoardVerify,
  storage: () => <Storage connections="/account/settings/integrations" />,
  install: InstallApp,
};

// «2 самбар» › «Тохиргоо»: the board's menu, the core's screen for the part.
export default function MeSettingsPage({ params }: { params: Promise<{ part?: string[] }> }) {
  const part = (use(params).part?.[0] ?? "profile") as MePart;
  if (!ME_PARTS.includes(part)) notFound();
  return <MeSettingsFrame part={part}>{createElement(SCREENS[part], { key: part })}</MeSettingsFrame>;
}
