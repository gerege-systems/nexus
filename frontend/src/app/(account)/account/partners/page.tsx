"use client";

import { Suspense } from "react";

import { Partners } from "@/features/partners/partners";

/** «Түнш»: the workspace's partners and partnership requests (features/partners; ?w= is read in the browser). */
export default function PartnersPage() {
  return (
    <Suspense>
      <Partners />
    </Suspense>
  );
}
