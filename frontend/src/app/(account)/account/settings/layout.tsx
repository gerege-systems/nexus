"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { HomeOnly } from "@/shell/permissions";

/**
 * Appearance is the person's own (it is kept in this browser, for them): the
 * home's Тохиргоо carries it, so opened from inside an organisation — the
 * account menu's «Тохиргоо» — the session moves home first.
 */
export default function AppearanceLayout({ children }: { children: React.ReactNode }) {
  return <HomeOnly>{children}</HomeOnly>;
}
