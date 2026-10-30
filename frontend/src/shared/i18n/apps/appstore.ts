/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { registerDictionary, source } from "../registry";
import { appstore } from "../addons/appstore";

// mn and en only, like every app dictionary; the optional languages fall back
// to en until `npm run i18n:translate` gives this app an overlay.
registerDictionary("appstore", source(appstore));
