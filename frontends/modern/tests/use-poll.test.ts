/**
 * Polling (src/shared/hooks/use-poll): nothing while the tab is hidden and at
 * once on coming back, slower after a refusal, never beside itself — and the
 * timer and the listener are gone once it stops.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { renderHook } from "@testing-library/react";

import { startPoll, ticksToSkip, usePoll } from "@/shared/hooks/use-poll";

let hidden = false;
const comeBack = () => document.dispatchEvent(new Event("visibilitychange"));

beforeEach(() => {
  hidden = false;
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
});
afterEach(() => {
  vi.useRealTimers();
});

test("asks every period, and not on start", async () => {
  const tick = vi.fn(async () => undefined);
  const stop = startPoll(tick, 1000);
  expect(tick).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(3000);
  expect(tick).toHaveBeenCalledTimes(3);
  stop();
});

test("a hidden tab asks nothing, and asks at once when the person comes back", async () => {
  const tick = vi.fn(async () => undefined);
  const stop = startPoll(tick, 1000);
  hidden = true;
  await vi.advanceTimersByTimeAsync(5000);
  expect(tick).not.toHaveBeenCalled();
  // Going away is a change of visibility too, and asks nothing.
  comeBack();
  expect(tick).not.toHaveBeenCalled();
  hidden = false;
  comeBack();
  expect(tick).toHaveBeenCalledTimes(1);
  stop();
});

test("a refusal is waited out longer each time, and a success restores the pace", async () => {
  let refuse = true;
  const tick = vi.fn(async () => {
    if (refuse) throw new Error("503");
  });
  const stop = startPoll(tick, 1000);
  await vi.advanceTimersByTimeAsync(1000); // asked, refused: sits out 1 tick
  expect(tick).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1000);
  expect(tick).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1000); // asked again, refused: sits out 3
  expect(tick).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(3000);
  expect(tick).toHaveBeenCalledTimes(2);
  refuse = false;
  await vi.advanceTimersByTimeAsync(1000); // asked, answered
  expect(tick).toHaveBeenCalledTimes(3);
  await vi.advanceTimersByTimeAsync(1000); // the next tick asks, as before any refusal
  expect(tick).toHaveBeenCalledTimes(4);
  stop();
});

test("the wait doubles up to a minute, and a poll already a minute apart keeps its pace", () => {
  expect([0, 1, 2, 3, 4, 5].map((failures) => ticksToSkip(failures, 4000))).toEqual([0, 1, 3, 7, 14, 14]);
  expect(ticksToSkip(3, 60_000)).toBe(0);
  expect(ticksToSkip(3, 30_000)).toBe(1);
});

test("an ask still in flight is not asked again beside itself", async () => {
  let answer: () => void = () => {};
  const tick = vi.fn(() => new Promise<void>((resolve) => (answer = resolve)));
  const stop = startPoll(tick, 1000);
  await vi.advanceTimersByTimeAsync(3000);
  expect(tick).toHaveBeenCalledTimes(1);
  answer();
  await vi.advanceTimersByTimeAsync(1000);
  expect(tick).toHaveBeenCalledTimes(2);
  stop();
});

test("stopping clears the timer and the listener", async () => {
  const tick = vi.fn(async () => undefined);
  startPoll(tick, 1000)();
  await vi.advanceTimersByTimeAsync(3000);
  comeBack();
  expect(tick).not.toHaveBeenCalled();
});

test("the hook polls while active and mounted, with the latest tick", async () => {
  const first = vi.fn();
  const second = vi.fn();
  const initialProps = { tick: first, active: true };
  const { rerender, unmount } = renderHook(({ tick, active }) => usePoll(tick, 1000, active), { initialProps });
  await vi.advanceTimersByTimeAsync(1000);
  expect(first).toHaveBeenCalledTimes(1);

  rerender({ tick: second, active: true });
  await vi.advanceTimersByTimeAsync(1000);
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).toHaveBeenCalledTimes(1);

  rerender({ tick: second, active: false });
  await vi.advanceTimersByTimeAsync(2000);
  expect(second).toHaveBeenCalledTimes(1);

  rerender({ tick: second, active: true });
  unmount();
  await vi.advanceTimersByTimeAsync(2000);
  comeBack();
  expect(second).toHaveBeenCalledTimes(1);
});
