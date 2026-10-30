/**
 * The public payment page (src/features/pay/pay-link.tsx): what a computer and a
 * phone are shown, that it asks without a cookie, and that it stops asking
 * once the payment is over.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/dynamic", () => ({
  default: () => (props: { value: string }) => <svg data-testid="qr" data-value={props.value} />,
}));

import PayLink from "@/features/pay/pay-link";
import { formatMoney } from "@/shared/datetime";

// However this reader groups digits (Settings → number format), 3500 tögrög.
const AMOUNT = formatMoney(3500);

const TOKEN = "Qk3vX9aB-_c1d2e3f4g5h6i7";
const payment = (over: Record<string, unknown> = {}) => ({
  object: "payment",
  merchant: { name: "Vending.mn", icon_url: "https://cdn.example.mn/v.png" },
  terminal: { code: "7k2m9x4q3p", label: "Машин №7", location: "СБД" },
  amount: 3500,
  currency: "MNT",
  status: "requires_confirmation",
  claimed: false,
  expires_at: "2026-10-27T10:00:00Z",
  livemode: true,
  ...over,
});
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

const fetchMock = vi.fn();
const realUA = navigator.userAgent;

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  Object.defineProperty(navigator, "userAgent", { value: realUA, configurable: true });
});

test("a computer sees who asks for how much, and a QR of this same address", async () => {
  fetchMock.mockResolvedValue(ok(payment({ livemode: false })));
  render(<PayLink link={{ token: TOKEN }} />);

  expect(await screen.findByText("Vending.mn")).toBeTruthy();
  expect(screen.getByText((_, el) => el?.tagName === "P" && el.textContent === AMOUNT)).toBeTruthy();
  expect(screen.getByText("pay.badge.test")).toBeTruthy();
  expect(screen.getByText("Машин №7 · СБД")).toBeTruthy();
  expect(screen.getByTestId("qr").getAttribute("data-value")).toBe(`${window.location.origin}/pay/${TOKEN}`);

  const [url, init] = fetchMock.mock.calls[0];
  expect(String(url)).toBe(`/api/v1/miniapp/pay/${TOKEN}`);
  // A public page asks without the reader's session.
  expect((init as RequestInit).credentials).toBe("omit");
});

test("a phone is offered the app at this address instead of a QR", async () => {
  Object.defineProperty(navigator, "userAgent", { value: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", configurable: true });
  fetchMock.mockResolvedValue(ok(payment()));
  render(<PayLink link={{ token: TOKEN }} />);

  const open = await screen.findByRole("link", { name: /pay\.action\.open_app/ });
  expect(open.getAttribute("href")).toBe(`${window.location.origin}/pay/${TOKEN}`);
  expect(screen.queryByTestId("qr")).toBeNull();
  // No App Store address configured: no button pointing nowhere.
  expect(screen.queryByRole("link", { name: "pay.action.get_app" })).toBeNull();
});

test("a link nobody knows — or a deployment without the module — is not found", async () => {
  fetchMock.mockResolvedValue(new Response("{}", { status: 404 }));
  render(<PayLink link={{ token: TOKEN }} />);
  expect(await screen.findByText("pay.state.not_found")).toBeTruthy();
});

test("a malformed link is not even asked about", async () => {
  render(<PayLink link={{ token: "../../admin" }} />);
  expect(await screen.findByText("pay.state.not_found")).toBeTruthy();
  expect(fetchMock).not.toHaveBeenCalled();
});

test("a server failure offers to try again", async () => {
  fetchMock.mockResolvedValue(new Response("{}", { status: 502 }));
  render(<PayLink link={{ token: TOKEN }} />);
  expect(await screen.findByText("pay.state.error")).toBeTruthy();
  expect(screen.getByRole("button", { name: /pay\.action\.retry/ })).toBeTruthy();
});

test("the page keeps looking while the phone confirms, and stops once it is paid", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  fetchMock
    .mockResolvedValueOnce(ok(payment({ claimed: true })))
    .mockResolvedValueOnce(ok(payment({ status: "succeeded", claimed: true })));
  render(<PayLink link={{ token: TOKEN }} />);

  expect(await screen.findByText("pay.state.confirming")).toBeTruthy();
  // Claimed: no QR any more, the person is on their phone.
  expect(screen.queryByTestId("qr")).toBeNull();
  await vi.advanceTimersByTimeAsync(3100);
  expect(await screen.findByText("pay.state.paid")).toBeTruthy();
  await vi.advanceTimersByTimeAsync(10000);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("a terminal with nothing to pay waits, and shows the basket when one appears", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const terminal = (pending: unknown) => ({
    object: "terminal",
    merchant: { name: "Vending.mn", icon_url: "" },
    terminal: { code: "7k2m9x4q3p", label: "Машин №7", location: "" },
    pending,
  });
  fetchMock.mockResolvedValueOnce(ok(terminal(null))).mockResolvedValue(ok(terminal(payment())));
  render(<PayLink link={{ code: "7K2M9X4Q3P" }} />);

  expect(await screen.findByText("pay.state.waiting")).toBeTruthy();
  expect(String(fetchMock.mock.calls[0][0])).toBe("/api/v1/miniapp/pay/t/7k2m9x4q3p");
  await vi.advanceTimersByTimeAsync(3100);
  await waitFor(() => expect(screen.getByText((_, el) => el?.tagName === "P" && el.textContent === AMOUNT)).toBeTruthy());
  expect(screen.getByTestId("qr").getAttribute("data-value")).toBe(`${window.location.origin}/pay/t/7k2m9x4q3p`);
});
