"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type React from "react";

import "./developer";
// The developer console is src/portals/admin/console/Console with a different rail, so it
// reads the operator console's words too.
import "./cp";

/** The developer console's dictionaries, on the client — see ControlPlaneDictionary.tsx. */
export default function DeveloperDictionary({ children }: { children: React.ReactNode }) {
  return children;
}
