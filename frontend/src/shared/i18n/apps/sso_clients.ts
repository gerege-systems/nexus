/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { registerDictionary, source } from "../registry";
import { sso_clients } from "../addons/sso_clients";

// mn and en only. The five optional languages live in
// src/shared/i18n/locales/<language>/index.ts and arrive through addLocale when a
// reader picks one — importing them here put every language in every page's
// first chunk, which is what nobody was reading.
registerDictionary("sso_clients", source(sso_clients));
