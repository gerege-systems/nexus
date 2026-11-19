import { expect, test } from "vitest";

import { activitySummary, organisationNames } from "@/shared/activity-summary";

const names: Record<string, string> = { a: "Иргэн Баталгаажсан", b: "Демо ХХК" };
const nameOf = (id: string) => names[id] || "…";

test("a switch reads as the two organisations' names", () => {
  expect(activitySummary({ from: "a", to: "b" }, nameOf)).toBe("Иргэн Баталгаажсан → Демо ХХК");
  expect(activitySummary({ from: "a", to: "gone" }, nameOf)).toBe("Иргэн Баталгаажсан → …");
});

test("an app change reads as its slug and version; a sign-in as its method", () => {
  expect(activitySummary({ app_slug: "esign", version: "1.3.0" }, nameOf)).toBe("esign · v1.3.0");
  expect(activitySummary({ email: "a@b.mn", method: "password" }, nameOf)).toBe("a@b.mn · password");
});

test("nothing worth a column is empty", () => {
  expect(activitySummary({}, nameOf)).toBe("");
  expect(activitySummary(null, nameOf)).toBe("");
  expect(activitySummary({ verified: true }, nameOf)).toBe("");
});

test("two organisations of one name are told apart by their slug", () => {
  const nameOf = organisationNames([
    { id: "home", name: "Иргэн Баталгаажсан", slug: "home-1" },
    { id: "sbx", name: "Иргэн Баталгаажсан", slug: "sbx-w6rgibxvae" },
    { id: "demo", name: "Демо ХХК", slug: "demo-hhk" },
  ]);
  expect(activitySummary({ from: "home", to: "sbx" }, nameOf)).toBe("Иргэн Баталгаажсан (home-1) → Иргэн Баталгаажсан (sbx-w6rgibxvae)");
  expect(activitySummary({ from: "demo", to: "gone" }, nameOf)).toBe("Демо ХХК → …");
});
