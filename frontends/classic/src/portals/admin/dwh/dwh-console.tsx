"use client";

/**
 * The data warehouse's frame (reports.*): the console's own, with this app's
 * menu, signed in with the console's operator session — the monitoring app's
 * arrangement (src/features/monitor/MonitorConsole), on a host of its own.
 */

import { BrainCircuit, ChartColumn, Database, DatabaseZap } from "lucide-react";

import ConsoleAppFrame from "@/portals/admin/console/app-frame";
import type { ConsoleApp } from "@/portals/admin/console/console";
import DwhLanding from "@/portals/admin/dwh/dwh-landing";

const APPS: ConsoleApp[] = [
  {
    id: "dwh",
    label: "cp.dwh.app",
    icon: <Database />,
    sections: [
      {
        id: "cp.dwh.group",
        label: "cp.dwh.group",
        items: [
          { href: "/dwh", exact: true, label: "cp.dwh.bi", icon: <ChartColumn /> },
          { href: "/dwh/ask", label: "cp.dwh.ai", icon: <BrainCircuit /> },
          { href: "/dwh/data", label: "cp.dwh.data", icon: <DatabaseZap /> },
        ],
      },
    ],
  },
];

export default function DwhConsole({ api, account, children }: { api: string; account: string; children: React.ReactNode }) {
  return (
    <ConsoleAppFrame api={api} account={account} apps={APPS} home="/dwh" Landing={DwhLanding}>
      {children}
    </ConsoleAppFrame>
  );
}
