/**
 * The operator's review queue (src/features/miniapp/review): another
 * organisation is told the queue is the operator's rather than shown an error,
 * a rejection needs a reason the developer can act on, and a decided app
 * leaves the waiting list.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { APP, refusal } from "./helpers/miniapp";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const stub = vi.hoisted(() => ({
  reviewList: vi.fn(),
  approve: vi.fn(),
  reject: vi.fn(),
  suspend: vi.fn(),
  getMe: vi.fn(),
}));
vi.mock("@/features/miniapp/api/miniapp", async (original) => ({
  ...(await original<typeof import("@/features/miniapp/api/miniapp")>()),
  miniappApi: stub,
}));
vi.mock("@/shell/api", () => ({ api: { getMe: stub.getMe }, apiBase: () => "http://localhost:8080/api/v1" }));

import { ReviewQueue } from "@/features/miniapp/review/review-queue";
import { resetAccess } from "@/shell/access";

beforeEach(() => resetAccess());

const SUBMITTED = {
  ...APP,
  tenant_id: "t-dev",
  review_status: "in_review" as const,
  submitted_at: "2026-10-20T03:00:00Z",
  manifest_checked_at: "2026-10-19T03:00:00Z",
  privacy_url: "https://shop.example.mn/privacy",
  terms_url: "https://shop.example.mn/terms",
  support_url: "https://shop.example.mn/support",
  has_live_secret: true,
};

test("another organisation is told the queue is the operator's", async () => {
  stub.getMe.mockResolvedValue({ id: "u-1", is_admin: true });
  stub.reviewList.mockRejectedValue(refusal(403, { error: "mini app review belongs to the operator organisation" }));
  render(<ReviewQueue />);
  expect(await screen.findByText("miniapp.review.operator_only_title")).toBeDefined();
  expect(stub.reviewList).toHaveBeenCalledWith("in_review");
});

test("rejecting needs a reason, sends it, and the app leaves the queue", async () => {
  stub.getMe.mockResolvedValue({ id: "op-1", is_admin: false, permissions: ["miniapp.read", "miniapp.manage"] });
  stub.reviewList.mockResolvedValue({ apps: [SUBMITTED] });
  stub.reject.mockResolvedValue({ ...SUBMITTED, review_status: "rejected", review_note: "Icon алга" });
  render(<ReviewQueue />);

  fireEvent.click(await screen.findByRole("button", { name: SUBMITTED.name }));
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.review.reject" }));

  const confirm = (await screen.findAllByRole("button", { name: "miniapp.review.reject" })).at(-1) as HTMLButtonElement;
  expect(confirm.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/miniapp\.review\.reason/), { target: { value: "  Icon алга " } });
  expect(confirm.disabled).toBe(false);
  fireEvent.click(confirm);

  await waitFor(() => expect(stub.reject).toHaveBeenCalledWith(SUBMITTED.id, "Icon алга"));
  await waitFor(() => expect(screen.queryByRole("button", { name: SUBMITTED.name })).toBeNull());
});

test("approving takes an optional note", async () => {
  stub.getMe.mockResolvedValue({ id: "op-1", is_admin: true });
  stub.reviewList.mockResolvedValue({ apps: [SUBMITTED] });
  stub.approve.mockResolvedValue({ ...SUBMITTED, review_status: "approved", status: "active" });
  render(<ReviewQueue />);

  fireEvent.click(await screen.findByRole("button", { name: SUBMITTED.name }));
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.review.approve" }));
  const confirm = (await screen.findAllByRole("button", { name: "miniapp.review.approve" })).at(-1) as HTMLButtonElement;
  expect(confirm.disabled).toBe(false);
  fireEvent.click(confirm);
  await waitFor(() => expect(stub.approve).toHaveBeenCalledWith(SUBMITTED.id, ""));
});

test("without miniapp.manage the operator sees the submission and no decisions", async () => {
  stub.getMe.mockResolvedValue({ id: "op-2", is_admin: false, permissions: ["miniapp.read"] });
  stub.reviewList.mockResolvedValue({ apps: [SUBMITTED] });
  render(<ReviewQueue />);

  fireEvent.click(await screen.findByRole("button", { name: SUBMITTED.name }));
  expect(await screen.findByText("miniapp.review.manage_hint")).toBeDefined();
  expect(screen.queryByRole("button", { name: "miniapp.review.approve" })).toBeNull();
  expect(screen.queryByRole("button", { name: "miniapp.review.suspend" })).toBeNull();
});
