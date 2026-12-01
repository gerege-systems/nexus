/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { registerDictionary, source } from "../registry";
import { storefront } from "../addons/storefront";

registerDictionary("storefront", source(storefront));
