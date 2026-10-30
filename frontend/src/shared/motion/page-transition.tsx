/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { ReactNode } from "react";

/**
 * A route arriving: a short rise and fade, without overshoot.
 *
 * Meant for an app's `template.tsx`, which the router remounts on every
 * navigation between the routes under it — so each screen of the app enters
 * the same way, and the layout around it (the shell, the app's dictionary)
 * stays put:
 *
 *     // app/module/<slug>/template.tsx
 *     export default function Template({ children }) {
 *       return <PageTransition>{children}</PageTransition>;
 *     }
 *
 * A server component on purpose: it is a class name, and the motion is CSS.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return <div className="motion-page">{children}</div>;
}
