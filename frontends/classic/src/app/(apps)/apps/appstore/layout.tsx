"use client";

/*
 * App Publishing's screens register their dictionary here, so it loads with
 * them and nowhere else (src/shared/i18n/apps/index.ts).
 */

import "@/shared/i18n/apps/appstore";
import { OrganisationOnly } from "@/shell/permissions";

export default function DictionaryLayout({ children }: { children: React.ReactNode }) {
  return <OrganisationOnly>{children}</OrganisationOnly>;
}
