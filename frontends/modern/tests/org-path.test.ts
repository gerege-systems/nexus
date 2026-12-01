import { expect, test } from "vitest";
import { ANY_ORG, orgIdIn, withOrgId, withoutOrgId } from "@/shared/org-path";

const ID = "6f1c2d3e-0000-4000-8000-000000000001";

test("an organisation's address carries its id; code names the screen without it", () => {
  expect(withOrgId(ID, "/org/settings/access")).toBe(`/org/${ID}/settings/access`);
  expect(withOrgId(ID, "/org/dashboard?tab=x")).toBe(`/org/${ID}/dashboard?tab=x`);
  expect(withOrgId(ID, `/org/other-id/reports`)).toBe(`/org/${ID}/reports`);
  // Not an organisation's screen, or no organisation to name: as it is.
  expect(withOrgId(ID, "/account/profile")).toBe("/account/profile");
  expect(withOrgId(ID, "/organisation")).toBe("/organisation");
  expect(withOrgId("", "/org/settings/access")).toBe("/org/settings/access");

  expect(withoutOrgId(`/org/${ID}/settings/access`)).toBe("/org/settings/access");
  expect(withoutOrgId(`/org/${ANY_ORG}/dashboard`)).toBe("/org/dashboard");
  expect(withoutOrgId("/org/settings/access")).toBe("/org/settings/access");
  expect(withoutOrgId("/account/settings")).toBe("/account/settings");

  expect(orgIdIn(`/org/${ID}/settings`)).toBe(ID);
  expect(orgIdIn(`/org/${ANY_ORG}/dashboard`)).toBe(ANY_ORG);
  expect(orgIdIn("/org/settings/access")).toBe("");
  expect(orgIdIn("/org/dashboard")).toBe("");
  expect(orgIdIn("/account/dashboard")).toBe("");
});
