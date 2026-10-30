"use client";

import React from "react";
import ResourceScreen from "@/features/kiosk/resource-screen";
import { KIOSK_BY_SLUG } from "@/features/kiosk/resources";

/** The directory app's landing screen: the citizens the kiosks serve. */
export default function KioskDirectoryLandingPage() {
  return <ResourceScreen resource={KIOSK_BY_SLUG.users} />;
}
