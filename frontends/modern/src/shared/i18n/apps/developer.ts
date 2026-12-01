/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { developer } from "../addons/developer";
import { registerDictionary, source } from "../registry";

// developer.gerege.mn's own words. Registered from app/dev/layout.tsx rather
// than spread into core.ts for the same reason as cp: read on one host, paid
// for on every page otherwise.
registerDictionary("developer", source(developer));
