/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * The mini app platform's words (catalogue slug `miniapp`), registered from
 * app/module/miniapp/layout.tsx. mn and en only, for the reason kiosk.ts
 * gives: Mongolian is the source, English is what the other locales fall back
 * to, and an empty overlay would claim a translation nobody has made.
 */

import { registerDictionary, source } from "../registry";
import { miniapp } from "../addons/miniapp";
import { miniappPayments } from "../addons/miniappPayments";
import { miniappKeys } from "../addons/miniappKeys";
import { miniappTerminals } from "../addons/miniappTerminals";

registerDictionary("miniapp", source(miniapp));
registerDictionary("miniappPayments", source(miniappPayments));
registerDictionary("miniappKeys", source(miniappKeys));
registerDictionary("miniappTerminals", source(miniappTerminals));
