"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { HomeOnly } from "@/shell/permissions";

/** The person's own screens are the home's: opened from an organisation, the session moves home first. */
export default function MeLayout({ children }: { children: React.ReactNode }) {
  return <HomeOnly>{children}</HomeOnly>;
}
