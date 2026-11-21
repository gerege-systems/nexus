import { expect, test } from "vitest";
import { ANY_ORG, orgIdIn, sameOrg, withOrgId, withoutOrgId } from "@/shared/org-path";

const ID = "6f1c2d3e-0000-4000-8000-000000000001";
const SHORT = "6f1c2d3e";

test("an organisation's address carries its id; code names the screen without it", () => {
  expect(withOrgId(ID, "/org/settings/access")).toBe(`/org/${SHORT}/settings/access`);
  expect(withOrgId(ID, "/org/dashboard?tab=x")).toBe(`/org/${SHORT}/dashboard?tab=x`);
  expect(withOrgId(ID, `/org/other-id/reports`)).toBe(`/org/${SHORT}/reports`);
  expect(withOrgId(SHORT, "/org/messages")).toBe(`/org/${SHORT}/messages`);
  // Not an organisation's screen, or no organisation to name: as it is.
  expect(withOrgId(ID, "/me/profile")).toBe("/me/profile");
  expect(withOrgId(ID, "/organisation")).toBe("/organisation");
  expect(withOrgId("", "/org/settings/access")).toBe("/org/settings/access");

  expect(withoutOrgId(`/org/${ID}/settings/access`)).toBe("/org/settings/access");
  expect(withoutOrgId(`/org/${ANY_ORG}/dashboard`)).toBe("/org/dashboard");
  expect(withoutOrgId("/org/settings/access")).toBe("/org/settings/access");
  expect(withoutOrgId("/me/settings")).toBe("/me/settings");

  expect(orgIdIn(`/org/${ID}/settings`)).toBe(ID);
  expect(orgIdIn(`/org/${ANY_ORG}/dashboard`)).toBe(ANY_ORG);
  expect(orgIdIn("/org/settings/access")).toBe("");
  expect(orgIdIn("/org/dashboard")).toBe("");
  expect(orgIdIn("/me/dashboard")).toBe("");
});

test("an address's short id, or an older link's full one, names the same organisation", () => {
  expect(sameOrg(SHORT, ID)).toBe(true);
  expect(sameOrg(ID, ID)).toBe(true);
  expect(sameOrg(SHORT.toUpperCase(), ID)).toBe(true);
  expect(sameOrg("6f1c", ID)).toBe(false);
  expect(sameOrg("00000000", ID)).toBe(false);
  expect(sameOrg(SHORT, "")).toBe(false);
});
