"use client";

import { ServiceAudience } from "@/features/home/service-audience";
import { PartnerPolicyRow } from "@/features/partners/partner-settings";

/** «Үйлчилгээний хүртээл»: who each service is for — the base ones, then the apps' (features/home/service-audience). */
export default function ServiceAudiencePage() {
  return <ServiceAudience base={<PartnerPolicyRow />} />;
}
