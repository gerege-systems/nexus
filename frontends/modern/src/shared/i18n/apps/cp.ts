/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { cp } from "../addons/cp";
import { cpMobile } from "../addons/cp-mobile";
import { cpPlaces } from "../addons/cp-places";
import { cpSupport } from "../addons/cp-support";
import { registerDictionary, source } from "../registry";

// The operator console's vocabulary is a platform dictionary, but it is
// registered like an app, from
// app/cp/layout.tsx, because 52 KB of console strings read only by the
// operating team has no business in the signed-out landing page's chunk.
// Also read by /dev (src/portals/admin/console/Console frames the developer console).
registerDictionary("cp", source({ ...cp, ...cpMobile, ...cpSupport, ...cpPlaces }));
