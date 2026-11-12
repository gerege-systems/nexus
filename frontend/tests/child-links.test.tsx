/**
 * «Харьяа байгууллага» (src/features/profile-detail/child-links): a parent
 * organisation's administrator confirms or declines a waiting claim and removes
 * a confirmed link; and a list the server refused or could not give is shown as
 * that, never as «no child organisations».
 */
import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const groupApi = vi.hoisted(() => ({
  children: vi.fn(),
  confirm: vi.fn(async () => undefined),
  remove: vi.fn(async () => undefined),
}));
vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("@/features/profile-detail/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/profile-detail/api")>()),
  groupApi,
}));

import { ApiError } from "@/shared/api/request";
import { ChildLinks } from "@/features/profile-detail/child-links";

const WAITING = { id: "c1", name: "Хүлээж буй ХХК", confirmed: false };
const CONFIRMED = { id: "c2", name: "Баталсан ХХК", confirmed: true };
const row = async (name: string) => (await screen.findByText(name)).closest("li")!;
/** The row's button once nothing is in flight on it: an answer disables the row until the list is read again. */
const button = async (name: string, label: string) => {
  const found = within(await row(name)).getByRole<HTMLButtonElement>("button", { name: label });
  await waitFor(() => expect(found.disabled).toBe(false));
  return found;
};

beforeEach(() => {
  vi.clearAllMocks();
  groupApi.children.mockResolvedValue([WAITING, CONFIRMED]);
});

test("a waiting claim is confirmed or declined, and a confirmed link is removed", async () => {
  render(<ChildLinks />);

  const waiting = await row(WAITING.name);
  expect(within(waiting).getByText("details.status.pending")).toBeTruthy();
  expect(within(waiting).queryByRole("button", { name: "details.group.remove" })).toBeNull();
  await userEvent.click(await button(WAITING.name, "details.group.confirm"));
  await waitFor(() => expect(groupApi.confirm).toHaveBeenCalledWith("c1"));
  // Every answer reads the list again: the server says what the link is now.
  await waitFor(() => expect(groupApi.children).toHaveBeenCalledTimes(2));

  await userEvent.click(await button(WAITING.name, "details.action.decline"));
  await waitFor(() => expect(groupApi.remove).toHaveBeenCalledWith("c1"));

  const confirmed = await row(CONFIRMED.name);
  expect(within(confirmed).getByText("details.group.confirmed")).toBeTruthy();
  expect(within(confirmed).queryByRole("button", { name: "details.group.confirm" })).toBeNull();
  await userEvent.click(await button(CONFIRMED.name, "details.group.remove"));
  await waitFor(() => expect(groupApi.remove).toHaveBeenCalledWith("c2"));
});

test("an answer the server refuses is said, and the list stays", async () => {
  groupApi.confirm.mockRejectedValueOnce(new ApiError("forbidden", 403));
  render(<ChildLinks />);
  await userEvent.click(await button(WAITING.name, "details.group.confirm"));
  expect(await screen.findByText("base.error.forbidden")).toBeTruthy();
  expect(screen.getByText(CONFIRMED.name)).toBeTruthy();
});

test("nobody naming this organisation is an empty list", async () => {
  groupApi.children.mockResolvedValue([]);
  render(<ChildLinks />);
  expect(await screen.findByText("details.group.empty")).toBeTruthy();
});

test("a refused list is «not yours to manage», not an empty one", async () => {
  groupApi.children.mockRejectedValue(new ApiError("forbidden", 403));
  render(<ChildLinks />);
  expect(await screen.findByText("details.group.no_permission")).toBeTruthy();
  expect(screen.queryByText("details.group.empty")).toBeNull();
  expect(screen.queryByRole("button", { name: "base.action.retry" })).toBeNull();
});

test("a list that failed to load offers another try, and then shows", async () => {
  groupApi.children.mockRejectedValueOnce(new ApiError("boom", 500));
  render(<ChildLinks />);
  expect(await screen.findByText("details.group.failed")).toBeTruthy();
  expect(screen.queryByText("details.group.empty")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "base.action.retry" }));
  expect(await screen.findByText(WAITING.name)).toBeTruthy();
});
