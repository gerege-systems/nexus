"use client";

import "@/shared/i18n/apps/esign";
import { HomeOnly } from "@/shell/permissions";

/** Registers the signing view's words before it renders (src/shared/i18n/apps/index.ts); signing is the person's own. */
export default function SignLayout({ children }: { children: React.ReactNode }) {
  return <HomeOnly>{children}</HomeOnly>;
}
