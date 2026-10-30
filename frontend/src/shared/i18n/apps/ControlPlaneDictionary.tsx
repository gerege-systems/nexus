"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type React from "react";

import "./cp";

/**
 * Registers the operator console's dictionary on the client.
 *
 * app/cp/layout.tsx is a server component (it decides on the hostname before
 * anything is sent), and a server component importing src/shared/i18n/apps/cp.ts
 * would register the words in the server bundle only — the browser, where
 * t() runs on every click, would never hear of them. So the import sits in
 * this client module, and the layout wraps its frame in it. Wrapping rather
 * than rendering beside: a parent's module is evaluated before its children's,
 * so the words are there before the console frame asks for them.
 */
export default function ControlPlaneDictionary({ children }: { children: React.ReactNode }) {
  return children;
}
