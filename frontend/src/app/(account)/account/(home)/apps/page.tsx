"use client";

import PersonStore from "@/features/store/person-store";

/** The person's App Store: what they install into their home. An organisation's is /apps. */
export default function MyApps() {
  return <PersonStore />;
}
