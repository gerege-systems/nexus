"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/** The organisation's settings screens, each a row of the menu's «Байгууллагын тохиргоо»; on a phone, the
 *  frame's tray of those rows stands over each (shell/workspace-phone). */
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return <div className="w-full space-y-5">{children}</div>;
}
