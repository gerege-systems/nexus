"use client";

import "@/lib/i18n/apps/miniapp";
import { BrandAccent } from "@/components/BrandAccent";

/** The mini app developer console (app/module/miniapp/apps), on the developer host. */
export default function DevMiniappLayout({ children }: { children: React.ReactNode }) {
  return <BrandAccent>{children}</BrandAccent>;
}
