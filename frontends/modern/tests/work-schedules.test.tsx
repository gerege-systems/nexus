/**
 * Work's «Хуваарьт ажил» (src/features/work/schedules.tsx): each schedule's
 * last task, «run now», and the box that keeps it going or stops it.
 */
import { expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
const api = vi.hoisted(() => ({
  workSchedules: vi.fn(async () => ({
    items: [
      {
        id: "s1",
        prompt: "Өглөөний тойм\\nдэлгэрэнгүй",
        cadence: "weekdays",
        at_time: "08:40",
        timezone: "Asia/Ulaanbaatar",
        enabled: true,
        next_run_at: "2026-11-04T00:40:00Z",
        last_run_at: null,
        last_task: "t9",
      },
    ],
  })),
  switchWorkSchedule: vi.fn(async () => ({})),
  runWorkSchedule: vi.fn(async () => ({ id: "t10" })),
  deleteWorkSchedule: vi.fn(),
  addWorkSchedule: vi.fn(),
}));
vi.mock("@/shell/api", () => ({ api, WORK_TASKS_CHANGED: "x" }));

import { WorkSchedules } from "@/features/work/schedules";

test("a schedule shows its last task, runs now, and is stopped by its box", async () => {
  render(<WorkSchedules />);
  expect((await screen.findByRole("link", { name: "work.schedules.last" })).getAttribute("href")).toBe("/work/t/t9");
  await userEvent.click(screen.getByRole("checkbox", { name: "work.schedules.on" }));
  expect(api.switchWorkSchedule).toHaveBeenCalledWith("s1", false);
  await userEvent.click(screen.getByRole("button", { name: "work.schedules.run_now" }));
  await waitFor(() => expect(push).toHaveBeenCalledWith("/work/t/t10"));
});
