/**
 * The developer console's goals and their states on the left («Эхлээгүй · N алхам үлдсэн · Бэлэн»): what each
 * counts as done. A machine key is not a sign-in app; an application is done only once the operator approves it.
 */
import { expect, test } from "vitest";
import { goalDone, type DevData, type Receipt } from "@/features/dev/console-data";
import type { OAuth2Client } from "@/shell/api";

const base: DevData = {
  me: null,
  apps: [],
  receipts: [],
  loaded: true,
  reload: async () => {},
  built: [],
  setBuilt: () => {},
  home: false,
  docs: "",
};
const app = (over: Partial<OAuth2Client>): OAuth2Client => ({
  id: "1",
  client_id: "app_1",
  client_name: "Shop",
  client_type: "confidential",
  redirect_uris: [],
  post_logout_redirect_uris: [],
  grant_types: ["authorization_code"],
  scopes: ["openid"],
  disabled: false,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  ...over,
});
const receipt = (status: string, created_at: string): Receipt => ({
  id: created_at,
  ca_application_id: "RP-1",
  org_name: "Org",
  purpose: "AUTH",
  status,
  created_at,
});

test("nothing begun: every goal is «Эхлээгүй»", () => {
  for (const id of ["build", "login", "eid"] as const) expect(goalDone(base, id).some(Boolean)).toBe(false);
});

test("a machine key does not start the sign-in goal; a sign-in app counts its steps", () => {
  expect(goalDone({ ...base, apps: [app({ grant_types: ["client_credentials"] })] }, "login")).toEqual([false, false, false, false]);
  expect(goalDone({ ...base, apps: [app({ redirect_uris: ["https://a.mn/cb"] })] }, "login")).toEqual([true, true, false, true]);
  expect(
    goalDone({ ...base, apps: [app({ redirect_uris: ["https://a.mn/cb"], scopes: ["openid", "email"] })] }, "login").every(Boolean),
  ).toBe(true);
});

test("the CA goal reads the newest application, and is ready only once approved", () => {
  const rows = [receipt("APPROVED", "2026-11-01T00:00:00Z"), receipt("PENDING", "2026-12-01T00:00:00Z")];
  expect(goalDone({ ...base, receipts: rows }, "eid")).toEqual([true, true, true, true, false]);
  expect(goalDone({ ...base, receipts: [receipt("APPROVED", "2026-12-01T00:00:00Z")] }, "eid").every(Boolean)).toBe(true);
});

test("«Апп бүтээх» counts the steps ticked in this browser", () => {
  expect(goalDone({ ...base, built: ["rule", "module"] }, "build")).toEqual([true, true, false, false]);
});
