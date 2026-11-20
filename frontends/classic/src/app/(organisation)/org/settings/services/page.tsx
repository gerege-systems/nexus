"use client";

import { ServiceAudience } from "@/portals/me/home/service-audience";
import { PartnerPolicyRow } from "@/features/partners/partner-settings";

/** «Үйлчилгээний хүртээл»: who each service is for — the base ones, then the apps' (portals/me/home/service-audience). */
export default function ServiceAudiencePage() {
  return <ServiceAudience base={<PartnerPolicyRow />} />;
}
