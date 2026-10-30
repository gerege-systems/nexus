/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * Where the shell draws a person-surface app's own screen, by catalogue slug.
 *
 * A person reaches their apps from their home dashboard (src/features/profile/
 * PersonApps.tsx), not from the rail: the home menu leaves out any module that
 * declares a MenuPermission (backend workspace/menu), and an app with a back
 * office — the wallet — declares one for that back office. So the way in is
 * here, and it is listed only for apps GET /person/apps says the person holds.
 *
 * An entry is a promise that the route exists; tests/person-screens.test.ts
 * holds it to that. A distribution's app whose screens are in this shell adds
 * its slug here in the same change that adds its page under app/my/(home)/.
 */
export const PERSON_SCREENS: Readonly<Record<string, string>> = {
  bank: "/account/wallet",
  miniapp: "/account/miniapps",
};

/** The part of GET /person/apps a screen needs to decide anything. */
interface HeldApp {
  slug: string;
  installed: boolean;
  enabled: boolean;
}

/**
 * Whether the person holds `slug`: installed for them and not switched off.
 * The person's home asks this before it asks an app anything — a deployment
 * without the wallet never sees a request to /bank, and a person who removed
 * an app never sees it again.
 */
export function holds(apps: readonly HeldApp[] | null | undefined, slug: string): boolean {
  return (apps || []).some((app) => app.slug === slug && app.installed && app.enabled);
}

/** The apps the person holds that have a screen in this shell — «Миний аппууд». */
export function withScreens<T extends HeldApp>(apps: readonly T[] | null | undefined): T[] {
  return (apps || []).filter((app) => app.installed && app.enabled && PERSON_SCREENS[app.slug]);
}
