/**
 * The header's bell: the badge is the unread count, opening it lists the
 * messages, and choosing one marks it read and goes to its link — a path on
 * this site, never anywhere else.
 */

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const api = vi.hoisted(() => ({
  getMyUnreadCount: vi.fn(),
  getMyNotifications: vi.fn(),
  markNotificationRead: vi.fn(async () => undefined),
  markAllNotificationsRead: vi.fn(async () => undefined),
}));
vi.mock("@/shell/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/api")>()),
  api,
}));

import NotificationBell from "@/shell/notification-bell";

const note = (id: string, link: string, read = false) => ({
  id,
  app: "io.gerege.lease",
  kind: "lease.expiring",
  title: `title ${id}`,
  body: `body ${id}`,
  link,
  created_at: "2026-10-22T10:00:00Z",
  read_at: read ? "2026-10-22T11:00:00Z" : null,
});

beforeEach(() => {
  vi.clearAllMocks();
  api.getMyUnreadCount.mockResolvedValue({ unread: 2 });
  api.getMyNotifications.mockResolvedValue({
    items: [note("n1", "/apps/lease/42"), note("n2", "//evil.mn"), note("n3", "", true)],
  });
});

test("the badge shows the unread count and a chosen message is read and followed", async () => {
  render(<NotificationBell />);
  expect((await screen.findByTestId("notification-badge")).textContent).toBe("2");

  await userEvent.click(screen.getByRole("button", { name: "web.notifications.unread {count=2}" }));
  await userEvent.click(await screen.findByText("title n1"));

  expect(api.markNotificationRead).toHaveBeenCalledWith("n1");
  expect(push).toHaveBeenCalledWith("/apps/lease/42");
  await waitFor(() => expect(screen.getByTestId("notification-badge").textContent).toBe("1"));
});

test("a link that leaves the site is not followed", async () => {
  render(<NotificationBell />);
  await userEvent.click(await screen.findByRole("button", { name: /web\.notifications/ }));
  await userEvent.click(await screen.findByText("title n2"));

  expect(api.markNotificationRead).toHaveBeenCalledWith("n2");
  expect(push).not.toHaveBeenCalled();
});

test("mark all read clears the badge", async () => {
  render(<NotificationBell />);
  await screen.findByTestId("notification-badge");
  await userEvent.click(screen.getByRole("button", { name: /web\.notifications/ }));
  await userEvent.click(await screen.findByText("web.notifications.mark_all_read"));

  expect(api.markAllNotificationsRead).toHaveBeenCalled();
  await waitFor(() => expect(screen.queryByTestId("notification-badge")).toBeNull());
});
