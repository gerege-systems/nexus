/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/** The part of GET /person/apps a screen needs to decide anything. */
interface HeldApp {
  slug: string;
  installed: boolean;
  enabled: boolean;
}

/**
 * Whether the person holds `slug`: installed for them and not switched off.
 * A screen asks this before it asks an app anything — a deployment without
 * the app never sees a request to it, and a person who removed an app never
 * sees it again.
 */
export function holds(apps: readonly HeldApp[] | null | undefined, slug: string): boolean {
  return (apps || []).some((app) => app.slug === slug && app.installed && app.enabled);
}
