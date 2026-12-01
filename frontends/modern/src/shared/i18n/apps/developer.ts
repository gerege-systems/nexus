/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { developer } from "../addons/developer";
import { dev_console } from "../addons/dev_console";
import { dev_reference } from "../addons/dev_reference";
import { registerDictionary, source } from "../registry";

// developer.gerege.mn's own words. Registered from app/dev/layout.tsx rather
// than spread into core.ts for the same reason as cp: read on one host, paid
// for on every page otherwise.
registerDictionary("developer", source({ ...developer, ...dev_console, ...dev_reference }));
