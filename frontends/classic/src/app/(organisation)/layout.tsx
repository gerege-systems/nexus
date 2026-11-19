"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { OrganisationOnly } from "@/shell/permissions";

/**
 * Every screen in this group is an organisation's — its dashboard, settings,
 * reports. Reached while the session stands in the person's home (the account
 * menu's «Тохиргоо» moves it there, and the browser's back button returns to
 * the organisation's page), the session moves to the organisation instead of
 * the home drawing the organisation's screen, as HomeOnly does the other way.
 */
export default function OrganisationLayout({ children }: { children: React.ReactNode }) {
  return <OrganisationOnly>{children}</OrganisationOnly>;
}
