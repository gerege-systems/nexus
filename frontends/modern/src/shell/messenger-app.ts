/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Nexus Messenger (docs/native/MESSENGER.md) is an app of its own, not Work: its web view says so with a
// `NexusMessenger/<version>` mark in the user agent, and the shell (layout.tsx) then draws the messenger
// alone — its list and its conversation, the whole window — instead of Work's frame.

import { useSyncExternalStore } from "react";

const MARK = /\bNexusMessenger\/\S+/;

export const isMessengerApp = (userAgent: string) => MARK.test(userAgent);

const never = () => () => undefined;

/** True inside the Nexus Messenger app; false on the server and in every browser. */
export function useMessengerApp(): boolean {
  return useSyncExternalStore(
    never,
    () => isMessengerApp(navigator.userAgent),
    () => false,
  );
}
