/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { pay } from "../addons/pay";
import { registerDictionary, source } from "../registry";

// The public payment pages' words (app/pay). Registered from app/pay/layout.tsx
// rather than spread into core.ts: a stranger with a payment link reads them,
// the signed-out landing page does not.
registerDictionary("pay", source(pay));
