// @vitest-environment node
/**
 * Which Android signing key this host vouches for (app/.well-known/assetlinks.json).
 * A fingerprint listed here is an app Android opens for this host's links without
 * asking. Until 2026-11-12 an unset ANDROID_CERT_SHA256 listed a debug keystore's
 * fingerprint in production too; now production lists a key only when one is named.
 */
import { afterEach, expect, test, vi } from "vitest";

import { GET } from "@/app/.well-known/assetlinks.json/route";

afterEach(() => {
  vi.unstubAllEnvs();
});

type Statement = {
  relation: string[];
  target: { namespace: string; package_name: string; sha256_cert_fingerprints: string[] };
};

const DEBUG_CERT = "76:2D:82:AE:84:51:EE:60:E4:48:40:D9:39:90:77:D3:8B:69:9B:81:24:70:BD:0C:8C:91:5C:A9:E3:D7:8F:E6";

test("production without a configured key vouches for no app", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("ANDROID_CERT_SHA256", "");
  const res = GET();
  expect(res.headers.get("content-type")).toBe("application/json");
  expect(await res.json()).toEqual([]);
});

test("production never falls back to the debug key, whatever the variable holds", async () => {
  vi.stubEnv("NODE_ENV", "production");
  for (const value of ["", " ", ",", " , "]) {
    vi.stubEnv("ANDROID_CERT_SHA256", value);
    expect(JSON.stringify(await GET().json())).not.toContain(DEBUG_CERT);
  }
});

test("a configured key is the only one listed, in production and outside it", async () => {
  vi.stubEnv("ANDROID_CERT_SHA256", " aa:bb , CC:DD ,");
  vi.stubEnv("ANDROID_APP_PACKAGE", " mn.example.app ");
  for (const env of ["production", "development"]) {
    vi.stubEnv("NODE_ENV", env);
    const body = (await GET().json()) as Statement[];
    expect(body).toHaveLength(1);
    expect(body[0].relation).toEqual(["delegate_permission/common.handle_all_urls"]);
    expect(body[0].target).toEqual({
      namespace: "android_app",
      package_name: "mn.example.app",
      sha256_cert_fingerprints: ["AA:BB", "CC:DD"],
    });
  }
});

test("outside production an unset key is the debug keystore's, for the platform's own app", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("ANDROID_CERT_SHA256", "");
  vi.stubEnv("ANDROID_APP_PACKAGE", "");
  const body = (await GET().json()) as Statement[];
  expect(body).toHaveLength(1);
  expect(body[0].target.package_name).toBe("mn.gerege.nexus");
  expect(body[0].target.sha256_cert_fingerprints).toEqual([DEBUG_CERT]);
});
