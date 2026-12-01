"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type React from "react";

import "./developer";
// «{brand}-аар нэвтрүүлэх» reads the OAuth2 client screens' words (sso_clients.*).
import "./sso_clients";
// The developer console is src/portals/admin/console/Console with a different rail, so it
// reads the operator console's words too.
import "./cp";

/** The developer console's dictionaries, on the client — see ControlPlaneDictionary.tsx. */
export default function DeveloperDictionary({ children }: { children: React.ReactNode }) {
  return children;
}
