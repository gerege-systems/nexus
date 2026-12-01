/**
 * The scheduled reports, under «Анхаарах» › Арын ажил (places/health-view): the
 * broken schedule counted and the working one not. The backups' history is that
 * row's facts now (tests/cp/attention.test.tsx holds its rule).
 */

import { expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

import { aSchedule } from "../helpers/fixtures";

const api = vi.hoisted(() => ({
  reportSchedules: vi.fn(),
}));

vi.mock("@/shared/i18n", () => import("../helpers/i18n"));
vi.mock("@/portals/admin/console/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/portals/admin/console/api")>()),
  cp: api,
}));

import Schedules from "@/portals/admin/console/scheduled-reports";

test("only live schedules are counted as trouble", async () => {
  api.reportSchedules.mockResolvedValue({
    schedules: [
      aSchedule({ id: "1", last_status: "FAILED", last_error: "smtp refused" }),
      aSchedule({ id: "2", last_run_at: null, last_status: "" }),
      // Switched off on purpose, and failing when it was on. Counting it would
      // send somebody to fix a report nobody asked for.
      aSchedule({ id: "3", active: false, last_status: "FAILED", last_error: "smtp refused" }),
      aSchedule({ id: "4" }),
    ],
  });

  render(<Schedules />);

  expect(await screen.findByText("cp.message.schedules_trouble {failing=1 never=1}")).toBeTruthy();
});

test("a schedule that has never run, one that is off and one that failed read as three states", async () => {
  api.reportSchedules.mockResolvedValue({
    schedules: [
      aSchedule({ id: "1", name: "Хэзээ ч", last_run_at: null, last_status: "" }),
      aSchedule({ id: "2", name: "Унтраалттай", active: false }),
      aSchedule({ id: "3", name: "Уналттай", last_status: "FAILED", last_error: "smtp refused" }),
      aSchedule({ id: "4", name: "Хэвийн" }),
    ],
  });

  render(<Schedules />);

  const stateOf = async (name: string) => within((await screen.findByText(name)).closest("tr")!);
  expect((await stateOf("Хэзээ ч")).getAllByText("cp.state.never").length).toBeGreaterThan(0);
  expect((await stateOf("Унтраалттай")).getByText("cp.state.off")).toBeTruthy();
  // The provider's own words, not a badge saying "failed": what is needed at
  // this point is what it said.
  expect((await stateOf("Уналттай")).getByText("smtp refused")).toBeTruthy();
  expect((await stateOf("Хэвийн")).getByText("cp.state.normal")).toBeTruthy();
});

test("a deleted organisation's schedule still names something", async () => {
  api.reportSchedules.mockResolvedValue({ schedules: [aSchedule({ tenant_name: "" })] });

  render(<Schedules />);

  expect(await screen.findByText("cp.state.deleted")).toBeTruthy();
});
