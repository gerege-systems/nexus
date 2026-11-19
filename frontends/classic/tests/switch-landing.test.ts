import { expect, test } from "vitest";
import { landingAfterSwitch } from "@/shell/switch-landing";

const PERSON = ["/account/dashboard", "/account/messages", "/account/profile", "/account/settings/integrations"];
const ORG = ["/organisation/dashboard", "/account/messages", "/settings/general", "/settings/integrations", "/settings/members"];

test("ажлын орчин солиход ижил дэлгэц, ихэр дэлгэц эсвэл хамгийн ойрын цэс", () => {
  expect(landingAfterSwitch("/account/messages", false, ORG)).toBe("/account/messages");
  expect(landingAfterSwitch("/account/messages/inbox", true, PERSON)).toBe("/account/messages/inbox");
  expect(landingAfterSwitch("/account/profile", false, ORG)).toBe("/settings/general");
  expect(landingAfterSwitch("/settings/integrations", true, PERSON)).toBe("/account/settings/integrations");
  expect(landingAfterSwitch("/settings/members", true, PERSON)).toBe("/account/settings/integrations");
  expect(landingAfterSwitch("/organisation/dashboard", true, PERSON)).toBe("/account/dashboard");
  expect(landingAfterSwitch("/board/settings/integrations", false, ORG)).toBe("/board/org/settings/integrations");
  expect(landingAfterSwitch("/board/org/settings/billing", true, PERSON)).toBe("/board/settings");
  expect(landingAfterSwitch("/board/report", false, ORG)).toBe("/board/org");
  expect(landingAfterSwitch("/board/services", true, PERSON)).toBe("/board/services");
});
