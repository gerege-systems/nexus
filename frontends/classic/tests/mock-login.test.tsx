// The development-only mock sign-in: one click starts an e-ID session for the
// mock rail's canned citizen, approves it (the rail waits for that) and polls.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

const { start, approve, poll } = vi.hoisted(() => ({ start: vi.fn(), approve: vi.fn(), poll: vi.fn() }));
vi.mock("@/shared/api/client", () => ({ coreApi: { startEID: start, approveMockEID: approve, pollEID: poll } }));

import MockLogin from "@/features/auth/mock-login";

beforeEach(() => {
  start.mockResolvedValue({ session_id: "mock-1", verification_code: "2026", expires_at: "" });
  approve.mockResolvedValue(undefined);
});

test("it signs in as the canned citizen once the rail approves", async () => {
  poll.mockResolvedValueOnce({ state: "RUNNING" }).mockResolvedValueOnce({ state: "COMPLETE" });
  const signedIn = vi.fn();
  render(<MockLogin onSignedIn={signedIn} />);
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(signedIn).toHaveBeenCalledTimes(1));
  // The QR start: the mock rail answers it with its canned citizen, and it is
  // not under the per-number push budget the by-number start has.
  expect(start).toHaveBeenCalledWith();
  expect(approve).toHaveBeenCalledWith("mock-1");
  expect(poll).toHaveBeenCalledWith("mock-1");
});

test("a refused session says so and does not sign in", async () => {
  poll.mockResolvedValueOnce({ state: "REFUSED" });
  const signedIn = vi.fn();
  render(<MockLogin onSignedIn={signedIn} />);
  fireEvent.click(screen.getByRole("button"));
  await screen.findByRole("alert");
  expect(signedIn).not.toHaveBeenCalled();
});

test("it waits between polls instead of asking again at once", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    poll.mockReset();
    poll.mockResolvedValue({ state: "RUNNING" });
    render(<MockLogin onSignedIn={vi.fn()} />);
    fireEvent.click(screen.getByRole("button"));
    await vi.waitFor(() => expect(poll).toHaveBeenCalledTimes(1));
    await vi.advanceTimersByTimeAsync(100);
    expect(poll).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});
