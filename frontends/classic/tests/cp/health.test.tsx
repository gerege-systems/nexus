/**
 * The console's front page.
 *
 * It is the screen somebody opens to answer "is anything wrong anywhere", so
 * what it must never do is answer "no" from numbers it does not have.
 */

import { expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { anOverview } from "../helpers/fixtures";
import { signedInAs } from "../helpers/console";

const api = vi.hoisted(() => ({
  health: vi.fn(),
  deploy: vi.fn(),
  recordRestoreTest: vi.fn(),
  syncCatalog: vi.fn(),
}));

vi.mock("@/shared/i18n", () => import("../helpers/i18n"));
vi.mock("@/portals/admin/console/console", () => import("../helpers/console"));
vi.mock("@/portals/admin/console/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/portals/admin/console/api")>()),
  cp: api,
}));

import Health from "@/app/cp/page";

test("only a superadmin is offered the button that puts a tag into production", async () => {
  signedInAs({ role: "operator" });
  api.health.mockResolvedValue(anOverview());

  const { unmount } = render(<Health />);
  await screen.findByText("cp.section.health");
  // A console that can deploy is a console that can put any tag into
  // production; that is the whole supply chain in one button.
  expect(screen.queryByRole("button", { name: "cp.action.deploy" })).toBeNull();
  unmount();

  signedInAs({ role: "superadmin" });
  render(<Health />);
  await screen.findByText("cp.section.health");
  expect(screen.getByRole("button", { name: "cp.action.deploy" })).toBeTruthy();
});

test("deploying is confirmed first and opens the run in its own tab", async () => {
  signedInAs({ role: "superadmin" });
  api.health.mockResolvedValue(anOverview());
  api.deploy.mockResolvedValue({ url: "https://github.example.test/runs/1" });
  const opened = vi.spyOn(window, "open").mockReturnValue(null);
  const person = userEvent.setup();

  render(<Health />);
  await screen.findByText("cp.section.health");
  await person.click(screen.getByRole("button", { name: "cp.action.deploy" }));

  const dialog = await screen.findByRole("dialog", { name: "cp.action.deploy" });
  await person.click(within(dialog).getByRole("button", { name: "cp.action.confirm" }));

  await waitFor(() => expect(api.deploy).toHaveBeenCalledWith("main"));
  expect(opened).toHaveBeenCalledWith("https://github.example.test/runs/1", "_blank", "noopener");
});

test("with no monitoring the front page shows no numbers at all", async () => {
  signedInAs({ role: "superadmin" });
  api.health.mockResolvedValue(anOverview({ monitoring: false }));

  render(<Health />);

  expect(await screen.findByText("cp.message.no_monitoring")).toBeTruthy();
  // Not three dashes and not three zeroes: the tiles are not drawn, because
  // this is the screen somebody checks before going back to bed.
  expect(screen.queryByText("cp.stat.rps")).toBeNull();
});

test("a configuration warning is said in the deployment's own words", async () => {
  signedInAs({ role: "superadmin" });
  api.health.mockResolvedValue(anOverview({ warnings: ["APPSTORE_SIGNING_KEY is not set"] }));

  render(<Health />);

  expect(await screen.findByText("APPSTORE_SIGNING_KEY is not set")).toBeTruthy();
});

test("a backup nobody has restored from is named as such on the front page", async () => {
  signedInAs({ role: "superadmin" });
  api.health.mockResolvedValue(
    anOverview({
      backups: {
        read: true,
        configured: true,
        last_backup_at: "2026-08-29T02:00:00+08:00",
        last_size_mb: 512,
        last_ok: true,
        last_detail: "",
        last_restore_test_at: null,
      },
    }),
  );

  render(<Health />);

  expect(await screen.findByText("cp.message.never_tested")).toBeTruthy();
});
