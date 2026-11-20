"use client";

/**
 * The monitoring app's frame: the console's own (src/portals/admin/console/Console.tsx),
 * with this app's menu, and the operator's session read from the console's API
 * on the console's host. Signing in is the console's form inside this app's
 * door (MonitorLanding); signing out ends the same session the console has.
 */

import { Activity, BellRing, Gauge, Globe, Server } from "lucide-react";

import ConsoleAppFrame from "@/portals/admin/console/app-frame";
import type { ConsoleApp } from "@/portals/admin/console/console";
import MonitorLanding from "@/portals/admin/monitor/monitor-landing";

const APPS: ConsoleApp[] = [
  {
    id: "monitor",
    label: "cp.monitor.app",
    icon: <Activity />,
    sections: [
      {
        id: "cp.monitor.group",
        label: "cp.monitor.group",
        items: [
          { href: "/monitoring", exact: true, label: "cp.monitor.overview", icon: <Gauge /> },
          { href: "/monitoring/api", label: "cp.monitor.api", icon: <Activity /> },
          { href: "/monitoring/external", label: "cp.section.external", icon: <Globe /> },
          { href: "/monitoring/infra", label: "cp.section.infra", icon: <Server /> },
          { href: "/monitoring/alerts", label: "cp.section.alerts", icon: <BellRing /> },
        ],
      },
    ],
  },
];

export default function MonitorConsole({ api, account, children }: { api: string; account: string; children: React.ReactNode }) {
  return (
    <ConsoleAppFrame api={api} account={account} apps={APPS} home="/monitoring" Landing={MonitorLanding}>
      {children}
    </ConsoleAppFrame>
  );
}
