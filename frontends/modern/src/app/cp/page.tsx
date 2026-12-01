"use client";

import { Suspense } from "react";
import { AttentionPage } from "@/portals/admin/console/places/attention-view";

/** «Анхаарах», the console's first place: what waits on the operator and what is wrong (places/attention-view). */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <AttentionPage />
    </Suspense>
  );
}
