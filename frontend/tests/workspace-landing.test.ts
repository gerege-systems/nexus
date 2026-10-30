import { describe, expect, it } from "vitest";
import { landingPath } from "@/shell/workspace-landing";

describe("landingPath", () => {
  const menus = [
    { app_id: "crm", order: 2, path: "/r/crm/deals" },
    { app_id: "crm", order: 1 },
    { app_id: "crm", order: 3, path: "/r/crm/contacts" },
  ];
  it("opens the app's first screen in the menu", () => {
    expect(landingPath("crm", menus)).toBe("/r/crm/deals");
  });
  it("opens a home's own app at its person screen", () => {
    expect(landingPath("io.gerege.bank", [], [{ id: "io.gerege.bank", slug: "bank", installed: true, enabled: true }])).toBe(
      "/account/wallet",
    );
  });
  it("has nowhere for an app this person cannot reach", () => {
    expect(landingPath("hr", menus)).toBeUndefined();
    expect(landingPath("io.gerege.bank", [], [{ id: "io.gerege.bank", slug: "bank", installed: true, enabled: false }])).toBeUndefined();
  });
});
