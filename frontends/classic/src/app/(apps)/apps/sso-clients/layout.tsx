"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import "@/shared/i18n/apps/sso_clients";
import { OrganisationOnly } from "@/shell/permissions";

/**
 * Registers the words this route reads, before it renders.
 *
 * The import above runs when this layout's module is evaluated — on the client
 * that is when the route's chunks load, ahead of hydration; on the server it is
 * when the layout is required, ahead of its children — so no key under here is
 * ever painted as itself. Registering from the route rather than from
 * src/shared/i18n/index.tsx is what keeps the dictionary out of every other page's
 * chunk; see src/shared/i18n/apps/index.ts for the whole map.
 */
export default function DictionaryLayout({ children }: { children: React.ReactNode }) {
  return <OrganisationOnly>{children}</OrganisationOnly>;
}
