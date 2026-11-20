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
