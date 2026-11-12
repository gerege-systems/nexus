"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { HomeOnly } from "@/shell/permissions";

/**
 * The person's own settings, each a screen of its own (rows of «Миний тохиргоо»). They are the home's,
 * so opened from inside an organisation the session moves home first.
 */
export default function AccountSettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <HomeOnly>
      <div className="w-full space-y-5">{children}</div>
    </HomeOnly>
  );
}
