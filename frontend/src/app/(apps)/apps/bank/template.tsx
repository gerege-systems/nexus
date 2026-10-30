/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { PageTransition } from "@/features/landing/motion/page-transition";

/**
 * Remounted by the router on every navigation between the wallet's routes, so
 * each one arrives the same way while the layout — dictionary, brand colour —
 * stays put.
 */
export default function BankTemplate({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
