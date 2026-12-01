"use client";

import AccessSettingsPage from "../access/page";
import { InviteButton } from "@/portals/org/organisation/invite-button";

/** «Ажилтан»: the access screen with its members tab alone (settings/access/page.tsx reads the path: `solo`), and «Ажилтан урих». */
export default function MembersPage() {
  return (
    <div className="relative">
      <div className="absolute top-0 right-0 z-10">
        <InviteButton />
      </div>
      <AccessSettingsPage />
    </div>
  );
}
