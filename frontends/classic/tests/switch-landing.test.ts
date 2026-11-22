import { expect, test } from "vitest";
import { dashboardFor } from "@/shell/switch-landing";

test("a workspace's «Нүүр» by its kind: an organisation's under its id, else the person's own", () => {
  expect(dashboardFor("organisation")).toBe("/org/dashboard");
  for (const kind of ["personal", "none", "", undefined]) expect(dashboardFor(kind)).toBe("/account/dashboard");
  const B = "bbbbbbbb-0000-4000-8000-000000000002";
  expect(dashboardFor("organisation", B)).toBe(`/org/${B}/dashboard`);
});
