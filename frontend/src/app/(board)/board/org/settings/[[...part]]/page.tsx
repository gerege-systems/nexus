"use client";

import { createElement, use } from "react";
import { notFound } from "next/navigation";
// These screens are the organisation routes' pages, without those routes' layouts: their dictionary is loaded here.
import "@/shared/i18n/apps/integrations";
import ApiPage from "@/app/(organisation)/settings/api/page";
import IntegrationsPage from "@/app/(organisation)/settings/integrations/page";
import StoragePage from "@/app/(organisation)/settings/storage/page";
import { BoardBilling } from "@/features/board/billing";
import { BoardPeople } from "@/features/board/people";
import { ORG_PARTS, SettingsBoard, type OrgPart } from "@/features/board/settings";

// The core's screens for the parts the board does not draw itself.
const CORE: Partial<Record<OrgPart, () => React.ReactNode>> = {
  access: BoardPeople,
  billing: BoardBilling,
  storage: StoragePage,
  integrations: IntegrationsPage,
  api: ApiPage,
};

// «2 самбар» › «Байгууллага» › «Тохиргоо»: the board's menu; its own record, or the core's screen.
export default function OrgSettingsPage({ params }: { params: Promise<{ part?: string[] }> }) {
  const part = (use(params).part?.[0] ?? "profile") as OrgPart;
  if (!ORG_PARTS.includes(part)) notFound();
  const core = CORE[part];
  return <SettingsBoard part={part}>{core ? createElement(core, { key: part }) : null}</SettingsBoard>;
}
