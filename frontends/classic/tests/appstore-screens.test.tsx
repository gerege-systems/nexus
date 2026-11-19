/**
 * App Publishing (/apps/appstore/*) — the two rules its screens add to the
 * API's: a 403 in a home workspace says where to go, and a rejection needs a
 * reason the publisher can act on.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const stub = vi.hoisted(() => ({
  getMe: vi.fn(),
  getPublisherProfile: vi.fn(),
  getPublisherApps: vi.fn(),
  getReviewQueue: vi.fn(),
  getReviewPublishers: vi.fn(),
  decideVersion: vi.fn(),
}));

vi.mock("@/shell/api", () => ({ api: stub }));

import PublisherStudioPage from "@/app/(apps)/apps/appstore/publisher/page";
import ReviewQueuePage from "@/app/(apps)/apps/appstore/review/page";
import { resetAccess } from "@/shell/access";

beforeEach(() => {
  resetAccess();
  vi.clearAllMocks();
  stub.getMe.mockResolvedValue({ id: "u-1", is_admin: true, permissions: [] });
});

test("a home workspace is told to pick its organisation", async () => {
  stub.getPublisherProfile.mockRejectedValue(
    Object.assign(new Error("forbidden: app module io.gerege.nexus.appstore_registry is not installed"), { status: 403 }),
  );
  render(<PublisherStudioPage />);
  expect(await screen.findByText("appstore.not_here")).toBeDefined();
});

test("a rejection without a note is refused before it is sent", async () => {
  stub.getReviewPublishers.mockResolvedValue([]);
  stub.getReviewQueue.mockResolvedValue([
    {
      id: "v-1",
      app_id: "mn.example.app",
      version: "1.0.0",
      channel: "stable",
      min_platform: ">=1.0.0",
      status: "in_review",
      created_at: "2026-10-23T00:00:00Z",
      manifest: {},
    },
  ]);
  render(<ReviewQueuePage />);

  fireEvent.click(await screen.findByRole("button", { name: /appstore.review.reject/ }));
  expect(await screen.findByText("appstore.review.note_required")).toBeDefined();
  expect(stub.decideVersion).not.toHaveBeenCalled();
});
