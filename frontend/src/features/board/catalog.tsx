"use client";

/**
 * The platform's own services, made from what the core already does — nothing of any app's
 * business: the person's (signing with their e-ID, their signed documents) and, in an
 * organisation, its signing. Joining or
 * opening an organisation are the core's dialogs (features/profile).
 */

import React, { useState } from "react";
import { FolderOpen, PenLine } from "lucide-react";

import { AskToJoinDialog, FoundOrganisationDialog } from "@/features/profile/organisations-section";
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

// What the classic «Үйлчилгээ» has (features/home/services): a home's signing and signed documents, an organisation's signing.
export const PERSONAL: PlatformService[] = [
  { id: "sign", icon: <PenLine />, label: "web.services.sign", desc: "web.services.sign_desc", href: "/board/services/sign" },
  { id: "library", icon: <FolderOpen />, label: "web.services.library", desc: "web.services.library_desc", href: "/account/library" },
];

export const ORGANISATION: PlatformService[] = [
  { id: "org-sign", icon: <PenLine />, label: "web.services.org_signing", desc: "web.services.org_signing_desc", href: "/signing" },
];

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
