// The link a person taps to open e-ID's app (src/shared/eid-app.ts; THE RULE in docs/FRONTEND_MODERN.md).
import { afterEach, expect, test, vi } from "vitest";
import { eidAppHref } from "@/shared/eid-app";

const LINK = "https://ca.eidmongolia.mn/dl?deviceLinkType=Web2App&sessionToken=t";
const as = (ua: string) => vi.stubGlobal("navigator", { userAgent: ua });
afterEach(() => vi.unstubAllGlobals());

test("Safari on an iPhone keeps the CA's https link — iOS hands it to the app on a tap", () => {
  as(
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
  );
  expect(eidAppHref(LINK)).toBe(LINK);
});

test("Chrome on an iPhone gets the app's own address, so the CA's page and its script jump are never reached", () => {
  as(
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/142.0.0.0 Mobile/15E148 Safari/604.1",
  );
  expect(eidAppHref(LINK)).toBe("eidmongolia://approve?deviceLink=" + encodeURIComponent(LINK));
});

test("Android keeps the https link — a verified App Link opens the app on a tap", () => {
  as("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36");
  expect(eidAppHref(LINK)).toBe(LINK);
});
