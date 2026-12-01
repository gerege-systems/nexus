"use client";

import { ReportsEngine } from "@/portals/org/organisation/reports-engine";

/** The reports an organisation may run (portals/org/organisation/reports-engine), also «Тайлан»'s popup. */
export default function ReportsPage() {
  return (
    <div data-three className="lg:px-5 lg:pb-5">
      <div className="rounded-[var(--r-panel)] border-line bg-surface p-4 lg:border lg:p-6">
        <ReportsEngine />
      </div>
    </div>
  );
}
