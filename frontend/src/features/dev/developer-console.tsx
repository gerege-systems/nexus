"use client";

/**
 * developer.gerege.mn — the operator console's frame, drawn for a developer
 * who signed in with their Gerege e-ID. The frame is src/features/console/Console;
 * what this file adds is the developer's navigation and their session: the
 * platform's own (/api/v1/auth/me), not the operator's.
 */
import { usePathname } from "next/navigation";
import {
  AppWindow,
  Bell,
  BookOpen,
  Building2,
  FileSignature,
  KeyRound,
  LayoutGrid,
  Link2,
  ListChecks,
  Activity,
  ShieldCheck,
} from "lucide-react";

import DeveloperLanding from "@/features/dev/developer-landing";
import Console, { type ConsoleApp, type ConsoleSession } from "@/features/console/console";
import { api } from "@/shell/api";
import { resetAccess } from "@/shell/access";
import type { Operator } from "@/features/console/api";

const APPS: ConsoleApp[] = [
  {
    id: "developer",
    label: "developer.view.title",
    icon: <LayoutGrid className="w-5 h-5" />,
    sections: [
      {
        id: "developer.group.start",
        items: [{ href: "/dev", exact: true, label: "developer.section.overview", icon: <Activity className="w-5 h-5" /> }],
      },
      {
        id: "developer.group.integrate",
        items: [
          { href: "/dev/apps", exact: true, label: "developer.section.apps", icon: <AppWindow className="w-5 h-5" /> },
          { href: "/dev/apps/keys", label: "developer.section.keys", icon: <KeyRound className="w-5 h-5" /> },
          { href: "/dev/apps/redirects", label: "developer.section.redirects", icon: <Link2 className="w-5 h-5" /> },
          { href: "/dev/apps/scopes", label: "developer.section.scopes", icon: <ListChecks className="w-5 h-5" /> },
          { href: "/dev/apps/signing-keys", label: "developer.section.signing_keys", icon: <ShieldCheck className="w-5 h-5" /> },
          { href: "/dev/apps/audit", label: "developer.section.audit", icon: <Activity className="w-5 h-5" /> },
          { href: "/dev/ca", label: "developer.section.ca", icon: <FileSignature className="w-5 h-5" /> },
        ],
      },
      {
        id: "developer.group.account",
        items: [
          { href: "/dev/inbox", label: "developer.section.inbox", icon: <Bell className="w-5 h-5" /> },
          { href: "/dev/workspace", label: "developer.section.workspace", icon: <Building2 className="w-5 h-5" /> },
        ],
      },
      {
        id: "developer.group.reference",
        items: [{ href: "/dev/docs", label: "developer.section.docs", icon: <BookOpen className="w-5 h-5" /> }],
      },
    ],
  },
];

/** A stranger meets the front door; its buttons start the sign-in and come back here. */
function Door() {
  const pathname = usePathname();
  return <DeveloperLanding next={pathname || "/dev"} />;
}

// Module-level so its identity is stable: the frame re-reads the session
// whenever this object changes.
const SESSION: ConsoleSession = {
  me: async () => {
    try {
      const me = await api.getMe();
      return { id: me.id, email: me.email, name: me.name || me.email, role: "auditor" } as Operator;
    } catch (error) {
      if ((error as { status?: number }).status === 401) return null;
      throw error;
    }
  },
  signOut: async () => {
    try {
      await api.logout();
    } finally {
      resetAccess();
    }
  },
  subtitle: (who) => who.email,
  SignIn: Door,
  inbox: "/dev/inbox",
  account: "/dev/account",
};

export default function DeveloperConsole({ children }: { children: React.ReactNode }) {
  return (
    <Console apps={APPS} home="/dev" session={SESSION}>
      {children}
    </Console>
  );
}
