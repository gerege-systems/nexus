/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A notification's link is written by an app or an organisation: only a path
// on this site is followed.

import { expect, test, vi } from "vitest";

import { openNotificationLink } from "@/shared/open-notification-link";

test("a path on this site is followed", () => {
  const go = vi.fn();
  expect(openNotificationLink("/account/messages/inbox?x=1", go)).toBe(true);
  expect(go).toHaveBeenCalledWith("/account/messages/inbox?x=1");
});

test.each([
  ["an absolute external address", "https://evil.example/x"],
  ["a javascript: URL", "javascript:alert(1)"],
  ["a protocol-relative address", "//evil.example/x"],
  ["a backslash trick", "/\\evil.example"],
  ["a backslash after the path start", "/a\\b"],
  ["a relative path", "account/inbox"],
  ["an empty link", ""],
])("%s is ignored", (_name, link) => {
  const go = vi.fn();
  expect(openNotificationLink(link, go)).toBe(false);
  expect(go).not.toHaveBeenCalled();
});

test("a missing link is ignored", () => {
  const go = vi.fn();
  expect(openNotificationLink(undefined, go)).toBe(false);
  expect(openNotificationLink(null, go)).toBe(false);
  expect(go).not.toHaveBeenCalled();
});
