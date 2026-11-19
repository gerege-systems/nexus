/**
 * The v3 QR code — src/features/auth/eid-login.tsx.
 *
 * A start answered with `qr_refresh` draws a QR code the CA accepts only for a
 * few seconds (elapsedSeconds + authCode, ca-eidmongolia-mn
 * docs/DEVICE_LINK_V3.md). The card fetches a fresh frame from the API once a
 * second while it waits and the page is visible, stops when it stops waiting,
 * and never asks for a legacy code (no `qr_refresh`). On the phone itself the
 * Web2App link (`device_link`) replaces the QR code as before.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
const api = vi.hoisted(() => ({
  startEID: vi.fn(),
  pollEID: vi.fn(),
  refreshEIDQR: vi.fn(),
  getMe: vi.fn(),
}));
vi.mock("@/shell/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/api")>()),
  api,
}));
// The QR picture is a plain element carrying its value, so the frame drawn is readable.
vi.mock("next/dynamic", () => ({
  default: () => (props: { value: string }) => <div data-testid="qr" data-value={props.value} />,
}));

import EIDLogin from "@/features/auth/eid-login";

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36";
const FRAME0 =
  "https://ca.eidmongolia.mn/dl?deviceLinkType=QR&elapsedSeconds=0&sessionToken=t&sessionType=auth&version=1.0&lang=mon&authCode=a0";
const FRAME1 = FRAME0.replace("elapsedSeconds=0", "elapsedSeconds=1").replace("a0", "a1");

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(MAC);
  Object.defineProperty(navigator, "maxTouchPoints", { value: 0, configurable: true });
  for (const fn of Object.values(api)) fn.mockReset();
  api.pollEID.mockReturnValue(new Promise(() => {}));
  api.refreshEIDQR.mockResolvedValue({ device_link_url: FRAME1 });
});
afterEach(() => vi.useRealTimers());

async function openQR() {
  render(<EIDLogin />);
  await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole("tab", { name: /auth\.eid\.tab_qr/ }));
}

test("a v3 QR code is redrawn from the API every second", async () => {
  api.startEID.mockResolvedValue({ session_id: "s-1", device_link_url: FRAME0, qr_refresh: true, verification_code: "12345" });
  await openQR();
  expect((await screen.findByTestId("qr")).getAttribute("data-value")).toBe(FRAME0);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1100);
  });
  expect(api.refreshEIDQR).toHaveBeenCalledWith("s-1", false, expect.any(AbortSignal));
  expect(screen.getByTestId("qr").getAttribute("data-value")).toBe(FRAME1);
});

test("a legacy QR code is never redrawn", async () => {
  api.startEID.mockResolvedValue({
    session_id: "s-1",
    device_link_url: "https://ca.eidmongolia.mn/dl?sessionId=s-1&vc=1234",
    verification_code: "1234",
  });
  await openQR();
  await screen.findByTestId("qr");
  await act(async () => {
    await vi.advanceTimersByTimeAsync(3100);
  });
  expect(api.refreshEIDQR).not.toHaveBeenCalled();
});

test("a hidden page asks for no frames", async () => {
  api.startEID.mockResolvedValue({ session_id: "s-1", device_link_url: FRAME0, qr_refresh: true, verification_code: "12345" });
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  await openQR();
  await screen.findByTestId("qr");
  await act(async () => {
    await vi.advanceTimersByTimeAsync(3100);
  });
  expect(api.refreshEIDQR).not.toHaveBeenCalled();
  visibility.mockRestore();
});
