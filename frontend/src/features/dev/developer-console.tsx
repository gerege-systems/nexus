"use client";

/**
 * developer.gerege.mn — the operator console's frame, drawn for a developer
 * who signed in with their Gerege eID. The frame is src/features/console/Console;
 * what this file adds is the developer's navigation and their session: the
 * platform's own (/api/v1/auth/me), not the operator's.
 */
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  AppWindow,
  BookOpen,
  Building2,
  FileSignature,
  KeyRound,
  Store,
  LayoutGrid,
  Link2,
  ListChecks,
  Activity,
  ShieldCheck,
} from "lucide-react";

import DeveloperLanding from "@/features/dev/developer-landing";
import Console, { type ConsoleApp, type ConsoleSession } from "@/features/console/console";
import { api } from "@/shell/api";
import { request } from "@/shared/api/client";
import { miniappConsoleApi } from "@/features/miniapp/api/miniapp-console";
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
        id: "developer.group.miniapp",
        items: [{ href: "/dev/miniapp", label: "developer.section.miniapps", icon: <Store className="w-5 h-5" /> }],
      },
      {
        id: "developer.group.account",
        items: [{ href: "/dev/workspace", label: "developer.section.workspace", icon: <Building2 className="w-5 h-5" /> }],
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

/**
 * The developer module (io.gerege.nexus.sso_clients) is installed into the
 * developer's workspace the first time they arrive, so the screens never show
 * them a store. A 403 from the module's gate is the one signal that it is not
 * there yet; anything else is left to the screen that asked.
 */
async function ensureInstalled() {
  try {
    await request<unknown>("/sso-clients/apps");
  } catch (error) {
    if ((error as { status?: number }).status !== 403) return;
    await request<unknown>("/store/apps/sso-clients/install", { method: "POST" });
  }
}

// Module-level so its identity is stable: the frame re-reads the session
// whenever this object changes.
const SESSION: ConsoleSession = {
  me: async () => {
    try {
      const me = await api.getMe();
      await ensureInstalled();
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
};

// The mini app group only where the module answers: a core deployment has none.
const WITHOUT_MINIAPPS: ConsoleApp[] = APPS.map((app) => ({
  ...app,
  sections: app.sections.filter((section) => section.id !== "developer.group.miniapp"),
}));

export default function DeveloperConsole({ children }: { children: React.ReactNode }) {
  const [miniapps, setMiniapps] = useState(false);
  useEffect(() => {
    void miniappConsoleApi.served().then(setMiniapps);
  }, []);
  return (
    <Console apps={miniapps ? APPS : WITHOUT_MINIAPPS} home="/dev" session={SESSION}>
      {children}
    </Console>
  );
}
