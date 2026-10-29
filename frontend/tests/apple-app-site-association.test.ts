// @vitest-environment node
/**
 * What iOS hands to the app instead of the browser (app/.well-known/
 * apple-app-site-association). Two paths and no more: the eID return and the
 * payment links. A path missing here is a payment link that opens a web page
 * on a phone that has the app; a path too many is a nexus link the browser
 * can no longer open.
 */
import { afterEach, expect, test } from "vitest";

import { GET } from "@/app/.well-known/apple-app-site-association/route";

const saved = process.env.APPLE_APP_IDS;
const savedClips = process.env.APPLE_APP_CLIP_IDS;
afterEach(() => {
  if (saved === undefined) delete process.env.APPLE_APP_IDS;
  else process.env.APPLE_APP_IDS = saved;
  if (savedClips === undefined) delete process.env.APPLE_APP_CLIP_IDS;
  else process.env.APPLE_APP_CLIP_IDS = savedClips;
});

type AASA = {
  applinks: { details: { appIDs: string[]; components: { "/": string; "?"?: Record<string, string> }[] }[] };
  webcredentials: { apps: string[] };
  appclips?: { apps: string[] };
};

test("the eID return and the payment links go to the app, nothing else", async () => {
  process.env.APPLE_APP_IDS = "TEAM.mn.example.app, TEAM.mn.example.other";
  const res = GET();
  expect(res.headers.get("content-type")).toBe("application/json");
  const body = (await res.json()) as AASA;
  const [detail] = body.applinks.details;
  expect(detail.appIDs).toEqual(["TEAM.mn.example.app", "TEAM.mn.example.other"]);
  expect(detail.components.map((c) => c["/"])).toEqual(["/auth/eid/callback", "/pay/*"]);
  // Only the app's own return: a sign-in started in Safari comes back to the
  // same path without to=app and must stay in Safari.
  expect(detail.components[0]["?"]).toEqual({ to: "app" });
  // Passkeys on this host stay with the same apps.
  expect(body.webcredentials.apps).toEqual(detail.appIDs);
});

test("without APPLE_APP_IDS the platform's own app is named", async () => {
  delete process.env.APPLE_APP_IDS;
  const body = (await GET().json()) as AASA;
  expect(body.applinks.details[0].appIDs).toEqual(["CQTHTD6YJQ.mn.gerege.nexus.ios"]);
});

test("an App Clip is announced only when one is named", async () => {
  delete process.env.APPLE_APP_CLIP_IDS;
  expect(((await GET().json()) as AASA).appclips).toBeUndefined();

  process.env.APPLE_APP_CLIP_IDS = " TEAM.mn.example.app.Clip ,";
  const body = (await GET().json()) as AASA;
  expect(body.appclips).toEqual({ apps: ["TEAM.mn.example.app.Clip"] });
  // The Clip is not one of the apps that take links or passkeys.
  expect(body.applinks.details[0].appIDs).not.toContain("TEAM.mn.example.app.Clip");
});
