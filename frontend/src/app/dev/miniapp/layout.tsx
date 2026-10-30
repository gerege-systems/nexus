"use client";

import "@/shared/i18n/apps/miniapp";
import { BrandAccent } from "@/shared/brand-accent";

/** The mini app developer console (app/module/miniapp/apps), on the developer host. */
export default function DevMiniappLayout({ children }: { children: React.ReactNode }) {
  return <BrandAccent>{children}</BrandAccent>;
}
