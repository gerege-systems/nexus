/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { cp } from "../addons/cp";
import { cpMobile } from "../addons/cp-mobile";
import { registerDictionary, source } from "../registry";

// The operator console's vocabulary is a platform dictionary — its keys are
// audited as core (scripts/i18n-layout.mjs) and its overlays live in
// locales/<lang>/core.ts — but it is registered like an app, from
// app/cp/layout.tsx, because 52 KB of console strings read only by the
// operating team has no business in the signed-out landing page's chunk.
// Also read by /dev (src/features/console/Console frames the developer console).
registerDictionary("cp", source({ ...cp, ...cpMobile }));
