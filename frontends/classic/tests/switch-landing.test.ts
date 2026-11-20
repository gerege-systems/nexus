import { expect, test } from "vitest";
import { dashboardFor, landingAfterSwitch } from "@/shell/switch-landing";

const PERSON = ["/me/dashboard", "/me/messages", "/me/profile", "/me/settings/integrations"];
const ORG = ["/org/dashboard", "/me/messages", "/org/settings/general", "/org/settings/integrations", "/org/settings/members"];

test("ажлын орчин солиход ижил дэлгэц, ихэр дэлгэц эсвэл хамгийн ойрын цэс", () => {
  expect(landingAfterSwitch("/me/messages", false, ORG)).toBe("/me/messages");
  expect(landingAfterSwitch("/me/messages/inbox", true, PERSON)).toBe("/me/messages/inbox");
  expect(landingAfterSwitch("/me/profile", false, ORG)).toBe("/org/settings/general");
  expect(landingAfterSwitch("/org/settings/integrations", true, PERSON)).toBe("/me/settings/integrations");
  expect(landingAfterSwitch("/org/settings/members", true, PERSON)).toBe("/me/settings/integrations");
  expect(landingAfterSwitch("/org/dashboard", true, PERSON)).toBe("/me/dashboard");
});

test("хүний самбарын дэлгэцүүд: байгууллага руу shell-ийн дэлгэц, гэртээ ирэхэд хүнийх нь хэвээр", () => {
  // Leaving home: the board's frame is the person's, so an organisation opens in the shell.
  expect(landingAfterSwitch("/board/settings/storage", false, ORG)).toBe("/org/settings/general");
  expect(landingAfterSwitch("/board/report", false, ORG)).toBe("/org/dashboard");
  expect(landingAfterSwitch("/board/services", false, ORG)).toBe("/org/dashboard");
  // Coming home: a person's board screen stays, anything else of the board is the home.
  expect(landingAfterSwitch("/board/services", true, PERSON)).toBe("/board/services");
  expect(landingAfterSwitch("/board/org/settings/billing", true, PERSON)).toBe("/me/dashboard");
});

test("a workspace's dashboard by its kind: an organisation's, else the person's own", () => {
  expect(dashboardFor("organisation")).toBe("/org/dashboard");
  for (const kind of ["personal", "none", "", undefined]) expect(dashboardFor(kind)).toBe("/me/dashboard");
});

test("an organisation's screens are addressed under the organisation switched to", () => {
  const A = "aaaaaaaa-0000-4000-8000-000000000001";
  const B = "bbbbbbbb-0000-4000-8000-000000000002";
  const rowsOfB = [`/org/${B}/dashboard`, `/org/${B}/settings/general`, `/org/${B}/settings/access`];
  // From one organisation's screen to the same screen of another.
  expect(landingAfterSwitch(`/org/${A}/settings/access`, false, rowsOfB, B)).toBe(`/org/${B}/settings/access`);
  // From the person's profile to the organisation's, under its id.
  expect(landingAfterSwitch("/me/profile", false, rowsOfB, B)).toBe(`/org/${B}/settings/general`);
  // Nothing alike: the organisation's dashboard.
  expect(landingAfterSwitch("/me/eid/devices", false, rowsOfB, B)).toBe(`/org/${B}/dashboard`);
  // Coming home from an organisation's screen: the person's twin, no id.
  expect(landingAfterSwitch(`/org/${A}/dashboard`, true, ["/me/dashboard"], "home-id")).toBe("/me/dashboard");
  expect(dashboardFor("organisation", B)).toBe(`/org/${B}/dashboard`);
});
