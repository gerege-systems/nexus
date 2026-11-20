/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { setup } from "../addons/setup";
import { registerDictionary, source } from "../registry";

// The installer runs once per deployment. Registered from src/portals/admin/console/setup-wizard.tsx.
registerDictionary("setup", source(setup));
