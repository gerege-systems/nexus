/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The API client for the core platform and in-repo modules.
//
// The methods and types live in lib/api/, one file per in-repo module and one
// for the platform itself.

export * from "./client";
export * from "../../../lib/api/integrations";
export * from "../../../lib/api/store";
export * from "../../../lib/api/ai";
export * from "../../../lib/api/sso-clients";
export * from "../../../lib/api/urtuu";
export * from "../../../lib/api/kiosk";
export * from "../../../lib/api/documents";
export * from "../../../lib/api/reports";
export * from "../../../lib/api/appstore";

import { coreApi } from "./client";
import { integrationsApi } from "../../../lib/api/integrations";
import { storeApi } from "../../../lib/api/store";
import { aiApi } from "../../../lib/api/ai";
import { ssoClientsApi } from "../../../lib/api/sso-clients";
import { urtuuApi } from "../../../lib/api/urtuu";
import { documentsApi } from "../../../lib/api/documents";
import { reportsApi } from "../../../lib/api/reports";
import { appstoreApi } from "../../../lib/api/appstore";

export const api = {
  ...coreApi,
  ...integrationsApi,
  ...storeApi,
  ...aiApi,
  ...ssoClientsApi,
  ...urtuuApi,
  ...documentsApi,
  ...reportsApi,
  ...appstoreApi,
};
