/**
 * The core updates screen.
 *
 * What is under test is what the operator decides from: an unconfigured
 * deployment names the missing env rather than looking empty, a current core
 * says so, and the button is pressable only for a green pull request and a
 * role that may ship — the backend refuses the rest anyway, but a button that
 * is offered and then refused teaches people to ignore it.
 */

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { CorePendingUpdate, CoreUpdates, ListedApp } from "@/portals/admin/console/api";
import { signedInAs, signedOut } from "../helpers/console";

const api = vi.hoisted(() => ({
  coreUpdates: vi.fn(),
  consoleApps: vi.fn(),
  applyCoreUpdate: vi.fn(),
}));

vi.mock("@/shared/i18n", () => import("../helpers/i18n"));
vi.mock("@/portals/admin/console/console", () => import("../helpers/console"));
vi.mock("@/portals/admin/console/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/portals/admin/console/api")>()),
  cp: api,
}));

import Updates from "@/app/cp/ops/updates/page";
import { RequestFailed } from "@/portals/admin/console/api";

function aPending(overrides: Partial<CorePendingUpdate> = {}): CorePendingUpdate {
  return {
    number: 9,
    url: "https://github.com/example/dist/pull/9",
    title: "core: nexus@bbbbbbbb",
    branch: "core-sync/bbbbbbbbbbbb",
    head_sha: "head9",
    target_sha: "bbbbbbbbbbbb",
    created_at: "2026-09-24T00:00:00Z",
    ci: "success",
    mergeable_state: "clean",
    commits: [
      { sha: "1a2b3c4d", subject: "fix(eid): bind the identity" },
      { sha: "5e6f7a8b", subject: "feat: the updates screen" },
    ],
    ...overrides,
  };
}

function anAnswer(overrides: Partial<CoreUpdates> = {}): CoreUpdates {
  return {
    configured: true,
    repository: "example/dist",
    running: { core_sha: "915694ef1cc25dc1", core_date: null, platform: "1.19.0", release: "" },
    pending: aPending(),
    checked_at: "2026-09-25T00:00:00Z",
    ...overrides,
  };
}

const anApp = (overrides: Partial<ListedApp>): ListedApp => ({
  id: "catalog:x",
  slug: "x",
  name: "X",
  description: "",
  version: "1.0.0",
  builtin: false,
  source: "catalog",
  icon: "box",
  category: "",
  runnable: true,
  installed: true,
  enabled: true,
  installed_version: "1.0.0",
  ...overrides,
});

beforeEach(() => {
  vi.resetAllMocks();
  api.consoleApps.mockResolvedValue({ apps: [] });
});
afterEach(() => signedOut());

test("an unconfigured deployment names the env it is missing", async () => {
  api.coreUpdates.mockResolvedValue(
    anAnswer({
      configured: false,
      missing: ["CORE_SYNC_REPOSITORY", "GITHUB_SYNC_TOKEN"],
      pending: null,
    }),
  );
  render(<Updates />);

  expect(await screen.findByText("cp.updates.not_configured")).toBeTruthy();
  expect(screen.getByText("cp.updates.missing_env {names=CORE_SYNC_REPOSITORY, GITHUB_SYNC_TOKEN}")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "cp.updates.apply" })).toBeNull();
});

test("no pending pull request reads as a current core", async () => {
  api.coreUpdates.mockResolvedValue(anAnswer({ pending: null }));
  render(<Updates />);
  expect(await screen.findByText("cp.updates.current")).toBeTruthy();
  expect(screen.getByText(/915694ef/)).toBeTruthy();
});

test("a refused read is an error, not an empty screen", async () => {
  api.coreUpdates.mockRejectedValue(new RequestFailed("forbidden", 403));
  render(<Updates />);
  expect((await screen.findByRole("alert")).textContent).toBe("base.error.forbidden");
});

test("GitHub refusing the token is said in words", async () => {
  api.coreUpdates.mockResolvedValue(anAnswer({ pending: null, github_error: "unauthorized" }));
  render(<Updates />);
  expect(await screen.findByText("cp.updates.github.unauthorized")).toBeTruthy();
  expect(screen.queryByText("cp.updates.current")).toBeNull();
});

test("the pending update lists what it brings, and applies only when CI is green", async () => {
  api.coreUpdates.mockResolvedValue(anAnswer({ pending: aPending({ ci: "pending" }) }));
  render(<Updates />);

  expect(await screen.findByText("feat: the updates screen")).toBeTruthy();
  expect(screen.getByText(/cp\.updates\.changes \{count=2\}/)).toBeTruthy();
  expect(screen.getByText("cp.updates.ci.pending")).toBeTruthy();
  expect((screen.getByRole("button", { name: "cp.updates.apply" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByText("cp.updates.wait_ci")).toBeTruthy();
});

test("only a superadmin gets the button, even on green", async () => {
  signedInAs({ role: "operator" });
  api.coreUpdates.mockResolvedValue(anAnswer());
  render(<Updates />);

  const button = await screen.findByRole("button", { name: "cp.updates.apply" });
  expect((button as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByText("cp.updates.superadmin_only")).toBeTruthy();
});

test("applying sends the pull request and links the run", async () => {
  const person = userEvent.setup();
  api.coreUpdates.mockResolvedValue(anAnswer());
  api.applyCoreUpdate.mockResolvedValue({ status: "started", url: "https://github.com/example/dist/actions/workflows/core-sync.yml" });
  render(<Updates />);

  await person.click(await screen.findByRole("button", { name: "cp.updates.apply" }));
  const dialog = await screen.findByRole("dialog");
  await person.click(within(dialog).getByRole("button", { name: "cp.action.confirm" }));

  expect(api.applyCoreUpdate).toHaveBeenCalledWith(9);
  const link = await screen.findByRole("link", { name: /cp.updates.view_run/ });
  expect(link.getAttribute("href")).toBe("https://github.com/example/dist/actions/workflows/core-sync.yml");
});

test("a distribution on GitLab is worded as a merge request and its pipeline", async () => {
  const person = userEvent.setup();
  api.coreUpdates.mockResolvedValue(
    anAnswer({
      provider: "gitlab",
      pending: aPending({ url: "https://gitlab.example/p/-/merge_requests/9" }),
    }),
  );
  api.applyCoreUpdate.mockResolvedValue({ status: "started", url: "https://gitlab.example/p/-/pipelines/501" });
  render(<Updates />);

  const mr = await screen.findByRole("link", { name: /cp\.updates\.view_mr !9/ });
  expect(mr.getAttribute("href")).toBe("https://gitlab.example/p/-/merge_requests/9");
  expect(screen.queryByText(/cp\.updates\.view_pr/)).toBeNull();

  await person.click(screen.getByRole("button", { name: "cp.updates.apply" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("cp.updates.apply_detail_gitlab")).toBeTruthy();
  await person.click(within(dialog).getByRole("button", { name: "cp.action.confirm" }));

  expect(api.applyCoreUpdate).toHaveBeenCalledWith(9);
  const run = await screen.findByRole("link", { name: /cp.updates.view_pipeline/ });
  expect(run.getAttribute("href")).toBe("https://gitlab.example/p/-/pipelines/501");
});

test("GitLab refusing the token names GitLab's env", async () => {
  api.coreUpdates.mockResolvedValue(anAnswer({ provider: "gitlab", pending: null, github_error: "unauthorized" }));
  render(<Updates />);
  expect(await screen.findByText("cp.updates.gitlab.unauthorized")).toBeTruthy();
});

test("installed apps show installed against available", async () => {
  api.coreUpdates.mockResolvedValue(anAnswer({ pending: null }));
  api.consoleApps.mockResolvedValue({
    apps: [
      anApp({ id: "a", name: "Old", version: "1.2.0", installed_version: "1.1.0" }),
      anApp({ id: "b", name: "Fresh" }),
      anApp({ id: "c", name: "Not installed", installed: false, installed_version: undefined }),
    ],
  });
  render(<Updates />);

  const old = (await screen.findByText("Old")).closest("tr")!;
  expect(within(old).getByText("cp.updates.app_outdated")).toBeTruthy();
  const fresh = screen.getByText("Fresh").closest("tr")!;
  expect(within(fresh).getByText("cp.updates.app_current")).toBeTruthy();
  expect(screen.queryByText("Not installed")).toBeNull();
});
