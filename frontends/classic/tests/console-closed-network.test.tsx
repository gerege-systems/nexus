/**
 * The console from a network outside its allowlist (CONTROL_PLANE_ALLOWED_CIDRS).
 *
 * Every console route answers 404 there, /session/eid included — which always
 * exists. The card used to drop the e-ID tab and still draw a password form that
 * could only be refused; it now says the network is not let in.
 */
import { expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";

const stub = vi.hoisted(() => ({ eidAvailable: vi.fn() }));

vi.mock("next/navigation", () => ({ usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/portals/admin/console/api", () => ({
  consoleAPI: () => "https://admin.example/api/platform/v1",
  cp: { eidAvailable: stub.eidAvailable },
}));

import { ApiError } from "@/shared/api/request";
import { I18nProvider } from "@/shared/i18n";
import { ConsoleSignIn } from "@/portals/admin/console/console-sign-in";

const Door = ({ eid, form }: { eid: ReactNode; form: ReactNode }) => (
  <div>
    <div data-testid="eid">{eid}</div>
    {form}
  </div>
);

function draw() {
  render(
    <I18nProvider>
      <ConsoleSignIn onSignedIn={() => {}} Landing={Door} />
    </I18nProvider>,
  );
}

test("a 404 from the console says the network is not let in, with no form", async () => {
  stub.eidAvailable.mockRejectedValue(new ApiError("not found", 404));
  draw();
  await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());
  expect(document.querySelector("input[type=password]")).toBeNull();
});

test("any other failure keeps the password form", async () => {
  stub.eidAvailable.mockRejectedValue(new ApiError("bad gateway", 502));
  draw();
  await waitFor(() => expect(stub.eidAvailable).toHaveBeenCalled());
  expect(document.querySelector("input[type=password]")).not.toBeNull();
});
