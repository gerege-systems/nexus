"use client";

/**
 * The platform's own services, made from what the core already does — nothing of any app's
 * business: the person's (signing with their e-ID, their signed documents) and, in an
 * organisation, its signing. Joining or
 * opening an organisation are the core's dialogs (portals/me/profile).
 */

import React, { useState } from "react";
import { PenLine } from "lucide-react";

import { AskToJoinDialog, FoundOrganisationDialog } from "@/portals/me/profile/organisations-section";
import { type TranslationKey } from "@/shared/i18n";
import { forgetTenants } from "@/shell/tenant-choices";

export type Dialog = "join" | "found";
export type PlatformService = {
  id: string;
  icon: React.ReactNode;
  label: TranslationKey;
  desc: TranslationKey;
  href?: string;
  dialog?: Dialog;
  admin?: boolean;
};

// What the classic «Үйлчилгээ» has (portals/me/home/services): a home's signing.
export const PERSONAL: PlatformService[] = [
  { id: "sign", icon: <PenLine />, label: "web.services.sign", desc: "web.services.sign_desc", href: "/account/services/sign" },
];

export const ORGANISATION: PlatformService[] = [];

/** The core's join and found dialogs, opened by a service card: `open` picks one. */
export function useJoinDialogs() {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const node =
    dialog === "join" ? (
      <AskToJoinDialog onClose={() => setDialog(null)} onAsked={forgetTenants} />
    ) : dialog === "found" ? (
      <FoundOrganisationDialog onClose={() => setDialog(null)} />
    ) : null;
  return { open: setDialog, node };
}
