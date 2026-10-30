/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { PageTransition } from "@/features/landing/motion/page-transition";

/**
 * Remounted by the router on every navigation between the person's own
 * screens (the home, the profile), so each arrives the way an app's screens
 * do — app/module/<slug>/template.tsx.
 */
export default function MeTemplate({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
