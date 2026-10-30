"use client";

/*
 * App Publishing's screens register their dictionary here, so it loads with
 * them and nowhere else (lib/i18n/apps/index.ts).
 */

import "@/lib/i18n/apps/appstore";
import { OrganisationOnly } from "@/lib/permissions";

export default function DictionaryLayout({ children }: { children: React.ReactNode }) {
  return <OrganisationOnly>{children}</OrganisationOnly>;
}
