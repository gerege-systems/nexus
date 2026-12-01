"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { MovesToOrganisation } from "@/shell/permissions";

/** The person's; an organisation's is at /org/<slug>/… (MovesToOrganisation). */
export default function PersonOrOrganisationLayout({ children }: { children: React.ReactNode }) {
  return <MovesToOrganisation exact="/account/services">{children}</MovesToOrganisation>;
}
