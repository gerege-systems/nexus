"use client";

import { Suspense } from "react";

import { ProfileDetail } from "@/features/profile-detail/profile-detail";

/** «Мэдээлэл ба хуваалцалт»: a person's or an organisation's coded details (features/profile-detail; ?tab=, ?w= read in the browser). */
export default function ProfileDetailsPage() {
  return (
    <Suspense>
      <ProfileDetail />
    </Suspense>
  );
}
