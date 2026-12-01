"use client";

import { use } from "react";
import { OrgAddress } from "@/portals/org/organisation/org-address";

/** An organisation's screens, under its id (portals/org/organisation/org-address). */
export default function OrgLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string }> }) {
  return <OrgAddress org={use(params).org}>{children}</OrgAddress>;
}
