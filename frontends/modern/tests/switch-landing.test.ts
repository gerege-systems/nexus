import { expect, test } from "vitest";
import { dashboardFor } from "@/shell/switch-landing";

test("a workspace's «Нүүр» by its kind: an organisation's under its id, else the person's own", () => {
  expect(dashboardFor("organisation")).toBe("/org/dashboard");
  for (const kind of ["personal", "none", "", undefined]) expect(dashboardFor(kind)).toBe("/account/dashboard");
  const B = "bbbbbbbb-0000-4000-8000-000000000002";
  expect(dashboardFor("organisation", B)).toBe(`/org/${B}/dashboard`);
});

test("a switch lands where the person last was on that side: the same organisation screen, their own last page", async () => {
  const { rememberPlace, landingFor } = await import("@/shell/switch-landing");
  localStorage.clear();
  expect(landingFor(true)).toBe("/account/dashboard");
  expect(landingFor(false, "acme")).toBe("/org/acme/dashboard");
  rememberPlace("/org/demo/settings/members", false);
  rememberPlace("/account/settings/appearance", true);
  expect(landingFor(false, "acme")).toBe("/org/acme/settings/members");
  expect(landingFor(true)).toBe("/account/settings/appearance");
  // Another side's page, or anything but plain segments, is not noted.
  rememberPlace("/account/profile", false);
  rememberPlace("/org/demo//evil.com", false);
  expect(landingFor(false, "acme")).toBe("/org/acme/settings/members");
});

test("in another organisation, the screen last seen or the nearest it has", async () => {
  const { closestPlace } = await import("@/shell/switch-landing");
  const menus = [{ path: "/org/acme/settings/general" }, { path: "/org/acme/messages" }, { path: "/apps" }, {}];
  expect(closestPlace("/settings/general", menus, "acme")).toBe("/settings/general");
  // A record's page lands on its list; a screen it may not open on the first of its section; else «Нүүр».
  expect(closestPlace("/messages/c-123", menus, "acme")).toBe("/messages");
  expect(closestPlace("/settings/members", menus, "acme")).toBe("/settings/general");
  expect(closestPlace("/apps-of-theirs/x", menus, "acme")).toBe("/dashboard");
  expect(closestPlace("/reports", [], "acme")).toBe("/reports");
  // Menu rows written without the id (/org/settings/…) count too.
  expect(closestPlace("/settings/api", [{ path: "/org/settings/api" }], "acme")).toBe("/settings/api");
});
