/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { registerDictionary, source } from "../registry";
import { integrations } from "../addons/integrations";

registerDictionary("integrations", source(integrations));
