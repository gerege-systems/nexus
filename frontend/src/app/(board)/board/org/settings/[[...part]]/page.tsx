"use client";

import { createElement, use } from "react";
import { notFound } from "next/navigation";
import "@/shared/i18n/apps/integrations";
import ProfileDetailsPage from "@/app/(account)/account/profile-details/page";
import ApiPage from "@/app/(organisation)/settings/api/page";
import GeneralPage from "@/app/(organisation)/settings/general/page";
import IntegrationsPage from "@/app/(organisation)/settings/integrations/page";
import StoragePage from "@/app/(organisation)/settings/storage/page";
import { BoardBilling } from "@/features/board/billing";
import { BoardPeople } from "@/features/board/people";
import { ORG_PARTS, SettingsBoard, type OrgPart } from "@/features/board/settings";

const CORE: Partial<Record<OrgPart, () => React.ReactNode>> = {
  profile: GeneralPage,
  details: ProfileDetailsPage,
  access: BoardPeople,
  billing: BoardBilling,
  storage: StoragePage,
  integrations: IntegrationsPage,
  api: ApiPage,
};

export default function OrgSettingsPage({ params }: { params: Promise<{ part?: string[] }> }) {
  const part = (use(params).part?.[0] ?? "profile") as OrgPart;
  if (!ORG_PARTS.includes(part)) notFound();
  return <SettingsBoard part={part}>{CORE[part] ? createElement(CORE[part], { key: part }) : null}</SettingsBoard>;
}
