import { expect, test } from "vitest";
import { dashboardFor, landingAfterSwitch } from "@/shell/switch-landing";

const PERSON = ["/account/dashboard", "/account/messages", "/account/services", "/account/profile", "/account/settings/integrations"];
const ORG = [
  "/org/dashboard",
  "/org/messages",
  "/org/services",
  "/org/settings/general",
  "/org/settings/integrations",
  "/org/settings/members",
];

test("ажлын орчин солиход ижил дэлгэц, ихэр дэлгэц эсвэл хамгийн ойрын цэс", () => {
  expect(landingAfterSwitch("/account/messages", false, ORG)).toBe("/org/messages");
  expect(landingAfterSwitch("/org/messages", true, PERSON)).toBe("/account/messages");
  expect(landingAfterSwitch("/account/messages/inbox", true, PERSON)).toBe("/account/messages/inbox");
  expect(landingAfterSwitch("/account/profile", false, ORG)).toBe("/org/settings/general");
  expect(landingAfterSwitch("/org/settings/integrations", true, PERSON)).toBe("/account/settings/integrations");
  expect(landingAfterSwitch("/org/settings/members", true, PERSON)).toBe("/account/settings/integrations");
  expect(landingAfterSwitch("/org/dashboard", true, PERSON)).toBe("/account/dashboard");
});

test("the screens both portals have land on the other's; the person's own go to the nearest row", () => {
  expect(landingAfterSwitch("/account/services", false, ORG)).toBe("/org/services");
  expect(landingAfterSwitch("/org/services", true, PERSON)).toBe("/account/services");
  expect(landingAfterSwitch("/account/messages/notifications", false, ORG)).toBe("/org/messages/notifications");
  // The person's own: the report and signing have no organisation's twin.
  expect(landingAfterSwitch("/account/report", false, ORG)).toBe("/org/dashboard");
  expect(landingAfterSwitch("/account/services/sign", false, ORG)).toBe("/org/services");
  expect(landingAfterSwitch("/account/settings/storage", false, ORG)).toBe("/org/settings/general");
});

test("a workspace's dashboard by its kind: an organisation's, else the person's own", () => {
  expect(dashboardFor("organisation")).toBe("/org/dashboard");
  for (const kind of ["personal", "none", "", undefined]) expect(dashboardFor(kind)).toBe("/account/dashboard");
});

test("an organisation's screens are addressed under the organisation switched to", () => {
  const A = "aaaaaaaa-0000-4000-8000-000000000001";
  const B = "bbbbbbbb-0000-4000-8000-000000000002";
  const rowsOfB = [`/org/${B}/dashboard`, `/org/${B}/settings/general`, `/org/${B}/settings/access`];
  // From one organisation's screen to the same screen of another.
  expect(landingAfterSwitch(`/org/${A}/settings/access`, false, rowsOfB, B)).toBe(`/org/${B}/settings/access`);
  // From the person's profile to the organisation's, under its id.
  expect(landingAfterSwitch("/account/profile", false, rowsOfB, B)).toBe(`/org/${B}/settings/general`);
  // Nothing alike: the organisation's dashboard.
  expect(landingAfterSwitch("/account/eid/devices", false, rowsOfB, B)).toBe(`/org/${B}/dashboard`);
  // Coming home from an organisation's screen: the person's twin, no id.
  expect(landingAfterSwitch(`/org/${A}/dashboard`, true, ["/account/dashboard"], "home-id")).toBe("/account/dashboard");
  expect(dashboardFor("organisation", B)).toBe(`/org/${B}/dashboard`);
});
