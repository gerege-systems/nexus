/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The API client for the core platform and in-repo modules.
//
// The methods and types live in src/shared/api/index/, one file per in-repo module and one
// for the platform itself.

export * from "./client";
export * from "../../features/integrations/api";
export * from "../../features/store/api/store";
export * from "../../features/ai/api";
export * from "../../features/sso-clients/api";
export * from "../../features/urtuu/api";
export * from "../../features/kiosk/api";
export * from "../../features/documents/api";
export * from "../../features/reports/api";
export * from "../../features/store/api/appstore";

import { coreApi } from "./client";
import { integrationsApi } from "../../features/integrations/api";
import { storeApi } from "../../features/store/api/store";
import { aiApi } from "../../features/ai/api";
import { ssoClientsApi } from "../../features/sso-clients/api";
import { urtuuApi } from "../../features/urtuu/api";
import { documentsApi } from "../../features/documents/api";
import { reportsApi } from "../../features/reports/api";
import { appstoreApi } from "../../features/store/api/appstore";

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
