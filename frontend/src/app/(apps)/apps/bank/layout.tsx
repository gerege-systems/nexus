"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import "@/shared/i18n/apps/bank";
import { BrandAccent } from "@/shared/brand-accent";

/**
 * The wallet app's screens (catalogue slug `bank`, a distribution's
 * `mn.gerege.bank`): `/apps/bank` is the person's own wallet, the three
 * routes under it are the bank's back office, which the module's menus point
 * at.
 *
 * The import registers the app's words before any of them render (see
 * src/shared/i18n/apps/index.ts). BrandAccent draws every screen here in the
 * deployment's own colour. A static segment outranks app/module/[app], so
 * these routes resolve here and every other app keeps falling through to the
 * coming-soon page.
 */
export default function BankLayout({ children }: { children: React.ReactNode }) {
  return <BrandAccent>{children}</BrandAccent>;
}
