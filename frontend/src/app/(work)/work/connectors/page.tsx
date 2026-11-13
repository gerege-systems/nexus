"use client";

import "@/shared/i18n/apps/integrations";
import { WorkConnectors } from "@/features/work/connectors";

/** «Work» — the services the assistant may use (features/work/connectors.tsx). */
export default function Page() {
  return <WorkConnectors />;
}
