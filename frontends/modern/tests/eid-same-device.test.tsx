/**
 * e-ID on the phone that holds the app — src/features/auth/eid-login.tsx.
 *
 * The API hands back the CA's https device link (`device_link`), and that is
 * the only thing a phone opens: never the app's own `eidmongolia://` scheme,
 * which fails without a word when the app is missing. A sign-in opens it at
 * once, straight after the start request (iOS keeps the tap for one async hop,
 * and a Universal Link opened without it skips the app). Modes that send no
 * callback, and the console that starts on mount with no tap at all, only draw
 * it as a button. On a phone the QR code — which that same phone would have to
 * scan — gives way to the button.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
const api = vi.hoisted(() => ({
  startEID: vi.fn(),
  startLinkEID: vi.fn(),
  pollEID: vi.fn(),
  linkEID: vi.fn(),
  getMe: vi.fn(),
}));
vi.mock("@/shell/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/api")>()),
  api,
}));

import EIDLogin from "@/features/auth/eid-login";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/120 Mobile/15E148";
const IPAD_DESKTOP =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36";
const LINK = "https://ca.eidmongolia.mn/dl?sessionId=s-1&vc=1234";
// Chrome on an iPhone (IPHONE) is sent to the app's own address, never the CA's /dl page (src/shared/eid-app.ts).
const APP = "eidmongolia://approve?deviceLink=" + encodeURIComponent(LINK);
const STARTED = { session_id: "s-1", device_link_url: LINK, device_link: LINK, verification_code: "1234" };

let nav: { href: string; origin: string; assign: ReturnType<typeof vi.fn> };

function device(ua: string, touchPoints = 0) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ua);
  // jsdom has no maxTouchPoints at all.
  Object.defineProperty(navigator, "maxTouchPoints", { value: touchPoints, configurable: true });
}

beforeEach(() => {
  nav = { href: "https://nexus.gerege.net/login", origin: "https://nexus.gerege.net", assign: vi.fn() };
  vi.stubGlobal("location", nav);
  for (const fn of Object.values(api)) fn.mockReset();
  api.startEID.mockResolvedValue(STARTED);
  api.startLinkEID.mockResolvedValue(STARTED);
  // The poll never answers: what is asserted is what happens before it does.
  api.pollEID.mockReturnValue(new Promise(() => {}));
  api.linkEID.mockReturnValue(new Promise(() => {}));
});

async function chooseQR() {
  await userEvent.setup().click(screen.getByRole("tab", { name: /auth\.eid\.tab_qr/ }));
}

test("a sign-in on a phone opens e-ID's app, with a callback, and keeps it as a button", async () => {
  device(IPHONE);
  render(<EIDLogin />);
  await chooseQR();
  await waitFor(() => expect(nav.href).toBe(APP));
  expect(api.startEID).toHaveBeenCalledWith("https://nexus.gerege.net/auth/eid/callback?retScheme=googlechromes");
  expect(screen.getByRole("link", { name: /web\.eid\.open_app/ }).getAttribute("href")).toBe(APP);
  expect(document.querySelector(".eid-qr")).toBeNull();
});

const ANDROID_TABLET = "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";

// A tablet is a second screen, not the phone with the e-ID app: it draws the QR.
for (const [name, ua, touch] of [
  ["an iPad asking for the desktop site", IPAD_DESKTOP, 5],
  ["an Android tablet", ANDROID_TABLET, 5],
] as const) {
  test(`${name} draws the QR code and stays on the page`, async () => {
    device(ua, touch);
    render(<EIDLogin />);
    await chooseQR();
    await waitFor(() => expect(api.startEID).toHaveBeenCalledWith(""));
    expect(nav.href).toBe("https://nexus.gerege.net/login");
    expect(screen.queryByRole("link", { name: /web\.eid\.open_app/ })).toBeNull();
  });
}

// Under v3 device links the CA issues the same-device link only for a session
// with a callback, so a link on a phone sends the phone's return too (the API
// uses it only under v3). It still only draws the button: no tap is kept.
test("linking an e-ID on a phone sends the phone's return and draws the button", async () => {
  device(IPHONE);
  render(<EIDLogin link />);
  await chooseQR();
  const button = await screen.findByRole("link", { name: /web\.eid\.open_app/ });
  expect(button.getAttribute("href")).toBe(APP);
  expect(api.startLinkEID).toHaveBeenCalledWith(undefined, "https://nexus.gerege.net/auth/eid/callback?retScheme=googlechromes");
  expect(nav.href).toBe("https://nexus.gerege.net/login");
});

test("linking an e-ID on a desktop sends no return", async () => {
  device(MAC);
  render(<EIDLogin link />);
  await chooseQR();
  await waitFor(() => expect(api.startLinkEID).toHaveBeenCalledWith(undefined, undefined));
});

test("the console starts on mount with no tap, asks for the phone's return, and only draws the button", async () => {
  device(IPHONE);
  const start = vi.fn().mockResolvedValue(STARTED);
  render(<EIDLogin flow={{ start, finish: () => new Promise(() => {}) }} />);
  const button = await screen.findByRole("link", { name: /web\.eid\.open_app/ });
  expect(button.getAttribute("href")).toBe(APP);
  expect(start).toHaveBeenCalledTimes(1);
  expect(start).toHaveBeenCalledWith({ browser: "retScheme=googlechromes" });
  expect(nav.href).toBe("https://nexus.gerege.net/login");
});

test("the console on a desktop asks for no return", async () => {
  device(MAC);
  const start = vi.fn().mockResolvedValue(STARTED);
  render(<EIDLogin flow={{ start, finish: () => new Promise(() => {}) }} />);
  await waitFor(() => expect(start).toHaveBeenCalledWith(undefined));
});

test("a desktop draws the QR code, opens nothing and sends no callback", async () => {
  device(MAC);
  render(<EIDLogin />);
  await chooseQR();
  await waitFor(() => expect(document.querySelector(".eid-wait")).not.toBeNull());
  expect(api.startEID).toHaveBeenCalledWith("");
  expect(screen.queryByRole("link", { name: /web\.eid\.open_app/ })).toBeNull();
  expect(nav.href).toBe("https://nexus.gerege.net/login");
});
