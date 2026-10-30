/**
 * The rail's edge views run a line's screens in the viewer's own session: a
 * kiosk ending its visit there must not sign the viewer out.
 */
import { expect, test, vi } from "vitest";

const logout = vi.fn(() => Promise.resolve());
vi.mock("@/shared/api", () => ({ api: { logout } }));
vi.mock("@/shared/i18n/apps/documents", () => ({}));
vi.mock("@/components/documents/shared", () => ({}));

test("a previewed line does not end the viewer's session", async () => {
  const { endSession, setPreview } = await import("@/components/line/parts");
  setPreview(true);
  await endSession();
  expect(logout).not.toHaveBeenCalled();
  setPreview(false);
  await endSession();
  expect(logout).toHaveBeenCalledTimes(1);
});
