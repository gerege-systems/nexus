/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { isSitePath } from "@/shared/notification-asks";

/**
 * Follows a notification's link, and only when it is a path on this site.
 * Apps and organisations write the link, so anything else — another address,
 * `javascript:`, `//host`, a backslash trick — is ignored, never navigated to.
 * `go` is the screen's own navigation (router.push), so the app does not
 * reload. Answers whether the link was followed.
 */
export function openNotificationLink(link: string | null | undefined, go: (path: string) => void): boolean {
  if (!link || !isSitePath(link)) return false;
  go(link);
  return true;
}
