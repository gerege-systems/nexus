import { expect, test } from "vitest";
import { dashboardFor, landingAfterSwitch } from "@/shell/switch-landing";

const PERSON = ["/me/dashboard", "/me/messages", "/me/services", "/me/profile", "/me/settings/integrations"];
const ORG = [
  "/org/dashboard",
  "/org/messages",
  "/org/services",
  "/org/settings/general",
  "/org/settings/integrations",
  "/org/settings/members",
];

test("ажлын орчин солиход ижил дэлгэц, ихэр дэлгэц эсвэл хамгийн ойрын цэс", () => {
  expect(landingAfterSwitch("/me/messages", false, ORG)).toBe("/org/messages");
  expect(landingAfterSwitch("/org/messages", true, PERSON)).toBe("/me/messages");
  expect(landingAfterSwitch("/me/messages/inbox", true, PERSON)).toBe("/me/messages/inbox");
  expect(landingAfterSwitch("/me/profile", false, ORG)).toBe("/org/settings/general");
  expect(landingAfterSwitch("/org/settings/integrations", true, PERSON)).toBe("/me/settings/integrations");
  expect(landingAfterSwitch("/org/settings/members", true, PERSON)).toBe("/me/settings/integrations");
  expect(landingAfterSwitch("/org/dashboard", true, PERSON)).toBe("/me/dashboard");
});

test("the screens both portals have land on the other's; the person's own go to the nearest row", () => {
  expect(landingAfterSwitch("/me/services", false, ORG)).toBe("/org/services");
  expect(landingAfterSwitch("/org/services", true, PERSON)).toBe("/me/services");
  expect(landingAfterSwitch("/me/messages/notifications", false, ORG)).toBe("/org/messages/notifications");
  // The person's own: the report and signing have no organisation's twin.
  expect(landingAfterSwitch("/me/report", false, ORG)).toBe("/org/dashboard");
  expect(landingAfterSwitch("/me/services/sign", false, ORG)).toBe("/org/services");
  expect(landingAfterSwitch("/me/settings/storage", false, ORG)).toBe("/org/settings/general");
});

test("a workspace's dashboard by its kind: an organisation's, else the person's own", () => {
  expect(dashboardFor("organisation")).toBe("/org/dashboard");
  for (const kind of ["personal", "none", "", undefined]) expect(dashboardFor(kind)).toBe("/me/dashboard");
});

test("an organisation's screens are addressed under the organisation switched to", () => {
  const A = "aaaaaaaa-0000-4000-8000-000000000001";
  const B = "bbbbbbbb-0000-4000-8000-000000000002";
  const b = "bbbbbbbb"; // the address carries the id's first 8 characters, as the menus do
  const rowsOfB = [`/org/${b}/dashboard`, `/org/${b}/settings/general`, `/org/${b}/settings/access`];
  // From one organisation's screen to the same screen of another.
  expect(landingAfterSwitch(`/org/${A}/settings/access`, false, rowsOfB, B)).toBe(`/org/${b}/settings/access`);
  // From the person's profile to the organisation's, under its id.
  expect(landingAfterSwitch("/me/profile", false, rowsOfB, B)).toBe(`/org/${b}/settings/general`);
  // Nothing alike: the organisation's dashboard.
  expect(landingAfterSwitch("/me/eid/devices", false, rowsOfB, B)).toBe(`/org/${b}/dashboard`);
  // Coming home from an organisation's screen: the person's twin, no id.
  expect(landingAfterSwitch(`/org/${A}/dashboard`, true, ["/me/dashboard"], "home-id")).toBe("/me/dashboard");
  expect(dashboardFor("organisation", B)).toBe(`/org/${b}/dashboard`);
});
