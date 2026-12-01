"use client";

/**
 * The backups app's frame (backups.*): the console's own, with this app's
 * menu, signed in with the console's operator session (src/portals/admin/console/AppFrame).
 */

import { DatabaseBackup, History, ShieldCheck } from "lucide-react";

import ConsoleAppFrame from "@/portals/admin/console/app-frame";
import type { ConsoleApp } from "@/portals/admin/console/console";
import BackupsLanding from "@/portals/admin/backups/backups-landing";

const APPS: ConsoleApp[] = [
  {
    id: "backups",
    label: "cp.backups_app.app",
    icon: <DatabaseBackup />,
    sections: [
      {
        id: "cp.backups_app.group",
        label: "cp.backups_app.group",
        items: [
          { href: "/backups", exact: true, label: "cp.backups_app.overview", icon: <DatabaseBackup /> },
          { href: "/backups/history", label: "cp.section.history", icon: <History /> },
          { href: "/backups/restore", label: "cp.backups_app.restore", icon: <ShieldCheck /> },
        ],
      },
    ],
  },
];

export default function BackupsConsole({ api, account, children }: { api: string; account: string; children: React.ReactNode }) {
  return (
    <ConsoleAppFrame api={api} account={account} apps={APPS} home="/backups" Landing={BackupsLanding}>
      {children}
    </ConsoleAppFrame>
  );
}
