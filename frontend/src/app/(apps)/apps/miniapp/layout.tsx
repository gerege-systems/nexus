"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import "@/shared/i18n/apps/miniapp";
import { BrandAccent } from "@/shared/brand-accent";

/**
 * The mini app platform's screens (catalogue slug `miniapp`, a distribution's
 * `mn.gerege.miniapp`): `/apps/miniapp` is a person's launcher, `apps` and
 * `review` are the two menus the module declares — the developer console and
 * the operator's review queue.
 *
 * The import registers the app's words before any of them render (see
 * src/shared/i18n/apps/index.ts). BrandAccent draws every screen here in the
 * deployment's own colour; each mini app's tile keeps its developer's. A
 * static segment outranks app/module/[app], so these routes resolve here.
 */
export default function MiniappLayout({ children }: { children: React.ReactNode }) {
  return <BrandAccent>{children}</BrandAccent>;
}
