/**
 * /login/bind — a first sign-in through another provider, waiting on e-ID.
 *
 * The binding reference arrives once, as ?b=, and the page takes it out of the
 * address. Its effect depended on `t`, so when a dictionary loaded it ran again,
 * found no ?b=, said the attempt had expired and blanked the reference —
 * "agree" then sent nothing. Found on contract.mn signing in through Gerege Nexus.
 */
import { expect, test, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

// `t` is a NEW function on every render — the worst case the page must survive.
vi.mock("@/shared/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/i18n")>()),
  useI18n: () => ({ locale: "mn", t: (key: string) => key, availableLocales: ["mn"], setLocale: () => {} }),
}));
vi.mock("@/shared/brand-context", () => ({ useBrand: () => ({ eid: { name: "e-ID" } }) }));
vi.mock("@/features/auth/eid-login", () => ({ default: () => null }));

const stub = vi.hoisted(() => ({ bindingSession: vi.fn(), bindingConsent: vi.fn() }));
vi.mock("@/shell/api", () => ({ api: stub }));

import BindPage from "@/app/(auth)/login/bind/page";

test("the binding reference survives a re-render that remakes t", async () => {
  stub.bindingSession.mockResolvedValue({ provider: "Gerege Nexus", email: "", name: "Bat", consented: false, claims: {}, eid_claims: [] });
  stub.bindingConsent.mockResolvedValue({});
  window.history.replaceState(null, "", "/login/bind?b=ref-1");

  const { rerender } = render(<BindPage />);
  await act(async () => {});
  expect(window.location.search).toBe("");

  rerender(<BindPage />);
  await act(async () => {});
  expect(screen.queryByText("auth.bind.expired")).toBeNull();

  fireEvent.click(screen.getByText("auth.bind.agree"));
  await act(async () => {});
  expect(stub.bindingConsent).toHaveBeenCalledWith("ref-1");
  expect(stub.bindingSession).toHaveBeenCalledTimes(1);
});
