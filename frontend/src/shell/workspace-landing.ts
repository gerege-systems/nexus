/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { PERSON_SCREENS } from "@/shared/person-screens";

/**
 * Where a workspace's landing app (GET /me landing_app, PUT /tenant/landing)
 * opens: its first screen in the menu, as the rail's tile links it, or — for a
 * home's own app, which no menu lists — its screen in PERSON_SCREENS. Undefined
 * when the app has nowhere this person may go, and the switch opens the
 * dashboard instead.
 */
export function landingPath(
  appID: string,
  menus: Array<{ app_id?: string; path?: string; order: number }>,
  personApps: Array<{ id: string; slug: string; installed: boolean; enabled: boolean }> = [],
): string | undefined {
  const first = menus.filter((m) => m.app_id === appID && m.path).sort((a, b) => a.order - b.order)[0];
  if (first) return first.path;
  const held = personApps.find((app) => app.id === appID && app.installed && app.enabled);
  return held ? PERSON_SCREENS[held.slug] : undefined;
}
