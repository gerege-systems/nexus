// @vitest-environment node
/**
 * The rules behind the public payment pages (src/features/pay/pay-state.ts):
 * which links are worth asking about, what a status means on screen, when the
 * page stops asking, and which address the phone is sent to.
 */
import { expect, test } from "vitest";

import {
  MAX_BACKOFF_MS,
  POLL_MS,
  canonicalPayURL,
  keepsPolling,
  nextDelay,
  normaliseCode,
  phaseOf,
  phoneUserAgent,
  safeIcon,
  validToken,
} from "@/features/pay/pay-state";

test("a token is the module's 24 characters and nothing else is asked about", () => {
  expect(validToken("Qk3vX9aB-_c1d2e3f4g5h6i7")).toBe(true);
  expect(validToken("Qk3vX9aB-_c1d2e3f4g5h6i")).toBe(false);
  expect(validToken("Qk3vX9aB-_c1d2e3f4g5h6i7x")).toBe(false);
  expect(validToken("Qk3vX9aB/_c1d2e3f4g5h6i7")).toBe(false);
  expect(validToken(undefined)).toBe(false);
});

test("a terminal's code reads the same whatever its case", () => {
  expect(normaliseCode("7K2M9X4Q3P")).toBe("7k2m9x4q3p");
  expect(normaliseCode("abc12")).toBeNull();
  expect(normaliseCode("abc-123456")).toBeNull();
  expect(normaliseCode(undefined)).toBeNull();
});

test("a status becomes one of the page's words", () => {
  expect(phaseOf({ status: "requires_confirmation", claimed: false })).toBe("open");
  expect(phaseOf({ status: "requires_confirmation", claimed: true })).toBe("confirming");
  expect(phaseOf({ status: "processing", claimed: true })).toBe("confirming");
  for (const status of ["requires_capture", "succeeded", "partially_refunded", "refunded"]) {
    expect(phaseOf({ status, claimed: true }), status).toBe("paid");
  }
  expect(phaseOf({ status: "expired", claimed: false })).toBe("ended");
  expect(phaseOf({ status: "canceled", claimed: true })).toBe("ended");
  expect(phaseOf({ status: "failed", claimed: true })).toBe("failed");
  // A status added later keeps the page looking rather than freezing it.
  expect(phaseOf({ status: "something_new", claimed: false })).toBe("open");
});

test("the page asks again only while something can still happen", () => {
  expect(keepsPolling("open")).toBe(true);
  expect(keepsPolling("confirming")).toBe(true);
  expect(keepsPolling("paid")).toBe(false);
  expect(keepsPolling("ended")).toBe(false);
  expect(keepsPolling("failed")).toBe(false);
});

test("failures stretch the gap, and it never grows past the ceiling", () => {
  expect(nextDelay(0)).toBe(POLL_MS);
  expect(nextDelay(1)).toBe(POLL_MS * 2);
  expect(nextDelay(2)).toBe(POLL_MS * 4);
  expect(nextDelay(50)).toBe(MAX_BACKOFF_MS);
});

test("the phone is sent to this deployment's own /pay address, which the app claims", () => {
  expect(canonicalPayURL("https://pay.example.mn/", { token: "Qk3vX9aB-_c1d2e3f4g5h6i7" })).toBe(
    "https://pay.example.mn/pay/Qk3vX9aB-_c1d2e3f4g5h6i7",
  );
  expect(canonicalPayURL("https://pay.example.mn", { code: "7k2m9x4q3p" })).toBe("https://pay.example.mn/pay/t/7k2m9x4q3p");
});

test("a phone holds the app; a tablet and a computer get the QR", () => {
  expect(phoneUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe(true);
  expect(phoneUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari")).toBe(true);
  expect(phoneUserAgent("Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)")).toBe(false);
  expect(phoneUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)")).toBe(false);
});

test("only an https picture of the merchant is drawn", () => {
  expect(safeIcon("https://cdn.example.mn/a.png")).toBe("https://cdn.example.mn/a.png");
  expect(safeIcon("http://cdn.example.mn/a.png")).toBe("");
  expect(safeIcon("javascript:alert(1)")).toBe("");
  expect(safeIcon(undefined)).toBe("");
});
