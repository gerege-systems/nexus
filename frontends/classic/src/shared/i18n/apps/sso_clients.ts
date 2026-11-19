/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { registerDictionary, source } from "../registry";
import { sso_clients } from "../addons/sso_clients";

registerDictionary("sso_clients", source(sso_clients));
