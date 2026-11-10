"use client";

/**
 * The platform's own services, made from what the core already does — nothing of any app's
 * business. The person's (theirs in any workspace: signing with their e-ID, their documents, their
 * organisations) and the organisation's (its signing, its people, its apps, its reports), the
 * latter only in an organisation and the administrator's only to an administrator. Joining or
 * opening an organisation are the core's dialogs (features/profile).
 */

import React, { useState } from "react";
import {
  BadgeCheck,
  Building2,
  FileCheck2,
  FileSignature,
  FileStack,
  Inbox,
  KeyRound,
  Layers,
  Link2,
  RefreshCw,
  ScrollText,
  Send,
  Store,
  UserPlus,
  Users,
  ChartColumn,
} from "lucide-react";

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

export const PERSONAL: PlatformService[] = [
  { id: "sign", icon: <FileSignature />, label: "board.services.sign", desc: "board.services.sign_desc", href: "/board/services/sign" },
  { id: "library", icon: <FileStack />, label: "board.svc.library", desc: "board.svc.library_desc", href: "/account/library" },
  { id: "received", icon: <Inbox />, label: "board.svc.received", desc: "board.svc.received_desc", href: "/account/messages/received" },
  { id: "outbox", icon: <Send />, label: "board.svc.outbox", desc: "board.svc.outbox_desc", href: "/account/messages/outbox" },
  { id: "join", icon: <UserPlus />, label: "board.svc.join", desc: "board.svc.join_desc", dialog: "join" },
  { id: "found", icon: <Building2 />, label: "board.svc.found", desc: "board.svc.found_desc", dialog: "found" },
  { id: "verify", icon: <BadgeCheck />, label: "board.svc.verify", desc: "board.svc.verify_desc", href: "/board/settings/verify" },
  { id: "connect", icon: <Link2 />, label: "board.svc.connect", desc: "board.svc.connect_desc", href: "/board/settings/integrations" },
];

export const ORGANISATION: PlatformService[] = [
  { id: "org-sign", icon: <FileCheck2 />, label: "board.svc.org_sign", desc: "board.svc.org_sign_desc", href: "/signing" },
  { id: "batch", icon: <Layers />, label: "board.svc.batch", desc: "board.svc.batch_desc", href: "/signing/batch" },
  { id: "sign-log", icon: <ScrollText />, label: "board.svc.sign_log", desc: "board.svc.sign_log_desc", href: "/signing/logs" },
  {
    id: "invite",
    icon: <Users />,
    label: "board.svc.invite",
    desc: "board.svc.invite_desc",
    href: "/board/org/settings/access",
    admin: true,
  },
  { id: "apps", icon: <Store />, label: "board.svc.apps", desc: "board.svc.apps_desc", href: "/apps" },
  { id: "reports", icon: <ChartColumn />, label: "board.svc.reports", desc: "board.svc.reports_desc", href: "/board/org/overview" },
  {
    id: "register",
    icon: <RefreshCw />,
    label: "board.svc.register",
    desc: "board.svc.register_desc",
    href: "/board/org/settings",
    admin: true,
  },
  { id: "api", icon: <KeyRound />, label: "board.svc.api", desc: "board.svc.api_desc", href: "/board/org/settings/api", admin: true },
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
