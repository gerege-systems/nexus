import { describe, expect, it, vi } from "vitest";
import { landingPath } from "@/shell/workspace-landing";

// The core carries no person screen of its own; a distribution's would be listed here.
vi.mock("@/shared/person-screens", () => ({ PERSON_SCREENS: { notes: "/account/notes" } }));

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
    expect(landingPath("io.example.notes", [], [{ id: "io.example.notes", slug: "notes", installed: true, enabled: true }])).toBe(
      "/account/notes",
    );
  });
  it("has nowhere for an app this person cannot reach", () => {
    expect(landingPath("hr", menus)).toBeUndefined();
    expect(
      landingPath("io.example.notes", [], [{ id: "io.example.notes", slug: "notes", installed: true, enabled: false }]),
    ).toBeUndefined();
  });
});
