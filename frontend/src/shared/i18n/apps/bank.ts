/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * The wallet app's words (catalogue slug `bank`), registered from
 * app/module/bank/layout.tsx. mn and en only, for the reason kiosk.ts gives:
 * Mongolian is the source, English is what the other locales fall back to,
 * and an empty overlay would claim a translation nobody has made.
 */

import { registerDictionary, source } from "../registry";
import { bank } from "../addons/bank";

registerDictionary("bank", source(bank));
